function el(tag,text,css){
  const n=document.createElement(tag);
  if(text!=null)n.textContent=text;
  if(css)n.className=css;
  return n;
}
export function dropImage(area,onFile){
  area.addEventListener('dragover',e=>{
    if(!e.dataTransfer.types.includes('Files'))return;
    e.preventDefault();e.dataTransfer.dropEffect='copy';area.classList.add('over');
  });
  area.addEventListener('dragleave',e=>{if(!area.contains(e.relatedTarget))area.classList.remove('over');});
  area.addEventListener('drop',e=>{
    e.preventDefault();e.stopPropagation();area.classList.remove('over');
    if(e.dataTransfer.files.length!==1){alert('이미지를 한 장씩 올려 주세요.');return;}
    onFile(e.dataTransfer.files[0]);
  });
}
export function imageDetail({name,src,uses,jump,replace,history}){
  const d=el('dialog',null,'pictureDetail'),head=el('div',null,'pictureTop');
  d.setAttribute('aria-label','이미지 상세');
  function button(label,fn){
    const b=el('button',label);b.onclick=fn;return b;
  }
  head.append(el('strong',name),button('닫기',()=>d.close()));
  const grid=el('div',null,'pictureGrid'),left=el('div',null,'pictureDrop'),right=el('div',null,'pictureUses');
  const img=el('img');img.src=src;img.alt=name;
  const picker=el('input');picker.type='file';picker.accept='.png,.webp,.jpg,.jpeg';picker.hidden=true;
  const apply=file=>{if(file){d.close();replace(file);}};
  picker.onchange=()=>apply(picker.files[0]);
  dropImage(left,apply);
  left.append(img,picker,el('span','여기에 이미지를 놓으면 연결된 모든 장면의 삽화가 교체됩니다.'),button('이미지 파일 선택',()=>picker.click()));
  const tools=el('div',null,'pictureTop');
  tools.append(el('strong','사용 위치 · '+uses.length+'곳'));
  if(uses.length)tools.append(button('모두 펼치기',e=>{
    const open=e.currentTarget.textContent==='모두 펼치기';
    right.querySelectorAll('details').forEach(n=>n.open=open);
    e.currentTarget.textContent=open?'모두 접기':'모두 펼치기';
  }));
  right.append(tools);
  if(!uses.length)right.append(el('p','연결된 장면이 없습니다.'));
  for(const u of uses){
    const line=el('details'),title=el('summary',u.key+' · '+(u.title||u.text.trim().slice(0,34)));
    line.append(title,el('p',u.text),button('장면으로 이동',()=>{d.close();jump(u.key);}));
    right.append(line);
  }
  if(history)right.append(button('이 이미지 변경 내역',()=>{d.close();history();}));
  grid.append(left,right);d.append(head,grid);document.body.append(d);
  d.onclose=()=>d.remove();d.showModal();
}
export function attachImage(area,options){
  area.tabIndex=0;area.setAttribute('role','button');
  area.setAttribute('aria-label','이미지 상세 보기 · 파일을 놓아 교체');
  area.title='클릭해서 자세히 보기 · 새 이미지를 놓아 교체';
  area.classList.add('pictureOpen');
  area.onclick=()=>imageDetail(options());
  area.onkeydown=e=>{if(['Enter',' '].includes(e.key)){e.preventDefault();area.click();}};
  dropImage(area,file=>options().replace(file));
}
