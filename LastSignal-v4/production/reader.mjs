import {readFileSync,writeFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {browserModule,storyModules} from '../../mobile/scripts/story-browser.mjs';
process.chdir(fileURLToPath(new URL('..',import.meta.url)));
const engine=storyModules.map(name=>browserModule(name).replace(/^import .*\n/gm,'').replace(/^export /gm,'')).join('\n');
const data=JSON.parse(readFileSync('LastSignal/story.json'));
const media={};
for(const [k,v] of Object.entries(data.assets)){
 const mime={wav:'audio/wav',mp3:'audio/mpeg',jpg:'image/jpeg'}[v.file.split('.').pop()];
 media[k]='data:'+mime+';base64,'+readFileSync('LastSignal/'+v.file).toString('base64');
}
writeFileSync('두번울린종.html',readFileSync('production/reader.html','utf8').replace('/*ENGINE*/',()=>engine).replace('/*DATA*/',()=>JSON.stringify(data)).replace('/*MEDIA*/',()=>JSON.stringify(media)));
