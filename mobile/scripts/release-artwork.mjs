// Run in the CI checkout from mobile/. Version changes and private packs stay in the runner.
import { execFileSync } from 'node:child_process';
import { createHash, createPrivateKey, randomBytes, sign } from 'node:crypto';
import { copyFileSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { setTimeout as wait } from 'node:timers/promises';
import { artworkProof, keyIdPattern } from '../../website/lib/artwork-proof.js';
import { releaseMedia } from './release-media.mjs';

const sources = {
  RYTA: 'stories/RYTA.json', theLAB: 'stories/theLAB.json',
  LastSignal: '../LastSignal-v4/LastSignal/story.json',
};
const ids = Object.keys(sources);
const dist = 'dist/multilingual';
const planFile = 'dist/artwork-release.json';
const importer = `story-artwork-${process.env.GITHUB_RUN_ID ?? '0'}`;
const site = 'https://munjangsai-reader.vercel.app';
const mode = process.argv[2];
const dryRun = mode === 'prepare' && process.argv.includes('--dry-run');
const read = path => JSON.parse(readFileSync(path, 'utf8'));
const write = (path, value) => writeFileSync(path, JSON.stringify(value, null, 2) + '\n');
const packed = (id, version) => read(`${dist}/private/${id}/${version}/pack.json`);
const normalized = ({ version, ...pack }) => JSON.stringify(pack, (_, value) =>
  value && typeof value === 'object' && !Array.isArray(value)
    ? Object.fromEntries(Object.entries(value).sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0)) : value);
const run = (file, args = [], options = {}) => execFileSync(process.execPath,
  ['--disable-warning=ExperimentalWarning', file, ...args], { stdio: 'inherit', ...options });

let signedToken;
let publisherKey;

function signingKey() {
  if (publisherKey) return publisherKey;
  const [id, der, extra] = (process.env.ARTWORK_SIGNING_KEY ?? '').split('.');
  if (!keyIdPattern.test(id) || !/^[A-Za-z0-9_-]{64}$/.test(der ?? '') || extra !== undefined) {
    throw Error(`Add the operations desk credential as GitHub secret ARTWORK_KEY_${process.env.GITHUB_ACTOR_ID ?? '<actor ID>'}`);
  }
  const key = createPrivateKey({ key: Buffer.from(der, 'base64url'), format: 'der', type: 'pkcs8' });
  if (key.asymmetricKeyType !== 'ed25519') throw Error('Expected an Ed25519 artwork key');
  publisherKey = { id, key };
  return publisherKey;
}
async function oidc() {
  if (signedToken?.until > Date.now()) return signedToken.value;
  const { ACTIONS_ID_TOKEN_REQUEST_URL: endpoint, ACTIONS_ID_TOKEN_REQUEST_TOKEN: credential } = process.env;
  if (!endpoint || !credential) throw Error('GitHub Actions OIDC is unavailable');
  const url = new URL(endpoint);
  if (url.protocol !== 'https:' || !url.hostname.endsWith('.actions.githubusercontent.com')) throw Error('Invalid GitHub OIDC address');
  url.searchParams.set('audience', 'munjangsai-artwork-release');
  const response = await fetch(url, { headers: { Authorization: `Bearer ${credential}` },
    redirect: 'error', signal: AbortSignal.timeout(15_000) });
  if (!response.ok) throw Error(`GitHub OIDC: HTTP ${response.status}`);
  const { value } = await response.json();
  signedToken = { value, until: Date.now() + 120_000 };
  return value;
}

async function release(action, data = {}) {
  const { id, key } = signingKey();
  const authorization = `Bearer ${await oidc()}`;
  const body = JSON.stringify({ action, ...data });
  const timestamp = String(Date.now());
  const nonce = randomBytes(16).toString('hex');
  const signature = sign(null, artworkProof(id, timestamp, nonce, authorization, body), key).toString('base64url');
  const response = await fetch(`${site}/api/artwork-release`, { method: 'POST', redirect: 'error',
    signal: AbortSignal.timeout(90_000), headers: { Authorization: authorization, 'Content-Type': 'application/json',
      'x-artwork-key': id, 'x-artwork-time': timestamp, 'x-artwork-nonce': nonce, 'x-artwork-signature': signature }, body });
  if (!response.ok) throw Object.assign(Error(`Release server ${action}: HTTP ${response.status}`), { status: response.status });
  return response.json();
}

async function liveStories() {
  const byId = new Map(await Promise.all(ids.map(async id => [id, await release('live', { id })])));
  if (ids.some(id => !Number.isSafeInteger(byId.get(id)?.version) || !byId.get(id).payload)) {
    throw Error('Production must already have all three published works');
  }
  return byId;
}

function build() {
  const args = [dist, '--bundled', '../LastSignal-v4/LastSignal'];
  run('scripts/publish-packs.mjs', args);
  for (const id of ids) {
    const { version } = read(sources[id]);
    const sha256 = createHash('sha256').update(JSON.stringify(packed(id, version))).digest('hex');
    write(`../localization/${id}/source.json`, { id, version, sha256 });
  }
  run('scripts/publish-packs.mjs', [...args, '--localized']);
}

async function prepare() {
  const live = dryRun ? null : await liveStories();
  build();
  const plan = [];
  for (const id of ids) {
    const data = read(sources[id]);
    const before = live?.get(id);
    const changed = !before || normalized(before.payload) !== normalized(packed(id, data.version));
    const version = !before ? data.version + 1 : changed ? Math.max(data.version, before.version + 1) : before.version;
    plan.push({ id, version, changed, rebuild: data.version !== version });
    if (data.version !== version) write(sources[id], { ...data, version });
  }
  if (plan.some(row => row.rebuild)) build();
  write(planFile, plan);
  copyFileSync(`${dist}/public/catalog.json`, '../website/lib/catalog.json');
  console.log(plan.map(({id,version,changed}) => `${id} ${version}${changed ? ' (new)' : ''}`).join(', '));
}

async function publish() {
  const changed = read(planFile).filter(row => row.changed);
  if (changed.length) {
    const idsToUpload = changed.map(row => row.id);
    const entries = releaseMedia(`${dist}/`, idsToUpload);
    for (const file of entries.values()) if (statSync(file).size > 3_000_000) throw Error(`Artwork upload exceeds 3 MB: ${file}`);
    const env = { ...process.env, STORY_RELEASE: 'multilingual', STORY_IDS: idsToUpload.join(','),
      STORY_UPLOAD_FUNCTION: importer };
    run('scripts/upload-media.mjs', ['--prepare'], { env });
    const upload = await release('init-media', { source: readFileSync('dist/multilingual-upload/index.ts', 'utf8') });
    if (upload.importer !== importer) throw Error('Unexpected media importer');
    try {
      await release('media-file', { path: 'init', base64: '' });
      const pending = [...entries];
      let failure;
      await Promise.all(Array.from({ length: 6 }, async () => {
        while (pending.length && !failure) {
          const [path, file] = pending.shift();
          const base64 = readFileSync(file).toString('base64');
          for (let attempt = 0; attempt < 3; attempt++) {
            try { await release('media-file', { path, base64 }); break; }
            catch (error) {
              if (error.status < 500 || attempt === 2) { failure = error; break; }
              await wait((attempt + 1) * 1000);
            }
          }
        }
      }));
      if (failure) throw failure;
    } finally {
      await release('close-media').catch(error => console.warn(error.message));
    }
    for (const {id,version} of changed) {
      if (!ids.includes(id)) throw Error('Unexpected artwork release ID');
      const publicFolder = `${dist}/public/${id}/${version}`;
      await release('publish-story', { id, version, listing: read(`${publicFolder}/listing.json`),
        preview: read(`${publicFolder}/preview.json`), pack: packed(id, version) });
    }
  }
  const live = await liveStories();
  for (const {id,version} of read(planFile)) {
    const remote = live.get(id);
    if (remote.version !== version || normalized(remote.payload) !== normalized(packed(id, version))) {
      throw Error(`${id} in production differs from the prepared release`);
    }
  }
  console.log('Published story packs verified');
}

function webFiles(directory) {
  return readdirSync(`../website/${directory}`, { withFileTypes: true }).flatMap(entry => {
    if (entry.name.startsWith('.')) return [];
    const path = `${directory}/${entry.name}`;
    return entry.isDirectory() ? webFiles(path) : entry.isFile() ? [path] : [];
  });
}

async function deployWeb() {
  await release('authorize');
  const pending = ['package.json', 'package-lock.json', 'vercel.json', ...['api','lib','public'].flatMap(webFiles)];
  const files = [];
  await Promise.all(Array.from({ length: 6 }, async () => {
    while (pending.length) {
      const file = pending.shift();
      const bytes = readFileSync(`../website/${file}`);
      const { sha, size } = await release('web-file', { base64: bytes.toString('base64') });
      if (sha !== createHash('sha1').update(bytes).digest('hex') || size !== bytes.length) throw Error(`Upload differs: ${file}`);
      files.push({ file, sha, size });
    }
  }));
  const deploy = await release('web-deploy', { files });
  for (let attempt = 0; attempt < 90; attempt++) {
    const { state } = await release('web-status', deploy);
    if (['ERROR','CANCELED','DELETED'].includes(state)) throw Error(`Vercel deployment ${state}`);
    if (state === 'READY') {
      const verify = ['previews/index.json', ...readdirSync('../artwork/website').map(name => `assets/${name}`)];
      const current = await Promise.all(verify.map(async path => {
        const response = await fetch(`${site}/${path}?release=${deploy.id}`, { signal: AbortSignal.timeout(20_000) });
        return response.ok && Buffer.from(await response.arrayBuffer()).equals(readFileSync(`../website/public/${path}`));
      }));
      if (current.every(Boolean)) {
        console.log('Vercel website and artwork verified');
        return;
      }
    }
    await wait(8000);
  }
  throw Error('The website did not serve the new artwork before the verification deadline');
}

if (mode === 'prepare') await prepare();
else if (mode === 'authorize') await release('authorize');
else if (mode === 'publish' && process.env.GITHUB_RUN_ID && /^story-artwork-[0-9]+$/.test(importer)) await publish();
else if (mode === 'web') await deployWeb();
else throw Error('Use authorize, prepare [--dry-run], publish, or web');
