import {attachImage} from './image-detail.js';
import {renderHistory} from './revisions.js';
import {occurrences,snippet,reveal,shortcuts,showShortcuts,undoStack} from './edit-tools.js';
import {branchMap,focusBlock,boardCommand} from './branch.js';
const $=id=>document.getElementById(id);
function make(tag,text){
  const n=document.createElement(tag);
  if(text!=null)n.textContent=text;
  return n;
}
const guidePages=[
  ['장면 찾기','수정할 장면 열기',[
    '상단에서 작품을 고르고 ‘분기 편집’을 여세요. 블록 본문을 누르면 그 장면이 선택됩니다.',
    '‘검색’을 눌러 장면 번호나 본문, 선택지의 일부를 입력하세요. 결과를 누르면 해당 문구가 편집 칸에서 선택됩니다.',
    '같은 문구가 여러 번 나오면 ‘이전’과 ‘다음’으로 이동하세요. 검색어를 지우면 전체 목록이 다시 보입니다.'
  ],'지도에서 길을 잃었다면 ‘선택 위치’를 누르세요. ‘전체 맞춤’에서는 원하는 블록을 눌러 확대할 수 있습니다.'],
  ['본문과 저장','본문과 선택지 수정하기',[
    '선택한 블록의 본문을 한 번 더 누르면 아래 편집 칸으로 이동합니다. 본문이나 선택지 문구를 고치세요.',
    '잘못 입력했다면 저장하기 전에 ‘실행 취소’를 누르세요. ‘다시 실행’으로 취소한 작업을 되살릴 수 있습니다.',
    '다른 장면을 열기 전에 ‘수정본 저장’을 누르고 저장 완료 문구를 확인하세요. Ctrl + S 또는 ⌘ + S로도 저장할 수 있습니다.'
  ],'저장은 현재 장면에만 적용됩니다. 독자용 앱과 미리보기에는 별도 발행 후 반영됩니다.'],
  ['분기 연결','선택지의 도착 장면 바꾸기',[
    '출발할 블록의 본문을 눌러 선택하세요. 선택지 문구를 누르면 현재 연결된 장면으로 이동하므로 먼저 연결을 확인할 수 있습니다.',
    '출발 블록 아래에서 선택지와 같은 번호의 붉은 버튼을 도착 블록으로 끌어 놓으세요. 버튼을 누른 뒤 도착 블록 본문을 눌러도 됩니다.',
    '편집 칸에서 ‘이동 대상’ 번호를 확인하고 ‘수정본 저장’을 누르세요. 도착 장면을 고르는 중에는 Esc로 취소할 수 있습니다.'
  ],'블록 제목을 끌면 위치만 바뀝니다. 빈 배경을 끌면 지도 전체가 움직입니다.'],
  ['이미지·사운드','한 장면 또는 여러 장면의 파일 바꾸기',[
    '한 장면만 바꾸려면 ‘분기 편집’의 ‘삽화와 사운드’에서 파일을 선택하고 ‘수정본 저장’을 누르세요.',
    '여러 장면을 함께 바꾸려면 ‘이미지’나 ‘사운드’에서 파일을 찾고 파일의 사용 위치 목록을 펼쳐 적용 범위를 확인하세요.',
    '‘공유 파일 교체’를 누른 뒤 파일을 선택하고 적용할 장면 수를 확인하세요. 이미지는 상세창에 새 파일을 끌어 놓아도 됩니다.'
  ],'공유 파일 교체를 확인하면 연결된 모든 장면이 즉시 바뀝니다. 먼저 편집 중인 장면을 저장하세요.'],
  ['변경 내역','저장한 변경을 비교하고 복원하기',[
    '상단에서 작품을 고르고 ‘변경 내역’을 여세요. 장면 번호나 파일명으로 검색한 뒤 ‘변경 전후 비교’를 펼치세요.',
    '해당 항목만 직전 상태로 돌리려면 ‘이 변경 되돌리기’를 누르세요. 다른 장면의 수정은 유지됩니다.',
    '작품 전체를 특정 시점으로 돌리려면 ‘작품 전체’ 복원 버튼을 누르고 버전 번호와 복원 범위를 확인하세요.'
  ],'작품 전체 복원에는 본문과 공유 파일이 모두 포함됩니다. 복원 전 버전도 변경 내역에 남습니다.']
];

function showGuide(view){
  const dialog=make('dialog'),header=make('div'),title=make('h2','스토리 편집기 사용법');
  const close=make('button','닫기'),nav=make('nav'),content=make('section'),footer=make('div');
  const previous=make('button','이전'),count=make('span'),next=make('button','다음');
  dialog.className='editorGuide';
  title.id='guideTitle';
  dialog.setAttribute('aria-labelledby',title.id);
  nav.setAttribute('aria-label','사용법 목차');
  content.setAttribute('aria-live','polite');
  close.onclick=()=>dialog.close();
  header.append(title,close);
  guidePages.forEach(([label],i)=>{
    const b=make('button',label);
    b.onclick=()=>show(i);
    nav.append(b);
  });
  let page;
  function show(i){
    page=i;
    const [,heading,steps,tip]=guidePages[i],list=make('ol');
    for(const step of steps)list.append(make('li',step));
    content.replaceChildren(make('h3',heading),list,make('p',tip));
    content.scrollTop=0;
    [...nav.children].forEach((b,j)=>b.setAttribute('aria-current',i===j?'step':'false'));
    previous.disabled=i===0;
    count.textContent=(i+1)+' / '+guidePages.length;
    next.textContent=i===guidePages.length-1?'완료':'다음';
  }
  previous.onclick=()=>show(page-1);
  next.onclick=()=>page===guidePages.length-1?dialog.close():show(page+1);
  footer.append(previous,count,next);
  dialog.append(header,nav,content,footer);
  dialog.onclose=()=>dialog.remove();
  show(({branches:0,pictures:3,sounds:3,revisions:4})[view]);
  document.body.append(dialog);
  dialog.showModal();
}

function field(parent,title,name,value,options){
  const label=make('label',title);
  const control=make(options?'select':name==='text'||name==='choice'?'textarea':'input');
  if(options)for(const [id,text] of options)control.add(new Option(text,id));
  control.name=name;
  control.value=value;
  label.append(control);
  parent.append(label);
  return control;
}
function encode(file){
  return new Promise((resolve,reject)=>{
    const reader=new FileReader();
    reader.onload=()=>resolve(reader.result.split(',')[1]);
    reader.onerror=()=>reject(Error('파일을 읽지 못했습니다.'));
    reader.readAsDataURL(file);
  });
}
export function mount(books,token){
  const selector=$('bookSelect'),body=$('sceneBody'),list=$('sceneList'),save=$('saveScene');
  for(const book of books)selector.add(new Option(book.title.name+' · v'+book.version,book.id));
  let id=selector.value,scene,assets,dirty=false,busy=false,timer,request;
  const urls=new Map();
  let metadata,loadingMap,view='branches',galleryRequest;
  const galleryUrls=new Set();
  const guide=make('button','사용법');
  guide.setAttribute('aria-haspopup','dialog');
  guide.onclick=()=>showGuide(view);
  $('revisions').after(guide);
  let historyAsset;
  const stack=undoStack(),find=$('findScene');
  let cursor=-1,fields,baseline,last;
  for(const button of [save,$('boardSave')]){
    button.title='현재 장면 저장 (Ctrl/⌘ + S)';
    button.setAttribute('aria-keyshortcuts','Control+S Meta+S');
  }
  shortcuts({
    active:()=>scene&&view==='branches'&&!$('originals').hidden,
    busy:()=>busy,input:find,stack,next:advance,
    save:()=>dirty?persist(false):status('저장할 변경 사항이 없습니다.'),
    toggle:()=>{
      if(body.contains(document.activeElement))return boardCommand(board,'center');
      const text=body.querySelector('[name=text]');
      text.focus({preventScroll:true});
      text.scrollIntoView({block:'center'});
    },
    board:action=>boardCommand(board,action)
  });
  const navigation=make('div');
  for(const [name,direction] of [['이전',-1],['다음',1]]){
    const button=make('button',name);
    button.onclick=()=>advance(direction);
    navigation.append(button);
  }
  navigation.hidden=true;
  $('range').after(navigation);
  function advance(direction){
    if(timer){clearTimeout(timer);refresh(false,true);}
    if(matches.length)visit(cursor<0?(direction>0?0:matches.length-1):(cursor+direction+matches.length)%matches.length);
  }
  function visit(i){
    const hit=matches[i];
    if(!hit||busy)return;
    if(timer){refresh(false,true);return;}
    if(hit.key!==scene?.key&&!open(hit.key))return;
    if(!hit.field)return;
    cursor=i;mark();
    $('range').textContent=(i+1)+' / '+matches.length+'건 · Enter로 이동';
    focusBlock(board,hit.key);
    if(hit.field==='id'){find.focus({preventScroll:true});return board.scrollIntoView({block:'center'});}
    const el=hit.field.startsWith('choices.')?body.querySelectorAll('[name=choice]')[+hit.field.split('.')[1]]:
      body.querySelector('[name='+hit.field+']');
    if(el)reveal(el,hit);
  }
  function jump(key){
    if(busy)return;
    view='branches';updateView();
    if(scene?.key!==key)open(key);
    board.scrollIntoView({block:'start'});
  }
  function picture(area,asset,src){
    attachImage(area,()=>({name:asset.name,src,jump,
      uses:asset.uses.map(({key})=>({key,...metadata.byKey.get(key).values})),
      replace:file=>replaceAsset(asset,file),
      history:()=>{historyAsset=asset;view='revisions';updateView();}
    }));
  }
  async function restoreVersion(entry,number,scope){
    if(busy)return;
    if(dirty){hint.textContent='분기 편집에서 먼저 수정본을 저장하세요.';return;}
    const target=scope==='book'?'이 작품 전체의 본문과 공유 파일':entry.key+(entry.kind==='scene'?' 장면의 본문·분기·파일 연결 전체':' 공유 파일');
    if(!confirm(target+'을 v'+number+' 상태로 복원할까요? 현재 버전도 변경 내역에 유지됩니다.'))return;
    busy=true;selector.disabled=gallery.inert=true;
    hint.textContent='복원 중…';
    try{
      const result=await api({overview:1},{version:metadata.version,restoreVersion:number,change:entry.number,scope});
      const key=scene?.key,changed=result.version!==metadata.version;
      clear();indexBook(result);refresh();
      busy=false;
      if(key)open(key);
      updateView();
      hint.textContent=changed?'v'+number+' 상태로 복원했습니다.':'이미 같은 상태입니다.';
    }catch(e){hint.textContent=e.message;}
    finally{busy=false;selector.disabled=gallery.inert=false;}
  }
  const board=$('branchBoard'),gallery=$('library'),hint=$('workState');
  function releaseGallery(){
    galleryRequest?.abort();
    gallery.querySelectorAll('audio').forEach(a=>a.pause());
    for(const url of galleryUrls)URL.revokeObjectURL(url);
    galleryUrls.clear();
    gallery.replaceChildren();
  }
  function drawBoard(){
    if(!scene||!metadata||view!=='branches')return;
    const nodes=metadata.nodes.map(b=>b.key===scene.key?{...b,
      values:scene.values,label:scene.values.title||scene.values.text.slice(0,85),
      edges:scene.edges.map(e=>({...e,text:scene.values.choices[e.i]}))}:b);
    branchMap(board,{nodes,key:scene.key,scope:id,stack,help:showShortcuts,find:()=>{find.focus();find.select();},open:key=>{
      if(key!==scene.key)open(key);
      else $('draftHead').scrollIntoView({block:'start'});
    },connect:(edge,to)=>{
      if(busy)return;
      const input=document.getElementById('route-'+edge.slot);
      input.value=to;
      input.dispatchEvent(new Event('input',{bubbles:true}));
      hint.textContent='연결 변경 · '+to+' — 수정본을 저장해 주세요.';
    }});
  }
  function indexBook(result){
    metadata=result;
    metadata.byKey=new Map(result.nodes.map(b=>[b.key,b]));
    assets=result.library.flatMap(a=>a.aliases.map(id=>({id,image:a.image,name:a.name,uses:a.uses.length})));
  }
  async function loadMap(){
    loadingMap?.abort();
    loadingMap=new AbortController();
    const signal=loadingMap.signal;
    hint.textContent='분기와 사용 위치를 불러오는 중…';
    try{
      const result=await api({overview:1},null,signal);
      if(signal.aborted)return;
      indexBook(result);
      refresh(!scene);
      updateView();
    }catch(e){if(!signal.aborted){hint.textContent=e.message;$('range').textContent='조회 실패';}}
  }
  function updateView(){
    const editing=view==='branches';
    for(const tab of ['branches','pictures','sounds','revisions'])$(tab).setAttribute('aria-pressed',String(view===tab));
    gallery.hidden=editing;
    $('boardSave').hidden=$('sceneWorkspace').hidden=board.hidden=!editing;
    releaseGallery();
    if(!metadata)return;
    if(editing){
      hint.textContent='블록 본문으로 이동 · 아래 번호를 도착 블록으로 끌어 연결 변경';
      drawBoard();
    }else if(view==='revisions'){
      galleryRequest=new AbortController();
      const entries=metadata.history||[];
      hint.textContent=selector.selectedOptions[0].text+' · '+(entries.length?'현재 수정본 v'+entries.at(-1).number:'최초 변경 전');
      renderHistory(gallery,{entries,asset:historyAsset,api,signal:galleryRequest.signal,urls:galleryUrls,restore:restoreVersion});
    }else showGallery();
  }
  for(const tab of ['branches','pictures','sounds','revisions'])$(tab).onclick=()=>{
    if(busy)return;
    body.querySelectorAll('audio').forEach(a=>a.pause());
    historyAsset=null;view=tab;updateView();
    if(!metadata)loadMap();
  };
  function showGallery(){
    const image=view==='pictures',rows=metadata.library.filter(a=>a.image===image);
    hint.textContent=rows.length+'개 · 여러 위치에서 공유 '+rows.filter(a=>a.uses.length>1).length+'개';
    const tools=make('div'),filter=make('input'),kind=make('select'),grid=make('div'),more=make('button','더 보기');
    tools.className='assetTools';grid.className='assetGrid';
    filter.type='search';filter.placeholder='파일명 또는 장면 번호 검색';filter.setAttribute('aria-label',filter.placeholder);
    kind.setAttribute('aria-label','에셋 사용 범위');
    for(const [value,label] of [['','전체'],['shared','공유 중'],['unused','미사용'],['changed','교체됨'],...image?[]:[['bgm','배경음악'],['sfx','효과음']]])kind.add(new Option(label,value));
    tools.append(filter,kind);
    gallery.append(tools,grid,more);
    let matches,cursor;
    function page(){
      const signal=galleryRequest.signal;
      for(const asset of matches.slice(cursor,cursor+12)){
        const item=make('article'),title=make('strong',asset.name),preview=make('div'),uses=make('details');
        item.className='panel assetItem';preview.className='assetPreview';
        uses.append(make('summary',asset.uses.length+'곳에서 사용'+(asset.modified?' · 교체됨':'')));
        for(const u of asset.uses){
          const b=make('button',u.key+' · '+({image:'삽화',bgm:'배경음악',sfx:'효과음'})[u.slot]);
          b.onclick=()=>{if(busy)return;view='branches';updateView();if(scene?.key!==u.key)open(u.key);};
          uses.append(b);
        }
        async function play(){
          preview.textContent='불러오는 중…';
          try{
            const blob=await api({media:asset.id},null,signal);
            if(signal.aborted)return;
            const src=URL.createObjectURL(blob),player=make(image?'img':'audio');
            galleryUrls.add(src);player.src=src;
            if(image){player.alt=asset.name;picture(preview,asset,src);}
            else{
              player.controls=true;
              player.onplay=()=>grid.querySelectorAll('audio').forEach(a=>{if(a!==player)a.pause();});
              player.play().catch(()=>{});
            }
            preview.replaceChildren(player);
          }catch(e){if(!signal.aborted)preview.textContent=e.message;}
        }
        if(image)play();
        else{
          const listen=make('button','▷ 미리 듣기');listen.onclick=play;preview.append(listen);
        }
        const file=make('input'),replace=make('button','공유 파일 교체');
        file.type='file';file.hidden=true;file.accept=image?'.jpg,.jpeg,.webp,.png':'.mp3,.wav,.m4a';
        replace.onclick=()=>file.click();
        file.onchange=()=>{const f=file.files[0];file.value='';if(f)replaceAsset(asset,f);};
        item.append(preview,title,uses,file,replace);
        if(asset.modified){
          const restore=make('button','교체 전으로 복원');
          restore.onclick=()=>replaceAsset(asset,null);item.append(restore);
        }
        grid.append(item);
      }
      cursor+=12;more.hidden=cursor>=matches.length;
    }
    function search(){
      galleryRequest?.abort();galleryRequest=new AbortController();
      for(const url of galleryUrls)URL.revokeObjectURL(url);
      galleryUrls.clear();grid.replaceChildren();cursor=0;
      const q=filter.value.trim().toLowerCase(),type=kind.value;
      matches=rows.filter(a=>[a.name,...a.aliases,...a.uses.map(u=>u.key)].some(s=>s.toLowerCase().includes(q))&&
        (!type||(type==='shared'?a.uses.length>1:type==='unused'?!a.uses.length:type==='changed'?a.modified:a.uses.some(u=>u.slot===type))));
      if(!matches.length)grid.append(make('p','일치하는 파일이 없습니다.'));
      page();
    }
    more.onclick=page;filter.oninput=kind.onchange=search;search();
  }
  async function replaceAsset(asset,file){
    if(busy)return;
    if(dirty){hint.textContent='분기 편집에서 먼저 수정본을 저장하세요.';return;}
    if(asset.image&&file&&!/\.(png|webp|jpe?g)$/i.test(file.name)){hint.textContent='JPG, PNG, WebP 이미지를 선택하세요.';return;}
    if(file&&file.size>3145728){hint.textContent='3MB 이하 파일을 선택하세요.';return;}
    if(!confirm(asset.name+' · 연결된 '+asset.uses.length+'곳에 모두 '+(file?file.name+' 파일을 적용':'원래 파일을 복원')+'할까요?'))return;
    busy=true;selector.disabled=gallery.inert=true;
    hint.textContent='공유 파일 저장 중…';
    try{
      const payload={target:asset.id,version:metadata.version,...(file?{bytes:await encode(file),name:file.name}:{restore:true})};
      indexBook(await api({overview:1},payload));
      const key=scene?.key;
      clear();refresh();
      updateView();
      hint.textContent=asset.uses.length+'곳에 적용했습니다.';
      busy=false;
      if(key)await open(key);
    }catch(e){hint.textContent=e.message;}
    finally{busy=false;selector.disabled=gallery.inert=false;}
  }
  const status=text=>{
    $('draftState').textContent=text;
    if(view==='branches'&&text&&!['원본','저장된 수정본','저장 전'].includes(text))hint.textContent=text;
  };
  const canLeave=()=>!busy&&(!dirty||confirm('저장하지 않은 변경 사항을 버릴까요?'));
  window.unsavedStory=()=>dirty||busy;
  window.addEventListener('beforeunload',e=>{
    if(window.unsavedStory?.()){e.preventDefault();e.returnValue='';}
  });
  async function api(params,payload,signal){
    const headers={Authorization:'Bearer '+token()};
    const init={headers,signal};
    if(payload)Object.assign(init,{method:'POST',body:JSON.stringify(payload),headers:{...headers,'Content-Type':'application/json'}});
    const response=await fetch('/api/originals?'+new URLSearchParams({id,...params}),init);
    if(!response.ok)throw Error(({400:'입력 내용과 파일 형식을 확인하세요.',401:'다시 로그인해 주세요.',409:'다른 수정이 먼저 저장됐습니다. 입력 내용을 복사한 뒤 장면을 다시 여세요.',413:'파일 용량을 줄여 주세요.',503:'원본 등록 전입니다.'})[response.status]||'불러오거나 저장할 수 없습니다. 다시 시도해 주세요.');
    return params.media?response.blob():response.json();
  }
  function release(slot){
    if(urls.has(slot))URL.revokeObjectURL(urls.get(slot));
    urls.delete(slot);
  }
  function clear(){
    stack.clear();
    request?.abort();
    for(const k of urls.keys())release(k);
    body.querySelectorAll('audio').forEach(a=>a.pause());
    body.hidden=true;
    board.inert=true;
    scene=null;
    dirty=false;
    save.disabled=$('boardSave').disabled=true;
    $('revert').hidden=true;
    $('sceneName').textContent='편집할 장면을 선택하세요.';
    status('');
  }
  const rowHeight=68,spacer=make('div'),buttons=new Map();
  let matches=[],listFrame;
  list.append(spacer);
  function drawRows(){
    const start=Math.max(0,Math.floor(list.scrollTop/rowHeight)-3);
    const stop=Math.min(matches.length,Math.ceil((list.scrollTop+list.clientHeight)/rowHeight)+3);
    for(const [i,b] of buttons)if(i<start||i>=stop){b.remove();buttons.delete(i);}
    for(let i=start;i<stop;i++){
      if(buttons.has(i))continue;
      const {key,label,changed}=matches[i];
      const b=make('button',key+(changed?' · 수정됨':''));
      b.dataset.key=key;
      b.style.height=rowHeight+'px';
      b.style.transform='translateY('+i*rowHeight+'px)';
      b.setAttribute('aria-current',String(cursor>=0?cursor===i:key===scene?.key));
      b.append(matches[i].field?snippet(matches[i]):make('span',label));
      b.onclick=()=>visit(i);
      buttons.set(i,b);list.append(b);
    }
  }
  const scheduleRows=()=>{
    if(!listFrame)listFrame=requestAnimationFrame(()=>{listFrame=null;drawRows();});
  };
  list.onscroll=scheduleRows;
  new ResizeObserver(scheduleRows).observe(list);
  function mark(){
    const index=cursor>=0&&matches[cursor]?.key===scene?.key?cursor:matches.findIndex(n=>n.key===scene?.key);
    const top=index*rowHeight;
    if(index>=0&&list.clientHeight&&(top<list.scrollTop||top+rowHeight>list.scrollTop+list.clientHeight)){
      list.scrollTop=Math.max(0,top-(list.clientHeight-rowHeight)/2);
      drawRows();
    }
    for(const b of buttons.values())b.setAttribute('aria-current',String(cursor>=0?b===buttons.get(cursor):b.dataset.key===scene?.key));
  }
  function refresh(first=false,resetScroll=false){
    if(!metadata)return;
    clearTimeout(timer);timer=null;cursor=-1;
    const filter=$('sceneFilter').value,q=find.value.trim();
    const nodes=metadata.nodes.filter(b=>!(filter==='changed'&&!b.changed||filter==='endings'&&!b.ending||filter==='scenes'&&b.ending));
    matches=q?occurrences(nodes.map(b=>b.key===scene?.key?scene:b),q):nodes;
    navigation.hidden=!q||matches.length<2;
    $('range').textContent=!matches.length?'검색 결과 없음':q?matches.length+'건 · Enter로 이동':'전체 '+metadata.nodes.length+'개 · 목록 '+matches.length+'개';
    for(const b of buttons.values())b.remove();
    buttons.clear();
    spacer.style.height=matches.length*rowHeight+'px';
    if(first||resetScroll)list.scrollTop=0;
    drawRows();
    if(first&&!scene&&metadata.nodes.length)open(metadata.nodes[0].key);
  }
  function open(key){
    const cached=metadata?.byKey.get(key);
    if(!cached||!canLeave())return;
    cursor=-1;
    clear();
    request=new AbortController();
    // Form edits must never mutate the saved copy before confirmation.
    render(structuredClone(cached));
    return true;
  }
  function resource(slot,title,image){
    const box=make('div');
    box.className='slot';
    $('resources').append(box);
    const options=assets.filter(a=>a.image===image).map(a=>[a.id,a.name+(a.uses>1?' · '+a.uses+'곳 공유':'')]);
    const select=field(box,title,slot,scene.values[slot],[['','없음'],...options]);
    const file=make('input');
    file.type='file';
    file.accept=image?'.jpg,.jpeg,.webp,.png':'.mp3,.wav,.m4a';
    file.dataset.slot=slot;
    file.setAttribute('aria-label',title+' 파일 교체');
    const preview=make('div');
    box.append(preview,file);
    let seq=0,loading;
    async function show(load=false){
      loading?.abort();
      loading=new AbortController();
      const ticket=++seq,signal=AbortSignal.any([request.signal,loading.signal]);
      preview.querySelector('audio')?.pause();
      release(slot);
      preview.replaceChildren();
      if(!file.files.length&&!select.value)return;
      if(!image&&!load&&!file.files.length){
        const play=make('button','▷ 미리 듣기');
        play.onclick=()=>show(true);
        preview.append(play);
        return;
      }
      preview.textContent='불러오는 중…';
      try{
        const blob=file.files[0]||await api({media:select.value},null,signal);
        if(signal.aborted||ticket!==seq)return;
        const url=URL.createObjectURL(blob);
        urls.set(slot,url);
        const media=make(image?'img':'audio');
        media.src=url;
        media.onerror=()=>{preview.textContent='미리보기를 열 수 없습니다.';};
        if(image){
          media.alt='장면 삽화';
          const item=metadata.library.find(a=>a.aliases.includes(select.value));
          if(item&&!file.files.length)picture(media,item,url);
        }
        else{
          media.controls=true;
          media.onplay=()=>body.querySelectorAll('audio').forEach(a=>{if(a!==media)a.pause();});
          if(load&&!$('originals').hidden)media.play().catch(()=>{});
        }
        preview.replaceChildren(media);
      }catch(e){if(!signal.aborted&&ticket===seq)preview.textContent=e.message;}
    }
    select.onchange=()=>{
      file.value='';
      while(select.options[0].text.startsWith('새 파일 · '))select.remove(0);
      show();
    };
    file.onchange=()=>{if(file.files.length){
      if(select.options[0].text.startsWith('새 파일 · '))select.remove(0);
      select.add(new Option('새 파일 · '+file.files[0].name,'',true,true),0);
      select.selectedIndex=0;
    }
    show();};
    show();
    return box;
  }
  function render(result){
    scene=result;
    if(view==='branches')hint.textContent='블록 본문으로 이동 · 아래 번호를 도착 블록으로 끌어 연결 변경';
    assets=result.assets||assets;
    dirty=false;
    save.disabled=$('boardSave').disabled=true;
    $('sceneName').textContent=result.key;
    $('revert').hidden=!result.changed;
    status(result.changed?'저장된 수정본':'원본');
    const v=result.values,w=$('writing'),r=$('resources');
    w.replaceChildren(make('h2',v.choices?'본문과 선택지':'결말'));
    r.replaceChildren(make('h2','삽화와 사운드'));
    if(!v.choices)field(w,'결말 제목','title',v.title);
    field(w,'본문','text',v.text);
    const keys=make('datalist');keys.id='routeKeys';
    w.append(keys);
    v.choices?.forEach((t,i)=>{
      field(w,'선택지 '+(i+1),'choice',t);
      for(const edge of scene.edges.filter(e=>e.i===i)){
        const label=make('label',[edge.condition,edge.weight+'% → 이동 대상'].filter(Boolean).join(' · '));
        const control=make('input');
        control.id='route-'+edge.slot;control.value=edge.to;
        control.setAttribute('list','routeKeys');
        control.onfocus=()=>{if(!keys.children.length&&metadata)for(const b of metadata.nodes)keys.append(new Option(b.label.slice(0,25),b.key));};
        control.oninput=()=>{
          const valid=metadata?.byKey.has(control.value);
          control.setCustomValidity(valid?'':'목록에서 장면을 선택하세요.');
          if(valid){edge.to=control.value;drawBoard();}
        };
        label.append(control);w.append(label);
      }
    });
    const image=resource('image','삽화',true);
    if(v.choices){
      const order=field(image,'삽화 위치','imageOrder',v.imageOrder,[['image-text','본문 앞'],['text-image-text','본문 중간'],['text-image','본문 뒤']]);
      const after=field(image,'이 문구 다음에 표시','imageAfter',v.imageAfter);
      order.onchange=()=>after.parentNode.hidden=order.value!=='text-image-text';
      order.onchange();
      resource('bgm','배경음악',false);
      field(resource('sfx','효과음',false),'재생할 문구 · 비우면 시작 시','sfxAt',v.sfxAt);
    }else r.append(make('p','결말에서는 직전 장면의 음악이 이어집니다.'));
    const note=make('p','여기서 파일을 선택하면 이 장면만 바뀝니다. 여러 장면을 함께 바꾸려면 이미지·사운드 탭에서 교체하세요. 새 파일은 한 번에 합계 3MB까지 저장할 수 있습니다. 삽화는 JPG·PNG·WebP, 소리는 MP3·WAV·M4A를 지원합니다.');
    note.className='hint';
    r.append(note);
    fields=[...body.querySelectorAll('input:not([type=file]),textarea,select')];
    baseline=fields.map(el=>el.value);last=baseline.slice();
    body.hidden=false;board.inert=false;drawBoard();
    mark();
  }
  async function persist(reset){
    if(busy||!scene||reset&&!confirm('이 장면의 수정본을 삭제하고 원본을 복원할까요?'))return;
    const active=document.activeElement,index=fields.indexOf(active);
    const caret=index>=0&&active.selectionStart!=null&&{
      start:active.selectionStart,end:active.selectionEnd,scroll:active.scrollTop
    };
    busy=true;
    board.inert=body.inert=true;
    selector.disabled=save.disabled=$('boardSave').disabled=$('revert').disabled=true;
    status('저장 중…');
    try{
      const values={},files={},names={};
      let size=0;
      for(const input of body.querySelectorAll('[name]')){
        if(input.name==='choice')(values.choices??=[]).push(input.value);
        else values[input.name]=input.value;
      }
      if(scene.values.choices)values.choices??=[];
      if(!reset){
        for(const input of body.querySelectorAll('[type=file]')){
          const file=input.files[0];
          if(!file)continue;
          size+=file.size;
          if(size>3*1024*1024)throw Error('첨부 파일 합계를 3MB 이하로 줄여 주세요.');
          files[input.dataset.slot]=await encode(file);
          names[input.dataset.slot]=file.name;
        }
        if(!values.text.trim()||values.choices?.some(t=>!t.trim())||values.title?.trim()==='')throw Error('빈 본문, 제목 또는 선택지를 채워 주세요.');
        if((values.image||files.image)&&values.imageOrder==='text-image-text'&&(!values.imageAfter.trim()||!values.text.includes(values.imageAfter)))throw Error('삽화 위치에 본문에 있는 문구를 입력하세요.');
        if((values.sfx||files.sfx)&&!values.text.includes(values.sfxAt))throw Error('효과음 재생 문구가 본문에 없습니다.');
      }
      const targets={};
      if(!reset)for(const edge of scene.edges){
        const input=$('route-'+edge.slot);
        if(!input.reportValidity())throw Error('이동 대상 번호를 확인하세요.');
        targets[edge.slot]=input.value;
      }
      const result=await api({scene:scene.key},{reset,revision:scene.revision,version:metadata.version,values,files,names,targets});
      const cached=metadata.byKey.get(result.key);
      const v=result.values;
      Object.assign(cached,{values:structuredClone(v),edges:structuredClone(result.edges),revision:result.revision,
        label:v.title||v.text.trim().slice(0,85),changed:result.changed});
      if(result.version){
        metadata.version=result.version;
        metadata.history=result.history;
        metadata.library=result.library;
      }
      clear();
      request=new AbortController();
      render(result);
      status(reset?'원본을 복원했습니다.':'수정본을 저장했습니다.');
      refresh();if(!result.version)loadMap();
    }catch(e){status(e.message);}
    finally{
      busy=false;board.inert=body.inert=false;
      selector.disabled=$('revert').disabled=false;save.disabled=$('boardSave').disabled=!dirty;
      if(caret&&fields[index]&&document.activeElement===document.body&&view==='branches'&&!$('originals').hidden){
        const el=fields[index];
        el.focus({preventScroll:true});
        el.setSelectionRange(caret.start,caret.end);
        el.scrollTop=caret.scroll;
      }
    }
  }
  body.oninput=({target:el})=>{
    const i=fields.indexOf(el);
    if(el.type==='file')stack.clear();
    if(i>=0&&last[i]!==el.value){
      stack.record(value=>{
        el.value=value;
        el.dispatchEvent(new Event('input',{bubbles:true}));
        el.dispatchEvent(new Event('change',{bubbles:true}));
        el.focus({preventScroll:true});
        el.scrollIntoView({block:'nearest'});
      },last[i],el.value,el.matches('textarea,input:not([list])')?el:null);
      last[i]=el.value;
    }
    if(el.name==='choice')scene.values.choices[[...body.querySelectorAll('[name=choice]')].indexOf(el)]=el.value;
    if(['text','title'].includes(el.name))scene.values[el.name]=el.value;
    if(find.value)queueSearch();
    dirty=fields.some((field,j)=>field.value!==baseline[j])||[...body.querySelectorAll('[type=file]')].some(file=>file.files.length);
    save.disabled=$('boardSave').disabled=!dirty;
    status(dirty?'저장 전':scene.changed?'저장된 수정본':'원본');
  };
  body.onchange=e=>{
    if(e.target.name==='choice'||e.target.name==='text'||e.target.name==='title'){
      for(const [i,el] of [...body.querySelectorAll('[name=choice]')].entries())scene.values.choices[i]=el.value;
      scene.values.text=body.querySelector('[name=text]').value;
      if(!scene.values.choices)scene.values.title=body.querySelector('[name=title]').value;
      drawBoard();
    }
  };
  $('boardSave').onclick=()=>persist(false);
  save.onclick=()=>persist(false);
  $('revert').onclick=()=>persist(true);
  selector.onchange=()=>{
    if(!canLeave()){selector.value=id;return;}
    clearTimeout(timer);
    clear();
    historyAsset=null;id=selector.value;metadata=null;board.replaceChildren();updateView();loadMap();
    assets=null;
    list.replaceChildren(spacer);spacer.style.height='0px';matches=[];buttons.clear();
    $('findScene').value=$('sceneFilter').value='';
    navigation.hidden=true;
    $('range').textContent='조회 중…';
  };
  function queueSearch(){clearTimeout(timer);timer=setTimeout(()=>refresh(false,true),120);}
  find.oninput=()=>find.value?queueSearch():refresh(false,true);
  $('sceneFilter').onchange=()=>refresh(false,true);
  loadMap();
}
