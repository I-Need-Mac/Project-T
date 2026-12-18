// Routing only. Neither unverified JWS claims nor client flags grant access.
// The Apple library must validate both JWS signatures in the chosen environment.
export function appleRoute(token: string, allowSandbox: boolean) {
  const parts = token.split(".");
  if (parts.length !== 3 || parts.some((p) => !/^[\w-]+$/.test(p))) return null;
  try {
    const data = JSON.parse(
      atob(parts[1].replaceAll("-", "+").replaceAll("_", "/")),
    );
    if (data.environment === "Production") return "Production";
    if (allowSandbox && data.environment === "Sandbox") return "Sandbox";
  } catch {
    return null;
  }
  return null;
}

// Only called with a response from Google's authenticated purchases.products.get.
export function activePlayPurchase(
  purchase: Record<string, unknown>,
  sku: string,
  allowLicensedTests: boolean,
) {
  return purchase.purchaseState === 0 && purchase.consumptionState === 0 &&
    (purchase.purchaseType !== 0 || allowLicensedTests) &&
    (purchase.productId == null || purchase.productId === sku);
}
