import {guideBoard} from './branch.js';

const branches=[
  ['#bookSelect','작품 선택','이곳에서 편집할 작품을 고릅니다. 다른 작품으로 옮기기 전에 현재 장면을 저장하세요.'],
  ['.branchTools button','지도 전체 보기','‘전체 맞춤’을 누르면 모든 분기가 보입니다. 블록을 눌러 확대하거나 ‘선택 위치’로 돌아오세요.'],
  ['.chosen .branchBody','장면 열기','블록 본문을 누르면 장면이 선택됩니다. 같은 본문을 한 번 더 누르면 편집 칸으로 이동합니다. 제목을 끌면 블록 위치만 바뀝니다.'],
  ['.chosen .branchLink','선택지 따라가기','선택지 문구를 누르면 현재 연결된 도착 장면으로 이동합니다. 왼쪽 번호는 블록 아래 연결 버튼의 번호와 같습니다.'],
  ['.chosen .branchPort','분기 연결 바꾸기','이 번호를 도착 블록으로 끌어 놓으세요. 번호를 누른 뒤 도착 블록 본문을 눌러도 됩니다. 연결을 고르는 중에는 Esc로 취소합니다.'],
  ['#findScene','장면 찾기','장면 번호나 본문, 선택지 일부를 입력하세요. 검색 결과를 누르면 해당 문구가 선택됩니다. Ctrl 또는 ⌘와 F를 함께 눌러도 검색할 수 있습니다.'],
  ['#writing [name=text]','본문 수정','여기서 원고를 고칩니다. 저장 전에는 Ctrl + Z로 되돌릴 수 있습니다. Mac에서는 ⌘ + Z를 사용하세요.'],
  ['#writing [name=choice]','선택지 문구 수정','독자에게 보여 줄 선택지를 입력하세요. 문구를 바꿔도 도착 장면은 그대로 유지됩니다.'],
  ['#writing [id^=route-]','이동 대상 확인','연결된 장면 번호를 확인하거나 목록에서 다른 장면을 선택하세요. 조건이나 확률이 있는 분기는 각 이동 대상을 확인하세요.'],
  ['#resources [name=image]','이 장면의 삽화 선택','목록에서 기존 삽화를 고르거나 아래 파일 선택 칸에서 새 파일을 올리세요. 여기서 선택한 파일은 이 장면에만 적용됩니다.'],
  ['#saveScene','수정본 저장','다른 장면으로 이동하기 전에 이 버튼이나 Ctrl + S (Mac은 ⌘ + S)로 저장하세요. 독자용 앱에는 별도 발행 후 반영됩니다.'],
  ['#pictures','공유 이미지 관리','이미지를 누르면 삽화와 사용 중인 장면을 볼 수 있습니다. 공유 이미지를 교체하면 연결된 장면이 모두 바뀝니다.'],
  ['#sounds','공유 사운드 관리','배경음악과 효과음을 미리 듣고 사용 위치를 확인합니다. 이 탭에서 ‘사용법’을 누르면 파일 교체 과정을 안내합니다.'],
  ['#revisions','저장한 버전 복원','작품별 변경 내용을 비교하고 항목 하나 또는 작품 전체를 복원할 수 있습니다. 전체 복원에는 공유 파일도 포함됩니다.']
];
const media=[
  ['#library .assetTools input','파일 찾기','파일명이나 장면 번호를 입력하면 일치하는 파일만 보입니다.'],
  ['#library .assetTools select','사용 범위 좁히기','여러 장면에서 공유하는 파일, 사용하지 않는 파일, 교체한 파일을 나눠 볼 수 있습니다.'],
  ['.assetPreview','이미지 상세 보기','이미지를 눌러 확대하고 장면별 본문을 펼쳐 보세요. 새 이미지를 끌어 놓으면 교체를 확인하는 창이 열립니다.','pictures'],
  ['.assetPreview','소리 미리 듣기','이 버튼을 눌러 재생한 뒤 교체할 음원이 맞는지 확인하세요.','sounds'],
  ['.assetItem summary','사용 위치 확인','목록을 펼쳐 이 파일이 연결된 장면을 확인하세요. 장면 번호를 누르면 해당 장면으로 이동합니다.'],
  ['.assetItem > button','공유 파일 교체','새 파일을 선택한 뒤 적용할 장면 수를 확인하세요. 교체를 승인하면 연결된 모든 장면이 즉시 바뀝니다.'],
  ['#revisions','이전 파일로 복원','변경 내역에서 파일명으로 검색해 교체 전후를 비교하고 해당 파일만 되돌릴 수 있습니다.']
];
const revisions=[
  ['#library .assetTools select','변경 종류 선택','현재 작품의 변경 내역을 스토리, 이미지, 사운드, 작품 전체로 나눠 볼 수 있습니다.'],
  ['#library .assetTools input','변경 내역 검색','장면 번호나 파일명을 입력하세요. 내역이 비어 있으면 필터를 지우거나 첫 수정본을 저장하세요.'],
  ['.revisionRow summary','변경 전후 비교','이 항목을 펼치면 저장 전후의 본문이나 파일을 비교할 수 있습니다.'],
  ['.revisionRow:has(summary) .revisionActions button','항목만 되돌리기','이 변경 직전의 상태로 해당 장면이나 파일만 복원합니다. 공유 파일은 연결된 모든 장면에 영향을 줍니다.'],
  ['.revisionActions [data-restore-book]','작품 전체 복원','선택한 버전의 본문과 공유 파일을 함께 복원합니다. 확인 창에서 작품과 버전 번호를 다시 확인하세요. 복원 전 버전도 남습니다.']
];

export function showGuide(view){
  const root=document.getElementById('originals');
  const origin={left:scrollX,top:scrollY,behavior:'instant'};
  const dialog=document.createElement('dialog');
  dialog.className='editorGuide';
  dialog.setAttribute('aria-labelledby','guideTitle');
  dialog.setAttribute('aria-describedby','guideText');
  dialog.innerHTML=`
    <div class="guideSpot" aria-hidden="true"></div>
    <div class="guideCard">
      <div class="guideBar"><span></span><button aria-label="사용법 닫기">닫기</button></div>
      <div aria-live="polite" aria-atomic="true"><h2 id="guideTitle"></h2><p id="guideText"></p></div>
      <div class="guideBar"><button>이전</button><button autofocus>다음</button></div>
    </div>`;
  const [close,prev,next]=dialog.querySelectorAll('button');
  const card=dialog.querySelector('.guideCard'),spot=dialog.querySelector('.guideSpot');
  const steps=view==='branches'?branches:view==='revisions'?revisions:media;
  let page=0,frame;
  document.body.append(dialog);
  dialog.showModal();
  const board=view==='branches'&&guideBoard(document.getElementById('branchBoard'));
  // The selected card may have been virtualized out of the current viewport.
  const available=steps.filter(([selector,,,tab])=>{
    if(tab&&tab!==view)return false;
    if(selector.startsWith('.chosen'))return board?.has(selector);
    return root.querySelector(selector)?.getClientRects().length;
  });
  const observer=new ResizeObserver(schedule);
  function schedule(){
    cancelAnimationFrame(frame);
    frame=requestAnimationFrame(position);
  }
  function position(){
    if(!dialog.open)return;
    const [selector]=available[page];
    const target=selector.startsWith('.chosen')?board.focus(selector):root.querySelector(selector);
    if(!target?.getClientRects().length){dialog.close();return;}
    const w=dialog.clientWidth,h=dialog.clientHeight;
    const ch=card.offsetHeight,cw=card.offsetWidth;
    const before=target.getBoundingClientRect();
    const space=Math.max(16,h-ch-48);
    const height=Math.min(before.height,space);
    const desired=Math.max(14,(h-ch-20-height)/2);
    window.scrollBy({top:before.top-desired,behavior:'instant'});
    const r=target.getBoundingClientRect();
    const left=Math.max(5,r.left-6),right=Math.min(w-5,r.right+6);
    const above=r.top>ch+32&&r.top+height+ch+32>h;
    const top=Math.max(5,r.top-6);
    const bottom=Math.min(h-5,top+height+12,above?h-5:h-ch-28);
    Object.assign(spot.style,{left:left+'px',top:top+'px',width:(right-left)+'px',height:(bottom-top)+'px'});
    const x=Math.max(10,Math.min(w-cw-10,(left+right-cw)/2));
    const y=above?top-ch-16:bottom+16;
    Object.assign(card.style,{left:x+'px',top:y+'px'});
    card.classList.toggle('above',above);
    card.style.setProperty('--pointer',Math.max(18,Math.min(cw-18,(left+right)/2-x))+'px');
  }
  function show(i){
    if(i>=available.length){dialog.close();return;}
    page=Math.max(0,i);
    const [,title,text]=available[page];
    dialog.querySelector('span').textContent='사용법　'+(page+1)+' / '+available.length;
    dialog.querySelector('h2').textContent=title;
    dialog.querySelector('p').textContent=text;
    prev.disabled=page===0;
    next.textContent=page===available.length-1?'완료':'다음';
    dialog.querySelector('[aria-live]').scrollTop=0;
    position();
  }
  close.onclick=()=>dialog.close();
  prev.onclick=()=>show(page-1);
  next.onclick=()=>show(page+1);
  dialog.onkeydown=e=>{
    if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
      e.preventDefault();show(page+(e.key==='ArrowRight'?1:-1));
    }
  };
  dialog.onclose=()=>{
    observer.disconnect();cancelAnimationFrame(frame);
    dialog.remove();
    if(board)board.restore();
    window.scrollTo(origin);
  };
  observer.observe(dialog);observer.observe(card);observer.observe(root);
  show(0);
}
