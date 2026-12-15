// Store commands, never project media or server credentials.
export function undoStack(){
  const past=[],future=[];
  let replay=false;
  function record(apply,before,after,group){
    if(replay)return;
    const last=past.at(-1),time=Date.now();
    if(group&&last?.group===group&&!future.length&&time-last.time<650){
      Object.assign(last,{after,time,apply});
    }else past.push({apply,before,after,group,time});
    if(past.length>100)past.shift();
    future.length=0;
  }
  function step(redo=false){
    const from=redo?future:past,to=redo?past:future;
    const entry=from.at(-1);
    if(!entry||replay)return;
    replay=true;
    try{
      entry.apply(redo?entry.after:entry.before);
      entry.group=null;
      to.push(from.pop());
    }finally{replay=false;}
  }
  return {record,step,clear(){past.length=future.length=0;}};
}

export function occurrences(nodes,query){
  const hits=[];
  if(!query)return hits;
  const pattern=new RegExp(query.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'),'gi');
  for(const node of nodes){
    const {key,values:v}=node;
    const fields=[['id',key],['title',v.title],['text',v.text],
      ...(v.choices||[]).map((c,i)=>['choices.'+i+'.text',c])];
    for(const [field,value] of fields){
      if(!value)continue;
      const text=value.replace(/\r\n?/g,'\n');
      for(const m of text.matchAll(pattern))hits.push({key,changed:node.changed,field,text,start:m.index,length:m[0].length});
    }
  }
  return hits;
}

export function snippet(hit){
  const {text,start,length,field}=hit;
  const line=document.createElement('span'),mark=document.createElement('mark');
  mark.textContent=text.slice(start,start+length);
  const label=({id:'ID',title:'제목',text:'본문'})[field]||'선택 '+(+field.split('.')[1]+1);
  line.append(label+' · '+(start>6?'…':'')+text.slice(Math.max(0,start-6),start),mark,text.slice(start+length,start+32+length));
  return line;
}

export function reveal(control,hit){
  control.focus({preventScroll:true});
  control.setSelectionRange(hit.start,hit.start+hit.length);
  // Measure wrapped lines, including matches far below the card preview.
  if(control.tagName==='TEXTAREA'){
    const style=getComputedStyle(control),mirror=document.createElement('div');
    for(const k of ['font','lineHeight','letterSpacing','whiteSpace','wordBreak','overflowWrap','padding','tabSize','textIndent'])mirror.style[k]=style[k];
    Object.assign(mirror.style,{position:'fixed',visibility:'hidden',top:'0',boxSizing:'border-box',width:control.clientWidth+'px'});
    const marker=document.createElement('span');
    marker.textContent=control.value.slice(hit.start,hit.start+hit.length);
    mirror.append(control.value.slice(0,hit.start),marker,control.value.slice(hit.start+hit.length));
    document.body.append(mirror);
    control.scrollTop=marker.offsetTop-control.clientHeight/2+marker.offsetHeight/2;
    mirror.remove();
  }
  control.scrollIntoView({block:'center',behavior:'instant'});
}

export function shortcuts(active,search,stack,next){
  document.addEventListener('keydown',e=>{
    if(e.defaultPrevented||e.isComposing||e.altKey||!active()||document.querySelector('dialog[open]'))return;
    const mod=e.ctrlKey||e.metaKey,key=(e.code.startsWith('Key')?e.code.slice(3):e.key).toLowerCase(),input=search();
    if(mod&&key==='f'){
      e.preventDefault();input.focus();input.select();
    }else if((key==='f3'||mod&&key==='g'||e.target===input&&key==='enter')&&input.value.trim()){
      e.preventDefault();next(e.shiftKey?-1:1);
    }else if(mod&&(key==='z'||key==='y')&&e.target!==input){
      e.preventDefault();stack.step(e.shiftKey||key==='y');
    }
  });
}
