import { createHash, timingSafeEqual } from 'node:crypto';
import { Hono, type Context } from 'hono';
import { deleteCookie, getCookie, setCookie } from 'hono/cookie';
import { MODULES } from '../src/modules/registry.js';
import { COMPUTE as ENTRY_COMPUTE } from '../src/entry/compute.js';
import { CCS_COMPUTE } from '../src/ccs/compute.js';
import { CHECKLISTS } from '../src/modules/assessments.js';
import { buildSummary, documentPdf, ectdPackage, loadDocument } from './ccs.js';
import { checkPassword, createSession, endSession, hashPassword, sessionUser, type User } from './auth.js';
import { matchStep, newSecret, otpauthUri } from './totp.js';
import { asUser, type Db, type Query } from './db.js';

const COOKIE = 'ccs_session';
const MEANINGS = ['Reviewed', 'Approved', 'Verified'];
const WRITE = ['editor', 'approver', 'admin'];
const SIGN = ['approver', 'admin'];
const ROLES = ['viewer', 'editor', 'approver', 'admin'];
const MIN_PASSWORD = 12;
const COMPUTE = { ...ENTRY_COMPUTE, ...CCS_COMPUTE };
export const COLLECTIONS = ['hvac-readings', 'equipment', 'change-controls', 'capas', ...Object.keys(COMPUTE)];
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

/** Constant-time comparison of two strings of any length. */
const sameSecret = (a: string, b: string) => timingSafeEqual(createHash('sha256').update(a).digest(), createHash('sha256').update(b).digest());

export function createApp(db: Db, opts: { setupToken?: string } = { setupToken: process.env.SETUP_TOKEN }) {
  const app = new Hono<Env>().basePath('/api');
  const actor = (u: User) => ({ userId: u.id, userName: u.full_name, tenantId: u.tenant_id });

  app.onError((e, c) => {
    console.error(e);
    return c.json({ error: 'Server error' }, 500);
  });

  app.post('/auth/login', async c => {
    const b = await body(c);
    const u = await checkPassword(db, { email: str(b.email, 320) }, str(b.password, 1000), str(b.code, 10));
    if (u === 'mfa') return c.json({ error: 'Enter the 6-digit code from your authenticator app', mfaRequired: true }, 401);
    if (u === 'locked') return c.json({ error: 'Account locked after repeated failed attempts. Try again in 15 minutes or ask an administrator.' }, 423);
    if (!u) return c.json({ error: 'Wrong email, password or code' }, 401);
    setCookie(c, COOKIE, await createSession(db, u.id), {
      httpOnly: true, sameSite: 'Strict', path: '/', secure: new URL(c.req.url).protocol === 'https:',
    });
    return c.json({ user: u });
  });

  /**
   * First run on a new database: whoever holds the setup code (the SETUP_TOKEN environment variable,
   * readable only by the hosting account's owner) creates the first site and its administrator.
   * Closed for good once any user exists.
   */
  const noUsers = async () => (await db.tx(q => q('SELECT 1 FROM users LIMIT 1'))).length === 0;
  app.get('/setup', async c => c.json({ needed: await noUsers(), enabled: !!opts.setupToken }));

  app.post('/setup', async c => {
    const b = await body(c);
    const token = str(b.token, 500);
    if (!opts.setupToken || !token || !sameSecret(token, opts.setupToken)) return c.json({ error: 'The setup code is not right' }, 403);
    const email = str(b.email, 320).toLowerCase(), name = str(b.full_name, 200), site = str(b.site, 200), pw = str(b.password, 1000);
    if (!/^[^@\s]+@[^@\s]+$/.test(email) || !name || !site) return c.json({ error: 'Site, name and email are required' }, 400);
    if (pw.length < MIN_PASSWORD) return c.json({ error: `The password needs at least ${MIN_PASSWORD} characters` }, 400);
    const hash = await hashPassword(pw);
    const created = await db.tx(async q => {
      await q('SELECT pg_advisory_xact_lock(hashtext($1))', ['ccs-first-run-setup']);
      if ((await q('SELECT 1 FROM users LIMIT 1')).length) return false;
      await q(`SELECT set_config('app.reason', 'First administrator created at setup', true)`);
      const [t] = await q('INSERT INTO tenants (name) VALUES ($1) RETURNING id', [site]);
      await q('INSERT INTO users (tenant_id, email, full_name, role, password_hash) VALUES ($1, $2, $3, $4, $5)', [t.id, email, name, 'admin', hash]);
      return true;
    });
    if (!created) return c.json({ error: 'Setup is already done. Sign in instead.' }, 409);
    return c.json({ ok: true }, 201);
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
    // Until the password is current and two-factor is on, only the setup endpoints work.
    const path = c.req.path.slice('/api'.length);
    const allowed = ['/auth/me', '/auth/password', ...(u.setup === 'mfa' ? ['/auth/mfa/setup', '/auth/mfa/enable'] : [])];
    if (u.setup && !allowed.includes(path)) return c.json({ error: u.setup === 'mfa' ? 'Set up two-factor sign-in first' : 'Change your password first', setup: u.setup }, 403);
    c.set('user', u);
    await next();
  });

  app.get('/auth/me', c => c.json({ user: c.get('user') }));

  app.post('/auth/password', async c => {
    const u = c.get('user');
    const b = await body(c);
    const next = str(b.next, 1000);
    if (next.length < MIN_PASSWORD) return c.json({ error: `The new password needs at least ${MIN_PASSWORD} characters` }, 400);
    if (next === str(b.current, 1000)) return c.json({ error: 'The new password must differ from the current one' }, 400);
    const ok = await checkPassword(db, { id: u.id }, str(b.current, 1000));
    if (ok === 'locked') return c.json({ error: 'Account locked after repeated failed attempts' }, 423);
    if (!ok) return c.json({ error: 'Current password is wrong' }, 401);
    const hash = await hashPassword(next);
    await asUser(db, actor(u), 'Password changed by user', q => q(
      'UPDATE users SET password_hash = $2, password_changed_at = now(), must_change_password = false WHERE id = $1', [u.id, hash]
    ));
    return c.json({ ok: true });
  });

  app.post('/auth/mfa/setup', async c => {
    const u = c.get('user');
    const secret = newSecret();
    await asUser(db, actor(u), null, q => q('UPDATE users SET totp_secret = $2 WHERE id = $1 AND NOT totp_enabled', [u.id, secret]));
    return c.json({ secret, uri: otpauthUri(secret, u.email) });
  });

  app.post('/auth/mfa/enable', async c => {
    const u = c.get('user');
    const code = str((await body(c)).code, 10);
    return asUser(db, actor(u), 'Two-factor sign-in turned on', async q => {
      const [row] = await q('SELECT totp_secret FROM users WHERE id = $1 AND NOT totp_enabled', [u.id]);
      const step = row?.totp_secret ? matchStep(row.totp_secret, code) : null;
      if (step === null) return c.json({ error: 'That code does not match. Check the time on your phone and try again.' }, 400);
      await q('UPDATE users SET totp_enabled = true, totp_last_step = $2 WHERE id = $1', [u.id, step]);
      return c.json({ ok: true });
    });
  });

  const adminOnly = (u: User) => u.role === 'admin';
  const USER_COLS = 'id, email, full_name, role, active, totp_enabled, must_change_password, password_changed_at, locked_until, created_at';

  app.get('/admin/users', async c => {
    const u = c.get('user');
    if (!adminOnly(u)) return c.json({ error: 'Administrators only' }, 403);
    return c.json(await asUser(db, actor(u), null, q => q(`SELECT ${USER_COLS} FROM users ORDER BY full_name`)));
  });

  app.post('/admin/users', async c => {
    const u = c.get('user');
    if (!adminOnly(u)) return c.json({ error: 'Administrators only' }, 403);
    const b = await body(c);
    const email = str(b.email, 320).toLowerCase(), name = str(b.full_name, 200), role = str(b.role), pw = str(b.password, 1000);
    if (!/^[^@\s]+@[^@\s]+$/.test(email) || !name || !ROLES.includes(role)) return c.json({ error: 'Email, name and role are required' }, 400);
    if (pw.length < MIN_PASSWORD) return c.json({ error: `The first password needs at least ${MIN_PASSWORD} characters` }, 400);
    const hash = await hashPassword(pw);
    const exists = await db.tx(q => q('SELECT 1 FROM users WHERE lower(email) = $1', [email]));
    if (exists.length) return c.json({ error: 'A user with that email already exists' }, 409);
    const [row] = await asUser(db, actor(u), str(b.reason, 500) || 'New user', q => q(
      `INSERT INTO users (tenant_id, email, full_name, role, password_hash, must_change_password) VALUES ($1, $2, $3, $4, $5, true) RETURNING ${USER_COLS}`,
      [u.tenant_id, email, name, role, hash]
    ));
    return c.json(row, 201);
  });

  // Every change here needs a reason, and admins cannot lock themselves out.
  app.patch('/admin/users/:id', async c => {
    const u = c.get('user');
    if (!adminOnly(u)) return c.json({ error: 'Administrators only' }, 403);
    const id = c.req.param('id');
    const b = await body(c);
    const reason = str(b.reason, 500);
    if (!reason) return c.json({ error: 'A reason is required' }, 400);
    const sets: string[] = [];
    const params: unknown[] = [id];
    const set = (col: string, v: unknown) => { params.push(v); sets.push(`${col} = $${params.length}`); };
    if (b.role !== undefined) {
      if (!ROLES.includes(str(b.role))) return c.json({ error: 'Unknown role' }, 400);
      set('role', str(b.role));
    }
    if (b.active !== undefined) set('active', b.active === true);
    if (id === u.id && (sets.length)) return c.json({ error: 'You cannot change your own role or deactivate yourself' }, 403);
    if (b.unlock) { sets.push('locked_until = NULL', 'failed_logins = 0'); }
    if (b.resetMfa) sets.push('totp_enabled = false', 'totp_secret = NULL');
    if (b.password !== undefined) {
      const pw = str(b.password, 1000);
      if (pw.length < MIN_PASSWORD) return c.json({ error: `The temporary password needs at least ${MIN_PASSWORD} characters` }, 400);
      set('password_hash', await hashPassword(pw));
      sets.push('must_change_password = true', 'password_changed_at = now()');
    }
    if (!sets.length) return c.json({ error: 'Nothing to change' }, 400);
    const [row] = await asUser(db, actor(u), reason, q => q(`UPDATE users SET ${sets.join(', ')} WHERE id = $1 RETURNING ${USER_COLS}`, params));
    if (!row) return c.json({ error: 'User not found' }, 404);
    if (b.active === false || b.password !== undefined || b.resetMfa) await db.tx(q => q('DELETE FROM sessions WHERE user_id = $1', [id]));
    return c.json(row);
  });

  app.get('/admin/audit', async c => {
    const u = c.get('user');
    if (!adminOnly(u)) return c.json({ error: 'Administrators only' }, 403);
    return c.json(await asUser(db, actor(u), null, q => q(
      `SELECT id, at, user_name, action, old_data, new_data, reason FROM audit_log WHERE table_name = 'users' ORDER BY id DESC LIMIT 500`
    )));
  });

  const moduleOr404 = (id: string) => MODULES.find(m => m.id === id);

  const loadModule = (q: Query, moduleId: string) => Promise.all([
    q(`SELECT r.id, r.key, r.data, r.status, r.version, r.created_at, cu.full_name AS created_by_name, ${RECORD_HASH} AS hash
         FROM records r JOIN users cu ON cu.id = r.created_by WHERE r.module_id = $1 ORDER BY r.created_at`, [moduleId]),
    q(`SELECT id, record_id, signer_name, meaning, record_hash, signed_at FROM signatures WHERE module_id = $1 ORDER BY signed_at`, [moduleId]),
  ]);

  // Modules have requirements and records; the REV16 pages' assessments have requirements only.
  app.get('/modules/:id', async c => {
    const id = c.req.param('id');
    if (!CHECKLISTS[id]) return c.json({ error: 'Unknown module' }, 404);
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
    const id = c.req.param('id');
    const m = CHECKLISTS[id] ? { id, ...CHECKLISTS[id] } : null;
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

  // Saved lists behind the original REV16 pages. Items are free-form objects; nothing is deleted, only retired.
  const collection = (c: Context) => (COLLECTIONS.includes(c.req.param('name')!) ? c.req.param('name')! : null);
  const item = (v: unknown) => (v && typeof v === 'object' && !Array.isArray(v) && JSON.stringify(v).length <= 64_000 ? v : null);
  /** Applies the list's own calculation (EM status, TEI, RPN…) so stored results never come from the browser. */
  const derive = (name: string, v: object | null) => {
    if (!v || !COMPUTE[name]) return v;
    try { return COMPUTE[name](v); } catch { return null; }
  };
  const ITEM_COLS = 'id, data, version, status';

  app.get('/collections/:name', async c => {
    const name = collection(c);
    if (!name) return c.json({ error: 'Unknown list' }, 404);
    const [rows, sigs] = await asUser(db, actor(c.get('user')), null, q => Promise.all([
      q(`SELECT r.id, r.data, r.version, r.status, ${RECORD_HASH} AS hash FROM records r WHERE r.module_id = $1 AND r.kind = 'record' AND r.status <> 'retired' ORDER BY r.created_at`, [name]),
      q(`SELECT id, record_id, signer_name, meaning, record_hash, signed_at FROM signatures WHERE module_id = $1 ORDER BY signed_at`, [name]),
    ]));
    return c.json(rows.map(({ hash, ...r }) => ({
      ...r,
      signatures: sigs.filter(s => s.record_id === r.id).map(({ record_hash, ...s }) => ({ ...s, valid: record_hash === hash })),
    })));
  });

  app.post('/collections/:name', async c => {
    const u = c.get('user');
    const name = collection(c);
    if (!name) return c.json({ error: 'Unknown list' }, 404);
    if (!WRITE.includes(u.role)) return c.json({ error: 'Your role cannot change data' }, 403);
    const b = await body(c);
    const items = (Array.isArray(b.items) ? b.items.map(item) : [item(b.data)]).map(x => derive(name, x));
    if (!items.length || items.length > 500 || items.some(x => !x)) return c.json({ error: 'Send 1 to 500 items, each an object under 64 KB with valid values' }, 400);
    const rows = await asUser(db, actor(u), str(b.reason, 500) || null, async q => {
      if (name === 'ccs-documents') {
        const [{ max }] = await q(`SELECT coalesce(max((data->>'version')::int), 0) AS max FROM records WHERE module_id = 'ccs-documents' AND status <> 'retired'`);
        if (items.length !== 1 || (items[0] as any).version !== max + 1) return null;
      }
      const out = [];
      for (const d of items) out.push(...await q(
        `INSERT INTO records (tenant_id, module_id, kind, data, created_by, updated_by) VALUES ($1, $2, 'record', $3, $4, $4) RETURNING ${ITEM_COLS}`,
        [u.tenant_id, name, d, u.id]
      ));
      return out;
    });
    if (!rows) return c.json({ error: 'A new CCS document version must be the next number after the last one' }, 409);
    return c.json(rows.map(r => ({ ...r, signatures: [] })), 201);
  });

  app.put('/collections/:name/:id', async c => {
    const u = c.get('user');
    const name = collection(c);
    if (!name) return c.json({ error: 'Unknown list' }, 404);
    if (!WRITE.includes(u.role)) return c.json({ error: 'Your role cannot change data' }, 403);
    const b = await body(c);
    const reason = str(b.reason, 500);
    const retire = b.retire === true;
    const data = retire ? null : derive(name, item(b.data));
    if (!reason) return c.json({ error: 'A reason is required to change saved data' }, 400);
    if (!retire && !data) return c.json({ error: 'Item must be an object under 64 KB with valid values' }, 400);
    return asUser(db, actor(u), reason, async q => {
      const [cur] = await q(`SELECT version, status, data FROM records WHERE id = $1 AND module_id = $2 FOR UPDATE`, [c.req.param('id'), name]);
      if (!cur || cur.status === 'retired') return c.json({ error: 'Item not found' }, 404);
      if (cur.status === 'approved') return c.json({ error: 'Approved items are locked' }, 409);
      if (cur.version !== b.version) return c.json({ error: 'Someone else changed this item. Reload and try again.' }, 409);
      if (data && name === 'ccs-documents' && (data as any).version !== cur.data.version) return c.json({ error: 'A document keeps its version number. Start a new version instead.' }, 400);
      const [row] = await q(
        `UPDATE records SET ${retire ? "status = 'retired'" : 'data = $3'}, version = version + 1, updated_by = $2, updated_at = now() WHERE id = $1 RETURNING ${ITEM_COLS}`,
        retire ? [c.req.param('id'), u.id] : [c.req.param('id'), u.id, data]
      );
      return c.json({ ...row, signatures: [] });
    });
  });

  app.get('/modules/:id/audit', async c => {
    const id = c.req.param('id');
    if (!CHECKLISTS[id] && !COLLECTIONS.includes(id)) return c.json({ error: 'Unknown module' }, 404);
    const rows = await asUser(db, actor(c.get('user')), null, q => q(
      `SELECT id, at, user_name, action, table_name, row_id, old_data, new_data, reason, hash FROM audit_log WHERE module_id = $1 ORDER BY id DESC LIMIT 1000`, [id]
    ));
    return c.json(rows);
  });

  /** Completion of every unit and the CCS status counts, from saved data only. */
  app.get('/summary', async c => c.json(await asUser(db, actor(c.get('user')), null, buildSummary)));

  const sendFile = (data: Buffer, type: string, name: string) => new Response(new Uint8Array(data), {
    headers: { 'content-type': type, 'content-disposition': `attachment; filename="${name}"`, 'cache-control': 'no-store' },
  });

  app.get('/ccs-documents/:id/pdf', async c => asUser(db, actor(c.get('user')), null, async q => {
    const d = await loadDocument(q, c.req.param('id'));
    if (!d) return c.json({ error: 'Document not found' }, 404);
    const { full } = await documentPdf(q, d);
    return sendFile(full, 'application/pdf', `ccs-v${d.version}${d.status === 'approved' ? '' : '-draft'}.pdf`);
  }));

  // Only an approved, current version can go into a submission.
  app.get('/ccs-documents/:id/ectd', async c => asUser(db, actor(c.get('user')), null, async q => {
    const d = await loadDocument(q, c.req.param('id'));
    if (!d) return c.json({ error: 'Document not found' }, 404);
    if (d.status !== 'approved' || d.superseded) return c.json({ error: 'Only the current approved version can be exported' }, 409);
    if (!d.data.product || !d.data.dosageForm || !d.data.manufacturer) return c.json({ error: 'Product, dosage form and manufacturer are needed for the eCTD folder names' }, 400);
    const sequence = c.req.query('sequence') ?? '0000';
    if (!/^\d{4}$/.test(sequence)) return c.json({ error: 'The sequence number has four digits, for example 0001' }, 400);
    return sendFile(await ectdPackage(q, d, sequence), 'application/zip', `ccs-v${d.version}-ectd-${sequence}.zip`);
  }));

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
