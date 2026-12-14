// Produce two separate roots. Only public/ may be exposed by a static web server.
import { readFileSync, writeFileSync, mkdirSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join, resolve, extname } from 'node:path';
import { cardFor, previewNodes, validatePack } from '../src/story/pack.ts';

const read = path => JSON.parse(readFileSync(path, 'utf8'));
const save = (path, value) => writeFileSync(path, JSON.stringify(value) + '\n');
const out = resolve(process.argv[2] || 'dist/packs');
const dir = path => { mkdirSync(path, { recursive: true }); return path; };
const catalog = [];
const resources = new Map();
const hash = bytes => createHash('md5').update(bytes).digest('hex');
function publish(data, media) {
  const { id, version, title, store, cues = {}, book } = data;
  const assets = {}, files = new Map();
  for (const [name, { path, ratio, song }] of Object.entries(media)) {
    const bytes = readFileSync(path);
    const md5 = hash(bytes), file = files.size + '_' + md5 + extname(path);
    assets[name] = { file, md5, size: bytes.length, ratio, song };
    resources.set(md5, path);
    files.set(file, bytes);
  }
  store.previewStart ??= book.start ?? 'Story_0000';
  store.free ??= previewNodes(book, store.previewStart, store.stops);
  const pack = validatePack({ schema: 1, id, version, title, store: { ...store, endingCount: Object.keys(book.endings).length }, cues, book, assets });
  if (catalog.some(p => p.id === id || p.store.sku === store.sku)) throw new Error('Duplicate ID or SKU: ' + id);
  const free = new Set(store.free), used = new Set([title.cover, store.image]), items = {}, scenes = {};
  const acquired = new Set([...free].flatMap(id => book.scenes[id].changes
    .filter(([, delta]) => delta > 0).map(([key]) => key)));
  const item = key => {
    items[key] = acquired.has(key) ? book.items[key] : { ...book.items[key], details: undefined };
    if (items[key].image) used.add(items[key].image);
    for (const block of items[key].details ?? []) {
      if (block.type === 'image') used.add(block.image);
      if (block.type === 'audio') used.add(block.sound);
    }
  };
  for (const [key, def] of Object.entries(book.items)) if (def.kind === 2) item(key);
  for (const key of free) {
    const scene = book.scenes[key];
    scenes[key] = store.stops.includes(key) ? { ...scene, choices: [] } : scene;
    for (const name of [scene.image, scene.bgm, scene.sfx]) if (name) used.add(name);
    for (const [k] of scene.changes) item(k);
    for (const c of scenes[key].choices) for (const rule of [c.gate, c.first, c.second]) if (rule) item(rule[0]);
  }
  const inheritMusic = Object.fromEntries(Object.entries(book.inheritMusic ?? {}).filter(([k]) => free.has(k))
    .map(([k, from]) => [k, from.filter(n => free.has(n))]));
  const preview = validatePack({ ...pack, book: { fullStart: book.start ?? 'Story_0000', start: store.previewStart, scenes, items, endings: {}, inheritMusic },
    cues: Object.fromEntries(Object.entries(cues).filter(([n]) => free.has('Story_' + n))),
    assets: Object.fromEntries([...used].map(k => [k, assets[k]])) }, true);
  const fullDir = dir(join(out, 'private', id, String(version)));
  const demoDir = dir(join(out, 'public', id, String(version)));
  for (const { file } of Object.values(assets)) writeFileSync(join(fullDir, file), files.get(file));
  for (const { file } of Object.values(preview.assets)) writeFileSync(join(demoDir, file), files.get(file));
  save(join(fullDir, 'pack.json'), pack);
  save(join(demoDir, 'preview.json'), preview);
  save(join(demoDir, 'listing.json'), cardFor(preview));
  catalog.push(cardFor(preview));
  console.log(id, version, free.size, '/', Object.keys(book.scenes).length, 'scenes,', files.size, 'files');
}

// Adapter for older Unity/Metro exports. Fresh stories need only story.json and media.
function bundled(id) {
  const { name, description, color, cover, version, store, cues, music } = read('stories/' + id + '.json');
  const book = read('src/data/' + id + '.json'), media = {};
  const used = new Set([cover, store.image, ...Object.values(book.scenes).map(s => s.image)]);
  for (const item of Object.values(book.items)) {
    for (const block of item.details ?? []) if (block.type === 'image') used.add(block.image);
  }
  for (const suffix of ['artwork', id + '.items', id + '.sfx']) {
    const source = readFileSync('src/data/' + suffix + '.ts', 'utf8');
    const ratios = new Map([...source.matchAll(/"([^"]+)": (\d+) \/ (\d+)/g)].map(([, k, w, h]) => [k, w / h]));
    for (const [, key, path] of source.matchAll(/"([^"]+)": require\("\.\.\/\.\.\/(assets\/[^"]+)"\)/g)) {
      if (suffix === 'artwork' && !used.has(key)) continue;
      media[key] = { path, ratio: suffix.endsWith('.items') ? 1 : ratios.get(key), song: music[key] };
    }
  }
  publish({ id, version, title: { name, description, color, cover }, store, cues, book }, media);
}
const inputs = process.argv.slice(3);
if (!inputs.length || inputs.includes('--bundled')) {
  for (const file of readdirSync('stories').filter(f => f.endsWith('.json'))) {
    if (read('stories/' + file).pack) bundled(file.slice(0,-5));
  }
}
for (const folder of inputs.filter(arg => arg !== '--bundled' && arg !== '--app-media')) {
  const data = read(join(folder, 'story.json'));
  if (data.schema !== 1) throw new Error('Unsupported story schema');
  for (const a of Object.values(data.assets)) {
    if (!/^[\w-]+\.(png|jpg|webp|mp3|wav|m4a)$/.test(a.file)) throw new Error('Invalid asset name');
    a.path = join(folder, a.file);
  }
  publish(data, data.assets);
}
save(join(out, 'public/catalog.json'), catalog);

if (inputs.includes('--app-media')) {
  const lines = [...resources].map(([hash, path]) =>
    '  "' + hash + '": require(' + JSON.stringify('../../' + path) + '),');
  writeFileSync('src/data/story-media.ts', [
    '// Generated by npm run release:stories',
    'export const media: Record<string, number> = {', ...lines, '};', '',
  ].join('\n'));
}
