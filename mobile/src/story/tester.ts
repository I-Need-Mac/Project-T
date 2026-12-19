type Storage = {
  readMarker: () => Promise<string | null>;
  writeMarker: (marker: string) => Promise<void>;
  readSecret: () => Promise<string | null>;
  writeSecret: (secret: string) => Promise<void>;
  random: () => string;
  hash: (input: string) => Promise<string>;
};

// A Keychain item can outlive an iOS uninstall. Require a matching local
// marker too, so a fresh installation never inherits the previous grant.
export async function installation(storage: Storage) {
  const [marker, saved] = await Promise.all([storage.readMarker(), storage.readSecret()]);
  let secret = saved;
  if (!secret || !/^[a-f0-9]{64}$/.test(secret) || marker !== await storage.hash(secret)) {
    secret = storage.random();
    await storage.writeSecret(secret);
    await storage.writeMarker(await storage.hash(secret));
  }
  const key = 'D' + await storage.hash(secret);
  const digest = await storage.hash(key);
  const id = Array.from({ length: 5 }, (_, i) =>
    String(parseInt(digest.slice(i * 8, i * 8 + 8), 16) % 10000).padStart(4, '0')).join('-');
  return { id, secret, key };
}

export async function resolveTester(account: { id: string; key: string }, lookup: (key: string) => Promise<unknown>) {
  const result = await lookup(account.key);
  if (!result || typeof result !== 'object' || !('id' in result) || result.id !== account.id ||
      !('allowed' in result) || typeof result.allowed !== 'boolean') throw new Error('Invalid access response');
  return result.allowed;
}
