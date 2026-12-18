export const isPicture=file=>/\.(jpg|png|webp)$/.test(file);
export const invalid=()=>{throw Object.assign(Error('invalid'),{status:400})};
export function mediaType(bytes){
  const header=bytes.toString('ascii',0,4);
  if(bytes.subarray(0,3).equals(Buffer.from([255,216,255])))return 'jpg';
  if(bytes.subarray(0,8).toString('hex')==='89504e470d0a1a0a')return 'png';
  if(header==='RIFF' && bytes.toString('ascii',8,12)==='WEBP')return 'webp';
  if(header==='RIFF' && bytes.toString('ascii',8,12)==='WAVE')return 'wav';
  if(header.startsWith('ID3')||(bytes[0]===255&&(bytes[1]&224)===224))return 'mp3';
  if(bytes.toString('ascii',4,8)==='ftyp' && /^(M4A |isom|mp42)/.test(bytes.toString('ascii',8,12)))return 'm4a';
  invalid();
}
export function fields(row){
  const {text,image='',title,choices,bgm='',sfx='',sfxAt='',imageOrder='image-text',imageAfter=''}=row;
  return choices ? {text,image:image??"",bgm:bgm??"",sfx:sfx??"",sfxAt,imageOrder,imageAfter,choices:choices.map(c=>c.text)} : {text,image:image??"",title};
}
export function validate(row,input,assets){
  const shape=fields(row), result={};
  for(const key of Object.keys(shape)){
    const value=input?.[key];
    if(key==='choices'){
      if(!Array.isArray(value)||value.length!==shape.choices.length||
        value.some(t=>typeof t!=='string'||!t.trim()||t.length>2000))invalid();
    }else if(typeof value!=='string'||value.length>(key==='text'?30000:500))invalid();
    if(['title','text'].includes(key)&&!value.trim())invalid();
    if(['image','bgm','sfx'].includes(key)&&value&&
      (!Object.hasOwn(assets,value)||isPicture(assets[value].file)!==(key==='image')))invalid();
    result[key]=value;
  }
  if(row.choices){
    if(!['image-text','text-image','text-image-text'].includes(result.imageOrder))invalid();
    if(!result.image||result.imageOrder!=='text-image-text')result.imageAfter='';
    else if(!result.imageAfter.trim()||!result.text.includes(result.imageAfter))invalid();
    if(!result.sfx)result.sfxAt='';
    if(!result.text.includes(result.sfxAt))invalid();
  }
  return result;
}
export function search(source,edits,q,page,filter){
  const matches=[];
  for(const group of ['scenes','endings']){
    if(['scenes','endings'].includes(filter)&&filter!==group)continue;
    for(const [key,row] of Object.entries(source[group])){
      const changed=Object.hasOwn(edits,key);
      if(filter==='changed'&&!changed)continue;
      const item=changed?edits[key]:fields(row);
      if(q&&![key,item.title,item.text,...(item.choices||[])].some(v=>v?.toLowerCase().includes(q.toLowerCase())))continue;
      matches.push({key,changed,label:item.title||item.text.trim().slice(0,45)});
    }
  }
  return {total:matches.length,rows:matches.slice(page*20,page*20+20)};
}

// Route indexes belong to the original condition groups. Only destinations
// change, so the existing gates, rolls and percentages stay intact.
export function routes(row,edit){
  return (row.choices||[]).flatMap((c,i)=>c.results.flatMap((group,j)=>group.map(([to,weight],k)=>{
    const slot=i+'-'+j+'-'+k;
    const rules=[c.first,c.second].flatMap((rule,bit)=>rule?[rule.join(' ')+(j&(1<<bit)?' 충족':' 미충족')]:[]);
    return {slot,i,to:edit?.targets?.[slot]??to,weight,condition:[c.gate?.join(' '),...rules].filter(Boolean).join(' · ')};
  })));
}
export function targets(source,row,input){
  const valid=new Set(routes(row).map(r=>r.slot));
  if(!input||typeof input!=='object'||Array.isArray(input))invalid();
  for(const [slot,to] of Object.entries(input)){
    if(!valid.has(slot)||typeof to!=='string'||!(Object.hasOwn(source.scenes,to)||Object.hasOwn(source.endings,to)))invalid();
  }
  return input;
}
export function inventory(source,draft){
  return {...source.assets,...draft.uploads,...draft.replacements};
}
export function overview(source,draft){
  const assets=inventory(source,draft), byFile=new Map(), references=new Map();
  for(const [id,a] of Object.entries(assets)){
    if(!byFile.has(a.file))byFile.set(a.file,{id,name:a.name||id,image:isPicture(a.file),uses:[],aliases:[],modified:false});
    const group=byFile.get(a.file);
    group.aliases.push(id);
    if(draft.replacements?.[id])group.modified=true;
    references.set(id,group);
  }
  const nodes=Object.entries({...source.scenes,...source.endings}).map(([key,row])=>{
    const edit=draft.edits[key],v=edit||fields(row);
    for(const slot of ['image','bgm','sfx'])if(v[slot])references.get(v[slot])?.uses.push({key,slot});
    return {key,values:v,label:v.title||v.text.trim().slice(0,85),ending:!row.choices,changed:!!edit,
      edges:routes(row,edit).map(r=>({...r,text:v.choices[r.i].slice(0,100)}))};
  });
  return {nodes,library:[...byFile.values()]};
}
export function replaceShared(source,draft,id,next){
  const all=inventory(source,draft);
  if(!Object.hasOwn(all,id)||isPicture(all[id].file)!==isPicture(next.file))invalid();
  draft.replacements??={};
  for(const [key,a] of Object.entries(all))if(a.file===all[id].file)draft.replacements[key]=next;
}
