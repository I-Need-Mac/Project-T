import {readFileSync,writeFileSync} from 'node:fs';
import {stripTypeScriptTypes} from 'node:module';
import {fileURLToPath} from 'node:url';
process.chdir(fileURLToPath(new URL('..',import.meta.url)));
const engine=stripTypeScriptTypes(readFileSync('../mobile/src/story/engine.ts','utf8')).replace(/^export /gm,'');
const data=JSON.parse(readFileSync('LastSignal/story.json'));
const media={};
for(const [k,v] of Object.entries(data.assets)){
 const mime={wav:'audio/wav',mp3:'audio/mpeg',webp:'image/webp'}[v.file.split('.').pop()];
 media[k]='data:'+mime+';base64,'+readFileSync('LastSignal/'+v.file).toString('base64');
}
writeFileSync('두번울린종.html',readFileSync('production/reader.html','utf8').replace('/*ENGINE*/',()=>engine).replace('/*DATA*/',()=>JSON.stringify(data)).replace('/*MEDIA*/',()=>JSON.stringify(media)));
