'use strict';
// Mọi lần ghi đi lần lượt qua một hàng. Nháp chưa gửi được giữ trên máy này,
// kèm mã biên nhận, nên gửi lại sau khi rớt mạng không ghi hai lần.
window.namesRemote=(()=>{
 const bridge=window.parent.ReadingNativeUi,uid=()=>crypto.randomUUID(),sleep=ms=>new Promise(r=>setTimeout(r,ms));
 let context='',version='',revision=0,runNo=1,cache='',dirty=null,pending=null,unsure=null,timer,chain=Promise.resolve(),on={};
 const sure=e=>e.status>=400&&e.status<500&&e.status!==429;
 async function api(path,data){
  for(let i=0;;i++){
   try{return await bridge.call(path,data,context)}
   catch(e){if(sure(e)||i>=2)throw e;await sleep(500*(i+1))}
  }
 }
 function retain(){
  try{
   if(dirty||pending)localStorage.setItem(cache,JSON.stringify({revision,runNo,dirty,pending}));
   else localStorage.removeItem(cache);
   return true;
  }catch{return false}
 }
 // Lỗi của một lượt không được chặn lượt sau.
 function line(fn){const run=chain.then(fn,fn);chain=run.catch(()=>{});return run}
 function accept(s){revision=s.draft.revision;runNo=s.draft.runNo;on.state?.(s);return s}
 async function settle(){
  if(!unsure)return;
  const {path,body}=unsure;
  try{const s=await api(path,body);unsure=null;accept(s)}
  catch(e){if(sure(e))unsure=null;if(e.message!=='NAME_NOT_MATCHED')throw e}
 }
 async function push(){
  clearTimeout(timer);await settle();
  while(dirty||pending){
   if(!pending){pending={...dirty,version,baseRevision:revision,mutationId:uid()};dirty=null;retain()}
   let s;
   try{s=await api('draft',pending)}
   catch(e){if(sure(e)){dirty??=strip(pending);pending=null;retain()}throw e}
   pending=null;accept(s);retain();
  }
  on.saved?.(null);
 }
 const strip=({version:_v,baseRevision:_b,mutationId:_m,...draft})=>draft;
 function background(){line(push).catch(e=>{on.saved?.(e);if(!sure(e)){clearTimeout(timer);timer=setTimeout(background,8000)}})}
 addEventListener('online',()=>{if(dirty||pending||unsure)background()});
 return {
  get name(){return bridge.name},leave:()=>bridge.leave(),
  get unsaved(){return !!(dirty||pending)},
  async open(handlers){
   on=handlers;const s=await api('state');context=s.context;version=s.version;revision=s.draft.revision;runNo=s.draft.runNo;cache='mn2:'+version+':'+context;
   let copy=null;if(!s.teacher)try{copy=JSON.parse(localStorage.getItem(cache)||'null')}catch{}
   const local=copy&&(copy.dirty||(copy.pending&&strip(copy.pending)));
   return {state:s,local,fits:!!copy&&copy.revision===revision&&copy.runNo===runNo,copy};
  },
  resume(copy){dirty=copy.dirty;pending=copy.pending;retain();background()},
  drop(){dirty=pending=null;clearTimeout(timer);try{localStorage.removeItem(cache)}catch{}},
  backup(value){try{localStorage.setItem(cache+':doi-chieu',JSON.stringify({at:new Date().toISOString(),...value}))}catch{}},
  save(draft){dirty=draft;const kept=retain();clearTimeout(timer);timer=setTimeout(background,600);return kept},
  flush:()=>line(push),
  // Tab khác đã lưu trước: học viên chọn bản nào, bản kia vẫn được giữ trên máy.
  reload:()=>line(async()=>{clearTimeout(timer);const s=await api('state');pending=dirty=unsure=null;accept(s);retain()}),
  keep:draft=>line(async()=>{clearTimeout(timer);const s=await api('state');pending=unsure=null;dirty=draft;accept(s);retain();await push()}),
  write:(path,body)=>line(async()=>{
   await push();unsure={path,body:{...body,baseRevision:revision,mutationId:uid()}};
   try{const s=await api(path,unsure.body);unsure=null;return accept(s)}catch(e){if(sure(e))unsure=null;throw e}
  }),
  check:group=>line(async()=>{await push();return accept(await api('check',{group,revision,requestId:uid()}))}),
  submit:()=>line(async()=>{
   await push();const key=cache+':nop:'+revision;let requestId;
   try{requestId=localStorage.getItem(key)}catch{}
   requestId||=uid();try{localStorage.setItem(key,requestId)}catch{}
   try{const s=await api('submit',{revision,requestId});try{localStorage.removeItem(key)}catch{}return accept(s)}
   catch(e){if(sure(e))try{localStorage.removeItem(key)}catch{}throw e}
  }),
  progress:()=>bridge.call('progress',null,context)
 };
})();
