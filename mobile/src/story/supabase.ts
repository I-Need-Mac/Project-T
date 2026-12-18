import type { Card } from './pack';

export const project = 'https://wjuchinjswbgafmnsraz.supabase.co';
const apikey = 'sb_publishable_h5bTQ583nKSPvysi6c5RuQ_oI5WDXBA';

async function request(path: string, body?: object, timeout = body ? 30000 : 8000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeout);
  try {
    const response = await fetch(project + path, {
      signal: controller.signal, headers: { apikey, 'Content-Type': 'application/json' },
      ...(body && { method: 'POST', body: JSON.stringify(body) }),
    });
    if (!response.ok) throw new Error('Story API HTTP ' + response.status);
    return await response.json();
  } finally { clearTimeout(timer); }
}

export async function listings() {
  const rows = await request('/rest/v1/stories?select=listing,authors(slug,display_name)&order=id.asc');
  return rows.map(({ listing, authors }: { listing: Card; authors: Card['title']['author'] }) =>
    ({ ...listing, title: { ...listing.title, author: authors ?? undefined } }));
}

export async function preview(card: Card) {
  const rows = await request('/rest/v1/stories?select=preview&id=eq.' + encodeURIComponent(card.id)
    + '&version=eq.' + card.version);
  return rows[0]?.preview;
}

export const download = (body: object) => request('/functions/v1/story-download', { ...body, media: true });

export async function billingReady(platform: string) {
  if (process.env.EXPO_PUBLIC_STORY_STORE_URL) return true;
  try {
    const status = await request('/functions/v1/story-download');
    return status[platform] === true;
  } catch { return false; }
}

export const testDownload = (id: string, version: number, code: string) =>
  request('/functions/v1/story-test-download', { id, version, code, media: true });

export const publicMedia = project + '/storage/v1/object/public/story-preview';

export const checkTester = (appTransaction: string) =>
  request('/functions/v1/story-download', { platform: 'ios', action: 'tester', appTransaction }, 10000);
