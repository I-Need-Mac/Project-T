import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
process.chdir(fileURLToPath(new URL('..', import.meta.url)));
const data = JSON.parse(readFileSync('LastSignal/story.json'));
const people = {
  jaein:'윤재인', woojin:'선우진', haewon:'서해원', dosik:'강도식',
  misuk:'오미숙', yeonsil:'임연실', bunok:'서분옥', darae:'강다래',
  father:'재인의 아버지', munbae:'최문배', suntae:'변순태', clerk:'매표원'
};
const layout = `<!doctype html><html lang="ko"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>두 번 울린 종 · 셀화판</title>
<style>
*{box-sizing:border-box}body{background:#f2e8d9;color:#282530;margin:0 auto;width:min(92%,1300px);font:16px/1.55 system-ui,sans-serif}
header{padding:48px 0 16px;border-bottom:1px solid #948570}small{color:#894330;font-weight:700;letter-spacing:.15em}
h1,h2{font-family:Georgia,serif;letter-spacing:-.04em}h1{font-size:clamp(32px,6vw,64px);margin:4px 0}h2{margin:32px 0 14px}
a{color:inherit;text-decoration:none}a:hover{color:#994434}nav{display:flex;flex-wrap:wrap;gap:18px;font-weight:600;padding-top:12px}
section{display:grid;gap:20px;grid-template-columns:repeat(auto-fill,minmax(min(210px,100%),1fr));padding-bottom:38px}
.people{grid-template-columns:repeat(auto-fill,minmax(min(440px,100%),1fr))}img{width:100%;display:block;background:#e5d5c1;aspect-ratio:1;object-fit:contain}.people img{aspect-ratio:1.5}
span{display:block;margin-top:7px;font-size:14px}.people span{font-size:19px;font-weight:600}a:focus-visible{outline:3px solid #a74e32}footer{padding:30px 0}
</style><body><header><small>LAST SIGNAL　 /　 1998</small><h1>두 번 울린 종</h1>`;
const tile = (file, label) => `<a href="${file}"><img loading="lazy" src="${file}" alt="${label}"><span>${label}</span></a>`;
writeFileSync('인물시트.html', layout+'인물 설정화 · 12명</header><h2>등장인물</h2><section class="people">'+
  Object.entries(people).map(([id,name]) => tile('references/'+id+'.png',name)).join('')+'</section></body></html>');
const gallery = (id,name,entries) => '<h2 id="'+id+'">'+name+'</h2><section>'+entries.map(([key,label])=>tile('LastSignal/'+data.assets[key].file,label)).join('')+'</section>';
const scenes = Object.entries(data.book.scenes).sort().map(([id,v])=>[v.image,'장면 '+id.slice(-4)]);
const endings = Object.entries(data.book.endings).sort().map(([id,v])=>[v.image,id.slice(-2)+'　'+v.title]);
const used = new Set([...scenes,...endings].map(([key])=>key));
const extra = Object.entries(data.assets).filter(([key,v])=>v.ratio && !used.has(key)).map(([key])=>[key,({disc:'은빛 릴',mapdesk:'섬 지도',pianoform:'악기 인수표',pier:'선착장',slipface:'파란 쪽지 앞면',ticket:'수리 인수증'})[key]]);
writeFileSync('삽화집.html',layout+'셀화판 · 결말과 사건의 단서가 포함되어 있습니다.<nav><a href="인물시트.html">인물 설정화</a><a href="#story">본문</a><a href="#evidence">증거</a><a href="#end">결말</a><a href="두번울린종.html">작품 열기</a></nav></header>'+
 gallery('story','본문',scenes)+gallery('evidence','증거',extra)+gallery('end','결말',endings)+'<footer><a href="#">맨 위로 ↑</a></footer></body></html>');
