import test from 'node:test';
import assert from 'node:assert/strict';
import { discover, splitShelf } from '../src/story/discovery.ts';

const titles = {
  a: { name: 'Last Signal', rank: 3 },
  b: { name: '연구소', author: { display_name: '김 별' }, rank: 1 },
  c: { name: '동화' },
  d: { name: '숲', rank: 1 },
};
const catalog = { a: { genre: 'SF' }, b: { genre: '미스터리' }, c: { genre: '동화' }, d: { genre: '동화' } };
const ids = Object.keys(titles);
const search = (query, genre = '') => discover(ids, titles, catalog, query, genre);

test('purchases appear in the library and remain discoverable in the store', () => {
  const { mine, shop } = splitShelf(ids, ['b', 'unknown']);
  assert.deepEqual(mine, ['b']);
  assert.deepEqual(shop, ids);
  assert.deepEqual(discover(shop, titles, catalog, '', '').ranked, ['b', 'd', 'a']);
  assert.equal(titles.a.rank, 3);
  assert.deepEqual(splitShelf(ids, ids).shop, ids);
  assert.deepEqual(splitShelf(ids, []).mine, []);
});

test('weekly ranks keep ties and omit unranked stories without hiding them from browsing', () => {
  assert.deepEqual(search('').ranked, ['b', 'd', 'a']);
  assert.deepEqual(search('').results, ids);
  assert.deepEqual(discover(['c'], titles, catalog, '', '').ranked, []);
});

test('search works across titles, authors, genres and combines with a genre filter', () => {
  assert.deepEqual(search('ＬＡＳＴsignal').results, ['a']);
  assert.deepEqual(search('김별'.normalize('NFD')).results, ['b']);
  assert.deepEqual(search('스터리').results, ['b']);
  assert.deepEqual(search('숲', '동화').results, ['d']);
  assert.deepEqual(search('숲', 'SF').results, []);
  assert.equal(search('  ', 'removed').filtering, false);
});

test('multi-story shelves show weekly highlights above the complete list, even with two titles', () => {
  const shelf = (items, query = '', genre = '') => discover(items, titles, catalog, query, genre);
  assert.deepEqual(shelf(['a']).highlights, []);
  const pair = shelf(['a', 'b']);
  assert.deepEqual(pair.highlights, ['b', 'a']);
  assert.deepEqual(pair.results, ['a', 'b']);
  assert.deepEqual(shelf(ids).highlights, ['b', 'd', 'a']);
  assert.deepEqual(shelf(ids, '별').highlights, []);
  assert.deepEqual(shelf(ids, '', '동화').highlights, []);
  const pending = discover(['a', 'c'], { a: { name: 'A' }, c: titles.c }, catalog, '', '');
  assert.deepEqual(pending.ranked, []);
  assert.deepEqual(pending.highlights, ['a', 'c']);
});
