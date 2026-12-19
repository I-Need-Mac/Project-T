import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { start, choose, options, restore, choiceChanges, acquisitionNotices } from '../src/story/engine.ts';

for (const name of ['RYTA', 'theLAB']) {
  const book = JSON.parse(readFileSync(new URL('../src/data/' + name + '.json', import.meta.url)));
  test(name + ' has reachable endings with usable choices and valid save checkpoints', () => {
    let seed = 93512;
    const random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
    const reached = new Set();
    for (let attempt = 0; attempt < 12000 && reached.size < Object.keys(book.endings).length; attempt++) {
      let state = start(book);
      for (let step = 0; step < 500; step++) {
        if (book.endings[state.run.node]) {
          assert.equal('checkpoint' in state, false);
          const last = state.run.history.findLastIndex(h => book.scenes[h.node].choices.some(c => c.id === h.choice && c.important));
          assert.equal(state.important?.index ?? -1, last);
          assert.ok(state.endings.includes(state.run.node));
          assert.deepEqual(restore(book, JSON.parse(JSON.stringify(state))), state);
          reached.add(state.run.node);
          break;
        }
        const choices = options(book, state.run);
        for (const disabled of choices.filter(c => !c.enabled)) {
          assert.equal(choose(book, state, disabled.choice.id), state);
        }
        const usable = choices.filter(c => c.enabled);
        assert.ok(usable.length, state.run.node);
        const pick = usable[Math.floor(random() * usable.length)].choice;
        const previousNode = state.run.node;
        state = choose(book, state, pick.id, random());
        assert.equal(state.run.history.length, step + 1);
        assert.deepEqual(state.run.history.at(-1), { node: previousNode, choice: pick.id });
      }
    }
    assert.deepEqual([...reached].sort(), Object.keys(book.endings).sort());
  });
  test(name + ' rejects an unknown save node and ignores a stale button', () => {
    const initial = start(book);
    assert.equal(choose(book, initial, 'old-scene-button'), initial);
    assert.equal(restore(book, { ...initial, run: { ...initial.run, node: 'no-such-scene' } }), null);
  });
}

test('secret choices hide the item preview but still announce it on arrival', () => {
  const book = JSON.parse(readFileSync(new URL('../src/data/theLAB.json', import.meta.url)));
  const choice = book.scenes.Story_0202.choices.find(c => c.text === '좀 더 찾아본다');
  assert.equal(choice.secret, true);
  const progress = { important: null, endings: [], run: { node: 'Story_0202', inventory: {}, turns: 0, history: [] } };
  assert.deepEqual(choiceChanges(book, progress.run, choice), []);
  assert.deepEqual(choiceChanges(book, progress.run, { ...choice, secret: false }).map(c => c.id), ['Item_glasses']);
  const next = choose(book, progress, choice.id, 0);
  assert.deepEqual(acquisitionNotices(book, progress.run, next.run).map(c => c.id), ['Item_glasses']);
});
