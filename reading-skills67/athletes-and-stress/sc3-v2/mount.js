'use strict';
window.ReadingNativeUi=(()=>{
 let base='',client,active=false;
 async function call(path,data,context){
  if(!active||! /^(state|draft|check|submit|attempt\/[0-9a-f-]{36})$/.test(path))throw Error('DENIED');
  const url=base+'/'+path+(context?'?context='+encodeURIComponent(context):'');
  const r=await fetch(url,{method:data?path==='draft'?'PUT':'POST':'GET',credentials:'include',
   signal:AbortSignal.timeout(15000),cache:'no-store',
   headers:{'Content-Type':'application/json',...window.Reading67Access?.headers},
   body:data?JSON.stringify(data):undefined});
  if(!r.ok)throw Error((await r.json().catch(()=>({}))).error||'DENIED');
  const response=await r.json();
  if(path==='state'&&response.version!=='athletes-and-stress-20261030-v1-sc3')throw Error('DENIED');
  return response;
 }
 async function mount(loaded){
  if(!loaded.content?.sc3)return false;
  if(loaded.restored||loaded.draft?.revision||loaded.history?.length){
   document.body.textContent='Có bản cũ cần đối chiếu. Giữ trang này và báo giáo viên để bảo toàn nháp.';return true;
  }
  client=window.ReadingServerClient;
  base=window.READING67_API_BASE+(loaded.teacher?window.Reading67Access.teacherPath:'')+'/sc3';
  active=true;
  const frame=document.createElement('iframe');
  frame.title='Athletes and stress · Sentence Completion';
  frame.src='./sc3-v2/index.html';
  frame.style.cssText='position:fixed;inset:0;width:100%;height:100%;border:0;background:white;z-index:1000';
  // The authenticated shell keeps ownership of its notices and save listeners.
  for(const el of document.body.children){el.hidden=true;el.inert=true}
  if(loaded.teacher){
   // Keep the teacher's summary and the workspace in one viewport, without covering any controls.
   const panel=document.createElement('div');
   panel.style.cssText='position:fixed;inset:0;z-index:1000;display:flex;flex-direction:column;background:white';
   const note=document.createElement('aside');
   note.setAttribute('role','note');
   note.style.cssText='flex:none;max-height:30%;overflow:auto;padding:8px 14px;color:#163d46;background:#edf7f5;border-left:4px solid #166157;line-height:1.45;font-size:14px;overflow-wrap:anywhere';
   note.textContent=loaded.supportReport67?'Ôn trước bài · '+loaded.supportReport67:'Chưa có dữ liệu ôn trước cho lượt này.';
   frame.style.cssText='width:100%;flex:1 1 0%;min-height:0;border:0;background:white';
   panel.append(note,frame);
   document.body.append(panel);
  }else{
   document.body.append(frame);
  }
  return true;
 }
 return {call,mount,leave:async()=>{await client.changeIdentity();active=false;location.reload()}};
})();