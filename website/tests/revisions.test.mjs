import test from 'node:test';
import assert from 'node:assert/strict';
import {snapshot,versions,restore,describe} from '../lib/revisions.js';
import handler from '../api/originals.js';
const source={scenes:{a:{text:'처음',image:'snow',choices:[]}},assets:{snow:{file:'snow.jpg'},rain:{file:'rain.mp3'}}};
const original=()=>({edits:{},uploads:{},replacements:{},history:[{kind:'base',object:'private'}]});

test('private history, historical blobs and restores require authentication',async()=>{
 for(const [method,url] of [['GET','?history='],['GET','?history=1&media=snow'],['POST','?overview=1']]){
  const res={setHeader(){},status(code){this.code=code;return this},json(){}};
  await handler({method,url,headers:{},body:{restoreVersion:0}},res);
  assert.equal(res.code,401);
 }
});
test('book snapshots never embed the history or erase newer entries on restore',()=>{
 const d=original(),base=JSON.parse(snapshot(d));
 assert.equal(base.history,undefined);
 d.history.push({kind:'scene',object:'other'});
 d.edits.a={text:'수정'};
 restore(d,base,d.history[0],'book');
 assert.deepEqual(d.edits,{});
 assert.deepEqual(versions(d),[{kind:'base',number:0},{kind:'scene',number:1}]);
 assert.throws(()=>restore(d,base,d.history[0],'item'));
});
test('restoring one image leaves subsequent text, audio, and unrelated edits intact',()=>{
 const d=original(),saved=JSON.parse(snapshot(d));
 d.replacements.snow={name:'밤',file:'night.jpg'};
 const entry=describe(source,saved,d,null,'snow');
 assert.deepEqual(entry.aliases,['snow']);
 d.edits.a={text:'별',image:'snow'};
 d.replacements.rain={file:'sea.mp3'};
 restore(d,saved,entry,'item');
 assert.equal(d.replacements.snow,undefined);
 assert.equal(d.replacements.rain.file,'sea.mp3');
 assert.equal(d.edits.a.text,'별');
});
test('scene versions recover missing uploaded files and can undo the first change',()=>{
 const d=original(),saved=original();
 saved.uploads.pic={file:'p.png'};
 saved.edits.a={text:'바다',image:'pic',choices:[]};
 const entry=describe(source,d,saved,'a');
 assert.deepEqual(entry.images,['snow','pic']);
 restore(d,saved,entry,'item');
 assert.equal(d.edits.a.text,'바다');
 assert.equal(d.uploads.pic.file,'p.png');
 restore(d,original(),entry,'item');
 assert.equal(d.edits.a,undefined);
});
