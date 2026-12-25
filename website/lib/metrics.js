import { createHmac } from 'node:crypto';

export const schema = `
  create table if not exists distribution(id integer primary key, ios text, android text, updated integer);
  insert or ignore into distribution values(1,'','',0);
  create table if not exists events(
    day integer, visitor text, kind text, item text, device text, country text, source text,
    first integer, last integer, times integer, peak integer,
    primary key(day,visitor,kind,item)) without rowid;
  create table if not exists store_sources(
    day integer, platform text, source text, times integer not null,
    primary key(day,platform,source)) without rowid;
  create table if not exists audit(at integer, action text, item text);
`;
export function storeUrl(platform, raw) {
  if (typeof raw !== 'string' || raw.length>1500) throw Error('Invalid URL');
  if (!raw.trim()) return '';
  const u=new URL(raw.trim());
  if(u.protocol!=='https:' || u.username || u.password || u.port) throw Error('Invalid URL');
  if(platform==='ios' && u.hostname==='apps.apple.com' && /^\/(?:[a-z]{2}\/)?app\/(?:[^/]+\/)?id\d{5,14}\/?$/i.test(u.pathname))
    return u.origin + u.pathname;
  const pkg=u.searchParams.get('id');
  if(platform==='android' && u.hostname==='play.google.com' && u.pathname==='/store/apps/details' &&
    /^[a-zA-Z]\w*(?:\.[a-zA-Z]\w*)+$/.test(pkg)) return u.origin+u.pathname+'?id='+pkg;
  throw Error('Invalid URL');
}
export const links=db=>db.prepare('select ios,android,updated from distribution where id=1').get();
export function configure(db, input, now) {
  if(input.revision!==db.prepare('select revision from settings').get().revision) return 409;
  let ios,android;
  try { ios=storeUrl('ios',input.ios); android=storeUrl('android',input.android); } catch {return 400;}
  db.prepare('update distribution set ios=?,android=?,updated=? where id=1').run(ios,android,now);
  db.exec('update settings set revision=revision+1');
  return 200;
}
export function log(db, action, item='', now=Date.now()) {
  db.prepare('insert into audit values(?,?,?)').run(now,action,item);
  db.prepare('delete from audit where at<? or rowid not in (select rowid from audit order by rowid desc limit 500)').run(now-90*86400000);
}
export const storeTags=['profile','dm','dm_intro_ja','dm_ryta_ja','dm_lab_ja','dm_bell_ja'];
export const pages=['home','play','authors','support','market','studio','privacy','download','app'];
export const storyEvents=['preview','full','sampleEnd','start','complete','error','buy','purchase','ending','sampleDownload','sampleError'];
export function visitorInfo(req, day, address, secret, client) {
  const ua=req.headers['user-agent'] || '';
  const device=client==='ios'||client==='android' ? 'app-'+client : /android/i.test(ua)?'Android':
    /iPhone|iPad|iPod/i.test(ua)?'iOS':'PC';
  const country=req.headers['x-vercel-ip-country'] || '';
  const visitor=createHmac('sha256',secret).update('metrics:'+address+':'+device).digest('hex').slice(0,32);
  return {day,visitor,device,country:/^[A-Z]{2}$/.test(country)?country:'--'};
}

// Keep one row per network, platform, event, target and Korean calendar day.
export function capture(db,who,kind,item='',source='',now=Date.now(),percent=null) {
  const {day,visitor,device,country}=who;
  const gap=['page','out'].includes(kind)?30000:86400000;
  const reading=kind==='preview'||kind==='full';
  const changed=db.prepare(`insert into events values(?,?,?,?,?,?,?,?,?,1,?)
    on conflict(day,visitor,kind,item) do update set last=max(last,excluded.last),
      times=times+case when excluded.peak is null then 1 else 0 end,
      peak=coalesce(excluded.peak,peak)
    where (excluded.peak is not null and excluded.peak>coalesce(peak,-1))
       or (excluded.peak is null and excluded.last-last>=? and times<200)`)
    .run(day,visitor,kind,item,device,country,source,now,now,reading?percent:null,gap).changes;
  if(changed) {
    // Attribute only accepted redirects, sharing the existing per-platform deduplication window.
    if(kind==='out' && storeTags.includes(source)){
      db.prepare(`insert into store_sources values(?,?,?,1)
        on conflict(day,platform,source) do update set times=times+1`).run(day,item,source);
    }
    db.prepare('delete from events where day<?').run(day-29);
    db.prepare('delete from store_sources where day<?').run(day-29);
  }
  return changed>0;
}

export function summary(db,day,days,now=Date.now()) {
  const from=day-days+1;
  const rows=(sql,...params)=>db.prepare(sql).all(...params);
  const totals=rows(`select kind,item,sum(times) n from events where day between ? and ? group by kind,item`,from,day);
  const tagged=rows(`select source,platform,sum(times) n from store_sources
    where day between ? and ? group by source,platform`,from,day);
  const storeSources=[...storeTags,'other'].map(source=>{
    const result={source};
    for(const platform of ['ios','android']){
      const total=totals.find(r=>r.kind==='out'&&r.item===platform)?.n??0;
      const attributed=tagged.filter(r=>r.platform===platform);
      result[platform]=source==='other' ? total-attributed.reduce((n,r)=>n+r.n,0)
        : attributed.find(r=>r.source===source)?.n??0;
    }
    return result;
  });
  const readers=rows('select story item,count(*) n from hits where day between ? and ? group by story',from,day);
  const daily=rows(`select day,count(distinct visitor) visitors,sum(times) views from events
    where day between ? and ? and kind='page' group by day order by day`,from,day);
  const recent=rows(`select kind,item,device,country,last from events where day between ? and ?
    order by last desc limit 50`,from,day);
  const visitors=(days)=>db.prepare("select count(distinct visitor) n from events where day between ? and ? and kind='page'").get(day-days+1,day).n;
  const breakdown=column=>rows(`select ${column} label,sum(times) n from events where day between ? and ? and kind='page'
    group by ${column} order by n desc`,from,day);
  // Each stage has its own denominator. Require the same work for conversions
  // before combining multiple books into the overall unique visitor count.
  const conversion=rows(`with cohort as (
    select visitor,item,min(case when kind='preview' then first end) sample,
      min(case when kind='buy' then first end) attempt,
      max(case when kind='purchase' then first end) paid
    from events where day between ? and ? and device like 'app-%'
      and kind in ('preview','buy','purchase') group by visitor,item
  ), expanded as (select * from cohort union all select visitor,null,sample,attempt,paid from cohort)
    select item,count(distinct case when sample is not null then visitor end) samples,
      count(distinct case when paid>=sample then visitor end) converted,
      count(distinct case when attempt is not null then visitor end) attempts,
      count(distinct case when paid>=attempt then visitor end) succeeded,
      count(distinct case when paid is not null then visitor end) buyers
    from expanded group by item order by item is null`,from,day);
  const access=rows(`with sessions as (
    select visitor,min(case when kind='page' then first end) opened,
      max(case when kind='purchase' then first end) paid,
      count(distinct case when kind='page' then day end) visits,
      device like 'app-%' app
    from events where day between ? and ? and kind in ('page','purchase') group by visitor)
    select count(case when app and visits>0 then 1 end) apps,
      count(case when not app and visits>0 then 1 end) web,
      count(case when visits>1 then 1 end) returningVisitors,
      count(case when app and paid>=opened then 1 end) converted from sessions`,from,day)[0];
  const progress=rows(`with readers as (
    select item,kind,visitor,max(peak) pct from events where day between ? and ?
      and kind in ('preview','full') and peak is not null group by item,kind,visitor)
    select kind,item,count(*) readers,round(avg(pct),1) average,
      sum(pct>=10) p10,sum(pct>=30) p30,sum(pct>=50) p50,sum(pct>=70) p70,
      sum(pct>=90) p90,sum(pct=100) finished from readers group by kind,item`,from,day);
  return {day,days,now,totals,storeSources,readers,daily,conversion,access,progress,recent,visitors:visitors(days),today:visitors(1),week:visitors(7),month:visitors(30),
    active:db.prepare('select count(distinct visitor) n from events where last>=?').get(now-300000).n,
    devices:breakdown('device'),countries:breakdown('country'),sources:breakdown('source'),
    audit:rows('select * from audit where at>=? order by rowid desc limit 100',now-90*86400000)};
}
