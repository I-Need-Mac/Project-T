import { createHash, timingSafeEqual } from 'node:crypto';

const expected = Buffer.from('d121a3138cfcac1445829ee6e8d44b9ec576c5df4f7c94b919b1b6aa058c22ab', 'hex');

export function validRoute(value) {
  return typeof value === 'string' && /^[a-f0-9]{64}$/.test(value)
    && timingSafeEqual(createHash('sha256').update(value).digest(), expected);
}
