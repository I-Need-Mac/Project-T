const el = id => document.getElementById(id);
let token='', data;
const story=el('story'),author=el('author'),statusText=el('status');
function profile(){
  const current=data.authors.find(a=>a.slug===author.value);
  const none=!author.value;
  el('profile').hidden=none;
  el('name').required=!none;
  el('name').value=current?.display_name ?? '';
  el('bio').value=current?.bio ?? '';
  const linked=current ? data.stories.filter(s=>s.title.author?.slug===current.slug).map(s=>s.title.name) : [];
  el('shared').textContent=linked.length ? '필명과 소개 변경은 다음 작품에 함께 반영됩니다. '+linked.join(', ') : '저장하면 이 작품에 작가를 연결합니다.';
  el('view').hidden=!linked.length;
  if(linked.length) el('view').href='/authors?id='+current.slug;
}
function select(){
  author.value=data.stories.find(s=>s.id===story.value).title.author?.slug ?? '';
  profile();
}
let active='overview',working=false,dirty=false;
const fmt=n=>Number(n).toLocaleString('ko-KR');
const time=n=>new Date(n).toLocaleString('ko-KR',{timeZone:'Asia/Seoul',hour12:false});
const date=d=>new Date(d*86400000).toISOString().slice(0,10);
const names={home:'홈',app:'앱 실행',play:'미리보기',download:'다운로드',authors:'작가',studio:'작업실',market:'마켓',privacy:'개인정보',support:'고객지원',
  direct:'직접 방문',internal:'내부 이동',external:'외부 사이트',search:'검색',social:'소셜','app-ios':'iOS 앱','app-android':'Android 앱',PC:'기타 웹',Android:'Android 웹',iOS:'iOS 웹',
  page:'페이지 조회',preview:'미리보기 시작',full:'본편 읽기',sampleEnd:'미리보기 끝',ending:'결말 도달',buy:'구매 시도',purchase:'구매 확인',
  start:'본편 요청',complete:'본편 다운로드 완료',error:'본편 다운로드 실패',sampleDownload:'미리보기 다운로드',sampleError:'미리보기 실패',out:'스토어 이동',downloadVisit:'다운로드 링크 접속',downloadIos:'App Store 이동',downloadAndroid:'Google Play 이동',ios:'App Store',android:'Google Play',
  visibility:'작품 공개 범위 변경',testerAdd:'테스터 등록',testerRemove:'테스터 해제',editorLogin:'스토리 편집자 로그인',editorLogout:'스토리 편집자 로그아웃',login:'로그인',logout:'로그아웃',links:'배포 링크 저장',author:'작가 정보 저장'};
const title=id=>data.stories.find(s=>s.id===id)?.title.name || '—';
const tabs=[...document.querySelectorAll('[data-tab]')];
let editor;
let artworkKeys;
function tab(id){
  if(data?.role==='editor'&&id!=='originals')return;
  if(id==='artworkKeys' && active!==id){
    artworkKeys??=import('./artwork-keys.js').then(m=>m.mount(()=>token));
    artworkKeys.then(panel=>{if(active===id) panel.open();}).catch(()=>{
      artworkKeys=null;el('artworkKeyStatus').textContent='발행 키 관리 화면을 열지 못했습니다.';
    });
  }else if(id!=='artworkKeys'&&active==='artworkKeys') artworkKeys?.then(panel=>panel.close()).catch(()=>{});
  if(id==='originals'&&data){
    editor??=import('./originals.js').then(m=>m.mount(data.stories,()=>token));
    editor.catch(()=>{editor=null;statusText.textContent='편집기를 열지 못했습니다. 다시 시도해 주세요.';});
  }else document.querySelectorAll('#originals audio').forEach(a=>a.pause());
  document.querySelector('.lead .filters').hidden=el('updated').hidden=id==='originals';
  active=id;
  for(const button of tabs){
    const selected=button.dataset.tab===id;
    button.setAttribute('aria-current',String(selected));
    el(button.dataset.tab).hidden=!selected;
    if(selected) el('title').textContent=button.textContent;
  }
  statusText.textContent='';
}
tabs.forEach(b=>b.onclick=()=>tab(b.dataset.tab));
function node(tag,text,css){
  const n=document.createElement(tag);
  if(text!=null)n.textContent=text;
  if(css)n.className=css;
  return n;
}
function stats(id,values){
  el(id).replaceChildren(...values.map(([label,n])=>{
    const div=node('div',null,'stat');
    div.append(node('span',label),node('strong',typeof n==='number'?fmt(n):n));
    return div;
  }));
}
function table(id,rows){
  const t=node('table');
  rows.forEach((row,i)=>{
    const tr=node('tr');
    for(const v of row) tr.append(node(i?'td':'th',typeof v==='number'?fmt(v):v));
    t.append(tr);
  });
  el(id).replaceChildren(t);
}
function bars(id,rows){
  const area=el(id);
  area.replaceChildren();
  if(!rows.length) area.append(node('p','선택 기간에 집계된 조회가 없습니다.','hint'));
  const regions=new Intl.DisplayNames(['ko'],{type:'region'});
  for(const {label,n} of rows){
    const item=node('div',null,'bar');
    const bar=node('progress');bar.max=rows[0].n;bar.value=n;
    const name=id==='countries'?(label==='--'?'미확인':regions.of(label)):names[label]||label;
    item.append(node('span',name),bar,node('b',fmt(n)));area.append(item);
  }
}
const count=(kind,item)=>data.metrics.totals.reduce((a,r)=>a+(kind===r.kind&&(!item||item===r.item)?r.n:0),0);
const ratio=(a,b)=>b?(100*a/b).toFixed(1)+'%':'—';
function series(){
  const m=data.metrics;
  return Array.from({length:m.days},(_,i)=>{
    const day=m.day-m.days+1+i;
    return m.daily.find(v=>v.day===day)||{day,visitors:0,views:0};
  });
}
function trend(){
  const rows=series(),peak=Math.max(1,...rows.map(r=>r.visitors));
  el('trend').replaceChildren();
  rows.forEach(({day,visitors,views},i)=>{
    const show=rows.length<=7||i%6===0;
    const col=node('div',show?fmt(visitors):'\u00a0','column');
    col.title=date(day)+' 방문 '+fmt(visitors)+' · 조회 '+fmt(views);
    const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
    const rect=document.createElementNS(svg.namespaceURI,'rect');
    const h=visitors/peak*100;
    rect.setAttribute('x','14%');rect.setAttribute('width','72%');rect.setAttribute('y',100-h+'%');rect.setAttribute('height',h+'%');
    svg.append(rect);
    col.append(svg,node('span',show?date(day).slice(5).replace('-','/'):'\u00a0'));
    el('trend').append(col);
  });
}
function updateShare(){
  const input=el('downloadSource');
  const source=input.value.trim().toLowerCase();
  const valid=!source || /^[a-z0-9][a-z0-9_-]{0,39}$/.test(source);
  input.setAttribute('aria-invalid',String(!valid));
  el('copy').disabled=!valid;
  el('downloadSourceHint').textContent=valid
    ? '영문, 숫자, 하이픈, 밑줄로 출처를 정하세요. 빈칸이면 공통 주소를 복사합니다.'
    : '영문 또는 숫자로 시작하고 영문, 숫자, 하이픈, 밑줄만 사용하세요.';
  const url=new URL('/download',location.origin);
  if(valid && source) url.searchParams.set('utm_source',source);
  const share=el('share');
  share.hidden=!valid;
  share.href=url.href;
  share.textContent=url.href;
}
const segmentKeys=['platform','work','identity'];
function svgElement(tag, attributes, text){
  const element=document.createElementNS('http://www.w3.org/2000/svg',tag);
  for(const [key,value] of Object.entries(attributes)) element.setAttribute(key,value);
  if(text!==undefined) element.textContent=text;
  return element;
}
function renderPlatforms(platforms){
  el('platformPanel').hidden=!platforms?.length;
  if(!platforms?.length) return;
  const bars=el('platformBars');
  bars.replaceChildren();
  for(const row of platforms){
    const label=names[row.device];
    const group=node('div',null,'platformRate');
    const progress=node('progress');
    progress.max=row.finished || 1;
    progress.value=row.converted;
    progress.setAttribute('aria-label',label+' 완독 후 구매율');
    group.dataset.device=row.device;
    group.append(node('strong',label),progress,node('b',ratio(row.converted,row.finished)));
    bars.append(group);
  }
  table('platformTable',[
    ['플랫폼','활성 사용자','독자','전체 구매자','미리보기 완독자','완독 후 구매자','완독 후 구매율'],
    ...platforms.map(row=>[names[row.device],row.active,row.readers,row.buyers,row.finished,row.converted,
      ratio(row.converted,row.finished)]),
  ]);
}

function renderPaid(paid,previous,selected,platforms){
  const {finished,converted,daily}=paid;
  const ring=svgElement('svg',{viewBox:'0 0 176 176',role:'img','aria-label':'유료 전환율 '+ratio(converted,finished)});
  const circle={cx:88,cy:88,r:76,fill:'none','stroke-width':12};
  ring.append(svgElement('circle',{...circle,stroke:'#ede6d9'}));
  if(converted) ring.append(svgElement('circle',{...circle,stroke:'#227366',pathLength:100,
    'stroke-dasharray':(converted/finished*100)+' 100',transform:'rotate(-90 88 88)'}));
  ring.append(svgElement('text',{x:88,y:99,'text-anchor':'middle','font-size':32,'font-weight':650,fill:'currentColor'},ratio(converted,finished)));
  el('paidRing').replaceChildren(ring);
  el('paidBase').textContent='완독 '+fmt(finished)+'명 중 구매 '+fmt(converted)+'명';
  const diff=finished && previous?.finished ? 100*(converted/finished-previous.converted/previous.finished) : null;
  el('paidDelta').textContent=diff===null?'직전 기간 비교 자료 없음':'직전 기간 대비 '+(diff>0?'+':'')+diff.toFixed(1)+'%p';
  const max=Math.max(1,...daily.map(row=>row.finished));
  const step=Math.max(44,520/daily.length);
  const width=step*daily.length+84;
  const chart=svgElement('svg',{viewBox:'0 0 '+width+' 216',width,role:'img','aria-label':'일별 완독자 수, 당일 구매자 수와 전환율'});
  const text=(x,y,label,anchor='middle')=>svgElement('text',{x,y,'font-size':12,'text-anchor':anchor,fill:'#665f56'},label);
  for(const tick of [0,.5,1]){
    const y=176-tick*146;
    chart.append(svgElement('line',{x1:36,y1:y,x2:width-48,y2:y,stroke:'#e5dfd3'}));
    if(Number.isInteger(max*tick)) chart.append(text(31,y+4,fmt(max*tick),'end'));
    chart.append(text(width-42,y+4,100*tick+'%','start'));
  }
  let last;
  daily.forEach((row,i)=>{
    const x=36+(i+.5)*step;
    const group=svgElement('g',{});
    group.append(svgElement('title',{},date(row.day)+' · 완독 '+row.finished+'명 · 당일 구매 '+row.converted+'명 · '+ratio(row.converted,row.finished)));
    for(const [value,offset,fill] of [[row.finished,-13,'#b7ccc0'],[row.converted,1,'#227366']]){
      const height=value/max*146;
      group.append(svgElement('rect',{x:x+offset,y:176-height,width:12,height,rx:2,fill}));
    }
    if(row.finished){
      const y=176-row.converted/row.finished*146;
      if(last) group.append(svgElement('line',{x1:last.x,y1:last.y,x2:x,y2:y,stroke:'#973f3d','stroke-width':2}));
      group.append(svgElement('circle',{cx:x,cy:y,r:4,fill:'#973f3d',stroke:'#fffdf7','stroke-width':1}));
      last={x,y};
    }else last=null;
    group.append(text(x,200,date(row.day).slice(5).replace('-','/')));
    chart.append(group);
  });
  if(!finished) chart.append(text(width/2,93,'이 기간에 미리보기 완독 기록이 없습니다.'));
  el('paidChart').replaceChildren(chart);
  el('paidChart').scrollLeft=el('paidChart').scrollWidth;
  table('paidDays',[['날짜','완독자','당일 구매자','당일 전환율'],...daily.map(r=>[date(r.day),r.finished,r.converted,ratio(r.converted,r.finished)])]);
  const works=data.stories.filter(s=>!selected||selected===s.id).map(s=>{
    const row=paid.works.find(r=>r.item===s.id);
    return {id:s.id,name:s.title.name,finished:row?.finished??0,converted:row?.converted??0};
  });
  const split=platforms?.length===2 ? platforms : [];
  table('paidWorks',[['작품','완독자','완독 후 구매자','미구매자','유료 전환율',...split.map(p=>names[p.device]+' 구매율 (구매/완독)')],
    ...works.map(r=>[r.name,r.finished,r.converted,r.finished-r.converted,ratio(r.converted,r.finished),
      ...split.map(p=>{
        const work=p.works.find(w=>w.item===r.id);
        return work?.finished ? ratio(work.converted,work.finished)+' ('+work.converted+'/'+work.finished+')' : '—';
      })])]);
  [...el('paidWorks').querySelectorAll('tr')].slice(1).forEach((tr,i)=>{
    const r=works[i];
    const bar=node('progress');
    bar.max=r.finished||1;
    bar.value=r.converted;
    bar.setAttribute('aria-label',r.name+' 유료 전환율');
    tr.cells[4].prepend(bar);
  });
}

function renderAnalysis(){
  const report=data.analytics;
  if(!report) return;
  const {current,previous,rolling,accounts,cohorts}=report;
  const work=el('work');
  const selected=work.value;
  work.replaceChildren(new Option('전체 작품',''),...data.stories.map(s=>new Option(s.title.name,s.id)));
  work.value=selected;
  renderPlatforms(report.platforms);
  if(current.paid) renderPaid(current.paid,previous?.paid,selected,report.platforms);
  stats('appStats',[['활성 사용자',current.active],['독자',current.readers],['구매자',current.buyers],
    ['활성 → 구매',ratio(current.buyers,current.active)]]);
  const values=['active','readers','buyers'];
  [...el('appStats').children].forEach((card,i)=>{
    const key=values[i];
    let delta='—';
    if(key && previous?.[key]){
      const change=100*(current[key]/previous[key]-1);
      delta=(change>0?'+':'')+change.toFixed(1)+'%';
    }else if(!key && previous?.active && current.active){
      const change=100*(current.buyers/current.active-previous.buyers/previous.active);
      delta=(change>0?'+':'')+change.toFixed(1)+'%p';
    }
    card.append(node('small','직전 기간 대비 '+delta));
  });
  el('coverage').textContent='설치 ID '+fmt(accounts)+'명 · 네트워크 추정 '+fmt(current.active-accounts)+'명 · 오늘 집계 진행 중';
  table('appDaily',[['날짜','활성 사용자','독자','구매자','구매율'],
    ...current.daily.map(d=>[date(d.day),d.active,d.readers,d.buyers,ratio(d.buyers,d.active)])]);
  drawActivity();
  const labels=['미리보기','구매 시도','구매 확인','본편 읽기','결말 도달'];
  const counts=current.funnel;
  table('pathTable',[['단계','도달 인원','직전 단계 대비','이탈 인원','누적 전환율'],
    ...counts.map((n,i)=>[labels[i],n,i?ratio(n,counts[i-1]):'—',i?counts[i-1]-n:'—',ratio(n,counts[0])])]);
  [...el('pathTable').querySelectorAll('tr')].slice(1).forEach((tr,i)=>{
    const bar=node('progress');
    bar.max=counts[0]||1;
    bar.value=counts[i];
    bar.setAttribute('aria-label',labels[i]+' 도달');
    tr.cells[0].append(bar);
  });
  table('retention',[['첫 관측일','인원','D1','D3','D7','D14'],
    ...cohorts.map(c=>[date(c.day),c.size,...c.returns.map(n=>n===null?'—':ratio(n,c.size)+' ('+fmt(n)+')')])]);
  if(!cohorts.length) el('retention').append(node('p','선택 기간에 처음 관측된 사용자가 없습니다.','hint'));
  [...el('retention').querySelectorAll('tr')].slice(1).forEach((tr,i)=>{
    cohorts[i].returns.forEach((n,j)=>{
      if(n!==null) tr.cells[j+2].className='heat'+Math.ceil(n/cohorts[i].size*4);
    });
  });
  const [d,w,m]=rolling;
  table('rolling',[['DAU','WAU','MAU','DAU / WAU','DAU / MAU','WAU / MAU'],[d,w,m,ratio(d,w),ratio(d,m),ratio(w,m)]]);
}
function drawActivity(){
  const rows=data.analytics.current.daily;
  const key=el('seriesMetric').value;
  const max=Math.max(1,...rows.map(row=>row[key]));
  const chart=el('appChart');
  chart.replaceChildren();
  for(const row of rows){
    const column=node('div');
    column.title=date(row.day)+' · '+fmt(row[key]);
    const bar=node('progress');
    bar.max=max;
    bar.value=row[key];
    bar.setAttribute('aria-label',column.title);
    column.append(node('strong',fmt(row[key])),bar,node('small',date(row.day).slice(5).replace('-','/')));
    chart.append(column);
  }
  chart.scrollLeft=chart.scrollWidth;
}
el('seriesMetric').onchange=drawActivity;
for(const key of segmentKeys) el(key).onchange=()=>request();

function render(){
  if(data.role==='editor'){
    el('login').hidden=true;
    el('exit').hidden=el('desk').hidden=false;
    for(const button of tabs)button.hidden=button.dataset.tab!=='originals';
    document.querySelector('header nav').hidden=true;
    tab('originals');
    return;
  }
  const m=data.metrics;
  const previous=story.value;
  story.replaceChildren(...data.stories.map(s=>new Option(s.title.name+' · '+(s.title.author?.display_name ?? '미정'),s.id)));
  if(previous) story.value=previous;
  author.replaceChildren(new Option('미정 · 연결 해제',''),new Option('새 작가 등록','new'),
    ...data.authors.map(a=>new Option(a.display_name+' · '+a.slug.slice(0,6),a.slug)));
  select();
  for(const key of ['ios','android']){
    el(key).value=data.links[key];
    el(key+'State').textContent=data.links[key]?'등록됨':'출시 준비 중';
  }
  el('visibility').replaceChildren(...data.stories.map(({id,title})=>{
    const row=node('form',null,'tools'), label=node('label',title.name+'　'), select=node('select');
    for(const [value,name] of Object.entries({public:'전체 공개',test:'테스터만 공개',hidden:'모두 숨김'}))
      select.add(new Option(name,value));
    select.value=data.visibility?.[id] ?? 'public';
    label.append(select);
    row.append(label,node('button','저장'));
    row.onsubmit=e=>{
      e.preventDefault();
      if(select.value!==(data.visibility?.[id] ?? 'public'))
        request({op:'visibility',story:id,mode:select.value,revision:data.revision});
    };
    return row;
  }));
  renderAnalysis();
  renderTesters(data.testers ?? []);
  updateShare();
  el('login').hidden=true;
  el('exit').hidden=el('desk').hidden=false;
  el('updated').textContent=date(m.day-m.days+1)+' — '+date(m.day)+'  ·  한국 시간  ·  '+time(m.now)+' 갱신';
  stats('kpi',[['오늘 방문',m.today],['7일 방문',m.week],['30일 방문',m.month],['최근 5분 활동',m.active],
    ['기간 방문',m.visitors],['페이지 조회',count('page')],['작품 읽기',count('preview')+count('full')],['본편 다운로드',count('complete')]]);
  trend();
  for(const id of ['devices','countries','sources']) bars(id,m[id]);
  bars('pages',m.totals.filter(r=>r.kind==='page').sort((a,b)=>b.n-a.n).map(r=>({label:r.item,n:r.n})));
  const a=m.access;
  table('access',[['웹 방문','앱 방문','재방문','앱 접속 후 구매','접속 → 구매율'],
    [a.web,a.apps,a.returningVisitors,a.converted,ratio(a.converted,a.apps)]]);
  const groups=[{id:null,title:{name:'전체'}},...data.stories];
  const total=field=>m.conversion.find(r=>r.item===null)?.[field]??0;
  table('conversion',[['작품','미리본 사람','미리보기 후 구매','전환율','구매 시도자','시도 후 구매','성공률','구매자'],...groups.map(s=>{
    const r=m.conversion.find(v=>v.item===s.id)??{};
    return [s.title.name,r.samples??0,r.converted??0,ratio(r.converted,r.samples),r.attempts??0,r.succeeded??0,ratio(r.succeeded,r.attempts),r.buyers??0];
  })]);
  table('progress',[['작품','구분','독자','평균 진행률','10%','30%','50%','70%','90%','100%','완료율'],
    ...data.stories.flatMap(s=>['preview','full'].map(kind=>{
      const r=m.progress.find(v=>v.item===s.id&&v.kind===kind);
      return [s.title.name,kind==='full'?'본편':'미리보기',r?.readers??0,r?r.average+'%':'—',
        ...['p10','p30','p50','p70','p90','finished'].map(k=>r?.[k]??'—'),ratio(r?.finished,r?.readers)];
    }))]);
  const reading=m.readerProgress ?? [];
  el('readerCount').textContent=reading.length
    ? (m.moreReaderProgress ? '최근 200건을 표시합니다. 계정번호로 더 좁혀 볼 수 있습니다.' : fmt(reading.length)+'건')
    : '선택한 기간에 집계된 계정별 기록이 없습니다.';
  const readerDate=new Intl.DateTimeFormat('ko-KR',{
    timeZone:'Asia/Seoul',dateStyle:'short',timeStyle:'short'
  });
  table('readerProgress',[
    ['계정번호','작품','미리보기 최고 진행률','본편 최고 진행률','최근 읽기'],
    ...reading.map(row=>[row.account,title(row.story),row.preview===null?'—':row.preview+'%',
      row.full===null?'—':row.full+'%',readerDate.format(row.last)]),
  ]);
  stats('sales',[['미리보기 시작',count('preview')],['구매 시도',count('buy')],['구매 확인',count('purchase')],['앱 구매 전환율',ratio(total('converted'),total('samples'))]]);
  table('funnel',[['작품','주간 순위','주간 읽기','미리보기','미리보기 끝','본편 읽기','구매 시도','구매 확인','전환율','결말 도달'],...data.stories.map(s=>{
    const c=m.conversion.find(v=>v.item===s.id);
    return [s.title.name,s.rank?s.rank+'위':'—',s.reads,...['preview','sampleEnd','full','buy','purchase'].map(k=>count(k,s.id)),ratio(c?.converted,c?.samples),count('ending',s.id)];
  })]);
  table('transfers',[['작품','버전','미리보기 완료','미리보기 실패','본편 요청','본편 완료','본편 실패'],...data.stories.map(s=>[s.title.name,'v'+s.version,...['sampleDownload','sampleError','start','complete','error'].map(k=>count(k,s.id))])]);
  const sourceNames={profile:'Instagram 프로필',dm:'Instagram DM · 공용',dm_intro_ja:'일본 DM · 전체 티저',dm_ryta_ja:'일본 DM · RYTA',dm_lab_ja:'일본 DM · the LAB',dm_bell_ja:'일본 DM · 두 번 울린 종',other:'기타·미분류'};
  if(el('storeSources')) table('storeSources',[['유입 경로','App Store','Google Play','합계'],
    ...(m.storeSources??[]).map(r=>[sourceNames[r.source],r.ios,r.android,r.ios+r.android])]);
  table('downloadSources',[
    ['출처','방문자 추정','접속 수','이동 방문자','이동률','스토어 이동','App Store','Google Play'],
    ...m.downloadSources.map(r=>[r.source || '출처 미지정',r.visitors,r.visits,r.moved,ratio(r.moved,r.visitors),r.ios+r.android,r.ios,r.android]),
  ]);
  stats('traffic',[['다운로드 링크 접속',count('downloadVisit')],['스토어 이동',count('out')],['App Store 이동',count('out','ios')],['Google Play 이동',count('out','android')]]);
  table('recent',[['한국 시간','활동','대상','기기','국가'],...m.recent.map(e=>[time(e.last),names[e.kind],e.kind.startsWith('download') ? e.item || '출처 미지정' : names[e.item]||title(e.item),names[e.device]||e.device,e.country])]);
  table('history',[['한국 시간','작업','작품'],...m.audit.map(a=>[time(a.at),names[a.action],title(a.item)])]);
  dirty=false;
  tab(active);
}
let readerFilter='';
el('readerFilter').onsubmit=e=>{
  e.preventDefault();
  readerFilter=el('readerAccount').value.trim();
  request();
};
el('clearReader').onclick=()=>{
  readerFilter=el('readerAccount').value='';
  request();
};
function renderTesters(rows){
  if(!rows.length){
    el('testerList').replaceChildren(node('p','등록된 테스터가 없습니다.','hint'));
    return;
  }
  table('testerList',[['별칭','계정번호','등록일','권한'],...rows.map(r=>[r.label||'—',r.id,time(r.created),''])]);
  rows.forEach(({id},i)=>{
    const remove=node('button','해제');
    remove.onclick=()=>{
      if(confirm(id+'의 전체 작품 권한을 해제할까요?')) request({op:'testerRemove',id});
    };
    el('testerList').querySelector('table').rows[i+1].cells[3].append(remove);
  });
}
el('testerForm').onsubmit=e=>{
  e.preventDefault();
  const id=el('testerId').value.trim().toUpperCase();
  if(!/^\d{20}$/.test(id.replace(/[ -]/g,'')) && !/^[PS](-[A-F0-9]{4}){5}$/.test(id)){
    statusText.textContent='설정에서 복사한 계정번호 20자리를 입력하세요.';
    return;
  }
  request({op:'testerAdd',id,label:el('testerLabel').value.trim()});
};
async function request(body){
  if(working) return;
  working=true;
  for(const key of segmentKeys) el(key).disabled=true;
  statusText.textContent=body?'처리 중…':'불러오는 중…';
  const options={headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'}};
  if(body){ options.method='POST';options.body=JSON.stringify(body); }
  try {
    const params=new URLSearchParams({action:'admin',days:el('period').value});
    for(const key of segmentKeys) if(el(key).value) params.set(key,el(key).value);
    if(readerFilter) params.set('reader',readerFilter);
    const response=await fetch('/api/store?'+params,options);
    if(!response.ok){
      if(response.status===409 && body?.op?.startsWith('tester')){
        statusText.textContent=body.op==='testerAdd'?'이미 등록된 ID입니다.':'이미 해제된 ID입니다. 새로고침해 주세요.';
        return;
      }
      statusText.textContent=({401:'관리자 키 또는 편집 토큰을 확인해 주세요.',403:'이 작업에 필요한 권한이 없습니다.',409:'다른 수정이 먼저 저장됐습니다. 새로고침 후 확인해 주세요.',400:body?.op==='links'?'공식 앱 상세 페이지 주소인지 확인해 주세요.':'작품과 필명을 확인해 주세요.'})[response.status]||'서버에 연결할 수 없습니다.';
      return;
    }
    data=await response.json();
    if(body?.op==='testerAdd') el('testerForm').reset();
    render();
    if(body && body.op!=='login') statusText.textContent='저장했습니다.';
  } catch { statusText.textContent='연결을 확인한 후 다시 시도해 주세요.'; }
  finally { working=false; for(const key of segmentKeys) el(key).disabled=false; }
}
el('login').onsubmit=e=>{e.preventDefault();if(working)return;token=el('key').value.trim();el('key').value='';request({op:'login'});};
el('links').onsubmit=e=>{e.preventDefault();request({op:'links',revision:data.revision,ios:el('ios').value,android:el('android').value});};
el('edit').onsubmit=e=>{
  e.preventDefault();
  request({op:'author',story:story.value,revision:data.revision,author:author.value ?
    {id:author.value==='new'?null:author.value,name:el('name').value,bio:el('bio').value}:null});
};
story.onchange=select;author.onchange=profile;
for(const [id,src] of [['copyProfile','profile'],['copyDm','dm'],['copyIntro','dm_intro_ja'],['copyRyta','dm_ryta_ja'],['copyLab','dm_lab_ja'],['copyBell','dm_bell_ja']]){
  el(id)?.addEventListener('click',async()=>{
    const url=location.origin+'/download?src='+src;
    try {await navigator.clipboard.writeText(url);statusText.textContent=url+' 복사 완료';}
    catch {statusText.textContent=url;}
  });
}
el('downloadSource').oninput=updateShare;
el('copy').onclick=async()=>{
  try {await navigator.clipboard.writeText(el('share').textContent);statusText.textContent='공유 주소를 복사했습니다.';}
  catch{statusText.textContent=el('share').textContent;}
};
el('refresh').onclick=el('period').onchange=()=>{
  if(dirty&&!confirm('저장하지 않은 변경 사항을 취소하고 새로고침할까요?')){el('period').value=data.metrics.days;return;}
  request();
};
for (const form of [el('links'),el('edit')]) form.oninput=()=>{dirty=true;};
el('exit').onclick=()=>{
  if(window.unsavedStory?.()&&!confirm('저장하지 않은 수정을 버리고 로그아웃할까요?'))return;
  window.unsavedStory=null;
  fetch('/api/store?action=admin',{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:'{"op":"logout"}',keepalive:true}).catch(()=>{});
  token='';location.reload();
};
el('csv').onclick=()=>{
  const rows=[['날짜','방문','조회'],...series().map(r=>[date(r.day),r.visitors,r.views]),[]];
  rows.push(['앱 분석',...segmentKeys.map(key=>el(key).selectedOptions[0].textContent)]);
  for(const id of ['platformTable','paidWorks','paidDays','appDaily','pathTable','retention','rolling','access','conversion','progress','readerProgress','funnel','transfers','storeSources','downloadSources'])for(const row of el(id).querySelectorAll('tr')) rows.push(Array.from(row.cells,c=>c.textContent));
  rows.push([],['항목','대상','집계'],...data.metrics.totals.map(r=>[r.kind,r.item,r.n]));
  const content=rows.map(r=>r.map(v=>'"'+String(v).replaceAll('"','""')+'"').join(',')).join('\r\n');
  const a=node('a');a.href=URL.createObjectURL(new Blob(['\uFEFF',content],{type:'text/csv;charset=utf-8'}));
  a.download='munjangsai-'+date(data.metrics.day)+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000);
};

setInterval(()=>{
  if(!data || !token || working || dirty || document.hidden || !['works','overview','logs','downloads','analytics'].includes(active)) return;
  request();
},60000);
