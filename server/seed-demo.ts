// Demo users for trying the app locally: npm run demo:seed. Never run against a real (GMP) database.
// Running it again resets the four demo users: password, lockout and two-factor, so each one
// signs in fresh and scans a new QR code. Stop the app (npm run dev) before running it.
import { resolve } from 'node:path';
import { hashPassword } from './auth.js';
import { openDb } from './db.js';
import { addUser } from './users.js';

const PASSWORD = 'Demo-Password-2026';
const USERS = [
  ['admin@demo.test', 'Ada Admin', 'admin'],
  ['approver@demo.test', 'Amir Approver', 'approver'],
  ['editor@demo.test', 'Eva Editor', 'editor'],
  ['viewer@demo.test', 'Victor Viewer', 'viewer'],
] as const;

// The demo password is published in TESTING.md, so these users must never exist on a hosted database.
if (process.env.DATABASE_URL && process.env.ALLOW_DEMO_SEED !== 'yes') {
  console.error('DATABASE_URL is set: refusing to add demo users with a published password to a hosted database.');
  process.exit(1);
}
const dir = process.env.DATABASE_URL ? undefined : '.data/pglite';
console.log(`Database: ${dir ? resolve(dir) : 'DATABASE_URL'}`);
const db = await openDb(undefined, dir);
for (const [email, name, role] of USERS) {
  const [existing] = await db.tx(q => q('SELECT id FROM users WHERE lower(email) = $1', [email]));
  if (!existing) {
    await addUser(db, { tenant: 'Demo Site', email, name, role, password: PASSWORD });
    console.log(`Added ${email} (${role})`);
    continue;
  }
  const hash = await hashPassword(PASSWORD);
  await db.tx(async q => {
    await q(`SELECT set_config('app.reason', 'Demo user reset by npm run demo:seed', true)`);
    await q(
      `UPDATE users SET password_hash = $2, password_changed_at = now(), must_change_password = false, failed_logins = 0,
         locked_until = NULL, totp_enabled = false, totp_secret = NULL, totp_last_step = 0, active = true, role = $3 WHERE id = $1`,
      [existing.id, hash, role]
    );
    await q('DELETE FROM sessions WHERE user_id = $1', [existing.id]);
  });
  console.log(`Reset ${email} (${role}): password, lockout and two-factor`);
}
console.log(`Password for all demo users: ${PASSWORD}`);
console.log('Delete any old CCS-eCTD entries for these users from your authenticator app; each user scans a new QR code at the next sign-in.');
process.exit(0);
