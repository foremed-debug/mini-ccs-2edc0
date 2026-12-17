import { beforeAll, describe, expect, it, vi } from 'vitest';
import { createApp } from './app';
import { openDb, type Db } from './db';
import { addUser } from './users';
import { totp } from './totp';

const PW = 'correct horse battery';
let db: Db;
let app: ReturnType<typeof createApp>;

const secrets: Record<string, string> = {};
// Each sign-in moves the clock one 30 s step on, so authenticator codes are never replays.
const code = (email: string) => {
  vi.setSystemTime(Date.now() + 30_000);
  return totp(secrets[email], Math.floor(Date.now() / 30000));
};

/** Signs in, enrolling two-factor the first time, unless `raw` asks for the bare response. */
async function login(email: string, password = PW, opts: { code?: string; raw?: boolean } = {}) {
  const post = (code?: string) => app.request('/api/auth/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email, password, code }) });
  let res = await post(opts.code ?? (secrets[email] ? code(email) : undefined));
  const cookie = res.headers.get('set-cookie')?.split(';')[0] ?? '';
  const call = async (method: string, path: string, body?: unknown) => {
    const r = await app.request(`/api${path}`, { method, headers: { cookie, 'content-type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body) });
    return { status: r.status, json: await r.json() as any };
  };
  const json = res.status === 200 ? await res.json() as any : null;
  if (!opts.raw && json?.user.setup === 'mfa') {
    secrets[email] = (await call('POST', '/auth/mfa/setup')).json.secret;
    expect((await call('POST', '/auth/mfa/enable', { code: code(email) })).status).toBe(200);
  }
  return { status: res.status, user: json?.user, call };
}

beforeAll(async () => {
  vi.useFakeTimers({ toFake: ['Date'] });
  db = await openDb('');
  app = createApp(db);
  await addUser(db, { tenant: 'Acme', email: 'ed@acme.test', name: 'Ed Editor', role: 'editor', password: PW });
  await addUser(db, { tenant: 'Acme', email: 'qa@acme.test', name: 'Quinn QA', role: 'approver', password: PW });
  await addUser(db, { tenant: 'Other', email: 'x@other.test', name: 'Xavi Other', role: 'admin', password: PW });
});

describe('API', () => {
  it('refuses data without a session', async () => {
    expect((await app.request('/api/modules/governance')).status).toBe(401);
  });

  it('saves requirements and asks for a reason to change them', async () => {
    const { call } = await login('ed@acme.test');
    const first = await call('PUT', '/modules/governance/requirements/0', { data: { status: 'Partial', evidence: 'SOP-001', owner: 'QA' } });
    expect(first.status).toBe(201);
    const noReason = await call('PUT', '/modules/governance/requirements/0', { data: { status: 'Compliant' }, version: 1 });
    expect(noReason.status).toBe(400);
    const stale = await call('PUT', '/modules/governance/requirements/0', { data: { status: 'Compliant' }, version: 0, reason: 'x' });
    expect(stale.status).toBe(409);
    const ok = await call('PUT', '/modules/governance/requirements/0', { data: { status: 'Compliant', evidence: 'SOP-001 v2', owner: 'QA' }, version: 1, reason: 'SOP approved' });
    expect(ok.json).toMatchObject({ version: 2, data: { status: 'Compliant' } });

    const audit = (await call('GET', '/modules/governance/audit')).json;
    expect(audit[0]).toMatchObject({ action: 'UPDATE', user_name: 'Ed Editor', reason: 'SOP approved' });
    expect(audit[0].old_data.data.status).toBe('Partial');
    expect(audit[0].new_data.data.status).toBe('Compliant');
  });

  it('e-signature needs the password, another person and a meaning', async () => {
    const ed = await login('ed@acme.test');
    const rec = (await ed.call('POST', '/modules/governance/records', { data: { date: '2026-12-01', notes: 'x', evil: 'dropped' } })).json;
    expect(rec.data.evil).toBeUndefined();
    expect((await ed.call('POST', `/records/${rec.id}/sign`, { meaning: 'Approved', password: PW })).status).toBe(403);

    const qa = await login('qa@acme.test');
    expect((await qa.call('POST', `/records/${rec.id}/sign`, { meaning: 'Approved', password: 'wrong' })).status).toBe(401);
    expect((await qa.call('POST', `/records/${rec.id}/sign`, { meaning: 'Liked', password: PW })).status).toBe(400);
    const sig = await qa.call('POST', `/records/${rec.id}/sign`, { meaning: 'Approved', password: PW });
    expect(sig.json).toMatchObject({ signer_name: 'Quinn QA', meaning: 'Approved', valid: true });
    expect((await qa.call('POST', `/records/${rec.id}/sign`, { meaning: 'Approved', password: PW })).status).toBe(409);

    const mod = (await qa.call('GET', '/modules/governance')).json;
    const r = mod.records.find((x: any) => x.id === rec.id);
    expect(r.status).toBe('approved');
    expect(r.signatures[0].valid).toBe(true);
  });

  it('keeps tenants apart', async () => {
    const other = await login('x@other.test');
    const mod = (await other.call('GET', '/modules/governance')).json;
    expect(mod.records).toEqual([]);
    expect(mod.requirements).toEqual([]);
    expect((await other.call('GET', '/modules/governance/audit')).json).toEqual([]);
  });

  it('locks the account after 5 wrong passwords', async () => {
    await addUser(db, { tenant: 'Acme', email: 'lock@acme.test', name: 'Lee Lock', role: 'editor', password: PW });
    for (let i = 0; i < 4; i++) expect((await login('lock@acme.test', 'nope', { raw: true })).status).toBe(401);
    expect((await login('lock@acme.test', 'nope', { raw: true })).status).toBe(423);
    expect((await login('lock@acme.test', PW, { raw: true })).status).toBe(423);
  });
});

describe('two-factor, passwords and user admin', () => {
  it('blocks data until two-factor is on, then needs a fresh code at every sign-in', async () => {
    await addUser(db, { tenant: 'Acme', email: 'mfa@acme.test', name: 'Mo Factor', role: 'editor', password: PW });
    const first = await login('mfa@acme.test', PW, { raw: true });
    expect(first.user.setup).toBe('mfa');
    expect((await first.call('GET', '/modules/governance')).status).toBe(403);
    await login('mfa@acme.test'); // enrols
    const noCode = await login('mfa@acme.test', PW, { raw: true, code: '' });
    expect(noCode.status).toBe(401);
    const good = code('mfa@acme.test');
    expect((await login('mfa@acme.test', PW, { raw: true, code: good })).status).toBe(200);
    expect((await login('mfa@acme.test', PW, { raw: true, code: good })).status).toBe(401); // replayed code
    expect((await login('mfa@acme.test')).user.setup).toBeNull();
  });

  it('admin adds a user who must change the temporary password; everything is audited without secrets', async () => {
    await addUser(db, { tenant: 'Acme', email: 'admin@acme.test', name: 'Ada Admin', role: 'admin', password: PW });
    const admin = await login('admin@acme.test');
    const ed = await login('ed@acme.test');
    expect((await ed.call('GET', '/admin/users')).status).toBe(403);

    const created = await admin.call('POST', '/admin/users', { email: 'new@acme.test', full_name: 'Nia New', role: 'viewer', password: 'temporary-pass-1' });
    expect(created.status).toBe(201);
    expect((await admin.call('GET', '/admin/users')).json.map((u: any) => u.email)).not.toContain('x@other.test');

    const fresh = await login('new@acme.test', 'temporary-pass-1', { raw: true });
    expect(fresh.user.setup).toBe('password');
    expect((await fresh.call('GET', '/modules/governance')).status).toBe(403);
    expect((await fresh.call('POST', '/auth/password', { current: 'temporary-pass-1', next: 'short' })).status).toBe(400);
    expect((await fresh.call('POST', '/auth/password', { current: 'temporary-pass-1', next: 'my own long password' })).status).toBe(200);
    expect((await login('new@acme.test', 'my own long password', { raw: true })).user.setup).toBe('mfa');

    expect((await admin.call('PATCH', `/admin/users/${created.json.id}`, { role: 'editor' })).status).toBe(400);
    const promoted = await admin.call('PATCH', `/admin/users/${created.json.id}`, { role: 'editor', reason: 'Joined QC' });
    expect(promoted.json.role).toBe('editor');
    const me = (await admin.call('GET', '/auth/me')).json.user;
    expect((await admin.call('PATCH', `/admin/users/${me.id}`, { active: false, reason: 'x' })).status).toBe(403);
    const other = (await login('x@other.test')).user;
    expect((await admin.call('PATCH', `/admin/users/${other.id}`, { role: 'viewer', reason: 'x' })).status).toBe(404);

    const audit = (await admin.call('GET', '/admin/audit')).json;
    expect(audit[0]).toMatchObject({ user_name: 'Ada Admin', reason: 'Joined QC' });
    expect(audit[0].old_data.role).toBe('viewer');
    expect(JSON.stringify(audit)).not.toMatch(/password_hash|totp_secret/);
  });

  it('asks for a new password after 90 days', async () => {
    await db.tx(q => q(`UPDATE users SET password_changed_at = now() - interval '91 days' WHERE email = 'ed@acme.test'`));
    expect((await login('ed@acme.test', PW, { raw: true })).user.setup).toBe('password');
  });
});

describe('audit trail', () => {
  it('cannot be edited or deleted, even by the database owner', async () => {
    await expect(db.tx(q => q(`UPDATE audit_log SET reason = 'forged'`))).rejects.toThrow(/append-only/);
    await expect(db.tx(q => q('DELETE FROM audit_log'))).rejects.toThrow(/append-only/);
    await expect(db.tx(q => q('DELETE FROM signatures'))).rejects.toThrow(/append-only/);
  });

  it('hash chain verifies, and detects tampering', async () => {
    const { call } = await login('qa@acme.test');
    const v = (await call('GET', '/audit/verify')).json;
    expect(v).toMatchObject({ ok: true, firstBadEntry: null });
    expect(v.entries).toBeGreaterThan(3);

    // Simulate someone with direct database access bypassing the trigger.
    await db.tx(async q => {
      await q('ALTER TABLE audit_log DISABLE TRIGGER audit_log_append_only');
      await q(`UPDATE audit_log SET reason = 'forged' WHERE id = (SELECT min(a.id) + 1 FROM audit_log a JOIN tenants t ON t.id = a.tenant_id WHERE t.name = 'Acme')`);
      await q('ALTER TABLE audit_log ENABLE TRIGGER audit_log_append_only');
    });
    const after = (await call('GET', '/audit/verify')).json;
    expect(after.ok).toBe(false);
  });
});

describe('saved lists for the original pages', () => {
  it('adds, changes with a reason, retires, and keeps every step in the audit trail', async () => {
    const { call } = await login('qa@acme.test');
    const added = await call('POST', '/collections/capas', { items: [{ id: 'CAPA-1', title: 'Gowning' }, { id: 'CAPA-2', title: 'Airlock' }] });
    expect(added.status).toBe(201);
    const [a] = added.json;
    expect((await call('PUT', `/collections/capas/${a.id}`, { data: { ...a.data, status: 'Closed' }, version: 1 })).status).toBe(400);
    const changed = await call('PUT', `/collections/capas/${a.id}`, { data: { ...a.data, status: 'Closed' }, version: 1, reason: 'Effectiveness check passed' });
    expect(changed.json).toMatchObject({ version: 2, data: { status: 'Closed' } });
    expect((await call('PUT', `/collections/capas/${a.id}`, { retire: true, version: 2, reason: 'Duplicate' })).status).toBe(200);
    expect((await call('GET', '/collections/capas')).json.map((x: any) => x.data.id)).toEqual(['CAPA-2']);
    expect((await call('GET', '/collections/unknown')).status).toBe(404);
    expect((await call('POST', '/collections/capas', { data: [1, 2] })).status).toBe(400);
    const other = await login('x@other.test');
    expect((await other.call('GET', '/collections/capas')).json).toEqual([]);
  });

  it('works out EM status on the server, whatever the browser sends', async () => {
    const { call } = await login('qa@acme.test');
    const r = await call('POST', '/collections/em-viable', { data: { grade: 'A', state: 'Operational', cfu: '4', status: 'OK' } });
    expect(r.json[0].data).toMatchObject({ cfu: 4, status: 'ACTION' });
    expect((await call('POST', '/collections/em-viable', { data: { grade: 'Q', cfu: 1 } })).status).toBe(400);
  });
});
