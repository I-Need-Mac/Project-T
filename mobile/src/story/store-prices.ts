type Product = { id: string; displayPrice?: string | null };
type Query = (skus: string[]) => Promise<Product[] | null>;

export function storeErrorCode(error: unknown) {
  const code = (error as { code?: unknown } | null)?.code;
  return typeof code === 'string' && /^[\w.-]{1,60}$/.test(code) ? code : 'unknown';
}

// A partial response must not hide valid offers or reuse a price from a previous storefront.
export async function loadPrices(skus: string[], query: Query, pause = () => new Promise<void>(
  resolve => setTimeout(resolve, 900),
)) {
  const prices = new Map<string, string>();
  let missing = [...new Set(skus)];
  let failure: string | undefined;
  for (let attempt = 0; attempt < 2 && missing.length; attempt++) {
    if (attempt) await pause();
    try {
      const products = await query(missing);
      failure = undefined;
      for (const p of products ?? []) {
        if (missing.includes(p.id) && p.displayPrice?.trim()) prices.set(p.id, p.displayPrice);
      }
      missing = missing.filter(sku => !prices.has(sku));
    } catch (error) {
      failure = storeErrorCode(error);
    }
  }
  return { prices, missing, failure };
}
