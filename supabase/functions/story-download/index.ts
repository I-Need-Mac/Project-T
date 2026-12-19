import { installationKey, testerKey, testerStatus } from "./tester.ts";
import { activePlayPurchase, appleRoute } from "./purchase-policy.ts";
import { withMedia } from "../_shared/story-media.ts";
import {
  AppStoreServerAPIClient,
  Environment,
  SignedDataVerifier,
} from "npm:@apple/app-store-server-library@2.0.0";
import { playAuthorization } from "./play-auth.ts";
import { Buffer } from "node:buffer";

const app = "games.theblack.projectt";
const env = (name: string) => Deno.env.get(name) ?? "";
const subject = env("PLAY_WIF_SUBJECT");
const playToken = playAuthorization({
  url: env("SUPABASE_URL"),
  admin: env("SUPABASE_SERVICE_ROLE_KEY"),
  subject,
});
const ready = {
  ios: [
    "APPLE_ROOT_CA_BASE64",
    "APPLE_APP_ID",
    "APPLE_IAP_KEY",
    "APPLE_KEY_ID",
    "APPLE_ISSUER_ID",
  ].every(env),
  android: /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/.test(subject) &&
    env("PLAY_WIF_ENABLED") === "true",
};

async function apple(sku: string, token: string) {
  const route = appleRoute(token, env("ALLOW_APPLE_SANDBOX") === "true");
  if (!route) return false;
  const environment = route === "Sandbox"
    ? Environment.SANDBOX
    : Environment.PRODUCTION;
  const verifier = new SignedDataVerifier(
    [Buffer.from(env("APPLE_ROOT_CA_BASE64"), "base64")],
    true,
    environment,
    app,
    Number(env("APPLE_APP_ID")),
  );
  const proof = await verifier.verifyAndDecodeTransaction(token);
  if (
    !proof.transactionId || proof.productId !== sku || proof.bundleId !== app ||
    proof.environment !== environment || proof.type !== "Non-Consumable" ||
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
    current.bundleId === app && current.environment === environment &&
    current.productId === sku && current.type === "Non-Consumable" &&
    current.revocationDate == null;
}

class PlayUnavailable extends Error {}

async function play(sku: string, token: string) {
  if (!/^[\w.-]{16,4096}$/.test(token) || token.includes("..")) return false;
  const accessToken = await playToken().catch(() => {
    throw new PlayUnavailable();
  });
  const response = await fetch(
    "https://androidpublisher.googleapis.com/androidpublisher/v3/applications/" +
      app + "/purchases/products/" + encodeURIComponent(sku) + "/tokens/" +
      encodeURIComponent(token),
    {
      redirect: "error",
      signal: AbortSignal.timeout(6500),
      headers: { Authorization: "Bearer " + accessToken },
    },
  );
  if ([401, 403, 429].includes(response.status) || response.status >= 500) {
    throw new PlayUnavailable();
  }
  if (!response.ok) return false;
  const purchase = await response.json();
  return activePlayPurchase(
    purchase,
    sku,
    env("ALLOW_PLAY_LICENSE_TESTS") === "true",
  );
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
    const {
      id,
      version,
      platform,
      purchaseToken,
      media,
      appTransaction,
      installationSecret,
      installationKey: lookupKey,
      action,
    } = await request
      .json();
    // A status request can never return story data. Downloads require the
    // original installation secret and a fresh allowlist check.
    if (action === "installation") {
      if (typeof lookupKey !== "string" || !/^D[a-f0-9]{64}$/.test(lookupKey)) {
        return reply(403);
      }
      return reply(200, await testerStatus(lookupKey));
    }
    const tester = installationSecret !== undefined ||
      appTransaction !== undefined;
    if (installationSecret !== undefined) {
      const key = installationKey(installationSecret);
      if (
        !key || appTransaction !== undefined ||
        !(await testerStatus(key)).allowed
      ) return reply(403);
    } else if (appTransaction !== undefined) {
      if (
        platform !== "ios" || !env("APPLE_ROOT_CA_BASE64") ||
        !env("APPLE_APP_ID")
      ) return reply(403);
      const key = await testerKey(
        appTransaction,
        app,
        env("ALLOW_APPLE_SANDBOX") === "true",
        (token, environment) =>
          new SignedDataVerifier(
            [Buffer.from(env("APPLE_ROOT_CA_BASE64"), "base64")],
            true,
            environment === "Sandbox"
              ? Environment.SANDBOX
              : Environment.PRODUCTION,
            app,
            Number(env("APPLE_APP_ID")),
          ).verifyAndDecodeAppTransaction(token),
      );
      if (!key) return reply(403);
      const status = await testerStatus(key);
      if (action === "tester") return reply(200, status);
      if (!status.allowed) return reply(403);
    }
    if (
      typeof id !== "string" || !/^[a-zA-Z0-9_-]{1,96}$/.test(id) ||
      !Number.isSafeInteger(version) ||
      (platform !== "ios" && platform !== "android") ||
      (!tester && (typeof purchaseToken !== "string" || !purchaseToken))
    ) {
      return reply(403);
    }
    if (!tester && !(platform === "ios" ? ready.ios : ready.android)) {
      return reply(503);
    }
    const filter = "id=eq." + id + "&version=eq." + version;
    const story = await row(
      "stories?select=listing&published=is.true&" + filter,
    );
    const sku = story?.listing.store.sku;
    if (
      !sku ||
      (!tester &&
        !await (platform === "ios" ? apple : play)(sku, purchaseToken))
    ) return reply(403);
    const result = await row(
      "story_packs?select=payload,stories!inner(published)&stories.published=is.true&" +
        filter,
    );
    if (result?.payload.store.sku !== sku) return reply(403);
    return reply(
      200,
      media === true ? await withMedia(result.payload) : result.payload,
    );
  } catch (error) {
    if (error instanceof PlayUnavailable) return reply(503);
    return reply(403);
  }
});
