import { createHash, createHmac } from 'node:crypto';
import { identifyArtworkPublisher, isArtworkDiff } from '../lib/artwork-identity.js';
import { publishers as allowedPublishers, verifyArtworkKey, withArtworkKeys } from '../lib/artwork-keys.js';

const project = 'wjuchinjswbgafmnsraz';
const team = 'team_n952WD4bs6LUX6sQz9q7WQQ1';
const webProject = 'prj_hKQ2VcrokmbNp5OQj3Dn3h2K7tKR';
const stories = ['RYTA', 'theLAB', 'LastSignal'];
const templateHash = '1f5fe4c62727e23fa3e4dd88ed6d8dc1e75f2cc401459514a0c534c154e33e45';
const mediaPath = /^story-(?:preview|media)\/(?:RYTA|theLAB|LastSignal)\/\d+\/\d+_[\da-f]{32}\.(?:jpg|png|webp|wav|mp3|m4a)$/;
const filePath = /^(?:package(?:-lock)?\.json|vercel\.json|(?:api|lib|public)\/[A-Za-z0-9_./-]+)$/;
const json = value => ({ headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(value) });
const hash = (algorithm, value) => createHash(algorithm).update(value).digest('hex');
const mutations = new Set(['init-media', 'close-media', 'publish-story', 'web-deploy']);
let trustedDiff;

async function provider(url, token, method = 'GET', options = {}) {
  const response = await fetch(url, { ...options, method, redirect: 'error', signal: AbortSignal.timeout(45_000),
    headers: { ...options.headers, Authorization: `Bearer ${token}` } });
  if (!response.ok && !(method === 'DELETE' && response.status === 404)) {
    throw Error(`${new URL(url).hostname} ${method}: HTTP ${response.status}`);
  }
  return response;
}

function sql(query, parameters = [], read_only = false) {
  return provider(`https://api.supabase.com/v1/projects/${project}/database/query`,
    process.env.ARTWORK_SUPABASE_TOKEN, 'POST', json({ query, parameters, read_only }));
}

function vercel(path, method, options) {
  return provider(`https://api.vercel.com${path}?teamId=${team}`, process.env.ARTWORK_VERCEL_TOKEN, method, options);
}

async function assertMainHead(sha, publishers) {
  const response = await fetch('https://api.github.com/repos/I-Need-Mac/Project-T/commits/main', {
    headers: { 'User-Agent': 'munjangsai-artwork-release' }, signal: AbortSignal.timeout(5000), redirect: 'error',
  });
  if (!response.ok) throw Error(`GitHub main: HTTP ${response.status}`);
  const commit = await response.json();
  if (commit.sha !== sha) throw Error('Commit is no longer main HEAD');
  if (process.env.ARTWORK_REQUIRE_VERIFIED_COMMIT === '1' &&
      (!commit.commit?.verification?.verified || !publishers.includes(String(commit.author?.id)))) {
    throw Error('Commit is not signed by an allowed author');
  }
}

async function assertTrustedArtwork(sha) {
  const base = process.env.ARTWORK_TRUSTED_SHA;
  if (!/^[\da-f]{40}$/.test(base ?? '')) throw Error('Approved baseline is not configured');
  if (trustedDiff?.sha === sha && trustedDiff.base === base && trustedDiff.until > Date.now()) return trustedDiff.result;
  const result = (async () => {
    const response = await fetch(`https://api.github.com/repos/I-Need-Mac/Project-T/compare/${base}...${sha}`, {
      headers: { 'User-Agent': 'munjangsai-artwork-release' }, signal: AbortSignal.timeout(8000), redirect: 'error',
    });
    if (!response.ok || !isArtworkDiff(await response.json())) throw Error('Commit changes files outside approved artwork');
  })();
  trustedDiff = { sha, base, result, until: Date.now() + 60_000 };
  return result;
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'private, no-store');
  const fail = (status, error) => res.status(status).json({ error });
  if (req.method !== 'POST') return fail(405, 'POST required');
  const publishers = allowedPublishers();
  try {
    const identity = await identifyArtworkPublisher(req.headers.authorization, publishers);
    if (!identity) return fail(403, 'Publisher not authorized');
    if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body)) return fail(400, 'Expected a JSON object');
    const { action, ...data } = req.body ?? {};
    const proof = await withArtworkKeys(db => verifyArtworkKey(db, identity, req.headers, req.body, mutations.has(action)));
    if (!proof.allowed) return fail(403, 'Artwork key invalid or revoked');
    if (!process.env.ARTWORK_SUPABASE_TOKEN || !process.env.ARTWORK_VERCEL_TOKEN) return fail(503, 'Release credentials are not configured');
    const slug = `story-artwork-${identity.run}`;
    const functions = `https://api.supabase.com/v1/projects/${project}/functions`;
    const supabase = process.env.ARTWORK_SUPABASE_TOKEN;
    const uploadToken = createHmac('sha256', supabase).update(`artwork-media-v1:${identity.run}:${proof.id}`).digest('hex');
    const uploadMedia = async (path, bytes) => {
      const response = await fetch(`https://${project}.supabase.co/functions/v1/${slug}`, {
        method: 'POST', redirect: 'error', signal: AbortSignal.timeout(60_000),
        headers: { 'x-import-token': uploadToken, 'x-object': path }, body: bytes,
      });
      if (!response.ok) throw Error(`Media staging: HTTP ${response.status}`);
    };
    if (action !== 'close-media') await assertTrustedArtwork(identity.sha);

    if (action === 'authorize') {
      await assertMainHead(identity.sha, publishers);
      console.info('Artwork release authorized', { ...identity, key: proof.id });
      return res.json({ actor: identity.actor });
    }
    if (action === 'live' && stories.includes(data.id)) {
      const response = await sql(`select s.id, s.version, p.payload from public.stories s
        join public.story_packs p on (p.id,p.version)=(s.id,s.version) where s.published and s.id=$1`, [data.id], true);
      return res.json((await response.json())[0] ?? null);
    }
    if (action === 'init-media' && typeof data.source === 'string' && data.source.length <= 200000) {
      const start = data.source.indexOf('/* RELEASE */') + '/* RELEASE */'.length;
      const end = data.source.indexOf(';', start);
      if (start < 14 || end < start || hash('sha256', data.source.slice(0, start) + " {token:'',deadline:0,manifest:{}}" + data.source.slice(end)) !== templateHash) {
        return fail(400, 'Unknown media upload template');
      }
      let config;
      try { config = JSON.parse(data.source.slice(start, end)); } catch { return fail(400, 'Invalid upload manifest'); }
      if (!config || !/^[\da-f]{64}$/.test(config.token) || !Number.isSafeInteger(config.deadline) ||
          config.deadline <= Date.now() || config.deadline > Date.now() + 30 * 60_000 || !config.manifest ||
          Object.keys(config.manifest).length > 1024 || !Object.entries(config.manifest).every(([path, digest]) => mediaPath.test(path) && /^[\da-f]{64}$/.test(digest))) {
        return fail(400, 'Invalid upload manifest');
      }
      // Re-encode the manifest so supplied text cannot alter the approved function source.
      const code = data.source.slice(0, start) + JSON.stringify({ ...config, token: hash('sha256', uploadToken) }) + data.source.slice(end);
      const form = new FormData();
      form.append('metadata', JSON.stringify({ entrypoint_path: 'index.ts', name: slug, verify_jwt: false }));
      form.append('file', new Blob([code], { type: 'application/typescript' }), 'index.ts');
      await provider(`${functions}/deploy?slug=${slug}`, supabase, 'POST', { body: form });
      return res.json({ importer: slug });
    }
    if (action === 'media-file' && (data.path === 'init' || mediaPath.test(data.path ?? '')) &&
        typeof data.base64 === 'string' && data.base64.length <= 4_000_000) {
      await uploadMedia(data.path, Buffer.from(data.base64, 'base64'));
      return res.json({ ok: true });
    }
    if (action === 'close-media') {
      await provider(`${functions}/${slug}`, supabase, 'DELETE');
      return res.json({ ok: true });
    }
    if (action === 'publish-story' && stories.includes(data.id)) {
      await assertMainHead(identity.sha, publishers);
      const { id, version, listing, preview, pack } = data;
      if (!Number.isSafeInteger(version) || version < 1 || ![listing, preview, pack].every(p => p?.id === id && p.version === version)) {
        return fail(400, 'Invalid story release');
      }
      const response = await sql(`with updated as (
        update public.stories set version=$2, listing=$3::jsonb, preview=$4::jsonb
        where id=$1 and published and version<$2 and listing #>> '{store,sku}' = $3::jsonb #>> '{store,sku}'
        returning id, version
      ) insert into public.story_packs (id,version,payload)
        select id,version,$5::jsonb from updated
        on conflict (id) do update set version=excluded.version,payload=excluded.payload returning id,version`,
      [id, version, JSON.stringify(listing), JSON.stringify(preview), JSON.stringify(pack)]);
      return res.json(await response.json());
    }
    if (action === 'web-file' && typeof data.base64 === 'string' && data.base64.length <= 4_000_000) {
      const bytes = Buffer.from(data.base64, 'base64');
      const sha = hash('sha1', bytes);
      await vercel('/v2/files', 'POST', { headers: { 'Content-Type': 'application/octet-stream', 'x-vercel-digest': sha }, body: bytes });
      return res.json({ sha, size: bytes.length });
    }
    if (action === 'web-deploy' && Array.isArray(data.files) && data.files.length <= 400 &&
        data.files.every(f => filePath.test(f?.file ?? '') && !f.file.split('/').some(part => part.startsWith('.')) &&
          /^[\da-f]{40}$/.test(f.sha) && Number.isSafeInteger(f.size) && f.size >= 0 && f.size <= 3_000_000)) {
      await assertMainHead(identity.sha, publishers);
      const response = await vercel('/v13/deployments', 'POST', json({ name: 'munjangsai', project: webProject, target: 'production',
        files: data.files.map(({file,sha,size}) => ({file,sha,size})), meta: { artworkRun: identity.run, artworkCommit: identity.sha } }));
      const target = await response.json();
      return res.json({ id: target.id });
    }
    if (action === 'web-status' && /^dpl_[A-Za-z0-9]+$/.test(data.id ?? '')) {
      const response = await vercel(`/v13/deployments/${data.id}`, 'GET');
      const deploy = await response.json();
      if (deploy.projectId !== webProject || deploy.meta?.artworkRun !== identity.run) return fail(403, 'Unrelated deployment');
      return res.json({ state: deploy.readyState });
    }
    return fail(400, 'Invalid release request');
  } catch (error) {
    console.error('Artwork release failed', error.message);
    return fail(502, 'Artwork release could not complete');
  }
}
