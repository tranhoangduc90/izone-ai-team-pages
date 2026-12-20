import {parseShareUrl} from './logic.mjs?chain=1';

export function remindBeforePractice(link){
  if(!link)return;
  const note=document.createElement('p');
  note.className='return-hint resume-note';
  note.textContent='Nếu ChatGPT bị giới hạn giữa chừng, hãy giữ chat cũ và quay lại đây xem cách nối chat.';
  link.before(note);
  if(!link.classList.contains('practice-button')){
    const sync=()=>{note.hidden=link.hidden;};
    new MutationObserver(sync).observe(link,{attributes:true,attributeFilter:['hidden']});
    sync();
  }
}

export function installResume(panel,input,editor,session){
  const box=document.createElement('div');
  box.className='resume-area';
  box.innerHTML='<button type="button" class="button button-outline">Tạo tin nối chat</button>'+
    '<p class="field-hint" role="status"></p><div hidden><details><summary>Xem tóm tắt và toàn bộ tin nối</summary>'+
    '<p class="resume-summary"></p><textarea rows="6" readonly aria-label="Tin nối chat"></textarea></details>'+
    '<button type="button" class="button button-primary">Sao chép và mở ChatGPT ↗</button>'+
    '<a class="share-help-button" href="https://chatgpt.com/" target="_blank" rel="noopener noreferrer" hidden>Mở ChatGPT ↗</a></div>';
  panel.append(box);
  const [create,copy]=box.querySelectorAll('button');
  const info=box.querySelector('[role=status]'),result=box.querySelector('div'),manual=box.querySelector('a');
  const details=box.querySelector('details'),text=box.querySelector('textarea'),summary=box.querySelector('.resume-summary');
  const select=document.getElementById(input.id.replace(/-link$/,'-exercise'));
  let version=0,source='',busy=false;
  const key=()=>[session.version(),select?.value,input.value].join('|');
  function clear(){
    version++;busy=false;source='';text.value='';summary.textContent='';info.textContent='';
    details.open=false;result.hidden=true;manual.hidden=true;
  }
  function update(){
    if(source&&source!==key())clear();
    const n=input.value.trim().split(/\s+/).filter(Boolean).length;
    create.hidden=n>=3||!result.hidden||input.disabled;
    create.disabled=busy;
    copy.disabled=input.disabled;
    create.textContent=busy?'Đang đọc và tóm tắt…':n===2?'Cần chat thứ 3? Tạo tin nối':'Tạo tin nối chat';
    if(n>=3)info.textContent='Đã đủ 3 link. Nếu đã luyện xong, xác nhận bên dưới. Nếu vẫn thiếu bước, hãy báo giảng viên.';
    else if(!busy&&!source)info.textContent=n===2?'Đã luyện xong? Bấm Xác nhận bên dưới. Chỉ tạo tin mới nếu chat thứ 2 cũng đầy.':'Hệ thống giữ nguyên hướng dẫn gốc và dùng AI tóm tắt phần đã luyện.';
  }
  input.addEventListener('input',update);
  select?.addEventListener('change',update);
  window.addEventListener('speaking-session-change',()=>{clear();update();});
  create.onclick=async()=>{
    const parsed=parseShareUrl(input.value);
    if(!input.value.trim()||!parsed.ok){
      info.textContent=input.value.trim()?parsed.reason:'Dán link Share của chat gốc vào dòng đầu tiên.';
      editor.focus();return;
    }
    source=key();const mine=++version;
    busy=true;update();info.textContent='Giữ tab này mở. Bạn chưa nộp bài ở bước này.';
    try{
      const data=await session.prepare(parsed.url);
      if(mine!==version||key()!==source)return;
      if(!data.message||!data.recap)throw Error('Chưa tạo được tin nối. Hãy thử lại.');
      text.value=data.message;summary.textContent=data.recap;result.hidden=false;
      info.textContent='Tin đã sẵn sàng. Dán vào chat trống, gửi một lần rồi chờ chatbot hỏi tiếp. Khi xong, quay lại thêm link mới bên dưới link cũ.';
    }catch(e){
      if(mine===version&&source===key())info.textContent=e.status?e.message:'Chưa tạo được tin nối. Kiểm tra kết nối rồi thử lại. Các link vẫn được giữ.';
    }finally{if(mine===version){busy=false;update();}}
  };
  copy.onclick=async()=>{
    if(busy||source!==key()||!text.value)return;
    const mine=version;
    try{
      await navigator.clipboard.writeText(text.value);
      if(mine!==version||source!==key())return;
      manual.hidden=false;
      info.textContent='Đã sao chép. Nếu tab mới chưa mở, bấm Mở ChatGPT. Dán và gửi nguyên tin, chờ phản hồi rồi tự làm. Khi xong, thêm link Share mới ở dòng tiếp theo.';
      window.open(manual.href,'_blank','noopener,noreferrer');
    }catch{
      if(mine!==version)return;
      details.open=true;text.focus();text.select();manual.hidden=false;
      info.textContent='Trình duyệt chưa cho sao chép. Sao chép toàn bộ tin đã chọn rồi bấm Mở ChatGPT. Dán và gửi trong chat mới.';
    }
  };
  return update;
}
