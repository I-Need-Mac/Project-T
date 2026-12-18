import { createHash, timingSafeEqual } from 'node:crypto';

export function roleFor(req) {
  const key = /^Bearer ([\w-]{43})$/.exec(req.headers.authorization ?? '')?.[1];
  if (!key) return null;
  const hash = createHash('sha256').update(key).digest();
  const matches = value => {
    const expected = value?.trim();
    return /^[\da-f]{64}$/.test(expected) && timingSafeEqual(hash,Buffer.from(expected,'hex'));
  };
  // A misconfigured duplicate credential must not elevate an editor.
  if (matches(process.env.STORY_EDITOR_HASH)) return 'editor';
  if (matches(process.env.STORE_ADMIN_HASH)) return 'admin';
  return null;
}

export function editorRequest(req, params) {
  if (params.has('seed')) return false;
  if (req.method === 'GET') return ['overview','scene','media','history'].some(k=>params.has(k));
  return req.method === 'POST' && (params.has('overview') || !!params.get('scene'));
}
