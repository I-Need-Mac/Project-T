import { metric } from './metrics';
import { shopListings } from './shop-api';
import { localized, translateProgress, type StoryLanguage } from './locale';
import type { Progress } from './engine';
import { progressKey, testReader, testIds } from './test-reader';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import { useSyncExternalStore } from 'react';
import * as fs from 'expo-file-system/legacy';
import { openFull, restore, start } from './engine';
import { catalog } from './access';
import { books, bookIds, titles } from './books';
import { cues } from './pacing';
import { artwork, artworkRatio, clips, tracks, musicKeys, musicTitles } from './media';
import { matchCard, matchPurchase, openingMedia, resolvePack, transferMedia, validateCard, validatePack, type Asset, type Card, type Pack } from './pack';
import * as db from './supabase';
import { interfaceAudio, mountAudio } from './interface-audio';
const uiBase = db.publicMedia + '/ui/1/';
const root = process.env.EXPO_PUBLIC_STORY_STORE_URL?.replace(/\/+$/, '') || undefined;
const storageKey = (testReader ? 'project-t.test.catalog.v1.' : 'project-t.catalog.v1.') + (root ?? db.project);
// Keep installed purchase pointers across upgrades, but never trust the old unfiltered list.
const indexKey = root || testReader ? storageKey : storageKey + '.public';
const cards = new Map<string, Card>();
const previews = new Map<string, Pack>();
const installed = new Map<string, number>();
const mountedFull = new Set<string>();
const bundled = new Set(bookIds);
export const needsPack = (id: string) => cards.has(id) && installed.get(id) !== cards.get(id)?.version;
export const hasInstalledPack = (id: string) => installed.has(id);
export const isRemote = (id: string) => cards.has(id);
const pointer = (id: string, demo = false) => storageKey + (demo ? '.preview.' : '.') + id;
const path = (p: Card) => '/' + p.id + '/' + p.version + '/';
const publicBase = (p: Card) => (root ?? db.publicMedia) + path(p);
const folder = (p: Card, demo = false) => fs.documentDirectory + (testReader ? 'test-' : '') + (demo ? 'story-previews' : 'story-packs') + path(p);

let language: StoryLanguage = 'ko';
const mounted = new Map<string, { pack: Pack; base: string; urls?: Record<string, string> }>();

export function switchLanguage(next: StoryLanguage) {
  language = next;
  for (const card of cards.values()) {
    const source = mounted.get(card.id);
    if (source) mount(source.pack, source.base, source.urls);
    else showListing(card);
  }
}

export function adaptProgress(id: string, progress: Progress) {
  const pack = mounted.get(id)?.pack;
  return pack ? translateProgress(pack, language, progress) : progress;
}

function showListing(card: Card) {
  const p = localized(card, language);
  const key = (name: string) => p.id + ':' + p.version + ':' + name;
  titles[p.id] = { ...p.title, cover: key(p.title.cover) };
  catalog[p.id] = { ...p.store, image: key(p.store.image) };
}

function mount(pack: Pack, base: string, urls?: Record<string, string>) {
  mounted.set(pack.id, { pack, base, urls });
  const p = localized(pack, language);
  mountAudio(!base || root ? uiBase : base);
  const { book, title, store, sources } = resolvePack(p, base);
  for (const { key, asset, source: remote } of sources) {
    const source = urls ? { uri: urls[asset.file] } : remote;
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
  titles[p.id] = { ...title, author: cards.get(p.id)?.title.author, rank: cards.get(p.id)?.title.rank };
  catalog[p.id] = store;
  cues[p.id] = p.cues;
  // Only the catalog can add a title. Downloads may finish after it was hidden.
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
  const files = new Set(await fs.readDirectoryAsync(base));
  if (Object.values(pack.assets).some(a => !files.has(a.file))) return;
  if (!root && Object.values(interfaceAudio).some(a => !files.has(a.file))) return;
  mount(pack, base);
  if (demo) previews.set(pack.id, pack);
  else {
    mountedFull.add(pack.id);
    installed.set(pack.id, v);
  }
}

function addIndex(entries: unknown) {
  if (!Array.isArray(entries)) return;
  for (const entry of entries) {
    try {
      const p = validateCard(entry);
      const prior = cards.get(p.id);
      if (bundled.has(p.id) || (prior && (prior.store.sku !== p.store.sku || prior.version > p.version))
        || bookIds.some(id => id !== p.id && catalog[id].sku === p.store.sku)) continue;
      // Weekly ranks can change without a new pack. Keep the mounted, localized artwork.
      if (prior?.version === p.version) {
        prior.title.rank = p.title.rank;
        titles[p.id].rank = p.title.rank;
        continue;
      }
      cards.set(p.id, p);
      const key = (name: string) => p.id + ':' + p.version + ':' + name;
      for (const [name, asset] of Object.entries(p.assets)) artwork[key(name)] = { uri: publicBase(p) + asset.file };
      showListing(p);
      if (!bookIds.includes(p.id)) bookIds.push(p.id);
    } catch (error) { if (__DEV__) console.warn('Invalid story listing', error); }
  }
}

async function fetchCatalog() {
  const { stories, testOnly } = await shopListings();
  const visible = new Set(stories.map(s => s.id));
  addIndex(stories);
  bookIds.splice(0, bookIds.length, ...bookIds.filter(id => visible.has(id)));
  for (const id of cards.keys()) if (visible.has(id) && !bookIds.includes(id)) bookIds.push(id);
  await AsyncStorage.setItem(indexKey, JSON.stringify(stories.filter(s => !testOnly.includes(s.id)))).catch(() => {});
}

export async function refreshCatalog() {
  if (root || testReader) return false;
  const before = new Map(bookIds.map(id => [id, titles[id].rank]));
  await fetchCatalog();
  const added = bookIds.filter(id => !before.has(id));
  await Promise.allSettled(added.map(async id => {
    const p = cards.get(id)!;
    await cached(p).catch(() => {});
    if (!installed.has(id)) await cached(p, true);
  }));
  if (added.length || before.size !== bookIds.length) return true;
  if (bookIds.some(id => before.get(id) !== titles[id].rank)) {
    // Notify the shelf without restarting billing or resetting the open reader.
    snapshot = { ...snapshot };
    listeners.forEach(listener => listener());
  }
  return false;
}

async function bootstrap() {
  if (!root) {
    try {
      if (testReader) addIndex(await db.listings());
      else await fetchCatalog();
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

type DownloadState = { status: 'loading' | 'error' | 'ready'; percent?: number; playable: boolean };
type DownloadSnapshot = Readonly<Record<string, DownloadState | undefined>>;
const downloadKey = (id: string, full: boolean) => (full ? 'full:' : 'demo:') + id;
const listeners = new Set<() => void>();
let snapshot: DownloadSnapshot = {};
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
};
export const useDownloads = () => useSyncExternalStore(subscribe, () => snapshot);
export const downloadState = (downloads: DownloadSnapshot, id: string, full: boolean) => downloads[downloadKey(id, full)];
export const useStoryDownload = (id: string, full: boolean) => useSyncExternalStore(subscribe, () => downloadState(snapshot, id, full));

function report(key: string, state: DownloadState) {
  const prior = snapshot[key];
  if (prior?.status === state.status && prior.percent === state.percent && prior.playable === state.playable) return;
  snapshot = { ...snapshot, [key]: state };
  listeners.forEach(listener => listener());
}

async function saveNative(url: string, asset: Asset, base: string, stage: string, progress: (bytes: number) => void) {
  const dest = base + asset.file;
  const existing = await fs.getInfoAsync(dest, { md5: true });
  if (existing.exists && existing.size === asset.size && existing.md5 === asset.md5) return dest;
  const partial = stage + asset.file;
  const download = (sessionType: fs.FileSystemSessionType) => fs.createDownloadResumable(url, partial,
    { md5: true, sessionType }, ({ totalBytesWritten }) => progress(totalBytesWritten)).downloadAsync();
  const result = await download(fs.FileSystemSessionType.BACKGROUND).catch(async error => {
    if (Platform.OS !== 'ios') throw error;
    await fs.deleteAsync(partial, { idempotent: true });
    return download(fs.FileSystemSessionType.FOREGROUND);
  });
  if (result?.status !== 200) throw new Error('Story media HTTP ' + result?.status);
  const info = await fs.getInfoAsync(partial);
  if (!info.exists || info.size !== asset.size || result.md5 !== asset.md5) {
    throw new Error('Damaged media ' + asset.file);
  }
  if (existing.exists) await fs.deleteAsync(dest);
  await fs.moveAsync({ from: partial, to: dest });
  return dest;
}

// Keep verified web downloads for this session so they can outlive signed links.
const browserFiles = new Map<string, string>();
async function saveBrowser(url: string, asset: Asset, key: string, progress: (bytes: number) => void) {
  const existing = browserFiles.get(key);
  if (existing) return existing;
  const response = await fetch(url);
  if (!response.ok) throw new Error('Media unavailable');
  let bytes = 0;
  const body = response.body?.pipeThrough(new TransformStream<Uint8Array, Uint8Array>({
    transform(chunk, controller) {
      bytes += chunk.byteLength;
      progress(bytes);
      controller.enqueue(chunk);
    },
  }));
  const data = await (body ? new Response(body, { headers: response.headers }) : response).blob();
  if (data.size !== asset.size) throw new Error('Incomplete media');
  const uri = URL.createObjectURL(data);
  browserFiles.set(key, uri);
  return uri;
}

export type Proof = { platform: string; transactionId?: string | null; purchaseToken?: string | null };
type DownloadProof = Proof | { platform: string; installationSecret: string } | { testCode: string };
async function install(id: string, proof: DownloadProof | undefined, update: (state: Partial<DownloadState>) => void) {
  const card = cards.get(id);
  const demo = !proof;
  if (!card || (demo ? !!books[id] && snapshot[downloadKey(id, false)]?.status !== 'error' : !needsPack(id))) return;
  if (proof) metric('start', id);
  let pack: Pack, urls: Record<string, string>;
  const test = proof && 'testCode' in proof;
  if (test && (!testReader || root || !testIds.includes(id))) throw new Error('Test download unavailable');
  if (proof) {
    const response = test ? await db.testDownload(id, card.version, proof.testCode)
      : root ? await request('/download', { id, version: card.version, sku: card.store.sku, ...proof })
      : await db.download({ id, version: card.version, ...proof });
    ({ pack, urls } = matchPurchase(previews.get(id) ?? card, response));
  } else {
    const payload = root ? await request(path(card) + 'preview.json') : await db.preview(card);
    pack = matchCard(card, validatePack(payload, true));
    urls = Object.fromEntries(Object.values(pack.assets).map(a => [a.file, publicBase(pack) + a.file]));
  }
  const base = fs.documentDirectory ? folder(pack, demo) : '';
  if (!base && proof && !test) throw new Error('Native file storage required');
  const stage = base ? base + '.partial/' : '';
  const assets = { ...pack.assets };
  const sources = { ...urls };
  if (base && !root) for (const asset of Object.values(interfaceAudio)) {
    if (Object.hasOwn(urls, asset.file)) throw new Error('Reserved audio filename');
    assets['ui:' + asset.file] = asset;
    urls[asset.file] = uiBase + asset.file;
  }

  const saved = await AsyncStorage.getItem(progressKey(id));
  const previous = saved ? restore(pack.book, JSON.parse(saved)) : undefined;
  if (saved && !previous) throw new Error('Incompatible save');
  const initial = demo ? previous ?? start(pack.book, [], pack.store.previewStart) : openFull(pack.book, previous ?? undefined);
  const first = openingMedia(pack, initial.run.node, initial.run.history.at(-1)?.node);
  const opening: Asset[] = [], remaining: Asset[] = [];
  for (const [key, asset] of Object.entries(assets)) {
    (first.has(key) || key.startsWith('ui:') ? opening : remaining).push(asset);
  }

  let downloaded = 0;
  const total = Object.values(assets).reduce((sum, asset) => sum + asset.size, 0);
  const mediaKeys = new Map(Object.entries(pack.assets).map(([name, asset]) => [asset.file, pack.id + ':' + pack.version + ':' + name]));
  async function transfer(asset: Asset) {
    let received = 0;
    const progress = (bytes: number) => {
      const next = Math.max(received, Math.min(asset.size, bytes));
      downloaded += next - received;
      received = next;
      update({ percent: Math.min(99, Math.floor(100 * downloaded / total)) });
    };
    const uri = base ? await saveNative(urls[asset.file], asset, base, stage, progress)
      : await saveBrowser(urls[asset.file], asset, (demo ? 'demo' : 'full') + path(pack) + asset.file, progress);
    sources[asset.file] = uri;
    const key = mediaKeys.get(asset.file);
    if (key && mounted.get(id)?.urls === sources) {
      const target = asset.ratio ? artwork : asset.song ? tracks : clips;
      target[key] = { uri };
    }
    progress(asset.size);
  }
  function expose() {
    if (demo && mountedFull.has(id)) return;
    mount(pack, base, sources);
    if (demo) previews.set(id, pack);
    else mountedFull.add(id);
  }

  if (base) {
    await fs.deleteAsync(stage, { idempotent: true });
    await fs.makeDirectoryAsync(stage, { intermediates: true });
  }
  try {
    update({ percent: 0 });
    await transferMedia(opening, transfer);
    if (!test) {
      expose();
      update({ playable: true });
    }
    await transferMedia(remaining, transfer);
    if (base) {
      await fs.writeAsStringAsync(base + 'pack.json', JSON.stringify(pack));
      await AsyncStorage.setItem(pointer(id, demo), String(pack.version));
    }
    if (test) expose();
    if (!demo) installed.set(id, pack.version);
    metric(demo ? 'sampleDownload' : 'complete', id);
  } finally {
    if (base) await fs.deleteAsync(stage, { idempotent: true }).catch(() => {});
  }
}

const pending = new Map<string, Promise<void>>();
export function installStory(id: string, proof?: DownloadProof) {
  const key = downloadKey(id, !!proof);
  const ongoing = pending.get(key);
  if (ongoing) return ongoing;
  let state: DownloadState = { status: 'loading', playable: snapshot[key]?.playable ?? false };
  function update(patch: Partial<DownloadState>) {
    state = { ...state, ...patch };
    report(key, state);
  }
  const job = install(id, proof, update).then(() => update({ status: 'ready', percent: 100, playable: true }),
    error => {
      metric(proof ? 'error' : 'sampleError', id);
      update({ status: 'error' });
      throw error;
    }).finally(() => pending.delete(key));
  pending.set(key, job);
  report(key, state);
  return job;
}
