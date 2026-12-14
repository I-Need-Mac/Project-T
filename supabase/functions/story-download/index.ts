import {
  AppStoreServerAPIClient,
  Environment,
  SignedDataVerifier,
} from "npm:@apple/app-store-server-library@2.0.0";
import { importPKCS8, SignJWT } from "npm:jose@6.1.3";
import { Buffer } from "node:buffer";

const app = "games.theblack.projectt";
const env = (name: string) => Deno.env.get(name) ?? "";
const ready = {
  ios: [
    "APPLE_ROOT_CA_BASE64",
    "APPLE_APP_ID",
    "APPLE_IAP_KEY",
    "APPLE_KEY_ID",
    "APPLE_ISSUER_ID",
  ].every(env),
  android: !!env("PLAY_SERVICE_ACCOUNT_JSON"),
};

async function apple(sku: string, token: string) {
  const environment = Environment.PRODUCTION;
  const verifier = new SignedDataVerifier(
    [Buffer.from(env("APPLE_ROOT_CA_BASE64"), "base64")],
    true,
    environment,
    app,
    Number(env("APPLE_APP_ID")),
  );
  const proof = await verifier.verifyAndDecodeTransaction(token);
  if (
    !proof.transactionId || proof.productId !== sku ||
    proof.revocationDate != null
  ) return false;
  const api = new AppStoreServerAPIClient(
    env("APPLE_IAP_KEY").replace(/\\n/g, "\n"),
    env("APPLE_KEY_ID"),
    env("APPLE_ISSUER_ID"),
    app,
    environment,
  );
  const { signedTransactionInfo } = await api.getTransactionInfo(
    proof.transactionId,
  );
  if (!signedTransactionInfo) return false;
  const current = await verifier.verifyAndDecodeTransaction(
    signedTransactionInfo,
  );
  return current.transactionId === proof.transactionId &&
    current.bundleId === app &&
    current.productId === sku && current.type === "Non-Consumable" &&
    current.revocationDate == null;
}

async function play(sku: string, token: string) {
  if (!/^[\w.-]{16,4096}$/.test(token) || token.includes("..")) return false;
  const { client_email, private_key } = JSON.parse(
    env("PLAY_SERVICE_ACCOUNT_JSON"),
  );
  const url = "https://oauth2.googleapis.com/token";
  const assertion = await new SignJWT({
    scope: "https://www.googleapis.com/auth/androidpublisher",
  })
    .setProtectedHeader({ alg: "RS256" }).setIssuer(client_email).setAudience(
      url,
    )
    .setIssuedAt().setExpirationTime("5m").sign(
      await importPKCS8(private_key, "RS256"),
    );
  const auth = await fetch(url, {
    method: "POST",
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion,
    }),
  });
  if (!auth.ok) return false;
  const { access_token } = await auth.json();
  const response = await fetch(
    "https://androidpublisher.googleapis.com/androidpublisher/v3/applications/" +
      app + "/purchases/products/" + encodeURIComponent(sku) + "/tokens/" +
      encodeURIComponent(token),
    { headers: { Authorization: "Bearer " + access_token } },
  );
  if (!response.ok) return false;
  const purchase = await response.json();
  return purchase.purchaseState === 0 && purchase.consumptionState === 0 &&
    purchase.purchaseType !== 0 &&
    (!purchase.productId || purchase.productId === sku);
}

async function row(path: string) {
  const key = env("SUPABASE_SERVICE_ROLE_KEY");
  const response = await fetch(env("SUPABASE_URL") + "/rest/v1/" + path, {
    headers: { apikey: key, Authorization: "Bearer " + key },
  });
  if (!response.ok) throw new Error("Unavailable");
  return (await response.json())[0];
}

Deno.serve(async (request) => {
  const reply = (status: number, value: unknown = {}) =>
    Response.json(value, { status, headers: { "Cache-Control": "no-store" } });
  if (request.method === "GET") return reply(200, ready);
  if (request.method !== "POST") return reply(405);
  try {
    const size = Number(request.headers.get("content-length"));
    if (!size || size > 32768) return reply(400);
    const { id, version, platform, purchaseToken } = await request.json();
    if (
      typeof id !== "string" || !/^[a-zA-Z0-9_-]{1,96}$/.test(id) ||
      !Number.isSafeInteger(version) ||
      (platform !== "ios" && platform !== "android") ||
      typeof purchaseToken !== "string" || !purchaseToken
    ) {
      return reply(403);
    }
    if (!(platform === "ios" ? ready.ios : ready.android)) return reply(503);
    const filter = "id=eq." + id + "&version=eq." + version;
    const story = await row(
      "stories?select=listing&published=is.true&" + filter,
    );
    const sku = story?.listing.store.sku;
    if (
      !sku || !await (platform === "ios" ? apple : play)(sku, purchaseToken)
    ) return reply(403);
    const result = await row(
      "story_packs?select=payload,stories!inner(published)&stories.published=is.true&" +
        filter,
    );
    if (result?.payload.store.sku !== sku) return reply(403);
    return reply(200, result.payload);
  } catch {
    return reply(403);
  }
});
