// A single private directory outside the Expo and Vercel project roots.
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

const directory = fileURLToPath(new URL('../../.local/credentials/', import.meta.url));
export function credentialFile(name) {
  if (!/^[a-z0-9-]+\.(local|token)$/.test(name)) throw new Error('Invalid credential filename');
  mkdirSync(directory, { recursive: true, mode: 0o700 });
  return join(directory, name);
}
