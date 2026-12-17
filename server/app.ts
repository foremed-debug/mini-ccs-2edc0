import { Hono, type Context } from 'hono';
import { deleteCookie, getCookie, setCookie } from 'hono/cookie';
import { MODULES } from '../src/modules/registry';
import { checkPassword, createSession, endSession, sessionUser, type User } from './auth';
import { asUser, type Db, type Query } from './db';

const COOKIE = 'ccs_session';
const MEANINGS = ['Reviewed', 'Approved', 'Verified'];
const WRITE = ['editor', 'approver', 'admin'];
const SIGN = ['approver', 'admin'];
const RECORD_HASH = `encode(sha256(convert_to(concat_ws('|', r.id, r.data::text, r.version), 'UTF8')), 'hex')`;

type Env = { Variables: { user: User } };

const str = (v: unknown, max = 2000) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const body = async (c: Context) => { try { return (await c.req.json()) as Record<string, unknown>; } catch { return {}; } };

/** Keeps only the module's own fields, as strings. */
function cleanData(raw: unknown, keys: string[]) {
  const out: Record<string, string> = {};
  if (raw && typeof raw === 'object') for (const k of keys) out[k] = str((raw as Record<string, unknown>)[k]);
  return out;
}

export function createApp(db: Db) {
  const app = new Hono<Env>().basePath('/api');
  const actor = (u: User) => ({ userId: u.id, userName: u.full_name, tenantId: u.tenant_id });

  app.onError((e, c) => {
    console.error(e);
    return c.json({ error: 'Server error' }, 500);
  });

  app.post('/auth/login', async c => {
    const b = await body(c);
    const u = await checkPassword(db, { email: str(b.email, 320) }, str(b.password, 1000));
    if (u === 'locked') return c.json({ error: 'Account locked after repeated failed attempts. Try again in 15 minutes or ask an administrator.' }, 423);
    if (!u) return c.json({ error: 'Wrong email or password' }, 401);
    setCookie(c, COOKIE, await createSession(db, u.id), {
      httpOnly: true, sameSite: 'Strict', path: '/', secure: new URL(c.req.url).protocol === 'https:',
    });
    return c.json({ user: u });
  });

  app.post('/auth/logout', async c => {
    const t = getCookie(c, COOKIE);
    if (t) await endSession(db, t);
    deleteCookie(c, COOKIE, { path: '/' });
    return c.json({ ok: true });
  });

  app.use('*', async (c, next) => {
    const u = await sessionUser(db, getCookie(c, COOKIE));
    if (!u) return c.json({ error: 'Signed out' }, 401);
    // JSON-only writes plus SameSite=Strict cookies keep other sites from posting on the user's behalf.
    if (c.req.method !== 'GET' && !c.req.header('content-type')?.startsWith('application/json')) return c.json({ error: 'JSON required' }, 415);
    c.set('user', u);
    await next();
  });

  app.get('/auth/me', c => c.json({ user: c.get('user') }));

  const moduleOr404 = (id: string) => MODULES.find(m => m.id === id);

  const loadModule = (q: Query, moduleId: string) => Promise.all([
    q(`SELECT r.id, r.key, r.data, r.status, r.version, r.created_at, cu.full_name AS created_by_name, ${RECORD_HASH} AS hash
         FROM records r JOIN users cu ON cu.id = r.created_by WHERE r.module_id = $1 ORDER BY r.created_at`, [moduleId]),
    q(`SELECT id, record_id, signer_name, meaning, record_hash, signed_at FROM signatures WHERE module_id = $1 ORDER BY signed_at`, [moduleId]),
  ]);

  app.get('/modules/:id', async c => {
    const id = c.req.param('id');
    if (!moduleOr404(id)) return c.json({ error: 'Unknown module' }, 404);
    const [rows, sigs] = await asUser(db, actor(c.get('user')), null, q => loadModule(q, id));
    return c.json({
      requirements: rows.filter(r => r.key !== null).map(({ hash, ...r }) => r),
      records: rows.filter(r => r.key === null).map(({ hash, ...r }) => ({
        ...r,
        signatures: sigs.filter(s => s.record_id === r.id).map(s => ({ ...s, valid: s.record_hash === hash })),
      })),
    });
  });

  app.put('/modules/:id/requirements/:key', async c => {
    const u = c.get('user');
    const m = moduleOr404(c.req.param('id'));
    const key = c.req.param('key');
    if (!m) return c.json({ error: 'Unknown module' }, 404);
    if (!WRITE.includes(u.role)) return c.json({ error: 'Your role cannot change data' }, 403);
    if (!/^\d+$/.test(key) || Number(key) >= m.requirements.length) return c.json({ error: 'Unknown requirement' }, 404);
    const b = await body(c);
    const data = cleanData(b.data, ['status', 'evidence', 'owner']);
    const reason = str(b.reason, 500);
    return asUser(db, actor(u), reason, async q => {
      const [cur] = await q(`SELECT id, version FROM records WHERE module_id = $1 AND kind = 'requirement' AND key = $2 FOR UPDATE`, [m.id, key]);
      if (!cur) {
        const [row] = await q(
          `INSERT INTO records (tenant_id, module_id, kind, key, data, created_by, updated_by) VALUES ($1, $2, 'requirement', $3, $4, $5, $5) RETURNING id, key, data, status, version`,
          [u.tenant_id, m.id, key, data, u.id]
        );
        return c.json(row, 201);
      }
      if (!reason) return c.json({ error: 'A reason is required to change saved data' }, 400);
      if (cur.version !== b.version) return c.json({ error: 'Someone else changed this item. Reload and try again.' }, 409);
      const [row] = await q(
        `UPDATE records SET data = $2, version = version + 1, updated_by = $3, updated_at = now() WHERE id = $1 RETURNING id, key, data, status, version`,
        [cur.id, data, u.id]
      );
      return c.json(row);
    });
  });

  app.post('/modules/:id/records', async c => {
    const u = c.get('user');
    const m = moduleOr404(c.req.param('id'));
    if (!m) return c.json({ error: 'Unknown module' }, 404);
    if (!WRITE.includes(u.role)) return c.json({ error: 'Your role cannot change data' }, 403);
    const b = await body(c);
    let data = cleanData(b.data, m.fields.map(f => f.key));
    if (!/^\d{4}-\d{2}-\d{2}$/.test(data.date)) return c.json({ error: 'A valid date is required' }, 400);
    data = { ...data, ...(m.compute?.(data) ?? {}) };
    const [row] = await asUser(db, actor(u), null, q => q(
      `INSERT INTO records (tenant_id, module_id, kind, data, created_by, updated_by) VALUES ($1, $2, 'record', $3, $4, $4) RETURNING id, data, status, version, created_at`,
      [u.tenant_id, m.id, data, u.id]
    ));
    return c.json({ ...row, created_by_name: u.full_name, signatures: [] }, 201);
  });

  // Part 11 §11.200: each signing re-checks the password; §11.50: name, time and meaning are kept with the record.
  app.post('/records/:id/sign', async c => {
    const u = c.get('user');
    if (!SIGN.includes(u.role)) return c.json({ error: 'Your role cannot sign records' }, 403);
    const b = await body(c);
    const meaning = str(b.meaning);
    if (!MEANINGS.includes(meaning)) return c.json({ error: 'Choose the meaning of the signature' }, 400);
    const ok = await checkPassword(db, { id: u.id }, str(b.password, 1000));
    if (ok === 'locked') return c.json({ error: 'Account locked after repeated failed attempts' }, 423);
    if (!ok) return c.json({ error: 'Wrong password. The record was not signed.' }, 401);
    return asUser(db, actor(u), `Electronic signature: ${meaning}`, async q => {
      const [r] = await q(`SELECT r.id, r.module_id, r.kind, r.status, r.created_by, ${RECORD_HASH} AS hash FROM records r WHERE r.id = $1 FOR UPDATE`, [c.req.param('id')]);
      if (!r || r.kind !== 'record') return c.json({ error: 'Record not found' }, 404);
      if (r.created_by === u.id) return c.json({ error: 'You cannot sign a record you entered' }, 403);
      if (r.status === 'approved') return c.json({ error: 'This record is already approved' }, 409);
      const [sig] = await q(
        `INSERT INTO signatures (tenant_id, module_id, record_id, user_id, signer_name, meaning, record_hash) VALUES ($1, $2, $3, $4, $5, $6, $7)
         RETURNING id, record_id, signer_name, meaning, record_hash, signed_at`,
        [u.tenant_id, r.module_id, r.id, u.id, u.full_name, meaning, r.hash]
      );
      if (meaning === 'Approved') await q(`UPDATE records SET status = 'approved', updated_by = $2, updated_at = now() WHERE id = $1`, [r.id, u.id]);
      return c.json({ ...sig, valid: true }, 201);
    });
  });

  app.get('/modules/:id/audit', async c => {
    const id = c.req.param('id');
    if (!moduleOr404(id)) return c.json({ error: 'Unknown module' }, 404);
    const rows = await asUser(db, actor(c.get('user')), null, q => q(
      `SELECT id, at, user_name, action, table_name, row_id, old_data, new_data, reason, hash FROM audit_log WHERE module_id = $1 ORDER BY id DESC LIMIT 1000`, [id]
    ));
    return c.json(rows);
  });

  /** Recomputes the tenant's hash chain; any edited, inserted or removed entry breaks it. */
  app.get('/audit/verify', async c => {
    const rows = await asUser(db, actor(c.get('user')), null, q => q(
      `SELECT id, hash, prev_hash, audit_entry_hash(a) AS calc, lag(hash) OVER (ORDER BY id) AS before FROM audit_log a ORDER BY id`
    ));
    const bad = rows.find(r => r.calc !== r.hash || r.prev_hash !== (r.before ?? 'GENESIS'));
    return c.json({ ok: !bad, entries: rows.length, firstBadEntry: bad?.id ?? null, head: rows.at(-1)?.hash ?? null });
  });

  return app;
}
