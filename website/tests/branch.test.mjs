import test from 'node:test';
import assert from 'node:assert/strict';
import {connector,layout,spatialIndex} from '../public/assets/branch.js';

const source={x:0,y:0,w:400,h:171,bottom:171,edges:[{},{}]};
test('aligned vertical routes are straight and other forward routes use round elbows',()=>{
  assert.equal(connector(source,0,100,326),'M 100 171 V 326');
  for(const x of [12,99,101,180]){
    const d=connector(source,0,x,326);
    assert.equal(d.match(/ A /g).length,2);
    assert.doesNotMatch(d,/[CQL]|NaN/);
    assert.ok(d.endsWith(' V 326'));
  }
});
test('return paths, loops and dragging use the same orthogonal segments',()=>{
  for(const dest of [source,{x:0,y:-326,h:103,w:380},{x:492,y:0,h:103,w:320}]){
    const d=connector(source,1,dest.x+dest.w/2,dest.y,dest);
    assert.equal(d.match(/ A /g).length,4);
    assert.doesNotMatch(d,/[CQL]|NaN/);
  }
  assert.equal(connector(source,0,80,190).match(/ A /g).length,2);
});
test('content controls width and height, and the tallest sibling clears the next level',()=>{
  const link=to=>({to,text:'다음'});
  const blocks=layout([{key:'a',label:'시작',edges:[link('b'),link('c')]},
    {key:'b',label:'짧은 장면',edges:[link('d')]},
    {key:'c',label:'긴 장면입니다. '.repeat(40),edges:[{to:'d',text:'긴 선택지 '.repeat(12)}]},
    {key:'d',label:'마지막',edges:[]}]);
  const [a,b,c,d]=blocks.values();
  assert.ok(c.w>b.w&&c.h>b.h&&c.labels[0].length>1);
  assert.ok(b.y>=a.y+a.h+100&&b.y===c.y);
  assert.ok(c.x>=b.x+b.w+80&&d.y>=c.y+c.h+100);
});
test('the complete graph stays indexed across deep routes, cycles and disconnected scenes',()=>{
  const nodes=Array.from({length:1047},(_,i)=>({key:String(i),edges:[{to:String((i+1)%1046)}]}));
  const blocks=layout(nodes);
  assert.equal(blocks.size,1047);
  const query=spatialIndex(blocks),y=blocks.get('11').y;
  const visible=[...query(-200,y,200,y+800)];
  assert.ok(visible.some(e=>e.b.key==='11'&&!e.dest));
  assert.ok(visible.filter(e=>!e.dest).length<6);
  assert.ok(visible.some(e=>e.b.key==='1045'&&e.dest?.key==='0'));
  assert.ok([...query(-500,0,500,250)].some(e=>e.b.key==='1046'));
});
