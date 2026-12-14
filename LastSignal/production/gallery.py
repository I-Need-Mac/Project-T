from pathlib import Path
from html import escape
from PIL import Image
import json,hashlib
D=Path(__file__).resolve().parents[1]
ref=D/'references'
people=json.loads((ref/'characters.json').read_text())
names=dict(zip(people,'선우진 서해원 오미숙 강도식 윤재인 임연실 서분옥 강다래 재인의아버지 최문배 변순태 매표원'.split(),strict=True))
plan=json.loads((D/'production/illustrations.json').read_text())
d=json.loads((D/'LastSignal/story.json').read_text())
plan.update(json.loads((D/'production/edition3.json').read_text()))
S=d['book']['scenes']
E=d['book']['endings']
art={v['image']:k[-4:] for k,v in S.items() if v['image']}
art.update({v['image']:k[-4:] for k,v in E.items()})
seen=set()
for f in list(ref.glob('*.png'))+list((D/'LastSignal').glob('*.webp')):
 im=Image.open(f)
 assert im.width==im.height,(f,im.size)
 im.verify()
 digest=hashlib.sha256(f.read_bytes()).hexdigest()
 assert digest not in seen,f
 seen.add(digest)
for k,(refs,prompt) in plan.items():
 for r in refs.split(): assert (ref/(r+'.png')).exists(),r
 assert k in art,k
head='''<!doctype html><html lang="ko"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>두 번 울린 종 · 삽화 대조</title>
<style>*{box-sizing:border-box}body{background:#0b2226;color:#f4e7cd;margin:4vw auto;width:min(92%,1240px);font:16px/1.6 system-ui,sans-serif}a{color:inherit;text-decoration:none}h1{letter-spacing:-.06em;font-size:clamp(26px,5vw,56px);margin:18px 0}nav{display:flex;gap:8px;flex-wrap:wrap}nav a{padding:6px 12px;border:1px solid #466166;border-radius:12px}nav a:hover,a:hover figcaption{color:#ffc sixteen}section{padding:24px 0;border-top:1px solid #466166;margin-top:32px}.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,200px),1fr));gap:14px}figure{margin:0}img{display:block;width:100%;aspect-ratio:1;border-radius:5px}figcaption,small{color:#f4bc70;font-size:14px;margin:6px 0}h2 a{font-size:14px;float:right;font-weight:400}p{color:#bdd3d1}</style><body id="top"><small>LAST SIGNAL　 /　 ART BOOK　 03</small>'''.replace('#ffc sixteen','#ffc860')
def tile(url,label,title=''):
 return f'<a href="{url}" title="{escape(title,quote=True)}"><figure><img loading="lazy" src="{url}" alt="{label}"><figcaption>{label}</figcaption></figure></a>'
def sec(key,name):
 return f'<section id="{key}"><h2>{name}<a href="#top">목록 ↑</a></h2><div class="grid">'
def scene(k):
 is_end=k.startswith('e')
 node=E['Ending_'+art[k]] if is_end else S['Story_'+art[k]]
 label='결말 '+art[k][-2:]+' · '+node['title'] if is_end else art[k]+'　'+' · '.join(names[r.removeprefix('indoor_')] for r in plan[k][0].split() if r.removeprefix('indoor_') in names)
 return tile('LastSignal/'+k+'.webp',label,node['text'][:95])
cards=head+'<h1>무연도 사람들</h1><p>원화를 누르면 얼굴과 전신을 원본 크기로 볼 수 있습니다.</p><div class="grid">'
cards+=''.join(tile(k+'.png',v+'　/　'+k) for k,v in names.items())
(ref/'인물목록.html').write_text(cards+'</div></body></html>')
out=head+'<h1>두 번 울린 종</h1><p>작업용 대조표 · 결말 단서 포함. 왼쪽 첫 그림이 기준 원화입니다. 이미지를 누르면 원본이 열립니다.</p><nav>'
out+=''.join(f'<a href="#{k}">{v}</a>' for k,v in names.items())+'<a href="#all">본문 175장면</a><a href="#endings">엔딩 30개</a></nav>'
for r,name in names.items():
 out+=sec(r,name)+tile('references/'+r+'.png',r+'　/　기준 원화')
 out+=''.join(scene(k) for k in sorted(plan) if k!='s0405' and r in plan[k][0].replace('indoor_', '').split())
 out+='</div></section>'
out+=sec('all','본문 175장면')
for key,node in sorted(S.items()):
 out+=tile('LastSignal/'+node['image']+'.webp',key[-4:]+'　'+node['text'][:14]+'…',node['text'][:95])
out+='</div></section>'+sec('endings','엔딩 30개')+''.join(scene(v['image']) for _,v in sorted(E.items()))+'</div></section></body></html>'
(D/'삽화대조.html').write_text(out)
print(len(art),sum(bool(s['image']) for s in S.values()),len(plan),len(seen))
