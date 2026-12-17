import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import type { Db, Query, Row } from './db.js';
import { matchStep } from './totp.js';

const MAX_FAILS = 5;
const LOCK_MINUTES = 15;
const IDLE_MINUTES = 30;
export const PASSWORD_DAYS = 90;

const kdf = (pw: string, salt: string) =>
  new Promise<Buffer>((ok, fail) => scrypt(pw.normalize('NFKC'), salt, 64, { N: 16384, r: 16, p: 1, maxmem: 64 * 1024 * 1024 }, (e, k) => (e ? fail(e) : ok(k))));

export async function hashPassword(pw: string) {
  const salt = randomBytes(16).toString('hex');
  return `${salt}:${(await kdf(pw, salt)).toString('hex')}`;
}

async function passwordMatches(pw: string, stored: string) {
  const [salt, hex] = stored.split(':');
  const want = Buffer.from(hex, 'hex');
  const got = await kdf(pw, salt);
  return got.length === want.length && timingSafeEqual(got, want);
}

const sha = (s: string) => createHash('sha256').update(s).digest('hex');

export type User = {
  id: string; tenant_id: string; email: string; full_name: string; role: string;
  /** Set when the user must change the password or enrol two-factor before using the app. */
  setup: 'password' | 'mfa' | null;
};

async function fail(q: Query, u: Row) {
  const fails = u.failed_logins + 1;
  await q(
    `UPDATE users SET failed_logins = $2 % ${MAX_FAILS}, locked_until = CASE WHEN $2 >= ${MAX_FAILS} THEN now() + interval '${LOCK_MINUTES} minutes' END WHERE id = $1`,
    [u.id, fails]
  );
  return fails >= MAX_FAILS ? 'locked' as const : null;
}

/**
 * Checks a password (and the authenticator code when `code` is given and the user has two-factor on)
 * and applies the lockout. Used for sign-in and for every e-signature, so wrong signing passwords count too.
 */
export async function checkPassword(db: Db, where: { email?: string; id?: string }, pw: string, code?: string): Promise<User | 'locked' | 'mfa' | null> {
  return db.tx(async q => {
    const [u] = await q(
      `SELECT *, coalesce(locked_until > now(), false) AS locked, password_changed_at < now() - interval '${PASSWORD_DAYS} days' AS expired FROM users WHERE active AND ${where.id ? 'id = $1' : 'lower(email) = lower($1)'} FOR UPDATE`,
      [where.id ?? where.email]
    );
    if (!u) return null;
    if (u.locked) return 'locked';
    if (!(await passwordMatches(pw, u.password_hash))) return fail(q, u);
    if (code !== undefined && u.totp_enabled) {
      if (!code) return 'mfa';
      const step = matchStep(u.totp_secret, code);
      if (step === null || step <= Number(u.totp_last_step)) return fail(q, u); // wrong or replayed code
      await q('UPDATE users SET totp_last_step = $2 WHERE id = $1', [u.id, step]);
    }
    if (u.failed_logins) await q('UPDATE users SET failed_logins = 0 WHERE id = $1', [u.id]);
    return pick(u);
  });
}

const pick = (u: Row): User => ({
  id: u.id, tenant_id: u.tenant_id, email: u.email, full_name: u.full_name, role: u.role,
  setup: u.must_change_password || u.expired ? 'password' : u.totp_enabled ? null : 'mfa',
});

export async function createSession(db: Db, userId: string) {
  const token = randomBytes(32).toString('base64url');
  await db.tx(q => q(`INSERT INTO sessions (token_hash, user_id, expires_at) VALUES ($1, $2, now() + interval '${IDLE_MINUTES} minutes')`, [sha(token), userId]));
  return token;
}

/** Returns the session's user and slides the idle timeout forward. */
export async function sessionUser(db: Db, token: string | undefined): Promise<User | null> {
  if (!token) return null;
  return db.tx(async q => {
    const [u] = await q(
      `UPDATE sessions s SET expires_at = now() + interval '${IDLE_MINUTES} minutes'
         FROM users u WHERE s.token_hash = $1 AND s.expires_at > now() AND u.id = s.user_id AND u.active
       RETURNING u.*, u.password_changed_at < now() - interval '${PASSWORD_DAYS} days' AS expired`,
      [sha(token)]
    );
    return u ? pick(u) : null;
  });
}

export const endSession = (db: Db, token: string) => db.tx(q => q('DELETE FROM sessions WHERE token_hash = $1', [sha(token)]));
