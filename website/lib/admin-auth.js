import { createHash, timingSafeEqual } from 'node:crypto';

export function authorized(req) {
  const key = /^Bearer ([\w-]{43})$/.exec(req.headers.authorization ?? '')?.[1];
  const expected = process.env.STORE_ADMIN_HASH?.trim();
  return key && /^[\da-f]{64}$/.test(expected) &&
    timingSafeEqual(createHash('sha256').update(key).digest(),Buffer.from(expected,'hex'));
}
