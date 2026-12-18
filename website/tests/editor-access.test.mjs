import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash,randomBytes} from 'node:crypto';
import {roleFor,editorRequest} from '../lib/admin-auth.js';
import store from '../api/store.js';
import originals from '../api/originals.js';

const admin=randomBytes(32).toString('base64url');
const editor=randomBytes(32).toString('base64url');
const hash=k=>createHash('sha256').update(k).digest('hex');
const headers=k=>({authorization:'Bearer '+k,'content-type':'application/json'});
process.env.STORE_ADMIN_HASH=hash(admin);
process.env.STORY_EDITOR_HASH=hash(editor);

test('admin and editor are distinct and unknown tokens fail closed',()=>{
  for(const [k,expected] of [[admin,'admin'],[editor,'editor'],[editor+' ',null],[randomBytes(32).toString('base64url'),null]]){
    assert.equal(roleFor({headers:headers(k)}),expected);
  }
  delete process.env.STORY_EDITOR_HASH;
  assert.equal(roleFor({headers:headers(editor)}),null);
  process.env.STORY_EDITOR_HASH=hash(editor);
});
test('editing permits only the private editor operations, never seeds',()=>{
  for(const query of ['overview=1','scene=a','media=b','history=0&media=b']){
    const p=new URLSearchParams(query);
    assert.equal(editorRequest({method:'GET'},p),true);
    assert.equal(editorRequest({method:'POST'},p),p.has('overview')||p.has('scene'));
    p.append('seed','source.json');
    assert.equal(editorRequest({method:'POST'},p),false);
  }
});
test('editor cannot read analytics, update author or store links, or register originals',async()=>{
  for(const [handler,url,method,body] of [
    [store,'?action=admin','GET'],[store,'?action=admin','POST',{}],
    [store,'?action=admin','POST',{op:'author'}],[store,'?action=admin','POST',{op:'links'}],
    [store,'?action=admin','POST',{op:'testerAdd'}],[store,'?action=admin','POST',{op:'testerRemove'}],
    [originals,'?id=RYTA&seed=source.json&overview=1','POST',{}]
  ]){
    const res={setHeader(){},status(code){this.code=code;return this},json(){}};
    await handler({url,method,body,headers:headers(editor)},res);
    assert.equal(res.code,403);
  }
});
