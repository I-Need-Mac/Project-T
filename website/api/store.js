import { publishedStories } from '../lib/published.js';
import { testers, editTester, testerId } from '../lib/testers.js';
import catalog from '../lib/catalog.json' with {type:'json'};
import editorVersions from '../lib/editor-versions.json' with {type:'json'};
import { roleFor } from '../lib/admin-auth.js';
import { run, dayAt, readStore, setVisibility, ids, edit, record } from '../lib/database.js';
import { configure, links, log, capture, visitorInfo, pages, storyEvents, summary, storeTags, storeUrl } from '../lib/metrics.js';

export default async function handler(req,res) {
  const query=new URL(req.url,'https://localhost').searchParams;
  const action=query.get('action')||'catalog';
  const admin=action==='admin';
  const now=Date.now(),day=dayAt(now);
  const secret=process.env.STORE_ADMIN_HASH;
  const address=req.headers['x-vercel-forwarded-for']||req.headers['x-real-ip'];
  const fail=status=>res.status(status).json({error:status});
  res.setHeader('Cache-Control','private, no-store');
  const role=admin?roleFor(req):null;
  if(admin&&!role)return fail(401);
  if(role==='editor'&&(req.method!=='POST'||!['login','logout'].includes(req.body?.op)))return fail(403);
  if(!admin) {
    res.setHeader('Access-Control-Allow-Origin','*');
    res.setHeader('Access-Control-Allow-Headers','Content-Type');
    res.setHeader('Access-Control-Allow-Methods','GET, POST, OPTIONS');
    if(req.method==='OPTIONS') return res.status(204).end();
  }
  try {
    if(action==='catalog' && req.method==='POST'){
      const id=testerId(req.body?.key);
      if(!id) return fail(400);
      const {data}=await run(db=>({data:readStore(db,day,false,!!db.prepare('select 1 from testers where id=?').get(id))}));
      data.stories=await publishedStories(data.stories);
      return res.json(data);
    }
    if(action==='tester'){
      if(req.method!=='POST') return fail(405);
      const id=testerId(req.body?.key);
      if(!id) return fail(400);
      const {allowed}=await run(db=>({allowed:!!db.prepare('select 1 from testers where id=?').get(id)}));
      return res.json({id,allowed});
    }
    if(req.method==='GET' && action==='links') {
      const {data}=await run(db=>({data:links(db)}));
      return res.json({ios:!!data.ios,android:!!data.android});
    }
    if(req.method==='GET' && action==='go') {
      const platform=query.get('platform');
      const tags=query.getAll('src');
      const source=tags.length===1 && storeTags.includes(tags[0]) ? tags[0] : '';
      if(!['ios','android'].includes(platform)) return fail(400);
      const {url}=await run(db=>{
        const url=storeUrl(platform,links(db)[platform]);
        const write=!!(url && address && secret && capture(db,visitorInfo(req,day,address,secret),'out',platform,source,now));
        return {url,write};
      });
      res.setHeader('Location',url||'/download?choose=1');
      return res.status(302).end();
    }
    const days=Number(query.get('days')||7);
    if(admin && ![1,7,30].includes(days)) return fail(400);
    const dashboard=db=>({...readStore(db,day,true),testers:testers(db),links:links(db),metrics:summary(db,day,days,now)});
    if(req.method==='GET' && ['admin','catalog','rankings','author'].includes(action)) {
      const {data}=await run(db=>({data:admin?dashboard(db):readStore(db,day)}));
      if(action==='catalog') data.stories=await publishedStories(data.stories);

      if(action==='author'){
        const author=data.authors.find(a=>a.slug===query.get('id'));
        if(!author) return fail(404);
        return res.json({author,stories:data.stories.filter(s=>s.title.author?.slug===author.slug)});
      }
      if(action==='rankings') return res.json({days:7,stories:data.stories.map(({id,rank,reads})=>({id,rank,reads}))});
      return res.json(data);
    }
    if(req.method!=='POST'||!['admin','event'].includes(action)) return fail(405);
    if(!req.headers['content-type']?.startsWith('application/json')||Number(req.headers['content-length'])>8192) return fail(400);
    const input=req.body;
    if(!input || typeof input!=='object') return fail(400);
    if(admin){
      const op=input.op??'author';
      if(!['login','links','author','logout','visibility','testerAdd','testerRemove'].includes(op)) return fail(400);
      if(role==='editor'){
        await run(db=>{
          log(db,op==='login'?'editorLogin':'editorLogout','',now);
          return {write:true};
        });
        return res.json({role,stories:op==='login'?catalog.filter(({id})=>Object.hasOwn(editorVersions,id))
          .map(({id,title})=>({id,version:editorVersions[id],title:{name:title.name}})):[]});
      }
      const result=await run(db=>{
        const status=op==='links'?configure(db,input,now):op==='visibility'?setVisibility(db,input):op==='author'?edit(db,input):
          op==='testerAdd'||op==='testerRemove'?editTester(db,input,now):200;
        if(status!==200) return {status};
        log(db,op,op==='author'||op==='visibility'?input.story:'',now);
        return {status,write:true,data:dashboard(db)};
      });
      return result.status===200?res.json(result.data):fail(result.status);
    }
    if(!address || !secret) return fail(400);
    const {story,client,percent}=input;
    const kind=input.kind;
    if((['preview','sampleEnd'].includes(kind) && input.page!=='app') || (kind==='page' && input.page==='play')) return fail(410);
    if(percent!==undefined && (!['preview','full'].includes(kind) || !Number.isInteger(percent)
        || percent<0 || percent>100 || percent%10!==0)) return fail(400);
    const page=kind==='page';
    if(page?!pages.includes(input.page):!storyEvents.includes(kind)||!ids.has(story)) return fail(400);
    const source=['direct','search','social','external','internal','app'].includes(input.source)?input.source:'direct';
    const who=visitorInfo(req,day,address,secret,client);
    await run(db=>{
      const read=['preview','full'].includes(kind) && record(db,day,story,address,secret);
      const write=capture(db,who,kind,page?input.page:story,source,now,percent);
      return {write:read||write};
    });
    return res.status(204).end();
  } catch(error) {
    console.error('Store request failed',action,error.name,error.code);
    return fail(503);
  }
}
