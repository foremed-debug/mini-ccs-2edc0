import { beforeAll, expect, it } from 'vitest';
import { createApp } from './app';
import { openDb, type Db } from './db';

let db: Db;
const post = (app: ReturnType<typeof createApp>, body: object) =>
  app.request('/api/setup', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
const admin = { site: 'Dubai Plant 1', full_name: 'Fatima Admin', email: 'Fatima@Example.test', password: 'a long first password' };

beforeAll(async () => { db = await openDb(''); });

it('lets the holder of the setup code create the first administrator once', async () => {
  const off = createApp(db, {});
  expect(await (await off.request('/api/setup')).json()).toEqual({ needed: true, enabled: false });
  expect((await post(off, { ...admin, token: '' })).status).toBe(403);

  const app = createApp(db, { setupToken: 'code-0123456789abcdef' });
  expect((await post(app, { ...admin, token: 'guess' })).status).toBe(403);
  expect((await post(app, { ...admin, token: 'code-0123456789abcdef', password: 'short' })).status).toBe(400);
  expect((await post(app, { ...admin, token: 'code-0123456789abcdef' })).status).toBe(201);
  expect(await (await app.request('/api/setup')).json()).toEqual({ needed: false, enabled: true });
  expect((await post(app, { ...admin, email: 'second@example.test', token: 'code-0123456789abcdef' })).status).toBe(409);

  const login = await app.request('/api/auth/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: 'fatima@example.test', password: admin.password }) });
  expect((await login.json() as any).user).toMatchObject({ role: 'admin', setup: 'mfa' });
  const [row] = await db.tx(q => q(`SELECT reason FROM audit_log WHERE table_name = 'users' ORDER BY id DESC LIMIT 1`));
  expect(row.reason).toBe('First administrator created at setup');
});
