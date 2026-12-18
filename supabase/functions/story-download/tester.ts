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
    typeof id !== "string" || !/^[PS](-[A-F0-9]{4}){5}$/.test(id) ||
    id[0] !== key[0] || typeof allowed !== "boolean"
  ) throw new Error("Invalid tester response");
  return { id, allowed };
}
