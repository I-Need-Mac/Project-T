import type { Card, Pack } from './pack';
import type { Progress } from './engine';

export const languages = { ko: '한국어', ja: '日本語', en: 'English' } as const;
export type StoryLanguage = keyof typeof languages;
export type Translations = Partial<Record<'ja' | 'en', Record<string, string>>>;

// Enumerate only display strings. Locale data can never replace a rule, ID, SKU, or file path.
export function visitCopy(p: Card | Pack, visit: (key: string, source: string) => string) {
  const field = copyFields(visit);
  field(p.title, 'title', ['name', 'description']);
  field(p.store, 'store', ['genre', 'hook', 'intro', 'question']);
  if (!('book' in p)) return;
  visitBookCopy(p.book, visit);
  for (const [id, cue] of Object.entries(p.cues)) field(cue, 'cues.' + id, ['0', '1', '2']);
  for (const [id, a] of Object.entries(p.assets)) field(a, 'assets.' + id, ['song']);
}

type Visit = (key: string, source: string) => string;
function copyFields(visit: Visit) {
  return <T extends object>(obj: T, prefix: string, keys: (keyof T & string)[]) => {
    for (const key of keys) {
      const value = obj[key];
      if (typeof value === 'string' && value.trim()) {
        const next = visit(prefix + '.' + key, value);
        if (next !== value) obj[key] = next as T[typeof key];
      }
    }
  };
}

export function visitBookCopy(book: Pack['book'], visit: Visit) {
  const field = copyFields(visit);
  for (const [id, scene] of Object.entries(book.scenes)) {
    const prefix = 'book.scenes.' + id;
    if (scene.image) {
      const caption = visit(prefix + '.imageCaption', scene.imageCaption ?? '');
      if (caption) scene.imageCaption = caption;
    }
    field(scene, prefix, ['text', 'imageAfter', 'sfxAt', 'toast']);
    scene.choices.forEach((c, i) => field(c, prefix + '.choices.' + i, ['text']));
  }
  for (const [id, ending] of Object.entries(book.endings)) field(ending, 'book.endings.' + id, ['title', 'text']);
  for (const [id, item] of Object.entries(book.items)) {
    const prefix = 'book.items.' + id;
    field(item, prefix, ['name', 'description']);
    item.details?.forEach((block, i) => {
      const part = prefix + '.details.' + i;
      if (block.type === 'text') field(block, part, ['text']);
      if (block.type === 'image') field(block, part, ['caption']);
      if (block.type === 'audio') field(block, part, ['label']);
    });
  }
}

export function localized<T extends Card | Pack>(source: T, language: StoryLanguage): T {
  if (language === 'ko' || !source.translations?.[language]) return source;
  const copy = source.translations[language]!;
  const body = 'book' in source ? (source as Pack).book.translations?.[language] : undefined;
  if ('book' in source && !body) return source;
  const result = JSON.parse(JSON.stringify(source, (key, value) => key === 'translations' ? undefined : value)) as T;
  visitCopy(result, (key, value) => {
    const translated = body?.[key] ?? copy[key];
    return typeof translated === 'string' && translated.trim() ? translated : value;
  });
  return result;
}

// A saved reaction is the displayed label. Map its ordinal, never replay a random outcome.
export function translateProgress(pack: Pack, language: StoryLanguage, progress: Progress): Progress {
  const reaction = <T extends { node: string; reaction?: string }>(part: T): T => {
    if (!part.reaction) return part;
    const k = part.node.slice(6), cue = pack.cues[k];
    if (!cue) return part;
    const label = (lang: StoryLanguage, i: number) =>
      (lang !== 'ko' && pack.book.translations?.[lang]?.['cues.' + k + '.' + i]) || cue[i];
    const index = [1, 2].find(i => (Object.keys(languages) as StoryLanguage[]).some(l => label(l, i) === part.reaction));
    return index ? { ...part, reaction: label(language, index) } : part;
  };
  const run = reaction(progress.run);
  return { ...progress, cursor: undefined, run: { ...run, history: run.history.map(reaction) } };
}
