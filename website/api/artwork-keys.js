import { roleFor } from '../lib/admin-auth.js';
import { issueArtworkKey, listArtworkKeys, publishers, revokeArtworkKey, withArtworkKeys } from '../lib/artwork-keys.js';
import { keyIdPattern } from '../lib/artwork-proof.js';

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'private, no-store');
  const fail = status => res.status(status).json({ error: status });
  if (roleFor(req) !== 'admin') return fail(403);
  try {
    if (req.method === 'GET') return res.json(await withArtworkKeys(db => ({ actors: publishers(), keys: listArtworkKeys(db) })));
    if (req.method !== 'POST') return fail(405);
    if (!req.headers['content-type']?.startsWith('application/json') || Number(req.headers['content-length']) > 1024) return fail(400);
    const { action, actor, label, id } = req.body ?? {};
    if (action === 'issue' && publishers().includes(actor) && typeof label === 'string' && label.trim() && label.length <= 50) {
      const { issued, keys } = await withArtworkKeys(db => ({
        issued: issueArtworkKey(db, actor, label.trim()), keys: listArtworkKeys(db), write: true,
      }));
      return res.status(201).json({ issued, keys });
    }
    if (action === 'revoke' && typeof id === 'string' && keyIdPattern.test(id)) {
      const result = await withArtworkKeys(db => {
        const write = revokeArtworkKey(db, id);
        return { write, keys: listArtworkKeys(db) };
      });
      return result.write ? res.json({ keys: result.keys }) : fail(409);
    }
    return fail(400);
  } catch {
    return fail(503);
  }
}
