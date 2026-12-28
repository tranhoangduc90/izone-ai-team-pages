import {matches} from './review-match.mjs';
import {receiptBook} from './review-receipt.mjs';

function element(name,text) {
  const el=document.createElement(name);
  if(text!=null) el.textContent=text;
  return el;
}
const reasons={support:'Thiếu dẫn chứng cho nhận xét',scope:'Dẫn chứng chưa bao quát bài',
  repeated:'Các nhận xét lặp lại',rationale:'Cần kiểm tra cách giải thích điểm theo số từ'};
export function mountReview(host,s,request,current,refresh) {
  const a=s.reviewAccess, r=s.writingReview;
  if(!a&&!r)return;
  const root=element('section'), message=element('p'), actions=element('div'), detail=element('div');
  root.className='mock-review';
  const live=()=>current() && root.isConnected;
  const held=r?.reason==='short_high';
  const heading=element('h3',held?'Writing đang chờ rà':'Biên nhận Writing');
  message.setAttribute('role','status');
  root.append(heading,message,actions,detail);
  let body,book,lockName;
  const unavailable='Không đọc được mã chờ trên thiết bị. Hãy mở lại đúng hồ sơ trình duyệt và tài khoản. Không gửi lại xác nhận.';
  function button(label,fn,parent=actions){
    const btn=element('button',label);
    btn.type='button';btn.className='button';
    btn.onclick=async()=>{
      if(!live()||!btn.isConnected||btn.disabled)return;
      btn.disabled=true;
      try {await fn()}catch{if(live())message.textContent=unavailable}
      finally{if(live())btn.disabled=false}
    };
    parent.append(btn);
  }
  function essay(){
    const block=element('details');
    block.append(element('summary','Xem bài viết'),element('p',s.sections.writing.answers.essay));
    detail.append(block);
  }
  if(held){
    host.prepend(root);
    message.textContent='Bài dưới 75 từ có điểm Task hoặc tiêu chí từ 6,0. Chưa công bố điểm.';
    essay();
    if(r.additional)detail.prepend(element('p',(reasons[r.additional]||'Cần kiểm tra thêm')+
      (r.criteria.length?' · '+r.criteria.join(', '):'')+'. Chưa thể xác nhận.'));
    if(!a){message.append(' Chỉ Đức được xác nhận từng bài.');return}
  }
  if(!a)return;
  let pending;
  try{
    body={examId:a.examId,classId:s.classId,studentId:s.studentId,attemptId:s.id};
    book=receiptBook(localStorage,a.accountKey,body);
    lockName=JSON.stringify(['writing-review',a.accountKey,body]);
    pending=book.read();
  }catch{if(held)message.textContent=unavailable;return}
  if(!held&&!pending)return;
  if(!held)host.prepend(root);
  const call=(action,input)=>request('writing-review/'+action,input);
  const exclusive=fn=>navigator.locks.request(lockName,fn);
  function done(){
    if(!live())return;
    heading.textContent='Đã xác nhận điểm Writing';
    message.textContent='Máy chủ đã ghi nhận. Mở lại kết quả để xem điểm vừa công bố.';
    actions.replaceChildren();detail.replaceChildren();
    button('Mở lại kết quả',refresh);
  }
  function recover(receipt){
    if(!live())return;
    heading.textContent='Cần đối chiếu biên nhận Writing';
    actions.replaceChildren();detail.replaceChildren();
    message.textContent='Chưa rõ lần xác nhận trước đã được ghi nhận chưa. Chỉ tra biên nhận, không gửi lại.';
    button('Tra biên nhận',async()=>{
      message.textContent='Đang đối chiếu…';
      try{
        const reply=await call('receipt',{...body,receipt});
        if(!live())return;
        if(reply.status==='confirmed'&&reply.receipt===receipt){
          if(navigator.locks)await exclusive(()=>live() && book.clear(receipt));
          done();
        }else message.textContent='Chưa xác minh được. Giữ mã và tra lại sau, không gửi lại xác nhận.';
      }catch{if(live())message.textContent='Chưa tra được biên nhận. Kiểm tra kết nối rồi tra lại.'}
    });
  }
  if(pending)return recover(pending);
  if(!a.enabled){message.append(' Đang tạm dừng xác nhận mới.');return}
  if(r.additional)return;
  if(!navigator.locks||!crypto.subtle){message.append(' Hãy dùng trình duyệt hỗ trợ khóa giữa các tab trên kết nối an toàn.');return}
  button('Rà bài và điểm đề xuất',async()=>{
    const old=book.read();if(old)return recover(old);
    message.textContent='Đang đối chiếu đề, bài viết và điểm…';
    try{
      const p=await call('preview',body);
      if(!live())return;
      const f=s.teacherFigure;
      if(!matches(s,p)||!Array.isArray(s.reviewPrompt)||!s.reviewPrompt.length||
          !['image/png','image/jpeg','image/webp'].includes(f?.type)||f.sha256!==a.imageSha)throw Error();
      const bytes=Uint8Array.from(atob(f.base64),c=>c.charCodeAt(0));
      const hash=await crypto.subtle.digest('SHA-256',bytes);
      if(Array.from(new Uint8Array(hash),x=>x.toString(16).padStart(2,'0')).join('')!==a.imageSha)throw Error();
      const img=element('img');img.alt=f.alt||'Biểu đồ Task 1';
      img.src='data:'+f.type+';base64,'+f.base64;
      await img.decode();
      if(!live())return;
      message.textContent=p.wordCount+' từ · Band đề xuất '+String(p.candidate.band).replace('.',',')+' · Chưa công bố';
      actions.replaceChildren();detail.replaceChildren(element('h4','Đề bài'),element('p',s.reviewPrompt.join('\n')),img,
        element('h4','Bài viết'),element('p',p.essay));
      for(const row of p.candidate.criteria)detail.append(element('h4',row.code+' · '+row.band),element('p',row.feedback));
      detail.append(element('p','Xác nhận sẽ công bố nguyên điểm đề xuất cho '+s.identity.student+' · '+s.identity.className+'.'));
      button('Xác nhận và công bố '+String(p.candidate.band).replace('.',','),async()=>{
        await exclusive(async()=>{
          if(!live())return;
          const waiting=book.read();
          if(waiting)return recover(waiting);
          const latest=await request('result?'+new URLSearchParams({classId:s.classId,studentId:s.studentId,attemptId:s.id}));
          if(!live())return;
          if(latest.reviewAccess?.accountKey!==a.accountKey||!matches(latest,p)){
            actions.replaceChildren();detail.replaceChildren();
            message.textContent='Kết quả hoặc quyền đã thay đổi. Chưa gửi xác nhận.';
            button('Mở lại kết quả',refresh);return;
          }
          if(!book.begin(p.receipt))return recover(book.read());
          message.textContent='Đang xác nhận…';
          try{
            const reply=await call('confirm',{...body,snapshot:p.snapshot,receipt:p.receipt});
            if(reply.status==='confirmed'&&reply.receipt===p.receipt){
              if(live()){book.clear(p.receipt);done()}
              return;
            }
          }catch{}
          recover(p.receipt);
        });
      },detail);
    }catch{if(live())message.textContent='Chưa đối chiếu được đề và điểm. Mở lại kết quả để kiểm tra. Chưa gửi xác nhận.'}
  });
}
