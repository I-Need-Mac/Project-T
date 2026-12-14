"""Prepare an attachment list and a prompt for a new illustration. No network calls."""
import argparse,json
from pathlib import Path

root=Path(__file__).resolve().parent
people=json.loads((root/'characters.json').read_text())
names='선우진 서해원 오미숙 강도식 윤재인 임연실 서분옥 강다래 아버지 최문배 변순태 매표원'.split()
lookup=dict(zip(names,people,strict=True))
parser=argparse.ArgumentParser(description='장면에 필요한 얼굴·전신 원화와 이미지 생성 프롬프트를 출력합니다.')
parser.add_argument('names',nargs='+',help=', '.join(names))
parser.add_argument('--scene',required=True,help='시대, 장소, 빛, 동작, 아직 공개하지 않을 정보')
parser.add_argument('--indoor',action='store_true',help='실내 복장 보조 그림을 추가합니다.')
args=parser.parse_args()
refs=[]
for name in dict.fromkeys(args.names):
 key=lookup.get(name,name)
 if key not in people:parser.error('등록되지 않은 인물 '+name)
 who=names[list(people).index(key)]
 refs.append((who+' 얼굴과 전신',root/(key+'.png')))
 indoor=root/('indoor_'+key+'.png')
 if args.indoor and indoor.exists():refs.append((who+' 실내 복장',indoor))
print('아래 PNG를 순서대로 첨부하세요.')
for i,(label,path) in enumerate(refs,1):
 if not path.is_file():parser.error(str(path)+' 파일을 찾을 수 없습니다.')
 print(i,label,path)
print('\n이미지 생성 프롬프트\n')
print('첨부 순서대로 '+', '.join(f'{i}번은 {label}' for i,(label,_) in enumerate(refs,1))+'.')
print('인물별 눈매와 턱선, 헤어스타일, 나이, 어깨 너비와 체격을 유지한다. 같은 사람의 두 참고 그림은 한 인물로 그린다.')
if args.indoor: print('실내에서 재인은 흰 셔츠와 청록 조끼, 해원은 연녹색 블라우스 차림이다. 우의는 벗었다. 참고 그림 속 소품은 지시한 것만 그린다.')
print(args.scene)
print('한국 섬마을의 과슈 삽화. 청록색 그림자, 호박빛 조명, 거친 종이 결. 한 장면을 가득 채운 정사각형 1:1. 분할 화면, 인물 시트, 자막, 로고는 제외한다.')
