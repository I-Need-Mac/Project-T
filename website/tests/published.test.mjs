import { test } from 'node:test';
import assert from 'node:assert/strict';
import { publishedStories } from '../lib/published.js';

const web = { id:'a', version:10, title:{author:{slug:'author'}}, store:{sku:'a'}, rank:2, reads:8 };
const listing = { id:'a', version:7, title:{name:'published'}, store:{sku:'a'}, assets:{cover:'v7'} };
const serve = card => async () => Response.json([{listing:card}]);
test('use published pack metadata with web credits and ranking, omit unpublished works', async () => {
  const stories = await publishedStories([web,{...web,id:'b'}],serve(listing));
  assert.deepEqual(stories,[{...listing,title:{...listing.title,author:web.title.author},rank:2,reads:8}]);
});
test('never fall back to a mismatched web pack on errors',async () => {
  await assert.rejects(publishedStories([web],serve({...listing,store:{sku:'b'}})));
  await assert.rejects(publishedStories([web],async()=>new Response(null,{status:503})));
});
