import test from 'node:test';
import assert from 'node:assert/strict';
import { localized, translateProgress } from '../src/story/locale.ts';
import { sentenceEnds } from '../src/story/pacing.ts';
import { compileScene } from '../scripts/localize.mjs';
import { loadPreferences } from '../src/story/preferences.ts';
import { cardFor } from '../src/story/pack.ts';

const scene = { text: '문을 연다.\n누구야?', image: 'art', imageOrder: 'text-image-text', imageAfter: '문을 연다.',
  sfxAt: '누구야', choices: [{ id: 'reply', text: '나야.', kind: 'Hidden', gate: ['key','Equal','1'] }] };
const cue = ['누구야', '숨는다', '기다린다'];
const translated = compileScene({ text: '扉を開ける。【IMG】\n【CUE】【SFX】誰だ？',
  choices: { reply: '私だよ。' }, reactions: ['隠れる', '待つ'] }, scene, cue, 'Story_0000');
const pack = { id: 'test', version: 1, title: { cover: 'art', name: '책' }, store: { image: 'art', sku: 'test' },
  assets: { art: { file: 'a.jpg' } }, cues: { '0000': cue },
  translations: { ja: { 'title.name': '本' } },
  book: { items: {}, endings: {}, scenes: { Story_0000: scene }, translations: { ja: {
    ...translated, 'book.scenes.Story_0000.choices.0.id': 'tampered', 'store.sku': 'other', 'assets.art.file': 'other',
  } } } };

test('only reader copy is localizable and a listing carries no body or private cue', () => {
  const p = localized(pack, 'ja');
  assert.equal(p.title.name, '本');
  assert.equal(p.store.sku, 'test');
  assert.equal(p.assets.art.file, 'a.jpg');
  assert.deepEqual(p.book.scenes.Story_0000.choices[0], { ...scene.choices[0], text: '私だよ。' });
  assert.equal(p.book.scenes.Story_0000.imageAfter, '扉を開ける。');
  assert.equal(p.book.scenes.Story_0000.sfxAt, '誰だ？');
  assert.deepEqual(p.cues['0000'], ['誰だ？', '隠れる', '待つ']);
  assert.equal(localized(cardFor(pack), 'ja').title.name, '本');
  assert.doesNotMatch(JSON.stringify(cardFor(pack)), /待つ|Story_0000/);
  assert.equal(pack.title.name, '책');
  assert.equal(localized(pack, 'en'), pack);
  assert.equal(localized({ ...pack, book: { ...pack.book, translations: undefined } }, 'ja').title.name, '책');
});

test('reaction labels survive language changes without replaying choices or reusing a text offset', () => {
  const p = { cursor: { end: 19, choices: true, offset: 50 }, endings: ['E'], run: { node: 'Story_0000', reaction: '기다린다',
    inventory: { key: 1 }, turns: 1, history: [{ node: 'Story_0000', reaction: '숨는다', choice: 'reply' }] } };
  const ja = translateProgress(pack, 'ja', p);
  assert.equal(ja.cursor, undefined);
  assert.equal(ja.run.reaction, '待つ');
  assert.equal(ja.run.history[0].reaction, '隠れる');
  assert.deepEqual(translateProgress(pack, 'ko', ja).run, p.run);
  assert.equal(p.cursor.end, 19);
});

test('Japanese sentence pacing works without spaces, preferences fall back safely', () => {
  assert.deepEqual(sentenceEnds('扉。次。「誰？」'), [2,4,8]);
  for (const language of ['ko', 'ja', 'en']) {
    const saved = JSON.stringify({ ...loadPreferences(null, null), language });
    assert.equal(loadPreferences(saved, null).language, language);
  }
  assert.equal(loadPreferences('{"language":"xx"}', null).language, 'ko');
  assert.throws(() => compileScene({ text: 'Missing anchor' }, scene, cue, 'Story_0000'));
});

test('translations preserve the variable event and can localize its prompt', () => {
  const original = { text: '지도를 편다. {input:도시|어디로 갈까요?}다음은 {도시}.', choices: [] };
  const translate = text => compileScene({ text, choices: {} }, original, undefined, 'Story_0010');
  assert.doesNotThrow(() => translate('A map. {input:도시|Where to?}Next stop, {도시}.'));
  assert.throws(() => translate('A map. {input:city|Where to?}Next stop, {city}.'), /input ID/);
  assert.throws(() => translate('A map.'), /input ID/);
});
