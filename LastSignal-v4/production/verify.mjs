import {start,choose,options,visibleInventory,rewindImportant,restore} from '../../mobile/src/story/engine.ts';
import {validatePack,resolvePack,matchCard} from '../../mobile/src/story/pack.ts';
import {readFileSync as read,writeFileSync as write} from 'node:fs';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
process.chdir(fileURLToPath(new URL('..',import.meta.url)));
const get=f=>JSON.parse(read(f,'utf8'));
const data=get('LastSignal/story.json');
const packs=['private','public'].map((kind,i)=>{
 const dir='dist/'+kind+'/LastSignal/'+data.version+'/', pack=validatePack(get(dir+(i?'preview':'pack')+'.json'),!!i);
 for(const [k,a] of Object.entries(pack.assets)){
  const b=read(dir+a.file);
  assert.equal(b.length,a.size);
  assert.equal(createHash('md5').update(b).digest('hex'),a.md5);
  assert.deepEqual(b,read('LastSignal/'+data.assets[k].file));
 }
 const {book,sources}=resolvePack(pack,'local/');
 const keys=new Set(sources.map(x=>x.key));
 for(const ending of Object.values(book.endings)) assert(keys.has(ending.image));
 for(const scene of Object.values(book.scenes)) assert(keys.has(scene.image));
 for(const item of Object.values(book.items))if(item.visible){
  assert(item.details?.length && keys.has(item.image));
  for(const b of item.details)if(b.type!=='text')assert(keys.has(b.sound||b.image));
 }
 return pack
});
const [full,preview]=packs;matchCard(preview,full);assert.deepEqual(data.book,full.book);
assert.deepEqual(Object.keys(preview.book.items),['slip']);
assert(preview.assets.slipface && !preview.assets.pianoform && !preview.assets.ticket && !preview.assets.compare);
const {book}=full;
const ends=Object.keys(book.endings);assert.equal(ends.length,30);
for(const field of ['title','text'])assert.equal(new Set(Object.values(book.endings).map(e=>e[field])).size,30);
for (const branch of ['next','sound']) {
 const sample=preview.book;
 let p=start(sample);
 while(p.run.node!=='Story_0005'){
  const step=choose(sample,p,p.run.node==='Story_0004'?branch:'next');
  assert(step!==p && step.run.turns<=10);
  p=step;
 }
 assert.equal(options(sample,p.run).length,0);
 assert.equal(restore(book,JSON.parse(JSON.stringify(p))).run.node,p.run.node);
}
assert.equal(Object.keys(preview.book.scenes).length,10);
const used=new Set([data.title.cover,data.store.image]);
for(const s of Object.values(book.scenes)){
 for(const k of [s.bgm,s.image,s.sfx])if(k)used.add(k);
 for(const k of [s.imageAfter,s.sfxAt])if(k)assert.equal(s.text.split(k).length,2);
}
assert.equal(Object.keys(book.scenes).length,211);
for(const s of Object.values(book.scenes))assert.equal(full.assets[s.image].ratio,1);
const endingArt=new Set();
for(const e of Object.values(book.endings)){
 assert.equal(full.assets[e.image].ratio,1);
 assert(!preview.assets[e.image] && !used.has(e.image));
 endingArt.add(e.image);
 used.add(e.image);
}
assert.equal(endingArt.size,30);
for(const v of Object.values(book.items)){
 if(v.image)used.add(v.image);
 for(const x of v.details||[])if(x.type!=='text')used.add(x.image||x.sound);
}
assert.deepEqual([...used].sort(),Object.keys(full.assets).sort());
const untried=new Set(Object.entries(book.scenes).flatMap(([n,s])=>s.choices.map(c=>n+c.id)));
let routes={},boxes=new Set(),orders=new Set(),vis=new Set(),checks=0;
let todo=[start(book)],states=new Set();
for(const p of todo){
 const {node,inventory,history}=p.run;
 const boxorder=history.filter(h=>h.node==='Story_0099'&&h.choice.startsWith('box')).map(h=>h.choice).join('/');
 if(node==='Story_1100')boxes.add(boxorder);
 const order=history.filter(h=>h.node==='Story_0010'&&h.choice!=='sum').map(h=>h.choice).join('/');
 const key=node+JSON.stringify(Object.entries(inventory).sort())+(node==='Story_0040'||node==='Story_1100'?'':order||(node==='Story_0099'||!inventory.file11?boxorder:''));
 if(node==='Story_0040')orders.add(order);
 if(states.has(key))continue;
 states.add(key);
 for(const v of visibleInventory(book,inventory))vis.add(v.id);
 if(book.endings[node]){
  routes[node]??=history.map(x=>[x.node,x.choice]);
  if(+node.slice(7)>=13)assert(inventory.record && inventory.facts===4 && inventory.keys);
  continue;
 }
 const opts=options(book,p.run).filter(o=>o.enabled);
 assert(opts.length);
 for(const {choice:c} of opts){
  untried.delete(node+c.id);
  const q=choose(book,p,c.id,0.5);
  if(c.important){const back=rewindImportant(q);assert.deepEqual(back.run,p.run);checks++}
  todo.push(q)
 }
}
assert.equal(boxes.size,24);assert.equal(orders.size,24);assert.equal(vis.size,22);assert.equal(untried.size,0);assert.equal(Object.keys(routes).length,30);
let report=['# 결말별 재현 경로 · 스포일러','','각 경로는 엔진에서 실제 선택한 순서다. 단일 진행 버튼은 생략했다. 분기 직전으로 돌아갈 때는 마지막 중요 선택 하나만 복구한다.',''];
for(const id of ends){
 let p=start(book),labels=[];
 for(const [node,opt] of routes[id]){
  assert.equal(p.run.node,node);
  if(book.scenes[node].choices.length>1)labels.push(book.scenes[node].choices.find(x=>x.id===opt).text);
  p=choose(book,p,opt);
 }
 assert.equal(p.run.node,id);
 report.push('## '+id.slice(-2)+' · '+book.endings[id].title,'',labels.map((t,i)=>(i+1)+'. '+t).join('\n'),'');
}
write('결말경로.md',report.join('\n'));write('production/routes.json',JSON.stringify(routes,null,2));
console.log({boxorders:boxes.size,states:states.size,orders:orders.size,visible:vis.size,untried:untried.size,checks,endings:ends.length,assets:used.size,preview:Object.keys(preview.book.scenes).length});
for (const [id,path] of Object.entries(routes)){
 let p=start(book);
 for (const [,k] of path) {
  const q=choose(book,p,k);
  p=restore(book,JSON.parse(JSON.stringify(q)));
  assert.deepEqual(p.run,q.run);assert.deepEqual(p.important,q.important);
 }
 assert.equal(p.run.node,id);
 assert(p.endings.includes(id));
}
console.log('30/30 routes restored at every step');

// Replay each ending with both decisions in each optional story varied independently.
const extra=new Set(), lengths=[];
for (const [ending,path] of Object.entries(routes)) {
 for (let variant=0;variant<4;variant++) {
  let p=start(book),chars=0;
  for (const [node,id] of path) {
   if (+node.slice(6)>=1300)continue;
   assert.equal(p.run.node,node);
   const choices=book.scenes[node].choices;
   p=choose(book,p,node==='Story_0004' && variant%2?'sound':choices.some(c=>c.id==='stay')?'stay':id);
   while (+p.run.node.slice(6)>=1300) {
    const here=p.run.node, scene=book.scenes[here];
    extra.add(here);chars+=scene.text.length;
    const second=variant & (here.endsWith('05')?2:1);
    const q=choose(book,p,scene.choices[second?scene.choices.length-1:0].id);
    assert(q!==p && q.run.turns<300);
    assert.deepEqual(restore(book,JSON.parse(JSON.stringify(q))).run,q.run);
    p=q;
   }
  }
  assert.equal(p.run.node,ending);lengths.push(chars);
 }
}
assert.equal(extra.size,36);
console.log('Expanded routes',lengths.length,'extra characters',Math.min(...lengths),Math.max(...lengths));
