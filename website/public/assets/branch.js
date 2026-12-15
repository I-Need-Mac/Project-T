// A neighbourhood keeps large manuscripts legible. The full graph is laid
// out in breadth-first columns and only visible blocks are mounted.
const width=246, stride=326;
function tag(name,cls,text){
  const n=document.createElement(name);
  n.className=cls;
  if(text!=null)n.textContent=text;
  return n;
}
export function layout(nodes,key,whole){
  const index=new Map(nodes.map(n=>[n.key,n])),levels=new Map(),seen=new Set();
  const incoming=new Map();
  for(const n of nodes)for(const e of n.edges){
    if(!incoming.has(e.to))incoming.set(e.to,new Set());
    incoming.get(e.to).add(n.key);
  }
  function put(k,col){
    if(!index.has(k)||seen.has(k))return;
    seen.add(k);
    if(!levels.has(col))levels.set(col,[]);
    const node=index.get(k);
    levels.get(col).push({...node,h:103+node.edges.length*34});
  }
  function walk(root,max){
    put(root,0);
    for(let i=0;i<max&&levels.has(i);i++)
      for(const n of levels.get(i))for(const e of n.edges)put(e.to,i+1);
  }
  if(whole){
    walk(nodes[0].key,nodes.length);
    for(const n of nodes)if(!seen.has(n.key))put(n.key,0);
  }else{
    walk(key,3);
    for(const k of incoming.get(key)||[])put(k,-1);
  }
  const blocks=new Map();
  for(const [col,rows] of levels){
    let y=-rows.reduce((sum,n)=>sum+n.h+26,0)/2+13;
    for(const n of rows){
      blocks.set(n.key,{...n,x:col*stride,y});
      y+=n.h+26;
    }
  }
  return blocks;
}
export function branchMap(host,{nodes,key,open,connect,scope}){
  host.replaceChildren();
  const toolbar=tag('div','branchTools'),stage=tag('div','branchStage'),plane=tag('div','branchPlane');
  const note=tag('span','branchHint'),percent=tag('span','zoomText');
  let whole=host.dataset.scope===scope&&host.dataset.whole==='true',scale=1,x=0,y=0,blocks,drag,wire;
  host.dataset.scope=scope;
  const ns='http://www.w3.org/2000/svg';
  const svg=document.createElementNS(ns,'svg');
  const storage='branch-v1-'+scope;
  let positions={};
  try{positions=JSON.parse(localStorage.getItem(storage))||{};}catch{}
  function button(label,action){
    const b=tag('button','',label);
    b.onclick=action;toolbar.append(b);return b;
  }
  const toggle=button('전체 지도',()=>{whole=!whole;reset();});
  button('−',()=>zoom(1/1.2));
  toolbar.append(percent);
  button('＋',()=>zoom(1.2));
  button('선택 위치',()=>center(key));
  button('자동 정렬',()=>{positions={};remember();reset();});
  toolbar.append(note);
  stage.append(plane);host.append(toolbar,stage);
  function remember(){try{localStorage.setItem(storage,JSON.stringify(positions));}catch{}}
  function reset(){
    wire=null;
    host.dataset.whole=String(whole);
    toggle.textContent=whole?'주변 분기':'전체 지도';
    blocks=layout(nodes,key,whole);
    for(const b of blocks.values()){
      const pos=positions[(whole?'all':key)+'/'+b.key];
      if(Array.isArray(pos)&&pos.every(Number.isFinite))[b.x,b.y]=pos;
    }
    scale=whole ? .55 : Math.max(.62,Math.min(.96,stage.clientWidth/960));
    center(key);
  }
  function center(k){
    const b=blocks.get(k);
    if(!b)return;
    const first=b.x===0&&![...blocks.values()].some(n=>n.x<0);
    x=stage.clientWidth*(whole ? .5 : first ? .15 : .43)-(b.x+width/2)*scale;
    if(stage.clientWidth<600)x=stage.clientWidth/2-(b.x+width/2)*scale;
    y=stage.clientHeight/2-(b.y+b.h/2)*scale;
    paint();
  }
  function zoom(by,cx=stage.clientWidth/2,cy=stage.clientHeight/2){
    const old=scale;
    scale=Math.min(1.65,Math.max(.12,scale*by));
    x=cx-(cx-x)*scale/old;y=cy-(cy-y)*scale/old;paint();
  }
  function paint(){
    percent.textContent=Math.round(scale*100)+'%';
    note.textContent=wire?'도착 블록을 누르세요 · 빈 곳을 눌러 취소':blocks.size+' / '+nodes.length+' 블록 · 배경 이동 / 제목 드래그';
    plane.style.transform='translate('+x+'px,'+y+'px) scale('+scale+')';
    plane.classList.toggle('wiring',!!wire);
    stage.style.backgroundPosition=x+'px '+y+'px';
    const visible=new Set();
    for(const b of blocks.values())if(x+(b.x+width)*scale>=-100&&x+b.x*scale<stage.clientWidth+100&&y+(b.y+b.h)*scale>=-100&&y+b.y*scale<stage.clientHeight+100)visible.add(b.key);
    svg.replaceChildren();
    plane.replaceChildren(svg);
    for(const b of blocks.values()){
      b.edges.forEach((edge,i)=>{
        const dest=blocks.get(edge.to);
        if(!dest||(!visible.has(b.key)&&!visible.has(edge.to)))return;
        const sx=b.x+width,sy=b.y+112+i*34,tx=dest.x,ty=dest.y+20;
        const bend=Math.max(34,(tx-sx)/2);
        const path=document.createElementNS(ns,'path');
        const top=Math.min(b.y,dest.y)-14;
        const d=tx>sx?'C '+(sx+bend)+' '+sy+' '+(tx-bend)+' '+ty+' '+tx+' '+ty:
          'C '+(sx+48)+' '+sy+' '+(sx+48)+' '+top+' '+sx+' '+top+' L '+tx+' '+top+' C '+(tx-40)+' '+top+' '+(tx-40)+' '+ty+' '+tx+' '+ty;
        path.setAttribute('d','M '+sx+' '+sy+' '+d+' m -7 -4 l 7 4 -7 4');
        path.setAttribute('class',b.key===key||edge.to===key?'hot':'');
        svg.append(path);
      });
      if(!visible.has(b.key))continue;
      const card=tag('div','branchCard'+(b.ending?' last':'')+(b.key===key?' chosen':''));
      card.dataset.block=b.key;
      card.style.transform='translate('+b.x+'px,'+b.y+'px)';
      const head=tag('div','branchHead',b.key);
      head.append(tag('span','', (b.changed?'● ':'')+(b.ending?'결말':b.key===nodes[0].key?'시작':'장면')));
      const body=tag('button','branchBody',b.label||'본문 없음');
      body.title=b.label;
      body.onclick=()=>{
        if(wire){const e=wire;wire=null;paint();connect(e,b.key);}
        else open(b.key);
      };
      card.append(head,body);
      b.edges.forEach((e,i)=>{
        const line=tag('div','branchLine');
        const caption=(e.condition?'◇ ':'')+(e.weight!==100?e.weight+'% · ':'')+e.text;
        const link=tag('button','branchLink',caption||'연결되지 않음');
        link.title=[e.condition,caption,'→ '+e.to].filter(Boolean).join('\n');
        link.onclick=()=>{if(e.to)open(e.to);};
        line.append(link);
        if(connect&&b.key===key){
          const port=tag('button','branchPort',wire?.slot===e.slot?'×':'●');
          port.title='목적지 변경 · 도착 블록까지 끌거나 누른 뒤 선택';
          port.onpointerdown=event=>{
            if(event.button!==0)return;
            event.stopPropagation();
            const initial=port.getBoundingClientRect();
            const curve=document.createElementNS(ns,'path');
            curve.setAttribute('class','pendingWire');
            let moved=false,hover;
            port.setPointerCapture(event.pointerId);
            port.onpointermove=e=>{
              if(!port.hasPointerCapture(e.pointerId))return;
              if(!moved&&Math.hypot(e.clientX-event.clientX,e.clientY-event.clientY)<5)return;
              moved=true;
              const r=stage.getBoundingClientRect();
              const sx=(initial.right-r.left-x)/scale,sy=(initial.top+initial.height/2-r.top-y)/scale;
              const tx=(e.clientX-r.left-x)/scale,ty=(e.clientY-r.top-y)/scale;
              curve.setAttribute('d','M '+sx+' '+sy+' C '+(sx+55)+' '+sy+' '+(tx-55)+' '+ty+' '+tx+' '+ty);
              svg.append(curve);
              hover?.classList.remove('dropHere');
              hover=document.elementFromPoint(e.clientX,e.clientY)?.closest('[data-block]');
              if(hover&&plane.contains(hover))hover.classList.add('dropHere');
            };
            port.onpointerup=port.onpointercancel=e=>{
              curve.remove();
              hover?.classList.remove('dropHere');
              if(!moved)return;
              port.onclick=null;
              wire=null;
              const target=hover&&plane.contains(hover)&&hover.dataset.block;
              paint();
              if(target&&e.type==='pointerup')connect(b.edges[i],target);
            };
          };
          port.onclick=()=>{wire=wire?.slot===e.slot?null:e;paint();};
          line.append(port);
        }
        card.append(line);
      });
      plane.append(card);
    }
  }
  stage.onpointerdown=e=>{
    if(e.target.closest('button')||e.button!==0)return;
    const b=blocks.get(e.target.closest('[data-block]')?.dataset.block);
    drag={b,px:e.clientX,py:e.clientY,x:b?b.x:x,y:b?b.y:y};
    stage.setPointerCapture(e.pointerId);
    if(wire){wire=null;paint();}
  };
  stage.onpointermove=e=>{
    if(!drag||!stage.hasPointerCapture(e.pointerId))return;
    const dx=e.clientX-drag.px,dy=e.clientY-drag.py;
    if(drag.b){drag.b.x=drag.x+dx/scale;drag.b.y=drag.y+dy/scale;}
    else{x=drag.x+dx;y=drag.y+dy;}
    paint();
  };
  stage.onpointerup=stage.onpointercancel=()=>{
    const b=drag?.b;
    if(b){positions[(whole?'all':key)+'/'+b.key]=[b.x,b.y];remember();}
    drag=null;
  };
  stage.onwheel=e=>{
    e.preventDefault();
    const r=stage.getBoundingClientRect();
    zoom(Math.exp(-e.deltaY*.0015),e.clientX-r.left,e.clientY-r.top);
  };
  reset();
}
