import { credentialFile } from './local-credentials.mjs';
// Keep the bearer code outside the app and the tracked files.
import { randomBytes, createHash } from 'node:crypto';
import { writeFileSync } from 'node:fs';
const code = randomBytes(16).toString('hex');
const hash = createHash('sha256').update(code).digest('hex');
writeFileSync(credentialFile('story-test-code.local'), code + '\n', { flag: 'wx', mode: 0o600 });
console.log("insert into public.story_test_access(code_hash,expires_at) values ('" + hash + "',now()+interval '30 days') returning expires_at;");
