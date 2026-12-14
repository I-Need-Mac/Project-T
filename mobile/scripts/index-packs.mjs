// Rebuild discovery from independently published titles without their manuscripts.
import { readFileSync, readdirSync, renameSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { matchCard, validateCard, validatePack } from '../src/story/pack.ts';

const root = resolve(process.argv[2] ?? 'dist/packs');
const publicRoot = join(root, 'public');
const read = path => JSON.parse(readFileSync(path, 'utf8'));
const entries = [];
for (const sub of readdirSync(publicRoot, { withFileTypes: true })) {
  if (!sub.isDirectory()) continue;
  const id = sub.name;
  const versions = readdirSync(join(publicRoot, id)).filter(v => /^[1-9]\d*$/.test(v)).sort((a,b) => b-a);
  for (const version of versions) {
    const dir = join(publicRoot, id, version);
    const full = join(root, 'private', id, version);
    try {
      const card = validateCard(read(join(dir, 'listing.json')));
      if (id !== card.id || String(card.version) !== version) throw new Error('Mismatched folder');
      for (const [base, file, demo] of [[dir, 'preview.json', true], [full, 'pack.json', false]]) {
        const pack = matchCard(card, validatePack(read(join(base, file)), demo));
        const files = new Set(readdirSync(base));
        if (Object.values(pack.assets).some(a => !files.has(a.file))) throw new Error('Missing media');
      }
      if (entries.some(e => e.store.sku === card.store.sku)) throw new Error('Duplicate SKU');
      entries.push(card);
      break;
    } catch (error) {
      console.warn(id, version, error.message);
    }
  }
}
if (!entries.length) throw new Error('No complete stories');
const dest = join(publicRoot, 'catalog.json');
writeFileSync(dest + '.tmp', JSON.stringify(entries) + '\n');
renameSync(dest + '.tmp', dest);
console.log('Published', entries.map(e => e.id).join(', '));
