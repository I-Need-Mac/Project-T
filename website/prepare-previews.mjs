import { copyFile, mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { stripTypeScriptTypes } from 'node:module';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { validatePack } from '../mobile/src/story/pack.ts';

const source = process.argv[2]
  ? resolve(process.argv[2])
  : fileURLToPath(new URL('../mobile/dist/multilingual/public/', import.meta.url));
const target = fileURLToPath(new URL('./public/previews', import.meta.url));
const staging = fileURLToPath(new URL('./.previews-build', import.meta.url));
const readJson = async path => JSON.parse(await readFile(path, 'utf8'));
const catalog = await readJson(join(source, 'catalog.json'));
const index = {};

await rm(staging, { recursive: true, force: true });
await mkdir(staging);
try {
  for (const id of ['LastSignal', 'RYTA', 'theLAB']) {
    const entry = catalog.find(card => card.id === id);
    if (!Number.isSafeInteger(entry?.version) || entry.version < 1) throw new Error('Missing preview: ' + id);
    const folder = join(source, id, String(entry.version));
    const pack = validatePack(await readJson(join(folder, 'preview.json')), true);
    if (pack.id !== id || pack.version !== entry.version) throw new Error('Invalid preview version: ' + id);

    const used = new Set();
    for (const scene of Object.values(pack.book.scenes)) {
      for (const key of [scene.image, scene.bgm, scene.sfx]) if (key) used.add(key);
    }
    const assets = {};
    const output = join(staging, id, String(entry.version));
    await mkdir(output, { recursive: true });
    for (const key of used) {
      const { file, md5, size } = pack.assets[key];
      const path = join(folder, file);
      const bytes = await readFile(path);
      if (bytes.length !== size || createHash('md5').update(bytes).digest('hex') !== md5) {
        throw new Error('Invalid preview asset: ' + id + '/' + file);
      }
      await copyFile(path, join(output, file));
      assets[key] = file;
    }
    const { start, fullStart, scenes, items } = pack.book;
    const book = {
      start, fullStart, scenes, endings: {},
      items: Object.fromEntries(Object.entries(items).map(([key, item]) => [key, {
        name: item.name, description: item.description, kind: item.kind, visible: item.visible,
      }])),
    };
    await writeFile(join(output, 'preview.json'), JSON.stringify({ book, assets, stops: pack.store.stops }));
    index[id] = { title: pack.title.name, version: pack.version };
  }
  const engine = await readFile(new URL('../mobile/src/story/engine.ts', import.meta.url), 'utf8');
  await writeFile(join(staging, 'engine.js'), stripTypeScriptTypes(engine));
  await writeFile(join(staging, 'index.json'), JSON.stringify(index));
  await rm(target, { recursive: true, force: true });
  await rename(staging, target);
} finally {
  await rm(staging, { recursive: true, force: true });
}
