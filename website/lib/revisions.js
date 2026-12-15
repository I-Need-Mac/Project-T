import {fields,invalid,inventory,isPicture} from './originals.js';

export function snapshot(draft){
  const {edits,uploads,replacements={}}=draft;
  return JSON.stringify({edits,uploads,replacements});
}
export function versions(draft){
  return (draft.history||[]).map(({object,...info},number)=>({...info,number}));
}
export function describe(source,before,after,scene,target){
  const changes=[];
  if(scene){
    const row=source.scenes[scene]||source.endings[scene];
    const a=before.edits[scene]||fields(row),b=after.edits[scene]||fields(row);
    for(const key of new Set([...Object.keys(a),...Object.keys(b)])){
      if(JSON.stringify(a[key])!==JSON.stringify(b[key]))changes.push(key);
    }
    const images=changes.includes('image')?[...new Set([a.image,b.image].filter(Boolean))]:[];
    return {kind:'scene',key:scene,changes,images};
  }
  const old=inventory(source,before),next=inventory(source,after);
  const aliases=Object.keys(next).filter(k=>old[k]?.file!==next[k].file);
  return {kind:isPicture(next[target].file)?'image':'sound',key:target,aliases,
    from:old[target]?(old[target].name||target):'미등록',to:next[target].name||target};
}
// A historical record is always resolved by the server from this book's
// committed index. Clients cannot supply a blob path or a draft payload.
export function restore(draft,saved,entry,scope){
  if(scope==='book'){
    draft.edits=saved.edits;draft.uploads=saved.uploads;draft.replacements=saved.replacements;
    return;
  }
  if(scope!=='item')invalid();
  if(entry.kind==='scene'){
    const value=saved.edits[entry.key];
    if(!value)delete draft.edits[entry.key];
    else{
      draft.edits[entry.key]=value;
      for(const slot of ['image','bgm','sfx']){
        const key=value[slot];
        if(key&&Object.hasOwn(saved.uploads,key)&&!Object.hasOwn(draft.uploads,key))
          draft.uploads[key]=saved.uploads[key];
      }
    }
  }else if(entry.kind==='image'||entry.kind==='sound'){
    draft.replacements??={};
    for(const key of entry.aliases){
      if(Object.hasOwn(saved.uploads,key)&&!Object.hasOwn(draft.uploads,key))draft.uploads[key]=saved.uploads[key];
      if(Object.hasOwn(saved.replacements,key))draft.replacements[key]=saved.replacements[key];
      else delete draft.replacements[key];
    }
  }else invalid();
}
