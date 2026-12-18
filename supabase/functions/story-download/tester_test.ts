import assert from "node:assert/strict";
import { testerKey, testerStatus } from "./tester.ts";

const bundleId = "games.theblack.projectt";
const proof = {
  bundleId,
  appTransactionId: "123456789",
  receiptType: "Production",
};
const token = (receiptType: string) =>
  "header." + btoa(JSON.stringify({ receiptType })).replaceAll("=", "") +
  ".sig";
const production = token("Production");
const sandbox = token("Sandbox");

Deno.test("test ID follows verified app acquisition and separates sandbox", async () => {
  const key = await testerKey(
    production,
    bundleId,
    false,
    () => Promise.resolve(proof),
  );
  assert.match(key!, /^P[a-f0-9]{64}$/);
  assert.equal(
    key,
    await testerKey(production, bundleId, true, () => Promise.resolve(proof)),
  );
  assert.notEqual(
    key,
    await testerKey(
      production,
      bundleId,
      true,
      () => Promise.resolve({ ...proof, appTransactionId: "987" }),
    ),
  );
  assert.equal(
    await testerKey(sandbox, bundleId, false, () => assert.fail()),
    null,
  );
  assert.match(
    (await testerKey(
      sandbox,
      bundleId,
      true,
      () => Promise.resolve({ ...proof, receiptType: "Sandbox" }),
    ))!,
    /^S[a-f0-9]{64}$/,
  );
});

Deno.test("never accepts an ID, a bad signature or inconsistent Apple evidence", async () => {
  for (
    const input of ["P-0000-1111-2222-3333-4444", undefined, token("Xcode")]
  ) {
    assert.equal(
      await testerKey(input, bundleId, true, () => assert.fail()),
      null,
    );
  }
  await assert.rejects(
    testerKey(
      production,
      bundleId,
      true,
      () => Promise.reject(new Error("bad signature")),
    ),
  );
  for (
    const patch of [
      { bundleId: "other" },
      { appTransactionId: undefined },
      { appTransactionId: "0" },
      { receiptType: "Sandbox" },
      { revocationDate: 12 },
    ]
  ) {
    assert.equal(
      await testerKey(
        production,
        bundleId,
        true,
        () => Promise.resolve({ ...proof, ...patch }),
      ),
      null,
    );
  }
});

Deno.test("registry is consulted again after revocation and errors fail closed", async () => {
  const original = globalThis.fetch;
  const key = "P" + "a".repeat(64);
  const id = "P-0000-1111-2222-3333-4444";
  try {
    for (const allowed of [true, false, "true"]) {
      globalThis.fetch = (_, init) => {
        assert.equal(init?.body, JSON.stringify({ key }));
        return Promise.resolve(Response.json({ id, allowed }));
      };
      if (typeof allowed === "boolean") {
        assert.deepEqual(await testerStatus(key), { id, allowed });
      } else await assert.rejects(testerStatus(key));
    }
    globalThis.fetch = () =>
      Promise.resolve(new Response(null, { status: 503 }));
    await assert.rejects(testerStatus(key));
  } finally {
    globalThis.fetch = original;
  }
});
