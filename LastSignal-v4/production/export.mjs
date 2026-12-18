import { readFileSync, existsSync, statSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
process.chdir(fileURLToPath(new URL('..', import.meta.url)));
const sets = JSON.parse(readFileSync('production/frames.json'));
const story = JSON.parse(readFileSync('LastSignal/story.json'));
// The optional scenes ship as individual WebP files outside the original 2×2 atlases.
const keys = Object.keys(story.assets).filter(k=>{
  const asset=story.assets[k];
  if (/^s1[3-7]\d\d$/.test(k)) {
    if (!existsSync('LastSignal/'+asset.file)) throw Error('Missing scene art: '+k);
    return false;
  }
  return asset.ratio;
});
if (sets.flat().length !== keys.length || keys.some(k=>!sets.flat().includes(k))) throw Error('Atlas mapping incomplete');
const finished = [];
for (const [i, names] of sets.entries()) {
  const source = 'production/atlas/'+i+'.png';
  if (!existsSync(source)) continue;
  const header = readFileSync(source);
  const width = header.readUInt32BE(16), height = header.readUInt32BE(20);
  if (width !== height) throw Error('Check aspect ratio: '+source);
  const half = Math.floor(width / 2);
  const inset = i === 1 ? 28 : Math.ceil(half * .018);
  const size = half - 2 * inset;
  for (const [index, name] of names.entries()) {
    const target = 'LastSignal/'+story.assets[name].file;
    const solo = 'production/atlas/'+name+'.png';
    const input = existsSync(solo) ? solo : source;
    if (existsSync(target) && statSync(target).mtimeMs >= Math.max(statSync(input).mtimeMs, statSync("production/export.mjs").mtimeMs)) continue;
    const offsetX = index % 2 * half + inset;
    const offsetY = Math.floor(index / 2) * half + inset;
    const crop = input === solo ? [] : ['-crop', offsetX,offsetY,size,size].map(String);
    const side = ['note','disc'].includes(name) ? '384' : '1024';
    execFileSync('cwebp',['-quiet','-q','91',...crop,'-resize',side,side,input,'-o',target]);
  }
  finished.push(i);
}
console.log(finished.length+' / '+sets.length+' atlases, '+finished.length*4+' images exported');
