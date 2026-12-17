// Demo users for trying the app locally: npm run demo:seed. Never run against a real (GMP) database.
import { openDb } from './db';
import { addUser } from './users';

const PASSWORD = 'Demo-Password-2026';
const USERS = [
  ['admin@demo.test', 'Ada Admin', 'admin'],
  ['approver@demo.test', 'Amir Approver', 'approver'],
  ['editor@demo.test', 'Eva Editor', 'editor'],
  ['viewer@demo.test', 'Victor Viewer', 'viewer'],
] as const;

const db = await openDb(undefined, process.env.DATABASE_URL ? undefined : '.data/pglite');
for (const [email, name, role] of USERS) {
  try {
    await addUser(db, { tenant: 'Demo Site', email, name, role, password: PASSWORD });
    console.log(`Added ${email} (${role})`);
  } catch {
    console.log(`${email} already exists, skipped`);
  }
}
console.log(`Password for all demo users: ${PASSWORD}`);
process.exit(0);
