import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync,readdirSync} from 'node:fs';
import {join} from 'node:path';
import {interfaceAudio} from '../src/story/interface-audio.ts';

const forbidden = new Set(Object.values(interfaceAudio).map(a=>a.md5));
for(const {id,version} of JSON.parse(readFileSync('dist/db-release/public/catalog.json'))) {
  const {assets} = JSON.parse(readFileSync('dist/db-release/private/'+id+'/'+version+'/pack.json'));
  for (const a of Object.values(assets)) forbidden.add(a.md5);
}
assert.ok(process.argv.length > 2, 'Specify Expo export folders');
for(const folder of process.argv.slice(2)) {
  const root = join(folder,'assets');
  const files = readdirSync(root,{recursive:true,withFileTypes:true}).filter(entry=>entry.isFile());
  assert.ok(files.length);
  for(const entry of files) {
    const file = join(entry.parentPath,entry.name);
    const hash = createHash('md5').update(readFileSync(file)).digest('hex');
    assert.ok(!forbidden.has(hash),'Bundled story media: '+file);
    assert.doesNotMatch(file,/\.(wav|mp3|m4a)$/i);
  }
  console.log(folder,files.length,'assets checked, no story media');
}
