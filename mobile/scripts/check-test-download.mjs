import { credentialFile } from './local-credentials.mjs';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { listings, testDownload, download, publicMedia, preview } from '../src/story/supabase.ts';
import { validatePack, validateCard, matchCard, matchPurchase, downloadFiles } from '../src/story/pack.ts';

const release = process.env.STORY_RELEASE === 'multilingual' ? 'dist/multilingual/' : 'dist/db-release/';
const code = readFileSync(credentialFile('story-test-code.local'), 'utf8').trim();
const cards = (await listings()).map(validateCard);
for (const id of ['RYTA', 'theLAB', 'LastSignal']) {
  const card = cards.find(c => c.id === id);
  const {pack, urls} = matchPurchase(card, await testDownload(id, card.version, code));
  const original = JSON.parse(readFileSync(release + 'private/' + id + '/' + card.version + '/pack.json'));
  assert.deepEqual(pack, original);
  if (process.argv.includes('--media')) {
    const demo = matchCard(card, validatePack(await preview(card), true));
    const base = publicMedia + '/' + id + '/' + card.version + '/';
    const read = async url => {
      const response = await fetch(url);
      assert.equal(response.status, 200);
      const bytes = Buffer.from(await response.arrayBuffer());
      return { size: bytes.length, md5: createHash('md5').update(bytes).digest('hex') };
    };
    const publicUrls = Object.fromEntries(Object.values(demo.assets).map(a => [a.file, base + a.file]));
    await Promise.all([downloadFiles(pack, urls, read), downloadFiles(demo, publicUrls, read)]);
    const privateFile = Object.keys(urls).find(file => !publicUrls[file]);
    for (const url of [base + privateFile, urls[privateFile].split('?')[0]]) {
      const response = await fetch(url);
      assert.ok([400,401,403,404].includes(response.status));
      await response.body?.cancel();
    }
    console.log(id, Object.keys(urls).length, 'private and', Object.keys(publicUrls).length, 'preview assets verified');
  }
  console.log(id, Object.keys(pack.book.scenes).length, 'scenes verified');
}
const {id,version} = cards[0];
await assert.rejects(testDownload(id, version, '0'.repeat(32)), /HTTP 403/);
await assert.rejects(testDownload('other', version, code), /HTTP 403/);
await assert.rejects(testDownload(id, version + 1, code), /HTTP 404/);
await assert.rejects(download({ id, version, code }), /HTTP 403/);
console.log('Denied invalid code, unlisted story, wrong version and use on payment endpoint');
