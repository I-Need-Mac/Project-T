import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { listings, preview, download, project, billingReady } from '../src/story/supabase.ts';
import { matchCard, validateCard, validatePack } from '../src/story/pack.ts';

const catalog = (await listings()).map(validateCard);
for (const { id, version } of JSON.parse(readFileSync('dist/db-release/public/catalog.json'))) {
  const card = catalog.find(c => c.id === id);
  assert.equal(card?.version, version);
  const pack = matchCard(card, validatePack(await preview(card), true));
  assert.deepEqual(pack, JSON.parse(readFileSync('dist/db-release/public/' + id + '/' + version + '/preview.json')));
  console.log(id, pack.store.free.length, 'preview scenes match', card.title.author?.display_name);
}
await assert.rejects(download({ id: catalog[0].id, version: catalog[0].version, platform: 'ios' }), /HTTP 403/);
console.log(project, 'denied missing proof', { ios: await billingReady('ios'), android: await billingReady('android') });
