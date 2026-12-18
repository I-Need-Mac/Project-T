import assert from 'node:assert/strict';
import test from 'node:test';
import { shelfPercent } from '../src/story/engine.ts';
import { shelfCopy } from '../src/story/shelf-copy.ts';

const scene = next => ({ choices: [{ results: [[[next, 1]]] }] });
const book = { scenes: { first: scene('middle'), middle: scene('end') }, endings: { end: {} } };
const saved = (node, ...past) => ({ run: { node, history: past.map(node => ({ node })) } });

test('owned shelf estimates the current route, including rewinds and endings', () => {
  assert.equal(shelfPercent(book, saved('middle', 'first', 'first')), 50);
  assert.equal(shelfPercent(book, saved('end', 'first', 'middle')), 100);
  assert.equal(shelfPercent(book, saved('first')), 0);
  assert.equal(shelfCopy.ko.readPercent(0), '10% 미만');
  assert.equal(shelfCopy.ko.readPercent(50), '약 50%');
  assert.equal(shelfCopy.ko.readPercent(100), '100%');
});

test('no estimate for unread, unavailable, detached preview or unknown scene', () => {
  assert.equal(shelfPercent(book), undefined);
  assert.equal(shelfPercent(undefined, saved('middle')), undefined);
  assert.equal(shelfPercent(book, { ...saved('middle'), excerpt: true }), undefined);
  assert.equal(shelfPercent(book, saved('unknown')), undefined);
});
