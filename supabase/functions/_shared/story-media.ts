// Only sign paths from the authorized DB pack. No client-supplied paths.
type Payload = {
  id: string;
  version: number;
  assets: Record<string, { file: string }>;
};
export async function withMedia(pack: Payload) {
  const base = Deno.env.get("SUPABASE_URL") + "/storage/v1";
  const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const prefix = pack.id + "/" + pack.version + "/";
  const paths = Object.values(pack.assets).map(({ file }) => {
    if (!/^[\w-]+\.(jpg|png|webp|mp3|m4a|wav)$/.test(file)) {
      throw new Error("Invalid asset");
    }
    return prefix + file;
  });
  const result = await fetch(base + "/object/sign/story-media", {
    method: "POST",
    headers: {
      apikey: key,
      Authorization: "Bearer " + key,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ paths, expiresIn: 3600 }),
  });
  if (!result.ok) throw new Error("Signing unavailable");
  const urls: Record<string, string> = {};
  const expected = new Set(paths);
  for (const { path, signedURL } of await result.json()) {
    if (
      !expected.delete(path) ||
      !signedURL?.startsWith("/object/sign/story-media/" + path + "?")
    ) {
      throw new Error("Missing media");
    }
    urls[path.slice(prefix.length)] = base + signedURL;
  }
  if (expected.size) throw new Error("Incomplete media");
  return { pack, urls };
}
