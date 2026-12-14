// POST /download adapter. The host supplies its receipt verifier and private CDN signer.
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';

export async function storeDownload(request, { directory, verify, sign }) {
  if (request.method !== 'POST') return new Response(null, { status: 405 });
  const input = await request.json().catch(() => null);
  const index = JSON.parse(await readFile(join(directory, 'public/catalog.json'), 'utf8'));
  const listing = index.find(p => p.id === input?.id && p.version === input.version && p.store.sku === input.sku);
  if (!listing) return new Response(null, { status: 404 });
  const { id, version, platform, transactionId, purchaseToken } = input;
  const proof = platform === 'ios' ? transactionId : platform === 'android' ? purchaseToken : null;
  if (typeof proof !== 'string' || !proof || typeof verify !== 'function') return new Response(null, { status: 403 });
  const grant = await verify({ platform, proof, sku: listing.store.sku }, request);
  if (grant?.active !== true || grant.sku !== listing.store.sku || grant.platform !== platform) {
    return new Response(null, { status: 403 });
  }
  const path = id + '/' + version + '/';
  const pack = JSON.parse(await readFile(join(directory, 'private', path, 'pack.json'), 'utf8'));
  const urls = Object.fromEntries(await Promise.all(Object.values(pack.assets).map(async ({ file }) =>
    [file, await sign(path + file)])));
  return Response.json({ pack, urls }, { headers: { 'Cache-Control': 'private, no-store' } });
}
