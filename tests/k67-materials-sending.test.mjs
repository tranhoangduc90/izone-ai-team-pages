import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const source=readFileSync(new URL('../reading-skills67/prototype.js',import.meta.url),'utf8');
const take=(a,b)=>{const i=source.indexOf(a),j=source.indexOf(b,i);assert.ok(i>=0&&j>i);return source.slice(i,j);};
const code=take('let latestServerAttempt=','let historyChoice=')+
  take('function describeReturnToDraft(','function updateProgress(){')+
  take('function reviewTargetLabel(','function grade(){')+
  take('function receiptPending()','function trackServerAttempt(');
const waiting='Đang gửi bài. Vui lòng chờ phản hồi.';
function setup({target=true,person='student',count=25,description='Đã đủ 20 phần để chấm',original='Nộp bài',noButton=false}={}){
 const model={pending:false,other:false,send:0,flush:0,read:0,count,notes:[],events:[]};
 let release,flushDone;
 const wire=new Promise(done=>{release=done}),saving=new Promise(done=>{flushDone=done});
 const attrs=new Map();
 if(description!==null)attrs.set('aria-description',description);
 const btn={textContent:original,dataset:{},disabled:false,isConnected:true,getAttribute:k=>attrs.get(k)??null,
  setAttribute:(k,v)=>attrs.set(k,v),removeAttribute:k=>attrs.delete(k)};
 let active=noButton?null:btn;
 const progress={textContent:'',parentElement:{classList:{toggle(){}}}};
 const modal={open:false,querySelector:match=>match==='[data-grade-wait]'&&modal.actions?.includes('data-grade-wait')?{}:null};
 const ctx={serverMode:true,localDemo:false,homeworkDemo:false,teacher:person==='teacher',state:{status:'draft',flags:[],answers:{k:'A'}},gradeSending:false,window:{},modal,
  content:{code:'mock-rh8',version:'mock-v1',type:'matching_people',targets:[{question:9,kind:'answer',label:'Q9',id:'k'}]},
  document:{body:{hasAttribute:k=>k==='data-submit-progress'||(target&&k==='data-receipt-tabs')},
    querySelector:q=>q==='#grade-button'?active:q==='#progress-label'?progress:null},
  serverClient:{pendingSubmission:()=>model.pending,peerReceived:()=>model.other,
   async flush(){model.flush++;await saving;if(model.flushError)throw model.flushError;},
   async submit(){model.send++;model.pending=true;await wire;if(model.error){model.pending=model.error.code==='SUBMIT_UNKNOWN';throw model.error;}
     model.pending=false;return {attemptId:'attempt-1'};},
   async checkSubmission(){model.read++;return null;}},
  writable:()=>!model.locked,completed:()=>model.count,minimumRequired:()=>20,totalTargets:()=>25,
  filled:()=>true,headings:()=>false,lessonRenderer:()=>({reviewGroups:[['Chọn người','answer']]}),
  butterflies:()=>null,useGradeDialog:()=>false,historyModal:()=>model.events.push('history'),e:String,
  closeModal(){modal.open=false;},showModal(title,body,actions){Object.assign(modal,{open:true,title,body,actions});model.notes.push(title);},
  toast:s=>model.notes.push(s),trackServerAttempt:r=>model.events.push(r.attemptId)};
 const wireSource=readFileSync(new URL('../reading-skills67/web-client.js',import.meta.url),'utf8');
 const guard=wireSource.slice(wireSource.indexOf('async function submitReviewed('),wireSource.indexOf('async function submit(valid,verify)'));
 assert.match(guard,/return submit\(valid,verify\)/);
 Object.assign(ctx.serverClient,{
   identity:{ownerId:'mock-learner',courseId:'mock-course'},revision:2,runNo:1,
   state:{status:'saved',conflict:false},
   submitReviewed:vm.runInNewContext('('+guard+')',{submit:(valid,verify)=>{
     assert.equal(valid(),true);
     assert.equal(verify,undefined);
     return ctx.serverClient.submit();
   }})
 });
 vm.runInNewContext(code,ctx);
 ctx.updateProgressLabel(model.count);
 return {ctx,btn,model,attrs,progress,modal,release,flushDone,detach(){active=null;btn.isConnected=false;}};
}
const tick=()=>new Promise(done=>setImmediate(done));
function sending(f){
 const {ctx,progress,btn,attrs}=f;
 assert.equal(progress.textContent,waiting);
 assert.equal(btn.textContent,'Đang gửi…');assert.equal(btn.disabled,true);
 assert.equal(attrs.get('aria-busy'),'true');assert.equal(attrs.get('aria-description'),waiting);
 ctx.updateProgressLabel(22);assert.equal(progress.textContent,waiting);
 ctx.receiptControl();assert.equal(btn.textContent,'Đang gửi…');
 assert.equal(btn.dataset.receipt,undefined);
}
function cleared({btn,attrs,progress}){
 assert.equal(btn.dataset.submitting,undefined);assert.equal(attrs.has('aria-busy'),false);
 assert.notEqual(progress.textContent,waiting);
}
for(const original of ['Nộp bài','Chấm lại bản sửa'])test('Giữ một lần gửi qua tự lưu, chuyển thẻ và Rà soát — '+original,async()=>{
 const f=setup({original});const {ctx,model,btn,attrs,progress,modal}=f;
 assert.match(progress.textContent,/có thể nộp/);
 const p=ctx.serverGrade();sending(f);assert.equal(model.send,0);assert.equal(model.flush,1);
 await ctx.serverGrade();assert.equal(model.flush,1);
 f.flushDone();await tick();assert.equal(model.send,1);sending(f);
 ctx.review();assert(modal.open);assert.match(modal.body,/Đang gửi bài\. Vui lòng chờ phản hồi\./);
 assert.doesNotMatch(modal.body,/Chưa rõ|Đã đủ khối lượng/);assert.match(modal.actions,/disabled data-grade-wait>Đang gửi…/);assert.doesNotMatch(modal.actions,/data-action="grade"/);
 await ctx.serverGrade();assert.equal(model.send,1);assert.equal(model.read,0);
 f.release();await p;cleared(f);assert.equal(modal.open,false);
 assert.equal(btn.textContent,original);assert.equal(attrs.get('aria-description'),'Đã đủ 20 phần để chấm');
 assert.equal(ctx.gradeSending,false);assert.deepEqual(model.events,['attempt-1']);
});
test('Mất phản hồi giữ mã và chỉ mở kiểm tra biên nhận',async()=>{
 const f=setup(),{ctx,model,btn,modal,attrs,progress}=f;model.error={code:'SUBMIT_UNKNOWN'};
 const p=ctx.serverGrade();f.flushDone();await tick();sending(f);
 f.release();await p;cleared(f);
 assert.equal(btn.textContent,'Kiểm tra biên nhận');assert.equal(btn.dataset.beforeReceipt,'Nộp bài');
 assert.equal(btn.disabled,false);assert.match(attrs.get('aria-description'),/Chỉ kiểm tra/);
 assert.equal(modal.title,'Chưa xác nhận được lần nộp');assert.match(progress.textContent,/Chưa rõ/);
 ctx.review();assert.match(modal.actions,/Kiểm tra biên nhận/);
 await ctx.serverGrade();assert.equal(model.read,1);assert.equal(model.send,1);assert.equal(model.flush,1);
});
test('Dừng tại tự lưu hoặc dưới ngưỡng không gửi, trả lại hướng dẫn và mô tả cũ',async()=>{
 for(const reason of ['save','count','stale']){
  const f=setup({description:null});const {ctx,model,btn,attrs,progress,modal}=f;
  if(reason==='save')model.flushError=Error('Lỗi lưu');
  if(reason==='stale')model.flushError={staleSubmitGate:true};
  const p=ctx.serverGrade();sending(f);
  if(reason==='count')model.count=19;
  f.flushDone();await p;cleared(f);
  assert.equal(btn.disabled,false);assert.equal(btn.textContent,'Nộp bài');assert.equal(attrs.has('aria-description'),false);
  assert.equal(model.send,0);
  if(reason==='count'){assert.match(progress.textContent,/Cần điền thêm 1/);assert.equal(modal.title,'Rà soát bài làm');assert.equal(modal.actions,'<button class="primary" data-action="grade">Nộp bài</button>');}
 }
});
test('Giữ hộp khác và không để kết thúc muộn ghi nhầm màn hình',async()=>{
 for(const detached of [false,true]){
  const f=setup();const {ctx,progress,btn,modal}=f;const p=ctx.serverGrade();f.flushDone();await tick();sending(f);
  ctx.showModal('Ghi chú','memo','<button>Đóng</button>');
  if(detached){f.detach();progress.textContent='Phiên mới';}
  f.release();await p;
  assert.equal(modal.open,true);assert.equal(modal.title,'Ghi chú');
  if(detached)assert.equal(progress.textContent,'Phiên mới');
  else{cleared(f);assert.equal(btn.textContent,'Nộp bài');}
 }
});
test('Không đổi trạng thái ở bài khác, người dạy hoặc thao tác chỉ đọc',async()=>{
 for(const mode of ['teacher','other','peer','unresolved','locked','no-button']){
  const f=setup({person:mode==='teacher'?'teacher':'student',target:mode!=='other',noButton:mode==='no-button'});
  const {ctx,model,progress,attrs}=f;
  model.other=mode==='peer';model.pending=mode==='unresolved';model.locked=mode==='locked';
  const p=ctx.serverGrade();assert.notEqual(progress.textContent,waiting);assert.equal(attrs.has('aria-busy'),false);
  f.flushDone();f.release();await p;
  assert.equal(model.send,['other','no-button'].includes(mode)?1:0);
  assert.equal(model.read,mode==='unresolved'?1:0);
  if(mode==='peer')assert.deepEqual(model.events,['history']);
 }
});

for(const kind of ['older','review'])test('Hướng dẫn đối chiếu xuất hiện cả ở chân trang và Rà soát: '+kind,async()=>{
 const f=setup(),{ctx,btn,progress,modal,model,attrs}=f;
 const note={},reviewButton={};
 modal.querySelector=q=>q==='p'?note:q==='[data-action="grade"]'?reviewButton:null;
 let notice=kind;
 ctx.serverClient.draftNotice=()=>notice;
 ctx.serverClient.acknowledgeDraft=()=>{assert.equal(notice,'review');notice='';};
 ctx.updateProgress=()=>ctx.updateProgressLabel(model.count);
 const older=kind==='older',action=older?'Cách xử lý':'Rà lại nháp';
 const text=older?'Chưa nộp. Đã có nháp mới hơn.':'Thẻ khác chưa nộp được. Rà lại nháp ở đây.';
 ctx.receiptControl();ctx.review();
 assert.equal(btn.textContent,action);assert.equal(btn.dataset.receipt,kind);assert.equal(btn.dataset.beforeReceipt,'Nộp bài');
 assert.equal(btn.dataset.draftMessage,text);assert.equal(attrs.get('aria-description'),text);assert.equal(progress.textContent,text);
 assert.equal(reviewButton.textContent,action);assert.equal(note.textContent,text);
 ctx.updateProgressLabel(10);assert.equal(progress.textContent,text);
 await ctx.serverGrade();
 assert.equal(model.send,0);assert.equal(model.flush,0);assert.equal(model.read,0);
 assert.ok(modal.open);
 if(older){
   assert.equal(modal.title,'Bản này chưa được nộp');assert.match(modal.body,/sao chép/);assert.match(modal.body,/không lưu lên máy chủ/);
   assert.match(modal.actions,/Giữ bản này để xem/);assert.equal(btn.textContent,action);assert.equal(progress.textContent,text);
 }else{
   assert.equal(notice,'');assert.equal(modal.title,'Rà soát bài làm');assert.equal(modal.actions,'<button class="primary" data-action="grade">Nộp bài</button>');
   assert.equal(btn.textContent,'Nộp bài');assert.equal(btn.dataset.receipt,undefined);assert.equal(btn.dataset.draftMessage,undefined);
   assert.equal(attrs.has('aria-description'),false);assert.match(progress.textContent,/có thể nộp/);
 }
});
test('Ưu tiên chờ xác minh và biên nhận đúng khi đã thấy hướng dẫn cũ',async()=>{
 const {ctx,btn,model,progress}=setup();
 ctx.serverClient.draftNotice=()=> 'older';
 ctx.receiptControl();assert.equal(btn.textContent,'Cách xử lý');
 model.pending=true;ctx.receiptControl();assert.equal(btn.textContent,'Kiểm tra biên nhận');
 assert.equal(btn.dataset.draftMessage,undefined);assert.match(progress.textContent,/Chưa rõ/);
 await ctx.serverGrade();assert.equal(model.read,1);
 model.pending=false;model.other=true;ctx.receiptControl();await ctx.serverGrade();
 assert.deepEqual(model.events,['history']);assert.match(progress.textContent,/Đã nhận bài/);
 assert.equal(model.send,0);
});
test('Khi lỗi lưu hoặc nộp xác nhận nháp cũ thì bỏ trạng thái chờ trước khi đưa hướng dẫn',async()=>{
 for(const stage of ['flush','send']){
   const f=setup(),{ctx,model,btn,modal}=f;
   let notice='';
   ctx.serverClient.draftNotice=()=>notice;
   const p=ctx.serverGrade();sending(f);
   const error={code:'DRAFT_REVISION_CONFLICT',status:409,message:'raw'};
   if(stage==='flush')model.flushError=error;
   f.flushDone();
   if(stage==='send'){await tick();model.error=error;}
   notice='older';f.release();await p;
   assert.equal(model.send,stage==='flush'?0:1);assert.equal(btn.disabled,false);
   assert.equal(btn.textContent,'Cách xử lý');assert.equal(modal.title,'Bản này chưa được nộp');
   assert.deepEqual(model.notes,['Bản này chưa được nộp']);
 }
});

for(const [kind,expected] of Object.entries({new:'Nộp bài',edit:'Chấm lại bản sửa',missing:'Nộp bài',other:'Chấm bài',teacher:'Chấm bài',local:'Chấm bài',demo:'Chấm bài',offline:'Chấm bài'})){
 test('Rà soát chỉ theo nút của bài có biên nhận, mở chưa gửi: '+kind,()=>{
  const {ctx,modal,model}=setup({target:kind!=='other',person:kind==='teacher'?'teacher':'student',
   noButton:kind==='missing',original:kind==='edit'?'Chấm lại bản sửa':'Nộp bài'});
  ctx.localDemo=kind==='local';ctx.homeworkDemo=kind==='demo';ctx.serverMode=kind!=='offline';
  ctx.review();
  assert.equal(modal.actions,'<button class="primary" data-action="grade">'+expected+'</button>');
  assert.deepEqual([model.send,model.flush,model.read],[0,0,0]);
 });
}
test('Tra ở thẻ thứ hai cập nhật đúng hộp đang mở, giữ nút đóng và nháp',()=>{
 const {ctx,modal,model,btn}=setup();
 const title={textContent:'Chưa xác nhận được lần nộp'},note={textContent:'Kiểm tra biên nhận'};
 modal.open=true;
 modal.querySelector=q=>q==='[data-unknown-receipt]'?note:q==='#modal-title'?title:null;
 model.pending=true;
 ctx.receiptControl();
 assert.equal(note.textContent,'Kiểm tra biên nhận');
 model.pending=false;model.other=true;
 ctx.receiptControl();
 assert.equal(title.textContent,'Đã nhận bài');
 assert.match(note.textContent,/Xem Lịch sử/);
 assert.doesNotMatch(note.textContent,/Kiểm tra biên nhận|ở thẻ khác/);
 assert.equal(btn.textContent,'Xem Lịch sử');
 assert.equal(ctx.state.answers.k,'A');
 assert.equal(modal.open,true);
 assert.deepEqual([model.send,model.flush,model.read],[0,0,0]);
});
