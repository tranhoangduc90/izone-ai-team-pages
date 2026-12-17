import {startNamePicker} from './verified-name-picker.mjs?v=20261217-1';
const loginErrors = {
  GOOGLE_IDENTITY_INVALID:'Hãy dùng tài khoản Google đang học trong lớp hoặc thử đăng nhập lại.',
  DOCUMENT_OWNER_MISMATCH:'Tài khoản Google chưa khớp với người được giao bản Homework này.',
  CLASSROOM_HOMEWORK_REQUIRES_ERP_REVIEW:'Lớp cần đối chiếu hồ sơ với tài khoản Classroom trước khi mở bài.',
};

let sdk;
function googleIdentity() {
  if (window.google?.accounts?.id) return Promise.resolve(window.google.accounts.id);
  sdk ||= new Promise((resolve,reject)=>{
    const script=document.createElement('script');
    script.src='https://accounts.google.com/gsi/client';
    script.async=true;
    script.onload=()=>window.google?.accounts?.id ? resolve(window.google.accounts.id) : reject(Error('Chưa mở được đăng nhập Google.'));
    script.onerror=()=>reject(Error('Chưa tải được đăng nhập Google.'));
    document.head.append(script);
  }).catch(error=>{sdk=null;throw error;});
  return sdk;
}

export async function resolveClassroomHomeworkEntry(request, {documentId, code, version}) {
  if(!documentId||!version)throw Error('Hãy mở lại link từ Homework của bạn trong Classroom.');
  const {entry}=await request('/entry?'+new URLSearchParams({documentId}));
  if (entry?.classroomHomework!==true||entry.documentId!==documentId||entry.assignmentCode!==code||entry.version!==version)
    throw Error('Link Homework chưa khớp đúng bài được giao. Hãy mở lại từ Docs của bạn.');
  return entry;
}

export function confirmClassroomHomework({mount,entry,clientId,request,buttonClass,current=()=>true}) {
  const host=document.createElement('div');
  const status=document.createElement('p');
  const action=document.createElement('button');
  status.setAttribute('role','status');
  action.type='button';
  action.className=buttonClass;


  return new Promise(resolve=>{
    let generation=0;
    async function prepare() {
      const attempt=++generation;
      const active=()=>current()&&generation===attempt;
      host.hidden=false;
      host.replaceChildren();
      action.hidden=true;
      status.textContent='Đang mở xác minh tài khoản…';
      try{
        const [google,reply]=await Promise.all([
          googleIdentity(),request('/student/classroom/challenge',{documentId:entry.documentId}),
        ]);
        if(!active())return;
        const oauthClientId=clientId||reply.googleClientId;
        if(!oauthClientId)throw Error('Đăng nhập Google chưa được cấu hình cho bài này.');
        google.initialize({client_id:oauthClientId,nonce:reply.nonce,callback:async ({credential})=>{
          if(!active()||host.hidden)return;
          host.hidden=true;
          status.textContent='Đang xác minh đúng lớp và người học…';
          try{
            const session=await request('/student/classroom/login',{documentId:entry.documentId,credential});
            if(!active())return;
            const person=session.identity;
            if(!session.token||person?.classroomHomework!==true||!person.ownerId||!person.courseId||!person.name||!person.className)
              throw Error('Chưa xác nhận được người học và lớp từ Classroom.');
          display(person.name,person.className);
            action.textContent='Xác nhận và vào bài';
            action.hidden=false;
            action.onclick=()=>{if(active()){action.disabled=true;resolve(session);}};
          }catch(error){retry(error);}
        }});
        google.renderButton(host,{theme:'outline',size:'large',text:'signin_with'});
      }catch(error){retry(error);}
      function retry(error){
        if(!active())return;
        host.hidden=true;
        status.textContent=loginErrors[error.code]||error.message||'Chưa xác nhận được tài khoản Classroom.';
        action.textContent='Thử đăng nhập lại';
        action.hidden=false;
        action.onclick=prepare;
      }
    }
  const display=startNamePicker(mount,host,status,action,prepare);
  });
}
