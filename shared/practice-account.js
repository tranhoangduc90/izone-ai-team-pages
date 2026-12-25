const api='https://ducizone.ddns.net/homework-writing67-api/api/access/';
async function call(path,body){
 const response=await fetch(api+path,{method:body?'POST':'GET',credentials:'include',cache:'no-store',redirect:'error',
  headers:{'Content-Type':'application/json','X-HW-Access':'1','X-HW-Csrf':'1'},
  signal:AbortSignal.timeout(14000),...(body?{body:JSON.stringify(body)}:{})});
 if(!response.ok)throw Object.assign(Error('Chưa xác minh được tài khoản.'),{status:response.status});
 return response.json();
}

export async function accountTicket(scope,automatic,studentName){
 const issue=credential=>call('student/practice-account',{...scope,credential});
 try{return (await issue()).ticket;}catch(error){
  if(automatic)return null;
  if(error.status!==403&&error.status!==401)throw Error('Chưa kết nối được máy chủ xác minh. Hãy thử lại.');
 }
 const box=document.createElement('dialog');
 box.style.cssText='color:#123259;border:1px solid #c7d4e4;border-radius:16px;padding:24px;width:min(380px,calc(100% - 28px));box-sizing:border-box';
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
 box.showModal();
 return new Promise(resolve=>{
  function close(){box.remove();resolve(null);}
  cancel.onclick=close;box.oncancel=close;
  async function setup(){
   status.textContent='Đang mở đăng nhập Google…';
   if(!window.google?.accounts?.id)await new Promise((done,no)=>{
    const script=document.createElement('script');script.src='https://accounts.google.com/gsi/client';
    script.onload=done;script.onerror=no;document.head.append(script);
   });
   if(!box.isConnected)return;
   const [config,challenge]=await Promise.all([call('config'),call('student/challenge',{})]);
   if(!box.isConnected)return;
   status.textContent='Dùng tài khoản Google của người học đã chọn. Thời gian làm bài chưa bắt đầu.';
   const google=window.google.accounts.id;
   google.initialize({client_id:config.googleClientId,nonce:challenge.nonce,callback:async response=>{
    if(!box.isConnected)return;
    host.replaceChildren();
    status.textContent='Đang đối chiếu tài khoản với lớp…';
    try{
     const {ticket}=await issue(response.credential);
     if(box.isConnected){box.remove();resolve(ticket);}
    }catch(error){
     status.textContent=error.status===403?'Tài khoản chưa khớp. Bấm “Quay lại chọn người học” để kiểm tra tên, rồi mở bài và chọn đúng tài khoản Google.':'Chưa xác minh được. Hãy quay lại và thử mở bài lần nữa.';
    }
   }});
   google.renderButton(host,{theme:'outline',size:'large',text:'signin_with',width:Math.min(310,host.clientWidth)});
  }
  setup().catch(()=>{status.textContent='Chưa tải được đăng nhập Google. Hãy kiểm tra kết nối rồi mở lại bài.';});
 });
}
