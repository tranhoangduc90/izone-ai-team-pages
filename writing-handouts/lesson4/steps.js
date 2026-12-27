// Presentation only. The existing Share controller owns the draft and the server owns acceptance.
window.lesson4Steps = function(view) {
 const {root,open,check,rows,heading,help,choices,note,status,ready,done,resume,create,manual,copy,opts,state,useOriginal}=view;
 const card=root.closest('.share-practice,.stage-note');
 const worksheet=card.matches('.stage-note');
 const reading=document.body.hasAttribute('data-chat-reading');
 if(worksheet)open.classList.add('practice-open');
 const title=card.querySelector('#practice-title,h2');
 const server=card.querySelector('#practice-status,#share-status');
 const button=(label,fn)=>{
  const b=document.createElement('button');
  b.type='button';b.textContent=label;b.className='l4-link';b.onclick=fn;
  return b;
 };
 // Move the existing link so each lesson keeps its own URL and tab behaviour.
 const home=document.createComment('practice-open');
 open.before(home);
 function positionOpen(field){
  if(field){
   if(field.previousElementSibling!==open)field.before(open);
  }else if(home.nextSibling!==open)home.after(open);
 }
 const originalTitle=title.textContent;
 const reason=document.createElement('p');
 reason.className='l4-reason';reason.id='l4-reason';reason.setAttribute('role','status');
 const undo=button('Tôi chỉ dùng 1 chat – Giữ link đoạn 1',useOriginal);
 const guide=button('Cách lấy link bằng hình ảnh',openGuide);
 const again=button('Xem lại link đã kiểm',()=>{
  card.classList.toggle('l4-expanded');
  again.textContent=card.classList.contains('l4-expanded')?'Thu gọn phần luyện':'Xem lại link đã kiểm';
 });
 const footer=document.createElement('p');
 footer.className='l4-foot';footer.textContent=worksheet?'Kiểm tra link để chuyển sang Phiếu ý tưởng.':reading?'Kiểm tra link để mở bài đọc.':'Khi link được xác nhận, phần viết sẽ mở ngay bên dưới.';
 card.classList.add('l4-flow');
 root.append(choices);
 rows.after(reason,guide,undo);
 card.append(again,footer);
 const dialog=document.createElement('dialog');
 dialog.className='l4-dialog';
 dialog.setAttribute('aria-labelledby','l4-step');
 dialog.innerHTML='<div><strong>Hướng dẫn bằng ảnh</strong><button type="button">Đóng ✕</button></div><label>Thiết bị <select><option>Máy tính</option><option>iPhone</option><option>Android</option></select></label><p></p><h2 id="l4-step" aria-live="polite"></h2><img alt=""><footer><button type="button">Trước</button><button type="button">Tiếp →</button></footer>';
 card.append(dialog);
 const [close,prev,next]=dialog.querySelectorAll('button');
 const select=dialog.querySelector('select'),pic=dialog.querySelector('img');
 const paths=[
  [['Chọn Chia sẻ ở đầu cuộc chat vừa luyện.','noi-chat/share1.jpg'],['Sao chép liên kết của toàn bộ cuộc chat.','noi-chat/saved.jpg']],
  [['Mở danh sách trò chuyện.','iphone-menu.png'],['Chọn đúng đoạn vừa luyện.','iphone-select-chat.png'],['Chọn Chia sẻ đoạn chat.','iphone-share-chat.png'],['Sao chép liên kết.','iphone-share-link.png']],
  [['Mở đoạn vừa luyện và nhấn dấu ba chấm.','android-menu.png'],['Chọn Chia sẻ.','android-share.png'],['Sao chép liên kết.','android-share-link.png']]
 ];
 if(/iPhone|iPad/.test(navigator.userAgent))select.selectedIndex=1;
 if(/Android/.test(navigator.userAgent))select.selectedIndex=2;
 let page=0;
 const pasteGuide=button('Xem cách dán tin nối',openGuide);
 const tip=document.createElement('p');
 tip.className='l4-next';
 tip.textContent='Sau đó, chọn “Sao chép và mở ChatGPT”, dán tin vào chat mới rồi gửi.';
 create.after(tip);
 const details=ready.querySelector('details');ready.append(details);
 const fallback=document.createElement('button');
 fallback.type='button';fallback.className='l4-link copy-help';
 fallback.textContent='Không dán được? Mở tin để tự sao chép';
 const hint=document.createElement('p');
 hint.className='copy-instructions';
 hint.textContent='Tin đã được chọn toàn bộ. Chọn Sao chép (Ctrl+C hoặc ⌘C), rồi dán vào chat mới và gửi.';
 hint.hidden=true;
 details.querySelector('textarea').before(hint);
 copy.after(fallback);
 function selectMessage(){
  const field=details.querySelector('textarea');
  details.open=true;hint.hidden=false;manual.hidden=false;
  field.focus({preventScroll:true});field.select();field.setSelectionRange(0,field.value.length);
  field.scrollTop=0;field.scrollIntoView({block:'center'});
 }
 fallback.onclick=selectMessage;
 details.addEventListener('toggle',()=>{if(!details.open)hint.hidden=true;});

 manual.hidden=true;
 function restoreMode(){
  const {saved,links,valid}=state();
  // A saved segment ends at the handoff. A newer link belongs to the review step.
  if(saved>0&&saved<3&&saved===links.length&&valid&&!pending()&&card.dataset.state!=='accepted')return 'resume';
 }
 const slides=()=>select.parentElement.hidden?
  [['Dán toàn bộ tin vào chat trống. Nếu thành tệp, chọn “Hiện trong ô văn bản” rồi gửi.','noi-chat/prepared.jpg']]:
  paths[select.selectedIndex];
 function step(){
  const list=slides(), [label,file]=list[page];
  dialog.querySelector('p').textContent=select.parentElement.hidden?'Ảnh minh họa cách dán. Tin của bạn sẽ theo bài đang làm.':'Ảnh minh họa · Bước '+(page+1)+' / '+list.length;
  dialog.querySelector('h2').textContent=label;
  pic.alt=label;pic.src='../../speaking-homework/assets/'+file;
  prev.disabled=!page;next.textContent=list.length===1?'Quay lại':page===list.length-1?'Quay lại dán link':'Tiếp →';
 }
 function openGuide(){select.parentElement.hidden=this===pasteGuide;page=0;step();dialog.showModal();}
 select.onchange=()=>{page=0;step();};
 close.onclick=()=>dialog.close();
 prev.onclick=()=>{if(page){page--;step();}};
 next.onclick=()=>{
  if(page+1<slides().length){page++;step();}
  else {dialog.close();if(select.parentElement.hidden)(ready.hidden?create:copy).focus();else rows.querySelector('input')?.focus();}
 };
 const fields=()=>Array.from(rows.querySelectorAll('input'));
 function issue(){
  const {links,valid,canonical}=state();
  const list=fields();
  for(const field of list){
   const i=Number(field.id.split('-').pop()),url=links[i];
   if(!url)return [field,'Dán link chia sẻ của đoạn '+(i+1)+' vào ô trên.'];
   const j=links.indexOf(url);
   if(j<i)return [field,'Link này trùng đoạn '+(j+1)+'. Mở chat '+(i+1)+' trong ChatGPT, chọn Chia sẻ rồi dán link mới vào đây.'];
   if(!canonical(url))return [field,'Link này chưa đúng. Chọn Chia sẻ ở đầu chat, rồi sao chép liên kết của cả cuộc trò chuyện.'];
  }
  if(!valid||!links.length||links.length>3)return [list[0],'Kiểm tra lại từng link chia sẻ.'];
  return [];
 }
 function blocked(forResume=false){
  const {busy,conflict,links,saved}=state();
  if(busy||conflict||pending())return true;
  if(forResume&&saved&&saved===links.length)return false;
  return !!issue()[1];
 }
 let showMissing=false;
 function explain(){
  showMissing=true;
  refresh();
  const [field]=issue();
  if(state().conflict){status.scrollIntoView({block:"nearest"});return;}
  if(field){field.focus();field.select();}
  else (reason.hidden?status:reason).scrollIntoView({block:'nearest'});
 }
 function pending(){return worksheet?check.disabled:['queued','processing'].includes(card.dataset.state);}
 function refresh(){
  const {busy,conflict,mode,links,saved,alive}=state();
  if(!alive)return;
  done.disabled=busy;resume.disabled=busy;
  const complete=card.dataset.state==='accepted',waiting=pending(),working=mode==='resume';
  const [field,error]=issue();
  const reuse=working&&saved>0&&saved===links.length;
  card.classList.toggle('l4-continuing',reuse);
  tip.hidden=!reuse||!ready.hidden;
  pasteGuide.hidden=!working||!reuse&&ready.hidden;
  if(ready.hidden)manual.hidden=true;
  const showError=error&&!reuse&&!conflict&&!waiting;
  const invalid=!!field?.value&&!!showError;
  const hint=showError&&(invalid||fields().length>1||showMissing)?error:'';
  if(reason.textContent!==hint)reason.textContent=hint;
  reason.hidden=!hint;reason.classList.toggle('l4-error',invalid);
  for(const el of fields()){
   if(el===field&&invalid){el.setAttribute('aria-invalid','true');el.setAttribute('aria-describedby',reason.id);}
   else {el.removeAttribute('aria-invalid');el.removeAttribute('aria-describedby');}
  }
  undo.hidden=working||!(saved===1||links.length===2&&links[0]===links[1])||links.length>2||!!(links[1]&&links[1]!==links[0]);
  undo.disabled=busy||conflict||waiting;
  guide.hidden=reuse||!ready.hidden&&working;
  rows.hidden=working&&(!ready.hidden||!!reuse)&&!conflict;
  positionOpen((mode==='review'||working)&&!rows.hidden ? rows.querySelector('input') : null);
  const acknowledged=status.textContent.startsWith('Đã khôi phục')||(reuse&&status.textContent==='Đã lưu link cũ.');
  status.hidden=!!hint||(!conflict&&!busy&&acknowledged);
  check.setAttribute('aria-disabled',String(blocked()));
  create.setAttribute('aria-disabled',String(blocked(true)));
  check.textContent=waiting?'Đang kiểm tra…':busy?'Đang lưu…':'Kiểm tra link';
  create.textContent=busy?'Đang xử lý…':reuse?'Lấy lại tin nối để luyện tiếp':'Tạo tin để luyện tiếp';
  if(complete&&dialog.open)dialog.close();
  card.classList.toggle('l4-complete',complete);
  again.hidden=!complete;
  if(!complete){card.classList.remove('l4-expanded');again.textContent='Xem lại link đã kiểm';}
  title.textContent=complete?'Đã xác nhận phần luyện ChatGPT':mode==='back'?'Bạn đã luyện xong chưa?':mode?'Luyện với ChatGPT':worksheet?'Chuẩn bị Phiếu ý tưởng':reading?originalTitle:'Chốt ý cho hai thân bài';
  footer.hidden=complete||waiting||reuse;
  server.hidden=!worksheet&&(['not_started','loading'].includes(card.dataset.state)&&!conflict || !card.dataset.state || invalid);
  if(waiting||complete||server.textContent&&['retry','rejected','needs_review'].includes(card.dataset.state))status.hidden=!conflict;
  help.hidden=working&&!ready.hidden&&!manual.hidden&&!status.hidden&&!!status.textContent;
  if(waiting&&!worksheet){server.hidden=false;server.textContent=server.textContent||'Đang kiểm tra bài. Bạn không cần gửi lại.';}
 }
 function render(){
  const {mode,saved,links}=state();
  showMissing=false;
  const working=mode==='resume',review=mode==='review';
  card.dataset.step=mode||'start';
  note.textContent='Nếu chat bị đầy, hãy quay lại đây để luyện tiếp.';
  if(!mode)open.textContent='Bắt đầu luyện với ChatGPT ↗';
  else open.textContent='Mở lại bài luyện ↗';
  done.textContent=working||mode==='back'?'Tôi đã luyện xong – Dán link':'Đã luyện xong? Dán link';
  resume.textContent=saved&&saved===links.length?'Lấy lại tin nối để luyện tiếp':'Chat bị đầy? Luyện tiếp';
  if(ready.hidden)tip.after(pasteGuide);
  else fallback.after(pasteGuide);
  if(working&&saved&&saved===links.length){
   heading.textContent=ready.hidden?'Luyện tiếp ở đoạn chat '+(saved+1):'Gửi tin nối trong chat mới';
   help.textContent=ready.hidden?(saved===1?'Đã lưu đoạn 1.':'Đã lưu đoạn 1 và 2.')+' Bạn không cần dán lại link.':'Bấm nút bên dưới, dán tin vào chat mới rồi gửi. Luyện xong, quay lại đây.';
   done.textContent='Tôi đã luyện xong – Dán link đoạn '+(saved+1);
  }else{
   heading.textContent=working?'Chuyển sang chat mới':saved?'Dán link đoạn '+(saved+1):'Dán link cuộc chat đã hoàn thành';
   help.textContent=working?'Dán link của chat bị đầy. Nếu tài khoản hết lượt gửi, hãy chờ đến khi dùng lại được.':saved?'Đã giữ '+saved+' đoạn trước. Chỉ cần link của chat mới.':'Trong ChatGPT, chọn Chia sẻ rồi sao chép liên kết.';
  }
  if(review&&status.textContent==='Đã lưu link cũ.')status.textContent='';
  if(review&&status.textContent.startsWith('Đã sao chép.'))status.textContent='';
  if(review&&status.textContent.startsWith('Sao chép phần'))status.textContent='';
  for(const row of rows.querySelectorAll('.rows > div')){
   row.classList.toggle('l4-saved',!row.querySelector('input'));
   const label=row.querySelector('label');
   if(!row.querySelector('input'))label.textContent=label.textContent.split(' · ')[0]+' · Đã lưu';
  }
  resume.hidden=working||links.length>=3;
  if(review&&saved===2&&links.length===2)resume.textContent='Lấy lại tin nối cho đoạn 3';
  if(review&&saved===0&&links.length>1)heading.textContent='Kiểm tra các đoạn chat';
  refresh();
 }
 function copied(){
  manual.hidden=false;
  help.hidden=true;
  status.hidden=false;
  status.textContent='Đã sao chép. Dán tin vào ChatGPT rồi gửi. Nếu tab chưa mở, chọn “Mở chat trống”.';
 }
 const watch=new MutationObserver(refresh);
 if(worksheet)watch.observe(check,{attributes:true,attributeFilter:['disabled']});
 watch.observe(card,{attributes:true,attributeFilter:['data-state']});
 check.addEventListener('click',()=>{if(!blocked())status.textContent='Đang gửi link kiểm tra…';},opts);
 return {render,restoreMode,refresh,blocked,explain,copied,selectMessage,dispose(){
  positionOpen(null);home.remove();
  watch.disconnect();dialog.remove();footer.remove();again.remove();card.classList.remove('l4-flow','l4-expanded','l4-complete','l4-continuing');title.textContent=originalTitle;server.hidden=false;
 }};
};
