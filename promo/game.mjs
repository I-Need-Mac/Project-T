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
for(let id of ['L','R']){
 for(let i of [1,2,3,4,5])pics[id+i]=await loadImage('output/playwright/'+id+'/shot'+i+'.jpg')
 pics[id+'bag']=await loadImage('../mobile/dist/preview/'+(id=='L'?'lab-clue':'ryta-photo')+'.jpg')
}
function game(t,r,bag=false){
 const id=r?'R':'L',tone=r?gold:blue,bg=r?wine:ink,hit=r?5.5:5,u=t-hit
 photo(r?'r04':'l10',0,0,W,H,1.2+t*.018,.8,.32)
 shade(0,0,W,0,bg+'80',bg+'eb',bg+'fa')
 dust(t,r)
 let x=410-225*(1-ease(t/.8)),y=540,xx=1240
 const before=pics[id+1],after=pics[id+(r?4:5)],item=pics[id+'bag']
 let h=966,w=h*(bag?item.width/item.height:.5)
 function round(x,y,w,h,rad){g.beginPath();g.roundRect(x,y,w,h,rad);g.clip()}
 function screen(im){
 layer(1,()=>{round(x-w/2,y-h/2,w,h,33);g.drawImage(im,x-w/2,y-h/2,w,h)})
 }
 layer(1,()=>{round(x-w/2-10,y-h/2-10,w+20,h+20,42);box(0,0,W,H,'#19191c');round(x-w/2-7,y-h/2-7,w+14,h+14,40);box(0,0,W,H,'#777477')})
 if(bag)screen(item)
 else{
 screen(before)
 layer(s(u/.26),()=>{screen(after);let a=y-h/2+h/780*(r?96:125)
 box(x-w/2+2,a+(r?134:99)*s((u-.15)/1.58),w-4,290,'#faf7f1')})
 }
 words(r?'RYTA':'the LAB',xx,133,56,t,tone,roman,5)
 rule(xx,201,410,t-.04,tone)
 const name=bag?(r?'사진 뒷면에 남은 한마디':'문틈으로 들어온 쪽지'):(r?'동화란 어떤 이야기일까?':'아이에게 어떻게 다가갈까?')
 layer(bag?1:1-s((u+.06)/.27),()=>words(name,xx,311,66,t-.04))
 if(!bag)words(r?'책을 덮고 돌아서려는 순간':'아이에게 목소리가 닿았다.',xx,311,64,u-.14)
 function detail(im,top,height,alpha,offset=0){
 let width=996,hh=width*height/390,Y=690-hh/2+offset
 layer(alpha,()=>{round(xx-width/2,Y,width,hh,28);g.drawImage(im,0,top*im.height/780,im.width,height*im.height/780,xx-width/2,Y,width,hh)})
 }
 if(bag){
 detail(item,r?292:470,r?190:144,ease(t/.45),80*(1-ease(t/.7)))
 return
 }
 let z=s((u-.04)/.36)
 detail(before,r?557:581,r?223:199,(1-z)*ease((t-.2)/.6),80*(1-ease((t-.2)/.75))-z*120)
 let ty=r?682:625,sy=r?557:581
 layer((1-z)*s((u+.85)/.48),()=>{
 let cy=690+(ty-(780+sy)/2)*996/390-z*120
 g.strokeStyle=r?'#91345e':'#316471';g.lineWidth=6;g.beginPath();g.roundRect(xx-455,cy-64,910,128,16);g.stroke()
 for(let [X,Y,d] of [[xx+325,cy,1],[x+143,y+(ty-390)*h/780,.54]]){
 let m=s((u+.44)/.5)
 layer(1-m*.75,()=>{g.fillStyle=r?'#903363aa':'#255362aa';g.beginPath();g.arc(X,Y,(14+m*35)*d,0,Math.PI*2);g.fill()})
 }
 })
 let ht=r?180:170,yy=690-ht*996/780+(1-z)*120
 detail(after,55,ht,z,(1-z)*120)
 layer(z,()=>{let Y=yy+((r?41:70)+(r?139:100)*s((u-.18)/1.65))*996/390
 box(xx-497,Y,994,Math.max(0,yy+ht*996/390-Y),'#faf7f1')})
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
 else if(T<18)game(T-8.5,false)
 else if(T<21)game(T-18,false,true)
 else if(T<26){
 t=T-21;photo('l04',0,0,W,H,1.06+.031*t,.38,.29);shade(600,0,1500,0,'#11161b00','#11161bd9',ink)
 words('문 너머에 뭐가 있든,',1400,440,65,t-.15)
 words('곁에 있어 줄 건가요?',1400,578,68,t-1.3,blue)
 }else if(T<30){
 t=T-26;photo('r01',0,0,W,H,1.17-.038*t,.5,.46)
 shade(0,480,0,H,'#390f3611','#390f36fa');words('빛나는 책을 펼쳤더니',960,884,78,t-.25)
 }else if(T<34)title(T-30,true)
 else if(T<44)game(T-34,true)
 else if(T<47)game(T-44,true,true)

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
 if(T<8.5||T>=21&&T<34||T>=47)dust(T,r)
 for(let cut of [4.5,30,51]){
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
 let u=T-cut,flash=[26,47].includes(cut),a=flash?.36:.17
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
 ;[10,13.4,16.5,20,36,39.4,43,46,50].forEach((t,i)=>{frame(t);b.drawImage(C,i%3*400,Math.floor(i/3)*225,400,225)})
 writeFileSync('proof.jpg',a.toBuffer('image/jpeg',94))
}else for(let i=0;i<1800;i++){
 frame(i/30);if(i%150==0)console.error(i/30,new Date())
 if(!process.stdout.write(C.data()))await once(process.stdout,'drain')
}
