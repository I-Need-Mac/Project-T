import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { choose, options, restore, rewindImportant, start } from '../src/story/engine.ts';

const choice = (id, to, important = false) => ({
  id, text: id, important, kind: 'Normal', results: [[[to, 100]]], first: null, second: null,
});
const book = {
  start: 'a', items: { coin: { kind: 2 }, key: { kind: 0 } }, endings: { end: {} },
  scenes: {
    a: { changes: [['coin', 10]], choices: [choice('pay', 'b', true)] },
    b: { changes: [['coin', -3], ['key', 1]], choices: [choice('next', 'c')] },
    c: { changes: [], choices: [choice('use', 'd', true), choice('skip', 'end')] },
    d: { changes: [['key', -1]], choices: [choice('finish', 'end')] },
  },
};
const reload = p => restore(book, JSON.parse(JSON.stringify(p)));

test('only the latest decision survives, including reaction and inventory, without a second rewind', () => {
  const a = start(book);
  const c = choose(book, choose(book, a, 'pay'), 'next');
  assert.deepEqual(rewindImportant(reload(c)).run, a.run);
  c.run.reaction = 'wait';
  const d = choose(book, c, 'use');
  assert.deepEqual(d.run.inventory, { coin: 7 });
  const end = reload(choose(book, d, 'finish'));
  const back = rewindImportant(end);
  assert.deepEqual(back.run, c.run);
  assert.equal(back.cursor.choices, true);
  assert.equal(end.newEnding, 'end');
  assert.deepEqual(reload(back).endings, ['end']);
  assert.equal(back.newEnding, undefined);
  assert.equal(choose(book, back, 'skip').newEnding, undefined);
  assert.deepEqual(choose(book, back, 'skip').endings, ['end']);
  assert.equal(rewindImportant(reload(back)).important, null);
  assert.equal(choose(book, back, 'skip').important, null);
  assert.equal(reload(end).run.node, 'end');
  assert.equal(start(book, end.endings).important, null);
});

test('rewind preserves a repeat ending and unmarked legacy discoveries', () => {
  const finish = p => choose(book, choose(book, choose(book, p, 'pay'), 'next'), 'skip');
  const first = finish(start(book));
  const repeat = finish(start(book, first.endings));
  assert.deepEqual(rewindImportant(reload(repeat)).endings, ['end']);
  delete first.newEnding;
  assert.deepEqual(rewindImportant(reload(first)).endings, ['end']);
});

test('legacy saves recover the latest decision, invalid markers do not damage current progress', () => {
  const p = choose(book, choose(book, start(book), 'pay'), 'next');
  delete p.important;
  assert.deepEqual(rewindImportant(reload(p)).run, start(book).run);
  for (const important of [{ index: 99, inventory: {} }, { index: 0, inventory: { bad: 1 } }]) {
    assert.deepEqual(reload({ ...p, important }), { ...p, important: null });
  }
});

for (const id of ['RYTA','theLAB']) test(id + ' marked branches round trip after save and rewind', () => {
  const data = JSON.parse(readFileSync('src/data/' + id + '.json'));
  const { importantScenes } = JSON.parse(readFileSync('stories/' + id + '.json'));
  assert.ok(importantScenes.length);
  for (const node of importantScenes) {
    const p = start(data, [], node);
    assert.ok(data.scenes[node].choices.every(c => c.important === true), node);
    const selected = options(data, p.run).find(x => x.enabled);
    assert.ok(selected, node);
    const next = choose(data, p, selected.choice.id);
    const saved = restore(data, JSON.parse(JSON.stringify(next)));
    assert.deepEqual(rewindImportant(saved).run, p.run, node);
    assert.equal(restore(data, rewindImportant(saved)).cursor.choices, true);
  }
});

test('resume restores the current text and scroll while rewind restores the marked decision only', () => {
  const a = start(book);
  const b = choose(book, a, 'pay');
  const c = choose(book, b, 'next');
  const cursor = { end: 23, offset: 91, choices: false };
  const current = reload({ ...c, cursor, checkpoint: b.run });
  assert.deepEqual(current.run, c.run);
  assert.deepEqual(current.cursor, cursor);
  assert.equal(choose(book, current, 'use').cursor, undefined);
  const ending = reload({ ...choose(book, current, 'skip'), checkpoint: c.run });
  assert.equal(ending.run.node, 'end');
  for (const p of [current, ending]) {
    const back = reload(rewindImportant(p));
    assert.deepEqual(back.run, a.run);
    assert.deepEqual(back.cursor, { end: 0, offset: 0, choices: true });
    assert.equal(rewindImportant(back), back);
  }
});
