import type { Title } from './books';
import type { Listing } from './access';

export function splitShelf(ids: string[], owned: string[]) {
  const purchases = new Set(owned);
  return { mine: ids.filter(id => purchases.has(id)), shop: ids };
}

const normalize = (text: string) => text.normalize('NFKC').toLowerCase().replace(/\s+/g, '');

export function discover(ids: string[], titles: Record<string, Title>, catalog: Record<string, Listing>,
  query: string, genre: string) {
  const genres = [...new Set(ids.map(id => catalog[id].genre))];
  const selected = genres.includes(genre) ? genre : '';
  const terms = normalize(query);
  const ranked = ids.filter(id => titles[id].rank).sort((a, b) => titles[a].rank! - titles[b].rank!);
  const results = ids.filter(id => {
    if (selected && catalog[id].genre !== selected) return false;
    const { name, author } = titles[id];
    return !terms || [name, author?.display_name, catalog[id].genre].some(value => value && normalize(value).includes(terms));
  });
  const filtering = !!(terms || selected);
  const highlights = !filtering && ids.length > 1 ? (ranked.length ? ranked : ids).slice(0, 10) : [];
  return { genres, selected, ranked, results, filtering, highlights };
}
