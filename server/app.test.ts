import { beforeAll, describe, expect, it } from 'vitest';
import { createApp } from './app';
import { openDb, type Db } from './db';
import { addUser } from './users';

const PW = 'correct horse battery';
let db: Db;
let app: ReturnType<typeof createApp>;

async function login(email: string, password = PW) {
  const res = await app.request('/api/auth/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email, password }) });
  const cookie = res.headers.get('set-cookie')?.split(';')[0] ?? '';
  const call = async (method: string, path: string, body?: unknown) => {
    const r = await app.request(`/api${path}`, { method, headers: { cookie, 'content-type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body) });
    return { status: r.status, json: await r.json() as any };
  };
  return { status: res.status, call };
}

beforeAll(async () => {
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
    for (let i = 0; i < 4; i++) expect((await login('lock@acme.test', 'nope')).status).toBe(401);
    expect((await login('lock@acme.test', 'nope')).status).toBe(423);
    expect((await login('lock@acme.test')).status).toBe(423);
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
