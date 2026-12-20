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
