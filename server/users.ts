import { hashPassword } from './auth.js';
import type { Db } from './db.js';

/** Creates the tenant if needed and adds a user to it. */
export async function addUser(db: Db, u: { tenant: string; email: string; name: string; role: string; password: string }) {
  if (u.password.length < 12) throw new Error('Password must be at least 12 characters');
  const hash = await hashPassword(u.password);
  return db.tx(async q => {
    let [t] = await q('SELECT id FROM tenants WHERE name = $1', [u.tenant]);
    if (!t) [t] = await q('INSERT INTO tenants (name) VALUES ($1) RETURNING id', [u.tenant]);
    const [row] = await q(
      'INSERT INTO users (tenant_id, email, full_name, role, password_hash) VALUES ($1, $2, $3, $4, $5) RETURNING id, tenant_id',
      [t.id, u.email, u.name, u.role, hash]
    );
    return row as { id: string; tenant_id: string };
  });
}
