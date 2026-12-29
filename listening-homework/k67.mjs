const node=(tag,text,box)=>{
 const el=document.createElement(tag);
 if(text!=null)el.textContent=text;
 if(box)box.append(el);
 return el;
};
const action=(box,text,fn)=>{
 const b=node('button',text,box);b.type='button';b.onclick=fn;return b;
};
// The server counts checks. Phrase practice and map entries do not use the three-try rule.
function secondTry67(s){
 if(s.stage!=='task'||s.tries!==2||s.feedback||s.pending||s.batch||s.map)return false;
 return s.listening===false?(s.round===1||s.round===2):s.listening===true&&s.round===2&&s.heard===true;
}
function answerField(main,prompt,initial,isMap){
 const opts=prompt.match(/^(?:(.*?)\s+—\s+)?A\.\s*(.+?)\s+B\.\s*(.+?)\s+C\.\s*(.+)$/u);
 if(opts){
  const group=node('fieldset',null,main),legend=node('legend',opts[1]||'Chọn nghĩa của cụm vừa nghe',group);
  const field=node('input',null,group);field.type='hidden';field.value=initial;
  const buttons=['A','B','C'].map((value,i)=>{
   const b=action(group,value+'. '+opts[i+2],()=>{
    field.value=value;
    group.querySelector('output')?.remove();
    buttons.forEach((item,k)=>item.setAttribute('aria-pressed',String(i===k)));
    field.dispatchEvent(new Event('input',{bubbles:true}));
   });
   b.dataset.choice=value;b.setAttribute('aria-pressed',String(initial===value));return b;
  });
  group.onkeydown=e=>{
   if(!e.altKey&&!e.ctrlKey&&!e.metaKey&&/^[a-c]$/i.test(e.key)){
    e.preventDefault();const b=buttons[e.key.toUpperCase().charCodeAt(0)-65];b.focus();b.click();
   }
  };
  field.promptChoice=()=>{
   if(!group.querySelector('output'))node('output','Em chọn A, B hoặc C rồi kiểm tra nhé.',group).setAttribute('role','alert');
   buttons[0].focus();
  };
  return field;
 }
 const label=node('label',prompt,main);
 const field=node('input',null,label);field.maxLength=isMap?1:150;field.value=initial;
 field.autocomplete='off';field.spellcheck=false;
 if(isMap){field.autocapitalize='characters';field.placeholder='A–I'}
 else if(/Which TWO/i.test(prompt))field.placeholder='Nhập hai chữ cái, ví dụ A + B';
 else if(/T\/F\/NG/.test(prompt))field.placeholder='T, F hoặc NG';
 else if(/Y\/N\/NG/.test(prompt))field.placeholder='Y, N hoặc NG';
 else field.placeholder='Nhập câu trả lời';
 return field;
}
function offerExtra(send,live,initial){
 const root=document.getElementById('app');
 if(!root)return;
 const label=s=>s.stage==='intro'?'Luyện thêm · Tự chọn':'Tiếp tục luyện thêm';
 const button=action(null,label(initial),async()=>{
  if(!live()||button.disabled)return;
  button.disabled=true;
  try{
   const next=await prepare67(send,live,true);
   if(!live()||!next.enabled||!next.optional||['done','expired'].includes(next.stage))return stop();
   button.textContent=label(next);
  }catch{
   if(!live())return stop();
   button.textContent='Thử lại bài luyện thêm';
  }
  button.disabled=false;
  if(button.isConnected)button.focus({preventScroll:true});
 });
 button.dataset.k67Extra='';
 button.style.cssText='position:static;max-width:100%;min-height:42px;white-space:normal;border-radius:10px;border:1px solid #afc3cd;background:white;color:#164c61;font:600 14px/1.4 system-ui;padding:8px 12px;cursor:pointer';
 const stop=()=>{watch.disconnect();clearInterval(timer);button.remove()};
 const place=()=>{
  if(!live()||!root.isConnected)return stop();
  // Keep the optional action beside the lesson controls, outside timed exercises and the save bar.
  const listen=root.querySelector('.listening-study [data-study="start"],.listening-study [data-study="finish"]');
  const box=root.querySelector('[data-k67-transfer],.materials-pre-entry:not(.prep14) .materials-pre-actions')||
   listen?.parentElement||root.querySelector('.learner,.start-panel');
  if(!box){button.remove();return}
  button.style.marginInlineStart=listen&&box===listen.parentElement?'8px':'';
  if(button.parentElement!==box)box.append(button);
 };
 const watch=new MutationObserver(place);
 watch.observe(root,{childList:true,subtree:true});
 const timer=setInterval(()=>{if(!live()||!root.isConnected)stop()},250);
 place();
}
export async function prepare67(send,live=()=>true,optional=false){
 const signal=event=>{if(live())void Promise.resolve().then(()=>live()&&send({action:'signal',event})).catch(()=>{})};
 const initial=await send({action:'inspect'});
 if(!live()||!initial.enabled)return initial;
 if(optional&&!initial.optional)return initial;
 if(!optional&&['done','expired'].includes(initial.stage))return initial;
 if(initial.optional&&!optional){
  offerExtra(send,live,initial);
  return initial;
 }
 const modal=node('dialog',null,document.body);
 modal.setAttribute('aria-label','Ôn trước bài chính');
 modal.style.cssText='width:min(720px,94vw);max-height:90dvh;padding:0;border:0;border-radius:16px;color:#1b2537;background:white';
 const shadow=modal.attachShadow?node('section',null,modal).attachShadow({mode:'open'}):modal;
 node('style',`
 :host{display:block;font:16px/1.6 system-ui;color:#1e2d42}
 header{position:sticky;top:0;z-index:2;background:#f6f7f9;color:#283c58;padding:12px 20px;display:flex;align-items:center;gap:8px;font-weight:600;flex-wrap:wrap}
 header small{margin-left:auto;font-weight:500}
 progress{position:absolute;left:0;bottom:0;height:4px;width:100%;accent-color:#ad1737;border:none}
 button:focus-visible,input:focus-visible,summary:focus-visible{outline:3px solid #305f91;outline-offset:2px}
 input{scroll-margin-block:68px 110px}
 #retry-step{box-sizing:border-box;width:100%;margin:8px 0 12px;padding:10px 14px;border:1px solid #e5bd69;border-left:4px solid #bc6908;border-radius:8px;background:#fff8df;color:#523208;line-height:1.45;text-align:left}
 #retry-step strong{color:#753900;font-weight:750}
 h2{margin:12px 0}
 button.primary{min-width:8em}
 button:hover:not(:disabled){box-shadow:0 0 0 2px #1346742b}
 p,aside{overflow-wrap:anywhere}
 section{padding:8px 20px 24px}
 button,input{max-width:100%;border:1px solid #9ca8ba;border-radius:9px;background:white;color:inherit;padding:10px 15px;min-height:44px;font:inherit;box-sizing:border-box;margin:5px 4px 5px 0}
 button{cursor:pointer} button.primary{color:white;background:#971b32;border-color:#971b32;font-weight:650}
 fieldset{border:0;padding:0;margin:14px 0;min-width:0}
 legend{font-weight:650;padding:0 0 6px;line-height:1.35;overflow-wrap:anywhere}
 button[data-choice]{display:block;white-space:normal;overflow-wrap:anywhere;min-height:44px;width:100%;text-align:left;margin:6px 0;padding:8px 12px}
 button[data-choice][aria-pressed=true]{border-color:#193e61;background:#e9f2f8;box-shadow:inset 4px 0 #193e61;font-weight:650}
 @media(max-width:580px){section{padding:8px 14px 18px}header{padding:10px 14px;font-size:14px}aside,p{margin:9px 0}h2{margin:8px 0}label{margin:12px 0}}
 button:disabled{opacity:.55} input{display:block;width:100%}
 aside,details{padding:12px;background:#edf5f5;border-radius:9px;margin:10px 0}
 audio,svg{width:100%;display:block}h2{font-size:1.25rem;line-height:1.3}
 label{display:block;margin:16px 0}output{display:block;color:#9f1731} summary{cursor:pointer}
 [data-map-retry]{display:flex;align-items:center;gap:8px;flex:1 0 100%;font-size:14px;line-height:1.3;color:#84233a}
 [data-map-retry] p{margin:0}
 [data-map-retry] button{margin:0;flex:none;font-weight:650;padding:8px 12px}
 .map{resize:vertical;overflow:auto;max-height:min(39dvh,var(--study-map-limit,39dvh));background:white;position:sticky;top:var(--study-retry-top,48px)}
 `,shadow);
 const bar=node('header','',shadow),main=node('section',null,shadow);
 const progress=node('progress',null,bar);progress.max=initial.count;progress.value=0;
 const clock=node('span','',bar);clock.setAttribute('role','timer');
 const caption=node('small','',bar);caption.setAttribute('role','status');
 const time=ms=>{const n=Math.ceil(ms/1000);return Math.floor(n/60)+':'+String(n%60).padStart(2,'0')};
 const mainLabel=s=>{
  const ms=s.lesson?.totalMs;
  return s.scope+(ms&&s.listening!==false&&!/phút/.test(s.scope)?' · '+time(ms)+' gồm thời gian rà bài':'');
 };
 let state=initial,due=0,busy=false,track,url,key;
 let ticket,pausedMap,failedClip;
 const discard=()=>{ticket=null;if(track){track.onerror=null;track.onended=null;track.pause();track.remove()}if(url)URL.revokeObjectURL(url);track=null;key=null;url=null};
 const focusField=el=>{
  if(!el||el.type==='hidden'||!el.matches?.('input'))return;
  requestAnimationFrame(()=>{
   if(shadow.activeElement!==el||!el.isConnected)return;
   const top=Math.max(bar.getBoundingClientRect().bottom,main.querySelector('.map')?.getBoundingClientRect().bottom||0);
   const bottom=Math.min(modal.getBoundingClientRect().bottom,(viewport?.offsetTop||0)+(viewport?.height||innerHeight));
   const rect=el.getBoundingClientRect();
   if(rect.top<top+6||rect.bottom>bottom-8)modal.scrollTop+=rect.top-(top+Math.max(6,(bottom-top-rect.height)/2));
  });
 };
 // Some mobile keyboards cover the layout viewport without changing dvh.
 // Keep the dialog and its sticky map inside the visible part of the page.
 const viewport=window.visualViewport;
 const resize=()=>{
  if(viewport){
   const top=Math.max(0,viewport.offsetTop||0);
   const fit=viewport.height>0&&viewport.height+1<window.innerHeight&&viewport.scale===1;
   modal.style.top=fit?top+'px':'';
   modal.style.bottom=fit?Math.max(0,window.innerHeight-top-viewport.height)+'px':'';
   modal.style.maxHeight=fit?Math.floor(viewport.height*.9)+'px':'90dvh';
   if(fit)modal.style.setProperty('--study-map-limit',Math.floor(viewport.height*.39)+'px');
   else modal.style.removeProperty('--study-map-limit');
  }
  if(bar.querySelector('[data-map-retry]')){
   modal.style.setProperty('--study-retry-top',Math.ceil(bar.getBoundingClientRect().height)+'px');
  }
  focusField(shadow.activeElement);
 };
 const clearMapRetry=()=>{
  const retry=bar.querySelector('[data-map-retry]');
  if(!retry)return false;
  retry.remove();
  modal.style.removeProperty('--study-retry-top');
  return true;
 };
 main.addEventListener('focusin',e=>focusField(e.target));
 viewport?.addEventListener('resize',resize);
 viewport?.addEventListener('scroll',resize);
 modal.oncancel=e=>e.preventDefault();modal.showModal();resize();
 return new Promise((resolve,reject)=>{
  function close(v,err){viewport?.removeEventListener('resize',resize);viewport?.removeEventListener('scroll',resize);clearTimeout(autosave);clearInterval(timer);discard();modal.close();modal.remove();if(err)reject(err);else resolve(v)}
  function tick(){
   if(!live()||!modal.isConnected)return close(null,Error('Lượt đã đổi.'));
   if(!due)return;
   const left=Math.ceil(Math.max(0,due-Date.now())/1000);
   progress.value=state.reviewed;clock.textContent=(state.map?'Bản đồ · ':'Ôn trước bài · ')+Math.min(state.index+1,state.count)+'/'+state.count+' · '+Math.floor(left/60)+':'+String(left%60).padStart(2,'0');
   if(!left&&!busy){due=0;void submit('inspect')}
  }
  const timer=setInterval(tick,500);
  function progressMessage67(error){
   if(error?.name==='SyntaxError'||error?.name==='TypeError'||!error?.message){
    return 'Chưa xác nhận được tiến độ. Giữ trang này và tải lại tiến độ. Nếu vẫn gặp lỗi, hãy báo giáo viên.';
   }
   return error.message;
  }
  function showError(e){
   if(!live())return close(null,e);
   caption.textContent='Cần kiểm tra';
   main.querySelector('output[role="alert"]')?.remove();
   const out=node('output',progressMessage67(e),main);
   out.setAttribute('role','alert');action(out,'Tải lại tiến độ',()=>submit('inspect'));out.scrollIntoView({block:'nearest'});
  }
  let autosave,pendingSave,uncertain=false,edited=false,sequence=0;
  const leave=initial.optional?action(bar,'Để sau',()=>{
   if(!live())return close(null,Error('Lượt đã đổi.'));
   if(uncertain){showError(Error('Cần đối chiếu bản lưu trước khi rời phần luyện thêm.'));return}
   if(busy||edited){caption.textContent='Đang lưu. Khi lưu xong, em bấm Để sau.';return}
   close(state);
  }):null;
  const capture=()=>[...main.querySelectorAll('input')].map(x=>x.value);
  const sameStep=(a,b)=>a.stage===b.stage&&a.index===b.index&&a.tries===b.tries&&a.typed===b.typed&&a.pending===b.pending;
  function acknowledgeAudio(next){
   if(!next.listening||!next.heard)return;
     main.querySelectorAll('[data-needs-audio]').forEach(b=>{b.disabled=false});
     main.querySelector('[data-audio-status]').textContent='Đã nghe đủ.';
     main.querySelector('[data-audio-reason]')?.remove();
     if(next.map){main.querySelector('[data-play-map]')?.remove();discard()}
  }
  function restoreAfterRead(next){
   const fields=capture(),server=next.fields??[];
   if(!edited||!fields.length||!sameStep(state,next)||state.stage!=='task')return false;
   const equal=fields.length===server.length&&fields.every((v,i)=>v===server[i]);
   const changedAway=next.rev!==state.rev&&!equal&&JSON.stringify(state.fields??[])!==JSON.stringify(server);
   acknowledgeAudio(next);
   state=next;due=Date.now()+(next.mapLeft??next.left);uncertain=false;
   main.querySelector('output[role="alert"]')?.remove();
   main.querySelector('output[role="status"]')?.remove();
   const out=node('output',equal?'Đã xác nhận bản nháp trên máy chủ.':changedAway?'Đã có bản lưu khác. Câu em vừa gõ vẫn còn trong tab này.':'Câu em vừa gõ vẫn còn trong tab này. Em có thể lưu lại.',main);
   out.setAttribute('role','status');
   if(equal){edited=false;caption.textContent='Đã lưu';return true}
   caption.textContent='Chưa đồng bộ';
   if(changedAway)action(out,'Xem bản trên máy chủ',()=>{
    render();
    const local=node('aside','Câu trong tab trước khi đối chiếu',main);
    fields.forEach((v,i)=>node('p',(i+1)+'. '+v,local));
   });
   action(out,'Lưu nội dung trong tab',()=>{out.remove();changed()});
   out.scrollIntoView({block:'nearest'});return true;
  }
  function changed(){
   edited=true;const edit=++sequence;
   if(uncertain){caption.textContent='Cần đối chiếu';return}
   caption.textContent='Đang lưu…';
   clearTimeout(autosave);
   autosave=setTimeout(()=>{
    if(busy||!live())return;
    const fields=capture();
    if(!fields.length)return;
    pendingSave=Promise.resolve(pendingSave).then(async()=>{
     if(busy||uncertain||!live())return;
     const next=await send({action:'draft',fields,rev:state.rev});
     if(!live())return;
     if(!next.enabled)return close(next);
     if(next.index!==state.index||next.stage!==state.stage){state=next;render()}
     else{state.rev=next.rev;state.fields=next.fields;if(edit===sequence){edited=false;caption.textContent='Đã lưu'}}
    }).catch(e=>{uncertain=true;signal('sync_failed');showError(e)});
   },500);
  }
  main.addEventListener('input',changed);
  async function submit(name,payload={}){
   clearTimeout(autosave);
   if(busy||!live())return;
   busy=true;if(name!=='listen')main.inert=true;
   try{
    await pendingSave;
    if(uncertain&&name!=='inspect'){showError(Error('Cần đọc lại tiến độ trước khi làm tiếp. Câu vừa gõ vẫn còn.'));return}
    if(!live())return;
    const next=await send({action:name,rev:state.rev,...payload});
    if(!live())return close(null,Error('Lượt đã đổi.'));
    if(!next.enabled)return close(next);
    if(name==='inspect'&&restoreAfterRead(next))return;
    uncertain=false;
    const same=next.index===state.index&&next.stage===state.stage;
    if(same&&name==='listen'&&next.heard){
     // Keep the field, the learner's selection, and the map viewport while sound finishes.
     state=next;due=Date.now()+(next.mapLeft??next.left);
     acknowledgeAudio(next);
     if(main.querySelector('input'))changed();
     return;
    }
    state=next;render();
   }catch(e){uncertain=true;signal('sync_failed');showError(e)}finally{main.inert=false;busy=false}
  }
  async function play(clip,wrap,button,onInterrupt){
   if(!live()||!wrap.isConnected)return;
   const map=Boolean(state.map);
   if(map&&(state.heard||button.disabled))return;
   if(key!==clip)discard();
   const request=ticket={};
   // The media error event and play() rejection may describe the same failure.
   // Releasing this ticket also invalidates callbacks from a replaced player.
   const active=()=>ticket===request&&live()&&wrap.isConnected;
   let player,sha,prefix=[];
   const ranges=()=>{
    const seen=player.played;
    // A newly created media element may report a played start of zero after
    // an initial seek. Do not use that overlap to fill any earlier gaps.
    const through=prefix.at(-1)?.[1]??0;
    const current=Array.from({length:seen.length},(_,i)=>[Math.max(through,seen.start(i)),seen.end(i)]);
    return prefix.concat(current.filter(([start,end])=>end>start));
   };
   function playbackFailed(){
    if(!active())return;
    player.pause();
    // The map is a single listen. Carry actual played intervals only, never the seek target.
    if(map){
     const played=ranges();
     if(played.length)pausedMap={clip,sha,played};
    }
    discard();
    button.disabled=false;
    const resume=map&&pausedMap?.clip===clip;
    if(resume)button.textContent='Nghe tiếp';
    const message=failedClip===clip?'Vẫn chưa phát được. Giữ thẻ này và báo giáo viên.':
     resume?'Đoạn nghe bị ngắt. Bấm Nghe tiếp để nghe từ chỗ dừng.':'Chưa phát được âm thanh. Bấm '+button.textContent+' để thử lại.';
    failedClip=clip;
    const note=node('p',message,wrap);
    note.dataset.listenError='';note.setAttribute('role','alert');
    if(map)onInterrupt?.(button,note);
    signal('audio_failed');
   }
   button.disabled=true;
   wrap.querySelector('[data-listen-error]')?.remove();
   try{
    if(!track){
     const res=await send({action:'audio',key:clip});
     if(!active())return;
     const bytes=Uint8Array.from(atob(res.audio),c=>c.charCodeAt(0));
     if(res.sha256||map){
      sha=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),n=>n.toString(16).padStart(2,'0')).join('');
      if(!active())return;
      if(sha!==res.sha256)throw Error('Bản thu chưa khớp. Giữ nguyên câu trả lời và tải lại tiến độ.');
     }
     if(map&&pausedMap?.clip===clip){
      if(pausedMap.sha!==sha)throw Error('Bản thu đã thay đổi. Giữ thẻ này và báo giáo viên.');
      prefix=pausedMap.played;
     }
     if(res.backup)signal('audio_backup');
     url=URL.createObjectURL(new Blob([bytes],{type:'audio/wav'}));
     track=node('audio');key=clip;
     track.controls=!map;track.playbackRate=1;track.src=url;
    }
    player=track;
    player.onerror=playbackFailed;
    player.onended=()=>{
     if(!active())return;
     failedClip=null;
     if(!state.heard&&clip===state.clip&&!busy){
      if(map)player.onerror=null;
      submit('listen',{ranges:ranges()});
     }
    };
    if(prefix.length)player.currentTime=prefix.at(-1)[1];
    wrap.append(player);
    await player.play();
    if(active()&&!map)button.disabled=false;
   }catch(e){
    if(!active())return;
    if(player)return playbackFailed();
    button.disabled=false;signal('audio_failed');showError(e);
   }
  }
  function render(){
   edited=false;uncertain=false;
   const s=state;caption.textContent='';
   if(leave)leave.hidden=['intro','done','expired'].includes(s.stage);
   const oldPane=main.querySelector('.map');
   const zoom=oldPane?.firstChild?.style.width,left=oldPane?.scrollLeft,top=oldPane?.scrollTop;
   clearMapRetry();
   main.replaceChildren();modal.scrollTop=0;
   const title=t=>node('h2',t,main);
   const lead=(t,fn)=>{const b=action(main,t,fn);b.className='primary';return b};
   if(s.stage==='intro'){
    clock.textContent=(s.optional?'Luyện thêm':'Chuẩn bị')+' · Tối đa 15 phút';caption.textContent=s.count+' mục';
    title(s.optional?'Luyện thêm khi em muốn':'Ôn trước khi làm bài');node('p',s.goal,main);
    node('aside','Bài chính · '+mainLabel(s),main);
    if(s.hasGloss??(s.lesson?.passages?.length||s.scope.includes('Passage')||s.scope.includes('Trọn bài · câu')))node('p','Khi đọc, chạm vào từ hoặc chọn “Tra nghĩa” để xem các từ có chú giải ở phần đang đọc.',main);
    node('p','Điểm ôn được ghi riêng. Đồng hồ ôn bắt đầu khi em bấm nút dưới đây.',main);
    if(s.optional)node('p','Em có thể để sau và quay lại. Sau khi bắt đầu, đồng hồ luyện thêm vẫn chạy khi em rời phần này.',main);
    lead('Bắt đầu ôn',()=>submit('start'));if(s.optional)action(main,'Để sau',()=>close(s));return;
   }
   if(['expired','done'].includes(s.stage)){
    due=0;discard();clock.textContent='Kết quả ôn';progress.value=s.reviewed;caption.textContent='';
    title(s.stage==='expired'?'Đã hết thời gian ôn':'Đã ôn xong');
    node('p','Tự đúng lần đầu '+s.first+' · Đã kiểm '+s.reviewed+'/'+s.count,main);node('aside',mainLabel(s),main);if(s.mapFirst!==undefined)node('p','Bản đồ · Đúng lần đầu '+s.mapFirst+'/6',main);
    lead(s.optional?'Trở về bài':'Tiếp tục',()=>{if(!s.optional)signal('main_entry');close(s)});return;
   }
   due=Date.now()+(s.mapLeft??s.left);tick();if(s.mapTimedOut)node('p','Đã hết 4 phút bản đồ. Tiếp tục phần vận dụng.',main);
   title(s.map?'Ôn bản đồ riêng':s.round===1?s.listening?'Nghe cụm từ':'Nhớ lại nghĩa':'Vận dụng trong tình huống mới');
   if(s.map){
    const pane=node('div',null,main);pane.className='map';
    const img=new DOMParser().parseFromString(s.map,'image/svg+xml').documentElement;
    if(img.localName!=='svg'||img.querySelector('script,foreignObject,image,use,a'))throw Error('Sơ đồ không hợp lệ.');
    pane.append(document.importNode(img,true));
    if(zoom){pane.firstChild.style.width=zoom;pane.scrollLeft=left;pane.scrollTop=top}
    action(main,'Phóng to / Thu nhỏ',()=>pane.firstChild.style.width=pane.firstChild.style.width==='165%'?'100%':'165%');
    if(!s.feedback&&!s.pending)node('p','Sáu câu trên sơ đồ chỉ để ôn, không tính vào bài chính. Đọc trong 30 giây, nghe một lần rồi điền A–I.',main);
   }
   if(s.card){
    node('strong',s.card[0],main);node('p',s.card[1],main);
    const detail=node('details',null,main);node('summary','Lật thẻ',detail);node('p',s.card.slice(2).join(' · '),detail);
   }
   if(s.listening){
    const wrap=node('div',null,main);
    if(s.clip!==key)discard();
    if(!s.map||s.heard||pausedMap?.clip!==s.clip)pausedMap=null;
    if(track&&!s.map)wrap.append(track);
    if(!s.map||!s.heard){
      // Keep the recovery action in view even while the learner is typing
      // under the sticky map. Move the same button, never start a second player.
      const interrupted=(button,note)=>{
       const retry=node('div',null,bar);
       retry.dataset.mapRetry='';
       retry.append(note,button);
       resize();
      };
      const listen=action(wrap,s.map&&pausedMap?.clip===s.clip?'Nghe tiếp':'Nghe',()=>{
       if(s.map&&clearMapRetry()){wrap.prepend(listen);resize()}
       return play(s.clip,wrap,listen,interrupted);
      });
      if(s.map){listen.dataset.playMap='';listen.disabled=!!track&&!track.paused}
     }
     if(s.clip==='0'&&s.warm){
      const warm=node('details',null,wrap);
      node('summary','Làm quen bản đồ · 45 giây',warm);
      node('p','Em đi thẳng lên phía hồ. Có một lối rẽ phải trước hồ và một lối sau hồ. Nghe và chỉ ra em rẽ ở đâu, dừng ở đâu.',warm);
      const example=action(warm,'Nghe chỉ đường',()=>play('warm',wrap,example));
      const hint=node('details',null,warm);node('summary','So lại đường đi',hint);
      node('p','Rẽ phải ngay trước hồ, dừng ở khúc cua đầu tiên. Chú ý just before và first bend.',hint);
     }
    node('p',s.heard?'Đã nghe đủ.':'Nghe hết đoạn trước khi kiểm.',main).dataset.audioStatus='';
    if(s.round===1&&!s.map&&s.typed===undefined){
     const t=node('input',null,main);t.maxLength=150;t.autocomplete='off';t.value=s.fields?.[0]||'';t.placeholder='Gõ cụm em nghe được';t.setAttribute('aria-label',t.placeholder);
     const sendText=v=>submit('reveal',{typed:v});
     for(const btn of [lead('Đối chiếu',()=>sendText(t.value)),action(main,'Chưa nghe ra',()=>sendText(''))]){
      btn.disabled=!s.heard;btn.dataset.needsAudio='';
     }return;
    }
    if(s.reveal)node('aside',(s.typed||'Chưa nghe ra')+' → '+s.reveal,main);
   }
   for(const p of s.intro)node('p',p,main);
   if(s.hint)node('aside',s.hint,main);
   if(s.transcript)for(const row of s.transcript)node('p',row.join(' · '),main);
   const fields=s.prompts.map((q,i)=>{
    if(s.feedback||s.pending){node('p',q,main);return}
    return answerField(main,q,s.fields?.[i]??s.draft??'',!!s.map);
   });
   if(s.feedback){
    node('aside',(s.feedback.ok?'Đúng · ':'Cùng chữa · ')+s.feedback.answer+' — '+s.feedback.why,main);
    lead(s.feedback.ok?'Tiếp tục':'Đã hiểu, tiếp tục',()=>submit('next'));
   }else{
    const check=lead(s.pending?'Xem kết quả câu tiếp theo':'Kiểm tra',()=>{
     const empty=fields.find(x=>x&&!x.value.trim());
     if(empty){
      if(empty.promptChoice)return empty.promptChoice();
      empty.setAttribute('aria-invalid','true');empty.setCustomValidity('Điền câu này rồi kiểm tra nhé.');empty.focus();empty.reportValidity();
      empty.addEventListener('input',()=>{empty.removeAttribute('aria-invalid');empty.setCustomValidity('')},{once:true});
      return;
     }
     submit('check',s.pending?{}:s.batch?{values:fields.map(x=>x.value)}:{value:fields[0].value});
    });
    check.disabled=s.listening&&!s.heard;check.dataset.needsAudio='';
    if(fields.length===1&&secondTry67(s)){
     const field=fields[0],choice=field.type==='hidden';
     const retry=choice?'Chọn lại theo gợi ý rồi bấm Kiểm tra.':'Sửa phần chưa đúng theo gợi ý rồi bấm Kiểm tra.';
     const note=node('p',null);
     node('strong','Em đã thử sai 2 lần.',note);
     note.append(' ');
     node('strong',retry,note);
     note.append(' Nếu vẫn chưa đúng, em sẽ được xem lời giải.');
     note.id='retry-step';
     note.setAttribute('role','status');
     main.insertBefore(note,check);
     for(const control of choice?[...main.querySelectorAll('[data-choice]'),check]:[field,check]){
      control.setAttribute('aria-describedby',note.id);
     }
     // Long transcripts can put both the field and the explanation below the fold.
     const gap=check.getBoundingClientRect().bottom+12-modal.getBoundingClientRect().bottom;
     if(gap>0)modal.scrollTop+=gap;
    }
    if(check.disabled)node('span',' · Nghe hết đoạn để mở',check).dataset.audioReason='';
   }
  }
  render();
 });
}

let clear=()=>{};
const normGloss=s=>s.replace(/[‘’]/gu,"'").replace(/[“”]/gu,'"').replace(/[\s\u00a0]+/gu,' ');
// Position is relative to the approved excerpt, never a global word match.
export function glossSpans(raw,rows){
 const t=normGloss(raw),hits=[];
 for(const a of rows){
  const excerpt=normGloss(a.excerpt),i=t.indexOf(excerpt);
  if(i<0||i!==t.lastIndexOf(excerpt)||!a.word||!Number.isInteger(a.at)||a.at<0)continue;
  const word=normGloss(a.word),lo=i+normGloss(a.excerpt.slice(0,a.at)).length,hi=lo+word.length;
  if(hi<=i+excerpt.length&&t.slice(lo,hi).toLowerCase()===word.toLowerCase())hits.push({a,lo,hi});
 }
 return hits.filter(x=>!hits.some(y=>y!==x&&x.lo<y.hi&&y.lo<x.hi));
}
export function bindGloss(rows,live,onLookup=()=>{}){
 clear();
 if(!rows?.length)return;
 const docs=new Set(),disposers=[];
 function attach(doc){
  if(!doc?.body||docs.has(doc)||!live())return;
  docs.add(doc);
  const win=doc.defaultView,controller=new win.AbortController();
  const card=doc.createElement('aside');card.setAttribute('role','status');
  card.setAttribute('data-k67-gloss','');card.hidden=true;doc.body.append(card);
  card.style.cssText='position:fixed;z-index:2147483000;box-sizing:border-box;max-width:min(92vw,390px);max-height:45dvh;overflow:auto;background:#15364a;color:white;border-radius:10px;padding:12px 14px;font:16px/1.5 system-ui;box-shadow:0 5px 18px #00152b30';
  const signal=controller.signal;
  const para='p,[data-paragraph],.passage-text,.paragraph-text,.passage-block,.cbt-passage-paragraph,article.paragraph,[data-annotation-root-key]';
  const blocked='button,label,input,textarea,[contenteditable=true],dialog,.question,#question-scroll,[data-k67-gloss]';
  const reading='#passage-scroll,#pane-passage,#passage>.pane-scroll';
  const toolbar='#readingView .cbt-toolbar-controls,#passage>.pane-header,#pane-passage>.pane-heading';
  const tool=doc.createElement('button');
  tool.type='button';tool.textContent='Tra nghĩa';tool.setAttribute('data-k67-lookup','');
  tool.setAttribute('aria-expanded','false');
  tool.style.cssText='box-sizing:border-box;border:1px solid #326387;white-space:nowrap;border-radius:8px;color:#133a58;background:#eff8ff;cursor:pointer;min-height:40px;padding:6px 10px;font:600 14px/1.25 system-ui;flex:none';
  const style='color:white;background:transparent;border:1px solid #fff9;border-radius:7px;padding:7px 10px;min-height:40px;cursor:pointer;font:inherit';
  function mount(){
   if(tool.isConnected||!live())return;
   const host=doc.querySelector(toolbar);
   if(host)host.insertBefore(tool,host.querySelector(':scope > nav.jump-group,:scope > nav.pane-jumps,:scope > .cbt-text-size'));
  }
  const observer=new win.MutationObserver(mount);
  observer.observe(doc.body,{childList:true,subtree:true});mount();
  function hide(restore=false){
   card.hidden=true;
   if(restore&&tool.getAttribute('aria-expanded')==='true')tool.focus({preventScroll:true});
   tool.setAttribute('aria-expanded','false');
  }
  function place(x,y){
   card.hidden=false;
   card.style.left=Math.max(5,Math.min(win.innerWidth-card.offsetWidth-7,x||8))+'px';
   card.style.top=(y+card.offsetHeight+12<win.innerHeight?y+6:Math.max(4,y-card.offsetHeight-42))+'px';
   card.scrollTop=0;
  }
  function show(a,x,y,menu){
   card.replaceChildren();
   node('strong',a.word+' · ',card);node('span',a.meaning,card);
   const close=action(card,'Đóng',()=>hide(true));
   close.style.cssText=style+';margin-left:10px';
   place(x,y);
   if(menu)close.focus({preventScroll:true});
   try{onLookup(rows.indexOf(a))}catch{}
  }
  // Walk text nodes without inserting spans into the annotated passage.
  function wordRange(p,lo,hi){
   const raw=p.textContent;
   let from=0,to=0,n=0;
   for(const m of raw.matchAll(/\s+|\S/g)){
    if(n===lo)from=m.index;
    if(++n===hi){to=m.index+m[0].length;break}
   }
   if(to<=from)return;
   const walker=doc.createTreeWalker(p,win.NodeFilter.SHOW_TEXT),range=doc.createRange();
   let at=0;
   for(let t=walker.nextNode();t;t=walker.nextNode()){
    const next=at+t.length;
    if(from>=at&&from<next)range.setStart(t,from-at);
    if(to<=next){range.setEnd(t,to-at);return range}
    at=next;
   }
  }
  function visible(p,{a,lo,hi}){
   if(!p.isConnected||!p.closest(reading)||p.closest(blocked))return;
   const r=wordRange(p,lo,hi);
   if(!r||normGloss(r.toString()).toLowerCase()!==normGloss(a.word).toLowerCase())return;
   const boxes=Array.from(r.getClientRects()).filter(b=>b.width&&b.height);
   for(const b of boxes){
    if(b.left<0||b.right>win.innerWidth||b.top<0||b.bottom>win.innerHeight)return;
    for(const x of [b.left+1,b.right-1]){
     const el=doc.elementFromPoint(x,(b.top+b.bottom)/2);
     if(!el||el.closest(para)!==p||el.closest(blocked))return;
    }
   }
   return boxes[0];
  }
  function choices(){
   const items=new Map(),ambiguous=new Set();
   for(const p of doc.querySelectorAll(para)){
    if(!p.closest(reading)||p.closest(blocked)||!p.getClientRects().length)continue;
    for(const hit of glossSpans(p.textContent,rows)){
     if(!visible(p,hit))continue;
     if(items.has(hit.a))ambiguous.add(hit.a);
     items.set(hit.a,p);
    }
   }
   for(const key of ambiguous)items.delete(key);
   return items;
  }
  function pick(){
   if(tool.getAttribute('aria-expanded')==='true'){hide(true);return}
   hide();
   if(!live())return;
   const items=choices(),r=tool.getBoundingClientRect();
   tool.setAttribute('aria-expanded','true');card.replaceChildren();
   node('strong',items.size?'Chọn từ ở phần đang đọc':'Chưa thấy từ có chú giải',card);
   const list=node('div',null,card);
   list.style.cssText='display:flex;flex-wrap:wrap;gap:7px;margin-top:7px';
   if(!items.size)node('span','Cuộn bài đọc rồi chọn Tra nghĩa để xem các từ ở đoạn khác.',list);
   for(const [a,p] of items){
    const b=action(list,a.word,()=>{
     hide();
     if(!live()||choices().get(a)!==p)return;
     const hit=glossSpans(p.textContent,rows).find(h=>h.a===a);
     const box=hit&&visible(p,hit);
     if(!box)return;
     tool.setAttribute('aria-expanded','true');
     show(a,box.left,box.bottom,true);
    });
    b.style.cssText=style;
   }
   action(list,'Đóng',()=>hide(true)).style.cssText=style+';border-color:transparent;text-decoration:underline';
   place(r.left,r.bottom);
   list.querySelector('button').focus({preventScroll:true});
  }
  tool.addEventListener('click',pick,{signal});
  function inspect(e){
   if(e.composedPath().includes(card)||e.composedPath().includes(tool))return;
   hide();
   if(!live())return;
   const sel=win.getSelection(),byKey=e.type==='keyup';
   const pos=byKey?null:doc.caretPositionFromPoint?.(e.clientX,e.clientY);
   const r=byKey?(sel?.rangeCount?sel.getRangeAt(0):null):pos||doc.caretRangeFromPoint?.(e.clientX,e.clientY);
   const start=pos?.offsetNode||r?.startContainer;
   if(!start||start.nodeType!==3)return;
   const p=start.parentElement?.closest(para);
   if(!p?.closest(reading)||p.closest(blocked)||start.parentElement.closest(blocked))return;
   const rng=doc.createRange();rng.selectNodeContents(p);rng.setEnd(start,pos?.offset??r.startOffset);
   const point=normGloss(rng.toString()).length;
   const hit=glossSpans(p.textContent,rows).find(h=>point>=h.lo&&point<h.hi);
   if(!hit)return;
   rng.collapse(false);
   show(hit.a,e.clientX,byKey?rng.getBoundingClientRect().bottom:e.clientY+8,false);
  }
  doc.addEventListener('click',inspect,{signal});
  doc.addEventListener('keyup',e=>{
   if(e.key==='Escape')hide(true);
   else if(e.key==='Enter')inspect(e);
   else if(!card.contains(e.target)&&e.target!==tool)hide();
  },{signal});
  doc.addEventListener('scroll',e=>{if(!card.contains(e.target))hide()},{capture:true,passive:true,signal});
  disposers.push(()=>{observer.disconnect();controller.abort();tool.remove();card.remove()});
 }
 function bindFrame(frame){
  if(frame?.tagName!=='IFRAME')return;
  const url=new URL(frame.src,location.href);
  if(url.origin!==location.origin||!/(?:\/next|\/sc3-v2)\/index\.html$/.test(url.pathname))return;
  attach(frame.contentDocument);
 }
 const onFrame=e=>bindFrame(e.target);
 document.addEventListener('load',onFrame,true);
 attach(document);
 document.querySelectorAll('iframe').forEach(bindFrame);
 const id=setInterval(()=>{if(!live())dispose()},300);
 function dispose(){document.removeEventListener('load',onFrame,true);clearInterval(id);disposers.splice(0).forEach(fn=>fn());docs.clear()}
 clear=dispose;
}
