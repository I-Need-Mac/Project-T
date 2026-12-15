import test from 'node:test';
import assert from 'node:assert/strict';
import {occurrences,undoStack} from '../public/assets/edit-tools.js';

test('literal matches use textarea offsets and include repeated hits and choices',()=>{
  const nodes=[
    {key:'S1',values:{text:'🌿\r\n[a].[A]',choices:['길 [A]']}},
    {key:'End',values:{title:'[A]',text:'마지막'}}
  ];
  assert.deepEqual(occurrences(nodes,'[A]').map(h=>[h.key,h.field,h.start]),[
    ['S1','text',3],['S1','text',7],['S1','choices.0.text',2],['End','title',0]
  ]);
  assert.equal(occurrences(nodes,'s1')[0].field,'id');
  assert.equal(occurrences(nodes,'.').length,1);
  assert.deepEqual(occurrences(nodes,''),[]);
});

test('typing groups, replay never records itself, a new edit invalidates redo',()=>{
  const stack=undoStack();
  let value='ab';
  function apply(v){stack.record(apply,value,v);value=v;}
  stack.record(apply,'','a','text');
  stack.record(apply,'a','ab','text');
  stack.step();assert.equal(value,'');
  stack.step(true);assert.equal(value,'ab');
  stack.step();apply('next');
  stack.step(true);assert.equal(value,'next');
  stack.clear();stack.step();assert.equal(value,'next');
});
