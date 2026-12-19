import test from 'node:test';
import assert from 'node:assert/strict';
import { open, readStore } from '../lib/database.js';
import { testers, editTester, testerId } from '../lib/testers.js';
import store from '../api/store.js';

test('only a derived ID is registered, duplicates and bad IDs fail, removal revokes',()=>{
  const db=open(':memory:');
  const key='P'+'a'.repeat(64);
  const id=testerId(key);
  assert.match(id,/^P(-[0-9A-F]{4}){5}$/);
  assert.notEqual(id,testerId('S'+key.slice(1)));
  assert.equal(testerId(id),null);
  const add={op:'testerAdd',id,label:'tester'};
  assert.equal(editTester(db,{...add,id:key},10),400);
  assert.equal(editTester(db,add,10),200);
  assert.equal(editTester(db,add,11),409);
  assert.deepEqual(testers(db).map(r=>({...r})),[{id,label:'tester',created:10}]);
  assert.equal(JSON.stringify(readStore(db,1)).includes(id),false);
  assert.equal(editTester(db,{op:'testerRemove',id},12),200);
  assert.equal(testers(db).length,0);
  db.close();
});

test('public requests cannot register testers or use a displayed ID as lookup proof',async()=>{
  const id=testerId('S'+'b'.repeat(64));
  for(const [action,expected] of [['admin',401],['tester',400]]){
    const res={setHeader(){},status(code){this.code=code;return this},json(){}};
    await store({url:'?action='+action,headers:{},method:'POST',body:{op:'testerAdd',id,key:id}},res);
    assert.equal(res.code,expected);
  }
});

test('20-digit account numbers preserve leading zeroes and accept pasted digits',()=>{
  const db=open(':memory:');
  const id='0001-0023-0004-0056-0789';
  assert.equal(editTester(db,{op:'testerAdd',id:id.replaceAll('-','')},42),200);
  assert.equal(testers(db)[0].id,id);
  assert.equal(editTester(db,{op:'testerAdd',id},43),409);
  assert.equal(editTester(db,{op:'testerAdd',id:id.slice(1)},43),400);
  assert.equal(editTester(db,{op:'testerRemove',id},44),200);
  db.close();
});
