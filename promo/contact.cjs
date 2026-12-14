const {loadImage,createCanvas}=require('@napi-rs/canvas'),fs=require('fs')
;(async()=>{let c=createCanvas(1260,560),g=c.getContext('2d')
for(let n of ['L','R'])for(let i=0;i<=8;i++){
let f='output/playwright/'+n+'/shot'+i+'.jpg'
if(fs.existsSync(f))g.drawImage(await loadImage(f),140*i,n=='L'?0:280,140,280)
}fs.writeFileSync('contact.jpg',c.toBuffer('image/jpeg',92))})()
