'use strict';
window.scRemote=(()=>{
 let version,token,revision,cache,dirty,timer,pending,writing,teacher,busy=false;
 const uid=()=>crypto.randomUUID();
 const bridge=window.parent.ReadingNativeUi;
 let context,limitMessage='';
 async function api(path,data){return bridge.call(path,data,context)}
 function placeWarning(){
  const box=$('#warning');
  if(!box)return;
  box.toggleAttribute('data-draft-limit',!!limitMessage);
  if(box.textContent!==warning)box.textContent=warning;
 }
 function report(e){
  limitMessage=e?.message==='SC3_NOTE_LIMIT'
   ? 'Chưa lưu lên máy chủ. Tối đa 500 dấu và ghi chú. Hãy bỏ bớt dấu không cần để tự lưu lại.'
   : e?.message==='DRAFT_TOO_LARGE'
   ? 'Chưa lưu lên máy chủ. Nháp vượt 256.000 byte. Hãy rút ngắn ghi chú hoặc câu trả lời để tự lưu lại.'
   : '';
  warning=limitMessage||(e?({LESSON_VERSION_CHANGED:'Phiên bản bài đã đổi. Giữ nguyên trang này và báo giáo viên để đối chiếu nháp.',DRAFT_REVISION_CONFLICT:'Tab khác đã lưu bài. Sao chép phần vừa sửa trước khi mở lại.',NO_CHANGE:'Hãy thay đổi câu trả lời trước khi nộp lại.',DENIED:'Phiên đã hết hạn. Vui lòng vào lại.',WAITING:'Đang chấm lượt trước.',CHECK_REQUIRED:'Hãy Check rồi tiếp tục từng câu.'}[e.message]||'Mất kết nối hoặc chưa lưu được. Giữ trang mở và thử lại.'):'');
  placeWarning();
  if(deck?.editing&&modal.querySelector('.rc-save'))updateCorrection();
 }
 function retain(){
  if(dirty||pending)localStorage.setItem(cache,JSON.stringify({revision,dirty,pending}));
  else localStorage.removeItem(cache)
 }
 // The SC3 route accepts 500 notes. The shared JSON parser caps the whole draft at 250 KiB.
 function validateDraft(next){
  if(next.notes.length>500)throw Error('SC3_NOTE_LIMIT');
  if(new TextEncoder().encode(JSON.stringify(next)).length>250*1024)throw Error('DRAFT_TOO_LARGE');
  return next;
 }
 function save(){
  if(teacher||view)return true;
  try{
   dirty=structuredClone({fields:record.fields,notes:record.notes,flags:record.flags,step,
    read:Object.entries(record.checks||{}).filter(([,v])=>v.ready&&!v.readingFeedback).map(([q])=>q)});
   retain();clearTimeout(timer);timer=setTimeout(()=>flush().catch(report),320);return true
  }catch(e){report(e);return false}
 }
 // Object order can change in storage. Array order and all saved values still matter.
 function sameValue(a,b){
  if(a===b)return true;
  if(!a||!b||typeof a!=='object'||typeof b!=='object'||Array.isArray(a)!==Array.isArray(b))return false;
  const keys=Object.keys(a);
  return keys.length===Object.keys(b).length&&keys.every(k=>Object.hasOwn(b,k)&&sameValue(a[k],b[k]));
 }
 function sameDraft(a,b){
  return ['fields','flags','notes','step'].every(k=>sameValue(a[k],b[k]));
 }
 async function flush(restoreInto){
  clearTimeout(timer);
  if(writing)await writing;
  if(!dirty&&!pending)return;
  writing=(async()=>{
   while(dirty||pending){
    if(!pending){pending=validateDraft({...dirty,version,mutationId:uid(),baseRevision:revision});dirty=null;retain()}
    const retained=restoreInto?localStorage.getItem(cache):null;
    let result;
    try{result=await api('draft',pending)}
    catch(e){
     // Definitive rejections precede persistence. Keep the ID for every uncertain outcome.
     if(e.message!=='ANNOTATIONS'&&e.message!=='DRAFT_TOO_LARGE')throw e;
     const newer=dirty;
     dirty??=pending;pending=null;retain();
     if(newer)continue;
     throw e;
    }
    const sent=pending;
    revision=result.revision;pending=null;
    if(restoreInto){
     // Keep the original receipt on disk until a matching state is available.
     const saved=await api('state');
     if(saved.context!==context||saved.version!==version||saved.teacher||saved.revision!==revision||!sameDraft(sent,saved))throw Error('RESTORE');
     Object.assign(restoreInto,saved);
     if(localStorage.getItem(cache)===retained)localStorage.removeItem(cache);
    }else retain();
   }
   report()
  })();
  try{await writing}finally{writing=null}
 }
 window.addEventListener('online',()=>flush().catch(report));
 const format=(a,i)=>({...a,no:i+1,time:new Date(a.at).toLocaleString('vi-VN')});
 async function enter(){
  const d=await api('state');
  context=d.context;teacher=d.teacher;version=d.version;revision=d.revision;
  cache='sc:'+version+':'+context;
  pending=dirty=null;
  if(!teacher){
   const resume=false,oldKey='';
   const copy=JSON.parse(localStorage.getItem(cache)||'null'),restoreOld=false;
   if(copy){
    const backup=copy.dirty||copy.pending;
    const conflict=restoreOld?copy.revision!==d.previousRevision||d.revision!==1:copy.revision!==revision;
    const same=sameDraft(backup,d);
    let use=!same;
    if(conflict&&!same){
     localStorage.setItem(cache+':conflict:'+uid(),JSON.stringify({local:backup,server:{fields:d.fields,notes:d.notes,flags:d.flags,step:d.step}}));
     use=confirm('Có hai bản nháp khác nhau. Cả hai đã được sao lưu trên máy. Bấm OK để dùng bản trên máy thay cho nháp máy chủ, hoặc Hủy để giữ bản máy chủ.');
    }
    if(use){
     dirty=backup;pending=null;
     try{
      // Only the unchanged, unacknowledged request can use its previous receipt ID.
      if(!conflict&&!copy.dirty&&backup.version===version&&backup.baseRevision===revision&&backup.mutationId){
       pending=validateDraft(backup);dirty=null;
      }
      retain();
      await flush(d);
     }catch(e){
      if(!dirty||!['SC3_NOTE_LIMIT','DRAFT_TOO_LARGE','ANNOTATIONS'].includes(e.message))throw e;
      // Keep the server context, revision and history. Do not carry checks onto unsaved answers.
      const {fields,notes,flags,step}=dirty;
      Object.assign(d,{fields,notes,flags,step,checks:{}});
      report(e);
     }
    }else localStorage.removeItem(cache);

   }
  }
  const oldHistory=d.previousHistory.map(a=>({...a,old:true,original:a.fields,fields:mergePrediction(a.fields)}));
  d.history=[...oldHistory,...d.history].map(format);return d

 }
 async function run(fn,stillOpen=()=>true){
  if(busy)return;
  busy=true;app.inert=true;modal.inert=true;
  try{await flush();await fn();report()}catch(e){if(stillOpen())modal.close();report(e)}
  finally{busy=false;app.inert=false;modal.inert=false}
 }
 async function check(){
  await run(async()=>{
   const d=await api('check',{question:tab,baseRevision:revision,mutationId:uid()});
   revision=d.revision;record.checks=d.checks;update();
   $('.kw-feedback')?.closest('.sc-field')?.scrollIntoView({block:'start'})
  })
 }
 let waiting, activeWait, activeToken;
 async function submit(){
  if(busy)return;
  const owner=record;
  waiting??=window.readingGradeDialog(modal,
   title=>showDialog(title,'<div class="reading-grade-wait"></div>'),
   ()=>record.history.at(-1),()=>{});
  deck=null;
  const token=waiting.start(); activeToken=token;
  await run(async()=>{
   const key=cache+':submit:'+revision;
   const requestId=localStorage.getItem(key)||uid();localStorage.setItem(key,requestId);
   let a=await api('submit',{revision,requestId});
   if(record!==owner)return;
   localStorage.removeItem(key);
   const history=record.history;
   if(history.at(-1)?.attemptId!==a.attemptId)history.push(format(a,history.length));
   work();app.inert=false;modal.inert=false;
   waiting.received(token,history.at(-1));
   activeWait=a.attemptId;
   try{await show(history.length-1,()=>waiting.visible(activeToken))}
   finally{activeWait=null}
  },()=>waiting.visible(activeToken))
 }
 async function show(i,visible){
  const owner=record;let a=owner.history[i];
  if(!visible&&activeWait&&a.attemptId===activeWait&&!a.cards){
   activeToken=waiting.start();
   waiting.received(activeToken,a);
   return;
  }
  if(a.docs&&!a.old){
   const next=format(await api('attempt/'+a.attemptId),i);
   if(owner!==record||next.attemptId!==a.attemptId)return;
   a=next;owner.history[i]=a;
  }
  for(let j=0;j<95&&!a.cards&&['queued','processing'].includes(a.status);j++){
   if(owner!==record)return;
   if(!j&&!visible){
    showDialog('Đang chấm bài','<div class="reading-grade-wait" role="status">Chấm xong, phần chữa bài sẽ tự mở tại đây.</div>');
    const marker=modal.querySelector('.reading-grade-wait');
    visible=()=>modal.open&&modal.contains(marker);
   }
   await new Promise(r=>setTimeout(r,j<8?400:1500));
   if(owner!==record)return;
   const next=format(await api('attempt/'+a.attemptId),i);
   if(owner!==record||a.attemptId!==next.attemptId)return;
   a=next;owner.history[i]=a;
  }
  if(visible&&!visible()){update();return}
  if(!a.cards&&a.score==null){
   const next=a.nextUpdate?' Lần cập nhật tiếp theo trước '+new Date(a.nextUpdate).toLocaleString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh'})+' (giờ Việt Nam).':'';
   const feedback=a.reviewPending?'Một phần đang được kiểm tra thêm.':'Bài đang được chấm.';
   return showDialog('Lượt '+a.no,'<p role="status">Đã nhận bài. '+feedback+' Em không cần nộp lại.'+next+' Xem lại trong Lịch sử.</p>');
  }
  if(!a.cards)return showDialog('Lượt '+a.no,'<p>'+a.score+'/4 đáp án đúng · '+(['queued','processing'].includes(a.status)?'Đang chấm.':'Phần nhận xét cần kiểm tra.')+' Xem lại trong Lịch sử.</p>');
  update();feedback(i)
 }
 return {enter,save,check,submit,show,report,placeWarning,leave:()=>run(()=>bridge.leave()),get teacher(){return teacher}}
})();
