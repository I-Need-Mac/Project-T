(() => {
  const page=location.pathname.split('/')[1]||'home';
  let source='direct';
  if(document.referrer) {
    const host=new URL(document.referrer).hostname;
    source=host===location.hostname?'internal':/(google|naver|daum|bing|yahoo)\./i.test(host)?'search':
      /(instagram|facebook|tiktok|twitter|t\.co|threads|youtube)\./i.test(host)?'social':'external';
  }
  window.storeEvent=(kind,story,percent)=>fetch('/api/store?action=event',{method:'POST',keepalive:true,
    headers:{'Content-Type':'application/json'},body:JSON.stringify({kind,story,percent,page,source})}).catch(()=>{});
  window.storeEvent('page');
  document.addEventListener('visibilitychange',()=>{
    if(!document.hidden) window.storeEvent('page');
  });
})();
