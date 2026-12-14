import { bundledTracks } from '../data/bundled';
import { localArt as art, artworkRatio, bundledAudio, bundledIcons } from './books';

type Sources = Record<string, number | { uri: string }>;
export const artwork: Sources = { ...art, ...bundledIcons };
export { artworkRatio };
export const tracks: Sources = Object.assign({}, ...bundledAudio.map(a => a.music));
export const clips: Sources = Object.assign({}, ...bundledAudio.map(a => a.effects));
export const musicTitles: Record<string, string> = { ...bundledTracks };
export const musicKeys = Object.keys(musicTitles);
export const musicTitle = (key: string) => musicTitles[key];
