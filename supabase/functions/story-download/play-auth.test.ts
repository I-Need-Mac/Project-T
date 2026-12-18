import { strict as assert } from "node:assert";
import { playAuthorization } from "./play-auth.ts";

function mock(
  handler: (url: string | URL | Request, init?: RequestInit) => Response,
): typeof fetch {
  return (url, init) => Promise.resolve(handler(url, init));
}

const config = {
  url: "https://example.invalid",
  admin: "server-only",
  subject: "abc",
};
const identity = {
  id: "abc",
  app_metadata: { workload: "story-download" },
  email: "play-abc@munjangsai.invalid",
};

Deno.test("only the designated workload can request federation", async () => {
  for (
    const user of [{ ...identity, id: "other" }, {
      ...identity,
      app_metadata: {},
      user_metadata: identity.app_metadata,
    }, { ...identity, email: "other@example.org" }]
  ) {
    let calls = 0;
    const get = playAuthorization(
      config,
      mock(() => {
        calls++;
        return Response.json(user);
      }),
    );
    await assert.rejects(get(), /Unexpected identity/);
    assert.equal(calls, 1);
  }
});
Deno.test("single flight, local sign-out, publisher scope, no server credential sent to Google", async () => {
  let calls = 0;
  const get = playAuthorization(
    config,
    mock((url, init) => {
      calls++;
      const u = String(url);
      assert.equal(init?.redirect, "error");
      if (u.includes("googleapis.com")) {
        assert(!JSON.stringify(init).includes(config.admin));
      }
      if (u.includes("/admin/users/")) return Response.json(identity);
      if (u.endsWith("/generate_link")) {
        return Response.json({ ...identity, hashed_token: "otp" });
      }
      if (u.endsWith("/verify")) {
        return Response.json({ user: identity, access_token: "subject-token" });
      }
      if (u.endsWith("/logout?scope=local")) {
        return new Response(null, { status: 204 });
      }
      const body = JSON.parse(String(init?.body));
      if (u.startsWith("https://sts.googleapis.com/")) {
        assert.equal(body.subjectToken, "subject-token");
        return Response.json({ access_token: "sts" });
      }
      assert(u.startsWith("https://iamcredentials.googleapis.com/"));
      assert.deepEqual(body, {
        scope: ["https://www.googleapis.com/auth/androidpublisher"],
        lifetime: "600s",
      });
      return Response.json({
        accessToken: "play",
        expireTime: new Date(Date.now() + 600000).toISOString(),
      });
    }),
  );
  assert.deepEqual(await Promise.all([get(), get()]), ["play", "play"]);
  assert.equal(await get(), "play");
  assert.equal(calls, 6);
});
Deno.test("failed requests do not grant access or poison later retries", async () => {
  let calls = 0;
  const get = playAuthorization(
    config,
    mock(() => {
      calls++;
      return new Response("hidden", { status: 403 });
    }),
  );
  for (let i = 0; i < 2; i++) await assert.rejects(get(), /identity HTTP 403/);
  assert.equal(calls, 2);
});
