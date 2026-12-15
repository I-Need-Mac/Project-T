export const uid=()=>crypto.randomUUID()
export const code=(prefix,n)=>prefix+'-'+String(n).padStart(4,'0')
export const node=(id,title='',text='')=>({id,title,text,chapter:'',choices:[],changes:[],image:'',bgm:'',sfx:'',at:'',after:'',toast:'',memo:''})
export const choice=(text='',to='')=>({id:uid(),text,to,kind:'Normal',gate:null,important:false})
export function create(title,sample=false){
 const a=node('S-0001','첫 장면'), nodes=[a]
 if(sample){
 Object.assign(a,{title:'닫힌 우편함',text:'내 이름이 적힌 봉투가 우편함 틈에 걸려 있다.\n소인이 찍힌 날은 내일이다.',changes:[['I-0001',1]],choices:[choice('편지를 열어 본다','S-0002'),choice('도로 밀어 넣는다','E-0001')]})
 nodes.push({...node('S-0002','한 줄의 부탁','“지금 뒤를 돌아봐.”\n익숙한 필체가 떨리고 있었다.'),choices:[{...choice('열쇠로 문을 연다','E-0002'),gate:['I-0001','More','0'],kind:'Dimmed'},choice('그대로 기다린다','E-0001')]},node('E-0001','긴 기다림','우편함 속에서 다시 종이가 바스락거렸다.'),node('E-0002','다음 날','문 너머에는 어제의 내가 서 있었다.'))
 }
 return {id:uid(),title,author:'',intro:'',genre:'',price:0,nodes,items:sample?[{id:'I-0001',name:'열쇠',kind:0}]:[],files:{},counters:{S:sample?2:1,E:sample?2:0,I:sample?1:0},presets:[]}
}
export const end=n=>n.id.startsWith('E-')
export function validate(p){
 const errors=[],ids=new Set(),items=new Set()
 function check(ok,msg){if(!ok)errors.push(msg)}
 if(!Array.isArray(p.nodes)||!p.nodes.length||!p.items||!p.files)throw Error('원고 형식을 확인해 주세요.')
 for(const i of p.items){
 check(/^I-\d+$/.test(i.id)&&!items.has(i.id)&&i.name.trim()&&[0,1,2,3].includes(i.kind),'아이템 확인 '+i.id)
 items.add(i.id)
 }
 for(const n of p.nodes){
 check(/^[SE]-\d+$/.test(n.id)&&!ids.has(n.id),n.id+' 번호 중복 또는 형식 오류')
 ids.add(n.id)
 }
 check(!end(p.nodes[0]),'첫 블록은 장면이어야 합니다')
 check(p.nodes.some(end),'결말을 추가하세요')
 for(const n of p.nodes){
 const test=(ok,msg)=>check(ok,n.id+' · '+msg)
 test(n.text.trim(),'본문을 입력하세요')
 test(end(n)?!!n.title.trim()&&!n.choices.length:n.choices.length>0,'선택지 또는 결말 제목 확인')
 for(const c of n.choices){
 test(c.text.trim()&&ids.has(c.to),'선택지 문구와 이동 대상 확인')
 test(c.kind==='Normal'||(c.gate&&items.has(c.gate[0])),'조건 아이템 확인')
 if(c.alt)test(ids.has(c.alt)&&Number.isInteger(c.percent)&&c.percent>0&&c.percent<100,'확률과 다른 목적지 확인')
 }
 for(const [id,v] of n.changes)test(items.has(id)&&Number.isInteger(v),'아이템 증감 확인')
 for(const k of ['image','bgm','sfx'])if(n[k])test(Object.hasOwn(p.files,n[k]),'미디어 누락 '+n[k])
 for(const anchor of [n.at,n.after])if(anchor)test(n.text.split(anchor).length===2,'연출 기준 문구를 본문에 한 번만 넣어주세요')
 }
 return errors
}
export function book(p){
 const b={start:p.nodes[0].id,items:{},scenes:{},endings:{}}
 for(const i of p.items)b.items[i.id]={...i,visible:i.kind<2}
 for(const n of p.nodes){
 if(end(n))b.endings[n.id]=n
 else b.scenes[n.id]={...n,choices:n.choices.map(c=>({...c,first:null,second:null,results:[c.alt?[[c.to,100-c.percent],[c.alt,c.percent]]:[[c.to,100]],[],[],[]]}))}
 }
 return b
}
export function snapshot(p){
 const {title,author,genre,intro,price,items,nodes,files}=p
 const used=new Set(nodes.flatMap(n=>[n.image,n.bgm,n.sfx]))
 return {title,author,genre,intro,price,items,nodes:nodes.map(({memo,...n})=>n),files:Object.fromEntries(Object.entries(files).filter(([k])=>used.has(k)))}
}

// Existing ZIPs and spreadsheets use filenames as references. Preserve those
// references when possible and collapse identical bytes into one shared entry.
export function assetUses(p,name){
 return p.nodes.flatMap(n=>['image','bgm','sfx'].filter(k=>n[k]===name).map(slot=>({node:n,slot})))
}
export function mergeAssets(p){
 const seen=new Map(),aliases=new Map()
 for(const [name,data] of Object.entries(p.files)){
  if(typeof data!=='string'||!/^data:(image|audio)\/[\w.+-]+;base64,/.test(data))continue
  const bytes=data.slice(data.indexOf(',')+1)
  if(!seen.has(bytes)){seen.set(bytes,name);continue}
  aliases.set(name,seen.get(bytes))
  delete p.files[name]
 }
 for(const n of p.nodes)for(const k of ['image','bgm','sfx'])if(aliases.has(n[k]))n[k]=aliases.get(n[k])
 return aliases
}
export function assignFile(p,name,data,replace=false){
 if(!name||!/^data:(image\/(png|jpeg|webp)|audio\/(mpeg|mp4|x-m4a|wav|x-wav));base64,[a-zA-Z0-9+/=]+$/.test(data))throw Error('지원하는 이미지나 음원 파일을 선택하세요.')
 if(replace){
  if(!Object.hasOwn(p.files,name)||p.files[name].split('/')[0]!==data.split('/')[0])throw Error('같은 유형의 파일을 선택하세요.')
 }else if(Object.hasOwn(p.files,name)&&p.files[name]!==data){
  const dot=name.lastIndexOf('.'),base=name.slice(0,dot),ext=name.slice(dot)
  let i=2
  while(Object.hasOwn(p.files,base+' ('+i+')'+ext))i++
  name=base+' ('+i+')'+ext
 }
 Object.defineProperty(p.files,name,{value:data,enumerable:true,configurable:true,writable:true})
 const aliases=mergeAssets(p)
 return aliases.get(name)||name
}
