import {branchMap} from '../assets/branch.js'
import {mergeAssets,assetUses,assignFile,create,node,choice,validate,book,code,uid,end,snapshot} from './model.js'
import {attachImage} from '../assets/image-detail.js'
import {saveVersion,changes,loadVersion,db,rpc,request,workbook,backup,read} from './io.js'
import {start,choose,options} from '../previews/engine.js'
const $=s=>document.querySelector(s),main=$('main'),dialog=$('dialog')
const esc=x=>String(x??'').replace(/[&<>"']/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]))
const btn=(label,action,v='',cl='')=>`<button class="${cl}" data-act="${action}" data-v="${esc(v)}">${esc(label)}</button>`
const primary=(l,a,v)=>btn(l,a,v,'primary')
const field=(label,k,v='',type='text')=>`<label>${label}<input type="${type}" data-key="${k}" value="${esc(v)}"></label>`
const area=(k,v,ph)=>`<textarea data-key="${k}" placeholder="${ph}">${esc(v)}</textarea>`
const opts=(rows,v)=>rows.map(([id,name])=>`<option value="${esc(id)}" ${String(v)===String(id)?'selected':''}>${esc(name)}</option>`).join('')
const select=(k,rows,v)=>`<select data-key="${k}">${opts(rows,v)}</select>`
const statuses={pending:'검수 대기',reviewing:'검수 중',changes:'수정 요청',approved:'승인 완료',rejected:'반려',withdrawn:'취소',published:'공개 중',closed:'공개 종료',suspended:'공개 중지'}
let p,n,saveTimer,toastTimer,session,review,run,log=[],mode='edit',audio,serial=0
function toast(msg){clearTimeout(toastTimer);$('output').hidden=false;$('output').textContent=msg;toastTimer=setTimeout(()=>$('output').hidden=true,4200)}
function fail(e){
 console.error(e)
 if(!dialog.open)return toast(e.message)
 const err=dialog.querySelector('[role=alert]')||document.createElement('p')
 err.role='alert';err.textContent=e.message;dialog.append(err)
}
function modal(title,body){dialog.classList.remove('large');dialog.innerHTML=`<div class="row"><h2>${esc(title)}</h2>${btn('닫기','cancel')}</div>${body}`;dialog.showModal()}
function login(){
 modal('문장사이 계정',session?'<p>이 탭에서 로그인했습니다.</p>'+btn('로그아웃','logout'):
 '<p>제출 및 검수에 사용합니다. 초안은 이 브라우저에만 저장됩니다.</p>'+field('이메일','email','','email')+field('비밀번호','password','','password')+'<div class="row">'+btn('가입','signup')+primary('로그인','signin')+'</div>')
}
$('#account').onclick=login
async function init(){
 if(sessionStorage.studioToken){
 try{session=await rpc('account');$('#admin').hidden=!session.staff;$('#account').textContent='내 계정'}catch(e){fail(e)}
 }
 if(location.pathname.replace(/\.html$/,'')==='/market')return market()
 if(location.pathname.replace(/\.html$/,'')==='/review')return queue()
 await shelf()
}
async function shelf(){
 const drafts=(await db('getAll')).sort((a,b)=>b.time-a.time)
 const mine=session?await rpc('mine'):[]
 main.innerHTML=`<section><div class="hero"><div><small>문장사이　 /　창작 스튜디오</small><h1>내 작업실</h1>
 <p>첫 문장을 쓰고, 독자가 걸어갈 길을 만들어 보세요.</p>
 <div class="tools">${primary('＋ 새 작품','new')}${btn('예제 열기','sample')}</div></div><img src="/assets/anthology.webp" alt=""></div>
 <div class="row"><h2>내 원고 · ${drafts.length}</h2><div class="tools">${btn('엑셀 양식 ↓','template')}<label class="button">엑셀 · ZIP 가져오기<input type="file" hidden id="import" accept=".xlsx,.zip"></label></div></div>
 <p>이 브라우저에 자동 저장됩니다. 기기를 바꾸기 전에 ZIP으로 백업하세요.</p>
 <div class="grid">${drafts.map(d=>`<article><small>${new Date(d.time).toLocaleString('ko')}</small><h2>${esc(d.title)}</h2><p>장면 ${d.nodes.filter(x=>!end(x)).length}　결말 ${d.nodes.filter(end).length}</p><div class="tools">${primary('이어서 작성','open',d.id)}${btn('복제','copy',d.id)}${btn('삭제','delete',d.id)}</div></article>`).join('')||'<article>아직 작성한 작품이 없습니다.</article>'}</div>
 <h2>제출 기록</h2>${session?list(mine,false):btn('로그인하고 검수 결과 확인','login')}</section>`
}
function list(rows,staff){
 return rows.map(r=>`<article class="row"><div><small>${statuses[r.state]}　·　v${r.version}　·　${r.price?Number(r.price).toLocaleString()+'원 (공개 보류)':'무료'}</small><h3>${esc(r.title)} · ${esc(r.author)}</h3><p>${esc(r.note)}</p></div><div class="tools">${staff?primary('검수 열기','inspect',r.id):r.state==='pending'?btn('제출 취소','withdraw',r.id):r.state==='approved'&&!r.price?primary('마켓 공개','publish',r.id):r.state==='published'?btn('공개 종료','close',r.id):''}</div></article>`).join('')||'<p>제출된 작품이 없습니다.</p>'
}
async function queue(){
 if(!session?.staff){main.innerHTML='<section><h1>검수실</h1><p>인증된 운영자 계정으로 로그인해 주세요.</p>'+btn('계정 확인','login')+'</section>';return}
 const rows=await rpc('queue')
 main.innerHTML='<section><small>문장사이 / 운영자</small><h1>작품 검수</h1><div class="tools">'+['pending','reviewing','changes','approved','published'].map(k=>btn(statuses[k]+' '+rows.filter(r=>r.state===k).length,'filter',k)).join('')+btn('전체','filter')+'</div><div id="queue">'+list(rows,true)+'</div></section>'
 queue.rows=rows
}
async function market(){
 const rows=await rpc('market')
 main.innerHTML=`<section><small>문장사이 / 마켓</small><h1>창작자 서재</h1><p>작가가 직접 만든 이야기를 읽고 선택해 보세요.</p><div class="grid">${rows.map(r=>`<article><small>${esc(r.genre)} · 무료</small><h2>${esc(r.title)}</h2>${esc(r.author)}<p>${esc(r.intro)}</p>${primary('작품 읽기','read',r.id)}</article>`).join('')||'<article><h2>첫 작품을 기다립니다.</h2><p>운영자 검수를 마친 작품이 이곳에 공개됩니다.</p><a href="/studio">내 작품 만들기 →</a></article>'}</div></section>`
}
async function save(reason){
 if(!p||mode!=='edit')return
 clearTimeout(saveTimer)
 const id=++serial
 p.time=Date.now()
 try{await saveVersion(p,reason);if(id===serial&&$('#saved'))$('#saved').textContent='✓ 저장됨'}
 catch(e){if($('#saved'))$('#saved').textContent='저장 실패 · ZIP 백업 필요';throw e}
}
function dirty(){
 if($('#saved'))$('#saved').textContent='저장 중…'
 clearTimeout(saveTimer);saveTimer=setTimeout(()=>save().catch(fail),400)
 if($('#preview'))$('#preview').innerHTML=preview()
}
document.addEventListener('visibilitychange',()=>{if(document.hidden)save().catch(fail)})
window.addEventListener('beforeunload',e=>{if($('#saved')&&!$('#saved').textContent.includes('저장됨')){e.preventDefault();e.returnValue=true}})
document.addEventListener('keydown',e=>{if((e.ctrlKey||e.metaKey)&&e.key==='s'&&p){e.preventDefault();save().catch(fail)}})
function targets(){return [['','연결할 장면 선택'],...p.nodes.map(x=>[x.id,x.id+' '+x.title])]}
function items(){return p.items.map(i=>[i.id,i.name])}
function media(k){
 const f=p.files[k]
 return typeof f==='string'&&/^data:(image\/(png|jpeg|webp)|audio\/(mpeg|mp4|x-m4a|wav|x-wav));base64,[a-zA-Z0-9+/=]+$/.test(f)?f:''
}
function prose(x){
 const pic=media(x.image)?'<img alt="삽화" src="'+media(x.image)+'">':''
 const at=x.after?x.text.indexOf(x.after)+x.after.length:0
 return '<div class="prose">'+esc(x.text.slice(0,at))+pic+esc(x.text.slice(at))+'</div>'
}
function preview(){return '<small>독자 화면</small><h3>'+esc(n.title)+'</h3>'+prose(n)+n.choices.map(c=>'<p class="option">'+esc(c.text)+'</p>').join('')+btn('여기서 테스트','play',n.id)}
function card(c,i){
 const k='choices.'+i+'.'
 return `<article>${field('선택 '+(i+1),k+'text',c.text)}
 <div class="tools">${select(k+'to',targets(),c.to)}${btn('＋ 장면 연결','link',i)}${btn('삭제','unchoice',i)}</div>
 <details><summary>노출 조건 · 확률 · 중요 선택</summary>
 ${select(k+'kind',[['Normal','항상 표시'],['Hidden','미충족 시 숨김'],['Dimmed','미충족 시 비활성']],c.kind)}
 ${c.kind!=='Normal'?select(k+'gate.0',[['','아이템 선택'],...items()],c.gate?.[0])+select(k+'gate.1',[['More','초과'],['Less','미만'],['Equal','같음']],c.gate?.[1])+field('비교값',k+'gate.2',c.gate?.[2]):''}
 <label>다른 목적지 (확률 분기)${select(k+'alt',targets(),c.alt)}</label>
 ${c.alt?field('다른 목적지 확률 (%)',k+'percent',c.percent,'number'):''}
 <label><input type="checkbox" data-key="${k}important" ${c.important?'checked':''}> 중요 선택</label></details></article>`
}
function blocks(host,edit){
 const current=run?.run.node||n?.id||p.nodes[0].id
 const nodes=p.nodes.map(x=>({key:x.id,label:[x.title,x.text].filter(Boolean).join(' · '),ending:end(x),
   edges:x.choices.flatMap((c,i)=>['to',...(c.alt?['alt']:[])].map(k=>({
     i,k,slot:i+'-'+k,to:c[k],condition:c.gate?.join(' '),weight:c.alt?(k==='to'?100-c.percent:c.percent):100,text:c.text
   })))
 }))
 branchMap(host,{nodes,key:current,scope:p.id||'review',
   open:key=>{
     if(edit&&key===n.id){dialog.close();$('.paper').scrollIntoView();return}
     act(edit?'jump':'go',key).catch(fail)
   },
   connect:edit?(e,to)=>{
     n.choices[e.i][e.k]=to
     if(dialog.open)dialog.close()
     editor();dirty()
   }:null})
}
function editor(){
 const board=$('#draftBoard')
 run=null;audio?.pause()
 main.innerHTML=`<div class="bar">${btn('← 목록','back')}<strong>${esc(p.title)}</strong><small id="saved">✓ 저장됨</small><div class="tools">${btn('지도 확대','map')}${btn('이미지 · 사운드','library')}${btn('변경 내역','versions')}${btn('파일','files')}${btn('▶ 처음부터','play')}${primary('검수 요청','submit')}</div></div>
 <div id="draftBoard"></div><div class="layout"><aside><h3>장면과 결말</h3><input id="find" placeholder="ID · 제목 · 본문 검색">
 <div id="nodes">${p.nodes.map(x=>btn(x.id+'　'+(x.title||'제목 없음'),'jump',x.id,x===n?'selected':'plain')).join('')}</div>
 <div class="tools">${btn('＋ 장면','add','S')}${btn('＋ 결말','add','E')}</div><h3>아이템 · 재화</h3>
 ${p.items.map(i=>'<p>'+esc(i.name)+' · '+['보유','수량','재화','기록'][i.kind]+'</p>').join('')}${btn('＋ 아이템','item')}</aside>
 <div class="paper"><div class="row"><small>${esc(n.id)}　/　${end(n)?'결말':'장면'}</small>${btn('블록 삭제','remove')}</div>
 <input class="title" data-key="title" value="${esc(n.title)}" placeholder="장면 제목">
 ${area('text',n.text,'이곳에 이야기를 작성해 보세요.')}
 ${end(n)?'':`<details><summary>삽화 · 배경음악 · 효과음</summary>
 <label class="button">파일 추가<input type="file" id="media" hidden multiple accept=".jpg,.jpeg,.png,.webp,.mp3,.wav,.m4a"></label>
 ${['image','bgm','sfx'].map((k,i)=>'<label>'+['삽화','배경음악','효과음'][i]+select(k,[['','없음'],...Object.keys(p.files).filter(name=>p.files[name].startsWith(i?'data:audio':'data:image')).map(name=>[name,name])],n[k])+'</label>'+(i&&media(n[k])?'<audio controls src="'+media(n[k])+'"></audio>':'')).join('')}
 ${field('삽화 직전 문구 · 비우면 맨 앞','after',n.after)}${field('효과음 기준 문구 (저장용 · 테스트는 장면 시작 시 재생)','at',n.at)}</details>
 <details><summary>장면 진입 시 변화 · ${n.changes.length}</summary>${field('알림','toast',n.toast)}
 ${n.changes.map(([id,v],i)=>'<div class="tools">'+select('changes.'+i+'.0',items(),id)+field('증감','changes.'+i+'.1',v,'number')+btn('삭제','unchange',i)+'</div>').join('')}${btn('＋ 변화','change')}</details>
 <h3>독자의 선택</h3>${n.choices.map(card).join('')}${btn('＋ 선택지','choice')}`}
 <details><summary>챕터 · 작가 메모</summary>${field('챕터','chapter',n.chapter)}${area('memo',n.memo,'독자에게 보이지 않는 메모')}</details>
 </div><aside id="preview">${preview()}</aside></div>`
 if(board)$('#draftBoard').replaceWith(board)
 blocks($("#draftBoard"),true)
}
function mapView(){
 modal('분기 지도','<div id="bigBoard"></div>')
 dialog.classList.add('large')
 blocks($('#bigBoard'),mode==='edit'&&!run)
}
function library(type='image'){
 const images=type==='image'
 const entries=Object.keys(p.files).filter(k=>media(k).startsWith(images?'data:image':'data:audio'))
 modal('공유 에셋',`<div class="tools">${btn('이미지','library','image',images?'selected':'')}${btn('사운드','library','sound',images?'':'selected')}
 <label class="button">파일 추가<input hidden type="file" multiple id="assetAdd" accept="${images?'.jpg,.jpeg,.png,.webp':'.mp3,.wav,.m4a'}"></label></div>
 <p>이 작품 안에서 파일을 공유합니다. 사용 위치를 누르면 해당 장면으로 이동합니다.</p>
 <div class="grid">${entries.map(name=>{
  const uses=assetUses(p,name)
  return `<article class="libraryItem">${images?'<img alt="삽화" loading="lazy" src="'+media(name)+'">':'<audio controls preload="none" src="'+media(name)+'"></audio>'}
    <strong>${esc(name)}</strong><details><summary>${uses.length}곳에서 사용</summary>
    ${uses.map(u=>btn(u.node.id+' · '+({image:'삽화',bgm:'배경음악',sfx:'효과음'})[u.slot],'jump',u.node.id)).join('')}</details>
    <div class="tools">${end(n)?'':(images?btn('이 장면 삽화','useImage',name):btn('배경음악','useBgm',name)+btn('효과음','useSfx',name))}
    <label class="button">공유 파일 교체<input hidden type="file" data-replace="${esc(name)}" accept="${images?'.jpg,.jpeg,.png,.webp':'.mp3,.wav,.m4a'}"></label></div></article>`
 }).join('')||'<p>파일을 추가하면 여러 장면에서 함께 쓸 수 있습니다.</p>'}</div>`)
 dialog.classList.add('large')
 async function apply(name,files){
  if(!files.length)return
  if(name&&!confirm(name+' 파일을 사용하는 '+assetUses(p,name).length+'곳을 함께 변경할까요?'))return
  dialog.inert=true
  try{
    await addFiles(files,name)
    await save(name?(images?'이미지':'사운드')+' 교체 · '+name+' → '+files[0].name:undefined)
    editor();library(type)
  }catch(e){fail(e)}finally{dialog.inert=false}
 }
 dialog.querySelectorAll('input[type=file]').forEach(input=>input.onchange=()=>apply(input.dataset.replace,input.files))
 dialog.querySelectorAll('.libraryItem img').forEach((img,i)=>{
   const name=entries[i]
   attachImage(img,()=>({name,src:img.src,
    uses:assetUses(p,name).map(({node})=>({key:node.id,title:node.title,text:node.text})),
    jump:key=>act('jump',key).catch(fail),replace:file=>apply(name,[file]),
    history:()=>act('versions').catch(fail)
   }))
 })
}
async function versionsDialog(){
 await save()
 const rows=await changes(p.id)
 modal('변경 내역 · '+p.title,'<p>이 브라우저에 저장된 작품 전체를 선택한 시점으로 복원합니다. 현재 버전은 내역에 남습니다.</p>'+
  rows.map(({number,time,label},i)=>`<article class="row"><div><small>v${number} ${i?'':'· 현재'}　${new Date(time).toLocaleString('ko-KR')}</small><p>${esc(label)}</p></div>${i?btn('이 버전 복원','restoreVersion',number):''}</article>`).join(''))
}
dialog.addEventListener('close',()=>dialog.querySelectorAll('audio').forEach(a=>a.pause()))
async function addFiles(files,replace,attach=false){
 const project=p
 const batch=[]
 for(const file of files){
  if(!/\.(png|webp|jpg|jpeg|wav|mp3|m4a)$/i.test(file.name))throw Error('지원 형식을 확인해 주세요')
  const data=await new Promise((res,rej)=>{const r=new FileReader();r.onload=()=>res(r.result);r.onerror=rej;r.readAsDataURL(file)})
  batch.push([replace||file.name,data])
 }
 if(project!==p)throw Error('작품이 바뀌었습니다.')
 for(const [name,data] of batch){
  const ref=assignFile(p,name,data,!!replace)
  if(attach&&data.startsWith('data:image')&&!n.image)n.image=ref
 }
}

function play(id){
 const errors=validate(p)
 if(errors.length&&mode!=='review')return modal('작품 확인',errors.map(e=>'<p>'+esc(e)+'</p>').join(''))
 run=start(book(p),[],id||p.nodes[0].id)
 log=[];draw()
}
function draw(){
 audio?.pause()
 const x=p.nodes.find(t=>t.id===run.run.node),b=book(p)
 const choices=options(b,run.run)
 const debug=mode!=='read'
 const fx=media(x.sfx)
 const body=prose(x)
 main.innerHTML=`<div class="bar">${btn('← 돌아가기','return')}<strong>${esc(p.title)}</strong>${debug?btn('분기 보기','map'):''}</div>
 <section class="player"><article><small>${end(x)?'결말':debug?esc(x.id):esc(x.chapter)}</small><h2>${esc(x.title)}</h2>
 ${media(x.bgm)?'<audio loop controls src="'+media(x.bgm)+'"></audio>':''}
 ${body}<p>${esc(x.toast)}</p>
 ${choices.map(({choice:c,enabled})=>enabled?btn(c.text,'choose',c.id,'wide'):'<button class="wide" disabled>'+esc(c.text)+'</button>').join('')}
 ${end(x)?primary('처음부터 다시','play'):''}</article>
 ${debug?`<aside><h3>테스트 컨트롤</h3>
 <input list="ids" id="target" placeholder="S-0001"><datalist id="ids">${opts(targets(),'')}</datalist>
 <label><input id="keep" type="checkbox" checked> 현재 상태 유지</label><label><input id="apply" type="checkbox" checked> 진입 효과 적용</label>
 <div class="tools">${btn('이동','go')}${btn('이전 상태','undo')}${btn('초기화','play')}</div>
 <h3>소지품과 재화</h3>
 ${p.items.map(i=>`<label>${esc(i.name)} · ${['보유','수량','재화','기록'][i.kind]}</label><div class="counter">${btn('−','minus',i.id)}<input type="number" data-inv="${esc(i.id)}" value="${Number(run.run.inventory[i.id]??(i.kind===3?1111:0))}">${btn('＋','plus',i.id)}</div>`).join('')}
 <h3>강제 이동</h3>${x.choices.map(c=>btn(c.to,'go',c.to)+(c.alt?btn(c.alt,'go',c.alt):'')).join('')}
 ${mode==='edit'?'<h3>테스트 상태</h3>'+btn('현재 상태 저장','preset')+p.presets.map((s,i)=>btn(s.name,'restore',i)).join(''):''}
 <h3>방문 기록</h3>${log.map((s,i)=>btn(s.run.node,'history',i)).join('')}</aside>`:''}</section>`
 if(fx){
 audio=new Audio(fx)
 const current=audio
 current.play().catch(()=>{})
}
}
function reviewPage(){
 run=null;
 audio?.pause()
 const r=review,errors=validate(p)
 main.innerHTML=`<section>${btn('← 검수 목록','queue')}<h1>${esc(r.title)}</h1><small>${esc(r.author)} · v${r.version} · ${statuses[r.state]} · ${Number(r.price)}원</small>
 <p>${esc(p.intro)}</p><div class="tools">${btn('▶ 테스트','play')}${btn('분기 보기','map')}</div>
 <details><summary>전체 원고 · ${p.nodes.length}개 블록</summary>${p.nodes.map(x=>'<article>'+btn(x.id+' '+x.title,'play',x.id)+prose(x)+[x.bgm,x.sfx].filter(media).map(k=>'<audio controls src="'+media(k)+'"></audio>').join('')+'</article>').join('')}</details>
 <h3>검수 결과</h3>${errors.map(e=>'<p>'+esc(e)+'</p>').join('')||'<p>기본 연결 검사 통과</p>'}
 ${r.state==='reviewing'?['실행 및 소개 일치','리소스 권리 확인','연령 및 운영정책 확인'].map(t=>'<label><input class="check" type="checkbox"> '+t+'</label>').join(''):''}
 ${area('note',r.note,'블록 ID와 검수 의견을 적어 주세요. 작가에게 표시됩니다.')}
 <div class="tools">${(r.state==='pending'?['reviewing']:r.state==='reviewing'?['changes','rejected',...(!errors.length?['approved']:[])]:r.state==='published'?['suspended']:[]).map(k=>btn(k==='reviewing'?'검수 시작':k==='approved'?'승인':statuses[k],'decision',k)).join('')}</div></section>`
}
const val=k=>dialog.querySelector('[data-key="'+k+'"]').value.trim()
async function act(a,v){
 switch(a){
 case 'login':return login()
 case 'cancel':return dialog.close()
 case 'logout':delete sessionStorage.studioToken;location.reload();return
 case 'signup':case 'signin':{
 const data=await request(a==='signup'?'/auth/v1/signup':'/auth/v1/token?grant_type=password',{email:val('email'),password:val('password')})
 if(data.access_token){sessionStorage.studioToken=data.access_token;location.reload()}
 else modal('이메일 확인','메일의 인증 링크를 연 뒤 이 페이지에서 로그인해 주세요.')
 return}
 case 'new':modal('새 작품',field('작품 제목','title')+primary('작성 시작','create'));return
 case 'template':return workbook(create('우편함',true))
 case 'copy':case 'delete':case 'open':case 'create':case 'sample':{
 if(a==='delete'){if(confirm('이 기기의 초안과 변경 내역을 삭제할까요? 백업이 없으면 복구할 수 없습니다.'))await db('delete',v);return shelf()}
 if(a==='create'&&!val('title'))throw Error('제목을 입력하세요')
 p=a==='create'?create(val('title')):a==='sample'?create('내일의 소인',true):await db('get',v)
 mergeAssets(p)
 if(a==='copy'){p.id=uid();p.title+=' 사본'}
 dialog.close();mode='edit';n=p.nodes[0];await save();return editor()}
 case 'back':await save();p=null;return shelf()
 case 'jump':dialog.close();await save();n=p.nodes.find(x=>x.id===v);return editor()
 case 'map':return mapView()
 case 'versions':return versionsDialog()
 case 'restoreVersion':{
  if(!confirm('이 작품 전체를 v'+v+' 상태로 복원할까요?'))return
  const restored=await loadVersion(p.id,+v)
  restored.time=Date.now()
  await saveVersion(restored,'v'+v+' 복원')
  p=restored;n=p.nodes.find(x=>x.id===n.id)||p.nodes[0]
  dialog.close();editor();toast('v'+v+' 상태로 복원했습니다.');return
 }
 case 'library':return library(v||'image')
 case 'useImage':case 'useBgm':case 'useSfx':
 n[{useImage:'image',useBgm:'bgm',useSfx:'sfx'}[a]]=v;dialog.close();break
 case 'files':return modal('내보내기','<p>엑셀에는 파일명만 포함됩니다. 미디어와 테스트 상태는 ZIP에 저장됩니다.</p>'+btn('엑셀 원고','xlsx')+btn('ZIP 백업','zip'))
 case 'xlsx':return workbook(p)
 case 'zip':return backup(p)
 case 'add':case 'link':{
 const prefix=a==='link'?'S':v
 const x=node(code(prefix,++p.counters[prefix]),prefix==='S'?'새 장면':'새 결말')
 if(a==='link')n.choices[+v].to=x.id
 p.nodes.push(x);n=x;break}
 case 'remove':
 if(p.nodes.length===1||p.nodes.some(x=>x.choices.some(c=>[c.to,c.alt].includes(n.id))))throw Error('첫 블록만 남았거나 연결된 선택지가 있습니다.')
 if(!confirm('블록을 삭제할까요?'))return
 p.nodes=p.nodes.filter(x=>x!==n);n=p.nodes[0];break
 case 'item':return modal('아이템 만들기',field('이름','name')+select('kind',[[0,'보유'],[1,'수량'],[2,'재화'],[3,'반복 기록']],0)+primary('추가','itemadd'))
 case 'itemadd':if(!val('name'))throw Error('이름을 입력하세요');p.items.push({id:code('I',++p.counters.I),name:val('name'),kind:+val('kind')});dialog.close();break
 case 'choice':n.choices.push(choice());break
 case 'unchoice':n.choices.splice(+v,1);break
 case 'change':if(!p.items.length)return act('item');n.changes.push([p.items[0].id,1]);break
 case 'unchange':n.changes.splice(+v,1);break
 case 'submit':{
 await save()
 const errors=validate(p)
 if(errors.length)return modal('제출 전 확인',errors.map(e=>'<p>'+esc(e)+'</p>').join(''))
 if(!session)return login()
 return modal('퍼블리싱 요청',field('작품명','title',p.title)+field('필명','author',p.author)+field('장르','genre',p.genre)+area('intro',p.intro,'작품 소개')+field('가격 (원) · 무료는 0','price',p.price,'number')+'<p>현재 유료 작품은 검수까지만 가능합니다. 제출 시 원고와 사용 미디어를 서버에 전송합니다. 승인 후 직접 공개하세요.</p><label><input id="rights" type="checkbox"> 작품과 리소스의 이용 권한을 보유하고 있습니다.</label>'+primary('검수 요청 보내기','send'))}
 case 'send':{
 if(!$('#rights').checked||!val('author')||!val('title'))throw Error('필명, 제목과 권리 확인이 필요합니다.')
 for(const k of ['title','author','genre','intro','price'])p[k]=k==='price'?Number(val(k)):val(k)
 if(!Number.isInteger(p.price)||p.price<0)throw Error('가격을 확인하세요')
 await save();await rpc('submit',{project:p.id,story:snapshot(p),rights:true});dialog.close();p=null;toast('검수를 요청했습니다.');return shelf()}
 case 'withdraw':case 'close':case 'publish':if(confirm('선택한 작품의 상태를 변경할까요?')){await rpc(a,{id:v});return shelf()}return
 case 'filter':$('#queue').innerHTML=list(queue.rows.filter(r=>!v||r.state===v),true);return
 case 'queue':return queue()
 case 'inspect':review=await rpc('detail',{id:v});p=review.story;mode='review';return reviewPage()
 case 'decision':{
 if(v==='approved'&&$('.check:not(:checked)'))throw Error('검수 항목을 모두 확인하세요')
 await rpc('review',{id:review.id,state:v,note:$('textarea').value})
 return v==='reviewing'?act('inspect',review.id):queue()}
 case 'read':p=await rpc('read',{id:v});if(!p)throw Error('종료된 작품입니다.');mode='read';return play()
 case 'play':if(mode==='edit')await save();return play(v)
 case 'return':audio?.pause();audio=null;return mode==='read'?market():mode==='review'?reviewPage():editor()
 case 'choose':log.push(structuredClone(run));run=choose(book(p),run,v);return draw()
 case 'history':case 'undo':if(log.length){run=log[a==='undo'?log.length-1:+v];log.length=a==='undo'?log.length-1:+v;draw()}return
 case 'go':{
 dialog.close()
 const id=v||$('#target').value.trim()
 if(!p.nodes.some(x=>x.id===id))throw Error('ID를 확인하세요')
 if(!run)return play(id)
 log.push(structuredClone(run))
 const b=book(p),inv=$('#keep').checked?{...run.run.inventory}:{}
 const changes=$('#apply').checked?b.scenes[id]?.changes||[]:[]
 const temp={...b,start:'temp',scenes:{...b.scenes,temp:{changes:[...Object.entries(inv),...changes]}}}
 run=start(temp);run.run.node=id
 for(const i of p.items)if(i.kind===3&&i.id in inv&&!changes.some(([key])=>key===i.id))run.run.inventory[i.id]=inv[i.id]
 return draw()}
 case 'plus':case 'minus':run.run.inventory[v]=Math.max(0,(run.run.inventory[v]??(p.items.find(i=>i.id===v).kind===3?1111:0))+(a==='plus'?1:-1));return draw()
 case 'preset':{const name=prompt('저장할 상태 이름');if(name){p.presets.push({name,run:structuredClone(run)});await save();draw()}return}
 case 'restore':run=structuredClone(p.presets[+v].run);log=[];return draw()
 default:return
 }
 await save();editor()
}
document.addEventListener('click',e=>{
 const b=e.target.closest('[data-act]')
 if(!b)return
 b.disabled=true
 act(b.dataset.act,b.dataset.v).catch(fail).finally(()=>b.disabled=false)
})
main.oninput=e=>{
 const el=e.target
 if(el.id==='find'){document.querySelectorAll('#nodes button').forEach((b,i)=>b.hidden=!(b.textContent+p.nodes[i].text).includes(el.value));return}
 if(el.dataset.inv){run.run.inventory[el.dataset.inv]=Math.max(0,Math.floor(+el.value));return}
 if(!el.dataset.key||mode!=='edit')return
 const path=el.dataset.key.split('.'),key=path.pop(),obj=path.reduce((o,k)=>o[k],n)
 obj[key]=el.type==='number'?+el.value:el.type==='checkbox'?el.checked:el.value
 if(key==='kind')obj.gate=el.value==='Normal'?null:[p.items[0]?.id||'','More','0']
 if(key==='alt'&&!obj.percent)obj.percent=50
 if(key==='title')$('#nodes').children[p.nodes.indexOf(n)].textContent=n.id+'　'+n.title
 dirty()
 if(key==='kind'||key==='alt'){const a=el.closest('article');a.outerHTML=card(obj,+path[1]).replace('<details>','<details open>')}
}
main.onchange=async e=>{
 const el=e.target
 if(el.dataset.key&&$('#draftBoard')&&mode==='edit')blocks($('#draftBoard'),true)
 if(!el.files?.length)return
 try{
 if(el.id==='import'){
 const q=await read(el.files[0]);validate(q);mergeAssets(q);p=q;n=p.nodes[0];mode='edit'
 }else{
 await addFiles(el.files,null,true)
 }
 await save();editor()
 }catch(e){fail(e)}
}
init().catch(e=>{main.textContent='화면을 열지 못했습니다. 새로고침해 주세요.';fail(e)})

