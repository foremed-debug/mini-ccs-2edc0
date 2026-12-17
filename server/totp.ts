import { createHmac, randomBytes } from 'node:crypto';

const B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

export function base32(buf: Buffer) {
  let bits = '';
  for (const b of buf) bits += b.toString(2).padStart(8, '0');
  return (bits.match(/.{1,5}/g) ?? []).map(c => B32[parseInt(c.padEnd(5, '0'), 2)]).join('');
}

function unbase32(s: string) {
  const bits = [...s.toUpperCase().replace(/=+$/, '')].map(c => B32.indexOf(c).toString(2).padStart(5, '0')).join('');
  return Buffer.from((bits.match(/.{8}/g) ?? []).map(b => parseInt(b, 2)));
}

export const newSecret = () => base32(randomBytes(20));

/** RFC 6238 code (SHA-1, 30 s steps) for one time step. */
export function totp(secret: string, step: number, digits = 6) {
  const msg = Buffer.alloc(8);
  msg.writeBigUInt64BE(BigInt(step));
  const h = createHmac('sha1', unbase32(secret)).update(msg).digest();
  const o = h[h.length - 1] & 0xf;
  return String((h.readUInt32BE(o) & 0x7fffffff) % 10 ** digits).padStart(digits, '0');
}

/** Returns the matching time step (one step of clock drift allowed), or null. Callers must reject steps already used. */
export function matchStep(secret: string, code: string, now = Date.now()) {
  const t = Math.floor(now / 30000);
  for (const s of [t, t - 1, t + 1]) if (/^\d{6}$/.test(code) && totp(secret, s) === code) return s;
  return null;
}

export const otpauthUri = (secret: string, email: string) =>
  `otpauth://totp/CCS-eCTD:${encodeURIComponent(email)}?secret=${secret}&issuer=CCS-eCTD`;
