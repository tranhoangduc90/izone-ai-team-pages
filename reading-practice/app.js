(async () => {
'use strict';
const {renderGradingStatus}=await import('../shared/grading-status.mjs?v=1');
const {ownedPracticeDraft,practiceRecovery,observePracticeDraft,savePracticeDraft,retryPracticeDraft,showPracticeComparison,refreshPracticeConnection,deferPracticeResume,practicePauseGuard,practiceResultMatches,practiceReplyMatches,practiceSubmitGuard,readPracticeSubmission,practiceDraftNotice,practiceSubmissionHint,rejectedPracticeReview,rememberPracticeRejection,showPracticeRecoveryNotice,reviewPracticeResume}=await import('../shared/practice-recovery-v1.mjs?v=27&k67=2612q&receipt=2712b');
const {expandPracticePulseAck}=await import('../shared/practice-pulse-ack.mjs?v=20261102-pulse1');
const {expandPracticeHistory,practiceHistoryPath}=await import('../shared/practice-history.mjs?v=20261102-history1');
const {createPracticeResultView,patchPracticeResultView,patchPracticeResultPart}=await import('../shared/practice-result-view.mjs?v=20261102-result1');
let serverCapabilities={};
const {restorePassageQuestion}=await import('./passage-position.mjs?v=20261226');
const AuthoredUI=await import('./authored-ui.js?k67=2712a&v=20261029-r3-labels2');
let AUTHORED_DEF=null;
// Nhận bài từ API sau bắt đầu. Nháp giữ trên máy; điểm, lượt và thời gian do máy chủ xác nhận.
let FULL_TIME=1200000;const TAB=crypto.randomUUID();
const app=document.querySelector('#app'),modal=document.querySelector('#modal'),explanationDialog=document.querySelector('#explanation-dialog');
const qa225=new URLSearchParams(location.search).get('qa225')==='1'
 && location.pathname.endsWith('/reading-practice/')
 && new URLSearchParams(location.search).get('lesson')==='67-practice-reading_c20_t3_p1_frozen_food'
 && !new URLSearchParams(location.search).has('documentId') && !location.hash.includes('classroom=');
const API=qa225?'https://ducizone.ddns.net/qa225-journey/reading/api':window.READING_CONFIG.apiBase.replace(/\/$/,'');
const MEMORY=qa225?'qa225:reading':'reading-practice67-identity';
const classroomRoute=/(?:^|[?&])classroom=/.test(location.hash.slice(1));
const ClassroomUI=classroomRoute?await import('../shared/classroom-practice-entry.mjs?v=20261205-practice2&picker=20261217'):null;
const classroomBinding=ClassroomUI?.classroomBindingFromHash(location.hash);
let classroomPreparation,stopClassroomRefresh;
const FROZEN_FOOD_CODE='67-practice-reading_c20_t3_p1_frozen_food';
const entryQuery=new URLSearchParams(location.search);
const {sharedLesson}=await import('../shared/practice-links.mjs?v=20261225');
const requestedLesson=classroomRoute||entryQuery.has('documentId')||location.pathname.endsWith('/teacher.html')
 ?(entryQuery.get('lesson')||'9'):sharedLesson('reading',entryQuery,'9');
if(requestedLesson===null){
 app.textContent='Mã bài trong đường dẫn bị thiếu hoặc không khớp. Hãy kiểm tra lại đường dẫn của bài bạn muốn mở.';
 return;
}
const docId=qa225?'qa225:reading':classroomBinding?'classroom:'+classroomBinding:entryQuery.get('documentId')||`lesson:${requestedLesson}`;
const personalEntry=entryQuery.has('documentId');
const forceNamePicker=!personalEntry&&entryQuery.get('fresh')==='1';
let entryValidated=false;
let sharedEntry=false,CLASSES=[],selectedClassId='',rosterGeneration=0;
const SESSION=`reading-practice67-session:${docId}`,ENTRY=`reading-practice67-entry:${docId}`;
const {createCourseStudentIdentity,requestMappingStudentIdentity}=await import('../shared/course-student-identity.js?v=20261018-identity-v1');
// QA never reads or modifies the browser's remembered production learner.
const courseIdentity=qa225?{
 read(){return {status:'empty'}},subscribe(){},isCurrent(){return false},automaticContext(){return null},async resolve(){return {status:'empty'}},pin(){},prepare(){return null},async commit(){return {status:'empty'}},
 async forget(){return {status:'ok'}},canRestoreSession(){return true}
}:createCourseStudentIdentity({product:'reading-practice',entry:docId,requestIdentity:requestMappingStudentIdentity});
const escape=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const btn=(label,action,style='',extra='')=>`<button type="button" class="button ${style}" data-action="${action}" ${extra}>${label}</button>`;
const textBtn=(label,action,extra='')=>`<button type="button" class="text-button" data-action="${action}" ${extra}>${label}</button>`;
const dateLabel=date=>new Date(date).toLocaleString('vi-VN',{hour:'2-digit',minute:'2-digit',day:'2-digit',month:'2-digit'});
const timeLabel=ms=>{const s=Math.max(0,Math.ceil(ms/1000));return `${String(Math.floor(s/60)).padStart(2,'0')}:${String(s%60).padStart(2,'0')}`;};
const normal=s=>String(s||'').trim().toLowerCase().replace(/\s+/g,' ');
// Cấu hình từ API quyết định phạm vi; bản cũ thiếu metadata vẫn đọc theo buổi 7.
let LESSON={lesson:7,title:'The steam car',book:18,test:3,passage:2,subtitle:'The successes and failures of the Doble brothers and their steam cars',questionIds:Array.from({length:13},(_,i)=>String(i+14)),groups:[{kind:'headings',label:'Matching Headings',start:14,end:20},{kind:'mcq',label:'Multiple Choice',start:21,end:23},{kind:'summary',label:'Summary Completion',start:24,end:26}]};
let KEY={};
const total=()=>LESSON.questionIds.length,firstQuestion=()=>+LESSON.questionIds[0],lastQuestion=()=>+LESSON.questionIds.at(-1);
const isRobots=()=>LESSON.groups[0].kind==='names';
function setLesson(lesson){
 if(lesson)LESSON=lesson;
 if(LESSON.totalMs)FULL_TIME=LESSON.totalMs;
 document.body.dataset.teacherCode=LESSON.code||'';
 KEY=Object.fromEntries(LESSON.questionIds.map(n=>[n,[]]));
 document.body.classList.toggle('lesson9',isRobots());
 document.body.classList.toggle('authored-reading',Boolean(LESSON.authored));
 document.title=`Reading thực chiến · Buổi ${LESSON.lesson} · ${LESSON.title}`;
 document.querySelectorAll('[data-lesson-title]').forEach(el=>el.textContent=`Reading thực chiến · Buổi ${LESSON.lesson}`);
}
// A slow link must not show the fallback lesson while its owner is being verified.
if((entryQuery.get('assignmentCode')||requestedLesson)===FROZEN_FOOD_CODE){
 document.title='Reading thực chiến · Buổi 13 · Frozen Food';
 document.querySelectorAll('[data-lesson-title]').forEach(el=>el.textContent='Reading thực chiến · Buổi 13');
}else setLesson();
let PASSAGE={},HEADINGS=[],MCQ=[],SUMMARY=[],NAMES=[],ENDINGS=[],EXPERTS=[],ENDING_OPTIONS=[],STUDENTS=[],identity,entryInfo,entryToken='',sessionToken='';
let db={students:{}},studentId='',route='',routeParams=new URLSearchParams(),lastTick=0,lastSave=0;
let saveError=false,simulatedOffline=false,toastTimeout,modalAction=null,fontSize=17,lease=null,queue=Promise.resolve(),debounce,networkFailed=false,busy=false,ready=false;
let activeMs=0,leaseBaseline=0,lastPulse=0,checkpointKey='',pendingOperation=null,pulsePending=false,activating=false;
let annotationLimit=100;
const jsonByteLength=value=>new TextEncoder().encode(JSON.stringify(value)).length;
const resultCache=new Map();
let backgroundExplanation=false;
let readingJournalBridge=null,readingJournalReady=null,readingJournalScope=null,readingJournalEpoch=0,readingJournalPending=0,lastJournalTimer='';
const readingDialogStates=new WeakMap();
function clearReadingJournal(){readingJournalEpoch++;readingJournalReady=null;readingJournalScope=null;lastJournalTimer='';try{readingJournalBridge?.clear();}catch{}}
function configureReadingJournal(context){
 const a=current();
 if(location.pathname.endsWith('/teacher.html')||!identity||!a){if(readingJournalScope)clearReadingJournal();return;}
 if(!context){if(readingJournalScope&&(readingJournalScope.studentRef!==identity.studentRef||readingJournalScope.classCode!==identity.classCode||readingJournalScope.attemptId!==a.id))clearReadingJournal();return;}
 if(context.studentRef!==identity.studentRef||context.classCode!==identity.classCode||context.attemptId!==a.id||context.attemptNo!==a.no){clearReadingJournal();return;}
 if(readingJournalScope?.bindingId!==context.bindingId)clearReadingJournal();
 readingJournalScope={bindingId:context.bindingId,studentRef:identity.studentRef,classCode:identity.classCode,attemptId:a.id,attemptNo:a.no};
 const epoch=readingJournalEpoch;
 readingJournalReady=import('./journal-route.mjs?v=ed0624b2eb1b').then(({startReadingPracticeJournalRoute})=>{
  if(epoch!==readingJournalEpoch)return null;
  readingJournalBridge??=startReadingPracticeJournalRoute(API+'/journal-events',{contextHeaders:()=>({
   ...(sessionToken?{Authorization:'Bearer '+sessionToken}:{}),
   ...(personalEntry&&entryValidated?{'X-Izone-Document':docId,'X-Izone-Assignment':entryInfo.assignmentCode}:{}),
  })});
  return readingJournalBridge.bind(context);
 }).catch(()=>null);
}
function emitReadingJournal(method,fields,traceId,requestId){
 if(!readingJournalReady||readingJournalPending>=64)return;
 const ready=readingJournalReady;readingJournalPending++;
 void ready.then(channel=>channel?.[method](fields,traceId,requestId)).catch(()=>{}).finally(()=>readingJournalPending--);
}
function readingJournalRequest(path,body){
 if(!readingJournalReady||!body||body.attemptId&&body.attemptId!==readingJournalScope?.attemptId)return null;
 const route=/^\/(begin|resume|reset|submit|pause|activate|pulse)(?:\?|$)/.exec(path)?.[1];if(!route)return null;
 const action=route==='pulse'?'checkpoint':route,traceId=body.operationId||crypto.randomUUID(),requestId=crypto.randomUUID(),started=performance.now();
 const fields={action,sequence:body.snapshot?.sequence??body.recovery?.snapshot?.sequence??current()?.sequence??0},ready=readingJournalReady;
 const checkpoint=action==='checkpoint'?ready.then(channel=>channel?.checkpoint(fields.sequence)):null;
 if(!checkpoint)emitReadingJournal('control',{...fields,phase:'sent'},traceId,requestId);
 let finished=false;
 return(phase,httpStatus,errorCode)=>{
  if(finished)return;finished=true;
  const known=['NETWORK','STALE_DRAFT','ATTEMPT_CLOSED','ATTEMPT_CHANGED','ORIGIN_DENIED','UNAUTHORIZED','STUDENT_NOT_ELIGIBLE','LEASE_LOST','LEASE_EXPIRED','LEASE_REACTIVATION_REQUIRED','ATTEMPT_PAUSED','TIME_NOT_EXHAUSTED','OPERATION_CONFLICT','INVALID_DRAFT'];
  const data={...fields,phase,...(httpStatus?{httpStatus}:{}),...(errorCode?{errorCode:known.includes(errorCode)?errorCode:'UNKNOWN'}:{}),durationMs:Math.min(600000,Math.max(0,Math.round(performance.now()-started)))};
  if(checkpoint){void checkpoint.then(finish=>finish?.(phase)).catch(()=>{});if(phase==='confirmed')return;}
  void ready.then(channel=>channel?.control(data,traceId,requestId)).catch(()=>{});
 };
}
function observeReadingTimer(state,reason='unknown'){
 try{
  const a=current();if(!a||a.id!==readingJournalScope?.attemptId)return;
  const why=({manual:'user',hidden:'hidden',offline:'offline',closed:'closed',identity:'identity',conflict:'conflict',NETWORK:'network',LEASE_LOST:'lease',LEASE_EXPIRED:'lease',LEASE_REACTIVATION_REQUIRED:'lease',storage:'storage',timeout:'timeout',user:'user'}[reason]||'unknown');
  const key=[readingJournalScope.bindingId,state,why].join(':');if(key===lastJournalTimer)return;lastJournalTimer=key;
  emitReadingJournal('timer',{state,reason:why,remainingMs:Math.max(0,Math.round(a.remainingMs)),activeMs:Math.max(0,Math.round(activeMs)),sequence:a.sequence});
 }catch{}
}
function observeReadingDialog(element,dialog,phase){
 try{
  if(!readingJournalScope||dialog==='explanation'&&explanationAttempt?.id!==readingJournalScope.attemptId||phase==='closed'&&element.open)return;
  const previous=readingDialogStates.get(element),key=readingJournalScope.bindingId+':'+dialog+':'+phase;if(previous===key)return;readingDialogStates.set(element,key);
  const r=element.getBoundingClientRect(),number=(value,min=0)=>Math.max(min,Math.min(20000,Math.round(value)));
  emitReadingJournal('dialog',{dialog,phase,visible:element.open&&r.width>0&&r.height>0&&r.right>0&&r.bottom>0&&r.x<innerWidth&&r.y<innerHeight,
   x:number(r.x,-20000),y:number(r.y,-20000),width:number(r.width),height:number(r.height),viewportWidth:number(innerWidth),viewportHeight:number(innerHeight)});
 }catch{}
}
let readingModalKind='confirmation';
const resultView=createPracticeResultView({root:app,api:API,context:resultTrackingContext,
 request:(path,options)=>request(path,undefined,false,false,options),
 loadResult:({signal,scope})=>serial(async()=>{signal.throwIfAborted();return request('/result/'+encodeURIComponent(scope.attemptId),undefined,false,false,{signal});}),
 acceptResult:acceptObservedResult,acceptProgress:acceptResultProgress,onRevoked:revokeResultView});
function resultTrackingContext(){
 if(route!=='result'||!sessionToken||!serverCapabilities.studentStateStream||!serverCapabilities.studentResultRevision||location.pathname.endsWith('/teacher.html'))return null;
 const a=record()?.attempts.find(value=>value.no===+(routeParams.get('attempt')||current()?.no));if(a?.status!=='submitted'||a.detailsLoaded===false||!resultCache.has(a.id))return null;
 return{token:sessionToken,initialResult:resultCache.get(a.id),scope:{bindingId:identity.bindingId,studentRef:identity.studentRef,assignmentId:identity.assignmentId,attemptId:a.id,attemptNo:a.no,code:LESSON.code},
  headers:{Authorization:'Bearer '+sessionToken,...(personalEntry&&entryValidated?{'X-Izone-Document':docId,'X-Izone-Assignment':entryInfo.assignmentCode}:{})}};
}
function putResultMarkup(markup,preserve){if(preserve)patchPracticeResultView(app,markup);else app.innerHTML=markup;}
function acceptObservedResult(data){
 if(!practiceResultMatches(identity,LESSON,record()?.attempts.find(a=>a.id===data?.attempt?.id),data))return;
 resultCache.set(data.attempt.id,data);apply(data,{preserve:true});MCQ=data.definition.mcq;resultScreen({preserve:true});
 if(explanationDialog.open&&explanationAttempt?.id===data.attempt.id){explanationAttempt=record().attempts.find(a=>a.id===data.attempt.id);backgroundExplanation=true;try{renderExplanation();}finally{backgroundExplanation=false;}}
}
function acceptResultProgress(value){
 const rec=record(),a=rec?.attempts.find(attempt=>attempt.id===value.attemptId);if(!a)return;
 const changedFirst=rec.firstCompleted!==value.firstCompleted;identity={...identity,...value.identity};
 rec.events=[...(rec.events||[]).filter(event=>event.attempt!==a.no),...value.events].sort((a,b)=>a.sequence-b.sequence);rec.firstCompleted=value.firstCompleted;networkFailed=false;
 if(changedFirst)resultScreen({preserve:true});else{patchPracticeResultPart(app,'[data-practice-docs]',docsNotice(a));patchPracticeResultPart(app,'.identity-bar',identityBar());}
}
function revokeResultView(){
 clearReadingJournal();
 resultView.close();closeExplanation();explanationDialog.replaceChildren();resultCache.clear();try{sessionStorage.removeItem(SESSION);}catch{}sessionToken='';studentId='';identity=null;app.replaceChildren();navigate('login');notify('Phiên xem kết quả đã đổi. Hãy xác nhận lại người học; bản nháp trên thiết bị vẫn được giữ.');
}

let explanationAttempt=null,explanationNumber=14,explanationTrigger=null;
let teacherGoogleScript;
let teacherReads,clearTeacherResult;
if(location.pathname.endsWith('/teacher.html')){
 try{
  const {createTeacherResultScope,clearTeacherResult:clearResult}=await import('../shared/practice-teacher-result.mjs?v=1');
  clearTeacherResult=clearResult;
  teacherReads=createTeacherResultScope('reading',()=>new URLSearchParams(location.hash.slice(1)).get('submission')||routeParams.get('submission'));
 }catch{
  app.textContent='Chưa tải được màn xem kết quả. Hãy tải lại trang.';
  return;
 }
}
const student=()=>({name:identity?.name});
const record=()=>db.students[studentId];
const current=()=>record()?.attempts.at(-1);
const countAnswered=a=>a?.detailsLoaded===false?a.answeredCount:Object.values(a?.answers||{}).filter(v=>String(v).trim()).length;
const resultFor=(a,start,end)=>a.result.rows.filter(r=>r.number>=start&&r.number<=end&&r.state==='correct').length;
const isOnline=()=>navigator.onLine&&!networkFailed;
function showActivity(label,busy=true,onRetry){
 const toast=document.querySelector('#toast'),host=document.createElement('span');
 clearTimeout(toastTimeout);
 toast.replaceChildren(host);toast.dataset.gradingActivity='';toast.hidden=false;
 renderGradingStatus(host,{label,busy});
 if(onRetry){
  const retry=document.createElement('button');
  retry.type='button';retry.textContent='Mở lại kết quả';
  retry.addEventListener('click',onRetry,{once:true});toast.append(' ',retry);
 }
 return ()=>{if(host.parentNode===toast){toast.replaceChildren();delete toast.dataset.gradingActivity;toast.hidden=true;}};
}
function notify(message,recovery=false,submission=null){
 // stopLocal changes the hash before the resume card exists. Wait for that
 // exact command's view instead of showing a toast on top of the actions.
 if(submission&&route==='exercise'&&!saveError){
  notify.held={submission,message};
  return;
 }
 if(recovery&&route==='resume'&&showPracticeRecoveryNotice(app,message))return;
 const t=document.querySelector('#toast');delete t.dataset.gradingActivity;t.textContent=message;t.hidden=false;clearTimeout(toastTimeout);toastTimeout=setTimeout(()=>t.hidden=true,4000);}
function footer(){return `<footer class="page-footer">IZONE · Reading thực chiến · Buổi ${LESSON.lesson}${hasAnnotationBackup()?textBtn('Xem Highlight/Note đã sao lưu','show-annotation-backup'):''}</footer>`;}
courseIdentity.subscribe(()=>{if(identity)notify('Người đã nhớ ở tab khác vừa đổi. Bài tại đây vẫn giữ nguyên người và nháp.');});
async function loginSelected(id,classCode,{selection=null,remember=true}={}){
 const expectedClass=sharedEntry?CLASSES.find(c=>c.id===classCode)?.classCode:classCode;
 const generation=rosterGeneration,form=document.querySelector('#login-form');
 const currentSelection=()=>generation===rosterGeneration&&(selection?courseIdentity.isCurrent(selection):
  form?.isConnected&&form.querySelector('#student-select').value===id&&form.querySelector('#class-select').value===classCode);
 const {accountTicket}=await import(qa225?'../shared/practice-account.js?tenant=qa225-reading':'../shared/practice-account.js?v=20261231-tab1&verifyBuild=3112c');
 if(!currentSelection())return false;
 const ticket=await accountTicket({classRef:expectedClass,studentRef:id,code:LESSON.code},Boolean(selection),selection?undefined:form.querySelector('#student-select').selectedOptions?.[0]?.textContent);
 if(!ticket||!currentSelection())return false;
 const context=selection?courseIdentity.automaticContext(selection):courseIdentity.prepare(id,expectedClass);
 const response=sharedEntry?await request('/shared-login',{code:LESSON.code,classId:classCode,studentRef:id},false,false,{ticket}):await request('/login',{entryToken,studentRef:id,classCode},false,false,{ticket});
 if(!currentSelection())return false;
 if(selection&&!courseIdentity.isCurrent(selection))throw new Error('Người đã nhớ vừa đổi. Chưa dùng phản hồi cũ; hãy mở lại bài.');
 if(!response.token||response.identity?.studentRef!==id||response.identity.classCode!==expectedClass
   ||(entryInfo?.bindingId&&response.identity.bindingId!==entryInfo.bindingId))throw new Error('Phiên trả về chưa khớp người và bài; chưa mở bài của người khác.');
 sessionToken=response.token;try{sessionStorage.setItem(SESSION,sessionToken);}catch{}
 apply(response);recoverLocal();
 courseIdentity.pin(id);
 const remembered=await courseIdentity.commit(context,{automatic:Boolean(selection),remember}).catch(()=>null);
 // A later login may already be running an exercise. Navigation would pause it.
 if(sessionToken!==response.token||generation!==rosterGeneration||(!selection&&!currentSelection()))return false;
 if(remembered){
  if(!['ok','empty'].includes(remembered.status))notify('Bài đã mở đúng người; trình duyệt chưa nhớ được cho bài tiếp theo.');
 }else notify('Bài đã mở đúng người; trình duyệt chưa nhớ được cho bài tiếp theo.');
 navigate(['running','paused'].includes(current()?.status)?'resume':'prep');
}
async function autoLoginRemembered(){
 if(forceNamePicker)return false;
 if(sessionToken)return true;
 let selected;
 if(sharedEntry&&!selectedClassId){
  selected=await courseIdentity.resolve({allowedClassCodes:CLASSES.map(c=>c.classCode)});
  if(selected.status!=='unique')return false;
  selectedClassId=CLASSES.find(c=>c.classCode===selected.alias.classCode)?.id||'';
  if(!selectedClassId)return false;
  STUDENTS=(await request(`/library/${encodeURIComponent(requestedLesson)}/classes/${encodeURIComponent(selectedClassId)}`)).students;
 }
 const classCode=sharedEntry?CLASSES.find(c=>c.id===selectedClassId)?.classCode:entryInfo?.classCode;
 if(selected){
  // Kết quả vừa xác minh vẫn thuộc lượt mở này, không cache quyền qua lượt sau.
  if(!courseIdentity.isCurrent(selected)||!STUDENTS.some(s=>(s.id||s.studentRef)===selected.alias.studentRef))return false;
 }else selected=await courseIdentity.resolve({classCode,studentRefs:STUDENTS.map(s=>s.id||s.studentRef),expectedRef:personalEntry?entryInfo?.selectedStudentRef:''});
 if(selected.status==='wrong_owner'){notify('Link bài thuộc người khác với người đã nhớ. Hãy kiểm tra link hoặc dùng Đổi người học.');return false;}
 if(selected.status!=='unique')return false;
 return (await loginSelected(selected.alias.studentRef,sharedEntry?selectedClassId:classCode,{selection:selected}))!==false;
}
let changingStudent=false,resumeGeneration=0;
async function changeStudent(){
 delete resume.afterPause;
 const comparison=app.querySelector('.resume-card details[open]');
 if(comparison)comparison.open=false;
 if(changingStudent)return;
 resultView.close();
 // recoverLocal marks a paused read-only copy with a null owner. Leaving
 // that view must not advance the sequence before an answer is chosen.
 const leaving=current();
 if(leaving&&!(leaving.status==='paused'&&leaving.owner===null)&&!persist(false))return;
 changingStudent=true;
 resultRead++;
 try{
  pause('identity',false);
  resumeGeneration++;
  await queue;
  if(!classroomBinding){
   let forgotten;
   try{forgotten=await courseIdentity.forget();}catch{forgotten=null;}
   if(forgotten?.status!=='empty'){notify('Chưa đổi được người học. Bài và nháp vẫn được giữ.');return;}
  }
  try{sessionStorage.removeItem(SESSION);}catch{}
  clearReadingJournal();
  sessionToken='';studentId='';identity=null;navigate('login');
 }finally{changingStudent=false;}
}

function completionCopy(a){const first=record()?.firstCompleted;return a.no===1?'Hoàn thành ngay từ lần đầu.':first&&first!==a.no?`Kết quả lượt luyện lại số ${a.no} · Lần hoàn thành đầu tiên: lượt ${first}.`:`Hoàn thành sau ${a.no-1} lần reset · Kết quả của lần làm bài số ${a.no}.`;}
function identityBar(){return `<div class="identity-bar"><span><strong>${escape(identity?.name)}</strong> <span>· Lớp ${escape(identity?.classCode)}</span></span>${textBtn('Đổi người học','change-student')}</div>`;}
function cacheKey(){return `reading-practice67-draft:${identity?.bindingId}`;}
function annotationBackupKey(){return `${cacheKey()}:annotations:${current()?.id}`;}
function hasAnnotationBackup(){
 if(!identity||!current())return false;
 try{return Boolean(ownedPracticeDraft(localStorage.getItem(annotationBackupKey()),identity));}catch{return false;}
}
function showAnnotationBackup(){
 try{
  const saved=ownedPracticeDraft(localStorage.getItem(annotationBackupKey()),identity);
  if(saved?.attemptId!==current()?.id||!Array.isArray(saved.snapshot?.annotations))return;
  const items=saved.snapshot.annotations.map(a=>`<li>${escape(a.quote)}${a.note?`<p>${escape(a.note)}</p>`:''}</li>`).join('');
  const answers=Object.entries(saved.snapshot.answers||{}).filter(([,value])=>String(value).trim())
   .map(([number,value])=>`<li>Câu ${escape(number)} · ${escape(value)}</li>`).join('');
  openModal('Bản đã sao lưu trên thiết bị',
   `<p>Bản trên thiết bị của lần làm này.</p>${answers?`<details><summary>Đáp án</summary><ul>${answers}</ul></details>`:''}<ol>${items}</ol>`,
   'Đóng',()=>{});
 }catch{notify('Chưa đọc được bản Highlight/Note trên thiết bị.');}
}
function snapshot(){const a=current();return{answers:a.answers,flags:a.flags,notes:a.notes,annotations:a.annotations,scroll:a.scroll,activeQuestion:a.activeQuestion,tab:a.tab,mobilePane:a.mobilePane||'passage',notesOpen:!!a.notesOpen,highlighted:a.highlighted,sequence:a.sequence,activeMs:Math.round(activeMs)};}
function persist(schedule=true,grant,confirmed){
 // After a tab handoff the new owner keeps the draft. Operation receipts stay in sessionStorage.
 if(!current()||!lease?.id)return true;
 try{
  const a=current(),sequence=a.sequence+1;
  const reviewOwner={bindingId:identity.bindingId,studentRef:identity.studentRef,classCode:identity.classCode,assignmentId:identity.assignmentId??null};
  const draft={reviewOwner,attemptId:a.id,lease,snapshot:{...snapshot(),sequence},remainingMs:a.remainingMs,pendingOperation};
  const scope={product:'reading',bindingId:identity.bindingId,studentRef:identity.studentRef,classCode:identity.classCode,assignmentId:identity.assignmentId,attemptId:a.id};
  const key=cacheKey();
  let accepted;
  try{accepted=savePracticeDraft(localStorage,key,draft,scope,TAB,grant,confirmed);}
  catch(error){persist.failed={scope,tabId:TAB,key,raw:JSON.stringify(draft)};throw error;}
  persist.failed=null;
  if(!accepted){
   clearTimeout(debounce);lastTick=0;a.status='paused';a.pauseReason='conflict';lease=null;
   observeReadingTimer('paused','conflict');closeModal();navigate('resume');return false;
  }
  a.sequence=draft.snapshot.sequence;lastSave=performance.now();
  if(schedule&&route==='exercise'&&current().status==='running'){clearTimeout(debounce);debounce=setTimeout(()=>sendPulse(),500);}return true;
 }catch{saveError=true;lastTick=0;if(current())current().status='paused';observeReadingTimer('paused','storage');showStorageError();return false;}
}
function retryStorage(){
 const a=current(),failed=persist.failed;
 if(!failed){
  saveError=false;
  recoverLocal();
  if(!saveError)render();
  return;
 }
 try{
  const scope={product:'reading',bindingId:identity.bindingId,studentRef:identity.studentRef,classCode:identity.classCode,assignmentId:identity.assignmentId,attemptId:a.id};
  const result=retryPracticeDraft(localStorage,failed,scope,TAB,lease);
  if(!result)return showStorageError();
  persist.failed=null;saveError=false;
  if(result==='separate'){
   lease=null;a.status='paused';a.pauseReason='conflict';navigate('resume');return;
  }
  a.sequence=JSON.parse(failed.raw).snapshot.sequence;lastSave=performance.now();render();
 }catch{saveError=true;showStorageError();}
}
function showStorageError(){app.innerHTML=`<section class="notice-panel card card-pad"><h1>Chưa lưu được bài trên thiết bị</h1><p>Đồng hồ đã dừng. Giữ nguyên tab và cho phép trình duyệt lưu dữ liệu để bảo toàn phần vừa nhập.</p>${btn('Thử lưu lại','retry-save')}</section>`;}
let active67=false, seen67=null, busy67=null, assigned67='', glossary67=false;
function before67(){
 if(!active67||current()||!sessionToken||sessionToken===seen67||classroomBinding&&!classroomPreparation?.canBegin)return false;
 if(busy67===sessionToken)return true;
 const token=busy67=sessionToken, owner=identity?.bindingId;
 const live=()=>token===sessionToken&&identity?.bindingId===owner&&route==='prep';
 app.replaceChildren();
 const notice=document.createElement('p');notice.setAttribute('role','status');
 notice.textContent='Đang kiểm tra phần ôn của em…';app.append(notice);
 import('./k67.mjs?v=2712a&hint=cb6a442d8806').then(m=>m.prepare67(data=>request('/pre-homework/k67',data),live)).then(result=>{
   if(!live())return;
   if(result.lesson)setLesson(result.lesson);
   assigned67=result.enabled?result.scope||'':'';
   if(assigned67&&preparationLessons.has(LESSON.code))glossary67=true;
   seen67=token;prep();
 }).catch(()=>{
   if(!live())return;
   notice.textContent='Chưa đọc được tiến độ. Bài chính chưa tính giờ. ';
   const b=document.createElement('button');b.textContent='Thử lại';b.onclick=()=>prep();notice.append(b);
 }).finally(()=>{if(busy67===token)busy67=null});
 return true;
}
function apply(response,{preserve=false}={}){
 // Compact pulse receipts carry the same owner and omit lesson configuration.
 const sameLearner67=!!identity?.bindingId&&identity.bindingId===response.identity?.bindingId;
 if(!sameLearner67){seen67=null;assigned67='';glossary67=false}
 if(!sameLearner67||!preserve||response.hasSupport67!==undefined)active67=!!response.hasSupport67;
 if(!preserve&&response.definition)glossary67=!!response.gloss67?.length;
 if(response.gloss67?.length)glossary67=true;

 if(classroomBinding&&response.preparation)classroomPreparation=response.preparation;
 const journalContext=response.readingJournal;
 if(Number.isSafeInteger(response.annotationLimit)&&response.annotationLimit>0)annotationLimit=response.annotationLimit;
 response=expandPracticeHistory(response,{identity,attempts:record()?.attempts});
 for(const attempt of response.attempts||[])if(attempt.detailsLoaded===false)resultCache.delete(attempt.id);
 serverCapabilities=response.capabilities||{};
 setLesson(response.lesson);
 identity=response.identity;studentId=identity.studentRef;checkpointKey=cacheKey();
 if(response.gloss67?.length){
  const owner=identity.bindingId,token=sessionToken;
  const live=()=>glossary67&&identity?.bindingId===owner&&sessionToken===token;
  import('./k67.mjs?v=2712a&hint=cb6a442d8806').then(m=>{if(live())m.bindGloss(response.gloss67,live,index=>{
   if(live())void request('/pre-homework/k67',{action:'signal',event:'lookup',index}).catch(()=>{});
  })});
 }
 const local=current();db.students[studentId]={attempts:response.attempts,events:response.events,firstCompleted:response.firstCompleted};
 const a=current();if(preserve&&local&&a?.id===local.id&&a.status==='running'&&local.sequence>=a.sequence){Object.assign(a,snapshotFrom(local));a.remainingMs=Math.min(local.remainingMs,a.remainingMs);a.owner=TAB;}
 if(response.definition){AUTHORED_DEF=response.definition;({passage:PASSAGE,headings:HEADINGS,mcq:MCQ,summary:SUMMARY,names:NAMES=[],endings:ENDINGS=[],experts:EXPERTS=[],endingOptions:ENDING_OPTIONS=[]}=response.definition);}
 if(response.lease){lease=response.lease;activeMs=0;leaseBaseline=a.usedMs;a.owner=TAB;pendingOperation=null;}
 configureReadingJournal(journalContext);if(a?.status==='submitted')observeReadingTimer('submitted',a.method==='timeout'?'timeout':'user');
 return a;
}
function snapshotFrom(a){return{answers:a.answers,flags:a.flags,notes:a.notes,annotations:a.annotations,scroll:a.scroll,activeQuestion:a.activeQuestion,tab:a.tab,mobilePane:a.mobilePane,notesOpen:a.notesOpen,highlighted:a.highlighted,sequence:a.sequence};}
async function request(path,body,teacher=false,keepalive=false,{signal,ticket}={}){
 const timeout=ticket?18000:path==='/classroom-login'?22000:5000;
 if(!teacher)path=practiceHistoryPath(path);
 let token=sessionToken;
 if(teacher){try{token=sessionStorage.getItem('reading-teacher-token');}catch{token='';}}
 const journalFinish=teacher?null:readingJournalRequest(path,body);
 let response;try{
  let options={method:body?'POST':'GET',headers:{...(ticket?{'X-Izone-Practice-Account':ticket}:{}),...(body?{'Content-Type':'application/json'}:{}),...(token?{Authorization:`Bearer ${token}`}:{ }),...(personalEntry&&entryValidated&&!teacher?{'X-Izone-Document':docId,'X-Izone-Assignment':entryInfo.assignmentCode}:{}),...(classroomBinding&&identity?.documentId&&!teacher?{'X-Izone-Document':identity.documentId,'X-Izone-Assignment':requestedLesson}:{})},...(body?{body:JSON.stringify(body)}:{}),signal:signal?AbortSignal.any([signal,AbortSignal.timeout(timeout)]):AbortSignal.timeout(timeout),keepalive};
  if(teacher){const {teacherSessionRequestOptions}=await import('../shared/teacher-session-client.js?startup=20261026-v2');options=teacherSessionRequestOptions({...options,cache:'no-store'});}
  response=await fetch(`${API}${path}`,options);}
 catch(error){journalFinish?.('unknown',undefined,'NETWORK');if(signal?.aborted)throw signal.reason||error;networkFailed=true;throw Object.assign(new Error('Chưa kết nối được máy chủ. Bài đã tạm dừng; bản nháp được giữ trên thiết bị.'),{code:'NETWORK'});}
 let value;try{value=await response.json();}catch(error){journalFinish?.('unknown',response.status);throw Object.assign(error,{status:response.status});}
 journalFinish?.(response.ok?'confirmed':'rejected',response.status,value?.error?.code);
 if(!response.ok)throw Object.assign(new Error(value.error.message),{status:response.status,code:value.error.code});networkFailed=false;return value;
}
function serial(fn){const next=queue.then(fn);queue=next.catch(()=>{});return next;}
function consumeTime(){const a=current();if(!a||a.status!=='running'||a.owner!==TAB||!lastTick)return;const now=performance.now(),delta=now-lastTick;activeMs+=delta;a.remainingMs=Math.max(0,FULL_TIME-leaseBaseline-activeMs);lastTick=now;}
function setActivating(value){activating=value;document.querySelectorAll('[data-action="request-reset"],[data-action="request-submit"]').forEach(button=>button.disabled=value||!isOnline());}
async function sendPulse(){
 if(route!=='exercise'||current()?.status!=='running'||busy||pulsePending||activating)return;
 pulsePending=true;lastPulse=performance.now();
 clearTimeout(debounce);
 return serial(async()=>{
  if(route!=='exercise'||current()?.status!=='running')return;
  consumeTime();rememberScroll();if(!persist(false))return;
  const id=current().id,proof=lease,draft=structuredClone(snapshot());
  try{let response=await request('/pulse'+(serverCapabilities.compactPulseAck?'?ack=compact-v1':''),{attemptId:id,lease:proof,snapshot:draft});
   if(current()?.id!==id||lease?.id!==proof.id)return;
   response=expandPracticePulseAck(response,{identity,lesson:LESSON,record:record(),lease:proof,snapshot:draft,capabilities:serverCapabilities});
   if(response.attempts.at(-1)?.status!=='submitted'&&(current().status!=='running'||route!=='exercise'))return;
   apply(response,{preserve:true});activeMs=Math.max(activeMs,current().usedMs-leaseBaseline);savedStatus('Đã lưu trên máy chủ');
   if(current().status==='submitted'){lease=null;lastTick=0;await loadResult(current().no);}
  }catch(e){if(current()?.id!==id||!proof?.id||lease?.id!==proof.id)return;stopLocal(e.code);notify(e.message);}
 }).finally(()=>pulsePending=false);
}
function savedStatus(text){const el=document.querySelector('.autosave-status');if(el)el.textContent=text;}
// A reviewed retry uses an archived command. Never persist it over another draft on failure.
function stopLocal(reason,preserveDraft=false){consumeTime();rememberScroll();lastTick=0;clearTimeout(debounce);if(current()){current().status='paused';current().pauseReason=reason;if(!preserveDraft)persist(false);observeReadingTimer('paused',reason);}closeModal();if(!saveError)navigate('resume');}
function tick(){if(current()?.status!=='running'||route!=='exercise')return;if(document.hidden||!navigator.onLine){pause(document.hidden?'hidden':'offline');return;}consumeTime();updateProgress();if(performance.now()-lastSave>900)persist(false);if(current().remainingMs<=0){finish('timeout');return;}if(performance.now()-lastPulse>4500)sendPulse();}
function clearPendingOperation(){
 pendingOperation=null;
 try{sessionStorage.removeItem(`reading-operation:${identity.bindingId}`);}catch{}
}
async function perform(action,payload,reviewed=false,reviewedRaw){
 const sentOwner=identity,sentAttempt=current();
 if(busy||activating||changingStudent)return;busy=true;clearTimeout(debounce);
 const generation=resumeGeneration,staleResume=()=>action==='resume'&&generation!==resumeGeneration;
 const op=pendingOperation?.action===action?pendingOperation:{action,payload:{operationId:crypto.randomUUID(),...payload}};
 if(action==='submit'&&op!==pendingOperation)op.payload=JSON.parse(JSON.stringify(op.payload));
 pendingOperation=op;
 let reservation,received=false;
 const guarded=action==='resume'||action==='submit';
 const activeLesson=()=>LESSON;
 const scopeAtSend=()=>JSON.stringify([activeLesson()?.code,activeLesson()?.lesson,identity?.bindingId,identity?.studentRef,identity?.classCode,identity?.assignmentId,current()?.id,current()?.leaseId]);
 const sentScope=guarded?scopeAtSend():null;
 const liveSubmit=action==='submit'?practiceSubmitGuard(op,()=>({
  changingStudent,token:sessionToken,operation:pendingOperation,scope:scopeAtSend(),attempt:current(),lease
 })):null;
 const clearActivity=action==='submit'?showActivity('Đang gửi bài…'):null;
 try{sessionStorage.setItem(`reading-operation:${identity.bindingId}`,JSON.stringify(op));if(!reviewed&&!persist(false))return;
 if(reviewed&&action==='submit'){
  try{reservation=rememberPracticeRejection(localStorage,'reading',identity,sentAttempt,op,crypto.randomUUID());}catch{}
  if(!reservation){notify('Chưa thể giữ bản đối chiếu trên thiết bị. Chưa gửi lại bài. Giữ thẻ này mở và kiểm tra dung lượng.',true);return;}
 }
 const observed=action==='submit'?undefined:observePracticeDraft(localStorage,cacheKey());
 await serial(async()=>{
  if(action==='submit'){
   const saved=await readPracticeSubmission({identity:sentOwner,lesson:activeLesson(),attempt:sentAttempt,operation:op,tab:TAB,
    live:liveSubmit,send:()=>request(`/${action}`,op.payload),read:()=>request('/state')});
   if(!liveSubmit())return;
   if(!saved){if(reviewed){notify('Chưa xác minh được phản hồi cho lượt này. Giữ thẻ đang mở và chọn “Chỉ kiểm tra kết quả”.',true);return;}throw Error('Chưa xác minh được phản hồi cho lượt này. Giữ thẻ đang mở và nhấn Tiếp tục để kiểm tra lại.');}
   received=true;
   lastTick=0;clearTimeout(debounce);
   apply(saved);lease=null;clearPendingOperation();
   await loadResult(current().no);
   return;
  }
  const response=await request(`/${action}`,op.payload);
  if(staleResume())return;
  received=true;
  if(guarded){
   if(identity!==sentOwner||current()!==sentAttempt||pendingOperation!==op||sentScope!==scopeAtSend())return;
   if(!practiceReplyMatches(identity,activeLesson(),sentAttempt,response,TAB)){
    notify('Chưa xác minh được phản hồi cho lượt này. Giữ thẻ đang mở và nhấn Tiếp tục để kiểm tra lại.',true);
    return;
   }
  }
  clearPendingOperation();
  apply(response);
  const grant=response.lease?.id&&observed?{...observed,leaseId:response.lease.id,attemptId:current()?.id,reviewedRaw}:undefined;
  if(!persist(false,grant,op))return;
  lastPulse=performance.now();
  if(current()?.status==='submitted'){lastTick=0;await loadResult(current().no);}else if(response.lease){
   // Đề mở sau ACK tạo lượt. Gửi mốc kích hoạt cùng lúc mở đề, không chờ thêm ACK để chạy giờ.
   const id=current().id,proof=lease;current().status='running';lastTick=performance.now();activating=true;busy=false;observeReadingTimer('running','user');navigate('exercise');
   try{const activated=await request('/activate',{attemptId:id,lease:proof});if(!staleResume()&&current()?.id===id&&lease?.id===proof.id&&current().status==='running'&&route==='exercise')apply(activated,{preserve:true});}finally{setActivating(false);}
  }else{lastTick=0;current().status='paused';lease=null;navigate('resume');}
 });}catch(e){
  if(staleResume())return;
  if(!received&&action==='submit'&&!liveSubmit())return;
  const refused=!received&&reviewed&&action==='submit'&&e.status===409&&e.code==='STALE_DRAFT';
  if(!received&&guarded&&!refused&&(identity!==sentOwner||current()!==sentAttempt||pendingOperation!==op||sentScope!==scopeAtSend()))return;
  if(refused){
   let saved=false;
   const reject=reservation;
   reservation=null;
   try{saved=reject(true);}catch{}
   if(pendingOperation!==op||identity!==sentOwner||current()!==sentAttempt||sentScope!==scopeAtSend())return;
   pendingOperation={...op,rejectedDraft:true};
   try{sessionStorage.setItem(`reading-operation:${identity.bindingId}`,JSON.stringify(pendingOperation));}catch{}
   e.message=saved?'Bản gửi trước đã bị từ chối. Nhấn Tiếp tục để đối chiếu nháp, không gửi lại bản đó.':'Chưa giữ được bản bị từ chối. Giữ thẻ này mở và kiểm tra dung lượng thiết bị.';
  }else if(['ANNOTATION_LIMIT','DRAFT_TOO_LARGE','INVALID_DRAFT'].includes(e.code))clearPendingOperation();
  if(['PRE_HOMEWORK_REQUIRED','FROZEN_PRE_HOMEWORK_REQUIRED','READING14_PRE_REQUIRED','PRE_HOMEWORK_STATUS_UNAVAILABLE'].includes(e.code)&&['begin','reset'].includes(action)){
   clearPendingOperation();
   if(action==='reset'&&current()?.status==='running')pause('manual',false);
   if(saveError)return;
   stopClassroomRefresh?.();resultView.close();closeExplanation();
   document.body.classList.remove('reading','cbt-mode');
   supportPreparation(true,()=>navigate(current()?.status==='submitted'?'prep':current()?'resume':'prep'));
  }else{stopLocal(e.code,reviewed&&action==='submit');notify(e.message,reviewed||action==='resume'||action==='submit',action==='submit'?pendingOperation:null);}
 }finally{try{reservation?.(false);}catch{}clearActivity?.();busy=false;}
}
function begin(){if(classroomBinding&&!classroomPreparation?.canBegin)return;if(current()?.status==='submitted'){loadResult(current().no);return;}if(current())return resume();perform('begin',{owner:TAB});}
let readingStatusPending=false;
async function retryPendingOperation(operation){
 if(readingStatusPending||busy||changingStudent)return;
 readingStatusPending=true;
 const bindingId=identity?.bindingId,generation=resumeGeneration;
 const owner={...identity};
 const unchanged=()=>generation===resumeGeneration&&pendingOperation===operation&&
  ['bindingId','studentRef','classCode','assignmentId'].every(field=>identity?.[field]===owner[field]);
 try{
  const incomplete=()=>notify('Chưa xác nhận được lượt làm bài. Giữ thẻ này mở và thử Tiếp tục khi kết nối ổn định.',true);
  const valid=value=>typeof value==='string'&&value.trim().length>0;
  if(!valid(bindingId)||!valid(operation?.payload?.operationId))return incomplete();
  const saved=await request('/state');
  if(!unchanged())return;
  if(!valid(saved?.identity?.bindingId)||!Array.isArray(saved.attempts))return incomplete();
  if(saved.identity.bindingId!==bindingId)return;
  if(['studentRef','classCode','assignmentId'].some(field=>saved.identity[field]!==owner[field]))return incomplete();
  const latest=saved.attempts.at(-1);
  if(operation.action!=='begin'&&(!valid(operation.payload.attemptId)||!latest))return incomplete();
  if(saved.attempts.length&&(!valid(latest?.id)||!['running','paused','submitted'].includes(latest.status)||
      (latest.status==='submitted'&&(!Number.isSafeInteger(latest.no)||latest.no<1))))return incomplete();
  if(latest?.status==='submitted'||latest&&operation.payload.attemptId&&latest.id!==operation.payload.attemptId){
   clearPendingOperation();apply(saved);recoverLocal();
   if(latest.status==='submitted')await loadResult(latest.no);
   else navigate('resume');
   return;
  }
  // A previous tab may have stored a rejected reset before this UI understood the lesson.
  // The same live attempt is still current. Continuing it must never confirm a reset.
  if(LESSON.code===FROZEN_FOOD_CODE&&operation.action==='reset'&&latest?.id===operation.payload.attemptId){
   clearPendingOperation();resume();return;
  }
  await perform(operation.action,operation.payload);
 }catch(error){if(unchanged())notify(error.message,true);}
 finally{readingStatusPending=false;}
}
function resume(){
 if(changingStudent)return;
 if(resume.afterPause){resume.afterPause();return;}
 if(!navigator.onLine){notify('Khôi phục kết nối trước khi tiếp tục.');return;}
 if(pendingOperation?.action==='submit')return reviewResume();
 if(pendingOperation){void retryPendingOperation(pendingOperation);return;}
 const a=current();if(!a)return begin();
 let recovery;
 try{const local=ownedPracticeDraft(localStorage.getItem(cacheKey()),identity);
  recovery=practiceRecovery(a,local);
  if(recovery&&recovery.snapshot.sequence===a.sequence&&!Array.isArray(recovery.snapshot.annotations))return reviewResume();
  if(recovery){
   if(recovery.snapshot.annotations.length>annotationLimit||!fitsResume(a.id,recovery)){
    reviewRecoveryAnnotations(a.id,local);
    return;
   }
  }
 }catch{notify('Chưa đọc được nháp. Giữ thẻ này mở và kiểm tra bộ nhớ thiết bị.');return;}
 if(recovery&&recovery.snapshot.sequence===a.sequence)return reviewResume();
 perform('resume',{attemptId:a.id,owner:TAB,...(recovery?{recovery}:{})});
}
function reviewResume(receiptOnly=false){
 if(busy||activating||changingStudent||modal.open)return;
 const attempt=current();
 if(!attempt)return;
 if(receiptOnly&&(route!=='resume'||!navigator.onLine||!practiceSubmissionHint(pendingOperation,attempt)||pendingOperation.rejectedDraft))return;
 const token={};reviewResume.active=token;
 const read=()=>({identity,lesson:LESSON,attempt:current(),operation:pendingOperation,
  ready:reviewResume.active===token&&!busy&&!activating&&!changingStudent&&!modal.open&&navigator.onLine&&route==='resume'});
 const review={
  read,storage:localStorage,key:cacheKey(),product:'reading',tab:TAB,notify:message=>notify(message,true),snapshotFrom,modal,
  state:()=>request('/state'),
  result:(saved,no)=>{apply(saved);lease=null;clearPendingOperation();void loadResult(no);}
 };
 // Keep write callbacks out of the receipt check even if an older module is cached.
 if(receiptOnly){
  notify('Đang kiểm tra kết quả…',true);
  void reviewPracticeResume({...review,receiptOnly:true});
  return;
 }
 void reviewPracticeResume({
  ...review,openModal,closeModal:()=>closeModal(),
  retry:op=>{pendingOperation=op;return perform('submit',op.payload,true);},
  resume:(recovery,reviewedRaw)=>{
   if(recovery&&(!Array.isArray(recovery.snapshot.annotations)||recovery.snapshot.annotations.length>annotationLimit||!fitsResume(attempt.id,recovery))){
    notify('Bản đã chọn vượt giới hạn lưu. Giữ thẻ này mở và kiểm tra lại Highlight/Note.');return;
   }
   perform('resume',{attemptId:attempt.id,owner:TAB,...(recovery?{recovery}:{})},true,reviewedRaw);
  }
 });
}
function fitsResume(attemptId,recovery){
 return jsonByteLength({attemptId,owner:TAB,operationId:TAB,recovery})<=512*1024;
}
function reviewRecoveryAnnotations(attemptId,local){
 const annotations=local.snapshot.annotations;
 const choices=annotations.map((a,index)=>`<li><label><input type="checkbox" value="${index}" checked> ${escape(a.quote)}${a.note?` · ${escape(a.note)}`:''}</label></li>`).join('');
 const selected=()=>Array.from(modal.querySelectorAll('input:checked'),input=>annotations[Number(input.value)]);
 const recover=items=>({snapshot:{...local.snapshot,annotations:items},lease:local.lease});
 const body=`<p>Chọn tối đa ${annotationLimit} mục vừa dung lượng gửi. Đáp án được giữ. Bản Highlight/Note đầy đủ vẫn xem được trên thiết bị.</p><p role="status" data-recovery-status></p><ol>${choices}</ol>`;
 let selectedRecovery;
 openModal('Chọn Highlight/Note để tiếp tục',body,'Tiếp tục với mục đã chọn',()=>{
  if(current()?.id!==attemptId||!selectedRecovery)return;
  try{localStorage.setItem(annotationBackupKey(),JSON.stringify(local));}
  catch{notify('Chưa giữ được bản Highlight/Note đầy đủ trên thiết bị. Hãy giữ trang này mở.');return;}
  perform('resume',{attemptId,owner:TAB,recovery:selectedRecovery});
 });
 const update=()=>{
  const items=selected(),value=recover(items),valid=items.length<=annotationLimit&&fitsResume(attemptId,value);
  selectedRecovery=valid?value:null;
  modal.querySelector('[data-recovery-status]').textContent=`${items.length} mục đã chọn${valid?'':' · hãy bỏ chọn thêm mục'}`;
  modal.querySelector('[data-action="confirm-modal"]').disabled=!valid;
 };
 modal.querySelector('ol').addEventListener('change',update);
 update();
}
function pause(reason='manual',shouldRender=true){
 const a=current();if(!a||a.status!=='running'||a.owner!==TAB)return;
 consumeTime();rememberScroll();if(!persist(false))return;
 const input={attemptId:a.id,lease,snapshot:snapshot()};
 a.status='paused';a.pauseReason=reason;lastTick=0;clearTimeout(debounce);closeModal();
 observeReadingTimer('paused',reason);
 const keepalive=reason==='hidden'||reason==='closed';
 // A large draft is already stored locally and can be recovered with the same lease.
 const sameOwner=practicePauseGuard(identity,LESSON);
 let task;
 if(navigator.onLine&&(!keepalive||jsonByteLength(input)<=64*1024))task=serial(async()=>{
  if(!sameOwner(identity,LESSON))return;
  try{
   const response=await request('/pause',input,false,keepalive);
   if(!changingStudent&&sameOwner(identity,LESSON)&&current()?.id===input.attemptId&&lease?.id===input.lease.id){
    apply(response,{preserve:true});if(current().status==='submitted'){lease=null;await loadResult(current().no);}else if(!persist(false))return;
   }
  }catch(e){if(sameOwner(identity,LESSON))notify(e.message);}
 });
 if(task)deferPracticeResume(resume,task,()=>({
  binding:identity?.bindingId,student:identity?.studentRef,attempt:current()?.id,lease:lease?.id,
  ready:!changingStudent&&sameOwner(identity,LESSON)&&route==='resume'&&current()?.status==='paused'&&!saveError&&!busy
 }));
 if(shouldRender&&!saveError)navigate('resume');
}
function finish(method){if(busy||activating||!lease?.id||!current()||!['running','paused'].includes(current().status))return;consumeTime();rememberScroll();lastTick=0;if(!persist(false))return;perform('submit',{attemptId:current().id,lease,snapshot:snapshot(),method});}
function reset(){if(busy||activating)return;consumeTime();rememberScroll();lastTick=0;const a=current();perform('reset',{attemptId:a.id,owner:TAB,...(['running','paused'].includes(a.status)&&lease?{lease,snapshot:snapshot()}:{} )});}
let resultRead=0,clearResultRetry;
async function loadResult(no){
 if(changingStudent)return;
 clearResultRetry?.();clearResultRetry=null;
 const a=record()?.attempts.find(a=>a.no===+no);if(!a)return;
 const sameOwner=practicePauseGuard(identity,LESSON),target=a.id,latest=current()?.id;
 const token=sessionToken,hash=location.hash,read=++resultRead;
 const currentRead=()=>!changingStudent&&read===resultRead&&sameOwner(identity,LESSON)&&
  token===sessionToken&&hash===location.hash&&current()?.id===latest&&
  record()?.attempts.find(item=>item.no===+no)?.id===target;
 if(a.status==='submitted'&&(a.detailsLoaded===false||!resultCache.has(a.id))){
  const clearActivity=showActivity('Đã nộp · Đang mở kết quả');
  try{
   const response=await request('/result/'+encodeURIComponent(a.id));
   if(!currentRead())return;
   if(!practiceResultMatches(identity,LESSON,a,response))throw Error('RESULT_MISMATCH');
   resultCache.set(a.id,response);apply(response);MCQ=response.definition.mcq;
  }catch(e){
   if(currentRead())clearResultRetry=showActivity('Bài đã lưu · Chưa mở được kết quả',false,()=>{if(currentRead())void loadResult(no);});
   return;
  }finally{clearActivity();}
 }
 if(currentRead())navigate(`result?attempt=${no}`);
}
function docsNotice(a){
 const event=record()?.events.findLast(e=>e.attempt===a.no&&e.type==='completed');
 const waiting=event?.docsIssue==='write_unavailable'&&event.docs!=='blocked';
 const waitingText='Kết quả đã lưu. Docs đang chờ quyền ghi; hệ thống sẽ tự thử lại.';
 if(identity?.entryMode==='shared')return `<div data-practice-docs="${escape(a.id)}" class="note ${waiting?'warning':'success'}">${waiting?waitingText:'✓ Kết quả đã được lưu riêng cho bạn.'} <a href="teacher.html#submission=${encodeURIComponent(a.submissionId)}" target="_blank" rel="noopener noreferrer">Giảng viên xem kết quả ↗</a></div>`;
 const verified=event?.docs==='verified';
 const message=verified?'✓ Đã cập nhật tình trạng trong tài liệu bài tập.':waiting?waitingText:event?.docs==='blocked'?'Bài đã nộp. Chưa cập nhật được Docs; giảng viên cần kiểm tra ô trạng thái.':'Bài đã nộp và được lưu trên máy chủ. Đang cập nhật tình trạng trong Docs.';
 return `<div data-practice-docs="${escape(a.id)}" class="note ${verified?'success':'warning'}">${message} <a href="${escape(identity.documentUrl)}" target="_blank" rel="noopener noreferrer">Mở tài liệu ↗</a></div>`;
}
function docs(){app.innerHTML=hero(`BUỔI ${LESSON.lesson} · READING THỰC CHIẾN`,LESSON.title,`${escape(AuthoredUI.sourceLabel(LESSON))} · ${total()} câu · ${FULL_TIME/60000} phút`)+`<section class="card card-pad"><h2>Làm bài thực chiến</h2><p>Chọn đúng lớp và tên trước khi bắt đầu. Bài đang làm được lưu để bạn tiếp tục bằng thời gian còn lại.</p>${btn('Mở bài Reading →','open-assignment')}${identity?.documentUrl?`<p><a target="_blank" rel="noopener noreferrer" href="${escape(identity.documentUrl)}">Mở tài liệu bài tập ↗</a></p>`:''}</section>`+footer();}
function login(){
 const awaitingScope=LESSON.passages?.length>1;
 const memory=personalEntry?{studentId:entryInfo.selectedStudentRef,classCode:entryInfo.classCode}:{}; // Chỉ chọn chủ đã được máy chủ đối chiếu.
 const selected=STUDENTS.some(s=>s.id===memory.studentId)&&(!sharedEntry||CLASSES.find(c=>c.id===selectedClassId)?.classCode===memory.classCode)?memory.studentId:'';
 const classOptions=sharedEntry?CLASSES.map(c=>`<option value="${escape(c.id)}" ${c.id===selectedClassId?'selected':''}>${escape(c.classCode)}</option>`).join(''):`<option value="${escape(entryInfo?.classCode)}" ${selected?'selected':''}>${escape(entryInfo?.classCode)}</option>`;
 app.innerHTML=`<div class="login-layout"><section><span class="kicker">BUỔI ${LESSON.lesson} · READING THỰC CHIẾN</span><h1>${escape(awaitingScope?LESSON.title.replace(/\s*·\s*Full Reading$/i,''):LESSON.title)}</h1><p class="login-copy">${awaitingScope?'Chọn tên để xem số câu và thời gian của bài được giao.':'Luyện trọn một passage trong '+FULL_TIME/60000+' phút.'}<br>Đọc kỹ, chốt ý và chọn đáp án.</p><ul class="login-tasks"><li><span>01</span><div><strong>Chuẩn bị</strong><p>${awaitingScope?'Xem hướng dẫn trước khi bắt đầu.':LESSON.authored?escape(LESSON.groups.map(AuthoredUI.groupDisplayLabel).join(' · ')):isRobots()?'Nhắc nhanh cách ghép tên, ghép vế câu và MCQ.':'Nhắc nhanh cách làm Headings và MCQ.'}</p></div></li><li><span>02</span><div><strong>Làm bài</strong><p>${awaitingScope?'Đọc và trả lời':total()+' câu'} · Tự lưu · Có thể tiếp tục lần đang làm.</p></div></li><li><span>03</span><div><strong>Xem kết quả</strong><p>Điểm, đáp án và số lần làm bài.</p></div></li></ul></section><section class="card login-card"><h2>${personalEntry?'Xác nhận người học':'Bạn học lớp nào?'}</h2><p class="muted">${personalEntry?`Bài của ${escape(STUDENTS[0]?.name)} · ${escape(entryInfo.classCode)}. Nếu không phải bạn, hãy mở link Homework của mình.`:'Chọn đúng lớp và tên trước khi bắt đầu.'}</p><form id="login-form"><label for="class-select">Lớp</label><select id="class-select" required ${personalEntry?'disabled':''}><option value="">Chọn lớp của bạn</option>${classOptions}</select><label for="student-select">Học viên</label><select id="student-select" required ${(sharedEntry?selectedClassId:personalEntry||selected)?'':'disabled'}><option value="">Chọn tên của bạn</option>${STUDENTS.map(s=>`<option value="${escape(s.id)}" ${s.id===selected?'selected':''}>${escape(s.name)}</option>`).join('')}</select><p class="memory-help">Xác minh bằng tài khoản Google của lớp để mở bài. Khi dùng chung thiết bị, hãy chọn Đổi người học.</p><button class="button full" id="login-submit" ${selected?'':'disabled'}><span>Mở bài Reading</span><span>→</span></button><p class="form-error" role="status" id="login-error"></p></form></section></div>`;
}
// Đổi lớp chỉ cập nhật danh sách tương ứng; bỏ phản hồi cũ nếu học viên đã chọn lớp khác.
async function selectSharedClass(classId){
 if(personalEntry)return;
 const generation=++rosterGeneration;selectedClassId=classId;STUDENTS=[];
 const select=document.querySelector('#student-select'),button=document.querySelector('#login-submit');
 select.disabled=true;select.innerHTML='<option value="">'+(classId?'Đang tải danh sách…':'Chọn tên của bạn')+'</option>';button.disabled=true;
 if(!classId)return;
 try{
  const roster=await request(`/library/${encodeURIComponent(requestedLesson)}/classes/${encodeURIComponent(classId)}`);
  if(generation!==rosterGeneration||document.querySelector('#class-select')?.value!==classId)return;
  STUDENTS=roster.students;select.innerHTML='<option value="">Chọn tên của bạn</option>'+STUDENTS.map(s=>`<option value="${escape(s.id)}">${escape(s.name)}</option>`).join('');select.disabled=false;
  try{await autoLoginRemembered();}catch(error){notify(error.message);}
 }catch(error){if(generation===rosterGeneration){select.innerHTML='<option value="">Chưa tải được danh sách</option>';notify(error.message);}}
}

function navigate(hash){if(classroomBinding)hash=ClassroomUI.retainClassroomBinding(hash,classroomBinding);resultView.close();if(route==='exercise'&&hash.split('?')[0]!=='exercise'&&current()?.status==='running')pause('leave',false);if(saveError)return;if(location.hash.slice(1)===hash)render();else location.hash=hash;}
function render(){
 stopClassroomRefresh?.();stopClassroomRefresh=null;
 resultView.close();
 if(saveError)return showStorageError();if(!ready)return;
 const [name,query]=location.hash.slice(1).split('?');
 const next=classroomBinding&&name.startsWith('classroom=')?(sessionToken?'prep':'login'):name||'login';
 if(route==='exercise'&&next!=='exercise'&&current()?.status==='running')pause('leave',false);
 route=next;routeParams=new URLSearchParams(query||'');document.body.classList.toggle('reading',route==='exercise');document.body.classList.toggle('cbt-mode',route==='exercise');closeModal();closeExplanation();
 if(!['login','docs','teacher'].includes(route)&&!studentId)return navigate('login');
 if(route==='prep'&&['running','paused'].includes(current()?.status))return navigate('resume');
 if(route==='exercise'&&!Object.keys(PASSAGE).length)return navigate('resume');
 if(route==='result'){const a=record()?.attempts.find(x=>x.no===+(routeParams.get('attempt')||current()?.no));if(a?.status==='submitted'&&(a.detailsLoaded===false||!resultCache.has(a.id))){loadResult(a.no);return;}}
 if(route==='login'||!identity)preparationUi?.clear();
 if(route==='login'&&classroomBinding)return classroomLoginScreen();
 ({docs,login,prep,resume:resumeScreen,exercise,result:resultScreen,teacher:teacherScreen}[route]||login)();if(route!=='exercise')window.scrollTo(0,0);
 if(notify.held){
  const held=notify.held;
  delete notify.held;
  if(route==='resume'&&held.submission===pendingOperation)notify(held.message,true);
 }
 if(route==='prep'&&classroomBinding)refreshClassroomStart();
 if(route==='login'&&!app.querySelector('[data-action="change-student"]'))app.insertAdjacentHTML('beforeend',textBtn('Đổi người học','change-student'));
}
async function teacherScreen(afterLogin=false){
 const {submissionId,current:stillViewing}=teacherReads.begin();
 closeModal();modal.replaceChildren();closeExplanation();explanationDialog.replaceChildren();
 clearTeacherResult(app);
 if(!submissionId){app.innerHTML='<section class="card card-pad"><h1>Mở bài từ link kết quả</h1><p>Giảng viên mở link trong tài liệu homework của học viên.</p></section>';return;}
 try{const response=await request(`/teacher/result/${encodeURIComponent(submissionId)}`,undefined,true);if(!stillViewing())return;apply(response);resultCache.set(response.attempt.id,response);MCQ=response.definition.mcq;
  const a=response.attempt;app.innerHTML='<div class="teacher-banner">Giảng viên xem bài · Chỉ xem '+textBtn('Đăng xuất','teacher-logout')+'</div>'+(response.supportReport67?'<p class="card card-pad">'+escape(response.supportReport67)+'</p>':'')+hero(`BUỔI ${LESSON.lesson} · KẾT QUẢ READING`,LESSON.title,`${escape(identity.name)} · ${escape(identity.classCode)} · Lần làm ${a.no}`)+`<section class="card card-pad"><h2>${a.finalScore}/${total()} câu đúng</h2><p>${completionCopy(a)}</p><p>Bắt đầu: ${dateLabel(a.startedAt)} · Nộp bài: ${dateLabel(a.completedAt)}</p><p>${a.method==='timeout'?'Hệ thống thu bài khi hết giờ':'Học viên chủ động nộp bài'} · ${a.no-1} lần reset trước lượt này</p></section>`+teacherHistory(response,a)+resultTable(a)+`<section class="card card-pad"><h3>Ghi chú học viên</h3><p style="white-space:pre-wrap">${escape(a.notes||'Chưa có ghi chú.')}</p></section>`+footer();
 }catch(e){if(!stillViewing())return;if(e.code!=='TEACHER_LOGIN_REQUIRED'){app.innerHTML=`<section class="card card-pad"><h1>Chưa mở được kết quả</h1><p>${escape(e.message)}</p>${e.code==='ACCESS_DENIED'?btn('Đăng xuất và đổi tài khoản','teacher-logout'):''}</section>`;return;}
  app.innerHTML=hero(`BUỔI ${LESSON.lesson} · GIẢNG VIÊN`,'Đăng nhập để xem kết quả','Dùng tài khoản Google đã có quyền lớp.')+'<section class="card card-pad"><label class="teacher-login-remember"><input id="teacher-remember" type="checkbox" checked> Tự đăng nhập Google trên thiết bị này</label><div id="google-signin"></div><p id="teacher-error" role="status"></p></section>';
  if(afterLogin)document.querySelector('#teacher-error').textContent='Trình duyệt chưa giữ được phiên. Hãy cho phép cookie cho trang này rồi đăng nhập lại.';
  let config;try{config=await request('/config');}catch(error){if(stillViewing())document.querySelector('#teacher-error').textContent=error.message;return;}if(!stillViewing())return;if(!config.googleClientId){document.querySelector('#teacher-error').textContent='Chưa cấu hình đăng nhập Google.';return;}
  try{
   if(!window.google?.accounts?.id){
    teacherGoogleScript ||= new Promise((resolve,reject)=>{const script=document.createElement('script');script.src='https://accounts.google.com/gsi/client';script.onload=resolve;script.onerror=()=>{teacherGoogleScript=null;reject(new Error('Không tải được đăng nhập Google. Hãy tải lại trang để thử lại.'));};document.head.append(script);});
    await teacherGoogleScript;if(!stillViewing())return;
   }
   google.accounts.id.initialize({client_id:config.googleClientId,callback:async response=>{if(!stillViewing())return;try{
    await request('/teacher/login',{credential:response.credential,remember:document.querySelector('#teacher-remember').checked},true);if(!stillViewing())return;
    try{sessionStorage.removeItem('reading-teacher-token');}catch{}
    await teacherScreen(true);
   }catch(error){if(!stillViewing())return;const status=document.querySelector('#teacher-error');if(status)status.textContent=error.message;}}});
   google.accounts.id.renderButton(document.querySelector('#google-signin'),{theme:'outline',size:'large',text:'signin_with'});
  }catch(error){if(stillViewing())document.querySelector('#teacher-error').textContent=error.message;}
 }
}
async function teacherLogout(){
 const {current:stillViewing}=teacherReads.begin();
 closeModal();modal.replaceChildren();closeExplanation();explanationDialog.replaceChildren();
 resultCache.clear();db={students:{}};identity=null;
 app.textContent='Đang đăng xuất…';
 try{
  await request('/teacher/logout',{},true);if(!stillViewing())return;
  try{sessionStorage.removeItem('reading-teacher-token');localStorage.setItem('reading-teacher-logout',crypto.randomUUID());}catch{}
  window.google?.accounts?.id?.disableAutoSelect();
  await teacherScreen();
 }catch(error){
  if(!stillViewing())return;
  app.textContent='Chưa xác nhận được đăng xuất. Hãy tải lại trang để kiểm tra phiên trước khi rời máy.';
 }
}
function teacherHistory(response,selected){
 return '<section class="section"><h2>Lịch sử làm bài</h2><p class="small muted">Lần hoàn thành đầu tiên: '+(response.firstCompleted||'Chưa có')+'</p><div class="history">'+response.attempts.map(a=>a.status==='submitted'?`<button type="button" data-action="teacher-result" data-submission="${a.submissionId}" class="${a.id===selected.id?'selected':''}">Lần ${a.no}<span>${a.finalScore}/${total()} · Đã nộp</span></button>`:`<details class="card card-pad"><summary>Lần ${a.no} · ${a.status==='reset'?'Đã reset':'Chưa nộp'} · ${countAnswered(a)}/${total()} đã nhập</summary><p>Bắt đầu: ${dateLabel(a.startedAt)} · Còn ${timeLabel(a.remainingMs)}</p><div class="table-wrap"><table><thead><tr><th>Câu</th><th>Bài làm đã lưu</th></tr></thead><tbody>${Object.keys(KEY).map(n=>`<tr><td>${n}</td><td>${escape(a.answers[n]||'—')}</td></tr>`).join('')}</tbody></table></div><p style="white-space:pre-wrap">${escape(a.notes||'Chưa có ghi chú.')}</p></details>`).join('')+'</div></section>';
}

function openModal(title,body,confirmLabel,confirm,style='',journalKind='confirmation') {
    closeModal(); modalAction=confirm;
    modal.innerHTML=`<h2 id="modal-title">${title}</h2>${body}<div class="actions">${btn('Quay lại','close-modal','outline')}${btn(confirmLabel,'confirm-modal',style)}</div>`;
    modal.showModal(); modal.querySelector('[data-action="close-modal"]').focus();
    readingModalKind=journalKind;observeReadingDialog(modal,journalKind,'opened');
  }

function closeModal() { if (modal.open){modal.close();observeReadingDialog(modal,readingModalKind,'closed');} modalAction=null; }

function rememberScroll() {
    const a=current(); if(!a || route!=='exercise' || a.owner!==TAB)return;
    a.scroll ||= {passage:0,questions:{}};
    const passage=document.querySelector('#passage-scroll'),questions=document.querySelector('#question-scroll');
    // Mobile hides one pane. Its reported zero must not overwrite the saved position.
    if(passage?.clientHeight)a.scroll.passage=passage.scrollTop;
    if(questions?.clientHeight)a.scroll.questions.all=questions.scrollTop;
    const id=document.querySelector('.cbt-reading-section')?.dataset.sectionIndex;
    if(LESSON.passages&&id){
      if(passage?.clientHeight)a.scroll.questions['passage:'+id]=passage.scrollTop;
      if(questions?.clientHeight)a.scroll.questions['questions:'+id]=questions.scrollTop;
      if(AuthoredUI.passageFor(LESSON,a.activeQuestion)?.id===id)a.scroll.questions['active:'+id]=a.activeQuestion;
    }
  }

function requestReset() {
    const n=current()?.no;
    openModal('Làm lại từ đầu?',`<p>Bạn sẽ bắt đầu <strong>lần làm bài số ${n+1}</strong> với đủ ${FULL_TIME/60000} phút. Đáp án lần hiện tại sẽ không chuyển sang lần mới.</p><p>Lịch sử lần ${n} vẫn được giữ. Kết quả và tài liệu bài tập sẽ ghi rõ số lần reset.</p>`,'Reset và bắt đầu lại',reset,'red','reset');
  }

function requestSubmit() {
    if(!lease?.id)return;
    const blank=total()-countAnswered(current());
    openModal('Nộp bài Reading?',`<p>Bạn đã trả lời <strong>${total()-blank}/${total()} câu</strong>${blank?` và còn <strong>${blank} câu trống</strong>`:''}.</p><p>Sau khi nộp, bạn có thể xem điểm, đáp án và bằng chứng. Muốn làm tiếp một lượt mới, hãy dùng Reset.</p>`,'Nộp bài',()=>finish('manual'),'','submit');
  }

function hero(kicker,title,copy) { return `<section class="hero"><div><span class="kicker">${kicker}</span><h1>${title}</h1><p class="hero-copy">${copy}</p></div><span class="lesson-index" aria-hidden="true">${String(LESSON.lesson).padStart(2,'0')}</span></section>`; }

function legacyPrep() {
    const a=current();
    app.innerHTML=hero(`BUỔI ${LESSON.lesson} · CHUẨN BỊ LÀM BÀI`,LESSON.title,'Dành 20 phút tập trung cho một passage. Nhớ lại cách làm trước khi bắt đầu.')+identityBar()+`<div class="meta-row section"><span><strong>Cam 18 · Test 3 · Passage 2</strong></span><span>${total()} câu · 14–26</span><span>20 phút</span></div><section class="card"><div class="section-heading"><h2><span class="step-number">01</span>Nhắc nhanh phương pháp</h2><span class="pill">Đọc trong 30 giây</span></div><div class="method-grid"><section><h3>Matching Headings</h3><ul><li><strong>Đọc đoạn trước</strong>, chưa nhìn headings.</li><li>Nén từng câu → nối mạch → chốt <strong>ý bao trùm</strong>.</li><li>Mới đối chiếu heading; tránh ý chỉ đúng một chi tiết.</li></ul></section><section><h3>Multiple Choice</h3><ul><li><strong>Đọc câu hỏi, định vị</strong>; chưa nhìn A–D.</li><li>Tự nén ý: hỏi chi tiết giữ chi tiết, hỏi ý chính tìm mạch.</li><li>Mới mở A–D, chọn ý khớp; không bám từ giống nhau.</li></ul></section></div></section><div class="prep-bottom"><section><h3>Trước khi bắt đầu</h3><p class="muted">Đáp án được lưu khi bạn thao tác. Nếu đóng bài, chuyển sang tab khác hoặc mất mạng, đồng hồ dừng; khi quay lại, bạn dùng tiếp thời gian còn lại.</p><p class="small muted">Summary Completion: điền <strong>ONE WORD AND/OR A NUMBER</strong> từ passage, rồi kiểm giới hạn từ và ngữ pháp.</p><p class="small muted">Reset tạo một lần làm bài mới. Kết quả và trạng thái nộp bài sẽ ghi rõ số lần làm.</p></section><section class="start-panel"><span class="kicker">${a?.status==='submitted'?'BẠN ĐÃ CÓ KẾT QUẢ':'SẴN SÀNG LÀM BÀI'}</span><h3>${a?.status==='submitted'?`Lần ${a.no} · ${a.finalScore}/${total()} câu đúng`:`20 phút · ${total()} câu`}</h3><p class="small muted">${a?.status==='submitted'?'Bạn có thể xem lại kết quả hoặc reset để thử một lượt mới.':identity.entryMode==='shared'?'Khi nhấn bắt đầu, hệ thống sẽ ghi nhận lần làm đầu tiên của bạn.':'Khi nhấn bắt đầu, tài liệu bài tập sẽ ghi nhận lần làm đầu tiên.'}</p>${a?.status==='submitted'?btn('Xem kết quả →','show-result')+textBtn('Reset và làm lại từ đầu','request-reset'):btn('Bắt đầu làm bài →','begin')}</section></div>`+footer();
  }

function robotsPrep() {
 const a=current();
 app.innerHTML=hero('BUỔI 9 · CHUẨN BỊ LÀM BÀI','Robots and us','Dành 20 phút tập trung cho một passage. Nhớ lại cách làm trước khi bắt đầu.')+identityBar()+`<div class="meta-row section"><span><strong>Cam 20 · Test 3 · Passage 3</strong></span><span>14 câu · 27–40</span><span>20 phút</span></div><section class="card"><div class="section-heading"><h2><span class="step-number">01</span>Nhắc nhanh phương pháp</h2><span class="pill">Đọc trong 30 giây</span></div><div class="method-grid lesson9-methods"><section><h3>Matching Names</h3><ul><li>Nén phát biểu, giữ chi tiết phân biệt để dựng <strong>radar</strong>.</li><li>Định vị tên, rồi đọc ý quanh tên; tránh nhầm người nói.</li><li>Đối chiếu ý, không chỉ ghép từ giống nhau. Một tên có thể dùng nhiều lần.</li></ul></section><section><h3>Matching Sentence Endings</h3><ul><li>Đọc đầu câu và xác định <strong>quan hệ giữa hai người</strong>.</li><li>Tìm đủ quan điểm của cả hai, rồi chọn vế khớp nghĩa.</li><li>Đọc lại cả câu hoàn chỉnh để kiểm logic.</li></ul></section><section><h3>Multiple Choice</h3><ul><li>Đọc câu hỏi, định vị; chưa nhìn A–D.</li><li>Tự nén ý cần tìm rồi mới đối chiếu lựa chọn.</li><li>Loại ý sai đối tượng, sai quan hệ hoặc thiếu căn cứ.</li></ul></section></div></section><div class="prep-bottom"><section><h3>Trước khi bắt đầu</h3><p class="muted">Nếu đóng bài, chuyển tab hoặc mất mạng, đồng hồ dừng. Khi quay lại, bạn dùng tiếp thời gian còn lại.</p><p class="small muted">Reset tạo lượt mới; lịch sử và kết quả lượt cũ vẫn được giữ.</p></section><section>${a?.status==='submitted'?btn('Xem kết quả lần '+a.no,'show-result')+textBtn('Reset và làm lại từ đầu','request-reset'):btn('Bắt đầu làm bài →','begin')}</section></div>`+footer();
}

const preparationLessons=new Set(['67-practice-reading_c19_t4_p2_deep_sea_mining',FROZEN_FOOD_CODE,'67-practice-reading_c21_t1_full_test']);
let preparationUi,preparationLoading;
function practiceSupport() {
 if(!preparationLessons.has(LESSON.code)||!identity)return Promise.resolve(null);
 if(preparationUi)return Promise.resolve(preparationUi);
 if(!preparationLoading){
  preparationLoading=import('./reading-pre-homework.js?v=2612p&retry=2712a')
   .then(mod=>preparationUi=mod.createPreHomeworkUi({request,app,
    identity:()=>identity&&({...identity,attemptId:current()?.id,code:LESSON.code}),
    assigned:()=>assigned67,frozen:()=>LESSON.code===FROZEN_FOOD_CODE}))
   .finally(()=>preparationLoading=null);
 }
 return preparationLoading;
}
function afterPreparation(){
 prep();
 if(!classroomBinding||route!=='prep')return;
 refreshClassroomStart();
 const panel=app.querySelector('.start-panel'),token=sessionToken;
 if(!panel||classroomPreparation?.canBegin)return;
 // The release may have passed while the student was studying. Keep buttons locked
 // until the server confirms, leaving the normal scheduled refresh in place on error.
 request('/state').then(value=>{
  if(!panel.isConnected||route!=='prep'||sessionToken!==token||classroomPreparation?.canBegin)return;
  classroomPreparation=ClassroomUI.verifiedPracticeSession({...value,token},classroomBinding,requestedLesson).preparation;
  refreshClassroomStart();
 }).catch(()=>{});
}
function supportPreparation(force=false,go=afterPreparation) {
 if(!preparationLessons.has(LESSON.code)||!identity)return false;
 if(preparationUi)return preparationUi.mounted(go,{force});
 const bindingId=identity.bindingId;
 const loading=document.createElement('p');
 loading.className='card card-pad';
 loading.textContent='Đang kiểm tra phần chuẩn bị…';
 app.replaceChildren(loading);
 practiceSupport().then(ui=>{
  if(!loading.isConnected||bindingId!==identity?.bindingId)return;
  if(!ui?.mounted(go,{force}))go();
 }).catch(e=>{
  if(loading.isConnected){
   loading.textContent='Chưa nạp được phần chuẩn bị. ';
   const retry=document.createElement('button');
   retry.type='button';retry.className='button';retry.textContent='Tải lại trang';
   retry.onclick=()=>location.reload();loading.append(retry);
  }
 });
 return true;
}
function prep(...args){if(before67())return;if(!current()&&supportPreparation())return;if(LESSON.authored){const a=current();app.innerHTML=hero(`BUỔI ${LESSON.lesson} · CHUẨN BỊ LÀM BÀI`,escape(LESSON.title),'Nhớ lại cách làm trước khi bắt đầu.')+identityBar()+AuthoredUI.prepHtml({...LESSON,groups:AUTHORED_DEF?.groups||LESSON.groups},a,'reading',btn,textBtn)+footer();return;}return (isRobots()?robotsPrep:legacyPrep)(...args);}

function resumeScreen() {
    const a=current(); if(!a) { navigate('prep'); return; }
    const offline=!isOnline(), conflict=a.pauseReason==='conflict';
    const pendingHint=practiceSubmissionHint(pendingOperation,a);
    const lookup=!offline&&pendingHint&&!pendingOperation.rejectedDraft;
    const summary=lookup
     ?`<div><span class="kicker">Lần ${a.no} · Còn ${timeLabel(a.remainingMs)}</span><p class="muted" style="margin:4px 0 8px">Đã trả lời ${countAnswered(a)}/${total()} · Đánh dấu ${a.flags.length} câu · Reset ${a.no-1} lần</p><span class="pill good">✓ Đã giữ bản nháp</span></div>`
     :`<div><span class="kicker">LẦN LÀM BÀI SỐ ${a.no}</span><div class="remaining-big">${timeLabel(a.remainingMs)}</div><p class="muted">Thời gian còn lại</p><div class="resume-stats"><div><strong>${countAnswered(a)}/${total()}</strong><span>Đã trả lời</span></div><div><strong>${a.flags.length}</strong><span>Câu đánh dấu</span></div><div><strong>${a.no-1}</strong><span>Lần reset</span></div></div><span class="pill good">✓ Đã giữ bản nháp</span></div>`;
    const check=lookup?btn('Chỉ kiểm tra kết quả','lookup-receipt','outline full','style="margin-bottom:10px"'):'';
    app.innerHTML=hero(`BUỔI ${LESSON.lesson} · TIẾP TỤC BÀI READING`,offline?'Bài đang tạm dừng':conflict?'Bài vừa được mở ở tab khác':pendingHint?(pendingOperation.rejectedDraft?'Bản gửi trước bị từ chối':'Chưa có biên nhận'):'Bạn còn thời gian để làm tiếp',offline?'Đáp án đã được giữ trên thiết bị. Khôi phục kết nối rồi tiếp tục đúng chỗ đang dừng.':lookup?'Đồng hồ đã dừng. Bạn có thể kiểm tra kết quả mà không gửi lại bài.':pendingHint?'Thời gian làm bài đã tạm dừng. Nhấn Tiếp tục để kiểm tra lần nộp trước.':'Thời gian không trôi khi bạn rời màn làm bài. Tiếp tục lần hiện tại hoặc reset để bắt đầu lại.')+identityBar()+`<section class="card resume-card">${summary}<div><h2>${offline?'Kết nối đang tạm ngắt':pendingHint?'Kiểm tra lần nộp trước':'Sẵn sàng tiếp tục?'}</h2><p class="muted">${conflict?'Tiếp tục tại đây sẽ chuyển quyền làm bài về tab này. Tab kia sẽ tạm dừng. ':''}${pendingHint||(conflict?'':'Bạn sẽ quay lại phần câu hỏi đã mở, với toàn bộ đáp án và ghi chú.')}</p>${offline?`<div class="note warning">Đồng hồ đã dừng. Trong lúc mất mạng, vùng đề và câu hỏi được đóng lại.</div>${btn('Kiểm tra kết nối','check-network','outline')}`:check+btn(`Tiếp tục lần ${a.no} →`,'resume','full')}<div style="margin-top:16px">${textBtn('Reset và làm lại từ đầu','request-reset',offline?'disabled':'')}</div></div></section>`+footer();
    showPracticeComparison(app,'reading',()=>({identity,attempt:current(),lesson:LESSON,switching:changingStudent,visible:route==='resume'&&!saveError}));
  }

function exercise() {
    const a=current(); if(!a || a.status!=='running' || a.owner!==TAB || !lease || lease.id!==a.leaseId) { navigate(a?.status==='submitted'?`result?attempt=${a.no}`:'resume'); return; }
    fontSize=17;
    try{const preference=JSON.parse(localStorage.getItem(cacheKey()+':font'));if(preference?.attemptId===a.id&&[90,100,110,120].includes(preference.percent))fontSize=17*preference.percent/100;}catch{}
    app.innerHTML=`<header class="topbar"><a class="design-brand" href="#docs"><img class="m170-logo" src="../shared/master170/assets/izone-logo-color.png" alt="IZONE — IELTS chiến lược" width="145" height="48"></a><h1>Reading thực chiến · Buổi ${LESSON.lesson}</h1><details class="identity-options homework-options"><summary><span class="homework-student">${escape(student()?.name)} · </span>Lần ${a.no}</summary><div class="identity-options-body"><p>${escape(student()?.name)} · Lớp ${escape(identity?.classCode)}</p>${textBtn('Tạm dừng','pause')}${textBtn('Reset bài','request-reset')}${textBtn('Tô đoạn đang chọn','highlight')}${identity?.documentUrl?'<a href="#docs">Xem tài liệu bài tập ↗</a>':'<a href="#docs">Thông tin bài luyện</a>'}</div></details></header>
    <div class="page-shell"><section id="readingView" class="panel test-panel cbt-test-form" data-design-pane="${a.mobilePane||'passage'}" aria-label="Bài Reading"><div class="cbt-semantic-stage questions-grid"><div class="cbt-semantic-pane"><div class="cbt-toolbar"><div class="cbt-test-heading"><div><h2>Reading - ${total()} câu</h2></div><div class="cbt-toolbar-controls"><nav class="cbt-part-nav" aria-label="Passage"><button type="button" class="cbt-part-button is-active" data-action="jump" data-question="${firstQuestion()}">${LESSON.passage?`Passage ${LESSON.passage}`:'Bài đọc'} · Q${firstQuestion()}–${lastQuestion()}</button></nav><div class="cbt-text-size"><button type="button" class="cbt-tool-button" data-action="font-down" aria-label="Giảm cỡ chữ">A−</button><strong id="font-percent">${Math.round(fontSize/17*100)}%</strong><button type="button" class="cbt-tool-button" data-action="font-up" aria-label="Tăng cỡ chữ">A+</button></div><button type="button" class="cbt-tool-button" data-action="notes">Notes</button></div><div class="cbt-heading-actions"><div id="timer" class="cbt-reading-clock">Còn <strong>${timeLabel(a.remainingMs)}</strong><span>/ ${FULL_TIME/60000} phút</span></div><span class="answer-count" id="answered-progress"></span><span class="autosave-status" data-status="saved">Đã lưu trên thiết bị</span><button type="button" class="button button-primary cbt-heading-submit" data-action="request-submit">Nộp bài Reading</button></div></div><nav class="reading-view-switch" aria-label="Vùng Reading"><button type="button" data-action="mobile-pane" data-pane="passage" aria-pressed="${(a.mobilePane||'passage')==='passage'}">Bài đọc</button><button type="button" data-action="mobile-pane" data-pane="questions" aria-pressed="${a.mobilePane==='questions'}">Câu hỏi</button></nav></div><div class="cbt-content-viewport" data-font-size="${Math.round(fontSize/17*100)}"><section class="cbt-reading-section"><article class="cbt-reading-passage" id="passage-scroll" aria-label="Bài đọc"><header class="cbt-passage-header"><span>PASSAGE ${LESSON.passage}</span><h3>${escape(LESSON.title)}</h3></header><div class="cbt-passage-body"><p class="passage-subtitle">${escape(LESSON.subtitle)}</p>${Object.entries(PASSAGE).map(([letter,text])=>`<div id="paragraph-${letter}" class="cbt-passage-paragraph paragraph ${a.highlighted.includes(letter)?'highlighted':''}" data-paragraph="${letter}">${isRobots()?'':`<span class="cbt-paragraph-label">${letter}</span>`}<p>${escape(text)}</p></div>`).join('')}${isRobots()?`<div class="passage-footnotes"><p>* terraforming: modifying a planet’s atmosphere to suit human needs</p><p>** singularity: the point when robots will be able to start creating ever more sophisticated versions of themselves</p></div>`:''}</div></article><article class="cbt-reading-questions" id="question-scroll" aria-label="Câu hỏi"></article></section></div></div></div><div class="cbt-question-nav-wrap"><div class="cbt-review-bar"><span id="review-count"></span><button type="button" class="cbt-review-open" data-action="review">Rà soát bài</button></div><nav class="cbt-question-nav" aria-label="Đi đến câu hỏi">${Object.keys(KEY).map(n=>`<button type="button" class="cbt-question-button" data-action="jump" data-question="${n}" aria-label="Câu ${n}">${n}</button>`).join('')}</nav><aside id="review-panel" class="cbt-review-panel" hidden></aside></div></section></div><aside class="cbt-note-panel" id="notes-panel" hidden><header><strong>Ghi chú cá nhân</strong><button type="button" class="cbt-review-close" data-action="notes" aria-label="Đóng ghi chú">×</button></header><div class="homework-notes"><label for="notes">Tự lưu cùng lần làm bài</label><textarea id="notes" placeholder="Nén ý, từ khóa hoặc điểm cần kiểm lại…">${escape(a.notes)}</textarea></div></aside><footer class="reading-demo-footer">IZONE · Reading thực chiến · Buổi ${LESSON.lesson}${hasAnnotationBackup()?textBtn('Xem Highlight/Note đã sao lưu','show-annotation-backup'):''}</footer>`;
    renderQuestions(); updateProgress(); setActivating(activating);
    const questionNav=document.querySelector('.cbt-question-nav');
    questionNav.style.setProperty('--reading-question-count',String(total()));
    // Keep review available in the learner menu; the bottom strip contains questions only.
    document.querySelector('.identity-options-body').append(document.querySelector('.cbt-review-bar'));
    document.querySelector('#passage-scroll').scrollTop=a.scroll?.passage || 0;
    document.querySelector('#notes-panel').hidden=!a.notesOpen;
  }

function flag(n) { return `<button type="button" class="cbt-flag-button flag ${current().flags.includes(+n)?'is-flagged':''}" data-action="flag" data-question="${n}" aria-label="Đánh dấu câu ${n}" aria-pressed="${current().flags.includes(+n)}">⚑</button>`; }

function legacyRenderQuestions() {
    const a=current(), pane=document.querySelector('#question-scroll'); if (!pane) return;
    const group=(title,instruction,content)=>`<section class="design-question-group"><header class="cbt-subsection-heading"><h4>${title}</h4>${instruction}</header><div class="design-question-content">${content}</div></section>`;
    const headings=`<div class="cbt-matching-layout cbt-answer-first-matching-layout"><section class="cbt-matching-questions"><h4>Paragraphs</h4>${Object.keys(PASSAGE).map((letter,i)=>{const n=14+i;return `<div id="q-${n}"><label for="answer-${n}">Paragraph ${letter}</label><span class="cbt-select-answer" data-question-number="${n}"><span class="cbt-blank-number">${n}</span><span data-answer-slot><select class="cbt-answer-select" id="answer-${n}" data-answer="${n}" aria-label="Câu ${n} Paragraph ${letter}"><option value="">Nhấn để chọn</option>${HEADINGS.map(([roman])=>`<option value="${roman}" ${a.answers[n]===roman?'selected':''}>${roman}</option>`).join('')}</select></span>${flag(n)}</span></div>`;}).join('')}</section><aside class="cbt-option-bank"><h4>List of Headings</h4>${HEADINGS.map(([n,text])=>`<div><strong>${n}</strong><span>${escape(text)}</span></div>`).join('')}</aside></div>`;
    const mcq=MCQ.map(q=>`<article class="cbt-question-card" id="q-${q.n}" data-question-number="${q.n}" role="group" aria-labelledby="stem-${q.n}"><div class="cbt-question-heading"><span class="cbt-question-number">${q.n}</span><p id="stem-${q.n}">${escape(q.text)}</p>${flag(q.n)}</div><div class="cbt-choice-list">${q.options.map((text,i)=>{const letter='ABCD'[i];return `<label class="cbt-choice"><input type="radio" name="answer-${q.n}" value="${letter}" data-answer="${q.n}" ${a.answers[q.n]===letter?'checked':''}><span class="cbt-choice-letter">${letter}</span><span>${escape(text)}</span></label>`;}).join('')}</div></article>`).join('');
    const input=n=>`<span class="cbt-inline-answer" id="q-${n}" data-question-number="${n}"><span class="cbt-blank-number">${n}</span><span data-answer-slot><input type="text" class="cbt-answer-input" id="answer-${n}" data-answer="${n}" value="${escape(a.answers[n] || '')}" placeholder="Nhập đáp án" aria-label="Câu ${n}" autocomplete="off" spellcheck="false" maxlength="80"></span>${flag(n)}</span>`;
    const summary='<section class="cbt-notes-card"><h4>The Model E</h4><div class="cbt-summary-text"><p>'+SUMMARY.map(s=>s.question?input(s.question):escape(s.text).replace(/\n\n/g,'</p><p>')).join('')+'</p></div></section>';
    pane.innerHTML=`<header class="cbt-section-intro"><p class="cbt-kicker">QUESTIONS 14–26</p><h3>Reading Passage 2</h3></header>`+
      group('Questions 14–20','<p>Reading Passage 2 has seven paragraphs, A–G.</p><p>Choose the correct heading for each paragraph from the list below.</p><p>Write the correct number, <strong>i–viii</strong>, in boxes 14–20.</p>',headings)+
      group('Questions 21–23','<p>Choose the correct letter, <strong>A, B, C or D</strong>.</p><p>Write the correct letter in boxes 21–23.</p>',mcq)+
      group('Questions 24–26','<p>Complete the summary below.</p><p>Choose <strong>ONE WORD AND/OR A NUMBER</strong> from the passage for each answer.</p><p>Write your answers in boxes 24–26.</p>',summary);
    pane.scrollTop=a.scroll?.questions.all || 0;
    window.ReadingAnnotations?.install();
  }

function robotsRenderQuestions() {
 const a=current(),pane=document.querySelector('#question-scroll');if(!pane)return;
 const group=(title,instruction,content)=>`<section class="design-question-group"><header class="cbt-subsection-heading"><h4>${title}</h4>${instruction}</header><div class="design-question-content">${content}</div></section>`;
 const matching=(items,options,title)=>`<div class="cbt-matching-layout cbt-answer-first-matching-layout lesson9-matching"><section class="cbt-matching-questions lesson9-statements">${items.map(q=>`<div id="q-${q.n}" data-question-number="${q.n}"><label for="answer-${q.n}"><span class="lesson9-question-stem">${escape(q.text)}</span></label><span class="cbt-select-answer" data-question-number="${q.n}"><span class="cbt-blank-number">${q.n}</span><span data-answer-slot><select class="cbt-answer-select" id="answer-${q.n}" data-answer="${q.n}" aria-label="Câu ${q.n}"><option value="">Nhấn để chọn</option>${options.map(([letter])=>`<option value="${letter}" ${a.answers[q.n]===letter?'selected':''}>${letter}</option>`).join('')}</select></span>${flag(q.n)}</span></div>`).join('')}</section><aside class="cbt-option-bank"><h4>${title}</h4>${options.map(([letter,text])=>`<div><strong>${letter}</strong><span>${escape(text)}</span></div>`).join('')}</aside></div>`;
 const names=matching(NAMES,EXPERTS,'List of Experts');
 const endings=matching(ENDINGS,ENDING_OPTIONS,'Sentence Endings');
 const mcq=MCQ.map(q=>`<article class="cbt-question-card" id="q-${q.n}" data-question-number="${q.n}" role="group" aria-labelledby="stem-${q.n}"><div class="cbt-question-heading"><span class="cbt-question-number">${q.n}</span><p id="stem-${q.n}">${escape(q.text)}</p>${flag(q.n)}</div><div class="cbt-choice-list">${q.options.map((text,i)=>{const letter='ABCD'[i];return `<label class="cbt-choice"><input type="radio" name="answer-${q.n}" value="${letter}" data-answer="${q.n}" ${a.answers[q.n]===letter?'checked':''}><span class="cbt-choice-letter">${letter}</span><span>${escape(text)}</span></label>`;}).join('')}</div></article>`).join('');
 pane.innerHTML=`<header class="cbt-section-intro"><p class="cbt-kicker">QUESTIONS 27–40</p><h3>Reading Passage 3</h3></header>`+group('Questions 27–33','<p>Look at the following statements (27–33) and the list of experts below.</p><p>Match each statement with the correct expert, <strong>A, B or C</strong>.</p><p><strong>NB</strong> You may use any letter more than once.</p>',names)+group('Questions 34–36','<p>Complete each sentence with the correct ending, <strong>A–D</strong>, below.</p>',endings)+group('Questions 37–40','<p>Choose the correct letter, <strong>A, B, C or D</strong>.</p>',mcq);
 pane.scrollTop=a.scroll?.questions.all||0;window.ReadingAnnotations?.install();
}


function authoredQuestions(){
 const a=current(),selected=AuthoredUI.passageFor(LESSON,a.activeQuestion),groups=selected?AUTHORED_DEF.groups.filter(g=>g.start>=selected.start&&g.end<=selected.end):AUTHORED_DEF.groups;
 const write=(n,value)=>{if(!writable())return;a.answers[n]=value;persist();updateProgress();};
 if(LESSON.audioMs!==undefined){
  const left=document.querySelector('#passage-scroll'),right=document.querySelector('#question-scroll');
  left.innerHTML=groups.length>1?AuthoredUI.groupsHtml(groups.slice(0,1),a,flag):`<header class="cbt-passage-header"><h3>${escape(LESSON.title)}</h3><p>${escape(groups[0].instruction)}</p></header>`;
  right.innerHTML=AuthoredUI.groupsHtml(groups.length>1?groups.slice(1):groups,a,flag);
 }else{
  const subtitle=selected?AUTHORED_DEF.passageSubtitles?.[selected.id]:(AUTHORED_DEF.lesson?.subtitle||LESSON.subtitle);
  document.querySelector('#passage-scroll').innerHTML=`<header class="cbt-passage-header"><span>${escape(selected?.label||'PASSAGE '+(LESSON.passage||''))}</span><h3>${escape(selected?.title||LESSON.title)}</h3></header><div class="cbt-passage-body">${subtitle?`<p class="passage-subtitle">${escape(subtitle)}</p>`:''}${Object.entries(AuthoredUI.passageSubset(AUTHORED_DEF.passage,selected)).map(([id,text])=>`<div class="cbt-passage-paragraph paragraph ${a.highlighted.includes(id)?'highlighted':''}" data-paragraph="${escape(id)}" id="paragraph-${escape(id)}"><span class="cbt-paragraph-label">${escape(AuthoredUI.paragraphLabel(LESSON,id))}</span><p>${escape(text)}</p></div>`).join('')}</div>`;
  document.querySelector('#question-scroll').innerHTML=AuthoredUI.groupsHtml(groups,a,flag);
 }
 if(selected){
  document.querySelector('.cbt-reading-section').dataset.sectionIndex=selected.id;
  document.querySelector('#passage-scroll').dataset.annotationRootKey='reading-passage-'+selected.id;
  document.querySelector('#question-scroll').dataset.annotationRootKey='reading-questions-'+selected.id;
  document.querySelector('.cbt-part-nav').innerHTML=LESSON.passages.map(p=>`<button type="button" class="cbt-part-button ${p.id===selected.id?'is-active':''}" data-action="passage" data-passage="${escape(p.id)}" aria-pressed="${p.id===selected.id}">${escape(p.label)} · Q${p.start}–${p.end}</button>`).join('');
  document.querySelector('.cbt-question-nav').innerHTML=LESSON.questionIds.map(n=>`<button type="button" class="cbt-question-button" data-action="jump" data-question="${n}" aria-label="Câu ${n}">${n}</button>`).join('');
  a.scroll.passage=a.scroll.questions['passage:'+selected.id]||0;
  document.querySelector('#passage-scroll').scrollTop=a.scroll.passage;
  document.querySelector('#question-scroll').scrollTop=a.scroll.questions['questions:'+selected.id]||0;
 }else{
  document.querySelector('#question-scroll').scrollTop=a.scroll?.questions?.all||0;
 }
 AuthoredUI.bindMultiple(document.querySelector('#readingView'),write);window.ReadingAnnotations?.install();
 if(!glossary67&&preparationLessons.has(LESSON.code))practiceSupport().then(ui=>!glossary67&&ui?.decorate()).catch(()=>{});
}

// Giữ cùng lượt/đồng hồ, chỉ thay hai vùng nội dung theo passage đã chọn.
function changePassage(id){
 if(!writable())return;const p=LESSON.passages?.find(p=>p.id===id);if(!p)return;
 rememberScroll();const a=current();a.activeQuestion=restorePassageQuestion(p,a.scroll.questions['active:'+id]);
 a.tab=LESSON.groups.find(g=>a.activeQuestion>=g.start&&a.activeQuestion<=g.end).kind;
 authoredQuestions();persist();updateProgress();
}

function renderQuestions(...args){if(LESSON.authored)return authoredQuestions();return (isRobots()?robotsRenderQuestions:legacyRenderQuestions)(...args);}

function updateProgress() {
    const a=current(); if(!a) return;
    const timer=document.querySelector('#timer');
    if(timer) { timer.querySelector('strong').textContent=timeLabel(a.remainingMs); timer.classList.toggle('is-warning',a.remainingMs<60000); }
    const progress=document.querySelector('#answered-progress'); if(progress) progress.textContent=`${countAnswered(a)}/${total()} đã nhập`;
    const reviewCount=document.querySelector('#review-count'); if(reviewCount)reviewCount.textContent=`${total()-countAnswered(a)} chưa làm · ${a.flags.length} đã đánh dấu`;
    document.querySelectorAll('.cbt-question-button').forEach(b=>{
      const n=+b.dataset.question;
      b.classList.toggle('is-answered',!!normal(a.answers[n])); b.classList.toggle('is-flagged',a.flags.includes(n)); b.classList.toggle('is-active',a.activeQuestion===n);
      b.setAttribute('aria-current',a.activeQuestion===n?'true':'false');
      b.setAttribute('aria-label',`Câu ${n}${normal(a.answers[n])?', đã trả lời':', chưa trả lời'}${a.flags.includes(n)?', đã đánh dấu':''}`);
    });
    document.querySelectorAll('[data-question-number]').forEach(el=>{const n=+el.dataset.questionNumber;el.classList.toggle('is-answered',!!normal(a.answers[n]));el.classList.toggle('is-active',a.activeQuestion===n);el.classList.toggle('is-flagged',a.flags.includes(n));});
    document.querySelectorAll('.cbt-flag-button').forEach(el=>{const selected=a.flags.includes(+el.dataset.question);el.classList.toggle('is-flagged',selected);el.setAttribute('aria-pressed',String(selected));});
    if(LESSON.passages){
      const nav=document.querySelector('.cbt-question-nav'),active=nav?.querySelector('.is-active');
      if(active){const r=active.getBoundingClientRect(),box=nav.getBoundingClientRect();if(r.left<box.left)nav.scrollLeft+=r.left-box.left;if(r.right>box.right)nav.scrollLeft+=r.right-box.right;}
    }
  }

function switchTab(tab) { jump(LESSON.groups.find(g=>g.kind===tab)?.start||firstQuestion()); }

function jump(n) {
    if(!writable())return;rememberScroll();
    const a=current(); a.activeQuestion=n; a.tab=LESSON.groups.find(g=>n>=g.start&&n<=g.end).kind;
    const selected=AuthoredUI.passageFor(LESSON,n);
    if(selected&&document.querySelector('.cbt-reading-section')?.dataset.sectionIndex!==selected.id)authoredQuestions();
    if(matchMedia('(max-width:980px)').matches)setMobilePane('questions');
    const el=document.querySelector(`#q-${n}`), scroll=document.querySelector('#question-scroll');
    if(el&&scroll)scroll.scrollTo({top:el.getBoundingClientRect().top-scroll.getBoundingClientRect().top+scroll.scrollTop-16,behavior:'auto'});
    const control=document.querySelector(`[data-answer="${n}"]`)
      ||el?.closest('.authored-choice-group')?.querySelector('[data-authored-choice]');
    control?.focus({preventScroll:true});
    if(!LESSON.authored&&!isRobots()&&n<=20) spotParagraph('ABCDEFG'[n-14]);
    rememberScroll();persist(); updateProgress();
  }

function spotParagraph(letter) {
    document.querySelectorAll('.paragraph').forEach(p=>p.classList.toggle('spot',p.dataset.paragraph===letter));
    const p=document.querySelector(`#paragraph-${letter}`), scroll=document.querySelector('#passage-scroll');
    if(p && scroll) scroll.scrollTo({top:p.getBoundingClientRect().top-scroll.getBoundingClientRect().top+scroll.scrollTop-16,behavior:'auto'});
  }

function restorePane(pane) {
    const a=current(),section=document.querySelector('.cbt-reading-section');
    if(!a || route!=='exercise' || a.owner!==TAB || !section)return;
    const node=document.querySelector(pane==='passage'?'#passage-scroll':'#question-scroll');
    if(!node?.clientHeight)return;
    const id=LESSON.passages&&section.dataset.sectionIndex;
    const top=id?a.scroll?.questions?.[pane+':'+id]:pane==='passage'?a.scroll?.passage:a.scroll?.questions?.all;
    node.scrollTop=top||0;
  }

function setMobilePane(pane) {
    const previous=current().mobilePane||'passage';
    rememberScroll();
    current().mobilePane=pane;
    document.querySelector('#readingView').dataset.designPane=pane;
    if(pane!==previous)restorePane(pane);
    document.querySelectorAll('.reading-view-switch button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.pane===pane)));
    persist();
  }

window.matchMedia?.('(max-width:980px)')?.addEventListener?.('change',event=>{
    // Leaving the mobile layout also makes the formerly hidden pane visible.
    if(!event.matches)restorePane(current()?.mobilePane==='questions'?'passage':'questions');
  });

function changeFont(delta) {
    const percent=Math.min(120,Math.max(90,Math.round(fontSize/17*100)+delta));fontSize=17*percent/100;
    document.querySelector('.cbt-content-viewport').dataset.fontSize=percent;
    document.querySelector('#font-percent').textContent=percent+'%';
    try{localStorage.setItem(cacheKey()+':font',JSON.stringify({attemptId:current().id,percent}));}catch{}
  }

function review(filter='all') {
    const a=current(), panel=document.querySelector('#review-panel');if(!panel)return;
    const rows=Object.keys(KEY).filter(n=>filter==='blank'?!normal(a.answers[n]):filter==='flagged'?a.flags.includes(+n):true);
    panel.innerHTML=`<header><strong>Rà soát bài · ${countAnswered(a)}/${total()} đã nhập</strong><button type="button" class="cbt-review-close" data-action="close-review" aria-label="Đóng rà soát">×</button></header><nav class="cbt-review-filters">${[['all','Tất cả'],['blank','Chưa trả lời'],['flagged','Đã đánh dấu']].map(([key,label])=>`<button type="button" class="cbt-review-filter ${filter===key?'is-active':''}" data-action="review-filter" data-filter="${key}">${label}</button>`).join('')}</nav><div class="cbt-review-grid">${rows.map(n=>`<button type="button" data-action="review-jump" data-question="${n}" class="cbt-review-question ${normal(a.answers[n])?'is-answered':''} ${a.flags.includes(+n)?'is-flagged':''}" aria-label="Câu ${n}">${n}</button>`).join('')}</div>${rows.length?'':'<p class="cbt-review-empty">Không có câu nào trong nhóm này.</p>'}`;panel.hidden=false;
  }
  // Dữ liệu vào là lời giải đã gắn đúng số câu từ tab t.0; chỉ dựng sau nộp bài.
  // Giữ đoạn văn, gạch đầu dòng, từ nhấn mạnh; escape mọi chữ lấy từ tài liệu.

function explanationRuns(runs) {
    return runs.map(run=>{
      let text=escape(run.text.replace(/\n$/, ''));
      if(run.bold)text=`<strong>${text}</strong>`;
      // Mã RGB nguồn giữ riêng nền/chữ; chỉ cho phép mã hex trước khi dựng CSS.
      const color=value=>/^#[0-9a-f]{6}$/i.test(value||'')?value:null;
      const background=color(run.background),foreground=color(run.foreground);
      if(background||foreground){
        const tag=background&&background!=='#ffffff'?'mark':'span';
        const style=[background?`background-color:${background}`:'',foreground?`color:${foreground}`:''].filter(Boolean).join(';');
        text=`<${tag} data-source-index="${run.sourceIndex??''}" data-source-background="${background||''}" data-source-foreground="${foreground||''}" style="${style}">${text}</${tag}>`;
      }
      return text;
    }).join('');
  }

function explanationParagraphs(paragraphs) {
    return paragraphs.map(p=>`<p class="${p.bullet?'explanation-bullet':''}">${explanationRuns(p.runs)}</p>`).join('');
  }
  // Lời giải gốc giữ mọi đoạn chữ và màu từ Docs để dùng lại trong popup.

function legacyExplanationContent(e) {
    if(!e)return '<p class="note warning">Chưa tải được phần giải thích. Hãy tải lại trang.</p>';
    const n=e.number,answer=e.answer.join(' / ');
      let analysis='',evidence=e.evidence;
      if(e.kind==='mcq'){
        evidence=e.options.find(o=>o.correct).evidence;
        analysis=`<h4>Đối chiếu từng phương án</h4><div class="explanation-options">${e.options.map(o=>{
          const optionText=MCQ.find(q=>q.n===n).options['ABCD'.indexOf(o.letter)];
          return `<section class="explanation-option ${o.correct?'is-correct':''}" data-option="${o.letter}"><header><span class="cbt-choice-letter">${o.letter}</span><strong>${o.label?explanationRuns(o.label.runs):escape(optionText)}</strong><span class="option-verdict">${o.correct?'Đáp án đúng':'Loại'}</span></header><div class="explanation-option-body"><span class="explanation-reason-label">${o.verdict}</span>${explanationParagraphs(o.reason)}${!o.correct&&o.evidence.length?`<details class="explanation-option-evidence"><summary>Xem trích dẫn</summary><blockquote>${explanationParagraphs(o.evidence)}</blockquote></details>`:''}</div></section>`;
        }).join('')}</div>`;
      }else{
        analysis=`<h4>${e.kind==='headings'?`Vì sao chọn heading ${answer}?`:'Từ loại và ý nghĩa cần điền'}</h4>${e.heading?`<div class="explanation-heading-text">${explanationParagraphs([e.heading])}</div>`:''}${explanationParagraphs(e.reason)}${e.kind==='summary'?'<p class="explanation-word-limit">Giới hạn: <strong>ONE WORD AND/OR A NUMBER</strong>.</p>':''}`;
      }
    return `<article class="explanation-question evidence" data-explanation-question="${n}" aria-label="Giải thích câu ${n}">${e.prompt?`<div class="explanation-prompt">${explanationRuns(e.prompt.runs)}</div>`:''}<div class="explanation-body"><section class="explanation-analysis">${analysis}</section><aside class="explanation-evidence"><h4>Bằng chứng · Đoạn ${e.paragraph}</h4><blockquote>${explanationParagraphs(evidence)}</blockquote><p class="explanation-evidence-hint">Từ cùng màu liên kết ý trong câu hỏi với bằng chứng; chữ đỏ giữ phần đối chiếu trong tài liệu.</p></aside></div></article>`;
  }

// Chỉ lớp giải thích thay đổi: lấy đúng kết quả của lượt đang xem, kể cả lịch sử và màn giảng viên.

function robotsExplanationContent(e) {
 if(!e)return '<p>Chưa tải được lời giải.</p>';
 if(e.kind!=='mcq')return `<h4>${e.kind==='names'?'Vì sao chọn chuyên gia này?':'Vì sao hai quan điểm khớp với vế được chọn?'}</h4>${explanationParagraphs(e.reason)}`;
 return '<h4>Đối chiếu từng phương án</h4><div class="explanation-options">'+e.options.map(o=>`<section class="explanation-option ${o.correct?'is-correct':''}" data-option="${o.letter}"><header><span class="cbt-choice-letter">${o.letter}</span><strong>${explanationParagraphs([o.label])}</strong><span class="option-verdict">${o.correct?'Đáp án đúng':'Loại'}</span></header><div class="explanation-option-body">${explanationParagraphs(o.reason)}${!o.correct?`<details class="explanation-option-evidence"><summary>Xem trích dẫn</summary>${o.evidenceGroups.map(g=>`<h5>Đoạn ${g.paragraph} · ${escape(g.speaker)}</h5><blockquote>${explanationParagraphs(g.paragraphs)}</blockquote>`).join('')}</details>`:''}</div></section>`).join('')+'</div>';
}

function explanationContent(...args){return (args[0]?.evidenceGroups?robotsExplanationContent:legacyExplanationContent)(...args);}

function closeExplanation(){if(explanationDialog.open)explanationDialog.close();}
function alignExplanationEvidence(paragraphId){
 if(!explanationDialog.open)return;
 const pane=explanationDialog.querySelector('.explanation-dialog-passage-scroll');
 const paragraph=explanationDialog.querySelector(paragraphId?`#explanation-paragraph-${paragraphId}`:'.explanation-active-paragraph');
 const target=isRobots()?paragraph:paragraph?.querySelector('mark')||paragraph;
 if(pane&&target)pane.scrollTop+=target.getBoundingClientRect().top-pane.getBoundingClientRect().top-(isRobots()?18:pane.clientHeight*.25);
}

function legacyPassageWithEvidence(e){
 const source=e.kind==='mcq'?e.options.find(option=>option.correct)?.evidence:e.evidence;
 const safeColor=value=>/^#[0-9a-f]{6}$/i.test(value||'')?value:null;
 const colored=(source||[]).flatMap(p=>p.runs).filter(run=>((run.background&&run.background!=='#ffffff')||run.foreground)&&run.text.trim());
 return Object.entries(PASSAGE).map(([letter,passage])=>{
  const marks=[];
  for(const run of colored){
   const term=run.text.trim().replace(/[\u2018\u2019]/g,"'");
   if(term.length<3)continue;
   const start=passage.toLowerCase().indexOf(term.toLowerCase());
   if(start>=0&&letter===e.paragraph&&!marks.some(mark=>start<mark.end&&start+term.length>mark.start))marks.push({start,end:start+term.length,background:safeColor(run.background),foreground:safeColor(run.foreground)});
  }
  marks.sort((a,b)=>a.start-b.start);let cursor=0,body='';
  for(const mark of marks){const style=[mark.background&&mark.background!=='#ffffff'?`background-color:${mark.background}`:'background-color:transparent',mark.foreground?`color:${mark.foreground}`:''].filter(Boolean).join(';');body+=escape(passage.slice(cursor,mark.start))+`<mark style="${style}">${escape(passage.slice(mark.start,mark.end))}</mark>`;cursor=mark.end;}
  body+=escape(passage.slice(cursor));
  return `<div class="cbt-passage-paragraph paragraph ${letter===e.paragraph?'explanation-active-paragraph':''}" id="explanation-paragraph-${letter}"><span class="cbt-paragraph-label">${letter}</span><p>${body}</p></div>`;
 }).join('');
}

function robotsPassageWithEvidence(e){
 return Object.entries(PASSAGE).map(([id,passage])=>{
  const gs=e.evidenceGroups.filter(g=>g.paragraph===id),marks=gs.flatMap(g=>g.marks);
  const points=[...new Set([0,passage.length,...marks.flatMap(m=>[m.start,m.end])])].sort((a,b)=>a-b);let body='';
  for(let i=0;i<points.length-1;i++){
   const start=points[i],end=points[i+1],cover=marks.filter(m=>m.start<=start&&m.end>=end),piece=escape(passage.slice(start,end));
   const safeColor=v=>/^#[0-9a-f]{6}$/i.test(v||'')?v:null;
   const bg=cover.findLast(m=>m.background&&m.background!=='#ffffff')?.background,fg=cover.findLast(m=>m.foreground)?.foreground;
   body+=cover.length?`<mark style="background-color:${safeColor(bg)||'transparent'};${safeColor(fg)?`color:${safeColor(fg)}`:''}">${piece}</mark>`:piece;
  }
  return `<div class="cbt-passage-paragraph paragraph ${gs.length?'explanation-active-paragraph':''}" id="explanation-paragraph-${id}"><p>${body}</p></div>`;
 }).join('');
}

function passageWithEvidence(...args){return (args[0]?.evidenceGroups?robotsPassageWithEvidence:legacyPassageWithEvidence)(...args);}

function putExplanationMarkup(markup){if(backgroundExplanation)patchPracticeResultView(explanationDialog,markup);else explanationDialog.innerHTML=markup;}
function legacyRenderExplanation(){
 const a=explanationAttempt,e=resultCache.get(a.id)?.explanations?.entries?.[explanationNumber];
 if(!e){putExplanationMarkup('<p>Chưa tải được phần giải thích.</p>');return;}
 const raw=document.createElement('template');raw.innerHTML=explanationContent(e);
 const analysis=raw.content.querySelector('.explanation-analysis')?.innerHTML||'';
 const evidence=e.kind==='mcq'?e.options.find(option=>option.correct)?.evidence:e.evidence;
 const prompt=e.heading?[e.heading]:e.prompt?[e.prompt]:[];
 const row=a.result.rows.find(item=>item.number===explanationNumber),answer=e.answer.join(' / ');
 putExplanationMarkup(`<div class="explanation-dialog-shell"><header class="explanation-dialog-header"><div><span class="kicker">BUỔI ${LESSON.lesson} · ĐÁP ÁN VÀ GIẢI THÍCH</span><h2 id="explanation-dialog-title">Câu ${explanationNumber} · ${e.kind==='headings'?'Matching Headings':e.kind==='mcq'?'Multiple Choice':'Summary Completion'}</h2></div><button type="button" class="explanation-dialog-close" data-action="explanation-close" aria-label="Đóng giải thích">×</button></header><div class="explanation-dialog-columns"><section class="explanation-dialog-passage" aria-label="Toàn bài đọc"><div class="explanation-dialog-pane-head"><strong>Bài đọc · ${escape(LESSON.title)}</strong><span>Đoạn ${escape(e.paragraph)}</span></div><div class="explanation-dialog-passage-scroll"><p class="passage-subtitle">The successes and failures of the Doble brothers and their steam cars</p>${passageWithEvidence(e)}</div></section><section class="explanation-dialog-detail" aria-label="Đáp án và giải thích"><div class="explanation-dialog-detail-scroll"><div class="explanation-dialog-answer"><span>Đáp án đúng <strong>${escape(answer)}</strong></span><span>Bài làm của bạn <strong>${escape(a.answers[explanationNumber]||'—')}</strong></span><span class="result-${row.state}">${row.state==='correct'?'Đúng':row.state==='blank'?'Bỏ trống':'Sai'}</span></div><h3>Đối chiếu ý trong đề và bài đọc</h3><p class="explanation-dialog-hint">Các màu giống nhau chỉ ý tương ứng, kể cả khi cách diễn đạt khác nhau.</p><div class="explanation-dialog-compare"><section><h4>${e.kind==='headings'?'Heading cần chọn':'Nội dung đề bài'}</h4>${explanationParagraphs(prompt)}</section><section><h4>Bằng chứng · Đoạn ${escape(e.paragraph)}</h4>${explanationParagraphs(evidence||[])}</section></div><section class="explanation-dialog-analysis"><h3>Giải thích chi tiết</h3>${analysis}</section></div></section></div><footer class="explanation-dialog-footer"><span>Câu ${explanationNumber-firstQuestion()+1}/${total()}</span><nav aria-label="Chuyển câu giải thích"><button type="button" class="button outline" data-action="explanation-prev" ${explanationNumber===firstQuestion()?'disabled':''}>← Câu trước</button><button type="button" class="button outline" data-action="explanation-next" ${explanationNumber===lastQuestion()?'disabled':''}>Câu sau →</button></nav></footer></div>`);
 if(!backgroundExplanation)explanationDialog.querySelector('[data-action="explanation-close"]').focus({preventScroll:true});
 if(!backgroundExplanation)setTimeout(alignExplanationEvidence,60);
}

function robotsRenderExplanation(){
 const a=explanationAttempt,e=resultCache.get(a.id)?.explanations?.entries?.[explanationNumber];
 if(!e){putExplanationMarkup('<p>Chưa tải được phần giải thích.</p>');return;}
 const row=a.result.rows.find(item=>item.number===explanationNumber),answer=e.answer.join(' / '),kind={names:'Matching Names',endings:'Matching Sentence Endings',mcq:'Multiple Choice'}[e.kind];
 const completion=e.completion?`<div class="explanation-matched-ending"><strong>Vế được ghép</strong>${explanationParagraphs([e.completion])}</div>`:'';
 putExplanationMarkup(`<div class="explanation-dialog-shell"><header class="explanation-dialog-header"><div><span class="kicker">BUỔI 9 · ĐÁP ÁN VÀ GIẢI THÍCH</span><h2 id="explanation-dialog-title">Câu ${explanationNumber} · ${kind}</h2></div><button type="button" class="explanation-dialog-close" data-action="explanation-close" aria-label="Đóng giải thích">×</button></header><div class="explanation-dialog-columns"><section class="explanation-dialog-passage" aria-label="Toàn bài đọc"><div class="explanation-dialog-pane-head"><strong>Bài đọc · Robots and us</strong><span>${e.evidenceGroups.length>1?'Đối chiếu '+e.evidenceGroups.length+' vị trí':'Đoạn '+e.evidenceGroups[0].paragraph}</span></div><nav class="explanation-anchor-nav" aria-label="Vị trí dẫn chứng">${e.evidenceGroups.map(g=>`<button type="button" class="button outline" data-evidence-paragraph="${g.paragraph}">Đoạn ${g.paragraph} · ${escape(g.speaker)}</button>`).join('')}</nav><div class="explanation-dialog-passage-scroll"><p class="passage-subtitle">Three leaders in their fields answer questions about our relationships with robots</p>${passageWithEvidence(e)}</div></section><section class="explanation-dialog-detail" aria-label="Đáp án và giải thích"><div class="explanation-dialog-detail-scroll"><div class="explanation-dialog-answer"><span>Đáp án đúng <strong>${escape(answer)}</strong></span><span>Bài làm của bạn <strong>${escape(a.answers[explanationNumber]||'—')}</strong></span><span class="result-${row.state}">${row.state==='correct'?'Đúng':row.state==='blank'?'Bỏ trống':'Sai'}</span></div><h3>Đối chiếu ý trong đề và bài đọc</h3><p class="explanation-dialog-hint">Các màu giống nhau chỉ ý tương ứng, kể cả khi cách diễn đạt khác nhau.</p><div class="explanation-dialog-compare"><section><h4>Nội dung đề bài</h4>${explanationParagraphs([e.prompt])}${completion}</section><section><h4>Bằng chứng</h4>${e.evidenceGroups.map(g=>`<div class="explanation-evidence-group" data-evidence-id="${g.paragraph}"><button type="button" class="evidence-location" data-evidence-paragraph="${g.paragraph}">Đoạn ${g.paragraph} · ${escape(g.speaker)} ↗</button>${explanationParagraphs(g.paragraphs)}</div>`).join('')}</section></div><section class="explanation-dialog-analysis"><h3>Giải thích chi tiết</h3>${explanationContent(e)}</section></div></section></div><footer class="explanation-dialog-footer"><span>Câu ${explanationNumber-26}/14</span><nav aria-label="Chuyển câu giải thích"><button type="button" class="button outline" data-action="explanation-prev" ${explanationNumber===27?'disabled':''}>← Câu trước</button><button type="button" class="button outline" data-action="explanation-next" ${explanationNumber===40?'disabled':''}>Câu sau →</button></nav></footer></div>`);
 if(!backgroundExplanation)explanationDialog.querySelector('[data-action="explanation-close"]').focus({preventScroll:true});
 explanationDialog.querySelectorAll('[data-evidence-paragraph]').forEach(b=>b.onclick=()=>alignExplanationEvidence(b.dataset.evidenceParagraph));
 if(!backgroundExplanation)setTimeout(()=>alignExplanationEvidence(),60);
}

function renderExplanation(...args){
 if(LESSON.authored){
  putExplanationMarkup(AuthoredUI.dialogHtml(LESSON,resultCache.get(explanationAttempt.id),explanationAttempt,explanationNumber,explanationParagraphs));
  if(!backgroundExplanation)explanationDialog.querySelector('[data-action="explanation-close"]').focus({preventScroll:true});
  explanationDialog.querySelectorAll('[data-evidence-paragraph]').forEach(button=>button.onclick=()=>alignExplanationEvidence(button.dataset.evidenceParagraph));
  if(!backgroundExplanation)setTimeout(()=>alignExplanationEvidence(),60);return;
 }
 return (isRobots()?robotsRenderExplanation:legacyRenderExplanation)(...args);}

function toggleExplanation(number,button){
 const attemptId=button.closest('[data-attempt-id]')?.dataset.attemptId;
 const attempt=record()?.attempts.find(item=>item.id===attemptId)||resultCache.get(attemptId)?.attempt;
 if(!attempt||!resultCache.get(attempt.id))return;
 explanationAttempt=attempt;explanationNumber=number;explanationTrigger=button;
 explanationDialog.showModal();renderExplanation();observeReadingDialog(explanationDialog,'explanation','opened');
}

function resultTable(a) {
    const data=resultCache.get(a.id)?.explanations;
    return `<section class="card section answer-explanations" data-attempt-id="${escape(a.id)}" aria-labelledby="explanations-title"><div class="section-heading"><h2 id="explanations-title">Đáp án và giải thích</h2><span class="pill">${total()} câu</span></div><div class="table-wrap detail-table-wrap"><table class="result-table detail-table"><thead><tr><th scope="col">Câu</th><th scope="col">Bài làm</th><th scope="col">Đáp án đúng</th><th scope="col">Kết quả</th><th scope="col">Giải thích</th></tr></thead><tbody>${Object.keys(KEY).map(n=>{
      const row=a.result.rows.find(r=>r.number===+n),correct=row.state==='correct',blank=row.state==='blank';
      const state=correct?'correct':blank?'blank':'incorrect';
      const answers=resultCache.get(a.id).key[n];const key=n>=21&&n<=23?answers[0].toUpperCase():answers.join(' / ');
      return `<tr class="detail-row detail-row-${state}" data-result-question="${n}"><td>${String(n).padStart(2,'0')}.</td><td data-label="Bài làm">${escape(a.answers[n]||'—')}</td><td data-label="Đáp án đúng">${key}</td><td class="${correct?'mark-good':blank?'muted':'mark-bad'}"><span class="detail-result-cell result-${state}"><span class="detail-result-icon" aria-hidden="true">${correct?'✓':blank?'–':'✕'}</span>${correct?'Đúng':blank?'Bỏ trống':'Sai'}</span></td><td><button type="button" class="explanation-button" data-action="explanation-toggle" data-question="${n}" aria-haspopup="dialog">Xem giải thích</button></td></tr>`;
    }).join('')}</tbody></table></div>${data?.source?.url?`<div class="explanation-source"><a href="${escape(data.source.url)}" target="_blank" rel="noopener noreferrer">Tài liệu giải thích ↗</a></div>`:''}</section>`;
  }

function attemptHistory(rec,selected,teacher=false,id=studentId) {
    return `<div class="history">${rec.attempts.map(a=>`<button type="button" data-action="${teacher?'teacher-attempt':'result-attempt'}" data-student="${id}" data-attempt="${a.no}" class="${a.no===selected?'selected':''}">Lần ${a.no}<span>${a.status==='submitted'?`${a.finalScore}/${total()} · Đã nộp`:a.status==='reset'?'Đã reset':`Đang làm · ${countAnswered(a)}/${total()}`}</span></button>`).join('')}</div>`;
  }

function resultScreen({preserve=false}={}) {
    const rec=record(); const a=rec?.attempts.find(a=>a.no===+(routeParams.get('attempt') || current()?.no));
    if(!a) { navigate('prep'); return; }
    const submitted=a.status==='submitted';
    const markup=hero(submitted?`BUỔI ${LESSON.lesson} · KẾT QUẢ READING`:`BUỔI ${LESSON.lesson} · LỊCH SỬ LÀM BÀI`,submitted?(LESSON.passages?'Bạn đã hoàn thành bài Reading':'Bạn đã hoàn thành passage'):`Lần ${a.no} đã ${a.status==='reset'?'reset':'tạm dừng'}`,submitted?completionCopy(a):'Bài này chưa được nộp. Đáp án đúng chỉ mở sau khi hoàn thành.')+identityBar()+`<div class="meta-row section"><span>Lần làm bài <strong>${a.no}</strong></span><span>${submitted?(a.method==='timeout'?'Hệ thống thu bài khi hết giờ':'Bạn chủ động nộp bài'):'Chưa nộp bài'}</span><span>Đã làm <strong>${timeLabel(FULL_TIME-a.remainingMs)}</strong></span></div>${submitted?`${practiceDraftNotice(localStorage,cacheKey(),identity,a,escape)}<section class="result-summary"><div class="score-box"><strong>${a.finalScore}<span>/${total()}</span></strong><small>Số câu trả lời đúng<br>${LESSON.passages?'Điểm của toàn bài Reading':'Điểm của riêng passage này'}</small></div><div class="score-details"><h2>${escape(LESSON.title)}</h2><p class="small muted">${escape(AuthoredUI.sourceLabel(LESSON))} · Câu ${firstQuestion()}–${lastQuestion()}</p><div class="type-scores">${(LESSON.passages||LESSON.groups).map(g=>`<div><strong>${resultFor(a,g.start,g.end)}/${g.end-g.start+1}</strong><span>${escape(g.label)}</span></div>`).join('')}</div></div></section>${docsNotice(a)}`:`<div class="note">${countAnswered(a)}/${total()} câu đã trả lời. ${a.status==='reset'?'Lần này được lưu trong lịch sử nhưng không có điểm hoàn thành.':'Bạn có thể tiếp tục bằng thời gian còn lại.'}</div>`}<div class="actions section">${current()?.status==='paused'?btn('Tiếp tục lần đang làm','resume'):''}${btn('Reset và làm lại từ đầu','request-reset','outline')}${textBtn(identity?.documentUrl?'Về tài liệu bài tập':'Về đầu bài','show-docs')}</div><section class="section"><h3>Lịch sử làm bài</h3>${attemptHistory(rec,a.no)}</section>${submitted?resultTable(a):''}`+footer();
    putResultMarkup(markup,preserve);if(submitted)resultView.sync();else resultView.close();
  }
// Các thao tác chỉ ghi khi tab đang giữ lượt làm. Chọn chữ dùng adapter nguyên bản của Term Test.
document.addEventListener('click',event=>{
 const target=event.target.closest('[data-action]');if(!target||target.disabled)return;
 const a=current(),n=+target.dataset.question;
 const actions={
  'open-assignment':()=>navigate('login'),'show-docs':()=>identity?.documentUrl?window.open(identity.documentUrl,'_blank','noopener'):navigate('docs'),
  'change-student':changeStudent,
  begin,resume,'lookup-receipt':()=>reviewResume(true),pause:()=>pause(),'request-reset':requestReset,'request-submit':requestSubmit,'show-result':()=>loadResult(a.no),
  'close-modal':closeModal,'confirm-modal':()=>{const fn=modalAction;closeModal();fn?.();},'show-annotation-backup':showAnnotationBackup,
  tab:()=>switchTab(target.dataset.tab),jump:()=>jump(n),passage:()=>changePassage(target.dataset.passage),
  flag:()=>{if(!writable())return;a.flags=a.flags.includes(n)?a.flags.filter(x=>x!==n):[...a.flags,n];persist();updateProgress();},
  review:()=>review(),'review-filter':()=>review(target.dataset.filter),'close-review':()=>document.querySelector('#review-panel').hidden=true,
  'review-jump':()=>{document.querySelector('#review-panel').hidden=true;jump(n);},'mobile-pane':()=>setMobilePane(target.dataset.pane),
  notes:()=>{window.ReadingAnnotations?.closeNotePanel();window.ReadingAnnotations?.refreshNotes();const p=document.querySelector('#notes-panel');p.hidden=!p.hidden;a.notesOpen=!p.hidden;persist();if(!p.hidden)document.querySelector('#notes').focus();},
  'find-start':()=>{
   const start=app.querySelector('.start-panel [data-action="begin"]');
   start?.focus({preventScroll:true});
   start?.scrollIntoView({block:'center'});
  },
  'font-up':()=>changeFont(10),'font-down':()=>changeFont(-10),'explanation-toggle':()=>toggleExplanation(n,target),
  'explanation-close':closeExplanation,'explanation-prev':()=>{explanationNumber=LESSON.authored?+LESSON.questionIds[LESSON.questionIds.indexOf(String(explanationNumber))-1]:explanationNumber-1;renderExplanation();},'explanation-next':()=>{explanationNumber=LESSON.authored?+LESSON.questionIds[LESSON.questionIds.indexOf(String(explanationNumber))+1]:explanationNumber+1;renderExplanation();},
  highlight:()=>{if(!writable())return;const letter=document.querySelector('.paragraph.spot')?.dataset.paragraph;if(!letter)return;a.highlighted=a.highlighted.includes(letter)?a.highlighted.filter(x=>x!==letter):[...a.highlighted,letter];persist();document.querySelector(`#paragraph-${letter}`).classList.toggle('highlighted',a.highlighted.includes(letter));},
  'result-attempt':()=>loadResult(target.dataset.attempt),'check-network':async()=>{try{await request('/state');networkFailed=false;refreshPracticeConnection(app,render);notify(practiceSubmissionHint(pendingOperation,current())?(pendingOperation.rejectedDraft?'Đã kết nối. Nhấn Tiếp tục để đối chiếu các bản.':'Đã kết nối. Chọn “Chỉ kiểm tra kết quả” nếu bạn chưa muốn gửi lại.'):'Đã kết nối. Nhấn Tiếp tục để làm bài.',true);}catch(e){notify(e.message,true);}},
  'teacher-result':()=>{location.hash=`submission=${target.dataset.submission}`;},
  'teacher-logout':teacherLogout,
  'retry-save':retryStorage
 };
 actions[target.dataset.action]?.();document.querySelector('.homework-options[open]')?.removeAttribute('open');
});

function writable(){return route==='exercise'&&current()?.status==='running'&&current()?.owner===TAB&&!saveError&&!busy;}
document.addEventListener('click',event=>{const p=event.target.closest('[data-paragraph]');if(p)document.querySelectorAll('.paragraph').forEach(el=>el.classList.toggle('spot',el===p));});
document.addEventListener('change',event=>{
 const input=event.target;
 if(input.id==='class-select'&&sharedEntry){selectSharedClass(input.value);return;}
 if(input.id==='class-select'){const select=document.querySelector('#student-select');select.disabled=!input.value;select.value='';document.querySelector('#login-submit').disabled=true;}
 if(input.id==='student-select')document.querySelector('#login-submit').disabled=!input.value;
 if(input.dataset.answer&&input.type!=='text')saveAnswer(input);
});
document.addEventListener('input',event=>{const input=event.target;if(input.dataset.answer&&input.type==='text')saveAnswer(input);if(input.id==='notes'&&writable()){current().notes=input.value;consumeTime();persist();}});
document.addEventListener('focusin',event=>{const n=event.target.dataset?.answer;if(n&&writable()){current().activeQuestion=+n;persist();updateProgress();}});
document.addEventListener('scroll',event=>{if(['passage-scroll','question-scroll'].includes(event.target.id))rememberScroll();},true);
function saveAnswer(input){if(!writable()||!lease?.id)return;current().answers[input.dataset.answer]=input.value;consumeTime();if(!persist())return;savedStatus('Đã giữ trên thiết bị · đang lưu');updateProgress();}
document.addEventListener('submit',async event=>{
 if(event.target.id!=='login-form')return;event.preventDefault();const button=document.querySelector('#login-submit');button.disabled=true;
 try{const id=document.querySelector('#student-select').value,classCode=document.querySelector('#class-select').value;
  await loginSelected(id,classCode,{remember:true});
 }catch(e){const error=document.querySelector('#login-error');if(error)error.textContent=e.message;else notify(e.message);}finally{button.disabled=false;}
});
function recoverLocal(){
 const a=current();try{pendingOperation=JSON.parse(sessionStorage.getItem(`reading-operation:${identity.bindingId}`)||'null');}catch{pendingOperation=null;}if(!a||!['running','paused'].includes(a.status))return;
 const serverSequence=a.sequence;
 try{const local=ownedPracticeDraft(localStorage.getItem(cacheKey()),identity);
  const recovery=practiceRecovery(a,local,{operation:pendingOperation});
  if(recovery){Object.assign(a,recovery.snapshot);a.remainingMs=Math.min(a.remainingMs,local.remainingMs);lease=local.lease;activeMs=local.snapshot.activeMs;pendingOperation=pendingOperation||local.pendingOperation||null;}
  else{
   if(local?.attemptId===a.id&&local.snapshot?.sequence>serverSequence&&!hasAnnotationBackup())
    localStorage.setItem(annotationBackupKey(),JSON.stringify(local));
   lease=null;activeMs=0;
  }
  emitReadingJournal('restore',{state:local?recovery?'local':'rejected':'server',
   serverSequence,...(Number.isSafeInteger(local?.snapshot?.sequence)?{localSequence:local.snapshot.sequence}:{}),
   leaseMatches:Boolean(a.leaseId&&local?.lease?.id===a.leaseId),attemptMatches:Boolean(local&&local.attemptId===a.id),remainingMs:Math.max(0,Math.round(a.remainingMs))});
  pendingOperation=rejectedPracticeReview(localStorage,'reading',identity,a,pendingOperation);
  a.status='paused';a.owner=null;
  observeReadingTimer('paused','unknown');
 }catch{emitReadingJournal('restore',{state:'storage_unavailable',serverSequence,remainingMs:Math.max(0,Math.round(a.remainingMs))});observeReadingTimer('paused','storage');saveError=true;showStorageError();}
}
window.addEventListener('hashchange',()=>{if(/(?:^|[?&])classroom=/.test(location.hash.slice(1))&&(!ClassroomUI||ClassroomUI.classroomBindingFromHash(location.hash)!==classroomBinding)){location.reload();return;}resultRead++;clearResultRetry?.();clearResultRetry=null;resultView.close();if(location.pathname.endsWith('/teacher.html')){route='teacher';teacherScreen();}else render();});
window.addEventListener('offline',()=>pause('offline'));
window.addEventListener('online',()=>{networkFailed=false;if(route==='resume')refreshPracticeConnection(app,render);});
document.addEventListener('visibilitychange',()=>{if(readingJournalScope)emitReadingJournal('visibility',{hidden:document.hidden,sequence:current()?.sequence||0});if(document.hidden){resultView.close();pause('hidden');}else resultView.sync();});
window.addEventListener('pagehide',()=>{resultView.close();pause('closed',false);});
window.addEventListener('beforeunload',()=>{resultView.close();pause('closed',false);});
window.addEventListener('storage',event=>{
 if(teacherReads?.changed(event.key)&&location.pathname.endsWith('/teacher.html')){
  try{sessionStorage.removeItem('reading-teacher-token');}catch{}
  resultCache.clear();db={students:{}};identity=null;
  // teacherScreen clears results synchronously, preserving the reading position.
  teacherScreen();return;
 }
 if(event.key!==checkpointKey||!event.newValue||!current())return;
 try{const fresh=JSON.parse(event.newValue);if(fresh.attemptId!==current().id||fresh.lease?.id!==lease?.id){lastTick=0;current().status='paused';current().pauseReason='conflict';lease=null;closeModal();observeReadingTimer('paused','conflict');navigate('resume');}}catch{}
});
modal.addEventListener('cancel',()=>modalAction=null);
modal.addEventListener('close',()=>observeReadingDialog(modal,readingModalKind,'closed'));
let explanationPressedOutside=false;
function outsideExplanation(event){const rect=explanationDialog.getBoundingClientRect();return event.clientX<rect.left||event.clientX>rect.right||event.clientY<rect.top||event.clientY>rect.bottom;}
explanationDialog.addEventListener('pointerdown',event=>{explanationPressedOutside=event.target===explanationDialog&&outsideExplanation(event);});
explanationDialog.addEventListener('pointerup',event=>{const close=explanationPressedOutside&&event.target===explanationDialog&&outsideExplanation(event);explanationPressedOutside=false;if(close)closeExplanation();});
explanationDialog.addEventListener('pointercancel',()=>{explanationPressedOutside=false;});
explanationDialog.addEventListener('close',()=>{observeReadingDialog(explanationDialog,'explanation','closed');explanationTrigger?.focus();explanationTrigger=null;});
window.addEventListener('resize',()=>{if(explanationDialog.open)setTimeout(alignExplanationEvidence,60);});
window.ReadingInteractionBridge={current,questionIds:()=>LESSON.questionIds,scope:()=>`${identity?.bindingId}:${current()?.id||''}`,writable,
 annotationLimit:()=>annotationLimit,annotationFeedback:notify,
 annotationFits:(candidate,replacedId)=>{
  const draft=snapshot(),items=draft.annotations;
  draft.annotations=replacedId?items.map(item=>item.id===replacedId?candidate:item):[...items,candidate];
  const size=jsonByteLength(draft);
  return size<=512*1024-4096||Boolean(replacedId&&size<jsonByteLength({...draft,annotations:items}));
 },
 revealAnnotation:annotation=>{const id=/^reading-(?:passage|questions)-(.+)$/.exec(annotation.rootKey||'')?.[1];if(LESSON.passages?.some(p=>p.id===id))changePassage(id);},
 save:()=>{if(!writable())return false;consumeTime();return persist();},showPane:setMobilePane,
 closeGeneralNotes:()=>{const panel=document.querySelector('#notes-panel');if(panel)panel.hidden=true;if(current())current().notesOpen=false;}};
window.dispatchEvent(new Event('reading-interaction-ready'));
setInterval(tick,250);
function classroomLoginScreen(){
 app.innerHTML='<section class="card card-pad"><h1>Chọn tên của bạn</h1><div id="classroom-practice-signin"></div></section>';
 ClassroomUI.mountPracticeGoogle({mount:app.querySelector('#classroom-practice-signin'),binding:classroomBinding,lesson:requestedLesson,request,
  accept(result){
   sessionToken=result.token;
   try{sessionStorage.setItem(SESSION,sessionToken);}catch{}
   apply(result);recoverLocal();navigate(['running','paused'].includes(current()?.status)?'resume':'prep');
  }});
}
function refreshClassroomStart(){
 stopClassroomRefresh?.();
 const token=sessionToken,active=()=>route==='prep'&&token===sessionToken;
 stopClassroomRefresh=ClassroomUI.refreshPreparation(classroomPreparation,{mount:app,active,
  read:async()=>ClassroomUI.verifiedPracticeSession({...await request('/state'),token},classroomBinding,requestedLesson).preparation,
  update(next){classroomPreparation=next;refreshClassroomStart();}});
}
async function restoreClassroomSession(){
 try{sessionToken=forceNamePicker?'':sessionStorage.getItem(SESSION)||'';}catch{}
 if(sessionToken){
  try{
   const restored=ClassroomUI.verifiedPracticeSession({...await request('/state'),token:sessionToken},classroomBinding,requestedLesson);
   apply(restored);recoverLocal();
  }catch{
   sessionToken='';
   try{sessionStorage.removeItem(SESSION);}catch{}
  }
 }
 ready=true;
 navigate(sessionToken?(['running','paused'].includes(current()?.status)?'resume':'prep'):'login');
}
async function bootstrap(){
 app.innerHTML='<section class="card card-pad"><h1>Đang mở bài Reading…</h1><p>Kiểm tra link bài tập và bản lưu gần nhất.</p></section>';
 try{
  if(location.pathname.endsWith('/teacher.html')){ready=true;route='teacher';await teacherScreen();return;}
  if(classroomRoute){
   if(!classroomBinding||!/^[a-z0-9_-]{3,100}$/.test(requestedLesson))
    throw Error('Link Classroom chưa đầy đủ. Hãy mở lại từ Docs cá nhân.');
   await restoreClassroomSession();return;
  }
  const entry=new URLSearchParams(location.hash.split('?')[1]).get('entry');
  if(entry){try{sessionStorage.setItem(ENTRY,entry);}catch{}try{history.replaceState(history.state,'',location.pathname+location.search+'#login');}catch{/* URL không được chặn xử lý bài hoặc màn đang xem. */}}
  try{entryToken=entry||sessionStorage.getItem(ENTRY)||'';sessionToken=!forceNamePicker&&courseIdentity.canRestoreSession()?sessionStorage.getItem(SESSION)||'':'';}catch{entryToken=entry||'';sessionToken='';}
  sharedEntry=!entryToken;
  // Kiểm chủ link trước khi đọc bất kỳ bài/nháp nào của phiên đã lưu.
  if(personalEntry){
   entryInfo=entryToken?await request('/open',{entryToken}):await request(`/entry-context?documentId=${encodeURIComponent(docId)}&code=${encodeURIComponent(entryQuery.get('assignmentCode')||requestedLesson)}`);
   if(entryInfo.documentId!==docId||!entryInfo.bindingId||!entryInfo.selectedStudentRef
     ||entryQuery.has('assignmentCode')&&entryInfo.assignmentCode!==entryQuery.get('assignmentCode')
     ||entryQuery.has('class')&&entryInfo.classCode!==entryQuery.get('class'))throw new Error('Chủ link, lớp hoặc mã bài chưa khớp. Hãy mở đúng link Homework.');
   STUDENTS=entryInfo.students.filter(s=>(s.id||s.studentRef)===entryInfo.selectedStudentRef);
   if(!entryToken&&entryInfo.entryMode==='homework')sharedEntry=false;
   if(STUDENTS.length!==1)throw new Error('Link chưa có duy nhất chủ bài hợp lệ.');
   setLesson(entryInfo.lesson);entryValidated=true;
  }else if(entryToken){entryInfo=await request('/open',{entryToken});STUDENTS=entryInfo.students;setLesson(entryInfo.lesson);}
  if(sessionToken){try{const saved=await request('/state');
    if(personalEntry&&(saved.identity?.bindingId!==entryInfo.bindingId||saved.identity?.studentRef!==entryInfo.selectedStudentRef))throw Object.assign(new Error('Phiên khác chủ link.'),{code:'ENTRY_OWNER_MISMATCH'});
    apply(saved);recoverLocal();
   }catch(e){if(['UNAUTHORIZED','ENTRY_OWNER_MISMATCH'].includes(e.code)){sessionToken='';sessionStorage.removeItem(SESSION);}else throw e;}}
  if(sharedEntry){
   if(sessionToken&&identity?.entryMode!=='shared'){sessionToken='';studentId='';identity=null;sessionStorage.removeItem(SESSION);}
   let catalog;
   try{catalog=await request(`/library/${encodeURIComponent(personalEntry?entryInfo.assignmentCode:requestedLesson)}`);}catch(e){if(e.code!=='LESSON_NOT_OPEN'||!sessionToken)throw e;}
   if(catalog){CLASSES=personalEntry?catalog.classes.filter(c=>c.id===entryInfo.classId&&c.classCode===entryInfo.classCode):catalog.classes;if(!personalEntry)entryInfo=catalog;setLesson(catalog.lesson);}
   if(personalEntry&&!catalog&&sessionToken)CLASSES=[{id:entryInfo.classId,classCode:entryInfo.classCode}];
   if(personalEntry&&CLASSES.length!==1)throw new Error('Chủ link chưa còn trong lớp được mở bài.');
   let memory={};try{memory=JSON.parse(localStorage.getItem(MEMORY))||{};}catch{}
   selectedClassId=personalEntry?entryInfo.classId:CLASSES.find(c=>c.classCode===(forceNamePicker?entryQuery.get('class'):identity?.classCode||(courseIdentity.read().status==='ok'?'':memory.classCode)))?.id||'';
   if(selectedClassId&&!personalEntry){const roster=await request(`/library/${encodeURIComponent(requestedLesson)}/classes/${encodeURIComponent(selectedClassId)}`);STUDENTS=roster.students;}
  }
  if(!sharedEntry&&!sessionToken&&!entryToken)throw new Error('Hãy mở lại bằng nút CTA trong bản Homework của bạn.');
  ready=true;
  if(sessionToken){courseIdentity.pin(identity.studentRef);navigate(['running','paused'].includes(current()?.status)?'resume':'prep');}
  else{let automatic=false;try{automatic=await autoLoginRemembered();}catch(e){notify(e.message);}if(!automatic)navigate('login');}
 }catch(e){app.innerHTML=`<section class="card card-pad">${location.pathname.endsWith('/teacher.html')?'<h1>Chưa mở được bài Reading</h1>':'<h1>Chọn tên của bạn</h1><label class="field">Lớp<select disabled><option>Chọn lớp của bạn</option></select></label><label class="field">Học viên<select disabled><option>Chọn tên của bạn</option></select></label>'}<p>${escape(e.message)}</p><p>Giữ nguyên link và thử tải lại khi kết nối ổn định.</p></section>`;}
}
bootstrap();

})();
