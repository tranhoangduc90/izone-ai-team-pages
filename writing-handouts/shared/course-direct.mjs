import {responseAction} from './course-route.mjs?v=1';
import {nameFields} from '../../shared/verified-name-picker.mjs?v=20261217-1';
const qa225=document.body.dataset.activity==='lesson15'&&new URLSearchParams(location.search).get('qa225')==='1';
const base=qa225?'https://ducizone.ddns.net/qa225-journey/writing/api':'https://ducizone.ddns.net/homework-writing67-api/api';
const activity=document.body.dataset.activity;
if(!/^lesson(3|4|5|6|7|8|11|13|15)$/.test(activity))throw Error('UNSUPPORTED_ACTIVITY');
const number=activity.slice(6);
const entry='/access/handout'+number;
let card=document.getElementById('lesson-access');
if(!card){
  card=document.createElement('main');
  card.id='lesson-access';card.className='login-shell';
  card.innerHTML='<div><h1></h1><div id="lesson-access-body"></div></div>';
  card.querySelector('h1').textContent='Handout Writing Lesson '+number;
  document.body.prepend(card);
}
const root=document.getElementById('lesson-access-body');
const style=document.createElement('link');
style.rel='stylesheet';style.href=new URL('../../homework-writing/workspace.css',import.meta.url).href;
document.head.append(style);
card.hidden=false;document.getElementById('lesson-loading')?.setAttribute('hidden','');
const status=document.createElement('p');
status.setAttribute('role','status');
const host=document.createElement('div');
const button=(label,action)=>{
  const node=document.createElement('button');
  node.type='button';node.className='primary';node.textContent=label;node.onclick=action;return node;
};
let epoch=0;
async function access(path,body){
  const response=await fetch(base+path,{method:body?'POST':'GET',credentials:'include',redirect:'error',cache:'no-store',
    signal:AbortSignal.timeout(12000),headers:{'Content-Type':'application/json','X-HW-Access':'1','X-HW-Csrf':'1'},
    ...(body?{body:JSON.stringify(body)}:{})});
  const value=await response.json();
  if(!response.ok)throw Object.assign(Error(value.message||'Chưa xác minh được tài khoản.'),{status:response.status});
  return value;
}
function retry(){
  ++epoch;
  status.textContent='Chưa mở được bài. Hãy kiểm tra kết nối và xác minh lại. Bài đã lưu vẫn được giữ.';
  root.replaceChildren(status,button('Xác minh lại để mở bài',()=>location.reload()));
  card.hidden=false;
}
async function enter({ticket,room},version){
  if(version!==epoch)return;
  const apiBase=base+entry+'/editor';
  // Keep the lesson label and teacher link on the learner's verified class.
  const url=new URL(location.href);
  url.searchParams.set('class',room.classRef);
  history.replaceState(history.state,'',url);
  if(version!==epoch)return;
  root.replaceChildren(status);status.textContent='Đang mở dàn ý của bạn…';
  globalThis.handout67WritingHandoff=Object.freeze({
    apiBase,verifiedDocsStudent:room.students[0].studentRef,openingHost:root,
    isCurrent:()=>version===epoch,
    request(input,options={}){
      if(!input.startsWith(apiBase+'/')||version!==epoch)throw Object.assign(Error('ACCOUNT_CHANGED'),{status:401});
      const headers=new Headers(options.headers);
      headers.set('X-HW-Access','1');headers.set('Authorization','Bearer '+ticket);
      return fetch(input,{...options,headers,redirect:'error',cache:'no-store'}).then(response=>{
        const action=responseAction(version,epoch,response.status,card.hidden);
        if(action==='ignore')throw Object.assign(Error('ACCOUNT_CHANGED'),{status:401});
        if(action==='verify'){
          document.getElementById('workspace')?.setAttribute('hidden','');
          document.head.append(style);
          retry();
          status.textContent='Cần xác minh lại tài khoản và lớp. Bài đã lưu trên máy chủ vẫn được giữ. Nếu vừa gõ, phần mới có thể chưa lưu.';
        }
        return response;
      });
    },
    showOpeningError(){if(version===epoch)retry();},
    finishOpening(){if(version===epoch){card.hidden=true;style.remove();}}
  });
  if(activity==='lesson13')return import('./loader.mjs?v=20261225-course-practice&position=8');
  return import('./loader.mjs?v=20261225-course-practice');
}
async function start(forceGoogle=false){
  const version=++epoch;
  host.replaceChildren();
  root.replaceChildren(status,host);
  const display=nameFields(root);
  const group=root.querySelector('select');
  status.textContent='Đang tải danh sách lớp…';
  const {classes}=await access(entry+'/classes');
  if(version!==epoch)return;
  if(!classes.length)throw Error('NO_CLASSES');
  for(const code of classes)group.add(new Option(code,code));
  group.disabled=false;
  let prior;
  try{prior=sessionStorage.getItem((qa225?'qa225:':'writing67:practice:')+activity+':class');}catch{}
  const requested=new URLSearchParams(location.search).get('class')||prior;
  if(classes.includes(requested))group.value=requested;
  status.textContent='Chọn lớp rồi xác minh tài khoản để hiện tên của bạn.';
  const choose=button('Xác minh để hiện tên',async()=>{
    if(!group.value){status.textContent='Hãy chọn lớp của bạn.';group.focus();return;}
    const classRef=group.value;
    try{sessionStorage.setItem((qa225?'qa225:':'writing67:practice:')+activity+':class',classRef);}catch{}
    group.disabled=true;choose.disabled=true;
    status.textContent='Đang kiểm tra tài khoản…';
    const change=button('Chọn lại lớp',()=>start().catch(retry));
    const account=button('Đổi tài khoản Google',()=>start(true).catch(retry));
    async function identify(credential,challengeProof){
      const result=await access('/access/student/handout'+number,{classRef,credential,challengeProof});
      if(version!==epoch)return;
      const {ticket,room}=result;
      if(!ticket||room.classRef!==classRef||room.students.length!==1||!room.students[0].studentRef)throw Error('MISMATCH');
      display(room.students[0].displayName,classRef);
      status.textContent='Kiểm tra đúng lớp và tên trước khi vào bài.';
      const open=button('Vào bài →',()=>{open.disabled=true;enter(result,version).catch(retry);});
      host.replaceChildren(open,change,account);
    }
    try{
      if(!forceGoogle)try{await identify();return;}catch(e){if(![401,403].includes(e.status))throw e;}
      const [config,challenge]=await Promise.all([access('/access/config'),access('/access/student/challenge',{challengeMode:'tab-v1',purpose:'handout'+number})]);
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
