import { schema } from './metrics.js';
import { DatabaseSync } from 'node:sqlite';
import { randomUUID, createHmac } from 'node:crypto';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { get, put, BlobPreconditionFailedError } from '@vercel/blob';
import catalog from './catalog.json' with { type: 'json' };

const path = 'store/v1.sqlite';
export const dayAt = (time = Date.now()) => Math.floor((time + 9 * 3600000) / 86400000);
export const ids = new Set(catalog.map(c => c.id));
export function open(file) {
  const db = new DatabaseSync(file);
  db.exec(`
    pragma foreign_keys=on;
    pragma secure_delete=on;
    create table if not exists visibility(story text primary key, mode text not null check(mode in ('public','test','hidden')));
    create table if not exists testers(id text primary key, label text not null, created integer not null);
    create table if not exists authors(id text primary key, name text not null, bio text not null);
    create table if not exists credits(story text primary key, author text references authors(id));
    create table if not exists hits(day integer, story text, visitor text, primary key(day,story,visitor)) without rowid;
    create table if not exists settings(id integer primary key, revision integer not null);
    insert or ignore into settings values(1,0);
  `);
  db.exec(schema);
  if (!db.prepare('pragma table_info(events)').all().some(c=>c.name==='peak'))
    db.exec('alter table events add column peak integer');
  return db;
}

export function setVisibility(db, {story, mode, revision}) {
  if (!ids.has(story) || !['public','test','hidden'].includes(mode)) return 400;
  if (revision !== db.prepare('select revision from settings').get().revision) return 409;
  db.prepare('insert or replace into visibility values(?,?)').run(story,mode);
  db.exec('update settings set revision=revision+1');
  return 200;
}

export function readStore(db, day, admin=false, tester=false) {
  const visibility=Object.fromEntries(db.prepare('select * from visibility').all().map(r=>[r.story,r.mode]));
  const visible=c=>admin || !visibility[c.id] || visibility[c.id]==='public' || (tester && visibility[c.id]==='test');
  const authors = db.prepare('select id as slug,name as display_name,bio from authors order by name').all();
  const byId = new Map(authors.map(a=>[a.slug,a]));
  const credits = new Map(db.prepare('select * from credits').all().map(r=>[r.story,r.author]));
  const counts = new Map(db.prepare('select story,count(*) n from hits where day between ? and ? group by story')
    .all(day-6,day).map(r=>[r.story,r.n]));
  const stories = catalog.filter(visible).map(c => ({...c,title:{...c.title,author:byId.get(credits.get(c.id))},
    reads:counts.get(c.id) ?? 0})).sort((a,b)=>b.reads-a.reads);
  let rank = 0;
  stories.forEach((s,i)=>{
    if (!i || s.reads !== stories[i-1].reads) rank = i+1;
    s.rank = s.reads ? rank : null;
  });
  return {stories,...(admin ? {visibility} : tester ? {testOnly:stories.filter(s=>visibility[s.id]==='test').map(s=>s.id)} : {}),authors:admin ? authors : authors.filter(a=>stories.some(s=>s.title.author===a)),
    revision:db.prepare('select revision from settings').get().revision};
}

export function record(db, day, story, address, secret) {
  if (!ids.has(story) || !address || !secret) throw new Error('Invalid event');
  const visitor = createHmac('sha256',secret).update([day,story,address].join(':')).digest('hex').slice(0,32);
  db.prepare('delete from hits where day < ?').run(day-6);
  return db.prepare('insert or ignore into hits values(?,?,?)').run(day,story,visitor).changes > 0;
}

export function edit(db, input) {
  const {story, author, revision} = input;
  if (!ids.has(story) || !Number.isSafeInteger(revision)) return 400;
  if (revision !== db.prepare('select revision from settings').get().revision) return 409;
  let id = null;
  if (author !== null) {
    if (typeof author?.name !== 'string' || !author.name.trim() || author.name.length > 60 ||
        typeof author.bio !== 'string' || author.bio.length > 800) return 400;
    if (author.id != null && (typeof author.id !== 'string' ||
        !db.prepare('select 1 from authors where id=?').get(author.id))) return 400;
    id = author.id ?? randomUUID();
    db.prepare('insert into authors values(?,?,?) on conflict(id) do update set name=excluded.name,bio=excluded.bio')
      .run(id,author.name.trim(),author.bio.trim());
  }
  db.prepare('insert into credits values(?,?) on conflict(story) do update set author=excluded.author').run(story,id);
  db.exec('update settings set revision=revision+1');
  return 200;
}

// Each invocation edits a private SQLite copy. Only publish a complete snapshot
// if the parent ETag still matches. Re-run the operation on concurrent writes.
export async function run(operation, blobPath = path, connect = open) {
  for (let attempt=0; attempt<5; attempt++) {
    const dir=mkdtempSync(join(tmpdir(),'munjang-'));
    const file=join(dir,'store.sqlite');
    try {
      const source=await get(blobPath,{access:'private',useCache:false});
      if (source) writeFileSync(file,Buffer.from(await new Response(source.stream).arrayBuffer()));
      const db=connect(file);
      let result;
      try { result=operation(db); } finally { db.close(); }
      if (result.write) {
        await put(blobPath,readFileSync(file),{access:'private',addRandomSuffix:false,
          contentType:'application/vnd.sqlite3',allowOverwrite:!!source,ifMatch:source?.blob.etag});
      }
      return result;
    } catch(error) {
      if (!(error instanceof BlobPreconditionFailedError || /already exists/i.test(error.message))) throw error;
      await new Promise(resolve=>setTimeout(resolve,30+Math.random()*100));
    } finally { rmSync(dir,{recursive:true,force:true}); }
  }
  throw new Error('Busy');
}
