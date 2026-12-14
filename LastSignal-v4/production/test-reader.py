from pathlib import Path
import json,tempfile,subprocess
D=Path(__file__).resolve().parents[1]
page=(D/'두번울린종.html').read_text()
routes=json.loads((D/'production/routes.json').read_text())
test="""<script>
const hold=setInterval(()=>{},1);(async()=>{
try{
let checked=0;
const ok=x=>{if(!x)throw Error('failed at '+state.run.node)};
for(const [id,route] of Object.entries(ROUTES)){
state=start(book,state.endings);render();
for(const [n,c] of route){ok(state.run.node===n);let button=main.querySelector('[data-choice="'+c+'"]');ok(button&&!button.disabled);button.click();ok(document.documentElement.scrollWidth<=innerWidth)}
ok(state.run.node===id);
const img=main.querySelector('img');
ok(img && img.src===media[book.endings[id].image]);img.click();ok(zoom.open);zoom.close();
checked++;
}
for(const k of state.endings){
 $('#ends').click();const e=book.endings[k];
 Array.from(section.querySelectorAll('button')).find(b=>b.textContent===e.title).click();
 const img=section.querySelector('img');ok(img && img.src===media[e.image]);
 img.click();ok(zoom.open);zoom.close();panel.close();
}
for(const i of visibleInventory(book,state.run.inventory)){
inventoryList();inspect(i.id);ok(section.querySelector('img'));section.querySelector('img').click();ok(zoom.open);zoom.close();panel.close()
}
document.body.textContent="PATHS OK";const ctx=new AudioContext();
await Promise.all(Object.entries(media).map(async ([key,uri])=>{
 if(data.assets[key].ratio){const im=new Image();im.src=uri;await im.decode();ok(im.naturalWidth===im.naturalHeight&&im.naturalWidth>=384)}
 else{let buffer=await (await fetch(uri)).arrayBuffer();let clip=await ctx.decodeAudioData(buffer);ok(clip.duration>0)}
}));
document.body.textContent='PASS '+checked+' endings '+Object.keys(media).length+' media '+state.endings.length+' collected';
}catch(err){document.body.textContent='FAILED '+err.message+' '+err.stack}
})().finally(()=>clearInterval(hold))</script>""".replace('ROUTES',json.dumps(routes))
with tempfile.TemporaryDirectory() as tmp:
 f=Path(tmp)/'reader.html';f.write_text(page.replace('</html>',test+'</html>'))
 cmd=['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome','--headless','--disable-background-networking','--disable-extensions','--no-first-run','--no-default-browser-check','--user-data-dir='+tmp+'/profile','--window-size=390,844','--virtual-time-budget=16000000','--dump-dom',f.as_uri()]
 a=subprocess.run(cmd,capture_output=True,timeout=110)
 print(a.returncode,a.stderr.decode()[-450:],a.stdout.decode().split("<body>")[-1][:270],a.stdout.decode()[-320:])
 count=len(json.loads((D/'LastSignal/story.json').read_text())['assets'])
 assert f'PASS 30 endings {count} media 30 collected'.encode() in a.stdout
