import { visitBookCopy } from './locale.ts';
import type { Book, Inventory, Scene } from './engine';
import type { Cue } from './pacing';

export type VariableInput = { id: string; question: string; initial: string; at: number };
export type Assignment = [string, string];
export type Globals = Record<string, string>;
export const defaultNames = { ko: '도토리', ja: 'どんぐり', en: 'Acorn' };

export function variableId(id: string) {
  return id === '이름' ? 'name' : id;
}

export function validId(id: string) {
  return /^[\p{L}_][\p{L}\p{N}_-]{0,63}$/u.test(id) && !(id in Object.prototype)
    && !['수량', '호칭', 'address_ja', 'address_en'].includes(id);
}

export function inputValue(value: unknown) {
  if (typeof value !== 'string') return '';
  const clean = value.trim().normalize('NFC');
  return clean.length <= 64 && !/[{}<>\p{Cc}]/u.test(clean) && /[\p{L}\p{N}\p{S}]/u.test(clean) ? clean : '';
}

export function parseInput(text: string) {
  const found = /\{input:([^{}|\s]+)\|([^{}|\r\n]+)(?:\|([^{}|\r\n]*))?\}/u.exec(text);
  if (!found || !validId(found[1]) || !found[2].trim() || (found[3] && !inputValue(found[3]))) return;
  const [marker, key, question, initial] = found;
  return { marker, id: variableId(key), question: question.trim(), initial: inputValue(initial), at: found.index };
}

// A literal assignment applies on entering a scene, before the first printed line.
export function parseSet(text: string) {
  const found = /^\{set:([^{}|\s]+)\|([^{}|\r\n]+)\}/u.exec(text);
  if (!found || !validId(found[1]) || !inputValue(found[2])) return;
  const assignment: Assignment = [variableId(found[1]), inputValue(found[2])];
  return { marker: found[0], assignment };
}

export function inputPassage(scene: Scene | undefined, confirmed?: boolean) {
  if (!scene?.input) return;
  const before = scene.text.slice(0, scene.input.at).trimEnd();
  const after = scene.text.slice(scene.input.at).trimStart();
  return { ...scene.input, before, content: confirmed ? after : before, waiting: !confirmed };
}

type Values = Record<string, string | number>;
export function interpolate(text: string, values: Values) {
  return text.replace(/\{([^{}\s]+)\}(\(이\)|\(아\/야\))?/gu, (token, id, suffix) => {
    if (!Object.hasOwn(values, id)) return token;
    const value = String(values[id]);
    const last = value.charCodeAt(value.length - 1) - 0xac00;
    const final = last >= 0 && last <= 11171 && last % 28 !== 0;
    if (suffix === '(아/야)') return value + (final ? '아' : '야');
    return value + (suffix && final ? '이' : '');
  });
}

// These lines address the reader after the greenhouse. 0233 also occurs before it.
// Keep the original phrasing in the pack, including literal references to God elsewhere.
const addressScenes = new Set([
  '0233', '0465', '0489', '0500', '0502', '0503', '0504', '0512', '0514', '0515',
  '0521', '0523', '0524', '0525', '0529', '0556', '0600', '0632', '0634', '0650',
  '0655', '0656', '0674', '0784',
]);

function addressTemplate(node: string, text: string) {
  if (!addressScenes.has(node)) return text;
  return text.replaceAll('신님', '{호칭}').replaceAll('神さま', '{address_ja}').replace(/\bGod\b/g, '{address_en}');
}

// Upgrade only the passages that use Acorn as a personal name in downloaded editions.
function legacyName(key: string, text: string): string {
  const input = parseInput(text);
  if (input) return legacyName(key, text.slice(0, input.at)) + input.marker
    + legacyName(key, text.slice(input.at + input.marker.length));
  const scene = /^book\.scenes\.Story_(\d+)\./.exec(key);
  if (scene) text = addressTemplate(scene[1], text);
  if (!/^book\.(scenes\.Story_(0221|046[123]|0619|0620)\.|endings\.Ending_0015\.|items\.Item_dotori\.name)/.test(key)) return text;
  return text.replaceAll('도토리님', '{이름}님').replace('\n도토리.\n그 이름', '\n{이름}.\n그 이름')
    .replace('도토리라고 할래요', '{이름}(이)라고 할래요').replace('도토리요.', '{이름}(이)요.')
    .replace('도토리라는 이름', '{이름}(이)라는 이름').replace('도토리야!', '{이름}(아/야)!')
    .replaceAll('Acorn', '{name}').replaceAll('どんぐりさま', '{name}さま')
    .replace('\nどんぐり。', '\n{name}。').replace('どんぐりって答えます', '{name}って答えます')
    .replace('「どんぐりです」', '「{name}です」').replace('どんぐりという名前', '{name}という名前')
    .replace('「どんぐり！」', '「{name}！」');
}

// Index template-bearing records once per localized edition. Leave rules and asset IDs alone.
export function storyRenderer(id: string, source: Book, fallbackName: string, cues: Record<string, Cue> = {}) {
  const templates: Book = { scenes: {}, items: {}, endings: {} };
  const keys = new Set<string>();
  let quantities = false;
  visitBookCopy(source, (key, text) => {
    const template = id === 'theLAB' ? legacyName(key, text) : text;
    if (template.includes('{')) {
      keys.add(key.split('.').slice(1, 3).join('.'));
      if (template.includes('{수량') || [...template.matchAll(/\{([^{}]+)\}/g)].some(m => Object.hasOwn(source.items, m[1]))) quantities = true;
    }
    return text;
  });
  for (const key of keys) {
    const [group, code] = key.split('.');
    if (group === 'scenes') templates.scenes[code] = source.scenes[code];
    if (group === 'items') templates.items[code] = source.items[code];
    if (group === 'endings') templates.endings[code] = source.endings[code];
  }
  // Reuse an edition while inventory-independent display values stay unchanged.
  const cache = new Map<string, Book>();
  return (inventory: Inventory, globals: Globals = {}, assignment?: Assignment) => {
    if (!keys.size) return source;
    const accepted = inventory.Item_dotori > 0;
    const cacheKey = quantities ? '' : JSON.stringify([accepted, globals, assignment]);
    const cached = cache.get(cacheKey);
    if (cached) return cached;
    const current = assignment ? { ...globals, [assignment[0]]: assignment[1] } : globals;
    const name = current.name ?? fallbackName;
    const values: Values = { ...current, 이름: name, name, 호칭: accepted ? name + '님' : '신님',
      address_ja: accepted ? name + 'さま' : '神さま', address_en: accepted ? name : 'God' };
    let total = 0;
    for (const [code, item] of Object.entries(source.items)) {
      const count = inventory[code] ?? 0;
      values['수량:' + code] = count;
      if (!Object.hasOwn(values, code)) values[code] = count;
      if (item.visible && (item.kind === 0 || item.kind === 1)) total += count;
    }
    values.수량 = total;
    const copy: Book = JSON.parse(JSON.stringify(templates));
    visitBookCopy(copy, (key, text) => {
      const template = id === 'theLAB' ? legacyName(key, text) : text;
      const field = /^book\.scenes\.([^.]+)\.text$/.exec(key);
      const set = field && parseSet(template);
      if (set) return interpolate(template.slice(set.marker.length).trimStart(), values);
      const input = field && parseInput(template);
      if (input) {
        const { marker, ...spec } = input;
        const prior = { ...values };
        if (assignment && input.id === assignment[0]) {
          if (Object.hasOwn(globals, input.id)) prior[input.id] = globals[input.id];
          else delete prior[input.id];
          if (input.id === 'name') prior.name = prior.이름 = globals.name ?? fallbackName;
        }
        const before = interpolate(template.slice(0, input.at), prior);
        copy.scenes[field[1]].input = { ...spec, at: before.length, initial: globals[input.id] ?? spec.initial };
        return before + interpolate(template.slice(input.at + marker.length), values);
      }
      const code = key.startsWith('book.items.') ? key.split('.')[2] : null;
      return interpolate(template, code ? { ...values, 수량: inventory[code] ?? 0 } : values);
    });
    // Translated anchors can end halfway through a name (e.g. “sits up.\n\n“G”).
    // Map the start from the original prefix, then take a unique span of the rendered line.
    function anchorAt(node: string, original: string, rendered: string, anchor: string) {
      const index = original.indexOf(anchor);
      if (index < 0) return anchor;
      const prefix = original.slice(0, index);
      const key = 'book.scenes.' + node + '.text';
      const offset = interpolate(id === 'theLAB' ? legacyName(key, prefix) : prefix, values).replace(parseInput(prefix)?.marker ?? '', '').length;
      let end = offset + anchor.length;
      while (end < rendered.length) {
        const span = rendered.slice(offset, end);
        if (rendered.indexOf(span) === offset && rendered.lastIndexOf(span) === offset) break;
        end++;
      }
      return rendered.slice(offset, end);
    }
    // A reaction may start on a personalized line. Never mutate the shared cue table.
    for (const [node, scene] of Object.entries(copy.scenes)) {
      const code = node.slice(6), anchor = cues[code]?.[0];
      const original = source.scenes[node];
      if (anchor) scene.reactionAnchor = anchorAt(node, original.text, scene.text, anchor);
      if (original.sfxAt && scene.sfxAt && !scene.text.includes(scene.sfxAt))
        scene.sfxAt = anchorAt(node, original.text, scene.text, original.sfxAt);
    }
    const result = { ...source, scenes: { ...source.scenes, ...copy.scenes }, items: { ...source.items, ...copy.items },
      endings: { ...source.endings, ...copy.endings } };
    if (cacheKey) {
      if (cache.size >= 32) cache.clear();
      cache.set(cacheKey, result);
    }
    return result;
  };
}
