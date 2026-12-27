import { inputValue } from './variables.ts';
export const readingSpeeds = [
  { id: 'slow', label: '느리게', ms: 1100 },
  { id: 'normal', label: '보통', ms: 650 },
  { id: 'fast', label: '빠르게', ms: 280 },
  { id: 'instant', label: '즉시', ms: 0 },
] as const;

export const papers = [
  { name: '백색', page: '#ffffff', panel: '#f1f3f6', card: '#ffffff', line: '#c8cdd4', muted: '#515f70', inks: ['#21252b', '#5d3727', '#163e74'] },
  { name: '미색', page: '#faf7f1', panel: '#eee8de', card: '#fffdf8', line: '#c7bdaf', muted: '#715b49', inks: ['#302a24', '#693826', '#233f69'] },
  { name: '세피아', page: '#eddec2', panel: '#e1cfae', card: '#f6eacf', line: '#b19a78', muted: '#684c36', inks: ['#30271f', '#643523', '#203859'] },
  { name: '숲', page: '#e1ebe2', panel: '#d2e0d4', card: '#eff5ec', line: '#a3b9a7', muted: '#445e50', inks: ['#20392c', '#603c2d', '#1f3f61'] },
  { name: '밤', page: '#1c1e24', panel: '#272a32', card: '#32353e', line: '#505462', muted: '#c6bebe', inks: ['#efece5', '#f2ca9f', '#b7d8ff'] },
];
export const defaults = {
  legacyReaderName: '',
  language: 'ko' as import('./locale').StoryLanguage,
  paper: 1, ink: 0, size: 18, spacing: 1, bold: false, speed: 'normal',
  illustrations: true, follow: true, motion: true,
  music: true, effects: true, musicLevel: 18, effectsLevel: 40,
};
export type Preferences = typeof defaults;

export function loadPreferences(raw: string | null, oldSpeed: string | null): Preferences {
  let data: Partial<Preferences> = {};
  try { data = JSON.parse(raw ?? '{}') ?? {}; } catch { /* Preserve the old speed on a damaged settings record. */ }
  const number = (value: unknown, low: number, high: number, fallback: number) =>
    typeof value === 'number' && Number.isInteger(value) && value >= low && value <= high ? value : fallback;
  const flag = (key: keyof Preferences) => typeof data[key] === 'boolean' ? Boolean(data[key]) : Boolean(defaults[key]);
  return {
    legacyReaderName: inputValue(data.legacyReaderName ?? (data as { readerName?: string }).readerName),
    language: data.language === 'en' || data.language === 'ja' ? data.language : 'ko',
    paper: number(data.paper, 0, papers.length - 1, defaults.paper), ink: number(data.ink, 0, 2, defaults.ink),
    size: number(data.size, 14, 28, defaults.size), spacing: number(data.spacing, 0, 2, defaults.spacing),
    speed: readingSpeeds.find(s => s.id === (data.speed ?? oldSpeed))?.id ?? defaults.speed,
    bold: flag('bold'), illustrations: flag('illustrations'), follow: flag('follow'), motion: flag('motion'),
    music: flag('music'), effects: flag('effects'),
    musicLevel: number(data.musicLevel, 0, 100, defaults.musicLevel),
    effectsLevel: number(data.effectsLevel, 0, 100, defaults.effectsLevel),
  };
}

const lineSpacing = {
  ko: [1.45, 1.72, 2],
  ja: [1.4, 1.6, 1.85],
  en: [1.35, 1.55, 1.8],
};

export function appearance(p: Preferences) {
  const paper = papers[p.paper];
  const color = paper.inks[p.ink];
  const lineHeight = Math.round(p.size * lineSpacing[p.language][p.spacing]);
  const fontWeight = p.bold ? '700' as const : '400' as const;
  return { ...paper, color, illustrations: p.illustrations, dark: p.paper === 4,
    prose: { color, fontSize: p.size, lineHeight, fontWeight },
    choice: { color, fontSize: Math.max(15, p.size - 2), lineHeight: Math.round(p.size * 1.35), fontWeight },
  };
}
