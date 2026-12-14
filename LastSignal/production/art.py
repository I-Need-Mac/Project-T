"""Connect illustrations to their narrative positions and inventory records."""
import json
from pathlib import Path

def attach(S,E,I,assets,sid,pic):
    plan=json.loads(Path(__file__).with_name('illustrations.json').read_text())
    for key,(refs,prompt) in plan.items():
        n=int(key[1:])
        scene=S[sid(n)]
        assert key in assets,key
        scene['image']=key
        if not scene.get('imageAfter'):
            scene['imageOrder']='text-image' if n in {14,16,33,41,45,49,50,53,54,62,82,83,104,105,106,206,304,804,806,904,1204,405,505,603,607,706,803,908,1008,1104,1108,1208,1210} else 'image-text'
    for k,key in dict(hae='s0011',do='s0015',oh='s0018',woo='s0006').items():
        I[k]['image']=key
        I[k]['details'].insert(0,pic(key,I[k]['name'].split()[0]+' · 숙직실'))
    for i,(key,label) in enumerate([
        ('s0105','불빛에 비춰 본 두 장'),
        ('s0206','화물 포장 속 모조 진주 머리핀'),
        ('s0303','최문배와 낡은 표찰'),
        ('s0406','변순태가 늘어놓은 귤 조각'),
        ('s0505','무대 뒤에 남은 흔적'),
        ('s0603','대문 옆 녹음에 남은 오리'),
        ('s0702','임연실의 교환대'),
        ('s0806','오미숙이 든 봉투'),
        ('s0904','아버지와의 통화'),
        ('s1005','두 기록의 대조'),
        ('s1107','열 걸음의 복도'),
        ('s1204','현관 전화와 상자')
    ],1):
        record=I['file'+str(i)]
        record['details'].append(pic(key,label))

    additions=json.loads(Path(__file__).with_name('edition3.json').read_text())
    missing={'s'+k[-4:] for k,v in S.items() if not v.get('image')}
    endings={'e'+k[-4:] for k in E}
    assert set(additions)==missing|endings, set(additions)^(missing|endings)
    for key in additions:
        n=int(key[1:])
        assert assets[key]['ratio']==1,key
        if key in endings:
            E[sid(-n)]['image']=key
        else:
            scene=S[sid(n)]
            scene['image']=key
            # Place evidence and counterexamples after the reader's observations.
            scene['imageOrder']='image-text' if n in {
                10,43,102,201,207,305,401,601,602,703,705,802,903,905,907,
                1001,1002,1101,1102,1201,1203,1207
            } else 'text-image'
    assert all(v.get('image') for v in S.values())
