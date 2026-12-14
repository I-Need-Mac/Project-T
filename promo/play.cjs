const {chromium}=require(process.env.HOME+'/.npm-cache/_npx/31e32ef8478fbf80/node_modules/playwright')
;(async()=>{
const b=await chromium.launch({channel:'chrome'});try{
const p=await b.newPage({viewport:{width:390,height:780},deviceScaleFactor:2,isMobile:true,hasTouch:true})
p.on('pageerror',e=>console.log(e.message.slice(0,200)))
const wait=n=>p.waitForTimeout(n),snap=async n=>{await wait(900);console.log((await p.locator('body').innerText()).slice(-600));await p.screenshot({path:'output/playwright/'+n+'.png',scale:'css'})}
await p.goto('http://localhost:8094',{timeout:60000});await wait(1600)
const book=process.argv[2],tap=async str=>p.getByText(str,{exact:true}).first().tap({timeout:6000})
await tap(book);await tap('무료로 미리 읽기')
let id=book[0]=='R'?'R':'L',start=Date.now(),done=false,dir='output/playwright/'+id,fs=require('fs')
fs.mkdirSync(dir,{recursive:true})
const take=async n=>{await p.screenshot({path:dir+'/shot'+n+'.jpg',quality:97});console.log(id,n,(await p.locator('body').innerText()).slice(-100))}
if(id=='L'){
await p.getByText(/다가간다/).last().waitFor();await wait(800);await take(0);await p.touchscreen.tap(155,738)
}
await p.getByText(id=='L'?/말을 건다/:/현실성 없는/).last().waitFor();await wait(900);await take(1)
await p.touchscreen.tap(140,id=='L'?625:682)
for(let i=2;i<9;i++){await wait(i==2?340:850);await take(i)}
}finally{await b.close()}
})()
