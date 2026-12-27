fetch('/api/store').then(async r=>{
  if(!r.ok) return;
  const {stories}=await r.json();
  const shelf=document.querySelector('.shelf');
  const cards=Array.from(document.querySelector('#cards').content.children);
  if (!stories.length) document.querySelector('#period').textContent='현재 공개된 작품이 없습니다.';
  for (const story of stories) {
    const card=cards.find(c=>c.id.slice(5)===story.id);
    if(!card) continue;
    const a=story.title.author;
    const byline=document.createElement(a?'a':'span');
    byline.className='byline';
    if(a) byline.href='/authors?id='+a.slug;
    byline.textContent='글 · '+(a?.display_name ?? '미정');
    card.querySelector('h3').after(byline);
    if(story.rank) card.querySelector('.genre').prepend(story.rank+'위　');
    shelf.append(card);
  }
  if (!stories.length) return;
  document.querySelector('#story-title').textContent=stories.some(s=>s.rank)?'주간 인기 순위':'수록 작품';
  document.querySelector('#period').textContent=stories.some(s=>s.rank)?'최근 7일 읽기 시작 기준':'주간 인기 순위 집계 중';
}).catch(()=>{});
