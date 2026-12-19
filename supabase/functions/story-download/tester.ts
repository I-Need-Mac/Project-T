import { createHash } from "node:crypto";
import { Buffer } from "node:buffer";

type Evidence = {
  appTransactionId?: string;
  receiptType?: string;
  bundleId?: string;
  revocationDate?: unknown;
};

export async function testerKey(
  token: unknown,
  bundle: string,
  sandbox: boolean,
  verify: (
    token: string,
    environment: "Production" | "Sandbox",
  ) => Promise<Evidence>,
) {
  if (typeof token !== "string" || !/^[\w-]+\.[\w-]+\.[\w-]+$/.test(token)) {
    return null;
  }
  // Only use the unsigned receipt type to select the Apple verifier.
  const { receiptType } = JSON.parse(
    Buffer.from(token.split(".")[1], "base64url").toString(),
  );
  if (receiptType !== "Production" && !(sandbox && receiptType === "Sandbox")) {
    return null;
  }
  const proof = await verify(token, receiptType);
  const id = proof.appTransactionId;
  if (
    proof.bundleId !== bundle || proof.receiptType !== receiptType ||
    proof.revocationDate != null || typeof id !== "string" || !id.trim() ||
    id === "0"
  ) return null;
  return receiptType[0] +
    createHash("sha256").update(JSON.stringify([bundle, receiptType, id]))
      .digest("hex");
}

export function installationKey(secret: unknown) {
  if (typeof secret !== "string" || !/^[a-f0-9]{64}$/.test(secret)) return null;
  return "D" + createHash("sha256").update(secret).digest("hex");
}

export function accountNumber(key: string) {
  const digest = createHash("sha256").update(key).digest("hex");
  return Array.from(
    { length: 5 },
    (_, i) =>
      String(parseInt(digest.slice(i * 8, i * 8 + 8), 16) % 10000).padStart(
        4,
        "0",
      ),
  ).join("-");
}

export async function testerStatus(key: string) {
  const response = await fetch(
    "https://munjangsai-reader.vercel.app/api/store?action=tester",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ key }),
      redirect: "error",
      signal: AbortSignal.timeout(6000),
    },
  );
  if (!response.ok) throw new Error("Tester registry unavailable");
  const { id, allowed } = await response.json();
  if (
    typeof id !== "string" || typeof allowed !== "boolean" ||
    (key[0] === "D"
      ? id !== accountNumber(key)
      : !/^[PS](-[A-F0-9]{4}){5}$/.test(id) || id[0] !== key[0])
  ) throw new Error("Invalid tester response");
  return { id, allowed };
}
