// Usage: npm run user:add -- <tenant> <email> "<full name>" <viewer|editor|approver|admin>
// Reads the password from the CCS_PASSWORD environment variable.
import { openDb } from './db.js';
import { addUser } from './users.js';

const [tenant, email, name, role] = process.argv.slice(2);
if (!role) {
  console.error('Usage: npm run user:add -- <tenant> <email> "<full name>" <viewer|editor|approver|admin>');
  process.exit(1);
}
const password = process.env.CCS_PASSWORD ?? '';
const db = await openDb(undefined, process.env.DATABASE_URL ? undefined : '.data/pglite');
const u = await addUser(db, { tenant, email, name, role, password });
console.log(`Added ${email} (${role}) to ${tenant}: ${u.id}`);
process.exit(0);
