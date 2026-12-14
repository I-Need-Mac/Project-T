import type { BookId } from './books';
import type { Progress } from './engine';

import { bundledStore } from '../data/bundled.ts';

export type Listing = {
  sku: string; genre: string; image: string; hook: string; intro: string; question: string;
  previewStart?: string; stops: string[]; free: string[]; endingCount: number;
};
export const catalog: Record<BookId, Listing> = { ...bundledStore };

// Explicit lists keep new branches private until their preview boundary is reviewed.
export function access(id: BookId, p: Progress, owned: boolean) {
  if (owned) return 'full';
  const free = new Set(catalog[id].free);
  if (!free.has(p.run.node) || p.run.history.some(h => !free.has(h.node))) return 'locked';
  return catalog[id].stops.includes(p.run.node) ? 'boundary' : 'preview';
}

export function entitled(p: { purchaseState: string; store: string; revocationDateIOS?: number | null;
  isSuspendedAndroid?: boolean | null; purchaseToken?: string | null; transactionId?: string | null }, platform: string) {
  if (p.purchaseState !== 'purchased') return false;
  if (platform === 'ios') return p.store === 'apple' && !!p.transactionId && p.revocationDateIOS == null;
  return platform === 'android' && p.store === 'google' && !!p.purchaseToken && !p.isSuspendedAndroid;
}

type Transaction = Parameters<typeof entitled>[0] & { productId: string; isAcknowledgedAndroid?: boolean | null };
export function reconcile<T extends Transaction>(purchases: T[], platform: string) {
  const owned = new Set<BookId>(), pending = new Set<BookId>();
  const acknowledge: T[] = [];
  for (const p of purchases) {
    const id = (Object.keys(catalog) as BookId[]).find(key => catalog[key].sku === p.productId);
    if (!id) continue;
    if (p.purchaseState === 'pending') pending.add(id);
    if (!entitled(p, platform)) continue;
    owned.add(id);
    if (platform === 'android' && !p.isAcknowledgedAndroid) acknowledge.push(p);
  }
  for (const id of owned) pending.delete(id);
  return { owned: [...owned], pending: [...pending], acknowledge };
}
