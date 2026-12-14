# Chapter source: @ section | observation, > question | right | wrong | counterexample, + document title|detail text
from pathlib import Path
import re
def expand(env):
 s,c,go,item,detail,pic,txt,sound,sid,S,I,outline=[env[k] for k in 's c go item detail pic txt sound sid S I outline'.split()]
 base=Path(__file__).parent/'chapters'
 item('boxes','자료 상자',kind=3);item('files','대조한 기록철',kind=1)
 s(99,'네 상자의 순서를 직접 정한다.','도 기록관에서 미리 신청한 네 상자가 숙직실 벽에 나란히 기대어 있었다. 각 상자에 든 두 기록철을 먼저 읽고 당사자에게 질문하기로 했다. 누군가의 입에서 나온 단어가 그대로 내 질문의 일부가 되는 일을 피하고 싶었다.|나는 다 읽은 상자는 뚜껑을 뒤집어 놓기로 했다.'.replace('|','\n\n'),*[c('box'+str(n),title,n*100,['boxes','Equal',str(10**i)]) for i,(n,title) in enumerate([(3,'서해원 · 배 한 척의 이름'),(5,'강도식 · 무대 뒤의 사람들'),(7,'오미숙 · 전화를 거는 집'),(9,'선우진 · 운전석의 노래')])],c('floor','상자를 치우고 벽에 걸린 도면을 편다.',1100,['files','Equal','4'],True),bg='trace')
 for n in [7,8]:S[sid(n)]['choices'][0]['results'][0][0][0]=sid(100)
 tracks=['trace','trace','tide','tide','glass','glass','wire','wire','reel','reel','alibi','alibi']
 for n in range(1,13):
  rows=(base/f'{n:02}.txt').read_text().strip().split('\n')
  title,img,fx=rows.pop(0).strip('# ').split('|')
  records=[];body=[]
  for line in rows+['@']:
   if not line:continue
   if line[0] in '@>+':
    if body:records.append((h,'|'.join(body),[]));body=[]
    if line[0]=='@':h=line[1:].strip()
    else:records[-1][2].append(line)
   else:body.append(line)
  item('file'+str(n),title,'대조 기록 · '+str(n).zfill(2),img)
  docs=[l[1:].strip() for _,_,ls in records for l in ls if l.startswith('+')]
  assert docs
  blocks=[pic(img,title)]+[txt(v.replace('~','\n')) for v in docs]
  if n==6:
   blocks.extend([txt('마당의 네 녹음 · 대사를 제외하고 주변 소리만 재현했다. 같은 사건이 어디까지 들리는지 비교해 보자.'),sound('room','안방 · 8,000원'),sound('pot','부엌 · 1,500원'),sound('window','창문 · 500원'),sound('yard','대문 · 4,000원')])
  if n==9:blocks.append(sound('tune','기억 속 첫 소절 · 피아노 재현'))
  detail('file'+str(n),*blocks)
  dest={2:99,4:99,6:99,8:99,10:99,12:10}.get(n,(n+1)*100)
  for j,(h,b,ls) in enumerate(records):
   code=n*100+j;last=j==len(records)-1
   to=dest if last else code+1
   opts=[];gain=[];kw=dict(bg=tracks[n-1])
   if not j:kw.update(img=img,fx=fx)
   accent={(1,3):'dial',(2,2):'steps',(3,3):'paper',(4,3):'tune',(5,2):'steps',(6,1):'room',(6,2):'pot',(6,3):'yard',(6,4):'window',(7,2):'switch',(8,2):'paper',(9,1):'dial',(9,4):'tune',(10,2):'dial',(11,5):'mute',(12,3):'paper'}.get((n,j))
   if accent:kw.update(fx=accent)
   if last:
    gain=['file'+str(n)]
    if n in [4,6,8,10]:gain.extend([('boxes',-(10**((n-4)//2))),'files'])
   for l in ls:
    if l.startswith('>'):
     right,wrong,explain=l[1:].strip().split('|')
     opts=[c('deduce',right,to),c('test',wrong,code+50)]
     if (n+j)%2:opts.reverse()
     s(code+50,'반증 · '+h,explain,go('근거를 다시 살핀다.',code),bg=tracks[n-1])
    if l.startswith('+') and not last:raise ValueError(l)
   if not opts:opts=[go(('다음 기록철을 펼친다.' if to!=99 else '상자를 닫고 다음 자료를 고른다.') if last and n!=12 else ('네 사람에게 직접 확인한다.' if last else records[j+1][0].split(' / ')[0]),to)]
   s(code,h.split(' / ')[-1],b,*opts,gain=gain,**kw)
   if not j:S[sid(code)]['toast']=f'기록 {n:02} · {title}'
  print(n,len(records),sum(len(b.replace('|','')) for _,b,_ in records))
