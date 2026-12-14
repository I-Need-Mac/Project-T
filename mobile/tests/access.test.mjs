import { previewNodes } from '../src/story/pack.ts';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { access, catalog, entitled, reconcile } from '../src/story/access.ts';
import { choose, options, start, restore } from '../src/story/engine.ts';

// Exercise the source manuscripts even when the shipped reader is remote-only.
for (const id of ['RYTA', 'theLAB']) {
  const source = JSON.parse(readFileSync('stories/' + id + '.json'));
  const book = JSON.parse(readFileSync('src/data/' + id + '.json'));
  catalog[id] = { ...source.store, free: previewNodes(book, source.store.previewStart, source.store.stops) };
}

for (const [id, item] of Object.entries(catalog)) {
  const book = JSON.parse(readFileSync(new URL('../src/data/' + id + '.json', import.meta.url)));
  test(id + ' preview branches all stop before paid content', () => {
    const reached = new Set(), queue = [start(book)], seen = new Set();
    for (const p of queue) {
      const key = JSON.stringify([p.run.node, p.run.inventory]);
      if (seen.has(key)) continue;
      seen.add(key);
      const mode = access(id, p, false);
      assert.notEqual(mode, 'locked', p.run.node);
      assert.equal(p.endings.length, 0);
      const choices = options(book, p.run).filter(o => o.enabled);
      assert.ok(choices.length);
      if (mode === 'boundary') {
        reached.add(p.run.node);
        const saved = restore(book, JSON.parse(JSON.stringify(p)));
        assert.deepEqual(saved, p);
        assert.equal(access(id, saved, false), 'boundary');
        assert.equal(access(id, saved, true), 'full');
        const paid = choose(book, saved, choices[0].choice.id);
        assert.equal(access(id, paid, false), 'locked');
        assert.equal(access(id, paid, true), 'full');
        continue;
      }
      for (const { choice } of choices) {
        for (const group of choice.results) {
          let roll = 0;
          for (const [, weight] of group) {
            queue.push(choose(book, p, choice.id, roll / 100));
            roll += weight;
          }
        }
      }
    }
    assert.deepEqual(reached, new Set(item.stops));
    for (const node of Object.keys(book.endings)) {
      const p = start(book);
      p.run.node = node;
      assert.equal(access(id, p, false), 'locked');
    }
  });
}
test('separate non-consumables only unlock on active purchases from the matching store', () => {
  assert.notEqual(catalog.RYTA.sku, catalog.theLAB.sku);
  const ios = { purchaseState: 'purchased', store: 'apple', transactionId: '123' };
  const android = { purchaseState: 'purchased', store: 'google', purchaseToken: 'abc' };
  assert.ok(entitled(ios, 'ios'));
  assert.ok(entitled(android, 'android'));
  assert.ok(!entitled(ios, 'android'));
  assert.ok(!entitled({ ...ios, revocationDateIOS: 123 }, 'ios'));
  assert.ok(!entitled({ ...android, isSuspendedAndroid: true }, 'android'));
  assert.ok(!entitled({ ...android, purchaseToken: '' }, 'android'));
  for (const purchaseState of ['unknown', 'pending', 'canceled']) {
    assert.ok(!entitled({ ...ios, purchaseState }, 'ios'));
    assert.ok(!entitled({ ...android, purchaseState }, 'android'));
  }
});

test('restoring one book cannot unlock the other, and pending orders are never acknowledged', () => {
  const ryta = { productId: catalog.RYTA.sku, store: 'google', purchaseState: 'purchased', purchaseToken: 'abc' };
  const lab = { ...ryta, productId: catalog.theLAB.sku, purchaseState: 'pending' };
  const unknown = { ...ryta, productId: 'other' };
  assert.deepEqual(reconcile([ryta, lab, unknown], 'android'),
    { owned: ['RYTA'], pending: ['theLAB'], acknowledge: [ryta] });
  assert.deepEqual(reconcile([{ ...ryta, isAcknowledgedAndroid: true }], 'android').acknowledge, []);
  const apple = { productId: catalog.theLAB.sku, store: 'apple', purchaseState: 'purchased', transactionId: 'T' };
  assert.deepEqual(reconcile([apple, apple], 'ios'), { owned: ['theLAB'], pending: [], acknowledge: [] });
  assert.deepEqual(reconcile([{ ...apple, revocationDateIOS: 2 }], 'ios').owned, []);
});
