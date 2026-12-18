import type { Card } from './pack';

const api = 'https://munjangsai-reader.vercel.app/api/store';
export async function shopListings(): Promise<Card[]> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 6000);
  try {
    const response = await fetch(api, { signal: controller.signal });
    if (!response.ok) throw new Error('Shop unavailable');
    const { stories } = await response.json();
    if (!Array.isArray(stories) || !stories.length) throw new Error('Empty catalog');
    return stories.map(({ title, rank, ...story }) => ({
      ...story, title: { ...title, rank: Number.isSafeInteger(rank) && rank > 0 ? rank : undefined },
    }));
  } finally { clearTimeout(timer); }
}
