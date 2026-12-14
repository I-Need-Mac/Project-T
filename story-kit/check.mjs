// Run from the project checkout. Validate packaging separately with npm run packs.
import { readFileSync } from 'node:fs';
import { start, options, choose, meets } from '../mobile/src/story/engine.ts';
for (const file of process.argv.slice(2)) {
 const {book,store,id}=JSON.parse(readFileSync(file,'utf8'));
 for (const preview of [false,true]) {
  const queue=[], seen=new Map(), reached=new Set(), done=new Set();
  function add(p) {
   const k=JSON.stringify([p.run.node,Object.entries(p.run.inventory).sort()]);
   if(!seen.has(k)){
    if(seen.size>=50000) throw Error('상태 5만 개 초과. 무한 증식 또는 분기 규모 확인');
    const v={p,prev:[],ok:false}; seen.set(k,v); queue.push(v);
   }
   return seen.get(k);
  }
  add(start(book,[],preview?store.previewStart:book.start));
  const wins=[];
  for(const v of queue){
   const {p}=v, {node,inventory}=p.run;
   reached.add(node);
   if(preview?store.stops.includes(node):Object.hasOwn(book.endings,node)){
    v.ok=true; wins.push(v);
    if(!done.has(node)) console.log(node,p.run.history.map(h=>h.choice).join(' → '));
    done.add(node);continue;
   }
   for(const {choice:c,enabled} of options(book,p.run)){
    if(!enabled) continue;
    const group=+meets(book,inventory,c.first)+2*meets(book,inventory,c.second);
    let ticket=0;
    for(const [,w] of c.results[group]){
     const next=choose(book,p,c.id,(ticket+0.5)/100);
     if(next.run.history.length>100) next.run.history=next.run.history.slice(-100);
     add(next).prev.push(v);ticket+=w;
    }
   }
  }
  for(const v of wins) for(const u of v.prev) if(!u.ok){u.ok=true;wins.push(u)}
  const missing=(preview?store.stops:Object.keys({...book.scenes,...book.endings})).filter(n=>!reached.has(n));
  const stuck=queue.filter(v=>!v.ok);
  console.log(id,preview?'무료':'본편',seen.size,'상태',done.size,'종점');
  if(missing.length||stuck.length){
   console.error('미도달',missing,'탈출 불가',stuck.slice(0,5).map(({p})=>[p.run.node,p.run.inventory]));
   process.exitCode=1;
  }
 }
}
