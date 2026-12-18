import { createHash } from 'node:crypto';

export const keyIdPattern = /^[\da-f]{32}$/;

export function artworkProof(id, timestamp, nonce, authorization, body) {
  const digest = value => createHash('sha256').update(value).digest('hex');
  return Buffer.from(JSON.stringify(['munjangsai-artwork-v1', id, timestamp, nonce,
    digest(authorization), digest(body)]));
}
