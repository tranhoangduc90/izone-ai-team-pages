import {nameFields} from '../../shared/verified-name-picker.mjs?v=20261217-1';
if (window.top === window) {
  const caret = document.createElement('script');
  caret.dataset.handout9Caret = '';
  caret.src = new URL('../../shared/learner-field-view.js?v=2', import.meta.url).href;
  document.head.append(caret);
}
const base='https://ducizone.ddns.net/homework-writing67-api/api';
const card=document.getElementById('lesson-access'),root=document.getElementById('lesson-access-body');
const style=document.createElement('link');
style.rel='stylesheet';style.href=new URL('../../homework-writing/workspace.css',import.meta.url).href;
document.head.append(style);
card.hidden=false;document.getElementById('lesson-loading').hidden=true;
const status=document.createElement('p');
status.setAttribute('role','status');
const host=document.createElement('div');
const button=(label,action)=>{
  const node=document.createElement('button');
  node.type='button';node.className='primary';node.textContent=label;node.onclick=action;return node;
};
let epoch=0,scopeRead=0;
let capture,held,reviewing=false;
function pauseReview(){
  ++epoch;
  reviewing=false;
  host.replaceChildren();
  const saved=held.stored?'Có nháp trên thiết bị.':'Chữ mới chỉ còn trong thẻ này. Đừng tải lại hoặc đóng thẻ.';
  status.textContent='Phiên hết hạn hoặc quyền đã thay đổi. Đã dừng lưu. '+saved;
  root.replaceChildren(status,button('Xác minh trong thẻ này để chép chữ',()=>start(true).catch(retry)));
  card.hidden=false;
}
function revealLine(input,end){
  if(!input.isConnected||!Number.isInteger(end)||!input.clientWidth)return;
  const mirror=document.createElement('div'),marker=document.createElement('span');
  const css=getComputedStyle(input);
  for(const key of ['font','lineHeight','letterSpacing','wordSpacing','padding','wordBreak','overflowWrap','whiteSpace','tabSize','textIndent','direction'])
    mirror.style[key]=css[key];
  Object.assign(mirror.style,{position:'fixed',top:'0',left:'0',visibility:'hidden',
    boxSizing:'border-box',width:input.clientWidth+'px',pointerEvents:'none'});
  mirror.setAttribute('aria-hidden','true');
  marker.textContent='\u200b';
  mirror.append(input.value.slice(0,end),marker,input.value.slice(end));
  document.body.append(mirror);
  try{
    const rect=marker.getBoundingClientRect();
    input.scrollTop=rect.top-mirror.getBoundingClientRect().top+(rect.height-input.clientHeight)/2;
  }finally{mirror.remove();}
}
async function review(ticket,room,version,draft9){
  if(version!==epoch)return;
  const read=++scopeRead;
  const student=room.students[0].studentRef;
  if(held.owner!==draft9.lesson9Scope({activity:'lesson9',classRef:room.classRef,studentRef:student,ref:held.ref},student))
    throw Error('MISMATCH');
  reviewing=true;
  root.replaceChildren(status);
  status.textContent='Đang kiểm tra quyền xem phần chưa lưu…';
  let reply,data;
  try{
    reply=await fetch(base+'/access/handout9/editor/practice-scope',{
    credentials:'include',redirect:'error',cache:'no-store',signal:AbortSignal.timeout(12000),
    headers:{'X-HW-Access':'1',Authorization:'Bearer '+ticket}});
    data=await reply.json();
  }catch(error){
    if(version!==epoch||read!==scopeRead)return;
    throw error;
  }
  if(version!==epoch||read!==scopeRead)return;
  if(!reply.ok||data?.ok!==true||document.hidden||!held.owner||
    held.owner!==draft9.lesson9Scope(data.scope,student))throw Error('MISMATCH');
  const view=document.createElement('section');
  for(const [label,text] of held.fields){
    const line=document.createElement('label'),input=document.createElement('textarea');
    line.textContent=label;input.readOnly=true;input.value=text;input.rows=3;
    line.append(input);view.append(line);
  }
  status.textContent='Chỉ xem và chép chữ cần giữ. Trang này không gửi hay lưu bài. Chép xong, mở bài ở thẻ mới.';
  root.replaceChildren(status,button('Ẩn phần chưa lưu',pauseReview),view);
  status.scrollIntoView?.({block:'start'});
  const end=held.fields[0]?.[2];
  if(Number.isInteger(end)){
    const reveal=()=>{
      if(read!==scopeRead)return;
      if(version===epoch&&reviewing&&!document.hidden)revealLine(root.querySelector('textarea'),end);
    };
    reveal();
    const initial=root.querySelector('textarea')?.scrollTop;
    document.fonts?.ready?.then(()=>{
      if(version!==epoch||!reviewing||document.hidden)return;
      const field=root.querySelector('textarea');
      if(field&&field.scrollTop===initial&&field!==document.activeElement&&
          field.selectionStart===field.selectionEnd)reveal();
    });
  }
}
function conceal(){
  if(held&&reviewing)pauseReview();
}
for(const type of ['storage','pagehide'])window.addEventListener(type,conceal,true);
document.addEventListener('visibilitychange',()=>{if(document.hidden)conceal();});

async function access(path,body){
  const response=await fetch(base+path,{method:body?'POST':'GET',credentials:'include',redirect:'error',cache:'no-store',
    signal:AbortSignal.timeout(12000),headers:{'Content-Type':'application/json','X-HW-Access':'1','X-HW-Csrf':'1'},
    ...(body?{body:JSON.stringify(body)}:{})});
  const value=await response.json();
  if(!response.ok)throw Object.assign(Error(value.message||'Chưa xác minh được tài khoản.'),{status:response.status});
  return value;
}
function retry(){
  if(held){
    pauseReview();
    status.textContent='Chưa xác minh được quyền xem chữ. Hãy kiểm tra lớp và tài khoản. Giữ thẻ này mở, không tải lại.';
    return;
  }
  ++epoch;
  status.textContent='Chưa mở được bài. Hãy kiểm tra kết nối và xác minh lại. Bài đã lưu vẫn được giữ.';
  root.replaceChildren(status,button('Xác minh lại để mở bài',()=>location.reload()));
  card.hidden=false;
}
async function enter({ticket,room},version){
  if(version!==epoch)return;
  const apiBase=base+'/access/handout9/editor';
  const draft9=await import('../shared/lesson9-draft.mjs?v=2');
  if(version!==epoch)return;
  root.replaceChildren(status);status.textContent='Đang mở dàn ý của bạn…';
  globalThis.handout67WritingHandoff=Object.freeze({
    apiBase,verifiedDocsStudent:room.students[0].studentRef,openingHost:root,draft9,
    isCurrent:()=>version===epoch,
    onPause(read){if(version===epoch&&!capture)capture=read;},
    request(input,options={}){
      if(!input.startsWith(apiBase+'/')||version!==epoch)throw Object.assign(Error('ACCOUNT_CHANGED'),{status:401});
      const headers=new Headers(options.headers);
      headers.set('X-HW-Access','1');headers.set('Authorization','Bearer '+ticket);
      return fetch(input,{...options,headers,redirect:'error',cache:'no-store'}).then(response=>{
        if(version===epoch&&[401,403].includes(response.status)&&card.hidden){
          document.getElementById('workspace')?.setAttribute('hidden','');
          document.head.append(style);
          held=capture?.();
          capture=null;
          if(held)pauseReview();else retry();
        }
        return response;
      });
    },
    showOpeningError(){if(version===epoch)retry();},finishOpening(){if(version===epoch){card.hidden=true;style.remove();}}
  });
  await import('../shared/loader.mjs?v=20261206-verified-class-label&ideas=20261215-ideas&save9=5');
}
async function start(forceGoogle=false){
  const version=++epoch;
  if(held){forceGoogle=true;reviewing=true;}
  host.replaceChildren();
  root.replaceChildren(status,host);
  const display=nameFields(root);
  const group=root.querySelector('select');
  status.textContent='Đang tải danh sách lớp…';
  const {classes}=await access('/access/handout9/classes');
  if(version!==epoch)return;
  if(!classes.length)throw Error('NO_CLASSES');
  for(const code of classes)group.add(new Option(code,code));
  group.disabled=false;
  let prior;
  try{prior=sessionStorage.getItem('writing67:practice:lesson9:class');}catch{}
  const requested=new URLSearchParams(location.search).get('class')||prior;
  if(classes.includes(requested))group.value=requested;
  status.textContent='Chọn lớp rồi xác minh tài khoản để hiện tên của bạn.';
  const choose=button('Xác minh để hiện tên',async()=>{
    if(!group.value){status.textContent='Hãy chọn lớp của bạn.';group.focus();return;}
    const classRef=group.value;
    try{sessionStorage.setItem('writing67:practice:lesson9:class',classRef);}catch{}
    group.disabled=true;choose.disabled=true;
    status.textContent='Đang kiểm tra tài khoản…';
    const change=button('Chọn lại lớp',()=>start().catch(retry));
    const account=button('Đổi tài khoản Google',()=>start(true).catch(retry));
    async function identify(credential,challengeProof){
      const result=await access('/access/student/handout9',{classRef,credential,challengeProof});
      if(version!==epoch)return;
      const {ticket,room}=result;
      if(!ticket||room.classRef!==classRef||room.students.length!==1||!room.students[0].studentRef)throw Error('MISMATCH');
      if(held){
        try{await review(ticket,room,version,await import('../shared/lesson9-draft.mjs?v=2'));}
        catch{if(version===epoch)retry();}
        return;
      }
      display(room.students[0].displayName,classRef);
      status.textContent='Kiểm tra đúng lớp và tên trước khi vào bài.';
      const open=button('Vào bài →',()=>{open.disabled=true;enter(result,version).catch(retry);});
      host.replaceChildren(open,change,account);
    }
    try{
      if(!forceGoogle)try{await identify();return;}catch(e){if(![401,403].includes(e.status))throw e;}
      const [config,challenge]=await Promise.all([access('/access/config'),access('/access/student/challenge',{challengeMode:'tab-v1',purpose:'handout9'})]);
      if(!window.google?.accounts?.id)await new Promise((resolve,reject)=>{
        const script=document.createElement('script');script.src='https://accounts.google.com/gsi/client';
        script.onload=resolve;script.onerror=reject;document.head.append(script);
      });
      if(version!==epoch)return;
      status.textContent='Dùng tài khoản Google của lớp để xác nhận tên.';
      const google=document.createElement('div');host.replaceChildren(google,change);
      window.google.accounts.id.initialize({client_id:config.googleClientId,nonce:challenge.nonce,callback:async value=>{
        if(version!==epoch||google.hidden)return;
        google.hidden=true;
        try{await identify(value.credential,challenge.challengeProof);}catch(e){
          if(version!==epoch)return;
          if(held){retry();return;}
          status.textContent=e.status===403?'Tài khoản chưa khớp lớp này. Hãy chọn lại hoặc nhờ giáo viên kiểm tra hồ sơ.':e.status===401?'Phiên xác minh không còn hiệu lực. Hãy xác minh lại.':'Chưa nhận được kết quả xác minh. Hãy kiểm tra kết nối.';
          if(/^[a-f0-9]{16}$/.test(challenge.supportRef||''))status.textContent+=' Mã hỗ trợ '+challenge.supportRef+'.';
          const again=button('Xác minh lại',()=>{
            if(version!==epoch)return;
            again.disabled=true;forceGoogle=true;choose.disabled=false;choose.click();
          });
          host.replaceChildren(again,change);
          again.focus();
        }
      }});
      window.google.accounts.id.renderButton(google,{theme:'outline',size:'large',text:'signin_with'});
    }catch{if(version===epoch)retry();}
  });
  if(forceGoogle)choose.textContent='Xác minh bằng Google';
  host.replaceChildren(choose);
}
start().catch(retry);
