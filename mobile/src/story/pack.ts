import { parseInput, parseSet } from './variables.ts';
import type { Book } from './engine';
import type { Listing } from './access';
import type { Title } from './books';
import type { Cue } from './pacing';

export type Asset = { file: string; size: number; md5: string; ratio?: number; song?: string };
export type Pack = {
  translations?: import('./locale').Translations;
  schema: 1; id: string; version: number; title: Title; store: Listing; cues: Record<string, Cue>;
  book: Book; assets: Record<string, Asset>;
};

function check(value: unknown, message: string): asserts value {
  if (!value) throw new Error('Story pack: ' + message);
}
const text = (s: unknown) => typeof s === 'string' && !!s.trim();
const safe = (s: string) => text(s) && /^[a-zA-Z0-9_-]{1,96}$/.test(s) && !(s in Object.prototype);
const own = (obj: object, key: string) => Object.hasOwn(obj, key);

export type Card = Omit<Pack, 'book' | 'cues'>;

// The public index contains only listing metadata and the two cover references.
export function cardFor({ schema, id, version, title, store, assets, translations }: Card): Card {
  return { schema, id, version, title, store, ...(translations && { translations }),
    assets: { [title.cover]: assets[title.cover], [store.image]: assets[store.image] } };
}

export function validateCard(value: unknown): Card {
  const p = value as Card;
  check(p?.schema === 1 && safe(p.id) && Number.isSafeInteger(p.version) && p.version > 0, 'identity');
  const { title, store, assets } = p;
  check([title.name, title.description, store.genre, store.hook, store.question, store.intro].every(text)
    && /^#[0-9a-f]{6}$/i.test(title.color) && text(store.sku) && /^[\w.-]+$/.test(store.sku), 'listing');
  check(Array.isArray(store.free) && Array.isArray(store.stops) && store.stops.length
    && (!store.previewStart || store.free.includes(store.previewStart)) && store.free.every(k => safe(k)) && store.stops.every(k => store.free.includes(k))
    && Number.isSafeInteger(store.endingCount) && store.endingCount > 0, 'listing preview');
  for (const name of [title.cover, store.image]) {
    const a = assets[name];
    check(text(name) && own(assets, name) && text(a.file) && /^[a-zA-Z0-9_-]+\.(jpg|png|webp)$/.test(a.file)
      && a.ratio && Number.isFinite(a.ratio) && a.ratio > 0, 'cover');
  }
  return cardFor(p);
}

// Trace all choice outcomes, stopping before any paid transition.
export function previewNodes(book: Book, entry: string, stops: string[]) {
  const reached = new Set([entry]);
  for (const id of reached) {
    check(own(book.scenes, id), 'preview leaves story at ' + id);
    if (stops.includes(id)) continue;
    for (const choice of book.scenes[id].choices) {
      for (const group of choice.results) for (const [to] of group) reached.add(to);
    }
  }
  check(stops.every(id => reached.has(id)), 'unreachable preview stop');
  return [...reached];
}

export function validatePack(value: unknown, preview = false): Pack {
  validateCard(value);
  const p = value as Pack;
  const { title, store, assets, book, cues } = p;
  const { scenes, endings, items } = book;
  const entry = store.previewStart ?? book.start ?? 'Story_0000';
  check(safe(entry) && own(scenes, book.start ?? 'Story_0000') && (!preview || entry === (book.start ?? 'Story_0000')), 'entry');
  for (const map of [assets, scenes, endings, items, cues]) check(map && typeof map === 'object' && !Array.isArray(map), 'table');
  check(preview ? (!book.fullStart || safe(book.fullStart)) : book.fullStart == null, 'full start');
  const reached = previewNodes(book, entry, store.stops);
  check(store.free.length === reached.length && reached.every(k => store.free.includes(k)), 'preview reachability');
  check(Object.keys(endings).length === (preview ? 0 : store.endingCount), 'ending count');
  const files = new Set<string>();
  for (const [name, a] of Object.entries(assets)) {
    check(text(name) && text(a.file) && /^[a-zA-Z0-9_-]+\.(jpg|png|webp|mp3|m4a|wav)$/.test(a.file)
      && !files.has(a.file) && Number.isSafeInteger(a.size) && a.size > 0 && /^[a-f0-9]{32}$/.test(a.md5), 'asset ' + name);
    files.add(a.file);
  }
  function asset(key: string, kind: 'image' | 'music' | 'effect') {
    const a = assets[key];
    check(text(key) && own(assets, key) && (kind === 'image'
      ? /\.(jpg|png|webp)$/.test(a.file) && Number.isFinite(a.ratio) && a.ratio! > 0
      : /\.(mp3|m4a|wav)$/.test(a.file) && (kind === 'music' ? text(a.song) : !a.song)), kind + ' ' + key);
  }
  asset(title.cover, 'image');
  asset(store.image, 'image');
  for (const [id, item] of Object.entries(items)) {
    check(safe(id) && [0, 1, 2, 3].includes(item.kind) && typeof item.visible === 'boolean'
      && typeof item.name === 'string' && typeof item.description === 'string', id);
    if (item.visible || item.kind === 2) check(text(item.name) && text(item.image) && item.kind !== 3, id);
    if (item.image) asset(item.image, 'image');
    if (item.details !== undefined) {
      check(item.visible && item.kind < 2 && Array.isArray(item.details), id);
      for (const block of item.details) {
        check(block && typeof block === 'object', id);
        if (block.type === 'text') check(text(block.text), id);
        else if (block.type === 'image') {
          asset(block.image, 'image');
          check(block.caption === undefined || text(block.caption), id);
        } else if (block.type === 'audio') {
          asset(block.sound, 'effect');
          check(text(block.label), id);
        } else check(false, id);
      }
    }
  }
  for (const [id, e] of Object.entries(endings)) {
    check(safe(id) && !own(scenes, id) && text(e.title) && text(e.text) && typeof e.good === 'boolean', id);
    if (e.image !== undefined) asset(e.image, 'image');
  }
  for (const [id, scene] of Object.entries(scenes)) {
    const free = store.free.includes(id), stop = store.stops.includes(id);
    check(/^Story_[\w-]+$/.test(id) && (!preview || free) && text(scene.text) && typeof scene.toast === 'string'
      && Array.isArray(scene.changes) && Array.isArray(scene.choices)
      && (preview && stop ? !scene.choices.length : scene.choices.length), id);
    if (scene.text.includes('{set:')) {
      const set = parseSet(scene.text);
      check(set && !own(items, set.assignment[0]) && !scene.text.includes('{input:')
        && scene.text.split('{set:').length === 2 && scene.text.slice(set.marker.length).trim(), id + ' set');
    }
    if (scene.text.includes('{input:')) {
      const input = parseInput(scene.text);
      check(input && scene.text.split('{input:').length === 2 && !cues[id.slice(6)]
        && !own(items, input.id) && scene.text.slice(input.at + input.marker.length).trim(), id + ' input');
    }
    if (scene.image != null) {
      asset(scene.image, 'image');
      check(['image-text','text-image','text-image-text'].includes(scene.imageOrder ?? 'image-text'), id);
      if (scene.imageOrder === 'text-image-text') check(scene.imageAfter && scene.text.split(scene.imageAfter).length === 2, id);
    }
    if (scene.bgm != null) asset(scene.bgm, 'music');
    if (scene.sfx != null) asset(scene.sfx, 'effect');
    if (scene.sfxAt != null) check(text(scene.sfxAt) && scene.text.includes(scene.sfxAt), id);
    for (const [key, delta] of scene.changes) check(own(items, key) && Number.isSafeInteger(delta), id);
    const ids = new Set<string>();
    for (const c of scene.choices) {
      check(c.important === undefined || typeof c.important === 'boolean', id + ' important');
      check(c.secret === undefined || typeof c.secret === 'boolean', id + ' secret');
      check(text(c.id) && !ids.has(c.id) && text(c.text) && ['Normal','Hidden','Dimmed'].includes(c.kind)
        && (c.kind === 'Normal' || c.gate) && Array.isArray(c.results) && c.results.length === 4, id);
      ids.add(c.id);
      for (const r of [c.gate,c.first,c.second]) if (r != null) {
        check(Array.isArray(r) && own(items,r[0]) && ['More','Less','Equal'].includes(r[1]) && /^-?\d+$/.test(r[2]), id);
      }
      c.results.forEach((group, i) => {
        check(Array.isArray(group), id);
        if (!group.length && (((i & 1) && !c.first) || ((i & 2) && !c.second))) return;
        let sum = 0;
        for (const [to, weight] of group) {
          check((own(scenes,to) || own(endings,to)) && (!free || stop || store.free.includes(to))
            && Number.isInteger(weight) && weight > 0, id + ' → ' + to);
          sum += weight;
        }
        check(sum === 100, id + ' weights');
      });
    }
  }
  for (const [key, cue] of Object.entries(cues)) {
    const body = scenes['Story_' + key]?.text;
    check(Array.isArray(cue) && cue.length === 3 && cue.every(text) && body?.indexOf(cue[0]) > 0
      && body.split(cue[0]).length === 2 && cue[1] !== cue[2], 'cue ' + key);
  }
  for (const [key, from] of Object.entries(book.inheritMusic ?? {})) {
    check(own(scenes,key) && Array.isArray(from) && from.every(k => own(scenes,k)), key);
  }
  return p;
}

// Keys in two different stories may refer to completely different files.
export function resolvePack(p: Pack, base: string) {
  const key = (name: string) => p.id + ':' + p.version + ':' + name;
  const book: Book = { ...p.book, scenes: {}, items: {}, endings: {} };
  for (const [id, ending] of Object.entries(p.book.endings)) {
    book.endings[id] = ending.image ? { ...ending, image: key(ending.image) } : ending;
  }
  for (const [id, scene] of Object.entries(p.book.scenes)) {
    // Installed editions predate inline inputs. From v9 the manuscript alone owns placement.
    let text = scene.text;
    if (p.id === 'theLAB' && p.version <= 8 && id === 'Story_0461' && !text.includes('{input:')) {
      text = text.replace(/"그래서 생각해봤는데요\.|「それで考えたんですけど。|“So I’ve been thinking\./u, line => {
        const prompt = line.startsWith('「') ? '{input:name|あの子にどう呼ばれたいですか？|どんぐり}'
          : line.startsWith('“') ? '{input:name|What should the child call you?|Acorn}'
          : '{input:이름|아이가 당신을 뭐라고 부르면 좋을까요?|도토리}';
        return prompt + line;
      });
    }
    book.scenes[id] = { ...scene, text, image: scene.image && key(scene.image),
      bgm: scene.bgm && key(scene.bgm), sfx: scene.sfx && key(scene.sfx) };
  }
  for (const [id, item] of Object.entries(p.book.items)) book.items[id] = {
    ...item, image: item.image && key(item.image),
    details: item.details?.map(block => {
      if (block.type === 'image') return { ...block, image: key(block.image) };
      if (block.type === 'audio') return { ...block, sound: key(block.sound) };
      return block;
    }),
  };
  return { book, title: { ...p.title, cover: key(p.title.cover) }, store: { ...p.store, image: key(p.store.image) },
    sources: Object.entries(p.assets).map(([name, a]) => ({ key: key(name), source: { uri: base + a.file }, asset: a })) };
}

export function matchCard(card: Card, pack: Pack) {
  check(pack.id === card.id && pack.version === card.version && pack.store.sku === card.store.sku
    && pack.store.endingCount === card.store.endingCount && pack.store.previewStart === card.store.previewStart
    && ['free', 'stops'].every(field => {
      const key = field as 'free' | 'stops';
      return pack.store[key].length === card.store[key].length && pack.store[key].every(k => card.store[key].includes(k));
    }), 'purchase mismatch');
  return pack;
}

export function matchPurchase(preview: Card | Pack, response: unknown) {
  const { pack: payload, urls } = response as { pack: unknown; urls: Record<string, string> };
  const pack = validatePack(payload);
  matchCard(preview, pack);
  if ('book' in preview) for (const id of preview.store.free) {
    const scene = pack.book.scenes[id];
    check(scene && scene.text === preview.book.scenes[id].text && pack.store.free.includes(id)
      && pack.store.stops.includes(id) === preview.store.stops.includes(id), 'preview mismatch');
    for (const c of preview.book.scenes[id].choices) check(scene.choices.some(x => x.id === c.id), 'choice mismatch');
  }
  for (const { file } of Object.values(pack.assets)) {
    check(own(urls, file) && text(urls[file]) && new URL(urls[file]).protocol === 'https:', 'media URL');
  }
  return { pack, urls };
}

export function openingMedia(pack: Pack, entry: string, previous?: string) {
  const assets = new Set([pack.title.cover, pack.store.image]);
  const seen = new Set<string>();
  let nodes = [entry];
  if (previous) {
    const track = pack.book.scenes[previous]?.bgm;
    if (track) assets.add(track);
  }
  for (let depth = 0; depth <= 2; depth++) {
    const next = new Set<string>();
    for (const id of nodes) {
      if (seen.has(id)) continue;
      seen.add(id);
      const scene = pack.book.scenes[id];
      for (const key of [scene?.image ?? pack.book.endings[id]?.image, scene?.bgm, scene?.sfx]) {
        if (key) assets.add(key);
      }
      for (const choice of scene?.choices ?? []) {
        for (const outcomes of choice.results) for (const [node] of outcomes) next.add(node);
      }
    }
    nodes = [...next];
  }
  return assets;
}

export async function transferMedia(assets: Asset[], transfer: (asset: Asset) => Promise<void>) {
  const queue = [...assets];
  async function worker() {
    while (queue.length) await transfer(queue.shift()!);
  }
  const results = await Promise.allSettled(Array.from({ length: Math.min(4, queue.length) }, worker));
  for (const result of results) if (result.status === 'rejected') throw result.reason;
}

export function downloadFiles(pack: Pack, urls: Record<string, string>,
  save: (url: string, asset: Asset) => Promise<{ size: number; md5?: string }>) {
  return transferMedia(Object.values(pack.assets), async asset => {
    const result = await save(urls[asset.file], asset);
    check(result.size === asset.size && result.md5 === asset.md5, 'damaged file ' + asset.file);
  });
}
