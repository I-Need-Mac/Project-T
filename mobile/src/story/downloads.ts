import AsyncStorage from '@react-native-async-storage/async-storage';
import * as fs from 'expo-file-system/legacy';
import { restore } from './engine';
import { catalog } from './access';
import { books, bookIds, titles } from './books';
import { cues } from './pacing';
import { artwork, artworkRatio, clips, tracks, musicKeys, musicTitles } from './media';
import { downloadFiles, matchCard, matchPurchase, resolvePack, validateCard, validatePack, type Card, type Pack } from './pack';
import * as db from './supabase';
import { media } from '../data/story-media';
const root = process.env.EXPO_PUBLIC_STORY_STORE_URL?.replace(/\/+$/, '') || undefined;
const indexKey = 'project-t.catalog.v1.' + (root ?? db.project);
const cards = new Map<string, Card>();
const previews = new Map<string, Pack>();
const installed = new Map<string, number>();
const bundled = new Set(bookIds);
export const needsPack = (id: string) => cards.has(id) && installed.get(id) !== cards.get(id)?.version;
export const hasInstalledPack = (id: string) => installed.has(id);
export const isRemote = (id: string) => cards.has(id);
const pointer = (id: string, demo = false) => indexKey + (demo ? '.preview.' : '.') + id;
const path = (p: Card) => '/' + p.id + '/' + p.version + '/';
const publicBase = (p: Card) => root + path(p);
const folder = (p: Card, demo = false) => fs.documentDirectory + (demo ? 'story-previews' : 'story-packs') + path(p);

function mount(p: Pack, base: string) {
  const { book, title, store, sources } = resolvePack(p, base);
  for (const { key, asset, source: remote } of sources) {
    const source = root ? remote : media[asset.md5];
    if (asset.ratio) {
      artwork[key] = source;
      artworkRatio[key] = asset.ratio;
    } else if (asset.song) {
      tracks[key] = source;
      if (!musicTitles[key]) musicKeys.push(key);
      musicTitles[key] = title.name + ' · ' + asset.song;
    } else clips[key] = source;
  }
  books[p.id] = book;
  titles[p.id] = { ...title, author: cards.get(p.id)?.title.author };
  catalog[p.id] = store;
  cues[p.id] = p.cues;
  if (!bookIds.includes(p.id)) bookIds.push(p.id);
}

async function request(path: string, body?: object) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), body ? 30000 : 5000);
  try {
    const response = await fetch(root + path, { signal: controller.signal, ...(body && {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
    }) });
    if (!response.ok) throw new Error('Story store HTTP ' + response.status);
    return await response.json();
  } finally { clearTimeout(timer); }
}

async function cached(p: Card, demo = false) {
  if (!fs.documentDirectory) return;
  const v = Number(await AsyncStorage.getItem(pointer(p.id, demo)));
  if (!Number.isSafeInteger(v) || v <= 0 || (demo && v !== p.version)) return;
  const base = folder({ ...p, version: v }, demo);
  const pack = validatePack(JSON.parse(await fs.readAsStringAsync(base + 'pack.json')), demo);
  if (pack.id !== p.id || pack.version !== v || pack.store.sku !== p.store.sku) return;
  if (v === p.version) matchCard(p, pack);
  if (root) {
    const files = new Set(await fs.readDirectoryAsync(base));
    if (Object.values(pack.assets).some(a => !files.has(a.file))) return;
  } else if (!available(pack)) return;
  mount(pack, base);
  if (demo) previews.set(pack.id, pack);
  else installed.set(pack.id, v);
}

function available(card: Card) {
  return Object.values(card.assets).every(a => /^[a-f0-9]{32}$/.test(a.md5) && Object.hasOwn(media, a.md5));
}

function addIndex(entries: unknown) {
  if (!Array.isArray(entries)) return;
  for (const entry of entries) {
    try {
      const p = validateCard(entry);
      if (!root && !available(p)) continue;
      const prior = cards.get(p.id);
      if (bundled.has(p.id) || (prior && (prior.store.sku !== p.store.sku || prior.version >= p.version))
        || bookIds.some(id => id !== p.id && catalog[id].sku === p.store.sku)) continue;
      cards.set(p.id, p);
      const key = (name: string) => p.id + ':' + p.version + ':' + name;
      for (const [name, asset] of Object.entries(p.assets)) artwork[key(name)] = root ? { uri: publicBase(p) + asset.file } : media[asset.md5];
      titles[p.id] = { ...p.title, cover: key(p.title.cover) };
      catalog[p.id] = { ...p.store, image: key(p.store.image) };
      if (!bookIds.includes(p.id)) bookIds.push(p.id);
    } catch (error) { if (__DEV__) console.warn('Invalid story listing', error); }
  }
}

async function bootstrap() {
  if (!root) {
    try {
      addIndex(await db.listings());
      await AsyncStorage.setItem(indexKey, JSON.stringify([...cards.values()]));
    } catch (error) {
      if (__DEV__) console.warn('Using saved catalog', error);
      addIndex(JSON.parse(await AsyncStorage.getItem(indexKey) ?? '[]'));
    }
  } else {
    await loadExternalIndex(root);
  }
  await Promise.allSettled([...cards.values()].map(async p => {
    await cached(p).catch(() => {});
    if (!installed.has(p.id)) await cached(p, true);
  }));
}

async function loadExternalIndex(root: string) {
  if (!root.startsWith('https://') && !(__DEV__ && /^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(root))) {
    throw new Error('Use an HTTPS story store');
  }
  try { addIndex(JSON.parse(await AsyncStorage.getItem(indexKey) ?? '[]')); } catch { /* First launch */ }
  try {
    addIndex(await request('/catalog.json'));
    await AsyncStorage.setItem(indexKey, JSON.stringify([...cards.values()]));
  } catch (error) { if (__DEV__) console.warn('Using saved catalog', error); }
}

// Finish discovery before mounting billing listeners and restoring reader state.
let started: Promise<void> | undefined;
export const prepareStories = () => started ??= bootstrap();

export type Proof = { platform: string; transactionId?: string | null; purchaseToken?: string | null };
async function install(id: string, proof?: Proof) {
  const card = cards.get(id);
  const demo = !proof;
  if (!card || (demo ? !!books[id] : !needsPack(id))) return;
  let pack: Pack, urls: Record<string, string> = {};
  if (!root) {
    const payload = proof ? await db.download({ id, version: card.version, ...proof }) : await db.preview(card);
    pack = matchCard(card, validatePack(payload, demo));
    if (!available(pack)) throw new Error('This edition needs updated media');
    if (!fs.documentDirectory) {
      if (proof) throw new Error('Native file storage required');
      mount(pack, '');
      previews.set(id, pack);
      return;
    }
  } else if (proof) {
    if (!fs.documentDirectory) throw new Error('Native file storage required');
    const response = await request('/download', { id, version: card.version, sku: card.store.sku, ...proof });
    ({ pack, urls } = matchPurchase(previews.get(id) ?? card, response));
  } else {
    pack = matchCard(card, validatePack(await request(path(card) + 'preview.json'), true));
    if (!fs.documentDirectory) {
      mount(pack, publicBase(pack));
      previews.set(id, pack);
      return;
    }
    urls = Object.fromEntries(Object.values(pack.assets).map(a => [a.file, publicBase(pack) + a.file]));
  }
  const base = folder(pack, demo);
  const stage = base.slice(0, -1) + '.partial/';
  await fs.deleteAsync(stage, { idempotent: true });
  await fs.makeDirectoryAsync(stage, { intermediates: true });
  try {
    if (root) await downloadFiles(pack, urls, async (url, asset) => {
      const dest = stage + asset.file;
      const result = await fs.downloadAsync(url, dest, { md5: true });
      if (result.status !== 200) throw new Error('Story media HTTP ' + result.status);
      const info = await fs.getInfoAsync(dest);
      if (!info.exists) throw new Error('Missing media');
      return { size: info.size, md5: result.md5 };
    });
    const saved = await AsyncStorage.getItem('project-t.v1.' + id);
    if (saved && !restore(pack.book, JSON.parse(saved))) throw new Error('Incompatible save');
    await fs.writeAsStringAsync(stage + 'pack.json', JSON.stringify(pack));
    await fs.deleteAsync(base, { idempotent: true });
    await fs.moveAsync({ from: stage, to: base });
    await AsyncStorage.setItem(pointer(id, demo), String(pack.version));
    if (demo && installed.has(id)) return;
    mount(pack, base);
    if (demo) previews.set(id, pack);
    else installed.set(id, pack.version);
  } finally {
    await fs.deleteAsync(stage, { idempotent: true }).catch(() => {});
  }
}
const pending = new Map<string, Promise<void>>();
export function installStory(id: string, proof?: Proof) {
  const key = (proof ? 'full:' : 'demo:') + id;
  const job = pending.get(key) ?? install(id, proof).finally(() => pending.delete(key));
  pending.set(key, job);
  return job;
}
