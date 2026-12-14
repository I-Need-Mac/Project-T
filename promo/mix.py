from pathlib import Path
import subprocess as sp
tracks=[('bgm_lab_01',0,27,0.9,2.1,-18),('bgm_ryta_04',26,34,1.2,2.5,-18)]
for name,start,dur,level in [('lab_hum',0,5,-25),('fx_knock',.45,2,-19),('lab_cube',4.55,2.6,-18),('lab_steps',8.5,3,-22),('fx_switch',16.4,.7,-17),('lab_blackout',18,3.7,-21),('lab_door',21,3,-20),('ryta_book',25.5,4,-20),('ryta_bell',30,2.9,-20),('ryta_fountain',34,4.9,-24),('fx_crowd',39,4,-26),('fx_switch',42.4,.7,-17),('ryta_steps',44,1.6,-21),('ryta_snap',47,.46,-14),('fx_paper',51,2,-21),('ryta_bell',55,3,-23)]:
 tracks.append((name,start,dur,.005,min(.4,dur*.2),level))
args=[];fs=[]
for i,(n,t,d,a,b,v) in enumerate(tracks):
 p=next(Path('../mobile/assets/audio').rglob(n+'.mp3'))
 args+=['-i',str(p)]
 fs.append(f'[{i}:a]aresample=48000,aformat=channel_layouts=stereo,atrim=duration={d},asetpts=PTS-STARTPTS,loudnorm=I={v}:TP=-3:LRA=8,aresample=48000,afade=t=in:d={a},afade=t=out:st={d-b}:d={b},adelay={int(t*1000)}:all=1[s{i}]')
fs.append(''.join(f'[s{i}]' for i in range(len(tracks)))+f'amix=inputs={len(tracks)}:normalize=0,alimiter=limit=0.88:level=0,apad,atrim=duration=60')
sp.run(['ffmpeg','-v','error','-y',*args,'-filter_complex',';'.join(fs),'mix.wav'],check=True)
