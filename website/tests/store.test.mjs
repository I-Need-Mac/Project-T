import { test } from 'node:test';
import assert from 'node:assert/strict';
import {open,readStore,edit,record,dayAt} from '../lib/database.js';
test('separate uncredited works, shared author, rename and unassign',()=>{
  const db=open(':memory:');
  assert.equal(readStore(db,1).authors.length,0);
  const author={name:'봄',bio:'소개'};
  assert.equal(edit(db,{story:'RYTA',revision:0,author}),200);
  const id=readStore(db,1).authors[0].slug;
  assert.equal(edit(db,{story:'theLAB',author,revision:0}),409);
  assert.equal(edit(db,{story:'theLAB',author:{...author,id,name:'가을'},revision:1}),200);
  assert.equal(readStore(db,1).stories.filter(s=>s.title.author?.display_name==='가을').length,2);
  assert.equal(edit(db,{story:'theLAB',author:null,revision:2}),200);
  assert.equal(readStore(db,1).stories.find(s=>s.id==='theLAB').title.author,undefined);
  assert.equal(edit(db,{story:'x',author,revision:3}),400);
  db.close();
});
test('KST daily deduplication, ties and rolling seven days',()=>{
  const db=open(':memory:');
  assert.equal(dayAt(Date.parse('2026-12-15T15:00Z'))-dayAt(Date.parse('2026-12-15T14:59Z')),1);
  const hit=(day,id)=>record(db,day,id,'one network','salt');
  assert.ok(hit(1,'RYTA')); assert.ok(!hit(1,'RYTA'));
  hit(2,'theLAB');hit(2,'RYTA');
  assert.deepEqual(readStore(db,7).stories.map(s=>s.rank),[1,2,null]);
  assert.deepEqual(readStore(db,8).stories.map(s=>s.rank),[1,1,null]);
  assert.ok(readStore(db,9).stories.every(s=>!s.rank));
  db.close();
});
