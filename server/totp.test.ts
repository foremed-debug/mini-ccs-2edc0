import { expect, it } from 'vitest';
import { base32, matchStep, totp } from './totp';

it('matches the RFC 6238 SHA-1 test vectors', () => {
  const secret = base32(Buffer.from('12345678901234567890'));
  expect(totp(secret, Math.floor(59 / 30), 8)).toBe('94287082');
  expect(totp(secret, Math.floor(1111111109 / 30), 8)).toBe('07081804');
  expect(totp(secret, Math.floor(20000000000 / 30), 8)).toBe('65353130');
});

it('accepts one step of drift and nothing else', () => {
  const secret = base32(Buffer.from('12345678901234567890'));
  const now = 1_700_000_000_000, t = Math.floor(now / 30000);
  expect(matchStep(secret, totp(secret, t - 1), now)).toBe(t - 1);
  expect(matchStep(secret, totp(secret, t - 2), now)).toBeNull();
  expect(matchStep(secret, 'abcdef', now)).toBeNull();
});
