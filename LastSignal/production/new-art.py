"""Build a standalone, browsable archive of the 95 illustrations added in edition 3."""
from pathlib import Path
import json,zipfile
from html import escape
root=Path(__file__).resolve().parents[1]
d=json.loads((root/'LastSignal/story.json').read_text())
plan=json.loads((root/'production/edition3.json').read_text())
assert len(plan)==95
page=(root/'삽화대조.html').read_text().split('<h1>')[0]+'''<h1>두 번 울린 종</h1><p>3판에 추가한 그림 95장입니다. 삽화를 누르면 원본 크기로 열립니다. 결말이 포함되어 있습니다.</p><nav><a href="#scene">본문 65장</a><a href="#end">엔딩 30장</a></nav>'''
for prefix,label,group,anchor in [('s','본문','scenes','scene'),('e','엔딩','endings','end')]:
 page+=f'<section id="{anchor}"><h2>{label}<a href="#top">목록 ↑</a></h2><div class="grid">'
 for id,v in sorted(d['book'][group].items()):
  key=v['image']
  if key not in plan:continue
  assert key==prefix+id[-4:]
  name=id[-4:]+'　'+(v['title'] if 'title' in v else v['text'][:18]+'…')
  url='LastSignal/'+key+'.webp'
  page+=f'<a href="{url}"><figure><img loading="lazy" src="{url}" alt="{id}"><figcaption>{escape(name)}</figcaption></figure></a>'
 page+='</div></section>'
page+='</body></html>'
assert page.count('<img ')==95
(root/'추가삽화95.html').write_text(page)
dest=root.parent/'LastSignal-art95.zip'
with zipfile.ZipFile(dest,'w',zipfile.ZIP_DEFLATED) as z:
 for key in plan:
  path='LastSignal/'+key+'.webp'
  z.write(root/path,path)
 z.writestr('추가삽화95.html',page)
 z.write(root/'production/edition3.json','edition3.json')
with zipfile.ZipFile(dest) as z:assert not z.testzip()
print(dest, dest.stat().st_size)
