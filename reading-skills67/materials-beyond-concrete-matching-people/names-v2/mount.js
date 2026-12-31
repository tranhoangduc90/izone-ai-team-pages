'use strict';
// Trang cũ lo đăng nhập. Tệp này chỉ mở giao diện mới khi máy chủ báo học viên thuộc bản mới.
window.ReadingNativeUi=(()=>{
 const version='concrete-matching-people-20261228-mn2';
 let base='',client,active=false,name='';
 async function call(path,data,context){
  if(!active||!/^(state|progress|draft|mark|unmark|check|submit|reset)$/.test(path))throw Object.assign(Error('DENIED'),{status:403});
  const r=await fetch(base+'/'+path+(context?'?context='+encodeURIComponent(context):''),{
   method:data?path==='draft'?'PUT':'POST':'GET',credentials:'include',signal:AbortSignal.timeout(15000),cache:'no-store',
   headers:{'Content-Type':'application/json',...window.Reading67Access?.headers},body:data?JSON.stringify(data):undefined});
  const value=await r.json().catch(()=>null);
  if(!r.ok||!value)throw Object.assign(Error(value?.error||'NETWORK'),{status:value?r.status:0});
  if(path==='state'&&value.version!==version)throw Object.assign(Error('LESSON_VERSION_CHANGED'),{status:409});
  return value;
 }
 async function mount(loaded){
  if(!loaded.content?.mn2)return false;
  if(!loaded.teacher&&(loaded.restored||loaded.draft?.revision||loaded.history?.length)){
   document.body.textContent='Có bản cũ cần đối chiếu. Giữ trang này và báo giáo viên để bảo toàn nháp.';return true;
  }
  client=window.ReadingServerClient;
  base=window.READING67_API_BASE+(loaded.teacher?window.Reading67Access.teacherPath:'')+'/mn2';
  active=true;name=loaded.identity?.name||'';
  const frame=document.createElement('iframe');
  frame.title='Matching Names · Reading 67';
  frame.src='./names-v2/index.html';
  frame.style.cssText='position:fixed;inset:0;width:100%;height:100%;border:0;background:white;z-index:1000';
  document.body.replaceChildren(frame);
  return true;
 }
 return {call,mount,get name(){return window.Reading67Access?.person?.name||name},leave:async()=>{await client.changeIdentity();active=false;location.reload()}};
})();
