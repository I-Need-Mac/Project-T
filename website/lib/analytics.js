// All time windows use the same Korean calendar day as the event store.
const stages = ['preview', 'buy', 'purchase', 'full', 'ending'];
const offsets = [1, 3, 7, 14];

function period(rows, start, end, story) {
  const active = new Set();
  const readers = new Set();
  const buyers = new Set();
  const reached = stages.map(() => new Set());
  const byWork = new Map();
  const daily = Array.from({ length: end - start + 1 }, (_, i) => ({
    day: start + i, active: new Set(), readers: new Set(), buyers: new Set(),
  }));
  for (const event of rows) {
    const { day, visitor, kind, item, first } = event;
    if (day < start || day > end || (story && item !== story)) continue;
    const point = daily[day - start];
    active.add(visitor);
    point.active.add(visitor);
    if (kind === 'preview' || kind === 'full') {
      readers.add(visitor);
      point.readers.add(visitor);
    }
    if (kind === 'purchase') {
      buyers.add(visitor);
      point.buyers.add(visitor);
    }
    const step = stages.indexOf(kind);
    if (step < 0) continue;
    const key = visitor + ':' + item;
    const path = byWork.get(key) ?? [];
    if (path.length !== step || (step && first < path[step - 1])) continue;
    path.push(first);
    byWork.set(key, path);
    reached[step].add(visitor);
  }
  return {
    active: active.size, readers: readers.size, buyers: buyers.size,
    funnel: reached.map(set => set.size),
    daily: daily.map(p => ({day:p.day, active:p.active.size, readers:p.readers.size, buyers:p.buyers.size})),
  };
}

export function analyze(db, day, days, { platform='', story='', identity='' } = {}) {
  const start = day - days + 1;
  const rows = db.prepare(`select visitor,day,kind,item,first,device from events
    where day between ? and ? and device in ('app-ios','app-android')
      and (?='' or device=?) and (?='' or (visitor like 'id:%')=?)
    order by first, case kind when 'preview' then 1 when 'buy' then 2 when 'purchase' then 3
      when 'full' then 4 when 'ending' then 5 else 6 end`)
    .all(day-29,day,platform,platform,identity,identity==='account'?1:0);
  const current = period(rows,start,day,story);
  const previous = days <= 15 && rows.some(r=>r.day<=start-days)
    ? period(rows,start-days,start-1,story) : null;
  const visits = new Map();
  const accounts = new Set();
  for (const {visitor,day:at,item} of rows) {
    if (story && story!==item) continue;
    if (!visits.has(visitor)) visits.set(visitor,new Set());
    visits.get(visitor).add(at);
    if (at>=start && visitor.startsWith('id:')) accounts.add(visitor);
  }
  const cohorts = new Map();
  const rolling = [1,7,30].map(window => {
    let count=0;
    for (const dates of visits.values()) {
      if ([...dates].some(at=>at>day-window)) count++;
    }
    return count;
  });
  for (const dates of visits.values()) {
    const first = Math.min(...dates);
    if (first<start) continue;
    if (!cohorts.has(first)) cohorts.set(first,{day:first,size:0,returns:offsets.map(n=>first+n<day?0:null)});
    const cohort=cohorts.get(first);
    cohort.size++;
    offsets.forEach((n,i)=>{
      if(cohort.returns[i]!==null && dates.has(first+n)) cohort.returns[i]++;
    });
  }
  return {current,previous,rolling,accounts:accounts.size,cohorts:[...cohorts.values()].sort((a,b)=>b.day-a.day)};
}
