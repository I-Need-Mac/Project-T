import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { createHash } from 'node:crypto';
import { downloadFiles, matchCard, matchPurchase, resolvePack, validateCard, validatePack } from '../src/story/pack.ts';
import { storeDownload } from '../scripts/store-download.mjs';
import { access, catalog, reconcile } from '../src/story/access.ts';
import { openFull, start, restore, choose, visibleInventory, currencyBalances } from '../src/story/engine.ts';
import { chapterTrack } from '../src/story/chapter-audio.ts';
import { cues, splitScene } from '../src/story/pacing.ts';

function publish(t, ...folders) {
  const directory = mkdtempSync(join(tmpdir(), 'project-t-pack-'));
  t.after(() => rmSync(directory, { recursive: true, force: true }));
  execFileSync(process.execPath, ['--experimental-strip-types', 'scripts/publish-packs.mjs', directory, ...folders]);
  const index = JSON.parse(readFileSync(join(directory, 'public/catalog.json')));
  return { directory, index };
}

function readDemo(directory, entry) {
  const card = validateCard(entry);
  assert.equal(entry.book, undefined);
  assert.equal(entry.cues, undefined);
  const path = join(directory, 'public', card.id, String(card.version));
  assert.deepEqual(JSON.parse(readFileSync(join(path, 'listing.json'))), entry);
  return matchCard(card, validatePack(JSON.parse(readFileSync(join(path, 'preview.json'))), true));
}

test('a new data-only title goes from preview through receipt, download and ending', async t => {
  const { directory, index } = publish(t, 'examples/Letter');
  const demo = readDemo(directory, index[0]);
  assert.equal(demo.id, 'Letter');
  assert.equal(demo.book.scenes.Story_0002, undefined);
  assert.equal(demo.assets.rustle, undefined);
  assert.deepEqual(demo.book.endings, {});
  const first = resolvePack(demo, 'https://example.org/Letter/1/');
  catalog[demo.id] = first.store;
  cues[demo.id] = demo.cues;
  const initial = start(first.book);
  assert.equal(access(demo.id, initial, false), 'preview');
  assert.equal(splitScene(demo.id, initial.run.node, first.book.scenes.Story_0000.text).labels.length, 2);
  const saved = choose(first.book, initial, 'open');
  assert.equal(access(demo.id, saved, false), 'boundary');
  assert.deepEqual(first.book.scenes[saved.run.node].choices, []);
  const sku = demo.store.sku;
  const purchase = { productId: sku, purchaseState: 'purchased', store: 'google', purchaseToken: 'test-token' };
  assert.deepEqual(reconcile([purchase], 'android').owned, ['Letter']);
  const send = (token, grant) => storeDownload(new Request('https://example.org/download', { method: 'POST',
    body: JSON.stringify({ platform: 'android', purchaseToken: token, id: demo.id, version: 1, sku }) }),
    { directory, verify: async ({ proof }) => proof === 'test-token' && grant,
      sign: async path => 'https://example.org/' + path });
  const grant = { active: true, platform: 'android', sku };
  assert.equal((await send('invalid', grant)).status, 403);
  assert.equal((await send('test-token', { ...grant, sku: 'other' })).status, 403);
  const response = await (await send('test-token', grant)).json();
  const { pack, urls } = matchPurchase(index[0], response);
  assert.equal(matchPurchase(demo, response).pack, pack);
  assert.equal(openFull(pack.book, saved), saved);
  assert.throws(() => matchPurchase(demo, { ...response, pack: { ...pack, version: 2 } }));
  const read = async url => {
    const bytes = readFileSync(join(directory, 'private', new URL(url).pathname));
    return { size: bytes.length, md5: createHash('md5').update(bytes).digest('hex') };
  };
  await assert.rejects(downloadFiles(pack, urls, async () => ({ size: 0 })), /damaged/);
  await downloadFiles(pack, urls, read);
  const { book, sources } = resolvePack(pack, 'file:///installed/');
  assert.ok(sources.every(s => s.source.uri.startsWith('file:///installed/')));
  assert.ok(sources.some(s => s.key === book.scenes.Story_0002.sfx));
  const resumed = restore(book, JSON.parse(JSON.stringify(saved)));
  const after = choose(book, resumed, 'send');
  assert.equal(currencyBalances(book, after.run.inventory)[0].amount, 1);
  assert.deepEqual(visibleInventory(book, after.run.inventory).map(i => i.id), ['note']);
  assert.deepEqual(choose(book, after, 'look').endings, ['Ending_0000']);
  assert.equal(access(demo.id, after, false), 'locked');
  const broken = structuredClone(pack);
  broken.book.scenes.Story_0002.choices[0].results[0][0][0] = 'unknown';
  assert.throws(() => validatePack(broken));
  broken.assets.coin.file = '../coin.png';
  assert.throws(() => validatePack(broken), /asset/);
});

test('existing stories export preview-only public files and complete private media', t => {
  const { directory, index } = publish(t);
  assert.equal(index.length, 2);
  for (const card of index) {
    const preview = readDemo(directory, card);
    const base = join(directory, 'private', preview.id, String(preview.version));
    const full = validatePack(JSON.parse(readFileSync(join(base, 'pack.json'))));
    assert.deepEqual(full.book, JSON.parse(readFileSync('src/data/' + preview.id + '.json')));
    const { book, sources } = resolvePack(full, 'file:///installed/');
    const songs = new Set(sources.filter(s => s.asset.song).map(s => s.key));
    for (const node of Object.keys(book.scenes)) {
      const saved = restore(book, { run: { node, history: [], turns: 5, inventory: {} }, endings: [] });
      assert.ok(songs.has(chapterTrack(book, saved.run)), node);
    }
    assert.ok(Object.keys(full.assets).length > Object.keys(preview.assets).length);
    for (const asset of Object.values(full.assets)) {
      assert.equal(createHash('md5').update(readFileSync(join(base, asset.file))).digest('hex'), asset.md5);
    }
  }
});

test('a detached sample starts at its own node and purchase opens the real beginning', t => {
  const source = mkdtempSync(join(tmpdir(), 'project-t-excerpt-'));
  t.after(() => rmSync(source, { recursive: true, force: true }));
  cpSync('examples/Letter', source, { recursive: true });
  const file = join(source, 'story.json');
  const data = JSON.parse(readFileSync(file));
  data.store.previewStart = 'Story_0001';
  data.store.stops = ['Story_0002'];
  data.book.scenes.Story_0001.changes.push(['stamp', 5]);
  writeFileSync(file, JSON.stringify(data));
  const { directory, index } = publish(t, source);
  const preview = readDemo(directory, index[0]);
  assert.deepEqual(Object.keys(preview.book.scenes), ['Story_0001', 'Story_0002']);
  assert.deepEqual(preview.cues, {});
  const sample = start(preview.book);
  assert.equal(sample.run.node, 'Story_0001');
  const saved = choose(preview.book, sample, 'send');
  assert.equal(saved.run.inventory.stamp, 4);
  const full = validatePack(JSON.parse(readFileSync(join(directory, 'private/Letter/1/pack.json'))));
  assert.deepEqual(openFull(full.book, restore(full.book, saved)), start(full.book));
  assert.throws(() => validatePack({ ...full, store: { ...full.store, stops: ['Story_0000'] } }));
});

test('catalog rebuild isolates a broken title and an incomplete newer version', t => {
  const { directory } = publish(t, 'examples/Letter');
  const publicRoot = join(directory, 'public');
  for (const dir of ['Other/1', 'Letter/2']) {
    cpSync(join(publicRoot, 'Letter/1'), join(publicRoot, dir), { recursive: true });
  }
  writeFileSync(join(publicRoot, 'Other/1/listing.json'), 'broken');
  writeFileSync(join(publicRoot, 'catalog.json'), '[]');
  execFileSync(process.execPath, ['--experimental-strip-types', 'scripts/index-packs.mjs', directory], { stdio: 'pipe' });
  const list = JSON.parse(readFileSync(join(publicRoot, 'catalog.json')));
  assert.deepEqual(list.map(c => [c.id, c.version]), [['Letter', 1]]);
});

test('detail-only media travels with acquired preview items and resolves by story version', t => {
  const source = mkdtempSync(join(tmpdir(), 'item-details-'));
  t.after(() => rmSync(source, { recursive: true, force: true }));
  cpSync('examples/Letter', source, { recursive: true });
  const file = join(source, 'story.json');
  const data = JSON.parse(readFileSync(file));
  data.assets.reverse = { file: 'reverse.png', ratio: 1 };
  cpSync(join(source, 'letter.png'), join(source, 'reverse.png'));
  data.book.items.note.details = [
    { type: 'text', text: '봉투 뒷면' },
    { type: 'image', image: 'reverse', caption: '소인' },
    { type: 'audio', sound: 'rustle', label: '종이 소리' },
  ];
  data.book.items.later = { ...data.book.items.note, details: [{ type: 'text', text: '본편 전용' }] };
  Object.assign(data.book.scenes.Story_0000.choices[0], { kind: 'Dimmed', gate: ['later', 'Equal', '0'] });
  writeFileSync(file, JSON.stringify(data));
  const { directory, index } = publish(t, source);
  const demo = readDemo(directory, index[0]);
  assert.equal(demo.book.items.later.details, undefined);
  const { book } = resolvePack(demo, 'file:///test/');
  assert.deepEqual(book.items.note.details.map(b => b.image ?? b.sound ?? b.text),
    ['봉투 뒷면', 'Letter:1:reverse', 'Letter:1:rustle']);
  for (const key of ['reverse', 'rustle']) {
    assert.equal(readFileSync(join(directory, 'public/Letter/1', demo.assets[key].file)).length, demo.assets[key].size);
  }
  for (const invalid of [{ type: 'text', text: ' ' }, { type: 'image', image: 'rustle' },
    { type: 'audio', label: 'x', sound: 'reverse' }, { type: 'image', image: 'missing' },
    { type: 'audio', sound: 'rustle' }, { type: 'unknown' }, null]) {
    demo.book.items.note.details = [invalid];
    assert.throws(() => validatePack(demo, true));
  }
});

test('bundled clue definitions match both imported stories and stay limited to public possessions', () => {
  for (const id of ['RYTA', 'theLAB']) {
    const { itemDetails } = JSON.parse(readFileSync('stories/' + id + '.json'));
    const { items } = JSON.parse(readFileSync('src/data/' + id + '.json'));
    const imported = Object.entries(items).filter(([, item]) => item.details);
    assert.deepEqual(Object.fromEntries(imported.map(([k, i]) => [k, i.details])), itemDetails);
    assert.ok(imported.every(([, i]) => i.visible && i.kind < 2));
    assert.deepEqual(new Set(imported.flatMap(([, i]) => i.details.map(b => b.type))), new Set(['text', 'image', 'audio']));
  }
});

test('optional ending illustrations resolve to versioned image keys and stay out of the preview', t => {
  const { directory, index } = publish(t, 'examples/Letter');
  const preview = readDemo(directory, index[0]);
  const pack = JSON.parse(readFileSync(join(directory, 'private/Letter/1/pack.json')));
  const id = Object.keys(pack.book.endings)[0];
  const ending = pack.book.endings[id];
  assert.equal(resolvePack(validatePack(pack), 'local/').book.endings[id].image, undefined);
  ending.image = 'letter';
  const { book, sources } = resolvePack(validatePack(pack), 'local/');
  assert.equal(book.endings[id].image, 'Letter:1:letter');
  assert.ok(sources.some(source => source.key === book.endings[id].image));
  assert.equal(ending.image, 'letter');
  assert.deepEqual(preview.book.endings, {});
  for (const bad of ['rustle', 'unknown', '']) {
    ending.image = bad;
    assert.throws(() => validatePack(pack));
  }
});
