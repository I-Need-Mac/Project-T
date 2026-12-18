import test from 'node:test';
import assert from 'node:assert/strict';
import { loadPrices, storeErrorCode } from '../src/story/store-prices.ts';

const immediate = async () => {};
const product = (id, displayPrice) => ({ id, displayPrice });

test('retries only missing products, ignores unknown IDs and preserves localized prices', async () => {
  const calls = [];
  const result = await loadPrices(['one', 'two'], async ids => {
    calls.push(ids);
    return calls.length === 1
      ? [product('one', '₩4,400'), product('two', ' '), product('other', '£9')]
      : [product('two', '¥500')];
  }, immediate);
  assert.deepEqual(calls, [['one', 'two'], ['two']]);
  assert.deepEqual([...result.prices], [['one', '₩4,400'], ['two', '¥500']]);
  assert.deepEqual(result.missing, []);
});

test('an empty store response never fabricates a purchase price', async () => {
  let attempts = 0;
  const result = await loadPrices(['one'], async () => ++attempts === 1 ? null : [], immediate);
  assert.equal(attempts, 2);
  assert.equal(result.prices.size, 0);
  assert.deepEqual(result.missing, ['one']);
  assert.equal(result.failure, undefined);
});

test('a transient query error recovers and stops retrying', async () => {
  let attempts = 0;
  const result = await loadPrices(['one'], async () => {
    if (++attempts === 1) throw new Error('offline');
    return [product('one', '$1')];
  }, immediate);
  assert.equal(result.prices.get('one'), '$1');
  assert.equal(result.failure, undefined);
  assert.equal(attempts, 2);
});

test('a failed retry retains other offers and reports only a safe code', async () => {
  const result = await loadPrices(['one', 'two'], async ids => {
    if (ids.length === 1) throw { code: 'network-error', message: 'private' };
    return [product('one', '£2')];
  }, immediate);
  assert.equal(result.prices.get('one'), '£2');
  assert.equal(result.failure, 'network-error');
  assert.equal(storeErrorCode({ code: 'private@example.org' }), 'unknown');
});
