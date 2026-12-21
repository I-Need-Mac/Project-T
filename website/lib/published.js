const project = 'https://wjuchinjswbgafmnsraz.supabase.co';
const apikey = 'sb_publishable_h5bTQ583nKSPvysi6c5RuQ_oI5WDXBA';

// The web artwork catalog can be ahead of the packs served to installed apps.
// Return the whole published listing, including matching asset paths and SKU.
export async function publishedStories(stories, request = fetch) {
  const response = await request(project + '/rest/v1/stories?select=listing', {
    headers: { apikey }, signal: AbortSignal.timeout(3500), redirect: 'error',
  });
  if (!response.ok) throw new Error('Published catalog unavailable');
  const rows = await response.json();
  const published = new Map(rows.map(({ listing }) => [listing.id, listing]));
  return stories.flatMap(({ id, title, rank, reads, store }) => {
    const card = published.get(id);
    if (!card) return [];
    if (!Number.isSafeInteger(card.version) || card.store.sku !== store.sku)
      throw new Error('Invalid published story');
    return [{ ...card, title: { ...card.title, author: title.author }, rank, reads }];
  });
}
