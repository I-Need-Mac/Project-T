import test from 'node:test';
import assert from 'node:assert/strict';
import {connector} from '../public/assets/branch.js';

const source={x:0,y:0,h:171,edges:[{},{}]};
test('level connections are straight and forward bends have short circular corners',()=>{
  assert.equal(connector(source,0,326,112),'M 246 112 H 326');
  assert.equal(connector(source,0,326,118,{y:98}),'M 246 112 H 326');
  assert.match(connector(source,0,326,40),/H 271 /);
  assert.match(connector(source,1,326,40),/H 283 /);
  for(const y of [12,111,113,180]){
    const d=connector(source,0,326,y);
    assert.equal(d.match(/ A /g).length,2);
    assert.doesNotMatch(d,/[CQL]|NaN/);
    assert.ok(d.endsWith(' H 326'));
  }
});
test('return paths, loops and dragging use the same orthogonal segments',()=>{
  for(const dest of [source,{x:-326,y:0,h:103},{x:0,y:197,h:103}]){
    const d=connector(source,1,dest.x,dest.y+20,dest);
    assert.equal(d.match(/ A /g).length,4);
    assert.doesNotMatch(d,/[CQL]|NaN/);
  }
  assert.equal(connector(source,0,80,190).match(/ A /g).length,2);
});

import {layout,spatialIndex} from '../public/assets/branch.js';
test('the complete graph stays indexed across deep routes, cycles and disconnected scenes',()=>{
  const nodes=Array.from({length:1047},(_,i)=>({key:String(i),edges:[{to:String((i+1)%1046)}]}));
  const blocks=layout(nodes);
  assert.equal(blocks.size,1047);
  const query=spatialIndex(blocks);
  const visible=[...query(3200,-200,4050,200)];
  assert.ok(visible.some(e=>e.b.key==='11'&&!e.dest));
  assert.ok(visible.filter(e=>!e.dest).length<6);
  assert.ok(visible.some(e=>e.b.key==='1045'&&e.dest?.key==='0'));
  assert.ok([...query(0,-500,250,500)].some(e=>e.b.key==='1046'));
});
