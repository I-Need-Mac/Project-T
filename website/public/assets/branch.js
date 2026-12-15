// Layout always includes the complete manuscript, even disconnected components.
const width=246, stride=326;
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
    levels.get(col).push({...node,h:103+node.edges.length*34});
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
  for(const [col,rows] of levels){
    let y=-rows.reduce((sum,n)=>sum+n.h+26,0)/2+13;
    for(const n of rows){
      blocks.set(n.key,{...n,x:col*stride,y});
      y+=n.h+26;
    }
  }
  return blocks;
}
// Keep straight runs between tangent points, even for closely spaced ports.
export function connector(b,i,tx,ty,dest){
  const sx=b.x+width,sy=b.y+112+i*34;
  const gap=tx-sx;
  if(gap>0&&(sy===ty||(dest&&Math.abs(sy-ty)<=7)))return `M ${sx} ${sy} H ${tx}`;
  const points=[[sx,sy]];
  if(gap>=24){
    const lane=(i-(b.edges.length-1)/2)*(ty<sy?12:-12);
    const mid=sx+gap/2+Math.sign(lane)*Math.min(Math.abs(lane),gap/2-12);
    points.push([mid,sy],[mid,ty]);
  }else if(!dest){
    points.push([sx+24,sy],[sx+24,ty]);
  }else{
    // Return paths use the gutter between rows, or skirt the nearer edge.
    const bottom=b.y+b.h,otherBottom=dest.y+dest.h;
    const above=Math.min(b.y,dest.y)-13,below=Math.max(bottom,otherBottom)+13;
    const via=dest.y-bottom>=24 ? bottom+13 : b.y-otherBottom>=24 ? b.y-13 :
      sy+ty<above+below ? above : below;
    const pad=22+Math.min(i,4)*4;
    points.push([sx+pad,sy],[sx+pad,via],[tx-pad,via],[tx-pad,ty]);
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
  return d+` H ${tx}`;
}

// Index by horizontal strips, retaining connections that cross the view
// even when both of their endpoints are outside it.
export function spatialIndex(blocks){
  const strips=new Map(),long=new Set();
  function add(entry){
    const start=Math.floor(entry.left/512),end=Math.floor(entry.right/512);
    if(end-start>64){long.add(entry);return;}
    for(let col=start;col<=end;col++){
      if(!strips.has(col))strips.set(col,[]);
      strips.get(col).push(entry);
    }
  }
  for(const b of blocks.values()){
    add({b,left:b.x,right:b.x+width,top:b.y,bottom:b.y+b.h});
    b.edges.forEach((edge,i)=>{
      const dest=blocks.get(edge.to);
      if(!dest)return;
      const sx=b.x+width,tx=dest.x,back=tx-sx<24;
      add({b,dest,i,left:Math.min(sx,tx)-(back?40:0),right:Math.max(sx,tx)+(back?40:0),
        top:back?Math.min(b.y,dest.y)-14:Math.min(b.y+112+i*34,dest.y+20)-5,
        bottom:back?Math.max(b.y+b.h,dest.y+dest.h)+14:Math.max(b.y+112+i*34,dest.y+20)+5});
    });
  }
  return (left,top,right,bottom)=>{
    const result=new Set();
    function check(e){
      if(e.right>=left&&e.left<=right&&e.bottom>=top&&e.top<=bottom)result.add(e);
    }
    for(let col=Math.floor(left/512);col<=Math.floor(right/512);col++)strips.get(col)?.forEach(check);
    long.forEach(check);
    return result;
  };
}
const boards=new WeakMap();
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
  const storage='branch-v1-'+scope;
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
  button('자동 정렬',()=>{positions={};remember();reset();});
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
  function reset(){
    wire=null;
    blocks=layout(nodes);
    for(const b of blocks.values()){
      const pos=positions['all/'+b.key];
      if(Array.isArray(pos)&&pos.length===2&&pos.every(Number.isFinite))[b.x,b.y]=pos;
    }
    reindex();
    for(const card of cards.values())card.remove();
    cards.clear();
    scale=Math.max(.62,Math.min(.96,stage.clientWidth/960));
    center(key);
  }
  function update(next){
    const old=key;
    ({key,open,connect}=next);
    wire=null;
    if(next.nodes.length!==nodes.length||next.nodes.some(n=>blocks.get(n.key)?.edges.length!==n.edges.length)){
      nodes=next.nodes;reset();return;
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
    if(old!==key&&b&&(x+b.x*scale<0||x+(b.x+width)*scale>stage.clientWidth||
        y+b.y*scale<0||y+(b.y+b.h)*scale>stage.clientHeight))center(key);
    else paint();
  }
  function fit(){
    let l=Infinity,r=-Infinity,t=Infinity,b=-Infinity;
    for(const n of blocks.values()){
      l=Math.min(l,n.x);r=Math.max(r,n.x+width);t=Math.min(t,n.y);b=Math.max(b,n.y+n.h);
    }
    scale=Math.min(1,(stage.clientWidth-32)/(r-l),(stage.clientHeight-32)/(b-t));
    x=(stage.clientWidth-(l+r)*scale)/2;y=(stage.clientHeight-(t+b)*scale)/2;
    paint();
  }
  function center(k){
    const b=blocks.get(k);
    if(!b)return;
    const first=b.x===0&&![...blocks.values()].some(n=>n.x<0);
    x=stage.clientWidth*(first ? .15 : .43)-(b.x+width/2)*scale;
    if(stage.clientWidth<600)x=stage.clientWidth/2-(b.x+width/2)*scale;
    y=stage.clientHeight/2-(b.y+b.h/2)*scale;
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
      if(!entry.d||drag?.b===b||drag?.b===dest)entry.d=connector(b,i,dest.x,dest.y+20,dest)+' m -7 -4 l 7 4 -7 4';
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
        ctx.fillRect(b.x,b.y,width,b.h);
        continue;
      }
      const existing=cards.get(b.key);
      if(existing){
        if(drag?.b===b)existing.style.transform='translate('+b.x+'px,'+b.y+'px)';
        continue;
      }
      const card=tag('div','branchCard'+(b.ending?' last':'')+(b.key===key?' chosen':''));
      card.dataset.block=b.key;
      card.style.transform='translate('+b.x+'px,'+b.y+'px)';
      const head=tag('div','branchHead',b.key);
      head.append(tag('span','', (b.changed?'● ':'')+(b.ending?'결말':b.key===nodes[0].key?'시작':'장면')));
      const body=tag('button','branchBody',b.label||'본문 없음');
      body.title=b.label;
      body.onclick=()=>{
        if(wire){const e=wire;wire=null;cards.get(key)?.remove();cards.delete(key);paint();connect(e,b.key);}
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
              curve.setAttribute('d',dest?connector(b,i,dest.x,dest.y+20,dest):connector(b,i,tx,ty));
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
          line.append(port);
        }
        card.append(line);
      });
      cards.set(b.key,card);plane.append(card);
    }
  }
  stage.onpointerdown=e=>{
    if(e.target.closest('button')||e.button!==0)return;
    const b=blocks.get(e.target.closest('[data-block]')?.dataset.block);
    drag={b,px:e.clientX,py:e.clientY,x:b?b.x:x,y:b?b.y:y};
    stage.setPointerCapture(e.pointerId);
    if(wire){wire=null;cards.get(key)?.remove();cards.delete(key);paint();}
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
      positions['all/'+b.key]=[b.x,b.y];remember();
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
  boards.set(host,{scope,stage,update,dispose(){observer.disconnect();cancelAnimationFrame(frame);}});
  reset();
}
