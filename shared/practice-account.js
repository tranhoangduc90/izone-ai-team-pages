const tenant=new URL(import.meta.url).searchParams.get('tenant');
const api=tenant==='qa225-reading'?'https://ducizone.ddns.net/qa225-journey/reading/api/access/':
 tenant==='qa225-listening'?'https://ducizone.ddns.net/qa225-journey/listening/api/access/':'https://ducizone.ddns.net/homework-writing67-api/api/access/';
async function call(path,body){
 const response=await fetch(api+path,{method:body?'POST':'GET',credentials:'include',cache:'no-store',redirect:'error',
  headers:{'Content-Type':'application/json','X-HW-Access':'1','X-HW-Csrf':'1'},
  signal:AbortSignal.timeout(14000),...(body?{body:JSON.stringify(body)}:{})});
 if(!response.ok){
  const data=await response.json().catch(()=>null);
  throw Object.assign(Error('Chưa xác minh được tài khoản.'),{status:response.status,code:data?.code});
 }
 return response.json();
}

const serverMessage='Máy chủ xác minh đang bận hoặc tạm thời không phản hồi. Em hãy thử lại sau ít phút.';
const unavailable=error=>error?.status===429||error?.status>=500;
export async function accountTicket(scope,automatic,studentName){
 const issue=(credential,challengeProof)=>call('student/practice-account',{...scope,credential,challengeProof});
 let ref,attempt=0;
 function record(stage){
  // Local only. Never include a name, classroom, URL, proof or Google response.
  try{console.info('LEARNER_VERIFICATION_UI',JSON.stringify({build:'20261231-feedback',stage,attempt,automatic:!!automatic,ref}));}catch{}
 }
 try{
  const {ticket}=await issue();
  record(ticket?'remembered_ticket':'missing_ticket');
  return ticket;
 }catch(error){
  if(unavailable(error)){record('server_unavailable');if(!automatic)throw Error(serverMessage);}
  if(automatic)return null;
  if(error.status!==403&&error.status!==401)throw Error('Chưa kết nối được máy chủ xác minh. Hãy thử lại.');
 }
 const box=document.createElement('dialog');
 box.style.cssText='color:#123259;border:1px solid #c7d4e4;border-radius:16px;padding:24px;width:min(380px,calc(100% - 28px));box-sizing:border-box;max-height:90dvh;overflow:auto';
 const title=document.createElement('h2'),status=document.createElement('p');
 title.textContent='Xác minh tài khoản · '+scope.classRef+(studentName?' · '+studentName:'');
 title.style.overflowWrap='anywhere';
 title.id='account-heading';
 box.setAttribute('aria-labelledby',title.id);
 status.setAttribute('role','status');
 const host=document.createElement('div'),cancel=document.createElement('button');
 cancel.type='button';cancel.textContent='Quay lại chọn người học';cancel.className='button full';
 cancel.style.marginTop='18px';
 box.append(title,status,host,cancel);document.body.append(box);
 title.tabIndex=-1;
 box.showModal();
 title.focus?.();
 return new Promise(resolve=>{
  let generation=0,failures=0;
  function close(){record('cancelled');generation++;box.remove();resolve(null);}
  cancel.onclick=close;box.oncancel=close;
  function recover(message,label,ref){
   if(!box.isConnected)return;
   host.replaceChildren();
   failures++;
   status.textContent=message;
   if(failures>=2){
    status.textContent+=' Nếu vẫn gặp lỗi, hãy báo giáo viên'+(/^[a-f0-9]{16}$/.test(ref)?' mã hỗ trợ '+ref:' và giờ mở bài')+'.';
   }
   const retry=document.createElement('button');
   retry.type='button';retry.className='button full';retry.textContent=label;
   retry.onclick=()=>{retry.disabled=true;start();};
   host.append(retry);retry.focus?.();
  }
  async function setup(id){
   attempt++;ref=undefined;
   const current=()=>box.isConnected&&generation===id;
   host.replaceChildren();
   status.textContent='Đang mở đăng nhập Google…';
   if(!window.google?.accounts?.id)await new Promise((done,no)=>{
    const script=document.createElement('script');
    const timer=setTimeout(()=>no(Error('timeout')),14000);
    script.src='https://accounts.google.com/gsi/client';
    script.onload=()=>{clearTimeout(timer);done()};script.onerror=()=>{clearTimeout(timer);no()};document.head.append(script);
   });
   if(!current())return;
   const [config,challenge]=await Promise.all([call('config'),call('student/challenge',{...scope,challengeMode:'tab-v1',purpose:'practice-account'})]);
   if(!current())return;
   if(/^[a-f0-9]{16}$/.test(challenge.supportRef))ref=challenge.supportRef;
   record('prompt');
   status.textContent=failures?'Đã tạo phiên xác minh mới. Em hãy chọn lại tài khoản Google bên dưới.':'Dùng tài khoản Google của người học đã chọn. Thời gian làm bài chưa bắt đầu.';
   const google=window.google.accounts.id;
   let submitted=false;
   google.initialize({client_id:config.googleClientId,nonce:challenge.nonce,callback:async response=>{
    if(!current()||submitted)return;
    submitted=true;
    host.replaceChildren();
    status.textContent='Đang đối chiếu tài khoản với lớp…';
    try{
     if(!response?.credential){record('google_empty');recover('Google chưa trả về tài khoản. Em hãy chọn lại tài khoản Google.','Chọn lại tài khoản',ref);return;}
     const {ticket}=await issue(response.credential,challenge.challengeProof);
     if(!ticket){if(current()){record('missing_ticket');box.remove();resolve(null);}return;}
     if(current()){record('ticket');box.remove();resolve(ticket);}
    }catch(error){
     if(!current())return;
     if(unavailable(error)){record('server_unavailable');recover(serverMessage,'Thử lại',ref);return;}
     if(error.code==='HANDOUT_MEMBER_REQUIRED'||error.code==='STUDENT_ACCESS_DENIED'){
      record('access_denied');
      recover('Tài khoản này chưa có quyền vào lớp hoặc bài đã chọn. Em hãy kiểm tra lớp hoặc liên hệ giáo viên.','Chọn tài khoản Google khác',ref);return;
     }
     record(error.status===403?'account_or_access':error.status===401?'invalid_session':'network_or_response');
     if(error.code==='GOOGLE_CHALLENGE_INVALID'&&!failures){failures++;title.focus?.();start();return;}
     if(error.status===403)recover('Tài khoản chưa khớp hoặc chưa có quyền. Hãy kiểm tra tên và lớp.','Chọn tài khoản Google khác',challenge.supportRef);
     else if(error.status===401)recover('Phiên xác minh không còn hợp lệ. Em có thể xác minh lại ngay tại đây.','Xác minh lại',challenge.supportRef);
     else recover('Chưa nhận được kết quả xác minh. Hãy kiểm tra kết nối.','Kết nối lại',challenge.supportRef);
    }
   }});
   google.renderButton(host,{theme:'outline',size:'large',text:'signin_with',width:Math.min(310,host.clientWidth)});
  }
  function start(){
   const id=++generation;
   setup(id).catch(error=>{
    if(generation!==id||!box.isConnected)return;
    if(unavailable(error)){record('server_unavailable');recover(serverMessage,'Thử lại');return;}
    if(error instanceof TypeError&&window.google?.accounts?.id){record('network_or_response');recover('Chưa kết nối được máy chủ xác minh. Em hãy kiểm tra mạng.','Kết nối lại');return;}
    record('google_unavailable');
    recover('Chưa tải được đăng nhập Google. Hãy kiểm tra kết nối rồi thử lại.','Tải lại đăng nhập');
   });
  }
  start();
 });
}
