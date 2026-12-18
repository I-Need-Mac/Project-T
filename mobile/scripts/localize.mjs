// Compile an editorial manuscript into the exact display fields of a pack or a restricted preview.
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
import { localized, visitCopy } from '../src/story/locale.ts';
import { sentenceEnds, illustrationAt } from '../src/story/pacing.ts';
import { parseInput, parseSet } from '../src/story/variables.ts';
import { validatePack } from '../src/story/pack.ts';

const read = path => JSON.parse(readFileSync(path, 'utf8'));
const signature = s => createHash('sha256').update(s).digest('hex');
function anchor(text, pos, before) {
  for (let width = 12; width <= text.length + 12; width += 12) {
    const s = before ? text.slice(Math.max(0, pos - width), pos) : text.slice(pos, pos + width);
    if (s.trim() && text.indexOf(s) === text.lastIndexOf(s)) return s;
  }
  throw Error('No unique anchor near ' + text.slice(Math.max(0, pos - 10), pos + 10));
}

// Korean identifiers are data, even in an English or Japanese sentence.
export function visibleTranslation(text) {
  return text.replace(/\{(?:input|set):[^{}|]+\|/gu, '').replace(/\{[\p{L}\p{N}_:-]+\}/gu, '');
}

export function compileScene(row, scene, cue, node) {
  const prefix = 'book.scenes.' + node;
  const fields = {}, marks = {};
  let text = '';
  for (const token of row.text.split(/(【(?:IMG|SFX|CUE)】)/u)) {
    if (/^【(IMG|SFX|CUE)】$/u.test(token)) {
      const key = token.slice(1, -1);
      assert(!Object.hasOwn(marks, key), node + ' duplicate ' + key);
      marks[key] = text.length;
    } else text += token;
  }
  assert.deepEqual(Object.keys(marks).sort(), [cue && 'CUE', scene.imageAfter && 'IMG', scene.sfxAt && 'SFX'].filter(Boolean), node);
  assert.equal(parseInput(text)?.id, parseInput(scene.text)?.id, node + ' input ID');
  assert.equal(parseSet(text)?.assignment[0], parseSet(scene.text)?.assignment[0], node + ' set ID');
  fields[prefix + '.text'] = text;
  if (scene.imageAfter) {
    const pos = text.slice(0, marks.IMG).trimEnd().length;
    assert(pos > 0 && pos < text.length && sentenceEnds(text).includes(pos), node + ' misplaced illustration ' + text.slice(pos-12, pos+12));
    fields[prefix + '.imageAfter'] = anchor(text, pos, true);
  }
  if (scene.sfxAt) fields[prefix + '.sfxAt'] = anchor(text, marks.SFX, false);
  if (cue) {
    assert(marks.CUE > 0 && row.reactions?.length === 2 && row.reactions[0] !== row.reactions[1], node + ' reactions');
    const split = marks.CUE;
    const at = 'cues.' + node.slice(6) + '.';
    fields[at + '0'] = anchor(text, split, false);
    fields[at + '1'] = row.reactions[0];
    fields[at + '2'] = row.reactions[1];
    const parts = [text.slice(0, split).trimEnd(), text.slice(split)];
    if (scene.image) {
      const translated = { ...scene, text, imageAfter: fields[prefix + '.imageAfter'] };
      assert.equal(parts.filter((part,i) => illustrationAt(translated, part, !!i) !== undefined).length, 1, node);
    }
    if (scene.sfxAt) assert(parts.some(part => part.includes(fields[prefix + '.sfxAt'])), node + ' split SFX');
  }
  if (scene.toast) fields[prefix + '.toast'] = row.toast;
  assert.deepEqual(Object.keys(row.choices).sort(), scene.choices.map(c => c.id).sort(), node + ' choices');
  scene.choices.forEach((c, i) => { fields[prefix + '.choices.' + i + '.text'] = row.choices[c.id]; });
  return fields;
}

export function editions(pack, preview, directory) {
  const source = read(directory + '/source.json');
  assert.equal(pack.version, source.version);
  assert.equal(signature(JSON.stringify(pack)), source.sha256, 'Manuscript changed. Reconcile translations before packaging.');
  for (const lang of ['ja', 'en']) {
    const scenes = read(directory + '/' + lang + '.scenes.json');
    const fields = read(directory + '/' + lang + '.extras.json');
    assert.deepEqual(Object.keys(scenes).sort(), Object.keys(pack.book.scenes).sort());
    for (const [node, scene] of Object.entries(pack.book.scenes)) {
      Object.assign(fields, compileScene(scenes[node], scene, pack.cues[node.slice(6)], node));
    }
    const unused = new Set(Object.keys(fields));
    for (const target of [pack, preview]) {
      const listing = {}, body = {};
      visitCopy(target, (key, value) => {
        if (!(key in fields) && !/[가-힣ㄱ-ㅎㅏ-ㅣ]/u.test(value)) return value;
        const translated = fields[key];
        assert(typeof translated === 'string' && translated.trim() && !/[가-힣ㄱ-ㅎㅏ-ㅣ]|【(IMG|SFX|CUE)】/u.test(visibleTranslation(translated)), lang + ' ' + key);
        unused.delete(key);
        const map = /^(title|store)\./.test(key) ? listing : body;
        map[key] = translated;
        return value;
      });
      (target.translations ??= {})[lang] = listing;
      (target.book.translations ??= {})[lang] = body;
      validatePack(localized(target, lang), target === preview);
    }
    assert.deepEqual([...unused], []);
  }
}
