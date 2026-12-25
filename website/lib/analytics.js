// All time windows use the same Korean calendar day as the event store.
const stages = ['preview', 'buy', 'purchase', 'full', 'ending'];
const offsets = [1, 3, 7, 14];

// A purchase qualifies only after the same identity reached that story's paywall.
// Daily rows use the same calendar day. Period totals also include later days.
function paidConversion(rows, start, end, story) {
  const finishes = new Map();
  const converted = new Set();
  const finished = new Set();
  const byStory = new Map();
  const daily = Array.from({length:end-start+1}, (_, i) => ({
    day:start+i, finished:new Set(), converted:new Set(),
  }));
  for (const {day, visitor, item, kind, first, device} of rows) {
    if (day < start || day > end || (story && item !== story)) continue;
    if (kind !== 'sampleEnd' && kind !== 'purchase') continue;
    const key = device + ':' + visitor + ':' + item;
    const point = daily[day-start];
    if (kind === 'sampleEnd') {
      if (!byStory.has(item)) byStory.set(item, {item, finished:new Set(), converted:new Set()});
      finishes.set(key, {day, first});
      byStory.get(item).finished.add(visitor);
      finished.add(visitor);
      point.finished.add(visitor);
    } else {
      const finish = finishes.get(key);
      if (!finish || finish.first > first) continue;
      converted.add(visitor);
      byStory.get(item).converted.add(visitor);
      if (finish.day === day) point.converted.add(visitor);
    }
  }
  const counts = row => ({...row, finished:row.finished.size, converted:row.converted.size});
  return {
    ...counts({finished,converted}),
    works:[...byStory.values()].map(counts),
    daily:daily.map(counts),
  };
}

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
    const { day, visitor, kind, item, first, device } = event;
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
    const key = device + ':' + visitor + ':' + item;
    const path = byWork.get(key) ?? [];
    if (path.length !== step || (step && first < path[step - 1])) continue;
    path.push(first);
    byWork.set(key, path);
    reached[step].add(visitor);
  }
  return {
    paid: paidConversion(rows,start,end,story),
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
    order by first, case kind when 'sampleEnd' then 0 when 'preview' then 1 when 'buy' then 2 when 'purchase' then 3
      when 'full' then 4 when 'ending' then 5 else 6 end`)
    .all(day-29,day,platform,platform,identity,identity==='account'?1:0);
  const current = period(rows,start,day,story);
  const platforms = (platform ? [platform] : ['app-ios','app-android']).map(device => {
    const report = platform ? current : period(rows.filter(row => row.device === device),start,day,story);
    const {active,readers,buyers,paid} = report;
    return {device,active,readers,buyers,finished:paid.finished,converted:paid.converted,works:paid.works};
  });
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
  return {current,platforms,previous,rolling,accounts:accounts.size,cohorts:[...cohorts.values()].sort((a,b)=>b.day-a.day)};
}
