from pathlib import Path
import numpy as np,json,subprocess
from PIL import Image
D=Path(__file__).resolve().parents[1]
F=D/'LastSignal'
a=json.loads((F/'story.json').read_text())['assets']
assert set(p.name for p in F.iterdir() if not p.name.startswith('.'))=={'story.json'}|{v['file'] for v in a.values()}
lines=['# 이미지·음원 검사','','ImageGen으로 그린 정사각형 표지와 삽화, 증거 자료다. 제작 단계의 원본은 게임에 넣기 전에 정사각형 WebP로 내보냈다. 음원은 이 작품을 위해 합성한 선율과 소리로 구성했다. 음악은 각 악기의 잔향이 다음 반복 첫머리로 이어지도록 합성했다. 카세트는 같은 종과 동전 소리에 다른 녹음 잡음을 입혔다.','','|파일|크기 또는 시간|규격|피크 dBFS|평균 RMS dBFS|','|---|---:|---|---:|---:|']
audio={}
for k,v in a.items():
 f=F/v['file']
 if 'ratio' in v:
  im=Image.open(f);im.load();w,h=im.size;assert w==h and v['ratio']==1 and w>=384
  lines.append(f'|{f.name}|{w} × {h}|WebP| | |')
  continue
 info=json.loads(subprocess.check_output(['ffprobe','-v','error','-show_streams','-of','json',str(f)]))['streams'][0]
 ch=info['channels'];assert int(info['sample_rate'])==44100 and ch==(2 if 'song' in v else 1)
 x=np.frombuffer(subprocess.check_output(['ffmpeg','-v','error','-xerror','-i',str(f),'-f','f32le','-']),dtype='<f4').reshape((-1,ch))
 assert np.isfinite(x).all()
 peak=20*np.log10(abs(x).max());rms=10*np.log10(np.mean(x*x))
 assert -24<peak<-.5 and rms>-60 and len(x)>4410
 if ch==2:assert max(abs(x[-1]-x[0]))<.03
 else:audio[k]=x[:,0]
 lines.append(f"|{f.name}|{len(x)/44100:.2f}초|44.1 kHz · {ch}채널|{peak:.1f}|{rms:.1f}|")
corr=np.corrcoef(audio['sidea'],audio['sideb'])[0,1]
assert corr>.95 and corr<1
lines.extend(['',f'A면·B면 파형 상관계수 {corr:.4f}. 말소리는 본문과 녹취로 제시하며, 현장음만 따로 재생한다. 채록 선율은 가사 없이 재현했다.','', '자동 측정과 디코딩 검사 결과다. 실제 기기의 스피커와 이어폰 청감은 별도 확인이 필요하다.'])
(D/'미디어검사.md').write_text('\n'.join(lines))
print('\n'.join(lines[6:]))
