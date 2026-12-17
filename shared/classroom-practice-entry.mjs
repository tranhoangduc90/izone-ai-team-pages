import {startNamePicker} from './verified-name-picker.mjs?v=20261217-1';
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
let sdk;
function googleIdentity(){
  if(window.google?.accounts?.id)return Promise.resolve(window.google.accounts.id);
  sdk ||= new Promise((resolve,reject)=>{
    const script=document.createElement('script');
    script.src='https://accounts.google.com/gsi/client';
    script.async=true;
    script.onload=()=>window.google?.accounts?.id?resolve(window.google.accounts.id):reject(Error('Chưa mở được đăng nhập Google.'));
    script.onerror=()=>reject(Error('Chưa tải được đăng nhập Google.'));
    document.head.append(script);
  }).catch(error=>{sdk=null;throw error;});
  return sdk;
}

export function classroomBindingFromHash(hash){
  const fragment=hash.replace(/^#/,'');
  const query=fragment.includes('?')?fragment.slice(fragment.indexOf('?')+1):fragment;
  const binding=new URLSearchParams(query).get('classroom');
  return uuid.test(binding||'')?binding:null;
}

export function retainClassroomBinding(hash,binding){
  const [route,query]=hash.split('?');
  const values=new URLSearchParams(query);
  values.set('classroom',binding);
  return route+'?'+values;
}

export function verifiedPracticeSession(result,binding,requestedLesson){
  if(!result?.token||result.identity?.entryMode!=='classroom'||
    result.identity.bindingId!==binding||!result.identity.documentId||
    result.lesson?.code!==requestedLesson||typeof result.preparation?.canBegin!=='boolean')
    throw Error('Phiên học chưa khớp đúng link Classroom. Hãy mở lại từ Docs cá nhân.');
  return result;
}

export function mountPracticeGoogle({mount,binding,lesson,request,accept}){
  // Google checks the origin of its sign-in iframe. Do not send the lesson or binding in the referrer.
  document.querySelector('meta[name="referrer"]')?.setAttribute('content','strict-origin');
  const host=document.createElement('div'),status=document.createElement('p');
  const action=document.createElement('button');
  status.setAttribute('role','status');action.type='button';action.className='button';

  let generation=0;
  async function prepare(){
    const attempt=++generation;
    const current=()=>mount.isConnected&&generation===attempt;
    host.hidden=false;host.replaceChildren();action.hidden=true;
    status.textContent='Đang mở đăng nhập Google…';
    try{
      const [google,config]=await Promise.all([googleIdentity(),request('/config')]);
      if(!current())return;
      if(!config.googleClientId)throw Error('Chưa cấu hình đăng nhập Google cho bài này.');
      status.textContent='Chọn tài khoản Google đang dùng trong lớp.';
      google.initialize({client_id:config.googleClientId,callback:async ({credential})=>{
        if(!current()||host.hidden)return;
        host.hidden=true;status.textContent='Đang xác minh tài khoản và bản Homework…';
        try{
          const result=verifiedPracticeSession(await request('/classroom-login',{bindingId:binding,credential}),binding,lesson);
          if(!current())return;
        display(result.identity.name,result.identity.classCode);
          action.textContent='Xác nhận và vào bài';
          action.hidden=false;action.onclick=()=>{if(current()){action.disabled=true;accept(result);}};
        }catch(error){retry(error);}
      }});
      google.renderButton(host,{theme:'outline',size:'large',text:'signin_with'});
    }catch(error){retry(error);}
    function retry(error){
      if(!current())return;
      host.hidden=true;status.textContent=error.message||'Chưa xác minh được tài khoản Classroom.';
      action.textContent='Thử đăng nhập lại';action.hidden=false;action.onclick=prepare;
    }
  }
  const display=startNamePicker(mount,host,status,action,prepare);
}

export function refreshPreparation(preparation,{mount,active,read,update}){
  const panel=mount.querySelector('.start-panel');
  if(!panel||typeof preparation?.canBegin!=='boolean')return;
  const buttons=panel.querySelectorAll('[data-action="begin"],[data-action="request-reset"]');
  for(const button of buttons)button.disabled=!preparation.canBegin;
  let status=panel.querySelector('[data-classroom-release]');
  if(!status){
    status=document.createElement('p');
    status.className='small muted';status.dataset.classroomRelease='';
    status.setAttribute('role','status');panel.append(status);
  }
  const wait=Date.parse(preparation.opensAt)-Date.parse(preparation.serverTime);
  const when=wait>0?new Intl.DateTimeFormat('vi-VN',{dateStyle:'short',timeStyle:'short',timeZone:'Asia/Ho_Chi_Minh'})
    .format(new Date(preparation.opensAt)):null;
  const message=preparation.canBegin?'':when?'Có thể bắt đầu lúc '+when+' (giờ Việt Nam).':'Bài đang đóng.';
  if(status.textContent!==message)status.textContent=message;
  if(preparation.canBegin||!buttons.length||!(wait>0))return;
  const timer=setTimeout(async ()=>{
    if(!active()||!panel.isConnected)return;
    try{
      const next=await read();
      if(active()&&panel.isConnected&&typeof next?.canBegin==='boolean')update(next);
    }catch{
      if(active()&&panel.isConnected)status.textContent='Chưa kiểm được giờ mở bài. Hãy tải lại trang để thử lại.';
    }
  },Math.min(60000,wait+300));
  return ()=>clearTimeout(timer);
}
