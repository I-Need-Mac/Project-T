import { localAccount } from './installation';
import type { Card } from './pack';

const api = 'https://munjangsai-reader.vercel.app/api/store';
export async function shopListings(): Promise<{stories: Card[]; testOnly: string[]}> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 6000);
  try {
    const account = await localAccount().catch(() => null);
    const response = await fetch(api, { signal: controller.signal, ...(account ? {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ key: account.key }),
    } : {}) });
    if (!response.ok) throw new Error('Shop unavailable');
    const { stories, testOnly = [] } = await response.json();
    if (!Array.isArray(stories) || !Array.isArray(testOnly)) throw new Error('Empty catalog');
    return { testOnly, stories: stories.map(({ title, rank, ...story }) => ({
      ...story, title: { ...title, rank: Number.isSafeInteger(rank) && rank > 0 ? rank : undefined },
    })) };
  } finally { clearTimeout(timer); }
}
