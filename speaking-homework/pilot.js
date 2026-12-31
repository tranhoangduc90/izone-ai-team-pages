import {parseShareUrl} from './logic.mjs?chain=1';
export function pilot(input,session){
 const base=input.id.replace(/-link$/,'');
 const select=document.getElementById(base+'-exercise');
 const card=input.closest('.task-card,.practice-slot,.extra-fields');
 const panel=select?card:input.closest('.submission-panel');
 const practice=select?document.getElementById(base+'-open'):card.querySelector('.practice-button');
 const confirmBtn=document.getElementById(base+'-confirm')||panel.querySelector('.confirm-button');
 if(!practice||!confirmBtn)return;
 // Keep the original link, including the current exercise URL and click handlers.
 const home=document.createComment('practice');
 practice.before(home);
 const actions=document.createElement('div'),wrap=document.createElement('div');
 actions.className='stage-actions';wrap.className='stage-links';
 if(select){practice.after(actions,wrap);input.nextElementSibling.hidden=true;}else{practice.parentElement.append(actions);panel.prepend(wrap);}
 actions.innerHTML='<button type="button">Chat bị đầy? Xem cách xử lý</button><button type="button">Tôi đã luyện xong, muốn nộp bài</button>';
 if(!select){
  const steps=card.querySelector('.instructions > ol');
  if(steps){
   const more=document.createElement('details'),label=document.createElement('summary');
   label.textContent='Các bước luyện và nộp bài';more.className='practice-steps';
   more.append(label,steps);actions.after(more);
  }
 }
 const [resume,submit]=actions.children;
 wrap.innerHTML='<h3></h3><div class="stage-list"></div><p class="field-hint" role="status"></p><button type="button" class="share-help-button" hidden>Thử lại</button>';
 const [title,list,status,retry]=wrap.children;
 const area=document.createElement('section');
 area.className='resume-area';
 area.innerHTML='<a href="./noi-hoi-thoai.html" target="_blank" rel="noopener">Xem từng bước bằng ảnh ↗</a><button class="button button-primary" type="button">Tạo tin để luyện tiếp</button><div hidden><details><summary>Xem tóm tắt và toàn bộ tin nối</summary><p class="resume-summary"></p><textarea readonly rows="5" aria-label="Tin để luyện tiếp"></textarea></details><button class="button button-primary" type="button">Sao chép và mở ChatGPT ↗</button><a hidden href="https://chatgpt.com/" target="_blank" rel="noopener">Mở ChatGPT ↗</a></div>';
 const [guide,make,ready]=area.children,[details,copy,manual]=ready.children;
 const text=details.querySelector('textarea'),recap=details.querySelector('p');
 const heading=panel.querySelector('.share-field-heading');
 title.after(heading);
 const tip=document.createElement('p');
 tip.className='continue-note';
 make.after(tip);
 const pictures=document.createElement('button');
 pictures.type='button';pictures.className='share-help-button';pictures.textContent='Xem cách dán tin nối';
 guide.remove();ready.append(details);copy.after(pictures);

 const fallback=document.createElement('button');
 fallback.type='button';fallback.className='share-help-button copy-help';
 fallback.textContent='Không dán được? Mở tin để tự sao chép';
 const hint=document.createElement('p');
 hint.className='copy-instructions';
 hint.textContent='Tin đã được chọn toàn bộ. Chọn Sao chép (Ctrl+C hoặc ⌘C), rồi dán vào chat mới và gửi.';
 hint.hidden=true;
 details.querySelector('textarea').before(hint);
 copy.after(fallback);
 function selectMessage(){
  hint.textContent='Sao chép toàn bộ tin. Nếu thấy tệp khi dán, chọn “Hiện trong ô văn bản” trước khi gửi.';
  const field=details.querySelector('textarea');
  details.open=true;hint.hidden=false;manual.hidden=false;
  field.focus({preventScroll:true});field.select();field.setSelectionRange(0,field.value.length);
  field.scrollTop=0;field.scrollIntoView({block:'center'});
 }
 fallback.onclick=selectMessage;
 details.addEventListener('toggle',()=>{if(!details.open)hint.hidden=true;});
 pictures.onclick=()=>photoGuide(true);
 const shareHelp=heading.querySelector('button');
 shareHelp.addEventListener('click',e=>{e.preventDefault();e.stopImmediatePropagation();photoGuide(false);},true);
 function photoGuide(paste){
  const dialog=document.createElement('dialog');
  dialog.className='lesson-guide';
  dialog.setAttribute('aria-label','Hướng dẫn bằng ảnh');
  dialog.innerHTML='<header><strong>Hướng dẫn bằng ảnh</strong><button type="button">Đóng ✕</button></header><label>Thiết bị <select><option>Máy tính</option><option>iPhone</option><option>Android</option></select></label><h3 aria-live="polite"></h3><img alt=""><footer><button type="button">Trước</button><button type="button">Tiếp →</button></footer>';
  const [close,prev,next]=dialog.querySelectorAll('button'),sel=dialog.querySelector('select'),img=dialog.querySelector('img');
  const slides=[
   [['Chọn Chia sẻ ở đầu chat vừa luyện.','noi-chat/share1.jpg'],['Sao chép liên kết của cả cuộc chat.','noi-chat/saved.jpg']],
   [['Mở danh sách trò chuyện.','iphone-menu.png'],['Chọn đúng chat vừa luyện.','iphone-select-chat.png'],['Chọn Chia sẻ.','iphone-share-chat.png'],['Sao chép liên kết.','iphone-share-link.png']],
   [['Mở chat vừa luyện và nhấn dấu ba chấm.','android-menu.png'],['Chọn Chia sẻ.','android-share.png'],['Sao chép liên kết.','android-share-link.png']]
  ];
  sel.parentElement.hidden=paste;
  sel.selectedIndex=/Android/.test(navigator.userAgent)?2:/iPhone|iPad/.test(navigator.userAgent)?1:0;
  let page=0;
  function paint(){
   const items=paste?[['Dán đủ các đoạn vào cùng một ô trong chat trống. Nếu thành tệp, chọn “Hiện trong ô văn bản” rồi gửi.','noi-chat/prepared.jpg']]:slides[sel.selectedIndex];
   const [label,file]=items[page];
   dialog.querySelector('h3').textContent=(paste?'':'Bước '+(page+1)+'/'+items.length+' · ')+label;
   img.alt=label;img.src=new URL('./assets/'+file,import.meta.url).href;
   prev.disabled=!page;
   next.textContent=page<items.length-1?'Tiếp →':paste?'Quay lại':'Quay lại dán link';
   next.onclick=()=>{if(page<items.length-1){page++;paint();}else{dialog.close();(paste?(ready.hidden?make:(pieces.hidden?copy:pieces.querySelector('button'))):list.querySelector('input'))?.focus();}};
  }
  sel.onchange=()=>{page=0;paint();};prev.onclick=()=>{if(page){page--;paint();}};
  close.onclick=()=>dialog.close();dialog.onclose=()=>dialog.remove();
  document.body.append(dialog);paint();dialog.showModal();
 }
 if(base==='benefit_harm'){
  const hint=document.createElement('p');hint.textContent='Lợi ích – Tác hại chỉ cần link Share, không yêu cầu số câu tối thiểu.';heading.after(hint);
 }input.after(area);input.hidden=true;
 if(!select)for(const e of panel.querySelectorAll(':scope > h3,:scope > .field-hint'))e.hidden=true;
 let slot=base;
 let mode='',links=[],saved=0,version=0,seq=0,gen=0,pending=false,awake=false,conflict=false,loaded=false,opening=false,waiting=false;
 const values=()=>input.value.trim().split(/\s+/).filter(Boolean);
 function syncButtons(){
  const bad=!loaded||pending||conflict||!links.length||links.some(v=>!parseShareUrl(v).ok)||new Set(links).size!==links.length;
  confirmBtn.setAttribute('aria-disabled',String(bad||links.length===saved));
  make.setAttribute('aria-disabled',String(bad));
 }
 function message(s){status.textContent=card.classList.contains('part-accepted')&&s.startsWith('Đã lưu nháp')?'':s;syncButtons();}
 function positionPractice(){
  const field=!wrap.hidden&&!list.hidden&&list.querySelector('input[id]');
  if(field){
   if(field.previousElementSibling!==practice)field.before(practice);
  }else if(practice.parentNode!==home.parentNode)home.after(practice);
 }
 function show(m,focus=false){
  undo.hidden=m!=='submit'||!saved||saved!==links.length;mode=m;actions.hidden=!!select&&!select.value;
  const start=!m||m==='back',cont=m==='resume';
  card.classList.toggle('stage-start',start);
  card.classList.toggle('stage-active',!!m);
  actions.classList.toggle('back-main',m==='back');

  const reuse=cont&&saved>0&&saved===links.length;
  card.classList.toggle('stage-form',!start);
  card.classList.toggle('stage-resuming',reuse);
  heading.hidden=!!reuse;
  list.hidden=cont&&(!ready.hidden||reuse);
  tip.hidden=!reuse||!ready.hidden;
  tip.textContent='Dán đủ nội dung vào một tin trong chat mới. Kiểm tra tin hiện bằng chữ trước khi gửi.';
  if(ready.hidden)tip.after(pictures);else fallback.after(pictures);
  pictures.hidden=!reuse&&ready.hidden;
  make.textContent=reuse?'Lấy lại tin nối để luyện tiếp':'Tạo tin để luyện tiếp';
  wrap.hidden=start;area.hidden=!cont;confirmBtn.hidden=m!=='submit';
  positionPractice();
  if(!start)area.after(actions);
  else if(select)practice.after(actions);
  else practice.parentElement.insertBefore(actions,practice.parentElement.querySelector('.practice-steps'));
  practice.textContent=m?'Mở lại chatbot ↗':'Bắt đầu luyện với chatbot ↗';
  practice.classList.toggle('button-primary',!m);
  actions.classList.toggle('back',!!m);
  resume.textContent=!m?'Chat bị đầy? Xem cách xử lý':m==='submit'&&links.length===2?'Chat thứ 2 cũng bị đầy? Luyện tiếp →':'ChatGPT bị đầy – Luyện tiếp';
  submit.textContent=!m?'Tôi đã luyện xong, muốn nộp bài':'Tôi đã luyện xong – Nộp bài';
  resume.hidden=cont||input.disabled;submit.hidden=m==='submit'||input.disabled;
  if(saved&&links.length===saved){
   submit.textContent='Tôi đã luyện xong – Dán link đoạn '+(saved+1);
   resume.textContent='Lấy lại tin nối để luyện tiếp';
  }
  title.textContent=cont?(reuse?(ready.hidden?'Luyện tiếp ở đoạn chat '+(saved+1):'Gửi tin nối trong chat mới'):'Dán link của chat bị đầy'):input.disabled?'Link đã gửi':saved?'Dán link đoạn '+(saved+1):'Dán link cuộc chat đã hoàn thành';
  if(!start&&!cont&&saved===links.length&&saved===1)undo.textContent='Tôi chỉ dùng 1 chat – Giữ link đoạn 1';
  else undo.textContent='Tôi vẫn dùng chat cũ';
  resume.hidden=resume.hidden||links.length>=3;
  syncButtons();
  make.hidden=!ready.hidden||links.length>=3&&saved<3;
  if(cont&&links.length>=3)message('Đã có 3 đoạn. Nếu vẫn chưa xong, hãy giữ link và báo giảng viên.');
  if(focus){title.tabIndex=-1;title.focus({preventScroll:true});title.scrollIntoView({block:'start'});}
 }
 const pieces=document.createElement('div');
 pieces.hidden=true;
 ready.prepend(pieces);
 function resetPieces(){
  hint.hidden=true;
  ready.insertBefore(manual,details);
  pieces.replaceChildren();
  pieces.hidden=true;
  copy.hidden=fallback.hidden=false;
 }
 function prepareCopy(value){
  resetPieces();
  if(value.length<=9000)return false;
  const note=document.createElement('p');
  note.textContent='Tin dài dễ thành tệp. Mở một chat trống. Dán lần lượt từng đoạn vào cuối cùng một ô soạn tin, chưa gửi. Nếu thấy tệp, chọn “Hiện trong ô văn bản”. Chỉ gửi một lần khi đã thấy đủ chữ.';
  pieces.append(note);
  pieces.append(manual);
  const blocks=[];
  for(let i=0;i<value.length;){
   let end=Math.min(i+8000,value.length);
   if(end<value.length){
    const line=value.lastIndexOf('\n',end-1);
    if(line>i+6000)end=line+1;
    else if(/[\uD800-\uDBFF]/.test(value[end-1]))end--;
   }
   blocks.push(value.slice(i,end));
   i=end;
  }
  const epoch=seq;
  let busy=false;
  for(const [index,part] of blocks.entries()){
   const button=document.createElement('button');
   button.type='button';button.className='button button-primary';
   const label='đoạn '+(index+1)+'/'+blocks.length;
   button.textContent='Sao chép '+label;
   button.style.marginBlock='4px';
   button.onclick=async()=>{
    if(busy||epoch!==seq||ready.hidden||area.hidden||input.disabled||conflict||!button.isConnected)return;
    busy=true;
    const active=()=>epoch===seq&&button.isConnected&&!ready.hidden&&!area.hidden&&!input.disabled&&!conflict;
    hint.hidden=true;
    message('Đang sao chép '+label+'…');
    try{
     await navigator.clipboard.writeText(part);
     if(!active())return;
     message('Đã sao chép '+label+'. '+(index===blocks.length-1?'Dán vào cuối ô, kiểm tra đủ chữ rồi gửi một lần.':'Dán vào ô, chưa gửi. Quay lại sao chép đoạn tiếp theo.'));
    }catch{
     if(!active())return;
     details.open=true;hint.hidden=false;
     hint.textContent='Tự sao chép vùng đã chọn cho '+label+'. Dán theo thứ tự, chỉ gửi khi đủ tất cả các đoạn.';
     const offset=blocks.slice(0,index).join('').length;
     text.focus();text.setSelectionRange(offset,offset+part.length);
     message(hint.textContent);
    }finally{busy=false;}
   };
   pieces.append(button);
  }
  pieces.hidden=false;copy.hidden=fallback.hidden=true;manual.hidden=false;
  return true;
 }
 function invalidate(){
  resetPieces();
  seq++;ready.hidden=true;manual.hidden=true;details.open=false;recap.textContent=text.value='';make.disabled=false;
 }
 function write(){
  input.value=links.join(' ');input.dispatchEvent(new Event('input',{bubbles:true}));
 }
 function draw(){
  list.replaceChildren();
  for(let i=0;i<Math.min(3,links.length+(links.length===saved?1:0));i++){
   const row=document.createElement('div'),label=document.createElement('label');
   label.textContent='Đoạn chat '+(i+1);row.append(label);list.append(row);
   if(i<saved||input.disabled){
    label.textContent+=input.disabled?'':' · Đã lưu khi chuyển chat';
    const view=document.createElement('a'),edit=document.createElement('button');
    view.textContent='Xem lại ↗';view.target='_blank';view.rel='noopener noreferrer';
    const parsed=parseShareUrl(links[i]||'');if(parsed.ok)view.href=parsed.url;
    edit.type='button';edit.textContent='Thay đổi';edit.className='share-help-button';
    edit.onclick=()=>{
     const change=document.createElement('input'),ok=document.createElement('button'),cancel=document.createElement('button');
     change.type='url';change.value=links[i];change.setAttribute('aria-label','Thay link đoạn '+(i+1));
     ok.type=cancel.type='button';ok.textContent='Lưu thay đổi';cancel.textContent='Hủy';
     cancel.onclick=()=>{draw();message('Đã giữ link cũ.');};
     ok.onclick=()=>{const p=parseShareUrl(change.value);if(/\s/.test(change.value.trim())||!p.ok||links.some((v,n)=>n!==i&&v===p.url)){message('Kiểm tra link bị sai hoặc trùng.');return;}
      if(links[i]!==p.url){links[i]=p.url;saved=Math.min(i,saved);invalidate();write();save();}
      draw();show(mode);};
     row.replaceChildren(label,change,ok,cancel);change.focus();message('Nếu đổi link, các đoạn sau cần được kiểm lại.');
    };
    if(links[i])row.append(view);if(!input.disabled)row.append(edit);
   }else{
    const field=document.createElement('input');field.type='url';field.id=base+'-segment-'+(i+1);
    label.htmlFor=field.id;field.value=links[i]||'';field.placeholder='Dán link Share tại đây';field.autocomplete='off';
    field.oninput=()=>{
     invalidate();field.removeAttribute('aria-invalid');const v=field.value.trim();if(/\s/.test(v)){field.value=links[i]||'';message('Mỗi ô chỉ dán một link.');return;}
     if(!v&&i===links.length-1)links.pop();else if(v||i<links.length){const parsed=parseShareUrl(v);links[i]=parsed.ok?parsed.url:v;}
     write();show(mode);
     if(links.some(x=>!parseShareUrl(x).ok)||new Set(links).size!==links.length){
      const first=links.indexOf(links[i]);
      message(first<i?'Link này trùng đoạn '+(first+1)+'. Hãy dán link của đoạn '+(i+1)+'.':'Chọn Chia sẻ ở đầu chat và sao chép liên kết của cả cuộc trò chuyện.');
      field.setAttribute('aria-invalid','true');return;}
     save();
    };row.append(field);
   }
  }
  positionPractice();
 }
 async function save(){
  if(!loaded||conflict||input.disabled)return;
  if(pending){awake=true;return;}
  pending=true;retry.hidden=true;message('Đang lưu…');
  const mine=gen;
  try{
   const d=await session.drafts({slot,version,links:[...links],saved});
   if(mine!==gen)return;
   version=d.version;if(links.some(x=>!parseShareUrl(x).ok)||new Set(links).size!==links.length)return;message(saved&&saved===links.length?'Đã lưu khi chuyển chat · Chưa nộp bài':'Đã lưu nháp · Chưa nộp bài');
  }catch(e){if(mine!==gen)return;conflict=true;message('Chưa xác nhận lưu. Kiểm tra lại bản trên máy chủ.');retry.hidden=false;}
  finally{if(mine===gen){pending=false;syncButtons();if(awake){awake=false;save();}}}
 }
 async function load(){
  if(select&&!select.value)return;
  slot=select?base+':'+select.value:base;
  const mine=++gen;const local=values();retry.hidden=true;loaded=false;
  message('Đang tìm phần đã lưu…');list.inert=true;
  try{
   const d=await session.drafts({slot});if(mine!==gen)return;
   if(conflict&&d.links.join(' ')!==links.join(' ')){
    if(d.version===version){loaded=true;conflict=false;list.inert=false;await save();return;}
    if(!window.confirm('Nháp trên máy chủ đã thay đổi. Dùng bản đó? Bấm Hủy để giữ bản đang nhập trên máy này.')){list.inert=false;retry.hidden=false;return;}
   }
   version=d.version;links=version?d.links:local;saved=d.saved;
   conflict=false;loaded=true;list.inert=false;invalidate();
   if(version&&!input.disabled&&input.value!==links.join(' '))write();
   if(input.disabled){links=values();saved=0;}
   const restore=!input.disabled&&saved>0&&saved<3&&saved===links.length;
   draw();show(restore?'resume':mode||((links.length||input.disabled)?'submit':''));
   message(restore?'Đã lưu '+saved+' đoạn trước. Không cần dán lại link.':version&&links.length?'Đã lưu nháp · Chưa nộp bài':'');
   syncButtons();
   if(input.disabled)message('');else if(links.length>saved)message(version?'Đã lưu nháp · Chưa nộp bài':'');
  }catch{if(mine!==gen)return;show(mode||'submit');message('Chưa tải được nháp. Thử lại để tránh ghi đè.');retry.hidden=false;}
 }
 // The server result remains the source of truth. Collapse only confirmed, unchanged parts.
 const result=document.getElementById(base+'-result');
 if(result && !card.matches('.extra-fields')){
  const review=document.createElement('button');
  review.type='button';review.className='share-help-button review-accepted';
  review.hidden=true;result.after(review);
  const refreshReview=()=>{
   const accepted=!result.hidden&&result.classList.contains('is-pass');
   if(!accepted)card.classList.remove('reviewing-link');
   card.classList.toggle('part-accepted',accepted);
   review.hidden=!accepted;
   review.setAttribute('aria-expanded',String(card.classList.contains('reviewing-link')));
   const label=card.classList.contains('reviewing-link')?'Thu gọn':input.disabled?'Xem lại link':'Xem lại hoặc thay đổi link';
   if(review.textContent!==label)review.textContent=label;
   if(accepted&&status.textContent.startsWith('Đã lưu nháp'))message('');
  };
  review.onclick=()=>{
   card.classList.toggle('reviewing-link');refreshReview();
   if(card.classList.contains('reviewing-link')){
    show('submit');
    wrap.scrollIntoView({block:'nearest'});
   }
  };
  new MutationObserver(refreshReview).observe(result,{attributes:true,attributeFilter:['class','hidden']});
  new MutationObserver(refreshReview).observe(input,{attributes:true,attributeFilter:['disabled']});
  input.addEventListener('input',()=>{if(card.classList.contains('part-accepted'))card.classList.add('reviewing-link');});
  window.addEventListener('speaking-session-change',()=>card.classList.remove('reviewing-link','part-accepted'));
  refreshReview();
 }
 const undo=document.createElement('button');
 undo.type='button';undo.className='share-help-button';undo.textContent='Tôi vẫn dùng chat cũ';
 wrap.append(undo);
 undo.onclick=()=>{if(saved&&saved===links.length){saved--;invalidate();draw();show('submit');save();}};
 retry.onclick=load;
 submit.onclick=()=>{if(!conflict&&!pending&&loaded)message('');show('submit',true);};resume.onclick=()=>{show('resume',true);if(saved&&saved===links.length&&ready.hidden)make.click();};
 practice.addEventListener('click',()=>{opening=true;});
 function back(){if(opening){opening=false;if(!mode)show('back');}}
 window.addEventListener('focus',back);
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)back()});
 actions.addEventListener('click',()=>{opening=false;});
 function reset(){gen++;invalidate();pending=awake=conflict=loaded=opening=false;links=[];saved=version=0;list.replaceChildren();message('');show('');}
 window.addEventListener('speaking-session-change',reset);
 window.addEventListener('draft-open',load);
 if(select){
  select.addEventListener('change',()=>{reset();input.value='';queueMicrotask(load);},true);
  input.addEventListener('extra-completed',()=>{if(loaded&&links.length){invalidate();links=[];saved=0;draw();show('');save();}});
 }
 confirmBtn.addEventListener('click',e=>{
  if(!loaded||pending||conflict||!links.length||input.value.trim()!==links.join(' ')||!links.every(x=>parseShareUrl(x).ok)||new Set(links).size!==links.length||saved===links.length){
   e.stopImmediatePropagation();const wrong=list.querySelector('[aria-invalid=true]');if(wrong){wrong.focus();wrong.select();return;}message(!loaded||conflict?'Hãy tải lại nháp trước khi xác nhận.':pending?'Đang lưu, vui lòng đợi.':'Dán link mới của chat vừa luyện xong, không lặp link cũ.');
  }
 },true);
 make.onclick=async()=>{
  const p=parseShareUrl(input.value);
  if(!p.ok||!loaded||pending||conflict||!links.length||p.url!==links.join(' ')||links.length>2){message('Kiểm tra link và chờ lưu xong trước khi tạo tin.');return;}
  const t=++seq;make.disabled=true;message('Đang đọc và tóm tắt…');
  try{
   const d=await session.prepare(p.url);if(t!==seq)return;if(!d.message||!d.recap)throw Error('Chưa đọc đủ nội dung. Hãy thử lại.');
   saved=links.length;await save();if(t!==seq||conflict)return;
   text.value=d.message;recap.textContent=d.recap;ready.hidden=false;draw();show('resume');message(prepareCopy(text.value)?'Dán các đoạn theo thứ tự vào cùng một tin.':'Dán vào chat mới. Nếu thấy tệp, chọn “Hiện trong ô văn bản” trước khi gửi.');
  }catch(e){if(t===seq)message(e.message);}
  finally{if(t===seq)make.disabled=false;}
 };
 copy.onclick=async()=>{
  const t=seq;
  try{await navigator.clipboard.writeText(text.value);if(t!==seq)return;
   manual.hidden=false;message('Đã sao chép. Nếu dán thành tệp, chọn “Hiện trong ô văn bản” trước khi gửi. Nếu tab chưa mở, chọn “Mở ChatGPT”.');
   window.open(manual.href,'_blank','noopener,noreferrer');
  }catch{if(t!==seq)return;selectMessage();message('Chưa sao chép tự động. Hãy sao chép phần đã chọn.');}
 };
 new MutationObserver(()=>{if(select&&!select.value)return;if(input.disabled&&loaded){links=values();message('');draw();show('submit');}else if(loaded&&!list.querySelector('input')&&ready.hidden){draw();show(mode);}}).observe(input,{attributeFilter:['disabled']});
 show('');
}
