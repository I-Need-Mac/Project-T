from pathlib import Path
import numpy as np, subprocess, wave, json
D=Path(__file__).resolve().parents[1]/'LastSignal'
R=44100
rng=np.random.default_rng(127)
def axis(t):return np.arange(round(t*R))/R
def env(t,attack,decay):return (1-np.exp(-t/attack))*np.exp(-t/decay)
def sine(t,f):return np.sin(t*2*np.pi*f)
def noise(t,n):
 a=rng.normal(size=len(t))
 b=np.cumsum(np.r_[0,a,np.zeros(n-1)])
 return (b[n:]-b[:-n])/np.sqrt(n)
def tone(t,f,d,style=0):
 v=np.zeros_like(t)
 for i,(p,g) in enumerate([[(1,1),(2.002,.32),(3.01,.14),(4.025,.064),(5.04,.024)],[(1,.8),(2.68,.27),(4.1,.12),(5.43,.055),(8.11,.028)],[(1,.7),(2,.12),(3,.08),(4,.025)]][style]):
  v+=g*(sine(t,f*p)+.43*sine(t,f*p*1.0016))*env(t,[.006,.002,.34][style],d/(1+i*.38))
 return v*np.minimum(1,(t[-1]-t)/.08)
def add(a,at,x,g=1):
 i=round(at*R); n=min(len(a)-i,len(x));a[i:i+n]+=x[:n]*g
def wav(name,x,pk=.57):
 x=x.copy();x*=np.minimum(1,np.arange(len(x))[::-1]/(.03*R))
 x*=pk/abs(x).max()
 with wave.open(str(D/(name+'.wav')),'wb') as w:
  w.setparams((1,2,R,0,'NONE',''));w.writeframes((32767*x).astype('<i2').tobytes())
# Bell + dropped coin. Reuse the actual captured passage for the comparison.
t=axis(3.85); bell=noise(t,16)*.018
for at,g in [(.025,1),(.71,.68)]:add(bell,at,tone(axis(3),523,.78,1),g)
for i,at in enumerate([1.57,1.81,1.95,2.04,2.10,2.144,2.18]):
 add(bell,at,tone(axis(.41),1430+i*13,.068,1),.39*.85**i)
add(bell,2.19,noise(axis(1.05),8)*np.linspace(.046,0,round(1.05*R))*(1+sine(axis(1.05),24)))
wav('chime',bell)
wav('compare',np.r_[bell,np.zeros(round(R*.45)),bell])
t=axis(1.3)
def clack(f):return (noise(t,7)*.3+tone(t,f,.049))*env(t,.0008,.055)
for n,events in {'switch':[(0,411),(.096,238)],'latch':[(0,245),(.07,390),(.38,131)],'dial':[(0,502),(.16,394),(.28,376),(.38,313),(.455,298)],'steps':[(0,116),(.41,101),(.87,124)]}.items():
 a=t*0
 for at,f in events:add(a,at,clack(f))
 wav(n,a[:int((events[-1][0]+.28)*R)],.43)
wav('paper',noise(t,4)*(.8*env(t,.065,.19)+.58*env(np.maximum(0,t-.25),.12,.17))*(1+.25*sine(t,31)),.39)
wav('windback',noise(t,9)*.1+np.sin(2*np.pi*(274*t+250*t*t-160*t**3))*.18*env(t,.14,.65),.37)
t=axis(3.2);wav('key',tone(t,110,.98)+tone(t,110.7,.85)*.38)
wav('mute',tone(t,110,.085)+noise(t,112)*env(t,.01,.049)*.9)
wav('air',noise(t,32)*env(t,.3,1.3)+noise(t,5)*.2*env(t,.12,.41),.35)
wav('signal',sum(tone(t,440*2**(k/12),.62)*.45 for k in (0,7,14)),.42)
t=axis(4.6); melody=t*0
for n,at in zip([62,65,69,64,65],[0,.51,1.03,2.54,3.07]):add(melody,at,tone(axis(1.5),440*2**((n-69)/12),.45))
wav('tune',melody)
songs={'mist':'저녁 배가 떠난 뒤','trace':'먹지의 뒷면','alibi':'4분의 공백','home':'물비늘 변주'}
for j,(name,title) in enumerate(songs.items()):
 beat=[.62,.53,.48,.67][j]
 chords=[
 [(38,45,53,64),(34,41,50,57),(36,43,52,62),(33,40,49,55)],
 [(38,45,52,60),(41,48,57,64),(35,42,50,57),(34,41,52,57)],
 [(38,45,53,58),(39,46,55,62),(38,44,53,59),(33,40,49,58)],
 [(41,48,57,64),(36,43,52,62),(38,45,53,60),(34,41,50,60)]][j]
 length=round(beat*6*16*R)
 mix=np.zeros((length,2))
 def play(at,note,g,pan,d,style):
  x=tone(axis(min(9,5*d)),440*2**((note-69)/12),d,style)*g
  for delay,vol,p in [(0,1,pan),(.17,.12,-pan),(.39,.09,.34),(.71,.06,-.39)]:
   i=round((at*beat+delay)*R)%length
   for k in range(2):
    y=x*(1+p*(1-2*k))*vol
    m=min(len(x),length-i)
    mix[i:i+m,k]+=y[:m];mix[:len(x)-m,k]+=y[m:]
 for bar in range(16):
  a=bar*6;c=chords[bar%4]
  play(a,c[0],.37,0,1.45,0)
  play(a,c[1],.23,-.13,2.16,2)
  play(a+.12,c[2],.15,.32,2.02,2)
  for k in ([1,4],[1,2.5,4,5],[.5,1.5,3,3.5,5],[1,2,4])[j]:
   play(a+k+rng.random()*.04,c[(int(k)+bar)%3+1],rng.uniform(.08,.16),rng.uniform(-.5,.5),.72,0)
  if bar%4 in [0,2,3]:
   motif=[[62,65,69,None,64,65],[69,None,65,64,None,62],[65,64,None,61,62,None],[72,69,65,None,67,69]][(j+bar//4)%4]
   if bar%4==2:motif=[c[3]+5,None,None,c[3],None,None]
   if bar%4==3:motif=[c[2]+12,None,None,None,None,None]
   for k,n in enumerate(motif):
    if n:play(a+k+.027,n,.19 if k else .245,.19,1.05,1 if bar//4==2 else 0)
 mix*=.52/np.max(abs(mix))
 subprocess.run(['ffmpeg','-v','error','-y','-f','f32le','-ar',str(R),'-ac','2','-i','-','-b:a','128k','-metadata','title='+title,str(D/(name+'.mp3'))],input=mix.astype('<f4').tobytes(),check=True)
 print(title,length/R)
# A and B sides carry the same event with different tape and broadcast noise.
for name,level,width in [('sidea',.008,6),('sideb',.024,21)]:
 t=axis(4.75);x=noise(t,width)*level
 add(x,.31,bell)
 wav(name,x)
# Wordless sung melody, 8 bars of 3/4, syllabic formants with a rest in the second bar.
t=axis(15.2);x=noise(t,11)*.005
for beat0,n,m in [(0,62,.88),(1,65,.86),(2,69,1),(5,64,.9),(6,65,1.9),(8,62,.88),(9,60,1.7),(11,57,.9),(12,62,1),(13,65,1),(14,69,1),(17,72,1),(18,69,1.8),(20,65,1),(21,62,2.7)]:
 u=axis(.58*m);f=440*2**((n-69)/12)
 phase=np.cumsum(f*(1-.039*np.exp(-u/.035)+.008*sine(u,5.2)*np.minimum(1,u/.3)))/R
 y=0
 for h in range(1,15):
  hz=h*f
  amp=(.48+2.8*np.exp(-((hz-710)/175)**2)+1.8*np.exp(-((hz-1180)/210)**2)+.75*np.exp(-((hz-2440)/300)**2))/h**1.2
  y+=sine(phase,h)*amp
 y=(y+.029*noise(u,6))*np.minimum(1,u/.076)*np.minimum(1,(u[-1]-u)/.115)
 add(x,.33+beat0*.58,y);add(x,.44+beat0*.58,y,.11)
wav('humming',x)
for j,(name,title,root,pattern) in enumerate([('tide','물 아래서',45,[0,7,10,5]),('glass','빈 의자',50,[0,-2,-4,-7]),('wire','회선 너머',40,[0,1,5,3]),('reel','밤손님',43,[0,3,5,-2])]):
 beat=[.84,.65,.57,.74][j]; length=round(beat*8*12*R)
 x=np.zeros((length,2))
 def strike(at,n,g,pan,d,style):
  y=tone(axis(min(8,5*d)),440*2**((n-69)/12),d,style)*g
  for dt,vol in [(0,1),(.27,.18),(.55,.075)]:
   i=round(R*(at*beat+dt))%length
   z=y[:,None]*np.array([1+pan,1-pan])*vol
   m=min(len(z),length-i);x[i:i+m]+=z[:m];x[:len(z)-m]+=z[m:]
 for i in range(12):
  base=root+pattern[i%4]
  strike(i*8,base-12,.29,0,2.4,2)
  strike(i*8+.035,base,.15,-.18,2,0)
  strike(i*8+3,base+7,.09,.29,1.35,2)
  for k in [1,3,4.5,6]:
   n=[0,7,12,15,19,22][int(k+i+j)%6]
   if i%4!=3 or k==1:strike(i*8+k,base+n,rng.uniform(.043,.081),rng.uniform(-.45,.45),1.05,j%2)
  if i%4==0:
   for k,n in enumerate([[12,15,19,0,14],[19,17,15,0,7],[7,8,3,0,2],[15,19,24,0,22]][j]):
    if n:strike(i*8+k+.18,root+n,.102,0,1.49,0)
 x*=.45/np.max(abs(x))
 subprocess.run(['ffmpeg','-v','error','-y','-f','f32le','-ar',str(R),'-ac','2','-i','-','-b:a','128k','-metadata','title='+title,str(D/(name+'.mp3'))],input=x.astype('<f4').tobytes(),check=True)
# Four positions in the courtyard. Each mic hears one incident at a different distance.
t=axis(6.0)
glass=t*0
for i,at in enumerate([.41,.56,.84,1.08,1.35,1.92]):
 add(glass,at,tone(axis(.78),[862,650,984,721,611,941][i],.09,1)*.22)
 add(glass,at,clack(175)*.22)
duck=t*0
for at,f in [(3.62,828),(3.86,705)]:
 u=axis(.29);a=f*u+92*u**2-870*u**3
 add(duck,at,(sine(a,1)+.35*sine(a,2)+.19*sine(a,3))*np.sin(np.pi*u/.29)**1.4*.23)
bugs=noise(t,2)*(.5+.48*sine(t,47))*sine(t,3150)*.052*np.clip((1.84-t)*32,0,1)
run=t*0
for i,v in enumerate([2.12,2.47,2.77,3.08,3.35,3.63]):add(run,v,clack(123+i*3)*(.13+.04*i))
rustle=t*0
add(rustle,.64,noise(axis(1.89),5)*env(axis(1.89),.054,.38)*.13)
for name,x in zip(['room','pot','window','yard'],[glass+.18*rustle,.57*glass+rustle,bugs+.24*glass+.55*run+.29*duck,duck+run+.2*rustle]):
 wav(name,x+noise(t,23)*.006,.47)
