import { strict as assert } from "node:assert";
import { activePlayPurchase, appleRoute } from "./purchase-policy.ts";

Deno.test("Apple routes are isolated, local and malformed data rejected", () => {
  const sample = (environment: string) =>
    "header." + btoa(JSON.stringify({ environment })).replaceAll("=", "") +
    ".sig";
  assert.equal(appleRoute(sample("Production"), false), "Production");
  assert.equal(appleRoute(sample("Production"), true), "Production");
  assert.equal(appleRoute(sample("Sandbox"), false), null);
  assert.equal(appleRoute(sample("Sandbox"), true), "Sandbox");
  for (
    const token of [
      "",
      "broken.token.data",
      sample("Xcode"),
      sample("LocalTesting"),
    ]
  ) {
    assert.equal(appleRoute(token, true), null);
  }
});

Deno.test("Play rejects pending, refunded, consumed, wrong title and disabled license tests", () => {
  const ok = { purchaseState: 0, consumptionState: 0, productId: "a" };
  assert(activePlayPurchase(ok, "a", false));
  assert(!activePlayPurchase({ ...ok, purchaseType: 0 }, "a", false));
  assert(activePlayPurchase({ ...ok, purchaseType: 0 }, "a", true));
  for (
    const change of [{ purchaseState: 1 }, { purchaseState: 2 }, {
      consumptionState: 1,
    }, { productId: "b" }]
  ) {
    assert(!activePlayPurchase({ ...ok, ...change }, "a", true));
  }
});
