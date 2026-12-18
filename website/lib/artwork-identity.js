import { createPublicKey, verify } from 'node:crypto';

const issuer = 'https://token.actions.githubusercontent.com';
export const audience = 'munjangsai-artwork-release';
const workflow = 'I-Need-Mac/Project-T/.github/workflows/artwork-release.yml@refs/heads/main';
const artworkPath = /^artwork\/(?:RYTA|theLAB|LastSignal|Items|website)\/[^/]+\.(?:jpg|png)$/;
let cache;

export function isArtworkDiff(comparison) {
  return ['ahead', 'identical'].includes(comparison?.status) && Array.isArray(comparison.files) &&
    comparison.files.length < 300 && comparison.files.every(file => file.status === 'modified' && artworkPath.test(file.filename));
}

async function githubKeys(refresh = false) {
  if (!refresh && cache && cache.until > Date.now()) return cache.keys;
  const response = await fetch(`${issuer}/.well-known/jwks`, { signal: AbortSignal.timeout(5000), redirect: 'error' });
  if (!response.ok) throw Error('GitHub signing keys unavailable');
  const { keys } = await response.json();
  cache = { keys, until: Date.now() + 5 * 60_000 };
  return keys;
}

export async function identifyArtworkPublisher(authorization, publishers, keys = githubKeys, now = Date.now() / 1000) {
  if (!publishers?.length || typeof authorization !== 'string' || authorization.length > 12000) return;
  const match = /^Bearer ([A-Za-z0-9_-]+)\.([A-Za-z0-9_-]+)\.([A-Za-z0-9_-]+)$/.exec(authorization);
  if (!match) return;
  const [, headerPart, claimPart, signature] = match;
  let header, claims;
  try {
    header = JSON.parse(Buffer.from(headerPart, 'base64url'));
    claims = JSON.parse(Buffer.from(claimPart, 'base64url'));
  } catch { return; }
  if (!header || !claims || header.alg !== 'RS256' || typeof header.kid !== 'string' || header.crit !== undefined) return;
  if (claims.iss !== issuer || claims.aud !== audience || claims.repository_id !== '567709112' ||
      claims.repository_owner_id !== '105097190' || claims.ref !== 'refs/heads/main' || claims.workflow_ref !== workflow ||
      !['push', 'workflow_dispatch'].includes(claims.event_name) || typeof claims.actor_id !== 'string' ||
      !publishers.includes(claims.actor_id) || !/^[0-9a-f]{40}$/.test(claims.sha ?? '') || !/^\d+$/.test(claims.run_id ?? '') ||
      ![claims.exp, claims.iat, claims.nbf].every(Number.isSafeInteger) || claims.exp <= now ||
      claims.nbf > now + 30 || claims.iat > now + 30 || claims.exp - claims.iat > 600) return;
  const find = list => list.find(key => key.kid === header.kid && key.kty === 'RSA' && key.use === 'sig');
  const jwk = find(await keys()) ?? find(await keys(true));
  if (!jwk || !verify('RSA-SHA256', Buffer.from(`${headerPart}.${claimPart}`),
    createPublicKey({ key: jwk, format: 'jwk' }), Buffer.from(signature, 'base64url'))) return;
  return { actor: claims.actor_id, sha: claims.sha, run: claims.run_id };
}
