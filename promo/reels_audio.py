import sys
from pathlib import Path
import subprocess as sp
r=sys.argv[1]=='RYTA'
tracks=[('bgm_ryta_library' if r else 'bgm_lab_01',0,29,.36,2,-17),('bgm_ryta_04' if r else 'bgm_lab_08',27,33,1.7,2,-17)]
fx=[('ryta_snap',.2),('ryta_book',4),('ryta_bell',8.5),('ryta_fountain',25),('fx_bag',30),('fx_paper',34),('ryta_leaves',40),('ryta_steps',44),('ryta_snap',48),('ryta_bell',55)] if r else [('fx_knock',.2),('lab_hum',3),('lab_cube',7),('lab_steps',25),('fx_metal',30),('fx_paper',34),('fx_pencil',39),('lab_blackout',43),('lab_door',48),('lab_cube',55)]
for n,t in fx+[('fx_switch',18.7),('fx_switch',33.8),('fx_cloth',13),('fx_paper',54.9)]:
 tracks.append((n,t,3,.005,.4,-21 if n!='fx_switch' else -17))
args=[];fs=[]
for i,(n,t,d,a,b,v) in enumerate(tracks):
 p=next(Path('../mobile/assets/audio').rglob(n+'.mp3'))
 args+=['-i',str(p)]
 fs.append(f'[{i}:a]aresample=48000,aformat=channel_layouts=stereo,atrim=duration={d},asetpts=PTS-STARTPTS,loudnorm=I={v}:TP=-3:LRA=8,aresample=48000,afade=t=in:d={a},afade=t=out:st={d-b}:d={b},adelay={int(t*1000)}:all=1[s{i}]')
fs.append(''.join(f'[s{i}]' for i in range(len(tracks)))+f'amix=inputs={len(tracks)}:normalize=0,alimiter=limit=0.88:level=0,apad,atrim=duration=60')
sp.run(['ffmpeg','-v','error','-y',*args,'-filter_complex',';'.join(fs),'-c:a','aac','-b:a','224k',sys.argv[1]+'.m4a'],check=True)
