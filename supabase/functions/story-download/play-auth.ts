// Only this service account has Play Console read access to games.theblack.projectt.
const account =
  "munjangsai-verifier@munjangsai-play-billing.iam.gserviceaccount.com";
const audience =
  "//iam.googleapis.com/projects/838678372901/locations/global/workloadIdentityPools/munjangsai-play/providers/story-download";
const oauth = "urn:ietf:params:oauth:";
type Config = { url: string; admin: string; subject: string };

export function playAuthorization(config: Config, send: typeof fetch = fetch) {
  let cached: { bearer: string; until: number } | undefined;
  let pending: Promise<string> | undefined;

  async function issue() {
    const deadline = AbortSignal.timeout(14000);
    async function json(
      stage: string,
      url: string,
      headers: Record<string, string>,
      body?: unknown,
    ) {
      const res = await send(url, {
        method: body ? "POST" : "GET",
        redirect: "error",
        signal: deadline,
        headers: { "Content-Type": "application/json", ...headers },
        body: JSON.stringify(body),
      });
      if (!res.ok) throw new Error(stage + " HTTP " + res.status);
      return await res.json();
    }
    const auth = config.url + "/auth/v1";
    const headers = {
      apikey: config.admin,
      Authorization: "Bearer " + config.admin,
    };
    const user = await json(
      "identity",
      auth + "/admin/users/" + config.subject,
      headers,
    );
    if (
      user.id !== config.subject ||
      user.app_metadata?.workload !== "story-download" ||
      !/^play-[a-f0-9-]+@munjangsai\.invalid$/.test(user.email)
    ) throw new Error("Unexpected identity");
    // Admin generate_link sends no email. Never use client-provided identities or tokens.
    const link = await json("link", auth + "/admin/generate_link", headers, {
      type: "magiclink",
      email: user.email,
    });
    if (!link.hashed_token || link.id !== config.subject) {
      throw new Error("Invalid link");
    }
    const session = await json("verify", auth + "/verify", {
      apikey: config.admin,
    }, { type: "magiclink", token_hash: link.hashed_token });
    if (
      !session.access_token || session.user?.id !== config.subject ||
      session.user.app_metadata?.workload !== "story-download"
    ) throw new Error("Invalid subject");
    // Invalidate this refresh token. The signed JWT remains valid until expiration.
    const logout = await send(auth + "/logout?scope=local", {
      method: "POST",
      redirect: "error",
      signal: deadline,
      headers: {
        apikey: config.admin,
        Authorization: "Bearer " + session.access_token,
      },
    });
    if (!logout.ok) throw new Error("Session cleanup failed");
    const sts = await json(
      "federation",
      "https://sts.googleapis.com/v1/token",
      {},
      {
        audience,
        grantType: oauth + "grant-type:token-exchange",
        requestedTokenType: oauth + "token-type:access_token",
        subjectTokenType: oauth + "token-type:jwt",
        subjectToken: session.access_token,
        scope: "https://www.googleapis.com/auth/cloud-platform",
      },
    );
    if (!sts.access_token) throw new Error("Invalid exchange");
    const token = await json(
      "impersonation",
      "https://iamcredentials.googleapis.com/v1/projects/-/serviceAccounts/" +
        account + ":generateAccessToken",
      { Authorization: "Bearer " + sts.access_token },
      {
        scope: ["https://www.googleapis.com/auth/androidpublisher"],
        lifetime: "600s",
      },
    );
    const until = Date.parse(token.expireTime) - 60000;
    if (!token.accessToken || !(until > Date.now())) {
      throw new Error("Invalid Google token");
    }
    cached = { bearer: token.accessToken, until };
    return cached.bearer;
  }
  return () => {
    if (cached && cached.until > Date.now()) {
      return Promise.resolve(cached.bearer);
    }
    return pending ??= issue().finally(() => {
      pending = undefined;
    });
  };
}
