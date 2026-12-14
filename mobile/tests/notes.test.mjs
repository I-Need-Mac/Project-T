import test from 'node:test';
import assert from 'node:assert/strict';
import { readNotes, notesKey, saveNote, findCitation, lineOffset, latestDistance, highlight } from '../src/story/notes.ts';
import { quoteSegments } from '../src/story/pacing.ts';

test('quotes follow prose sentences, preserving spacing and excluding unrevealed words', () => {
  const text = '“그.. 그게 무슨 소리야?”  대답이 없었다.\n\n다시 물었다.';
  const parts = quoteSegments(text, text.indexOf('없었다'));
  assert.deepEqual(parts.filter(p => p.complete).map(p => p.value.trim()), ['“그.. 그게 무슨 소리야?”']);
  assert.equal(parts.map(p => p.value).join(''), text.slice(0, text.indexOf('없었다')));
  assert.equal(quoteSegments(text, text.length).map(p => p.value).join(''), text);
  assert.equal(quoteSegments(text, 0).length, 0);
});

test('a printed choice remains one quote even with multiple sentences', () => {
  const choice = '싫어. 여기 있을래.';
  assert.deepEqual(quoteSegments(choice, choice.length, true), [{ value: choice, complete: true }]);
});

test('story-local notes support free writing, quote-only entries and editing without duplicates', () => {
  assert.notEqual(notesKey('theLAB'), notesKey('RYTA'));
  const blank = { id: '', quote: '', body: '  ', updated: 0 };
  assert.deepEqual(saveNote([], blank, 1), []);
  const a = saveNote(readNotes(null), { ...blank, body: '  의심스러운 발자국  ' }, 2);
  const b = saveNote(a, { ...blank, quote: '누가 다녀갔다.' }, 3);
  const c = saveNote(b, { ...b[0], body: '우체통 확인' }, 4);
  assert.equal(c.length, 2);
  assert.equal(c[0].quote, '누가 다녀갔다.');
  assert.equal(c[0].body, '우체통 확인');
  assert.equal(c[1].body, '의심스러운 발자국');
  assert.deepEqual(readNotes(JSON.stringify(c)), c);
  assert.throws(() => readNotes('[{}]'));
});

test('jump matches the exact visit, including repeated answers, and does not guess on other branches', () => {
  const targets = new Map([['first', { quote: '기다린다.' }], ['again', { quote: '기다린다.' }]]);
  const note = { quote: '기다린다.', anchor: 'again' };
  assert.equal(findCitation(note, targets), 'again');
  assert.equal(findCitation({ quote: note.quote }, targets), undefined);
  targets.delete('again');
  assert.equal(findCitation(note, targets), undefined);
  assert.equal(findCitation({ quote: note.quote }, targets), 'first');
  assert.equal(findCitation({ quote: '다른 대답', anchor: 'first' }, targets), undefined);
});

test('wrapped text resolves to the first line of a quote and latest respects the floating controls', () => {
  const lines = [{ text: '첫', y: 0 }, { text: '문장.', y: 28 }, { text: '두 번째.', y: 56 }];
  assert.equal(lineOffset(lines, '첫 문장.\n두 번째.', 5), 56);
  assert.equal(lineOffset(lines, '첫 문장.\n두 번째.', 0), 0);
  assert.equal(latestDistance(900, 76, 500, 76), 400);
  assert.equal(latestDistance(900, 76, 500, 480), 0);
});

test('marker survives storage and can be removed without losing the memo', () => {
  const draft = { id: '', quote: '첫 문장.', anchor: 'here', body: '단서', updated: 0, pen: 'mint' };
  const list = readNotes(JSON.stringify(saveNote([], draft, 1)));
  assert.equal(list[0].anchor, 'here');
  assert.notEqual(highlight(list[0].pen, false), highlight(list[0].pen, true));
  const next = saveNote(list, { ...list[0], pen: undefined }, 2);
  assert.equal(next.length, 1);
  assert.equal(next[0].body, '단서');
  assert.equal(highlight(next[0].pen, false), undefined);
});
