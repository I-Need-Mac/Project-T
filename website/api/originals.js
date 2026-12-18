import {createHash,randomUUID} from 'node:crypto';
import {get,put,BlobPreconditionFailedError} from '@vercel/blob';
import {snapshot,versions,describe,restore} from '../lib/revisions.js';
import {roleFor,editorRequest} from '../lib/admin-auth.js';
import {fields,invalid,isPicture,mediaType,search,validate,routes,targets,inventory,overview,replaceShared} from '../lib/originals.js';
import editorVersions from '../lib/editor-versions.json' with {type:'json'};
import hashes from '../lib/original-hashes.json' with {type:'json'};

const cache=new Map();
const digest=(bytes,algorithm='sha256')=>createHash(algorithm).update(bytes).digest('hex');
const mime={jpg:'image/jpeg',webp:'image/webp',png:'image/png',mp3:'audio/mpeg',wav:'audio/wav',m4a:'audio/mp4'};
const options={access:'private',addRandomSuffix:false};
const read=path=>get(path,{access:'private',useCache:false});
async function original(prefix){
  if(!cache.has(prefix)){
    const file=await read(prefix+'source.json');
    if(!file)throw Object.assign(Error('missing'),{status:503});
    cache.set(prefix,await new Response(file.stream).json());
  }
  return cache.get(prefix);
}
export default async function handler(req,res){
  res.setHeader('Cache-Control','private, no-store');
  res.setHeader('X-Content-Type-Options','nosniff');
  const fail=status=>res.status(status).json({error:status});
  const role=roleFor(req);
  if(!role)return fail(401);
  const params=new URL(req.url,'https://localhost').searchParams;
  if(role==='editor'&&!editorRequest(req,params))return fail(403);
  const id=params.get('id');
  if(!Object.hasOwn(editorVersions,id))return fail(404);
  const prefix='originals/'+id+'/'+editorVersions[id]+'/';
  const post=req.method==='POST';
  if(!post&&req.method!=='GET')return fail(405);
  try{
    const seed=params.get('seed');
    if(post&&seed){
      const bytes=Buffer.from(req.body.bytes,'base64');
      if(seed==='source.json'){
        if(digest(bytes)!==hashes[id])invalid();
      }else{
        const source=await original(prefix);
        const asset=Object.values(source.assets).find(a=>a.file===seed);
        if(!asset||asset.size!==bytes.length||digest(bytes,'md5')!==asset.md5)invalid();
      }
      try{await put(prefix+seed,bytes,{...options,allowOverwrite:false})}
      catch(error){if(!/already exists/i.test(error.message))throw error}
      return res.json({ok:true});
    }
    const source=await original(prefix);
    const media=params.get('media');
    const serve=async file=>{
      const blob=await read(prefix+file);
      if(!blob)return fail(404);
      res.setHeader('Content-Type',mime[file.split('.').pop()]);
      return res.end(Buffer.from(await new Response(blob.stream).arrayBuffer()));
    };

    const path=prefix+'draft.json';
    const file=await read(path);
    const draft=file?await new Response(file.stream).json():{edits:{},uploads:{}};
    const before=post?snapshot(draft):null;
    const assets=inventory(source,draft);
    async function historical(number){
      if(!Number.isSafeInteger(number)||number<0||!draft.history?.[number])invalid();
      const record=await read(prefix+'versions/'+draft.history[number].object+'.json');
      if(!record)throw Object.assign(Error('missing snapshot'),{status:404});
      return new Response(record.stream).json();
    }
    if(params.has('history')){
      if(post)return fail(405);
      if(!params.get('history'))return res.json(versions(draft));
      const number=Number(params.get('history'));
      const saved=await historical(number);
      if(media){
        const old=inventory(source,saved);
        if(!Object.hasOwn(old,media))return fail(404);
        return await serve(old[media].file);
      }
      const scene=params.get('scene');
      if(!Object.hasOwn(source.scenes,scene)&&!Object.hasOwn(source.endings,scene))return fail(404);
      const row=source.scenes[scene]||source.endings[scene];
      const values=saved.edits[scene]||fields(row);
      return res.json({values,edges:routes(row,values)});
    }
    const version=()=>digest(JSON.stringify(draft));
    const commit=()=>put(path,JSON.stringify(draft),{...options,contentType:'application/json',allowOverwrite:!!file,ifMatch:file?.blob.etag});
    const pending=new Map();
    let total=0;
    async function upload(data,label){
      if(typeof data!=='string'||data.length>4194304)invalid();
      const bytes=Buffer.from(data,'base64');
      total+=bytes.length;
      if(total>3145728)invalid();
      const ext=mediaType(bytes),sha=digest(bytes),md5=digest(bytes,'md5');
      // The seed manifest has MD5 only. Confirm candidate matches byte for byte.
      for(const a of Object.values({...source.assets,...draft.uploads,...draft.replacements})){
        if(a.sha===sha)return a;
        if(a.md5===md5&&a.size===bytes.length){
          const existing=await read(prefix+a.file);
          if(existing&&Buffer.from(await new Response(existing.stream).arrayBuffer()).equals(bytes))return a;
        }
      }
      const name='shared-'+sha+'.'+ext;
      pending.set(name,bytes);
      return {file:name,sha,size:bytes.length,name:String(label||name).slice(0,100)};
    }
    async function store(info){
      const after=snapshot(draft);
      if(before===after)return;
      async function archive(bytes,entry){
        const object=randomUUID();
        await put(prefix+'versions/'+object+'.json',bytes,{...options,contentType:'application/json',allowOverwrite:false});
        draft.history.push({...entry,object,at:Date.now()});
      }
      for(const [name,bytes] of pending){
        try{await put(prefix+name,bytes,{...options,allowOverwrite:false});}
        catch(e){if(!/already exists/i.test(e.message))throw e;}
      }
      draft.history??=[];
      if(!draft.history.length)await archive(before,{kind:'base'});
      await archive(after,info);
      await commit();
    }
    if(params.has('overview')){
      if(post){
        if(req.body?.version!==version())return fail(409);
        if(Object.hasOwn(req.body,'restoreVersion')){
          const {restoreVersion:number,scope,change}=req.body;
          const saved=await historical(number);
          if(!Number.isSafeInteger(change)||!draft.history[change]||![change,change-1].includes(number))invalid();
          const entry=draft.history[change];
          restore(draft,saved,entry,scope);
          const info=scope==='book'?{kind:'book'}:describe(source,JSON.parse(before),draft,
            entry.kind==='scene'?entry.key:null,entry.key);
          await store({...info,restored:number});
        }else{
          const target=req.body.target;
          if(typeof target!=='string'||!Object.hasOwn(assets,target))invalid();
          if(req.body.restore===true){
            if(!Object.hasOwn(draft.replacements||{},target))invalid();
            for(const [key,a] of Object.entries(draft.replacements))if(a.file===assets[target].file)delete draft.replacements[key];
          }else{
            const next=await upload(req.body.bytes,req.body.name);
            if(next.file!==assets[target].file)replaceShared(source,draft,target,next);
          }
          await store({...describe(source,JSON.parse(before),draft,null,target),reset:req.body.restore===true});
        }
      }
      const data=overview(source,draft);
      const replacements=JSON.stringify(draft.replacements||{});
      for(const node of data.nodes)node.revision=digest('['+JSON.stringify(node.values)+','+replacements+']');
      return res.json({...data,version:version(),history:versions(draft)});
    }
    if(media){
      if(post||!Object.hasOwn(assets,media))return fail(404);
      return await serve(assets[media].file);
    }
    const key=params.get('scene');
    if(!key){
      if(post)return fail(400);
      const page=Number(params.get('page'));
      if(!Number.isSafeInteger(page)||page<0)return fail(400);
      return res.json(search(source,draft.edits,(params.get('q')||'').trim().slice(0,200),page,params.get('filter')));
    }
    const row=Object.hasOwn(source.scenes,key)?source.scenes[key]:Object.hasOwn(source.endings,key)?source.endings[key]:null;
    if(!row)return fail(404);
    const current=()=>draft.edits[key]||fields(row);
    const revision=()=>digest(JSON.stringify([current(),draft.replacements||{}]));
    const synced=post&&req.body?.version===version();
    if(post){
      if(req.body?.revision!==revision())return fail(409);
      if(req.body.reset===true)delete draft.edits[key];
      else {
        const values=req.body.values;
        if(!values||typeof values!=='object')invalid();
        for(const [slot,data] of Object.entries(req.body.files||{})){
          if(!['image','bgm','sfx'].includes(slot)||!Object.hasOwn(fields(row),slot)||typeof data!=='string')invalid();
          const next=await upload(data,req.body.names?.[slot]);
          let id=Object.keys(assets).find(k=>assets[k].file===next.file);
          if(!id){
            id='edit-'+randomUUID();
            assets[id]=draft.uploads[id]=next;
          }
          values[slot]=id;
        }
        const edit=validate(row,values,assets);
        const links=targets(source,row,req.body.targets??current().targets??{});
        if(Object.keys(links).length)edit.targets=links;
        draft.edits[key]=edit;
      }
      await store({...describe(source,JSON.parse(before),draft,key),reset:req.body.reset===true});
    }
    const counts=new Map();
    const {library}=overview(source,draft);
    for(const item of library)for(const id of item.aliases)counts.set(id,item.uses.length);
    return res.json({key,history:post?versions(draft):undefined,version:synced?version():undefined,library:synced?library:undefined,edges:routes(row,current()),values:current(),revision:revision(),changed:!!draft.edits[key],
      assets:params.has('assets')||post?Object.entries(assets).map(([id,a])=>({id,name:a.name||id,image:isPicture(a.file),uses:counts.get(id)})):undefined});
  }catch(error){
    if(error instanceof BlobPreconditionFailedError||/already exists/i.test(error.message))return fail(409);
    if(!error.status)console.error('Originals',error.name);
    return fail(error.status||500);
  }
}
