// Run locally before deploying a new catalog, then again with the production URL.
import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import catalog from './lib/catalog.json' with {type:'json'};
const url=process.argv[2], pending=[], hashes={};
if(url && url!=='https://munjangsai-reader.vercel.app') throw Error('Check production origin');
for(const {id,version} of catalog){
  const dir='../mobile/dist/multilingual/private/'+id+'/'+version+'/';
  const pack=JSON.parse(readFileSync(dir+'pack.json'));
  if(pack.id!==id||pack.version!==version) throw Error(id);
  const {scenes,endings}=pack.book;
  const source=Buffer.from(JSON.stringify({scenes,endings,assets:pack.assets}));
  hashes[id]=createHash('sha256').update(source).digest('hex');
  pending.push([id,'source.json',source]);
  for(const {file,md5,size} of Object.values(pack.assets)){
    const bytes=readFileSync(dir+file);
    if(bytes.length!==size||createHash('md5').update(bytes).digest('hex')!==md5)throw Error(file);
    pending.push([id,file,bytes]);
  }
}
if(!url){
  writeFileSync('lib/original-hashes.json',JSON.stringify(hashes,null,2)+'\n');
  writeFileSync('lib/editor-versions.json',JSON.stringify(Object.fromEntries(catalog.map(({id,version})=>[id,version])),null,2)+'\n');
}
else {
  const key=readFileSync('../.local/credentials/admin-key.txt','utf8').trim();
  async function upload([id,file,bytes]){
    const r=await fetch(url+'/api/originals?id='+id+'&seed='+file,{method:'POST',redirect:'error',
      headers:{Authorization:'Bearer '+key,'Content-Type':'application/json'},body:JSON.stringify({bytes:bytes.toString('base64')})});
    if(!r.ok)throw Error(file+' '+r.status);
  }
  for(const item of pending.filter(a=>a[1]==='source.json'))await upload(item);
  const files=pending.filter(a=>a[1]!=='source.json');
  await Promise.all(Array.from({length:6},async()=>{
    while(files.length){
      await upload(files.shift());
      if(files.length%50===0)console.log('Remaining',files.length);
    }
  }));
}
