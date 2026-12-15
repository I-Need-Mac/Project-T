import test from 'node:test';
import assert from 'node:assert/strict';
import {fields,validate,search,mediaType} from '../lib/originals.js';
import handler from '../api/originals.js';

const row={text:'문을 연다',image:'door',bgm:'rain',choices:[{text:'앞으로',results:[['end',100]]}]};
const assets={door:{file:'a.jpg'},rain:{file:'b.mp3'}};
test('private across read, media, seed and write requests',async()=>{
  for(const url of ['?scene=a','?media=a','?seed=a','']){
    const res={setHeader(k,v){if(k==='Cache-Control')assert.match(v,/no-store/)},status(n){this.code=n;return this},json(){}};
    await handler({method:url.includes('=a')?'POST':'GET',url,headers:{}},res);
    assert.equal(res.code,401);
  }
});
test('edits preserve graph and reject mismatched media and stale cues',()=>{
  const v=fields(row);
  assert.equal(validate(row,fields({...row,image:null}),assets).image,'');
  assert.deepEqual(validate(row,{...v,results:[]},assets),v);
  for(const change of [{choices:[]},{text:' '},{image:'rain'},{bgm:'door'},{sfx:'rain',sfxAt:'없음'},{imageOrder:'text-image-text',imageAfter:''},{image:'__proto__'}]){
    assert.throws(()=>validate(row,{...v,...change},assets));
  }
  assert.throws(()=>mediaType(Buffer.from('<svg/>')));
  assert.equal(mediaType(Buffer.from('RIFF0000WAVE')),'wav');
});
test('long books return bounded pages and search saved choices and endings',()=>{
  const source={scenes:Object.fromEntries(Array.from({length:1023},(_,i)=>['s'+i,row])),endings:{end:{title:'바다',text:'파도'}}};
  const edits={s1:{...fields(row),choices:['뒤로']}};
  assert.equal(search(source,edits,'',0,'').rows.length,20);
  assert.equal(search(source,edits,'',51,'scenes').rows.length,3);
  assert.equal(search(source,edits,'뒤로',0,'').rows[0].key,'s1');
  assert.equal(search(source,edits,'바다',0,'endings').total,1);
  assert.equal(search(source,edits,'',0,'changed').total,1);
});

import {overview,inventory,replaceShared,targets,routes} from '../lib/originals.js';
import {layout} from '../public/assets/branch.js';
test('conditional routes retain weights, loops and distinct destinations after a redirect',()=>{
 const scene={...row,choices:[{text:'열기',first:['coin','More','0'],results:[[['a',60],['b',40]],[['b',100]],[],[]]}]};
 const source={scenes:{a:scene},endings:{b:{title:'끝',text:'끝'}},assets};
 const edit={...fields(scene),targets:targets(source,scene,{'0-0-0':'b'})};
 assert.deepEqual(routes(scene,edit).map(r=>[r.to,r.weight]),[['b',60],['b',40],['b',100]]);
 assert.throws(()=>targets(source,scene,{'0-0-3':'a'}));
 assert.throws(()=>targets(source,scene,{'0-0-1':'__proto__'}));
 const {nodes}=overview(source,{edits:{}});
 assert.equal(layout(nodes,'a',true).size,2);
 assert.equal(layout(nodes,'b',false).size,2);
});
test('shared overrides follow references, merge duplicate files and leave seed untouched',()=>{
 const source={scenes:{a:{...row,choices:[]},b:{...row,choices:[]}},endings:{},assets};
 const draft={edits:{},uploads:{other:{file:'a.jpg'}}};
 replaceShared(source,draft,'door',{file:'new.png'});
 assert.equal(inventory(source,draft).other.file,'new.png');
 assert.equal(source.assets.door.file,'a.jpg');
 assert.equal(overview(source,draft).library.find(a=>a.image).uses.length,2);
 assert.throws(()=>replaceShared(source,draft,'door',{file:'wrong.wav'}));
});
