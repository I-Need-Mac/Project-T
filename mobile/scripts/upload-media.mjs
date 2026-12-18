import { credentialFile } from './local-credentials.mjs';
// Run from mobile after npm run release:stories. Never put a server key in Expo.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { createHash, randomBytes } from 'node:crypto';
import { project } from '../src/story/supabase.ts';
import { releaseMedia } from './release-media.mjs';
const work = process.env.STORY_RELEASE === 'multilingual' ? 'dist/multilingual-upload/' : 'dist/story-upload/';
const release = process.env.STORY_RELEASE === 'multilingual' ? 'dist/multilingual/' : 'dist/db-release/';
const requested = process.env.STORY_IDS?.split(',');
const importer = process.env.STORY_UPLOAD_FUNCTION ?? 'story-media-import';
if (!/^story-(?:media-import|artwork-[0-9]+)$/.test(importer)) throw Error('Invalid media importer');
const entries = releaseMedia(release, requested);
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const credential = credentialFile(process.env.STORY_RELEASE === 'multilingual'
  ? 'multilingual-upload.token' : 'story-upload.token');
if (process.argv.includes('--prepare')) {
  mkdirSync(work, {recursive:true, mode:0o700});
  writeFileSync(credential,randomBytes(32).toString('hex'), { mode:0o600 });
  const manifest = Object.fromEntries([...entries].map(([path, file]) => [path,hash(readFileSync(file))]));
  const config = {token:hash(readFileSync(credential)), manifest, deadline:Date.now()+30*60*1000};
  const template = readFileSync('../supabase/functions/story-media-import/index.ts','utf8');
  const start = template.indexOf('/* RELEASE */');
  const end = template.indexOf(';',start);
  if (start < 0 || end < 0) throw new Error('Missing release marker');
  writeFileSync(work+'index.ts',template.slice(0,start)+JSON.stringify(config)+template.slice(end));
  console.log(entries.size, 'objects prepared');
  process.exit(0);
}
const token = readFileSync(credential,'utf8');
const queue = [...entries];
let done = 0;
async function send(path,body) {
  const res = await fetch(project+'/functions/v1/'+importer, {
    method:'POST',headers:{'x-import-token':token,'x-object':path},body,signal:AbortSignal.timeout(60000),
  });
  if(!res.ok) throw new Error(path+' '+res.status+' '+(await res.text()).slice(0,180));
}
await send('init','init');
async function worker() {
  while(queue.length) {
    const [path,file] = queue.shift();
    for (let n=0;;n++) {
      try { await send(path,readFileSync(file)); break; }
      catch(error) { if(n>=3) throw error; await new Promise(r=>setTimeout(r,1000*(n+1))); }
    }
    if (++done % 40 === 0) console.log(done, '/', entries.size);
  }
}
await Promise.all(Array.from({length:8},worker));
console.log(done,'objects uploaded');
