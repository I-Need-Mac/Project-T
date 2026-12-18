const labels={base:'기준 버전',book:'작품 전체',scene:'스토리',image:'이미지',sound:'사운드'};
const fields={title:'제목',text:'본문',choices:'선택지',targets:'분기 연결',image:'삽화',imageOrder:'삽화 위치',imageAfter:'삽화 문구',bgm:'배경음악',sfx:'효과음',sfxAt:'재생 위치'};
const time=at=>new Date(at).toLocaleString('ko-KR',{timeZone:'Asia/Seoul',hour12:false});
function el(tag,text,css){
  const n=document.createElement(tag);
  if(text!=null)n.textContent=text;
  if(css)n.className=css;
  return n;
}
function action(text,fn){
  const button=el('button',text);button.onclick=fn;return button;
}
export function renderHistory(host,{entries,asset,api,signal,urls,restore}){
  const filters=el('div',null,'assetTools'),kind=el('select'),search=el('input'),list=el('div');
  kind.setAttribute('aria-label','변경 종류');
  for(const k of ['','scene','image','sound','book'])kind.add(new Option(labels[k]||'전체 변경',k));
  search.type='search';search.placeholder='장면 번호 또는 파일명';search.setAttribute('aria-label',search.placeholder);
  filters.append(kind,search);
  if(asset)filters.append(action('이미지 필터 해제',()=>{asset=null;filters.lastChild.remove();draw();}));
  host.append(filters,el('p','한국 시간 기준입니다. 항목 복원은 다른 장면의 수정을 유지합니다. 작품 전체 복원은 해당 시점의 본문과 공유 파일을 함께 복원합니다.','hint'),list);
  async function compare(box,entry){
    for(const number of [entry.number-1,entry.number]){
      const side=el('div');
      box.append(side);
      side.append(el('strong',(number===entry.number?'변경 후':'변경 전')+' · v'+number));
      try{
        if(entry.kind==='scene'){
          const {values,edges}=await api({history:number,scene:entry.key},null,signal);
          if(values.title)side.append(el('h4',values.title));
          side.append(el('p',values.text));
          for(const e of edges)side.append(el('p',values.choices[e.i]+' → '+e.to+' ('+e.weight+'%)','hint'));
          for(const k of ['image','imageOrder','imageAfter','bgm','sfx','sfxAt'])if(values[k])side.append(el('p',fields[k]+' · '+values[k],'hint'));
          if(!values.image||!entry.changes?.includes('image'))continue;
          await showMedia(side,number,values.image,true);
        }else await showMedia(side,number,entry.key,entry.kind==='image');
      }catch(e){if(!signal.aborted)side.append(el('p',e.message));}
    }
  }
  async function showMedia(side,number,key,image){
    const blob=await api({history:number,media:key},null,signal);
    if(signal.aborted)return;
    const url=URL.createObjectURL(blob);urls.add(url);
    const player=el(image?'img':'audio');
    if(image)player.alt='v'+number+' 이미지';
    else player.controls=true;
    player.src=url;side.append(player);
  }
  function draw(){
    list.replaceChildren();
    const term=search.value.trim().toLowerCase();
    const matches=entries.filter(e=>(!kind.value||e.kind===kind.value)&&
      (!asset||(e.aliases||e.images)?.some(id=>asset.aliases.includes(id)))&&
      [e.key,e.from,e.to,...(e.aliases||[])].some(s=>String(s||'').toLowerCase().includes(term))).reverse();
    if(!matches.length)list.append(el('p',entries.length?'일치하는 변경 내역이 없습니다.':'아직 변경 내역이 없습니다. 처음 저장하면 직전 상태도 기준 버전으로 남습니다.'));
    let cursor=0;
    const more=action('더 보기',page);
    function page(){
      more.remove();
      for(const e of matches.slice(cursor,cursor+20)){
        const card=el('article',null,'panel revisionRow'),actions=el('div',null,'revisionActions');
        const latest=e.number===entries.length-1;
        const what=e.restored!=null?' · v'+e.restored+' 복원':e.reset?' · 원본 복원':'';
        card.append(el('span','v'+e.number+(latest?' · 현재':'')+'　'+time(e.at),'hint'),
          el('h3',labels[e.kind]+what+(e.key?'　'+e.key:'')));
        if(e.from)card.append(el('p',e.from+' → '+e.to));
        if(e.changes?.length)card.append(el('p',e.changes.map(k=>fields[k]||k).join(' · '),'hint'));
        if(['image','sound','scene'].includes(e.kind)){
          const detail=el('details'),box=el('div',null,'revisionPair');
          detail.append(el('summary','변경 전후 비교'),box);card.append(detail);
          detail.ontoggle=()=>{if(detail.open&&!box.children.length)compare(box,e);};
          actions.append(action('이 변경 되돌리기',()=>restore(e,e.number-1,'item')));
          if(!latest)actions.append(action(labels[e.kind]+'만 이 버전으로 복원',()=>restore(e,e.number,'item')));
        }
        if(!latest){
          const restoreBook=action('작품 전체 v'+e.number+' 복원',()=>restore(e,e.number,'book'));
          restoreBook.dataset.restoreBook='';
          actions.append(restoreBook);
        }
        card.append(actions);list.append(card);
      }
      cursor+=20;
      if(cursor<matches.length)list.append(more);
    }
    page();
  }
  kind.onchange=search.oninput=draw;draw();
}
