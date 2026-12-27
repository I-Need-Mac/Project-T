import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

const js=readFileSync(new URL('../public/assets/download.js',import.meta.url),'utf8');
async function openDownload(search,userAgent='Desktop'){
  const elements={};
  let redirect;
  runInNewContext(js,{
    URLSearchParams,location:{search,replace(url){redirect=url}},
    document:{querySelector:id=>elements[id]??={},getElementById:id=>elements[id]??={}},
    navigator:{userAgent},fetch:async()=>({ok:true,json:async()=>({ios:true,android:true})})
  });
  await new Promise(resolve=>setImmediate(resolve));
  return {redirect,...elements};
}
test('desktop and manual choice retain a single allowed source on both links', async()=>{
  for(const [query,ua,tag] of [['?src=profile','Desktop','&src=profile'],['?choose=1&src=dm','iPhone','&src=dm'],['?src=profile&src=dm','Desktop',''],['?src=dm_bell_ja','Desktop','&src=dm_bell_ja'],['?src=dm_intro_ja&src=dm_bell_ja','Desktop',''],['?src=unknown','Desktop',''],['?utm_source=newsletter','Desktop','&utm_source=newsletter']]){
    const page=await openDownload(query,ua);
    assert.equal(page.redirect,undefined);
    for(const platform of ['ios','android']) assert.equal(page[platform].href,'/api/store?action=go&platform='+platform+'&manual=1'+tag);
  }
});
test('mobile fallback forwards only the source tag',async()=>{
  assert.equal((await openDownload('?src=dm&extra=1','Android')).redirect,'/api/store?action=go&platform=android&src=dm');
  assert.equal((await openDownload('?src=profile','iPhone')).redirect,'/api/store?action=go&platform=ios&src=profile');
});
