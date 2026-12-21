'use strict';
window.scRemote=(()=>{
 let version,token,revision,cache,dirty,timer,pending,writing,teacher,busy=false;
 const uid=()=>crypto.randomUUID();
 const bridge=window.parent.ReadingNativeUi;
 let context;
 async function api(path,data){return bridge.call(path,data,context)}
 function report(e){
  warning=e?({LESSON_VERSION_CHANGED:'Phiên bản bài đã đổi. Giữ nguyên trang này và báo giáo viên để đối chiếu nháp.',DRAFT_REVISION_CONFLICT:'Tab khác đã lưu bài. Sao chép phần vừa sửa trước khi mở lại.',NO_CHANGE:'Hãy thay đổi câu trả lời trước khi nộp lại.',DENIED:'Phiên đã hết hạn. Vui lòng vào lại.',WAITING:'Đang chấm lượt trước.',CHECK_REQUIRED:'Hãy Check rồi tiếp tục từng câu.'}[e.message]||'Mất kết nối hoặc chưa lưu được. Giữ trang mở và thử lại.'):'';
  if($('#warning'))$('#warning').textContent=warning;
  if(deck?.editing&&modal.querySelector('.rc-save'))updateCorrection();
 }
 function retain(){
  if(dirty||pending)localStorage.setItem(cache,JSON.stringify({revision,dirty,pending}));
  else localStorage.removeItem(cache)
 }
 function save(){
  if(teacher||view)return true;
  try{
   dirty=structuredClone({fields:record.fields,notes:record.notes,flags:record.flags,step,
    read:Object.entries(record.checks||{}).filter(([,v])=>v.ready&&!v.readingFeedback).map(([q])=>q)});
   retain();clearTimeout(timer);timer=setTimeout(()=>flush().catch(report),320);return true
  }catch(e){report(e);return false}
 }
 async function flush(){
  clearTimeout(timer);
  if(writing)await writing;
  if(!dirty&&!pending)return;
  writing=(async()=>{
   while(dirty||pending){
    if(!pending){pending={...dirty,version,mutationId:uid(),baseRevision:revision};dirty=null;retain()}
    const result=await api('draft',pending);
    revision=result.revision;pending=null;retain();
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
    const same=['fields','flags','notes','step'].every(k=>JSON.stringify(backup[k])===JSON.stringify(d[k]));
    let use=!same;
    if(conflict&&!same){
     localStorage.setItem(cache+':conflict:'+uid(),JSON.stringify({local:backup,server:{fields:d.fields,notes:d.notes,flags:d.flags,step:d.step}}));
     use=confirm('Có hai bản nháp khác nhau. Cả hai đã được sao lưu trên máy. Bấm OK để dùng bản trên máy thay cho nháp máy chủ, hoặc Hủy để giữ bản máy chủ.');
    }
    if(use){
     dirty=backup;pending=null;retain();
     await flush();
     const saved=await api('state');
     if(saved.revision!==revision||Object.keys(backup.fields).some(k=>saved.fields[k]!==backup.fields[k]))throw Error('RESTORE');
     Object.assign(d,saved);
    }else localStorage.removeItem(cache);

   }
  }
  const oldHistory=d.previousHistory.map(a=>({...a,old:true,original:a.fields,fields:mergePrediction(a.fields)}));
  d.history=[...oldHistory,...d.history].map(format);return d

 }
 async function run(fn){
  if(busy)return;
  busy=true;app.inert=true;modal.inert=true;
  try{await flush();await fn();report()}catch(e){modal.close();report(e)}
  finally{busy=false;app.inert=false;modal.inert=false}
 }
 async function check(){
  await run(async()=>{
   const d=await api('check',{question:tab,baseRevision:revision,mutationId:uid()});
   revision=d.revision;record.checks=d.checks;update();
   $('.kw-feedback')?.closest('.sc-field')?.scrollIntoView({block:'start'})
  })
 }
 async function submit(){
  await run(async()=>{
   const key=cache+':submit:'+revision;
   const requestId=localStorage.getItem(key)||uid();localStorage.setItem(key,requestId);
   let a=await api('submit',{revision,requestId});
   modal.close();localStorage.removeItem(key);
   const history=record.history;
   if(history.at(-1)?.attemptId!==a.attemptId)history.push(format(a,history.length));
   work();app.inert=false;modal.inert=false;await show(history.length-1)
  })
 }
 async function show(i){
  const owner=record;let a=owner.history[i];
  if(a.docs&&!a.old){a=format(await api('attempt/'+a.attemptId),i);if(owner!==record)return;owner.history[i]=a}
  for(let j=0;j<95&&!a.cards&&['queued','processing'].includes(a.status);j++){
   if(owner!==record)return;
   if(!j)showDialog('Đã nhận bài','<p>'+a.score+'/4 đáp án đúng · Đang chấm phương pháp…</p>');
   await new Promise(r=>setTimeout(r,j<8?400:1500));
   if(!modal.open||owner!==record||!modal.textContent.includes('Đang chấm phương pháp'))return;
   a=format(await api('attempt/'+a.attemptId),i);owner.history[i]=a;
  }
  if(!a.cards)return showDialog('Lượt '+a.no,'<p>'+a.score+'/4 đáp án đúng · '+(['queued','processing'].includes(a.status)?'Đang chấm.':'Phần nhận xét cần kiểm tra.')+' Xem lại trong Lịch sử.</p>');
  update();feedback(i)
 }
 return {enter,save,check,submit,show,report,leave:()=>run(()=>bridge.leave()),get teacher(){return teacher}}
})();