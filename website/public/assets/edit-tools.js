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

export function showShortcuts(){
  const dialog=document.createElement('dialog');
  dialog.className='editorKeys';
  dialog.setAttribute('aria-labelledby','editorKeysTitle');
  dialog.innerHTML='<h2 id="editorKeysTitle">분기 편집 단축키</h2><p>Mac에서는 Ctrl 대신 ⌘를 사용하세요.<br>지도 맞춤과 확대·축소는 입력 칸 밖에서 동작합니다.</p>';
  for(const [name,keys] of [
    ['현재 장면 수정본 저장','Ctrl + S'],
    ['실행 취소','Ctrl + Z'],['다시 실행','Ctrl + Shift + Z'],
    ['장면 검색','Ctrl + F'],['다음 일치 문구','Ctrl + G'],['이전 일치 문구','Ctrl + Shift + G'],
    ['본문과 선택 블록 오가기','Ctrl + Enter'],
    ['전체 맞춤','Shift + 1'],['선택 블록 보기','Shift + 2'],
    ['지도 확대 · 축소','+ / −'],['연결 취소 · 창 닫기','Esc'],['단축키 안내','Ctrl + /']
  ]){
    const row=document.createElement('div'),kbd=document.createElement('kbd');
    kbd.textContent=keys;row.append(name,kbd);dialog.append(row);
  }
  const close=document.createElement('button');
  close.textContent='닫기';
  close.onclick=()=>dialog.close();
  dialog.append(close);
  dialog.onclose=()=>dialog.remove();
  document.body.append(dialog);
  dialog.showModal();
}

export function commandFor(e,typing){
  const mod=e.ctrlKey||e.metaKey,key=(e.code.startsWith('Key')?e.code.slice(3):e.key).toLowerCase();
  if(mod){
    if(key==='s'&&!e.shiftKey)return 'save';
    if(key==='enter'&&!e.shiftKey)return 'toggle';
    if(e.code==='Slash'&&!e.shiftKey)return 'help';
    if(key==='f'&&!e.shiftKey)return 'find';
    if(key==='g')return 'match';
    if(key==='z'||key==='y')return e.shiftKey||key==='y'?'redo':'undo';
  }else{
    if(key==='f3')return 'match';
    if(typing)return;
    if(key==='escape')return 'cancel';
    if(e.shiftKey&&e.code==='Digit1')return 'fit';
    if(e.shiftKey&&e.code==='Digit2')return 'center';
    if(key==='+'||key==='=')return 'in';
    if(key==='-')return 'out';
    if(key==='?')return 'help';
  }
}

export function shortcuts({active,busy,input,stack,next,save,toggle,board}){
  document.addEventListener('keydown',e=>{
    if(e.defaultPrevented||e.isComposing||e.altKey||!active()||document.querySelector('dialog[open]'))return;
    const searching=e.target===input;
    const typing=e.target.isContentEditable||e.target.matches?.('input,textarea,select');
    const action=commandFor(e,typing)||(searching&&e.key==='Enter'?'match':null);
    if(!action||searching&&['undo','redo'].includes(action)||action==='match'&&!input.value.trim())return;
    e.preventDefault();
    if(busy()||e.repeat&&!['in','out','match','undo','redo'].includes(action))return;
    switch(action){
      case 'save':return save();
      case 'toggle':return toggle();
      case 'help':return showShortcuts();
      case 'find':input.focus();input.select();return;
      case 'match':return next(e.shiftKey?-1:1);
      case 'undo':case 'redo':return stack.step(action==='redo');
      default:board(action);
    }
  });
}
