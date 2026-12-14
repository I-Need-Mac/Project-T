import {start,options,choose} from '../../mobile/src/story/engine.ts';
import {readFileSync,writeFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
process.chdir(fileURLToPath(new URL('..',import.meta.url)));
const {book:b}=JSON.parse(readFileSync('LastSignal/story.json'));
const clean=t=>t.replace(/\s+/gu,' ').trim();
const count=t=>Array.from(clean(t)).length;
const queue=[{p:start(b),dist:0,steps:0}],visited=new Set(),best={};
while(queue.length){
 queue.sort((a,b)=>b.dist-a.dist);
 const {p,dist,steps}=queue.pop();
 const {node,inventory}=p.run;
 const k=JSON.stringify([node,Object.entries(inventory).sort()]);
 if(visited.has(k))continue;
 visited.add(k);
 if(b.endings[node]){
  if(!best[node])best[node]={count:dist+count(b.endings[node].text),steps};
  continue
 }
 const cost=['Story_0099','Story_0010','Story_0033'].includes(node)?0:count(b.scenes[node].text);
 for(const {choice,enabled} of options(b,p.run))if(enabled){
  if(choice.results.some(g=>g.length>1))throw Error('Non-deterministic choice');
  const q=choose(b,p,choice.id);
  if(!visited.has(JSON.stringify([q.run.node,Object.entries(q.run.inventory).sort()])))queue.push({p:{...q,run:{...q.run,history:[]}},dist:dist+cost,steps:steps+1})
 }
}
const vals=Object.values(best).map(v=>v.count),min=Math.min(...vals),max=Math.max(...vals);
const fmt=n=>(n/400).toFixed(1), rows=['# 결말별 최단 독서 분량','','각 결말마다 본문 글자 수가 최소인 경로를 찾았다. 장면과 인벤토리의 조합을 상태로 두고 실제 엔진이 활성화한 선택만 따라가는 최단 경로 계산이다. 연속 공백과 줄바꿈은 한 칸으로 세고 세 조사 메뉴(0099, 0010, 0033)는 첫 방문까지 모두 제외했다. 선택 문구·자료 열람·반복 조사·삽화·음원·생각하는 시간과 이전 플레이는 더하지 않았다.','','아래 시간은 실측치가 아니다. 1분에 공백 포함 400자를 읽는다는 가정이며 비교용으로 500자도 표시했다. 기본 타이핑은 문장당 0.65초로 독서 완료를 강제하지 않는다. 빠르게 읽거나 넘기면 짧아진다.','', '최소 '+min+'자, 최대 '+max+'자. 전체 '+visited.size+'개 상태를 확인했다.','','|결말|글자 수|400자/분|500자/분|이동 수|','|---|---:|---:|---:|---:|'];
for(const id of Object.keys(b.endings)){
 const v=best[id];rows.push('|'+id.slice(-2)+' · '+b.endings[id].title+'|'+v.count+'|'+fmt(v.count)+'분|'+(v.count/500).toFixed(1)+'분|'+v.steps+'|')
}
writeFileSync('플레이타임.md',rows.join('\n')+'\n');
console.log({min,max,visited:visited.size,ends:vals.length});
if(min<60000||vals.length!==30)throw Error('short');
