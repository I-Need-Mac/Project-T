const message=document.querySelector('#message');
const query=new URLSearchParams(location.search);
const ios=/iPhone|iPad|iPod/i.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
const platform=ios?'ios':/Android/i.test(navigator.userAgent)?'android':null;
const tags=query.getAll('src'), campaign=query.getAll('utm_source');
const source=tags.length ? (tags.length===1 && ['profile','dm','dm_intro_ja','dm_ryta_ja','dm_lab_ja','dm_bell_ja'].includes(tags[0]) ? tags[0] : '')
  : campaign.length===1 && /^[a-z0-9][a-z0-9_-]{0,39}$/i.test(campaign[0]) ? campaign[0] : '';
function endpoint(action, params) {
  const search=new URLSearchParams({action,...params});
  if(source) search.set(tags.length?'src':'utm_source',source);
  return '/api/store?'+search;
}
const dest=(key,manual=false)=>endpoint('go',manual?{platform:key,manual:'1'}:{platform:key});
if(platform && !query.has('choose')){
  location.replace(dest(platform));
} else fetch(endpoint('links',{entry:'download'}),{cache:'no-store'}).then(async response=>{
  if(!response.ok) throw Error();
  const ready=await response.json();
  message.textContent=(!ready.ios&&!ready.android)?'앱 출시를 준비하고 있어요.':
    platform && !ready[platform]?'이 기기용 앱은 출시 준비 중입니다.':'사용하시는 기기의 스토어를 선택하세요.';
  for(const key of ['ios','android']){
    const link=document.getElementById(key);
    if(ready[key]) link.href=dest(key,true);
    else {link.setAttribute('aria-disabled','true');link.textContent+=' · 준비 중';}
  }
  document.getElementById('stores').hidden=false;
}).catch(()=>{message.textContent='스토어 정보를 가져오지 못했어요. 잠시 후 다시 시도해 주세요.';});
