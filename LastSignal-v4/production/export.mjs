import { copyFileSync, readFileSync, existsSync, statSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
process.chdir(fileURLToPath(new URL('..', import.meta.url)));
const sets = JSON.parse(readFileSync('production/frames.json'));
const story = JSON.parse(readFileSync('LastSignal/story.json'));
// The optional scenes ship as individual JPEG files outside the original 2×2 atlases.
const keys = Object.keys(story.assets).filter(k=>{
  const asset=story.assets[k];
  if (/^s1[3-7]\d\d$/.test(k)) {
    if (!existsSync('../artwork/LastSignal/'+asset.file)) throw Error('Missing scene art: '+k);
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
    const filename = story.assets[name].file;
    const target = '../artwork/LastSignal/'+filename;
    const solo = 'production/atlas/'+name+'.png';
    const input = existsSync(solo) ? solo : source;
    const offsetX = index % 2 * half + inset;
    const offsetY = Math.floor(index / 2) * half + inset;
    const crop = input === solo ? '' : `crop=${size}:${size}:${offsetX}:${offsetY},`;
    const side = ['note','disc'].includes(name) ? '384' : '1024';
    if (!existsSync(target) || statSync(target).mtimeMs < statSync(input).mtimeMs) {
      execFileSync('ffmpeg',['-v','error','-y','-i',input,'-vf',`${crop}scale=${side}:${side}`, '-q:v','2','-frames:v','1','-update','1',target]);
    }
    copyFileSync(target, 'LastSignal/'+filename);
  }
  finished.push(i);
}
console.log(finished.length+' / '+sets.length+' atlases, '+finished.length*4+' images exported');
