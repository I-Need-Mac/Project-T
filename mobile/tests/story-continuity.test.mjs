import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { start, options, choose } from '../src/story/engine.ts';

const load = name => JSON.parse(readFileSync(new URL('../src/data/' + name + '.json', import.meta.url)));
const ryta = load('RYTA');
const lab = load('theLAB');

function at(book, id, items = {}) {
  const state = start(book, [], 'Story_' + id);
  Object.assign(state.run.inventory, items);
  return state;
}

function destinations(book, state) {
  return options(book, state.run).filter(o => o.enabled).map(({ choice }) =>
    choose(book, state, choice.id, 0).run.node.slice(6));
}

function follow(book, state, ...steps) {
  for (const step of steps) {
    const available = options(book, state.run).filter(o => o.enabled);
    const i = destinations(book, state).indexOf(step);
    assert.ok(i >= 0, state.run.node + ' cannot reach ' + step);
    state = choose(book, state, available[i].choice.id, 0);
  }
  return state;
}

test('RYTA keeps the camera and only permits actions from the chosen hiding place', () => {
  const items = { Item_cam: 1, Item_modulator: 1 };
  const first = follow(ryta, at(ryta, '1052', items), '1072');
  assert.equal(first.run.inventory.Item_cam, 1);
  const entry = at(ryta, '2723', first.run.inventory);
  const bed = follow(ryta, entry, '2732', '2734');
  assert.deepEqual(destinations(ryta, bed), ['2737']);
  const bath = follow(ryta, entry, '2730', '2735');
  assert.deepEqual(destinations(ryta, bath), ['2740', '2737']);
  const closet = follow(ryta, entry, '2731', '2735');
  assert.deepEqual(destinations(ryta, closet), ['2766', '2737']);
  const silent = follow(ryta, closet, '2737', '2760');
  assert.ok(!destinations(ryta, silent).includes('2767'));
  follow(ryta, closet, '2766', '2737', '2760', '2767');
});

test('the LAB asks permission only after the player took the cube', () => {
  const taken = follow(lab, start(lab), '0001', '0006');
  const later = at(lab, '0320', taken.run.inventory);
  follow(lab, later, '0319', '0322');
  assert.ok(!destinations(lab, later).includes('0322'));
  assert.ok(!destinations(lab, at(lab, '0320')).includes('0319'));
  follow(lab, at(lab, '0320'), '0322');
});

test('the LAB reaches the map from either shelf choice without repeating the discovery', () => {
  for (const via of [[], ['0216']]) {
    const map = follow(lab, at(lab, '0214'), ...via, '0215', '0217');
    assert.equal(map.run.inventory.Item_map, 1);
    assert.deepEqual(destinations(lab, map), ['0218', '0236']);
  }
});
