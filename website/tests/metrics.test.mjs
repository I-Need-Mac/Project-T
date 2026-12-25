import test from 'node:test';
import assert from 'node:assert/strict';
import {open,edit,readStore} from '../lib/database.js';
import {configure,links,capture,summary,storeUrl,visitorInfo,log,downloadSource,captureReaderProgress} from '../lib/metrics.js';

test('official stores only, no open redirects, links and credits share revision control',()=>{
 const db=open(':memory:');
 const ios='https://apps.apple.com/kr/app/%ED%95%9C/id1234567890';
 const android='https://play.google.com/store/apps/details?id=games.theblack.projectt';
 assert.equal(configure(db,{revision:0,ios:ios+'?utm=ad',android:android+'&hl=ko'},3),200);
 assert.equal(links(db).ios,ios);
 assert.equal(links(db).android,android);
 assert.equal(edit(db,{story:'RYTA',author:null,revision:0}),409);
 assert.equal(configure(db,{revision:1,ios:'https://apps.apple.com.evil.invalid/app/id123456',android},4),400);
 assert.equal(links(db).ios,ios);
 assert.equal(configure(db,{revision:1,ios:'',android},5),200);
 for(const bad of ['javascript:alert(1)','https://u@play.google.com/store/apps/details?id=a.b','https://play.google.com/search?id=a.b','https://play.google.com/store/apps/details?id=//evil','http://play.google.com/store/apps/details?id=a.b'])
   assert.throws(()=>storeUrl('android',bad));
 assert.equal(readStore(db,1).links,undefined);
 db.close();
});
test('unique visits, window boundaries, deduplication, cohort and admin history',()=>{
 const db=open(':memory:');
 const now=40*86400000;
 const who=visitorInfo({headers:{'x-vercel-ip-country':'KR'}},40,'192.0.2.2','secret','android');
 assert.ok(capture(db,who,'page','app','app',now));
 assert.ok(!capture(db,who,'page','app','app',now+10));
 assert.ok(capture(db,who,'page','app','app',now+31000));
 capture(db,who,'preview','RYTA','app',now);
 capture(db,who,'purchase','theLAB','app',now);
 capture(db,who,'purchase','RYTA','app',now+1);
 capture(db,who,'complete','RYTA','app',now+2);
 log(db,'login','',now);
 const m=summary(db,40,7,now+40000);
 assert.equal(m.daily[0].views,2);
 assert.equal(m.visitors,1);
 assert.equal(m.active,1);
 assert.equal(m.conversion[0].converted,1);
 assert.equal(m.audit.length,1);
 assert.ok(!JSON.stringify(m).includes(who.visitor));
 assert.equal(summary(db,47,7).visitors,0);
 assert.equal(summary(db,47,30).visitors,1);
 assert.equal(summary(db,70,30).visitors,0);
 db.close();
});

test('progress uses maximum per visitor and format, conversions require order and matching work',()=>{
 const db=open(':memory:');
 let now=40*86400000;
 const send=(visitor,kind,percent,item='RYTA',day=40,device='app-ios')=>{
   capture(db,{visitor,day,device,country:'KR'},kind,item,'app',++now,percent);
   if(percent!==undefined) captureReaderProgress(db,{
     reader:{id:'0000-0000-0000-0000-000'+({a:1,b:2,c:3}[visitor]),key:visitor.repeat(64)},
     story:item,kind,percent,
   },'secret',day,now);
 };
 send('a','page',undefined,'app',39);
 send('a','page',undefined,'app');
 send('a','preview',0);
 send('a','preview',80);
 send('a','preview',30);
 send('a','full',100);
 send('a','buy');
 send('a','purchase');
 send('a','preview',10,'theLAB');
 send('a','purchase',undefined,'theLAB');
 send('b','purchase');
 send('b','preview',0);
 send('b','buy');
 send('c','preview',100,'RYTA',39);
 send('c','preview',10);
 send('c','purchase',undefined,'theLAB');
 send('w','page',undefined,'home',40,'PC');
 const m=summary(db,40,7,now);
 assert.deepEqual({...m.access},{apps:1,web:1,returningVisitors:1,converted:1});
 const r=m.progress.find(v=>v.item==='RYTA'&&v.kind==='preview');
 assert.deepEqual([r.readers,r.average,r.p50,r.finished],[3,60,2,1]);
 assert.equal(m.progress.find(v=>v.kind==='full').average,100);
 const c=m.conversion.find(v=>v.item===null);
 assert.deepEqual([c.samples,c.converted,c.attempts,c.succeeded],[3,1,2,1]);
 assert.equal(m.totals.find(v=>v.kind==='preview'&&v.item==='RYTA').n,4);
 assert.equal(summary(db,40,1).progress.find(v=>v.kind==='preview'&&v.item==='RYTA').finished,1);
 db.close();
});

test('progress handles branches, cycles, unreachable nodes and distinct preview stops',async()=>{
 const {readingMeter}=await import('../public/studio-assets/engine.js');
 const scene=(...ids)=>({choices:[{results:[ids.map(id=>[id,1])]}]});
 const book={scenes:{a:scene('b','c'),b:scene('a','c'),c:scene('end'),lost:scene('lost')},endings:{end:{}}};
 const meter=readingMeter(book);
 const run=(node,...path)=>({node,history:path.map(node=>({node}))});
 assert.equal(meter(run('a')),0);
 assert.equal(meter(run('c','a','a')),50);
 assert.equal(meter(run('end','a','c')),100);
 assert.equal(meter(run('lost')),undefined);
 assert.equal(readingMeter(book,['c'])(run('c','a')),100);
});

test('download attribution retains separate sources and deduplicates repeat visits',()=>{
 const db=open(':memory:');
 const now=40*86400000;
 const who={day:40,visitor:'example',device:'iOS',country:'KR'};
 const source=downloadSource(new URLSearchParams('src=Instagram&utm_source=ignored'));
 assert.equal(source,'instagram');
 assert.equal(downloadSource(new URLSearchParams('src=dm&src=profile')),'');
 assert.equal(downloadSource(new URLSearchParams('utm_source=a&utm_source=b')),'');
 assert.equal(downloadSource(new URLSearchParams('utm_source=story-2')),'story-2');
 assert.equal(downloadSource(new URLSearchParams('src=%3D1%2B1')),'');
 assert.ok(capture(db,who,'downloadVisit',source,'',now));
 assert.ok(!capture(db,who,'downloadVisit',source,'',now+1000));
 assert.ok(capture(db,who,'downloadVisit','newsletter','',now+1000));
 assert.ok(capture(db,who,'downloadVisit',source,'',now+31000));
 assert.ok(capture(db,who,'downloadIos',source,'',now));
 assert.ok(capture(db,who,'downloadAndroid','newsletter','',now+1000));
 assert.deepEqual(summary(db,40,1).downloadSources.map(row=>({...row})),[
   {source:'instagram',visitors:1,visits:2,ios:1,android:0,moved:1},
   {source:'newsletter',visitors:1,visits:1,ios:0,android:1,moved:1},
 ]);
 assert.deepEqual(summary(db,41,1).downloadSources,[]);
 db.close();
});

test('account progress merges repeated reports and keeps each phase maximum',()=>{
 const db=open(':memory:');
 const reader={id:'1234-2345-3456-4567-5678',key:'a'.repeat(64)};
 const send=(kind,percent,day,now,identity=reader)=>
   captureReaderProgress(db,{reader:identity,story:'RYTA',kind,percent},'secret',day,now);
 assert.ok(send('preview',70,41,30000));
 assert.ok(!send('preview',70,41,30000));
 assert.ok(!send('preview',20,40,10000));
 assert.ok(send('preview',10,42,90000));
 assert.ok(send('full',30,42,90001));
 assert.ok(send('full',50,42,90002,{id:'1111-2222-3333-4444-5555',key:'b'.repeat(64)}));
 assert.equal(db.prepare('select count(*) n from reader_progress').get().n,3);
 const m=summary(db,42,7,90002,reader.id);
 assert.deepEqual(m.readerProgress.map(row=>({...row})),[
   {account:reader.id,story:'RYTA',preview:70,full:30,last:90001},
 ]);
 assert.equal(m.progress.find(r=>r.kind==='full').readers,2);
 assert.ok(!JSON.stringify(m).includes(reader.key));
 assert.ok(send('preview',20,73,200000));
 assert.equal(summary(db,73,30,200000).readerProgress[0].preview,20);
 db.close();
});

test('store source counts partition redirects across sources, platforms, dates and legacy rows',()=>{
  const db=open(':memory:');
  const who={day:100,visitor:'one',device:'web',country:'JP'};
  const out=(tag,ms,platform='ios')=>capture(db,who,'out',platform,tag,ms);
  out('',0);
  out('profile',30000);
  assert.equal(out('dm',31000),false);
  out('dm',60000);
  out('dm',60000,'android');
  who.day++;
  out('profile',90000,'android');
  const report=days=>summary(db,who.day,days).storeSources.map(r=>[r.source,r.ios,r.android]);
  const reels=['dm_intro_ja','dm_ryta_ja','dm_lab_ja','dm_bell_ja'];
  const empty=reels.map(k=>[k,0,0]);
  assert.deepEqual(report(7),[['profile',1,1],['dm',1,1],...empty,['other',1,0]]);
  assert.deepEqual(report(1),[['profile',0,1],['dm',0,0],...empty,['other',0,0]]);
  out('dm_intro_ja',120000);
  out('dm_bell_ja',150000);
  out('dm_bell_ja',150000,'android');
  assert.deepEqual(report(1).slice(2),[['dm_intro_ja',1,0],['dm_ryta_ja',0,0],['dm_lab_ja',0,0],['dm_bell_ja',1,1],['other',0,0]]);
  who.day=130;
  out('',100000);
  assert.equal(db.prepare('select min(day) d from store_sources').get().d,101);
  db.close();
});
