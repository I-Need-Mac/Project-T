// Layout always includes the complete manuscript, even disconnected components.
const spacing=92, rowGap=112;
const caption=e=>(e.condition?'◇ ':'')+(e.weight!==100?e.weight+'% · ':'')+(e.text||'연결되지 않음');
const prose=n=>n.values?[n.values.title,n.values.text].filter(Boolean).join('\n'):n.label||'본문 없음';
const textWidths=new Map();
let context;
function glyph(char){
  if(!textWidths.has(char)){
    if(typeof document==='undefined')return char.charCodeAt(0)>255?16:9;
    if(!context){
      context=document.createElement('canvas').getContext('2d');
      context.font='16px system-ui';
    }
    textWidths.set(char,context.measureText(char).width);
  }
  return textWidths.get(char);
}
// Wrap without mounting off-screen DOM. Keep paragraph breaks and bound
// manuscript previews so one very long passage cannot dominate a level.
function wrap(text,limit,maxLines=Infinity){
  const lines=[];
  let line='',size=0;
  for(const char of text.trim().replaceAll('\r','').replaceAll('\t',' ')){
    const next=char==='\n'?0:glyph(char);
    if(char==='\n'||size+next>limit){
      lines.push(line.trimEnd());
      if(lines.length===maxLines){
        lines[maxLines-1]=lines[maxLines-1].slice(0,-2)+'…';
        return lines;
      }
      line='';size=0;
      if(char==='\n'||char===' ')continue;
    }
    line+=char;size+=next;
  }
  lines.push(line);
  return lines;
}
function dimensions(n){
  const text=prose(n),choices=n.edges.map(caption);
  const length=Math.max(text.length,...choices.map(t=>t.length*2));
  const w=Math.max(336,Math.min(472,320+Math.ceil(length/32)*24),n.edges.length*36+32);
  const body=wrap(text,w-52,10);
  const labels=choices.map(t=>wrap(t,w-80));
  const h=44+36+body.length*27+labels.reduce((sum,c)=>sum+22+c.length*23,0)+(labels.length?34:0);
  return {w,h,body,labels,measuredText:text};
}
const outlet=(b,i)=>b.x+b.w*(i+.5)/b.edges.length;
const inlet=b=>b.x+b.w/2;
function tag(name,cls,text){
  const n=document.createElement(name);
  n.className=cls;
  if(text!=null)n.textContent=text;
  return n;
}
export function layout(nodes){
  const index=new Map(nodes.map(n=>[n.key,n])),levels=new Map(),seen=new Set();
  function put(k,col){
    if(!index.has(k)||seen.has(k))return;
    seen.add(k);
    if(!levels.has(col))levels.set(col,[]);
    const node=index.get(k);
    levels.get(col).push({...node,...dimensions(node)});
  }
  for(const root of nodes){
    if(seen.has(root.key))continue;
    const queue=[[root.key,0]];
    put(root.key,0);
    for(const [k,col] of queue){
      for(const e of index.get(k).edges){
        if(seen.has(e.to)||!index.has(e.to))continue;
        put(e.to,col+1);
        queue.push([e.to,col+1]);
      }
    }
  }
  const blocks=new Map();
  let y=0;
  for(const row of levels.values()){
    const bottom=y+Math.max(...row.map(n=>n.h));
    let x=-(row.reduce((sum,n)=>sum+n.w+spacing,0)-spacing)/2;
    for(const n of row){
      blocks.set(n.key,{...n,x,y,bottom});
      x+=n.w+spacing;
    }
    y=bottom+rowGap+Math.min(88,Math.max(...row.map(n=>n.edges.length))*8);
  }
  return blocks;
}
// Keep straight runs between tangent points, even for closely spaced ports.
export function connector(b,i,tx,ty,dest){
  const sx=outlet(b,i),sy=b.y+b.h;
  const gap=ty-sy;
  if(Math.abs(sx-tx)<1&&(gap>0||!dest))return `M ${sx} ${sy} V ${ty}`;
  const points=[[sx,sy]];
  if(gap>=36){
    const start=dest&&b.bottom<ty-36?Math.max(sy,b.bottom):sy;
    const lane=(i-(b.edges.length-1)/2)*(tx<sx?14:-14);
    const mid=Math.min(ty-18,Math.max(start+18,(start+ty)/2+lane));
    points.push([sx,mid],[tx,mid]);
  }else if(!dest){
    points.push([sx,sy+28],[tx,sy+28]);
  }else{
    const right=b.x+b.w,otherRight=dest.x+dest.w;
    const via=dest.x-right>=40?right+spacing/2:b.x-otherRight>=40?b.x-spacing/2:
      tx<sx?Math.min(b.x,dest.x)-38:Math.max(right,otherRight)+38;
    const pad=30+Math.min(i,4)*6;
    const floor=Math.max(sy,b.bottom??sy);
    points.push([sx,floor+pad],[via,floor+pad],[via,ty-pad],[tx,ty-pad]);
  }
  points.push([tx,ty]);
  let d=`M ${sx} ${sy}`;
  for(let j=1;j<points.length-1;j++){
    const [ax,ay]=points[j-1],[x,y]=points[j],[cx,cy]=points[j+1];
    const r=Math.min(9,Math.hypot(x-ax,y-ay)/3,Math.hypot(cx-x,cy-y)/3);
    const turn=(x-ax)*(cy-y)-(y-ay)*(cx-x);
    if(!turn)continue;
    const startX=x+Math.sign(ax-x)*r,startY=y+Math.sign(ay-y)*r;
    const endX=x+Math.sign(cx-x)*r,endY=y+Math.sign(cy-y)*r;
    d+=ax===x?` V ${startY}`:` H ${startX}`;
    d+=` A ${r} ${r} 0 0 ${turn>0?1:0} ${endX} ${endY}`;
  }
  return d+` V ${ty}`;
}

// Index by horizontal strips, retaining connections that cross the view
// even when both of their endpoints are outside it.
export function spatialIndex(blocks){
  const strips=new Map(),long=new Set();
  function add(entry){
    const start=Math.floor(entry.top/512),end=Math.floor(entry.bottom/512);
    if(end-start>64){long.add(entry);return;}
    for(let col=start;col<=end;col++){
      if(!strips.has(col))strips.set(col,[]);
      strips.get(col).push(entry);
    }
  }
  for(const b of blocks.values()){
    add({b,left:b.x,right:b.x+b.w,top:b.y,bottom:b.y+b.h});
    b.edges.forEach((edge,i)=>{
      const dest=blocks.get(edge.to);
      if(!dest)return;
      const sx=outlet(b,i),tx=inlet(dest),sy=b.y+b.h,back=dest.y-sy<36;
      add({b,dest,i,left:back?Math.min(b.x,dest.x)-spacing:Math.min(sx,tx)-6,
        right:back?Math.max(b.x+b.w,dest.x+dest.w)+spacing:Math.max(sx,tx)+6,
        top:back?Math.min(sy,dest.y)-56:sy,
        bottom:back?Math.max(b.bottom,sy,dest.y)+56:dest.y});
    });
  }
  return (left,top,right,bottom)=>{
    const result=new Set();
    function check(e){
      if(e.right>=left&&e.left<=right&&e.bottom>=top&&e.top<=bottom)result.add(e);
    }
    for(let col=Math.floor(top/512);col<=Math.floor(bottom/512);col++)strips.get(col)?.forEach(check);
    long.forEach(check);
    return result;
  };
}
const boards=new WeakMap();
export function focusBlock(host,key){boards.get(host)?.focus(key);}
export function guideBoard(host){return boards.get(host)?.guide();}
export function boardCommand(host,action){boards.get(host)?.command(action);}
export function branchMap(host,options){
  const previous=boards.get(host);
  if(previous?.scope===options.scope&&host.contains(previous.stage))return previous.update(options);
  previous?.dispose();
  let {nodes,key,open,connect,scope}=options;
  host.replaceChildren();
  const toolbar=tag('div','branchTools'),stage=tag('div','branchStage'),plane=tag('div','branchPlane');
  const note=tag('span','branchHint'),percent=tag('span','zoomText');
  let scale=1,x=0,y=0,blocks,drag,wire,query,frame=0,overview=false;
  const cards=new Map(),paths=new Map();
  const ns='http://www.w3.org/2000/svg';
  const svg=document.createElementNS(ns,'svg');
  const storage='branch-vertical-v1-'+scope;
  let positions={};
  try{positions=JSON.parse(localStorage.getItem(storage))||{};}catch{}
  function button(label,action){
    const b=tag('button','',label);
    b.onclick=action;toolbar.append(b);return b;
  }
  button('전체 맞춤',fit);
  button('−',()=>zoom(1/1.2));
  toolbar.append(percent);
  button('＋',()=>zoom(1.2));
  button('선택 위치',()=>{scale=Math.max(.8,scale);center(key);});
  const stack=options.stack;
  function place(next){positions={...next};remember();reset(true);}
  button('자동 정렬',()=>{
    if(Object.keys(positions).length)stack?.record(place,{...positions},{});
    positions={};remember();reset();
  });
  if(stack){
    button('실행 취소',()=>stack.step()).title='Ctrl/⌘ + Z';
    button('다시 실행',()=>stack.step(true)).title='Ctrl/⌘ + Shift + Z';
    button('검색',options.find).title='Ctrl/⌘ + F';
    button('단축키',options.help).title='Ctrl/⌘ + /';
  }
  toolbar.append(note);
  const miniature=tag('canvas','branchMini');
  plane.append(svg);
  stage.append(plane,miniature);host.append(toolbar,stage);
  function remember(){try{localStorage.setItem(storage,JSON.stringify(positions));}catch{}}
  function reindex(){
    query=spatialIndex(blocks);
    for(const path of paths.values())path.remove();
    paths.clear();
  }
  function reset(keep=false,fixed=false){
    const anchor=keep&&blocks?.get(key);
    wire=null;
    blocks=layout(nodes);
    for(const b of blocks.values()){
      const pos=positions['all/'+b.key];
      if(Array.isArray(pos)&&pos.length===2&&pos.every(Number.isFinite)){[b.x,b.y]=pos;b.bottom=b.y+b.h;}
    }
    reindex();
    for(const card of cards.values())card.remove();
    cards.clear();
    if(fixed){paint();return;}
    if(anchor&&blocks.has(key)){
      x+=(inlet(anchor)-inlet(blocks.get(key)))*scale;
      y+=(anchor.y-blocks.get(key).y)*scale;
      paint();return;
    }
    const first=blocks.get(key);
    const next=first?.edges.map(e=>blocks.get(e.to)).filter(b=>b&&b.y>first.y)||[];
    const extent=Math.max(1,...next.map(b=>b.y+b.h-first.y+74));
    const readable=Math.max(.65,Math.min(.96,stage.clientHeight/extent));
    scale=Math.max(.42,Math.min(readable,(stage.clientWidth-32)/472));
    center(key);
  }
  function update(next){
    const old=key;
    ({key,open,connect}=next);
    wire=null;
    if(next.nodes.length!==nodes.length||next.nodes.some(n=>{
      const b=blocks.get(n.key);
      return !b||b.measuredText!==prose(n)||b.edges.length!==n.edges.length||
        b.edges.some((edge,i)=>caption(edge)!==caption(n.edges[i]));
    })){
      nodes=next.nodes;reset(true);return;
    }
    let reroute=false;
    nodes=next.nodes;
    for(const n of nodes){
      const b=blocks.get(n.key);
      if(b.edges.some((e,i)=>e.to!==n.edges[i].to))reroute=true;
      if(b.key===old||b.key===key||b.label!==n.label||b.changed!==n.changed||
          (cards.has(n.key)&&JSON.stringify(b.edges)!==JSON.stringify(n.edges))){
        cards.get(n.key)?.remove();cards.delete(n.key);
      }
      Object.assign(b,n);
    }
    if(reroute)reindex();
    const b=blocks.get(key);
    if(old!==key&&overview){scale=.85;center(key);return;}
    if(old!==key&&b&&(x+b.x*scale<0||x+(b.x+b.w)*scale>stage.clientWidth||
        y+b.y*scale<0||y+(b.y+b.h)*scale>stage.clientHeight))center(key);
    else paint();
  }
  function fit(){
    let l=Infinity,r=-Infinity,t=Infinity,b=-Infinity;
    for(const n of blocks.values()){
      l=Math.min(l,n.x);r=Math.max(r,n.x+n.w);t=Math.min(t,n.y);b=Math.max(b,n.y+n.h);
    }
    scale=Math.min(1,(stage.clientWidth-32)/(r-l),(stage.clientHeight-32)/(b-t));
    x=(stage.clientWidth-(l+r)*scale)/2;y=(stage.clientHeight-(t+b)*scale)/2;
    paint();
  }
  function center(k){
    const b=blocks.get(k);
    if(!b)return;
    x=stage.clientWidth/2-inlet(b)*scale;
    y=(k===nodes[0].key?42:Math.max(32,(stage.clientHeight-b.h*scale)*.38))-b.y*scale;
    paint();
  }
  function zoom(by,cx=stage.clientWidth/2,cy=stage.clientHeight/2){
    const old=scale;
    scale=Math.min(1.65,Math.max(.001,scale*by));
    x=cx-(cx-x)*scale/old;y=cy-(cy-y)*scale/old;schedule();
  }
  function schedule(){
    if(!frame)frame=requestAnimationFrame(paint);
  }
  function paint(){
    if(frame)cancelAnimationFrame(frame);
    frame=0;
    const w=stage.clientWidth,h=stage.clientHeight;
    if(!w||!h)return;
    const visible=query((-x-80)/scale,(-y-80)/scale,(w-x+80)/scale,(h-y+80)/scale);
    percent.textContent=Number((scale*100).toFixed(1))+'%';
    overview=scale<.26;
    note.textContent=wire?'도착 블록을 누르세요 · 빈 곳을 눌러 취소':blocks.size+' 블록 · '+(overview?'블록을 눌러 확대':'배경 이동 / 제목 드래그');
    plane.hidden=overview;miniature.hidden=!overview;
    plane.style.transform='translate('+x+'px,'+y+'px) scale('+scale+')';
    plane.classList.toggle('wiring',!!wire);
    stage.style.backgroundPosition=x+'px '+y+'px';
    const active=new Set(),lines=new Set();
    let ctx;
    if(overview){
      const ratio=Math.min(2,devicePixelRatio);
      miniature.width=w*ratio;miniature.height=h*ratio;
      ctx=miniature.getContext('2d');
      ctx.setTransform(scale*ratio,0,0,scale*ratio,x*ratio,y*ratio);
      ctx.lineWidth=.7/scale;ctx.strokeStyle='#74614d55';
    }
    for(const entry of visible){
      const {b,dest,i}=entry;
      if(!dest){active.add(b);continue;}
      const hot=b.key===key||dest.key===key;
      if(!entry.d||drag?.b===b||drag?.b===dest)entry.d=connector(b,i,inlet(dest),dest.y,dest)+' m -5 -8 l 5 8 5 -8';
      if(ctx){
        entry.path??=new Path2D(entry.d);
        ctx.stroke(entry.path);
        continue;
      }
      lines.add(entry);
      let path=paths.get(entry);
      if(!path){
        path=document.createElementNS(ns,'path');paths.set(entry,path);svg.append(path);
      }
      if(path.getAttribute('d')!==entry.d)path.setAttribute('d',entry.d);
      path.classList.toggle('hot',hot);
    }
    for(const [entry,path] of paths)if(!lines.has(entry)){path.remove();paths.delete(entry);}
    if(drag?.b)active.add(drag.b);
    for(const [k,card] of cards)if(ctx||!active.has(blocks.get(k))){card.remove();cards.delete(k);}
    for(const b of active){
      if(ctx){
        ctx.fillStyle=b.key===key?'#8d2735':b.ending?'#347765':'#b9a88b';
        ctx.fillRect(b.x,b.y,b.w,b.h);
        continue;
      }
      const existing=cards.get(b.key);
      if(existing){
        if(drag?.b===b)existing.style.transform='translate('+b.x+'px,'+b.y+'px)';
        continue;
      }
      const card=tag('div','branchCard'+(b.ending?' last':'')+(b.key===key?' chosen':''));
      card.dataset.block=b.key;
      card.style.width=b.w+'px';
      card.style.transform='translate('+b.x+'px,'+b.y+'px)';
      const head=tag('div','branchHead',b.key);
      head.append(tag('span','', (b.changed?'● ':'')+(b.ending?'결말':b.key===nodes[0].key?'시작':'장면')));
      const body=tag('button','branchBody',b.body.join('\n'));
      body.title=prose(b);
      body.onclick=()=>{
        if(wire){const e=wire;wire=null;cards.get(key)?.remove();cards.delete(key);paint();connect(e,b.key);}
        else open(b.key);
      };
      card.append(head,body);
      const ports=tag('div','branchPorts');
      b.edges.forEach((e,i)=>{
        const line=tag('div','branchLine');
        const link=tag('button','branchLink',b.labels[i].join('\n'));
        link.title=[e.condition,caption(e),'→ '+e.to].filter(Boolean).join('\n');
        line.append(tag('span','branchNumber',i+1));
        link.onclick=()=>{if(e.to)open(e.to);};
        line.append(link);
        if(connect&&b.key===key){
          const port=tag('button','branchPort',wire?.slot===e.slot?'×':String(i+1));
          port.title='목적지 변경 · 도착 블록까지 끌거나 누른 뒤 선택';
          port.onpointerdown=event=>{
            if(event.button!==0)return;
            event.stopPropagation();
            const curve=document.createElementNS(ns,'path');
            curve.setAttribute('class','pendingWire');
            let moved=false,hover;
            port.setPointerCapture(event.pointerId);
            port.onpointermove=e=>{
              if(!port.hasPointerCapture(e.pointerId))return;
              if(!moved&&Math.hypot(e.clientX-event.clientX,e.clientY-event.clientY)<5)return;
              moved=true;
              const r=stage.getBoundingClientRect();
              const tx=(e.clientX-r.left-x)/scale,ty=(e.clientY-r.top-y)/scale;
              hover?.classList.remove('dropHere');
              hover=document.elementFromPoint(e.clientX,e.clientY)?.closest('[data-block]');
              const dest=hover&&plane.contains(hover)&&blocks.get(hover.dataset.block);
              if(dest)hover.classList.add('dropHere');
              curve.setAttribute('d',dest?connector(b,i,inlet(dest),dest.y,dest):connector(b,i,tx,ty));
              svg.append(curve);
            };
            port.onpointerup=port.onpointercancel=e=>{
              curve.remove();
              hover?.classList.remove('dropHere');
              if(!moved)return;
              cards.delete(b.key);card.remove();
              wire=null;
              const target=hover&&plane.contains(hover)&&hover.dataset.block;
              paint();
              if(target&&e.type==='pointerup')connect(b.edges[i],target);
            };
          };
          port.onclick=()=>{cards.delete(b.key);card.remove();wire=wire?.slot===e.slot?null:e;paint();};
          ports.append(port);
        }else ports.append(tag('span','branchSocket',i+1));
        card.append(line);
      });
      if(b.edges.length)card.append(ports);
      cards.set(b.key,card);plane.append(card);
    }
  }
  function cancelWire(){
    if(wire){wire=null;cards.get(key)?.remove();cards.delete(key);paint();}
  }
  function command(action){
    if(action==='cancel')return cancelWire();
    if(action==='fit')fit();
    if(action==='center'){scale=Math.max(.8,scale);center(key);}
    if(action==='in'||action==='out')zoom(action==='in'?1.2:1/1.2);
    stage.tabIndex=-1;
    stage.focus({preventScroll:true});
    stage.scrollIntoView({block:'nearest'});
  }
  stage.onpointerdown=e=>{
    if(e.target.closest('button')||e.button!==0)return;
    const b=blocks.get(e.target.closest('[data-block]')?.dataset.block);
    drag={b,px:e.clientX,py:e.clientY,x:b?b.x:x,y:b?b.y:y};
    stage.setPointerCapture(e.pointerId);
    cancelWire();
  };
  stage.onpointermove=e=>{
    if(!drag||!stage.hasPointerCapture(e.pointerId))return;
    const dx=e.clientX-drag.px,dy=e.clientY-drag.py;
    if(drag.b){drag.b.x=drag.x+dx/scale;drag.b.y=drag.y+dy/scale;}
    else{x=drag.x+dx;y=drag.y+dy;}
    schedule();
  };
  stage.onpointerup=stage.onpointercancel=e=>{
    if(overview&&drag&&e.type==='pointerup'&&Math.hypot(e.clientX-drag.px,e.clientY-drag.py)<5){
      const r=stage.getBoundingClientRect();
      magnify((e.clientX-r.left-x)/scale,(e.clientY-r.top-y)/scale);
    }
    const b=drag?.b;
    if(b){
      b.bottom=b.y+b.h;
      if(b.x!==drag.x||b.y!==drag.y){
        const slot='all/'+b.key;
        stack?.record(pos=>{
          if(pos)positions[slot]=pos;else delete positions[slot];
          remember();reset(false,true);
        },positions[slot],[b.x,b.y]);
        positions[slot]=[b.x,b.y];remember();
      }
      const card=cards.get(b.key);
      if(card)card.style.transform='translate('+b.x+'px,'+b.y+'px)';
      reindex();schedule();
    }
    drag=null;
  };
  stage.onwheel=e=>{
    e.preventDefault();
    const r=stage.getBoundingClientRect();
    zoom(Math.exp(-e.deltaY*.0015),e.clientX-r.left,e.clientY-r.top);
  };
  function magnify(px,py){
    const hit=[...query(px,py,px,py)].find(n=>!n.dest);
    scale=.85;
    if(hit)center(hit.b.key);
    else{x=stage.clientWidth/2-px*scale;y=stage.clientHeight/2-py*scale;paint();}
  };
  const observer=new ResizeObserver(()=>{
    if(!host.isConnected){observer.disconnect();return;}
    schedule();
  });
  observer.observe(stage);
  function guide(){
    const saved={x,y,scale};
    const selected=blocks.get(key);
    return {
      has(selector){
        return selected&&(selector.endsWith('.branchBody')||selected.edges.length>0);
      },
      focus(selector){
        scale=Math.min(1,(stage.clientWidth-24)/selected.w);
        center(key);
        const target=stage.querySelector(selector);
        if(!target)return;
        const rect=target.getBoundingClientRect(),bounds=stage.getBoundingClientRect();
        y+=bounds.top+(bounds.height-rect.height)/2-rect.top;
        paint();
        return target;
      },
      restore(){({x,y,scale}=saved);paint();}
    };
  }
  boards.set(host,{scope,stage,update,command,guide,focus(k){scale=Math.max(.8,scale);center(k);},dispose(){observer.disconnect();cancelAnimationFrame(frame);}});
  reset();
}
