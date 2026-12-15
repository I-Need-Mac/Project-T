import {create,node,choice,uid} from './model.js'
const ready=new Promise((resolve,reject)=>{
 const r=indexedDB.open('munjang-studio',1)
 r.onupgradeneeded=()=>r.result.createObjectStore('drafts',{keyPath:'id'})
 r.onerror=()=>reject(r.error)
 r.onsuccess=()=>resolve(r.result)
})
export async function db(method,...args){
 const base=await ready
 return new Promise((resolve,reject)=>{
 const tx=base.transaction('drafts',method.startsWith('get')?'readonly':'readwrite')
 const q=tx.objectStore('drafts')[method](...args)
 tx.oncomplete=()=>resolve(q.result)
 tx.onabort=()=>reject(tx.error)
 })
}
const host='https://wjuchinjswbgafmnsraz.supabase.co'
let apikey
export async function request(path,body){
 if(!apikey){
  const config=await fetch('/api/studio-config')
  if(!config.ok) throw Error('검수실 연결 설정을 확인해 주세요.')
  apikey=(await config.json()).publishableKey
 }
 const token=sessionStorage.studioToken
 const r=await fetch(host+path,{method:'POST',headers:{apikey,'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},body:JSON.stringify(body)})
 const data=await r.json()
 if(!r.ok){
 if(r.status===401&&token){delete sessionStorage.studioToken;throw Error('다시 로그인해 주세요.')}
 throw Error(data.code==='23505'?'이미 검수 중이거나 공개 대기 중인 버전이 있습니다.':data.msg||data.message||'요청 실패')
 }
 return data
}
export const rpc=(op,payload={})=>request('/rest/v1/rpc/studio_action',{op,payload})
function download(content,name){
 const a=document.createElement('a')
 a.href=URL.createObjectURL(new Blob([content]));a.download=name;a.click()
 setTimeout(()=>URL.revokeObjectURL(a.href),30000)
}
async function load(lib){
 if(lib==='excel') await import('./exceljs.min.js')
 else await import('./jszip.min.js')
}
export async function backup(p){
 await load('zip')
 const zip=new JSZip()
 zip.file('project.json',JSON.stringify(p))
 download(await zip.generateAsync({type:'blob'}),p.title+'.zip')
}
export async function workbook(p){
 await load('excel')
 const w=new ExcelJS.Workbook()
 function sheet(name,fields,rows){
 const s=w.addWorksheet(name,{views:[{state:'frozen',ySplit:1}]})
 s.addRow(fields.split('|'))
 s.addRows(rows)
 s.columns.forEach(c=>{c.width=c.header==='본문'?64:22;c.alignment={wrapText:true,vertical:'top'}})
 s.getRow(1).eachCell(c=>{c.font={bold:true,color:{argb:'FFFFFFFF'}};c.fill={type:'pattern',pattern:'solid',fgColor:{argb:'FF763D44'}}})
 }
 sheet('작성가이드','항목|작성법',[['장면','첫 행에서 시작합니다. S-0001은 장면, E-0001은 결말입니다.'],['선택지','출발과 도착에 블록 ID를 적으세요. 표시 방식은 Normal, Hidden, Dimmed입니다.'],['미디어','파일명을 적고 가져온 뒤 해당 파일을 첨부하세요.'],['유형','0 보유, 1 수량, 2 재화, 3 반복 기록'],['조건','More, Less, Equal 중 하나를 입력합니다.']])
 sheet('작품','제목|작가|소개|장르|가격',[[p.title,p.author,p.intro,p.genre,p.price]])
 sheet('장면','ID|챕터|제목|본문|삽화|삽화 직전 문구|BGM|효과음|효과음 문구|알림|메모',p.nodes.map(n=>[n.id,n.chapter,n.title,n.text,n.image,n.after,n.bgm,n.sfx,n.at,n.toast,n.memo]))
 sheet('선택지','출발|문구|도착|방식|조건 아이템|비교|값|중요|다른 목적지|확률|ID',p.nodes.flatMap(n=>n.choices.map(c=>[n.id,c.text,c.to,c.kind,...(c.gate||['','','']),c.important?'Y':'',c.alt,c.percent,c.id])))
 sheet('아이템','ID|이름|유형',p.items.map(i=>[i.id,i.name,i.kind]))
 sheet('변화','장면|아이템|증감',p.nodes.flatMap(n=>n.changes.map(c=>[n.id,...c])))
 download(await w.xlsx.writeBuffer(),p.title+'.xlsx')
}
export async function read(file){
 if(file.name.endsWith('.zip')){
 await load('zip')
 const z=await JSZip.loadAsync(file)
 const p=JSON.parse(await z.file('project.json').async('string'))
 return {...p,id:uid()}
 }
 await load('excel')
 const w=new ExcelJS.Workbook()
 await w.xlsx.load(await file.arrayBuffer())
 function rows(name){
 const result=[]
 w.getWorksheet(name).eachRow((row,i)=>{if(i>1)result.push(Array.from({length:11},(_,k)=>row.getCell(k+1).text))})
 return result
 }
 const [[title,author,intro,genre,price]]=rows('작품')
 const p={...create(title),author,intro,genre,price:Number(price)}
 p.nodes=rows('장면').map(([id,chapter,title,text,image,after,bgm,sfx,at,toast,memo])=>({...node(id,title,text),chapter,image,after,bgm,sfx,at,toast,memo}))
 const map=new Map(p.nodes.map(n=>[n.id,n]))
 if(!map.size||map.size!==p.nodes.length)throw Error('장면 ID 누락 또는 중복')
 rows('선택지').forEach(([from,text,to,kind,item,op,val,imp,alt,pct,id],i)=>{
 if(!map.has(from))throw Error('선택지 '+(i+2)+'행 출발 ID 오류')
 map.get(from).choices.push({...choice(text,to),id:id||uid(),kind:kind||'Normal',gate:item?[item,op,val]:null,important:imp==='Y',alt,percent:Number(pct)})
 })
 p.items=rows('아이템').map(([id,name,k])=>({id,name,kind:Number(k)}))
 for(const [from,item,v] of rows('변화'))map.get(from).changes.push([item,Number(v)])
 for(const i of [...p.items,...p.nodes]){
 const k=i.id[0]
 if(!/^[ISE]-\d+$/.test(i.id))throw Error('ID 확인 '+i.id)
 p.counters[k]=Math.max(p.counters[k],Number(i.id.slice(2)))
 }
 return p
}
