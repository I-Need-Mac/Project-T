import {createCanvas,loadImage} from '@napi-rs/canvas'
import {writeFileSync} from 'node:fs'
import {once} from 'node:events'
const W=1080,H=1920,C=createCanvas(W,H),g=C.getContext('2d'),pics={}
const ink='#101519',wine='#421731',cream='#fff5e2',gold='#f8ce89',blue='#93d9ec',serif='AppleMyungjo',sans='Apple SD Gothic Neo',roman='Didot'
for(let k of 'l02 l04 l06 l10 l12 l14 l18 l19 l23 l31 l39 r45 r01 r03 r04 r08 r10 r22 r25 r29 r52 r36 r48 lab ryta icon'.split(' ')){
 if(k!="icon"&&k[0]!=process.argv[2][0].toLowerCase().replace("t","l"))continue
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
 for(let j=0;j<68;j++){let x=(j*421.23+Math.sin(j*3+t*.6)*30+200)%W,y=(j*169.17+5000-t*(12+j%6*9))%2040-60,r=1+j%5
 layer(.32+.29*Math.sin(j*9+t*2),()=>{gem(x,y,r,warm?cream:blue);if(warm&&j%6==0){line(x-r*3,y,x+r*3,y,cream,1);line(x,y-r*4,x,y+r*4,cream,1)}})}
}
const name=process.argv[2],r=name=='RYTA',title=r?'RYTA':'the LAB',color=r?gold:blue,bg=r?'#321327':'#0e161d',id=r?'R':'L',paper='#faf7f1',black='#312821',accent=r?'#772957':'#294953'
for(let [key,src] of Object.entries({choice:'output/playwright/'+id+'/shot1.jpg',result:'output/playwright/'+id+'/shot'+(r?4:5)+'.jpg',second:'../mobile/dist/preview/'+(r?'clue-bag':'lab-choice')+'.jpg',item:'../mobile/dist/preview/'+(r?'ryta-clue':'lab-clue')+'.jpg'}))pics[key]=await loadImage(src)
function pill(x,y,w,h,rad,c,stroke,width=2){g.beginPath();g.roundRect(x,y,w,h,rad);if(c){g.fillStyle=c;g.fill()}if(stroke){g.lineWidth=width;g.strokeStyle=stroke;g.stroke()}}
function left(str,x,y,size,c=black){g.font=size+'px "'+sans+'"';g.fillStyle=c;g.textAlign='left';g.textBaseline='middle';g.fillText(str,x,y)}
function illustration(k,t,fx=.5,z=1,fy=.5){
 photo(k,0,0,W,1520,z+t*.019,fx,fy)
 shade(0,0,0,1550,bg+'88',bg+'00',bg+'00',bg+'bd',bg)
 box(0,1549,W,380,bg)
}
function caption(a,b,t,yy=1250){
 rule(518,yy-117,156,t,color)
 words(a,518,yy,62,t)
 words(b,518,yy+111,72,t+.1-.62,color)
}
function tap(x,y,t){
 let u=s((t+.34)/.66)
 layer(1-u,()=>{pill(x-27,y-27,54,54,27,accent+'bb');let d=32+75*u;pill(x-d,y-d,2*d,2*d,d,null,accent,5)})
}
function device(key,x,y,w,h){
 g.save();g.translate(x,y)
 pill(-11,-11,w+22,h+22,57,'#121113','#938887',4)
 pill(0,0,w,h,48);g.clip();g.drawImage(pics[key],0,0,w,h);g.restore()
}
function backdrop(k,t){
 photo(k,0,0,W,H,1.15+t*.009);shade(0,0,0,H,bg+'ca',bg+'d9',bg+'fb')
}
function gameplay(t){
 backdrop(r?'r01':'l02',t)
 let zoom=s((t-2.5)/1.38),out=s((t-8.77)/.45)
 let w=674+298*zoom+26*s((t-4)/4),h=2*w,x=(W-w)/2,y=261-948*zoom+170*(1-ease(t/.84))
 layer(1-out,()=>{
 device('choice',x,y,w,h)
 let top=y+h*(r?557:581)/780
 layer(zoom,()=>{
 pill(x,top,w,y+h-top,46,'#eee8df','#c8b9a8')
 let choices=r?[['순수한 아이들이 읽었을 때 때묻지 않은','상상력을 펼칠 수 있는 이야기.'],['아이들이 읽는 현실성 없는 판타지적 이야기.'],['지금은 읽을 수 없는 유치한 이야기.']]:[['저기... (말을 건다)'],['(기척을 좀 더 낸다)'],["('아이'가 들고있는 큐브를 빼앗는다)"]]
 let cy=top+40
 choices.forEach((a,j)=>{
 let target=j===Number(r),hh=a.length>1?189:132,hi=target?s((t-7.25)/.65):0
 pill(x+41,cy,w-82,hh,17,'#fffdf7',hi>.1?accent:'#c4b5a4',2+5*hi)
 layer(hi*.12,()=>pill(x+41,cy,w-82,hh,17,accent))
 a.forEach((str,i)=>left(str,x+75,cy+hh/2+56*(i-(a.length-1)/2),r?39:45))
 left('›',x+w-103,cy+hh/2-3,58)
 if(target&&t>8.36)tap(x+w-181,cy+hh/2,t-8.7)
 cy+=hh+15
 })
 })
 layer(zoom,()=>{shade(0,430,0,top-12,bg,bg+'f9',bg+'00')
 words(r?'당신에게 동화란?':'아이는 당신을 볼 수 없다.',520,253,60,t-2.85)
 words(r?'어떤 답을 고를까?':'어떻게 말을 걸까?',520,358,65,t-3.18,color)})
 })
 if(t>8.77){
 let u=t-8.77
 layer(out,()=>{
 let Y=324+160*(1-ease(u/.75))
 device('result',97,Y,886,1772)
 pill(97,Y+126,886,930,0,paper)
 let a=r?['뒤에는 읽어볼 것도 없다.','결국 동심으로 돌아가 한 번 상상력을','자극하라는 이야기겠지.','','쓸데없는 책을 읽으려고 했다는','생각에 책을 다시 원래 자리로','되돌려 놓는다.']:['당신은 \'아이\'가 당신을 알아채기 위해','말을 걸었습니다.',"\'아이\'는 깜짝 놀라며 말이 들린 쪽을",'향해 돌아봅니다.','','“거기 누구 있어요?”']
 a.forEach((v,i)=>layer(s((u-.13-i*.31)/.36),()=>left(v,148,Y+212+83*i,!r&&i==5?62:44,i==a.length-1?accent:black)))
 shade(0,1050,0,1310,bg+'00',bg)
 words(r?'그런데 문을 열자…':'내 목소리가 들린다.',519,1350,69,u-3,color)
 })
 }
}
function clue(t){
 backdrop(r?'r36':'l23',t)
 let f=s((t-1.05)/.96),w=651+311*f,h=w*2.174,x=540-w/2,y=236-780*f
 device('second',x,y,w,h)
 if(t>1){
 layer(f,()=>{
 let top=r?y+h*.47:y+h*.835
 if(r){
 pill(x,top,w,1100,42,paper)
 left('소지품',x+64,top+108,60);line(x+54,top+190,x+w-54,top+190,'#d9c9bb')
 let labels=['낡은 수첩','사진','종이와 펜']
 labels.forEach((v,i)=>{let yy=top+318+215*i
 g.drawImage(pics.second,17/330*pics.second.width,(457+90*i)/717*pics.second.height,59/330*pics.second.width,76/717*pics.second.height,x+55,yy-75,120,150)
 left(v,x+210,yy-19,51);left('살펴보기  ›',x+210,yy+50,37,'#725643')
 line(x+54,yy+103,x+w-54,yy+103,'#d1c6b7')
 })
 if(t>3.46)tap(x+480,top+343,t-3.8)
 }else{
 pill(x,top,w,y+h-top,35,'#eee8df')
 ;['깨진 안경알로 비춰보게 한다','등불 가까이 대보게 한다'].forEach((v,i)=>{
 let yy=top+36+148*i;pill(x+34,yy,w-68,130,14,'#fffdf7','#bda992')
 left(v,x+66,yy+65,41);g.drawImage(pics.second,218/360*pics.second.width,(677+52*i)/783*pics.second.height,119/360*pics.second.width,36/783*pics.second.height,x+637,yy+24,279,84)
 })
 }
 shade(0,top-304,0,top,bg,bg+'e8',bg+'00')
 box(0,0,W,Math.max(0,top-304),bg)
 words(r?'가방 속, 낡은 수첩 하나.':'두 조각을 맞추자',518,r?304:610,63,t-1.14)
 if(!r)words('작은 글자가 드러났다.',518,721,64,t-1.46,color)
 })
 }
}
function inspect(t){
 backdrop(r?'r36':'l23',t)
 let u=s((t-1.2)/1.32)
 layer(1-u,()=>device('item',202,208,676,1470))
 layer(u,()=>{
 let y=205+175*(1-u)-9*(t-2)
 pill(79,y,922,1352,42,paper)
 left(r?'낡은 수첩':'쪽지',145,y+88,56);left('×',874,y+88,64)
 line(79,y+164,1001,y+164,'#cdbfae')
 photo(r?'r36':'l23',147,y+199,786,645,1+t*.007)
 let lines=r?['‘빨간 모자는 매일 정오에 분수대.',"숲에서는 늘 오른쪽 길.’"]:['‘내일 검사 때,','아무것도 듣지 마라.’']
 lines.forEach((v,i)=>words(v,527,y+957+90*i,r?48:59,t-1.78-i*.53,accent,serif))
 pill(140,y+1165,792,124,20,'#efe6db','#c9baa9')
 left('▶',185,y+1227,35);left(r?'수첩을 넘기는 소리':'문틈으로 종이가 밀려오는 소리',254,y+1227,39)
 })
}
function draw(T){
 let t=T
 box(0,0,W,H,bg)
 if(T<4){
 illustration(r?'r04':'lab',T,r?.54:.46)
 caption(r?'네가 알던 빨간 모자,':'“신님…',r?'정말 영웅이었을까?':'아직 계세요?”',t+.22,1190)
 }else if(T<7){
 t=T-4;illustration(r?'r01':'l14',t)
 caption(r?'도서관에서 발견한':'새하얀 방 안,',r?'빛나는 책 한 권.':'큐브를 맞추는 아이.',t)
 }else if(T<10||T>=55){
 t=T>=55?T-55:T-7
 illustration(r?'ryta':'l10',t,.51,1.01,.4)
 words(title,531,1152,r?198:178,t,cream,roman,3+18*(1-ease(t)))
 rule(534,1315,570,t+.04,color)
 words(T>=55?'문장사이':r?'뒤틀린 동화':'연구소 미스터리',534,1412,T>=55?72:52,t-.28,color,serif,7)
 if(T>=55){
 words('무료로 미리 읽기',532,1540,46,t-.73,cream,sans,4)
 layer(ease(t/.75),()=>{pill(462,796,144,144,32);g.clip();g.drawImage(pics.icon,462,796,144,144)})}
 }else if(T<25)gameplay(T-10)
 else if(T<30){
 t=T-25;illustration(r?'r45':'l10',t,.51)
 caption(r?'도서관 대신 나타난 건':'이 연구소에서',r?'빨간 망토로 가득한 광장.':'내 말을 듣는 건 이 아이뿐.',t)
 }else if(T<34)clue(T-30)
 else if(T<41)inspect(T-34)
 else if(T<44){
 t=T-41;illustration(r?'r22':'l06',t)
 caption(r?'집으로 돌아가려면':'경고를 남긴 사람은',r?'모자를 가져와야 한다.':'누구일까?',t)
 }else if(T<48){
 t=T-44
 for(let i=0;i<3;i++){
 let v=t-i*.64;if(v<0)continue
 let x=(i==1?1:-1)*W*(1-ease(v/.55))
 photo((r?['r08','r25','r03']:['l31','l12','l18'])[i],x,645*i,W,630,1.04+v*.047,.5,.45)
 }
 }else{
 t=T-48;illustration(r?'r29':'l04',t,r?.47:.52)
 caption(r?'늑대의 배를 가른 건,':'저 문 너머에 뭐가 있든,',r?'정말 빨간 모자였을까?':'곁에 있어 줄 건가요?',t+.02,1190)
 
 }
 if(T<10||T>=25&&T<30||T>=41)dust(T,r)
 for(let cut of [4,7,10,25,30,34,41,44,48,55]){
 let d=T-cut
 if(Math.abs(d)<.29)layer(s(1-Math.abs(d)/.29),()=>box(0,0,W,H,cut==48||cut==25?cream:bg))
 }
 layer(s((T-59.24)/.76),()=>box(0,0,W,H,'black'))
}
if(process.argv[3]=='test'){
 let sheet=createCanvas(1200,1068),ctx=sheet.getContext('2d')
 ;[2.5,5.7,9,12,15,18.6,22.8,28,30.9,33,35,39,43,47,51,58].forEach((t,i)=>{draw(t);ctx.drawImage(C,i%6*200,Math.floor(i/6)*356,200,356)})
 writeFileSync(name+'-check.jpg',sheet.toBuffer('image/jpeg',96))
}else for(let i=0;i<1800;i++){
 draw(i/30)
 if(i%300===0)console.error(name,i/30,new Date())
 if(!process.stdout.write(C.data()))await once(process.stdout,'drain')
}
