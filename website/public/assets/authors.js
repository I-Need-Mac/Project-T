const id=new URLSearchParams(location.search).get('id') || location.pathname.split('/')[2];
const intro=document.querySelector('#intro');
function row(text,url,note) {
  const link=document.createElement('a');
  link.className='work-link';
  link.href=url;
  const title=document.createElement('strong');
  title.textContent=text;
  const detail=document.createElement('span');
  detail.textContent=note+'  ›';
  link.append(title,detail);
  document.querySelector('#works').append(link);
}
fetch(id?'/api/store?action=author&id='+encodeURIComponent(id):'/api/store').then(async r=>{
  if(!r.ok) throw Error();
  const {authors,stories,author}=await r.json();
  if(!id) {
    intro.textContent=authors.length?'필명을 선택하면 작품을 모아 볼 수 있습니다.':'아직 등록된 작가가 없습니다.';
    for (const a of authors) row(a.display_name,'/authors?id='+a.slug,stories.filter(s=>s.title.author?.slug===a.slug).length+'편');
  } else {
    document.querySelector('#heading').textContent=author.display_name;
    document.title=author.display_name+' · 문장사이';
    intro.textContent=author.bio || '작품 '+stories.length+'편';
    for (const s of stories) row(s.title.name,'/play?story='+encodeURIComponent(s.id),s.store.genre);
  }
}).catch(()=>{intro.textContent='작가 정보를 찾을 수 없습니다.';});
