import test from 'node:test';
import assert from 'node:assert/strict';
import { open } from '../lib/database.js';
import { capture,analyticsVisitor } from '../lib/metrics.js';
import { analyze } from '../lib/analytics.js';

test('ordered funnel counts each identity once across works and rejects mixed journeys',()=>{
  const db=open(':memory:');
  const user=analyticsVisitor('a'.repeat(64),'secret');
  const send=(visitor,kind,item,at,device='app-ios')=>
    capture(db,{visitor,device,day:40,country:'KR'},kind,item,'app',at);
  for(const story of ['a','b']){
    ['preview','buy','purchase','full','ending'].forEach((k,i)=>send(user,k,story,i+1));
  }
  send('other','preview','a',1,'app-android');
  send('other','buy','b',2,'app-android');
  send('other','purchase','b',3,'app-android');
  send('early','buy','a',1);
  send('early','preview','a',2);
  send('early','purchase','a',3);
  send('web','preview','a',1,'PC');
  const all=analyze(db,40,7);
  assert.deepEqual(all.current.funnel,[3,1,1,1,1]);
  assert.equal(all.current.buyers,3);
  assert.equal(all.accounts,1);
  assert.equal(analyze(db,40,7,{identity:'account'}).current.active,1);
  assert.equal(analyze(db,40,7,{identity:'network'}).current.active,2);
  assert.equal(analyze(db,40,7,{platform:'app-android',story:'a'}).current.buyers,0);
  assert.ok(!JSON.stringify(all).includes(user));
  db.close();
});

test('cohorts use exact dates, suppress partial days, deduplicate repeated opens and honor 30-day bounds',()=>{
  const db=open(':memory:');
  for(const [visitor,days] of Object.entries({a:[11,31,33,40],b:[34,34,35,37],c:[34,36],d:[40]})){
    for(const day of days) capture(db,{day,visitor,device:'app-ios',country:'KR'},'page','app','app',day*86400000);
  }
  const report=analyze(db,40,7);
  assert.deepEqual(report.rolling,[2,4,4]);
  assert.deepEqual(report.cohorts,[{day:40,size:1,returns:[null,null,null,null]},
    {day:34,size:2,returns:[1,1,null,null]}]);
  assert.equal(report.previous.active,1);
  assert.equal(report.current.daily.length,7);
  assert.equal(analyze(db,40,30).previous,null);
  db.close();
});

test('paid conversion matches same work, orders events and separates daily from period buyers',()=>{
  const db=open(':memory:');
  const send=(visitor,kind,item,day,at)=>capture(db,{visitor,day,device:'app-ios',country:'KR'},kind,item,'app',day*86400000+at);
  send('one','sampleEnd','a',39,1);
  send('one','purchase','a',40,1);
  send('one','sampleEnd','b',40,2);
  send('one','purchase','b',40,3);
  send('two','purchase','b',40,1);
  send('two','sampleEnd','b',40,2);
  send('three','sampleEnd','a',39,1);
  send('three','purchase','b',40,1);
  const paid=analyze(db,40,7).current.paid;
  assert.deepEqual([paid.finished,paid.converted],[3,1]);
  assert.deepEqual(paid.daily.slice(-2),[{day:39,finished:2,converted:0},{day:40,finished:2,converted:1}]);
  assert.deepEqual(paid.works.map(w=>[w.item,w.finished,w.converted]),[['a',2,1],['b',2,1]]);
  assert.equal(analyze(db,40,1,{story:'a'}).current.paid.finished,0);
  db.close();
});

test('platform breakdown splits preview conversions by device and honors filters',()=>{
  const db=open(':memory:');
  const send=(device,visitor,kind,item,at)=>capture(db,{visitor,day:40,device,country:'KR'},kind,item,'app',at);
  send('app-ios','id:a','sampleEnd','a',1);
  send('app-ios','id:a','purchase','a',2);
  send('app-android','b','sampleEnd','a',1);
  send('app-android','b','purchase','b',2);
  send('app-ios','id:c','sampleEnd','a',1);
  send('app-android','id:c','purchase','a',2);
  const {platforms,current}=analyze(db,40,7);
  assert.equal(current.paid.converted,1);
  assert.deepEqual(platforms.map(p=>[p.device,p.finished,p.converted,p.buyers]),[
    ['app-ios',2,1,1],['app-android',1,0,2],
  ]);
  assert.equal(platforms[0].works[0].converted,1);
  const filtered=analyze(db,40,7,{identity:'account',story:'a',platform:'app-android'});
  assert.equal(filtered.platforms.length,1);
  assert.equal(filtered.platforms[0].finished,0);
  assert.equal(filtered.platforms[0].buyers,1);
  db.close();
});
