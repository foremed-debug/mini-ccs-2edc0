import { SCHEMA } from './schema.js';

export type Row = Record<string, any>;
export type Query = (sql: string, params?: unknown[]) => Promise<Row[]>;

export interface Db {
  /** Runs fn in one transaction. */
  tx<T>(fn: (q: Query) => Promise<T>): Promise<T>;
}


/** Postgres (e.g. Neon) when DATABASE_URL is set, otherwise an embedded PGlite database (dev and tests). */
export async function openDb(url = process.env.DATABASE_URL, dataDir?: string): Promise<Db> {
  let db: Db;
  let exec: (sql: string) => Promise<unknown>;
  if (url) {
    const { default: pg } = await import('pg');
    const pool = new pg.Pool({ connectionString: url });
    exec = sql => pool.query(sql);
    db = {
      async tx(fn) {
        const c = await pool.connect();
        try {
          await c.query('BEGIN');
          const out = await fn(async (sql, p) => (await c.query(sql, p as any[])).rows);
          await c.query('COMMIT');
          return out;
        } catch (e) {
          await c.query('ROLLBACK').catch(() => {});
          throw e;
        } finally {
          c.release();
        }
      },
    };
  } else {
    const { PGlite } = await import('@electric-sql/pglite');
    if (dataDir) (await import('node:fs')).mkdirSync(dataDir, { recursive: true });
    const lite = new PGlite(dataDir);
    exec = sql => lite.exec(sql);
    db = { tx: fn => lite.transaction(t => fn(async (sql, p) => (await t.query<Row>(sql, p)).rows)) };
  }
  await exec(SCHEMA);
  return db;
}

export interface Actor { userId: string; userName: string; tenantId: string }

/** Transaction scoped to one tenant (row-level security) with the audit trail's who and why set. */
export function asUser<T>(db: Db, a: Actor, reason: string | null, fn: (q: Query) => Promise<T>) {
  return db.tx(async q => {
    await q(
      `SELECT set_config('app.tenant_id', $1, true), set_config('app.user_id', $2, true),
              set_config('app.user_name', $3, true), set_config('app.reason', $4, true)`,
      [a.tenantId, a.userId, a.userName, reason ?? '']
    );
    await q('SET LOCAL ROLE app_user');
    return fn(q);
  });
}
