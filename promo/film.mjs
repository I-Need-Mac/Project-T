import {createCanvas,loadImage} from '@napi-rs/canvas'
import {writeFileSync} from 'node:fs'
import {once} from 'node:events'
const W=1920,H=1080,C=createCanvas(W,H),g=C.getContext('2d'),pics={}
const ink='#101519',wine='#421731',cream='#fff5e2',gold='#f8ce89',blue='#93d9ec',serif='AppleMyungjo',sans='Apple SD Gothic Neo',roman='Didot'
for(let k of 'l02 l04 l06 l10 l12 l14 l18 l19 r45 r01 r03 r04 r08 r10 r22 r25 r29 r52 lab ryta icon'.split(' ')){
 let p=k=='icon'?'../mobile/assets/icon.png':/^.[0-9]/.test(k)?'../Project-T/Assets/Resources/Art/story_Image_'+(k[0]=='l'?'LAB':'RYTA')+'_'+k.slice(1)+'.png':'../mobile/assets/art/'+k+'_cover.jpg'
 pics[k]=await loadImage(p)
}
const sat=t=>Math.min(1,Math.max(0,t)),ease=t=>1-(1-sat(t))**4,s=t=>sat(t)**2*(3-2*sat(t))
function box(x,y,w,h,c){g.fillStyle=c;g.fillRect(x,y,w,h)}
function layer(a,draw){if(a<=0)return;g.save();g.globalAlpha*=sat(a);draw();g.restore()}
function line(x,y,u,v,c,w=2){g.beginPath();g.moveTo(x,y);g.lineTo(u,v);g.lineWidth=w;g.strokeStyle=c;g.stroke()}
function gem(x,y,r,c){g.save();g.translate(x,y);g.rotate(Math.PI/4);box(-r,-r,r*2,r*2,c);g.restore()}
function print(str,x,y,size,c=cream,font=serif,spacing=0){
 g.font=size+'px "'+font+'"';g.fillStyle=c;g.textBaseline='middle';g.textAlign='center'
 if(!spacing)g.fillText(str,x,y)
 else{let chars=[...str],w=chars.map(i=>g.measureText(i).width);x-=(w.reduce((a,b)=>a+b)+spacing*(w.length-1))/2;chars.forEach((i,j)=>{g.fillText(i,x+w[j]/2,y);x+=w[j]+spacing})}
}
function photo(k,x=0,y=0,w=W,h=H,z=1,fx=.5,fy=.5){
 const im=pics[k],q=Math.max(w/im.width,h/im.height)*z
 g.save();g.beginPath();g.rect(x,y,w,h);g.clip();box(x,y,w,h,'#faf7f1')
 g.drawImage(im,x+(w-im.width*q)*fx,y+(h-im.height*q)*fy,im.width*q,im.height*q);g.restore()
}
function shade(x,y,X,Y,...cols){let a=g.createLinearGradient(x,y,X,Y);cols.forEach((c,i)=>a.addColorStop(i/(cols.length-1),c));box(0,0,W,H,a)}
function words(str,x,y,size,t,c=cream,font=serif,space=0){
 layer(s(t/.46),()=>{g.beginPath();g.rect(0,y-size,W,size*1.71);g.clip();print(str,x,y+(1-ease(t/.85))*size*.95,size,c,font,space)})
}
function rule(x,y,w,t,c){let d=ease(t)*w/2;layer(s(t*4),()=>{line(x-d,y,x+d,y,c,1.5);gem(x,y,6,c)})}
function dust(t,warm){
 for(let j=0;j<68;j++){let x=(j*421.23+Math.sin(j*3+t*.6)*30+200)%W,y=(j*169.17+5000-t*(12+j%6*9))%1200-60,r=1+j%5
 layer(.32+.29*Math.sin(j*9+t*2),()=>{gem(x,y,r,warm?cream:blue);if(warm&&j%6==0){line(x-r*3,y,x+r*3,y,cream,1);line(x,y-r*4,x,y+r*4,cream,1)}})}
}
function title(t,r){
 let c=r?gold:blue,x=r?525:1390
 photo(r?'ryta':'l14',r?695:0,0,1225,H,1.08+t*.029,.5,r?.28:.43)
 let b=r?wine:ink
 shade(r?684:1236,0,r?1220:700,0,b,b+'dc',b+'00')
 words(r?'STORY   II':'STORY   I',x,310,32,t,c,roman,8)
 rule(x,380,370,t-.12,c)
 words(r?'RYTA':'the LAB',x,530,188,t-.18,cream,roman,3+40*(1-ease((t-.18)/1.4)))
 words(r?'뒤틀린 동화':'연구소 미스터리',x,737,44,t-.5,c,serif,10)
}
function lower(k,t,copy,fy=.5,z=1.08){
 photo(k,0,0,W,H,z+t*.028,.5,fy);shade(0,340,0,H,'#10101900','#10101988','#0b0c15f5')
 words(copy,960,876,72,t-.15);rule(960,977,220,t-.2,cream)
}
function path(points,p,c,w=3){
 let f=sat(p)*(points.length-1),i=Math.min(Math.floor(f),points.length-2)
 g.beginPath();g.moveTo(...points[0])
 for(let j=1;j<=i;j++)g.lineTo(...points[j])
 let [x,y]=points[i].map((v,k)=>v+(points[i+1][k]-v)*(f-i))
 g.lineTo(x,y);g.strokeStyle=c;g.lineWidth=w;g.stroke();gem(x,y,6,c)
}
function choose(t,r){
 let c=r?gold:blue,b=r?wine:ink
 photo(r?'r03':'l10',0,0,990,H,1.1+.024*t,.5,.36)
 shade(707,0,1020,0,b+'00',b)
 words(r?'빨간 모자가 나타났다.':'“누구세요?”',1400,275,r?60:78,t)
 let u=ease((t+.32)/1.1)
 layer(s((t+.26)*2),()=>{
 let x=900,y=615
 if(r){
  path([[390,840],[530,762],[660,805],[776,687],[900,615]],u,gold,4)
 }else{
  let pts=Array.from({length:6},(_,i)=>[x+54*Math.sin(i*Math.PI/3+t*.25),y+54*Math.cos(i*Math.PI/3+t*.25)])
  path([...pts,pts[0]],u,c)
  for(let i of [1,3,5])path([[x,y],pts[i]],u,c,2)
 }
 for(let i of [0,1])path([[x+(r?0:55),y],[992,y],[992,532+166*i],[1043,532+166*i]],ease((t-.18-i*.16)/.72),c,2)
 })
 let a=r?['다가간다.','그 자리에서 지켜본다.']:['신이라고 말한다','기억이 나지 않아']
 a.forEach((v,i)=>{let u=t-.42-i*.25,p=i==Number(r)?s((t-3.16)/.24):0
 layer(ease(u/.6),()=>{g.translate(1400+(1-ease(u/.75))*180,532+i*166)
 g.scale(1+.04*p,1+.04*p);g.strokeStyle=c;g.lineWidth=1.6;g.strokeRect(-357,-64,714,128)
 layer(p,()=>box(-357,-64,714,128,c));gem(-282,0,9,p>.5?b:c);print(v,15,0,47,p>.5?b:cream,sans)
 layer(p*(1-s((t-3.4)/.65)),()=>{let d=42*s((t-3.4)/.65);g.strokeRect(-357-d,-64-d,714+d*2,128+d*2)})})})
}
function trip(t,r){
 let a=r?['r25','r08','r22']:['l06','l18','l12']
 a.forEach((k,i)=>{let u=t-i*.52
 if(u<0)return
 let x=644*i,y=(i==1?1:-1)*H*(1-ease(u/.52))
 photo(k,x,y,632,H,1.04+.11*u,.5,.45)
 line(x,y+H,x+632,y+H,r?gold:blue,6)})
}
function frame(T){
 let r=T>=26,t=T
 box(0,0,W,H,r?wine:ink)
 if(T<4.5){
 let d=2+ease(T/4.6)*405
 photo('lab',1210-d,0,d*2,H,1.04,.5,.42)
 shade(800,0,1380,0,ink,ink+'00')
 line(1210+d,0,1210+d,H,blue,2)
 words('“신님…',442,430,84,t-.42,blue);words('아직 계세요?”',554,582,88,t-1.5)
 }else if(T<8.5)title(T-4.5,false)
 else if(T<13)lower('l02',T-8.5,'이곳에서 당신의 목소리를 듣는 건 이 아이뿐.',.49,1.03)
 else if(T<18)choose(T-13,false)
 else if(T<21)trip(T-18,false)
 else if(T<26){
 t=T-21;photo('l04',0,0,W,H,1.06+.031*t,.38,.29);shade(600,0,1500,0,'#11161b00','#11161bd9',ink)
 words('문 너머에 뭐가 있든,',1400,440,65,t-.15)
 words('곁에 있어 줄 건가요?',1400,578,68,t-1.3,blue)
 }else if(T<30){
 t=T-26;photo('r01',0,0,W,H,1.17-.038*t,.5,.46)
 shade(0,480,0,H,'#390f3611','#390f36fa');words('빛나는 책을 펼쳤더니',960,884,78,t-.25)
 }else if(T<34)title(T-30,true)
 else if(T<39){
 t=T-34;lower('r45',t,'집에 돌아갈 단서는 영웅이 쓴 빨간 모자.',.44)
 }else if(T<44)choose(T-39,true)
 else if(T<47)trip(T-44,true)
 else if(T<51){
 t=T-47;photo('r29',0,0,1140,H,1.03+t*.046,.5,.42);shade(780,0,1180,0,wine+'00',wine)
 words('늑대의 배를 가른 건,',1480,416,61,t-.06)
 words('정말 빨간 모자였을까?',1480,556,65,t-.88,gold)
 }else if(T<55){
 t=T-51;photo('l10',0,0,960,H,1.26-t*.038,.5,.35);photo('r04',960,0,960,H,1.26-t*.038,.5,.38)
 shade(0,360,0,H,'#100f1a00','#100f1afd');line(960,0,960,680,cream,2)
 rule(960,680,560,t,gold);words('두 이야기의 결말은',960,793,66,t);words('당신의 선택에 달려 있다.',960,914,78,t+.05-.65,gold)
 }else{
 t=T-55;shade(0,H,W,0,'#0c171e','#221b29','#551936')
 layer(ease(t/.8),()=>{let y=290+55*(1-ease(t));g.beginPath();g.roundRect(871,y-89,178,178,40);g.clip();g.drawImage(pics.icon,871,y-89,178,178)})
 words('문장사이',960,541,155,t-.15,cream,serif,24+45*(1-ease(t/1.8)))
 rule(960,691,762,t-.32,gold)
 words('the LAB   ×   RYTA',960,777,49,t-.52,gold,roman,4)
 words('무료 미리보기로 시작하세요',960,914,40,t-.93,cream,sans,4)
 }
 dust(T,r)
 for(let cut of [4.5,13,30,39,51]){
 let u=T-cut
 if(Math.abs(u)<.53){
 let c=cut<26?blue:gold,b=cut<26?ink:wine
 g.save();g.translate(-420+2760*s((u+.53)/1.06),540);g.rotate(cut<26?0:.26)
 let x=1470*(1-s(Math.abs(u)/.53))
 box(-x,-1100,2*x,2200,b)
 for(let k of [-1,1]){box(k*x,-1100,3,2200,c);box(k*(x+22),-1100,1,2200,c)}
 gem(0,0,24,c);gem(0,0,17,b);g.restore()
 }
 }
 for(let cut of [8.5,18,21,26,34,44,47,55]){
 let u=T-cut,flash=[18,26,47].includes(cut),a=flash?.36:.17
 if(u>=-a&&u<a*1.7)layer(s(1-Math.abs(u)/(u<0?a:a*1.7)),()=>box(0,0,W,H,flash?cream:'#100f17'))
 }
 layer(Math.max(1-s(T/.63),s((T-59)/1)),()=>box(0,0,W,H,'black'))
}
if(process.argv[2]=='poster'){
 photo('l10',0,0,960,H,1.22,.5,.35);photo('r04',960,0,960,H,1.18,.5,.35)
 shade(0,335,0,H,'#140e1c00','#14111e66','#120f1efc')
 line(960,0,960,601,cream,2);rule(960,601,620,1,gold)
 print('문장사이',960,766,162,cream,serif,24)
 print('the LAB   ×   RYTA',960,944,58,gold,roman,5)
 dust(54,true)
 writeFileSync('thumbnail.jpg',C.toBuffer('image/jpeg',96))
}else if(process.argv[2]=='proof'){
 let a=createCanvas(1200,7*225),b=a.getContext('2d')
 ;[1,3,6.5,10,15,17,20,24,28,32,37,41,43,46,50,52,54,56,58,59,59.5].forEach((t,i)=>{frame(t);b.drawImage(C,i%3*400,Math.floor(i/3)*225,400,225)})
 writeFileSync('proof.jpg',a.toBuffer('image/jpeg',94))
}else for(let i=0;i<1800;i++){
 frame(i/30);if(i%150==0)console.error(i/30,new Date())
 if(!process.stdout.write(C.data()))await once(process.stdout,'drain')
}
