// Attach only to an editable Share activity. Keep the original submit path for old services.
(function(){
 const assets=document.currentScript.src;
 const canonical=value=>{
  try{
   const u=new URL(value.trim());
   if(u.protocol!=='https:'||u.username||u.password||u.port||!['chatgpt.com','www.chatgpt.com','chat.openai.com'].includes(u.hostname)||!/^\/share\/[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}\/?$/i.test(u.pathname))return '';
   return 'https://chatgpt.com'+u.pathname.replace(/\/$/,'').toLowerCase();
  }catch{return '';}
 };
 window.mountPracticeChain=async function({input,open,check,request,active,readOnly=false}){
  if(!open||!input||!check||readOnly||!active())return;
  const alive=()=>input.isConnected&&active()&&!ctl.signal.aborted;
  const host=input.parentElement,caption=document.querySelector('label[for="'+input.id+'"]');
  const prev=input.chain;
  if(prev?.alive())return;
  prev?.stop();
  const ctl=new AbortController(),opts={signal:ctl.signal};
  const root=document.createElement('section');
  root.className='chat-steps';
  root.innerHTML='<p class="reminder">Nếu ChatGPT bị giới hạn giữa chừng, hãy giữ chat cũ và quay lại đây để được hướng dẫn.</p><div class="choices"><button type="button">Chat bị đầy? Xem cách xử lý</button><button type="button">Tôi đã luyện xong, muốn kiểm tra link</button></div><section hidden><h3 tabindex="-1"></h3><p class="instructions"></p><div class="rows"></div><p role="status"></p><button type="button" hidden>Đọc lại bản đã lưu</button><div hidden><button type="button" class="primary">Tạo tin để luyện tiếp</button><div hidden><details><summary>Xem các lượt đã làm và tin đầy đủ</summary><p></p><textarea readonly rows="6" aria-label="Tin để luyện tiếp"></textarea></details><button type="button" class="primary">Sao chép và mở ChatGPT ↗</button><a href="https://chatgpt.com/" target="_blank" rel="noopener noreferrer">Mở chat trống ↗</a></div></div></section>';
  const [note,choices,panel]=root.children,[resume,done]=choices.children,[heading,help,rows,status,retry,area]=panel.children,[create,ready]=area.children,[details,copy,manual]=ready.children;
  const text=details.querySelector('textarea');
  let steps;
  const message=s=>{status.textContent=s;steps?.refresh();};
  let draft,links=[],saved=0,busy=false,mode='',opening=false,dirty=false,conflict=false,epoch=0;
  const reset=()=>{epoch++;text.value='';details.open=false;ready.hidden=true;details.querySelector('p').textContent='';};
  const write=()=>{input.value=links.join(' ');input.dispatchEvent(new Event('input',{bubbles:true}));};
  const valid=()=>links.every(x=>x&&x===canonical(x))&&links.length===new Set(links).size;
  const stop=()=>{steps?.dispose();ctl.abort();root.remove();host.style.removeProperty('display');input.hidden=false;open.classList.add('primary');open.textContent='Mở bài luyện ↗';if(caption)caption.hidden=false;};
  input.chain={alive,stop,submission:()=>({links:[...links],version:draft?.version})};
  const gate=document.createElement('section');
  gate.setAttribute('role','status');
  open.after(gate);
  let waiting=true;
  const stopEarly=e=>{
   if(waiting||conflict||!alive()){
    e.preventDefault();e.stopImmediatePropagation();
    if(waiting)gate.firstChild.textContent='Đang đối chiếu nháp. Chờ đọc xong hoặc chọn bản trước khi kiểm tra.';
    else if(conflict)message('Đọc lại bản đã lưu trước khi kiểm tra.');
   }
  };
  check.addEventListener('click',stopEarly,{...opts,capture:true});
  ctl.signal.addEventListener('abort',()=>gate.remove(),{once:true});
  const hint=document.createElement('p');
  gate.append(hint);
  const action=(label,fn)=>{
   const button=document.createElement('button');button.type='button';button.textContent=label;
   button.onclick=()=>{if(alive())fn();};gate.append(button);
  };
  const local=()=>input.value.trim().split(/\s+/).filter(Boolean);
  const validDraft=d=>Number.isSafeInteger(d?.version)&&d.version>=0&&Array.isArray(d.links)&&d.links.length<=3&&
   d.links.every(link=>canonical(link)&&canonical(link)===link)&&Number.isInteger(d.saved)&&d.saved>=0&&d.saved<=d.links.length;
  function compare(remote,ours,finish){
   gate.replaceChildren(hint);
   hint.textContent='Nháp trên máy chủ khác nội dung bạn vừa nhập. Chọn bản muốn dùng trước khi kiểm tra.';
   for(const [title,items,choice] of [['Bản đang nhập',ours,true],['Bản máy chủ',remote.links,false]]){
    const line=document.createElement('p');
    line.style.overflowWrap='anywhere';line.textContent=title+' · '+(items.join(' ')||'Trống');gate.append(line);
    action(choice?'Giữ bản đang nhập':'Dùng bản máy chủ',()=>finish(choice));
   }
  }
  const initial=input.value;
  let edited=false;
  input.addEventListener('input',()=>{edited=true;},{...opts});
  const current=await new Promise(resolve=>{
   const load=async()=>{
    gate.replaceChildren(hint);hint.textContent='Đang đọc bản đã lưu…';
    let remote;
    try{remote=(await request({draftAction:'read'}))?.draft;}catch{}
    if(!alive())return resolve(null);
    if(!validDraft(remote)){
     hint.textContent='Chưa đọc được nháp. Giữ đường dẫn trong ô và đọc lại trước khi kiểm tra.';
     action('Đọc lại bản đã lưu',load);return;
    }
    resolve(remote);
   };
   ctl.signal.addEventListener('abort',()=>resolve(null),{once:true});load();
  });
  if(!alive()||!current)return;
  draft=current;
  const pasted=local();
  const divergent=(edited||initial.trim())&&draft.version&&pasted.join(' ')!==draft.links.join(' ');
  links=divergent?pasted:draft.version?draft.links.slice():pasted;
  saved=divergent?0:draft.saved;
  if(!divergent&&draft.version&&input.value!==links.join(' '))write();
  if(!draft.version)links=links.map(x=>canonical(x)||x);
  waiting=!!divergent;
  gate.replaceChildren();
  if(open.parentElement.tagName==='P')open.parentElement.after(root);else open.after(root);
  host.classList.add('chain-host');
  const guide=document.createElement('details');
  guide.innerHTML='<summary>Cách chuyển sang chat mới</summary><ol><li>Bấm Chia sẻ ở đầu chat cũ. Kiểm tra nội dung, sao chép link và dán vào ô trống bên dưới.</li><li>Đợi lưu nháp, bấm Tạo tin để luyện tiếp. Đối chiếu các lượt đã làm và việc đang dở.</li><li>Sao chép và dán một lần vào chat trống. Nếu tin thành tệp, chọn “Hiện trong ô văn bản”. Kiểm tra tin bắt đầu bằng IZONE rồi gửi. Nếu đề lệch, nhắc lại đề cũ.</li><li>Tự trả lời tiếp đến khi kết thúc. Chọn Tôi đã luyện xong rồi chỉ dán link của đoạn mới. Nếu lại đầy, tạo tin từ cả hai đoạn. Mỗi bài tối đa ba đoạn.</li><li>Đổi máy sau khi thấy đã lưu. Mở đúng bài với cùng hồ sơ để xem lại các đoạn.</li></ol>';
  const examples=[
   ['../speaking-homework/assets/noi-chat/share1.jpg','Chọn Chia sẻ trong ChatGPT'],
   ['../speaking-homework/assets/noi-chat/saved.jpg','Sao chép đường dẫn'],
   ['create-share.jpg','Dán link cũ và đợi lưu'],
   ['open-share.jpg','Sao chép tin để mở chat mới'],
   ['../speaking-homework/assets/noi-chat/prepared.jpg','Dán vào ô trò chuyện rồi gửi'],
   ['end-share.jpg','Chỉ dán thêm link vừa luyện xong']
  ];
  const guideItems=guide.querySelectorAll('li');
  examples.forEach(([path,description],i)=>{
   const img=document.createElement('img');
   img.loading='lazy';img.alt=description;img.src=new URL(path,assets).href;
   img.style.cssText='max-width:100%;display:block;margin:8px 0';
   guideItems[[0,0,1,2,2,3][i]].append(img);
  });
  guide.querySelector('summary').textContent='Cách chuyển sang chat mới · Xem ảnh từng bước';
  guide.querySelector('ol').before('Ảnh ChatGPT minh họa bằng bài Paraphrase. Khi luyện, giữ đúng đề đang làm.');
  // Opt in through the steps script. Older pages keep the original guide.
  if(window.lesson4Steps && root.closest('.share-practice,.stage-note')){
   steps=window.lesson4Steps({root,open,check,rows,panel,heading,help,choices,note,status,area,ready,done,resume,create,manual,copy,opts,
    state:()=>({mode,links,saved,busy,conflict,valid:valid(),alive:alive(),canonical}),
    useOriginal:()=>{
     if(busy||conflict||!(saved===1||links.length===2&&links[0]===links[1])||links.length>2||(links[1]&&links[1]!==links[0]))return;
     links=links.slice(0,1);saved=0;reset();draw();write();show('review');save();
     rows.querySelector('input')?.focus();
    }
   });
  }else help.after(guide);
  input.hidden=true;if(caption)caption.hidden=true;
  function show(next,focus=false){
   mode=next;
   const working=mode==='resume',review=mode==='review',back=mode==='back';
   panel.hidden=!(working||review);area.hidden=!working;
   if(review)host.style.removeProperty('display');else host.style.setProperty('display','none','important');
   note.hidden=!!mode;resume.hidden=working;done.hidden=review;
   open.classList.toggle('primary',!mode);open.textContent=mode?'Mở lại chatbot ↗':'Bắt đầu luyện với chatbot ↗';
   choices.classList.toggle('returning',back);
   resume.textContent=!mode?'Chat bị đầy? Xem cách xử lý':saved&&saved===links.length?'Lấy lại tin để luyện tiếp':'ChatGPT bị đầy – Luyện tiếp';
   done.textContent=mode?'Tôi đã luyện xong – Kiểm tra link':'Tôi đã luyện xong, muốn kiểm tra link';
   heading.textContent=working?'Luyện tiếp khi chat đầy':'Kiểm tra phần vừa luyện';
   help.textContent=working?'Chọn Chia sẻ ở đầu chat cũ và sao chép link toàn bộ hội thoại. Dán vào ô trống. Nếu hết lượt gửi của tài khoản, chờ đến khi dùng được lại.':'Dán link Share của đoạn vừa hoàn thành. Các đoạn đã lưu được gửi cùng nhau.';
   create.hidden=links.length>=3||!ready.hidden;rows.hidden=working&&!ready.hidden;
   if(working&&links.length>=3)message('Đã đủ ba đoạn. Nếu vẫn chưa xong, giữ lại các link và báo giảng viên.');
   steps?.render();
   if(focus){heading.focus({preventScroll:true});heading.scrollIntoView({block:'start'});}
  }
  async function save(){
   if(conflict||!valid())return;
   if(busy){dirty=true;return;}
   busy=true;message('Đang lưu…');
   try{
    const next=await request({draftAction:'save',links:links.slice(),version:draft.version,saved});
    if(!alive())return;
    if(!validDraft(next?.draft))throw Error();
    draft=next.draft;
    if(valid())message('Đã lưu nháp · Chưa gửi kiểm tra');
   }catch{conflict=true;retry.hidden=false;message('Chưa xác nhận lưu. Đọc lại nháp trước khi tiếp tục.');}
   finally{busy=false;if(dirty&&alive()){dirty=false;save();}steps?.refresh();}
  }
  function draw(){
   rows.replaceChildren();
   if(saved&&saved===links.length&&!(steps&&saved===1)){
    const undo=document.createElement('button');undo.type='button';undo.textContent='Tôi vẫn dùng chat cũ';
    undo.onclick=()=>{if(busy||conflict)return;saved--;reset();draw();show('review');save();};rows.append(undo);
   }
   for(let i=0;i<Math.min(3,links.length+(links.length===saved?1:0));i++){
    const row=document.createElement('div'),label=document.createElement('label');
    row.append(label);rows.append(row);label.textContent='Đoạn chat '+(i+1);
    if(i<saved){
     label.textContent+=' · Đã lưu khi chuyển chat';
     const a=document.createElement('a'),edit=document.createElement('button');
     a.href=canonical(links[i]);a.target='_blank';a.rel='noopener noreferrer';a.textContent='Xem lại ↗';
     edit.type='button';edit.textContent='Thay đổi';edit.onclick=()=>{if(busy||conflict)return;reset();saved=i;draw();show(mode);save();rows.querySelector('input')?.focus();};
     row.append(a,edit);continue;
    }
    const field=document.createElement('input');
    field.type='url';field.id=input.id+'-part-'+i;field.autocomplete='off';field.placeholder='Dán link Share tại đây';field.value=links[i]||'';
    label.htmlFor=field.id;row.append(field);
    field.oninput=()=>{
     reset();
     const s=field.value.trim();
     if(!s&&i===links.length-1)links.pop();else links[i]=canonical(s)||s;
     write();show(mode);
     if(!valid()){message('Mỗi ô cần một link Share khác nhau. Kiểm tra link bị sai hoặc trùng.');return;}
     save();
    };
   }
  }
  function resolveDraft(remote,useLocal){
   waiting=false;conflict=false;retry.hidden=true;
   gate.replaceChildren();rows.inert=false;
   draft=remote;
   if(!useLocal){links=remote.links.slice();saved=remote.saved;}
   else{
    links=links.map(x=>canonical(x)||x);
    saved=0;
    while(saved<remote.saved&&remote.links[saved]===links[saved])saved++;
   }
   reset();draw();write();show('review');
   if(useLocal&&valid()&&links.length)save();
   else message(useLocal?'Kiểm tra đường dẫn trước khi lưu.':'Đã đọc lại bản trên máy chủ.');
  }
  function ask(remote){
   conflict=true;waiting=true;rows.inert=true;retry.hidden=true;
   compare(remote,links.slice(),choice=>resolveDraft(remote,choice));
   message('Chọn bản muốn dùng ở phần đối chiếu trước khi tiếp tục.');
  }
  retry.onclick=async()=>{
   if(busy||waiting||!alive())return;
   busy=true;rows.inert=true;
   try{
    const remote=(await request({draftAction:'read'})).draft;
    if(!alive())return;
    if(!validDraft(remote))throw Error();
    if(remote.links.join(' ')!==links.join(' ')){ask(remote);return;}
    resolveDraft(remote,false);
   }catch{if(alive())message('Chưa đọc được. Giữ tab và thử lại.');}
   finally{busy=false;rows.inert=waiting;if(alive())steps?.refresh();}
  };
  create.onclick=async()=>{
   if(steps?.blocked(true)){steps.explain();return;}
   if(busy||conflict||!valid()||!links.length||links.length>2){message('Kiểm tra link và đợi lưu xong.');return;}
   if(!draft.version||draft.links.join(' ')!==links.join(' '))await save();
   if(busy||conflict||!alive())return;
   busy=true;rows.inert=true;const n=epoch;message('Đang đọc hội thoại…');
   try{
    const result=await request({draftAction:'resume',version:draft.version});
    if(!alive()||epoch!==n)return;
    if(!result?.message||!validDraft(result.draft)||result.draft.links.join(' ')!==links.join(' ')||result.draft.saved!==links.length)throw Error();
    draft=result.draft;saved=draft.saved;text.value=result.message;details.querySelector('p').textContent=result.recap;
    ready.hidden=false;draw();show(mode);message(steps?'Đã lưu link cũ.': 'Đã lưu. Dán tin một lần vào chat trống. Nếu tin thành tệp, chọn “Hiện trong ô văn bản” rồi gửi. Chờ câu hỏi và tự trả lời.');
   }catch{if(!alive())return;conflict=true;message('Chưa xác nhận tạo tin. Đọc lại bản đã lưu trước khi tiếp tục. Kiểm tra link, thứ tự và phần mở đầu. Giữ các link nếu cần nhờ giảng viên.');retry.hidden=false;}
   finally{busy=false;rows.inert=false;steps?.refresh();}
  };
  copy.onclick=async()=>{
   const n=epoch;
   try{await navigator.clipboard.writeText(text.value);if(alive()&&n===epoch){steps?.copied();window.open(manual.href,'_blank','noopener,noreferrer');}}
   catch{if(steps?.selectMessage)steps.selectMessage();else{manual.hidden=false;details.open=true;text.focus();text.select();}message('Sao chép phần đã chọn rồi bấm Mở chat trống.');}
  };
  open.addEventListener('click',()=>{opening=true;},opts);
  const back=()=>{if(!alive()){ctl.abort();return;}if(opening&&!mode&&!document.hidden)show('back');opening=false;};
  window.addEventListener('focus',back,opts);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)back();},opts);
  done.onclick=()=>{if(steps&&busy)return;show('review',true);};
  resume.onclick=()=>{if(busy||conflict){steps?.explain();return;}show('resume',true);if(saved&&saved===links.length&&ready.hidden)create.click();};
  check.addEventListener('click',e=>{
   if(steps?.blocked()){
    e.preventDefault();e.stopImmediatePropagation();steps.explain();return;
   }
   if(!draft.version&&links.length===1&&valid()&&!busy&&!conflict&&saved===0)return;
   if(!alive()||!links.length||!valid()||links.length===saved||busy||conflict||links.join(' ')!==draft.links.join(' ')){
    e.preventDefault();e.stopImmediatePropagation();message(busy?'Đang lưu, hãy đợi.':'Kiểm tra link mới, chờ lưu rồi thử lại.');
   }
  },{...opts,capture:true});
  draw();show(steps?.restoreMode?.()||(links.length?'review':''));if(divergent)ask(current);else if(saved)message('Đã khôi phục các đoạn trong bài.');else if(!draft.version&&links.length&&valid())save();
 };
})();
