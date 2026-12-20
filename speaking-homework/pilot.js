import {parseShareUrl} from './logic.mjs?chain=1';
export function pilot(input,session){
 const base=input.id.replace(/-link$/,'');
 const select=document.getElementById(base+'-exercise');
 const card=input.closest('.task-card,.practice-slot,.extra-fields');
 const panel=select?card:input.closest('.submission-panel');
 const practice=select?document.getElementById(base+'-open'):card.querySelector('.practice-button');
 const confirmBtn=document.getElementById(base+'-confirm')||panel.querySelector('.confirm-button');
 if(!practice||!confirmBtn)return;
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
 if(base==='benefit_harm'){
  const hint=document.createElement('p');hint.textContent='Lợi ích – Tác hại chỉ cần link Share, không yêu cầu số câu tối thiểu.';heading.after(hint);
 }input.after(area);input.hidden=true;
 if(!select)for(const e of panel.querySelectorAll(':scope > h3,:scope > .field-hint'))e.hidden=true;
 let slot=base;
 let mode='',links=[],saved=0,version=0,seq=0,gen=0,pending=false,awake=false,conflict=false,loaded=false,opening=false,waiting=false;
 const values=()=>input.value.trim().split(/\s+/).filter(Boolean);
 function message(s){status.textContent=s;}
 function show(m,focus=false){
  undo.hidden=m!=='submit'||!saved||saved!==links.length;mode=m;actions.hidden=!!select&&!select.value;
  const start=!m||m==='back',cont=m==='resume';
  card.classList.toggle('stage-start',start);
  card.classList.toggle('stage-active',!!m);
  actions.classList.toggle('back-main',m==='back');

  list.hidden=cont&&!ready.hidden;
  wrap.hidden=start;area.hidden=!cont;confirmBtn.hidden=m!=='submit';
  practice.textContent=m?'Mở lại chatbot ↗':'Bắt đầu luyện với chatbot ↗';
  practice.classList.toggle('button-primary',!m);
  actions.classList.toggle('back',!!m);
  resume.textContent=!m?'Chat bị đầy? Xem cách xử lý':m==='submit'&&links.length===2?'Chat thứ 2 cũng bị đầy? Luyện tiếp →':'ChatGPT bị đầy – Luyện tiếp';
  submit.textContent=!m?'Tôi đã luyện xong, muốn nộp bài':'Tôi đã luyện xong – Nộp bài';
  resume.hidden=cont||input.disabled;submit.hidden=m==='submit'||input.disabled;
  title.textContent=cont?'Luyện tiếp':'Xác nhận phần vừa luyện';
  make.hidden=!ready.hidden||links.length>=3&&saved<3;
  if(cont&&links.length>=3)message('Đã có 3 đoạn. Nếu vẫn chưa xong, hãy giữ link và báo giảng viên.');
  if(focus){title.tabIndex=-1;title.focus({preventScroll:true});title.scrollIntoView({block:'start'});}
 }
 function invalidate(){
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
     invalidate();const v=field.value.trim();if(/\s/.test(v)){field.value=links[i]||'';message('Mỗi ô chỉ dán một link.');return;}
     if(!v&&i===links.length-1)links.pop();else if(v||i<links.length){const parsed=parseShareUrl(v);links[i]=parsed.ok?parsed.url:v;}
     write();show(mode);
     if(links.some(x=>!parseShareUrl(x).ok)||new Set(links).size!==links.length){
      message('Link thiếu, sai hoặc trùng. Hãy chia sẻ toàn bộ chat.');return;}
     save();
    };row.append(field);
   }
  }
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
  finally{if(mine===gen){pending=false;if(awake){awake=false;save();}}}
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
   draw();show(mode||((links.length||input.disabled)?'submit':''));
   message(saved?'Đã lưu khi chuyển chat. Chọn Luyện tiếp để lấy lại tin.':version&&links.length?'Đã lưu nháp · Chưa nộp bài':'');
   if(saved&&saved===links.length)resume.textContent='Lấy lại tin để luyện tiếp';
   if(input.disabled)message('');else if(links.length>saved)message(version?'Đã lưu nháp · Chưa nộp bài':'');
  }catch{if(mine!==gen)return;show(mode||'submit');message('Chưa tải được nháp. Thử lại để tránh ghi đè.');retry.hidden=false;}
 }
 const undo=document.createElement('button');
 undo.type='button';undo.className='share-help-button';undo.textContent='Tôi vẫn dùng chat cũ';
 wrap.append(undo);
 undo.onclick=()=>{if(saved&&saved===links.length){saved--;invalidate();draw();show('submit');save();}};
 retry.onclick=load;
 submit.onclick=()=>show('submit',true);resume.onclick=()=>{show('resume',true);if(saved&&saved===links.length&&ready.hidden)make.click();};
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
   e.stopImmediatePropagation();message(!loaded||conflict?'Hãy tải lại nháp trước khi xác nhận.':pending?'Đang lưu, vui lòng đợi.':'Dán link mới của chat vừa luyện xong, không lặp link cũ.');
  }
 },true);
 make.onclick=async()=>{
  const p=parseShareUrl(input.value);
  if(!p.ok||!loaded||pending||conflict||!links.length||p.url!==links.join(' ')||links.length>2){message('Kiểm tra link và chờ lưu xong trước khi tạo tin.');return;}
  const t=++seq;make.disabled=true;message('Đang đọc và tóm tắt…');
  try{
   const d=await session.prepare(p.url);if(t!==seq)return;if(!d.message||!d.recap)throw Error('Chưa đọc đủ nội dung. Hãy thử lại.');
   saved=links.length;await save();if(t!==seq||conflict)return;
   text.value=d.message;recap.textContent=d.recap;ready.hidden=false;draw();show('resume');
  }catch(e){if(t===seq)message(e.message);}
  finally{if(t===seq)make.disabled=false;}
 };
 copy.onclick=async()=>{
  const t=seq;
  try{await navigator.clipboard.writeText(text.value);if(t!==seq)return;
   manual.hidden=false;details.open=true;text.focus();text.select();message('Nếu tin thành tệp, bấm “Hiện trong ô văn bản”. Kiểm tra đầu tin có chữ IZONE. Nếu dán nhầm, quay lại sao chép phần đã chọn. Dán và gửi trong chat trống. Khi xong, quay lại chọn Nộp bài.');
   window.open(manual.href,'_blank','noopener,noreferrer');
  }catch{if(t!==seq)return;manual.hidden=false;details.open=true;text.focus();text.select();message('Sao chép phần đã chọn rồi bấm Mở ChatGPT.');}
 };
 new MutationObserver(()=>{if(select&&!select.value)return;if(input.disabled&&loaded){links=values();message('');draw();show('submit');}else if(loaded&&!list.querySelector('input')&&ready.hidden){draw();show(mode);}}).observe(input,{attributeFilter:['disabled']});
 show('');
}
