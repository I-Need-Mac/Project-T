import { withMedia } from "../_shared/story-media.ts";
const allowed = new Set(["RYTA", "theLAB", "LastSignal"]);

async function first(path: string) {
  const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const response = await fetch(
    Deno.env.get("SUPABASE_URL") + "/rest/v1/" + path,
    {
      headers: { apikey: key, Authorization: "Bearer " + key },
    },
  );
  if (!response.ok) throw new Error("Database unavailable");
  return (await response.json())[0];
}

Deno.serve(async (request) => {
  const headers = {
    "Cache-Control": "no-store",
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "apikey, content-type",
  };
  const reply = (status: number, data: unknown = {}) =>
    Response.json(data, { status, headers });
  if (request.method === "OPTIONS") return new Response(null, { headers });
  if (request.method !== "POST") return reply(405);
  const size = Number(request.headers.get("content-length"));
  if (!size || size > 512) return reply(400);
  try {
    const { code, id, version, media } = await request.json();
    if (
      typeof code !== "string" || !/^[a-f0-9]{32}$/.test(code) ||
      !allowed.has(id) ||
      !Number.isSafeInteger(version) || version < 1
    ) return reply(403);
    const bytes = await crypto.subtle.digest(
      "SHA-256",
      new TextEncoder().encode(code),
    );
    const hash = Array.from(
      new Uint8Array(bytes),
      (n) => n.toString(16).padStart(2, "0"),
    ).join("");
    const access = await first(
      "story_test_access?select=expires_at&revoked_at=is.null&expires_at=gt.now&code_hash=eq." +
        hash,
    );
    if (!access) return reply(403);
    const row = await first(
      "story_packs?select=payload,stories!inner(published)&stories.published=is.true&id=eq." +
        id + "&version=eq." + version,
    );
    return row
      ? reply(200, media === true ? await withMedia(row.payload) : row.payload)
      : reply(404);
  } catch {
    return reply(400);
  }
});
