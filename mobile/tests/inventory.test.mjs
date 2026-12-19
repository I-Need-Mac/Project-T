import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { acquisitionNotices, canInspectGain, choiceChanges, choose, start, restore, options, currencyBalances, visibleInventory } from '../src/story/engine.ts';

const load = id => JSON.parse(readFileSync(new URL('../src/data/' + id + '.json', import.meta.url)));

test('RYTA saves keep branching flags while the bag only shows possessions', () => {
  const book = load('RYTA');
  const saved = start(book);
  saved.run.node = 'Story_2611';
  saved.run.inventory = { Item_repeat: 1111, Item_repeat1: 1101, Item_money: 40,
    Item_proof: 2, Item_ally: 1, Item_chief: 1, Item_cam: 1, Item_card: 0 };
  const { run } = restore(book, JSON.parse(JSON.stringify(saved)));
  const bag = visibleInventory(book, run.inventory);
  assert.deepEqual(bag.map(item => item.id), ['Item_cam']);
  assert.equal(bag[0].count, null);
  assert.deepEqual(run.inventory, saved.run.inventory);
  assert.ok(options(book, run).some(({ choice }) => choice.gate?.[0] === 'Item_chief'));
});

test('the LAB hides relationship, emotion and escape flags', () => {
  const book = load('theLAB');
  const inventory = Object.fromEntries(Object.keys(book.items).map(id => [id, 1]));
  assert.deepEqual(visibleInventory(book, inventory).map(item => item.id).sort(),
    ['Item_acorn', 'Item_card', 'Item_fragment', 'Item_glasses', 'Item_hose', 'Item_light',
      'Item_map', 'Item_note', 'Item_pendant', 'Item_phone', 'Item_watch']);
});

test('legacy visible flags do not expose internal types or blank names', () => {
  const book = load('RYTA');
  for (const id of ['Item_repeat', 'Item_repeat1', 'Item_money']) book.items[id].visible = true;
  book.items.stack = { name: '열쇠', kind: 1, visible: true, description: '' };
  book.items.blank = { name: ' ', kind: 0, visible: true, description: '' };
  const bag = visibleInventory(book, { Item_repeat: 1111, Item_repeat1: 111, Item_money: 40, stack: 3, blank: 1 });
  assert.deepEqual(bag.map(item => [item.name, item.count]), [['열쇠', 3]]);
});

test('balances follow the pack and save, independently of possessions', () => {
  const book = load('RYTA');
  assert.deepEqual(currencyBalances(book, {}), [
    { id: 'Item_money', name: '페이', amount: 0, image: 'Items/ryta_money.png' },
  ]);
  assert.equal(currencyBalances(book, { Item_money: 40, Item_proof: 1 })[0].amount, 40);
  assert.deepEqual(currencyBalances(load('theLAB'), { Item_money: 40 }), []);
});

test('each displayed object has its own bundled illustration', () => {
  const images = new Set();
  for (const id of ['RYTA', 'theLAB']) {
    const book = load(id);
    const all = Object.fromEntries(Object.keys(book.items).map(k => [k, 1]));
    const registry = readFileSync(new URL('../src/data/' + id + '.items.ts', import.meta.url), 'utf8');
    for (const { image } of [...visibleInventory(book, all), ...currencyBalances(book, all)]) {
      assert.ok(registry.includes('require("../../assets/' + image + '")'));
      assert.ok(readFileSync(new URL('../assets/' + image, import.meta.url)).length > 0);
      images.add(image);
    }
  }
  assert.equal(images.size, 31);
});

test('notices include net gains, spending and items removed at zero, but exclude flags', () => {
  const book = load('RYTA');
  book.items.stack = { name: '열쇠', kind: 1, visible: true, description: '' };
  const before = { turns: 5, inventory: { Item_money: 10, stack: 2, Item_card: 1 } };
  const after = { turns: 6, inventory: { Item_money: 50, stack: 5, Item_cam: 1,
    Item_card: 1, Item_proof: 1, Item_repeat: 1111 } };
  const summary = (a, b) => acquisitionNotices(book, a, b).map(c => [c.name, c.delta]);
  assert.deepEqual(summary(before, after), [['캠코더', 1], ['열쇠', 3], ['페이', 40]]);
  assert.deepEqual(summary(after, { ...before, turns: 7 }), [['페이', -40], ['열쇠', -3], ['캠코더', -1]]);
  assert.deepEqual(summary(before, { inventory: {}, turns: 6 }), [['페이', -10], ['열쇠', -2], ['명함', -1]]);
  assert.deepEqual(acquisitionNotices(book, after, after), []);
  assert.deepEqual(acquisitionNotices(book, before, { ...after, turns: 0 }), []);
});

test('purchase and exchange previews match the committed costs and gains', () => {
  for (const [id, node, inventory, expected] of [
    ['RYTA', 'Story_0687', { Item_money: 40 }, [['Item_money', -3], ['Item_cam', 1]]],
    ['RYTA', 'Story_0687', { Item_money: 40, Item_cam: 1 }, [['Item_money', -3]]],
    ['theLAB', 'Story_0416', { Item_fragment: 1, Item_glasses: 1 }, [['Item_fragment', -1], ['Item_pendant', 1]]],
  ]) {
    const book = load(id);
    const run = { node, inventory, turns: 5, history: [] };
    // Compare against the raw preview even when the story hides it from the reader.
    const choice = { ...book.scenes[node].choices[0], secret: false };
    const changes = choiceChanges(book, run, choice);
    assert.deepEqual(changes.map(c => [c.id, c.delta]), expected);
    const next = choose(book, { run, endings: [] }, choice.id, 0).run;
    assert.deepEqual(acquisitionNotices(book, run, next), changes);
    for (const c of changes) {
      assert.ok(c.image);
      assert.equal(c.delta, (next.inventory[c.id] ?? 0) - (inventory[c.id] ?? 0));
    }
  }
});

test('previews respect conditions, hide flags and leave uncertain gains out', () => {
  const book = load('RYTA');
  const choice = { first: ['Item_cam', 'Equal', '1'], second: null,
    results: [[['Story_0084', 100]], [['Story_0084', 50], ['Story_0000', 50]]] };
  assert.deepEqual(choiceChanges(book, { inventory: {}, turns: 0 }, choice).map(c => c.delta), [40]);
  assert.deepEqual(choiceChanges(book, { inventory: { Item_cam: 1 }, turns: 0 }, choice), []);
});

test('toast shortcuts are per gained clue, never spent, stale, hidden or currency entries', () => {
  const book = load('RYTA');
  const before = { turns: 2, inventory: { Item_map: 2 } };
  const after = { turns: 3, inventory: { Item_map: 1, Item_photo: 1, Item_note: 1, Item_money: 5, Item_pp: 1 } };
  const notices = acquisitionNotices(book, before, after);
  const links = () => notices.filter(change => canInspectGain(book, after.inventory, change)).map(c => c.id);
  assert.deepEqual(links(), ['Item_photo', 'Item_note']);
  after.inventory.Item_photo = 0;
  assert.deepEqual(links(), ['Item_note']);
  book.items.Item_note.visible = false;
  assert.deepEqual(links(), []);
});
