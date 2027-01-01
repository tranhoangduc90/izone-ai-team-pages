(async () => {
'use strict';
const [{renderGradingStatus},{listeningSnapshotPosition}]=await Promise.all([
 import('../shared/grading-status.mjs?v=1'),
 import('./recovery-clock.mjs?v=2da1d0098b0f').catch(()=>{
   // A missing asset during a rolling release must not prevent startup.
   console.warn('LISTENING_CLOCK_UNAVAILABLE');
   return {listeningSnapshotPosition:a=>a.audioPosition||0};
 })
]);
const {ownedPracticeDraft,practiceRecovery,observePracticeDraft,savePracticeDraft,retryPracticeDraft,showPracticeComparison,refreshPracticeConnection,deferPracticeResume,practicePauseGuard,practiceResultMatches,practiceReplyMatches,practiceSubmitGuard,readPracticeSubmission,practiceDraftNotice,practiceSubmissionHint,rejectedPracticeReview,rememberPracticeRejection,showPracticeRecoveryNotice,reviewPracticeResume}=await import('../shared/practice-recovery-v1.mjs?v=27&k67=2612q&receipt=2712b');
const {expandPracticePulseAck}=await import('../shared/practice-pulse-ack.mjs?v=20261102-pulse1');
const {expandPracticeHistory,practiceHistoryPath}=await import('../shared/practice-history.mjs?v=20261102-history1');
const {createPracticeResultView,patchPracticeResultView,patchPracticeResultPart}=await import('../shared/practice-result-view.mjs?v=20261102-result1');
let serverCapabilities={};
const AuthoredUI=await import('./authored-ui.js?k67=2712a&routes=20261217-1&v=20261109-map-flow1&editorial=20261203-1');
const {fetchListeningAudio,clearListeningAudioMemory}=await import('./audio-delivery.mjs?v=20261026-review-fast1&journal=20261024-audio-v1&audio=20261028-part-rescue-v1&r2=20261107-1&practice-r2-catalog=20261127-1');
let AUTHORED_DEF=null;
// Nhận bài từ API sau bắt đầu. Nháp giữ trên máy; điểm, lượt và thời gian do máy chủ xác nhận.
let CODE='67-practice-listening_mcq_flowchart',FULL_TIME=579207;const TAB=crypto.randomUUID();
let AUDIO_DURATION=459.207, REVIEW_TIME=120000;const audio=document.querySelector('#listening-audio');
let audioBlob='',audioBlobAttempt='',seekingAudio=false,playbackGeneration=0,audioStarted=false,audioFetchController=null;
const app=document.querySelector('#app'),modal=document.querySelector('#modal');
const qa225=new URLSearchParams(location.search).get('qa225')==='1'
 && location.pathname.endsWith('/listening-practice/')
 && new URLSearchParams(location.search).get('lesson')==='67-practice-listening_c21_t1_full_test'
 && !new URLSearchParams(location.search).has('documentId') && !location.hash.includes('classroom=');
const API=qa225?'https://ducizone.ddns.net/qa225-journey/listening/api':window.LISTENING_CONFIG.apiBase.replace(/\/$/,'');
const MEMORY=qa225?'qa225:listening':'listening-practice67-identity';
const classroomRoute=/(?:^|[?&])classroom=/.test(location.hash.slice(1));
const ClassroomUI=classroomRoute?await import('../shared/classroom-practice-entry.mjs?v=20261205-practice2&picker=20261217'):null;
const classroomBinding=ClassroomUI?.classroomBindingFromHash(location.hash);
let classroomPreparation,stopClassroomRefresh;
const entryQuery=new URLSearchParams(location.search);
const {sharedLesson}=await import('../shared/practice-links.mjs?v=20261226-6');
const requestedLesson=classroomRoute||entryQuery.has('documentId')||location.pathname.endsWith('/teacher.html')
 ?(entryQuery.get('lesson')||entryQuery.get('assignmentCode')||CODE):sharedLesson('listening',entryQuery,CODE);
if(requestedLesson===null){
 document.title='Listening';
 document.querySelector('.topbar h1').textContent=document.title;
 app.textContent='Mã bài trong đường dẫn bị thiếu hoặc không khớp. Hãy kiểm tra lại đường dẫn của bài bạn muốn mở.';
 return;
}
const docId=qa225?'qa225:listening':classroomBinding?'classroom:'+classroomBinding:entryQuery.get('documentId')||`lesson:${requestedLesson}`;
const personalEntry=entryQuery.has('documentId');
const forceNamePicker=!personalEntry&&entryQuery.get('fresh')==='1';
let entryValidated=false;
let sharedEntry=false,CLASSES=[],selectedClassId='',rosterGeneration=0;
const SESSION=`listening-practice67-session:${docId}`,ENTRY=`listening-practice67-entry:${docId}`;
const {createCourseStudentIdentity,requestMappingStudentIdentity}=await import('../shared/course-student-identity.js?v=20261018-identity-v1');
// QA never reads or modifies the browser's remembered production learner.
const courseIdentity=qa225?{
 read(){return {status:'empty'}},subscribe(){},isCurrent(){return false},automaticContext(){return null},async resolve(){return {status:'empty'}},pin(){},prepare(){return null},async commit(){return {status:'empty'}},
 async forget(){return {status:'ok'}},canRestoreSession(){return true}
}:createCourseStudentIdentity({product:'listening-practice',entry:docId,requestIdentity:requestMappingStudentIdentity});
const escape=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const btn=(label,action,style='',extra='')=>`<button type="button" class="button ${style}" data-action="${action}" ${extra}>${label}</button>`;
const textBtn=(label,action,extra='')=>`<button type="button" class="text-button" data-action="${action}" ${extra}>${label}</button>`;
const dateLabel=date=>new Date(date).toLocaleString('vi-VN',{hour:'2-digit',minute:'2-digit',day:'2-digit',month:'2-digit'});
const timeLabel=ms=>{const s=Math.max(0,Math.ceil(ms/1000));return `${String(Math.floor(s/60)).padStart(2,'0')}:${String(s%60).padStart(2,'0')}`;};
const normal=s=>String(s||'').trim().toLowerCase().replace(/\s+/g,' ');
let KEY=Object.fromEntries(Array.from({length:10},(_,i)=>[i+21,[]]));
const originalListening={code:CODE,keys:KEY,time:FULL_TIME,audio:AUDIO_DURATION,review:REVIEW_TIME};
let LESSON=null;
let routesAvailable=false,stopStudy=null,plannedVariant=null,studyGeneration=0;
const routeCode='67-practice-listening_c21_t1_full_test';
const inReadAhead=a=>!!LESSON?.readAheadMs&&a?.phase==='listening'&&(a.audioPosition||0)*1000<LESSON.readAheadMs;
const attemptTotal=a=>a.route?.questionCount||a.result?.rows?.length||(a.code===routeCode||CODE===routeCode?40:total());
function endStudy(){studyGeneration++;stopStudy?.();stopStudy=null;plannedVariant=null;}
function backToWork(){
 const a=current();
 if(a?.status==='submitted')loadResult(a.no);
 else navigate(a?'resume':'prep');
}
async function launchStudy(resetMode=false){
 endStudy();
 const generation=studyGeneration,token=sessionToken,selected=identity.bindingId;
 const live=()=>generation===studyGeneration&&token===sessionToken&&selected===identity?.bindingId;
 const old=resetMode?current():null;
 const scope=old?{attemptId:old.id,...(old.status==='paused'&&lease?{lease}:{})}:{};
 try{
  const initial=await request('/pre-homework',{...scope,action:'inspect',guided:true});
  if(!live())return;
  const {mountPreparation}=initial.guided?await import('./guided-preparation.mjs?v=20261218-1&notice=20261224-13&retry=2712c'):
    await import('./listening-preparation.mjs?v=20261217-1&notice=20261224-12');
  let first=initial;
  if(!live())return;
  stopStudy=mountPreparation({
    owner:{binding:identity.bindingId,student:identity.studentRef,classCode:identity.classCode,
     assignment:identity.assignmentId,lesson:requestedLesson,tab:TAB,attempt:old?old.id:'before-first'},
    app,hero,identityBar,footer,ui:AuthoredUI,clock:timeLabel,notify,cancel:old?backToWork:null,
    request:(body,signal)=>{
      if(first&&body.action==='inspect'){const data=first;first=null;return Promise.resolve(data);}
      return request('/pre-homework',{...scope,...body,guided:!!initial.guided},false,false,{signal});
    },
    async clip(id,backup,signal){
     const response=await fetch(`${API}/pre-homework/audio`,{method:'POST',cache:'no-store',
       headers:{Authorization:'Bearer '+token,'Content-Type':'application/json',
        ...(personalEntry&&entryValidated?{'X-Izone-Document':docId,'X-Izone-Assignment':entryInfo.assignmentCode}:{}),...(classroomBinding&&identity?.documentId?{'X-Izone-Document':identity.documentId,'X-Izone-Assignment':requestedLesson}:{})},
       body:JSON.stringify({...scope,id,backup,direct:!!initial.guided}),signal:AbortSignal.any([signal,AbortSignal.timeout(8000)])});
     if(!response.ok)throw Object.assign(Error('Chưa mở được bản nghe.'),{status:response.status});
     return initial.guided?response.json():response.arrayBuffer();
    },
    ready({variant,lesson}){
     if(!live())return;
     plannedVariant=variant;setAuthoredLesson(lesson);AUTHORED_DEF=null;PASSAGE={};
     const copy=variant==='parts34'?'20 câu · Khoảng 16 phút 40 giây. Bạn có thêm 30 giây đọc Part 3 trước khi audio tự phát. Nghe một lượt ở tốc độ gốc. Sau Part 4, bạn có 2 phút rà lại cả 20 câu.':'Nghe một lượt ở tốc độ gốc. Sau audio có thời gian rà bài.';
     app.innerHTML=hero('BUỔI 15 · CHUẨN BỊ LÀM BÀI',variant==='parts34'?'Homework chính · Part 3 và Part 4':escape(lesson.title),copy)+identityBar()+
       AuthoredUI.prepHtml(lesson,null,'listening',btn,textBtn)+(old?'<div class="section">'+textBtn('Quay lại lượt cũ','cancel-reset')+'</div>':'')+footer();
     window.scrollTo(0,0);
    }
  });
 }catch(e){
  if(!live())return;
  app.innerHTML='<section class="card card-pad" role="alert">Chưa tải được phần chuẩn bị. '+btn('Thử lại','retry-preparation')+'</section>';
 }
}
async function prepareReset(){
 if(busy||activating)return;
 if(!routesAvailable)return reset();
 const a=current(),id=a?.id,me=identity.bindingId;
 if(!id)return;
 if(a.status==='running')pause('reset',false);
 busy=true;
 try{
   await queue;
   if(identity?.bindingId!==me||current()?.id!==id)return;
   if(current().status==='paused'){
    const local=snapshot(),oldLease=lease,observed=observePracticeDraft(localStorage,cacheKey());
    const value=await request('/resume',{owner:TAB,attemptId:id,operationId:crypto.randomUUID(),
      ...(a.route?{variant:a.route.variant}:{}),...(oldLease&&oldLease.id===current().leaseId?{recovery:{lease:oldLease,snapshot:local}}:{})});
    if(identity?.bindingId!==me)return;
    apply(value);
    if(!persist(false,value.lease?.id?{...observed,attemptId:current()?.id,leaseId:value.lease.id}:undefined))return;
    if(!value.lease)return backToWork();
   }
   clearPendingOperation();
   navigate('new-attempt');
 }catch(e){notify(e.message);backToWork();}finally{busy=false;}
}
function syncReading(a){
 if(!LESSON?.readAheadMs)return;
 const reading=inReadAhead(a),bar=document.querySelector('.listening-audio-bar'),phase=document.querySelector('#audio-phase');
 if(!bar||!phase)return;
 if(reading){
   const left=Math.ceil((LESSON.readAheadMs-(a.audioPosition||0)*1000)/1000);
   phase.textContent='Đọc trước Part 3 · Audio sẽ phát sau '+timeLabel(left*1000);
   if(audioStarted)document.querySelector('#audio-status').textContent='Đọc và đánh dấu câu 21–30';
 }else if(bar.dataset.reading==='true'&&a.phase==='listening'){
   document.querySelector('#audio-status').textContent='Đang nghe · tốc độ gốc';
 }
 bar.dataset.reading=String(reading);
 document.querySelectorAll('button[data-question]').forEach(b=>{if(+b.dataset.question>30)b.disabled=reading;});
}

const total=()=>Object.keys(KEY).length;
function setAuthoredLesson(lesson){
 // A teacher can open a second submission in this same tab. Lesson 8 uses the
 // original template, so it must not inherit the previous paper or timer.
 if(!lesson?.authored){
  if(!LESSON||lesson?.code!==originalListening.code)return;
  LESSON=null;CODE=originalListening.code;KEY=originalListening.keys;
  FULL_TIME=originalListening.time;AUDIO_DURATION=originalListening.audio;REVIEW_TIME=originalListening.review;
 }else{
  LESSON=lesson;CODE=lesson.code;FULL_TIME=lesson.totalMs;AUDIO_DURATION=lesson.audioMs/1000;REVIEW_TIME=lesson.reviewMs;
  KEY=Object.fromEntries(lesson.questionIds.map(n=>[n,[]]));
 }
 document.body.classList.toggle("listening-short",lesson.variant==="parts34");
 document.body.classList.toggle('listening-full-test',Boolean(LESSON?.parts?.length));document.body.dataset.teacherCode=CODE;
 document.title=`Listening thực chiến · Buổi ${lesson.lesson} · ${lesson.title}`;
 document.querySelectorAll('[data-lesson-title]').forEach(el=>el.textContent=`Listening thực chiến · Buổi ${lesson.lesson}`);
 const heading=document.querySelector('.topbar h1');if(heading)heading.textContent=`Listening thực chiến · Buổi ${lesson.lesson}`;
}
function questionPane(n){
 const part=AuthoredUI.partForQuestion(LESSON||{},n);
 if(part)return part.splitAfter!==undefined&&n<=part.splitAfter?'passage':'questions';
 if(LESSON&&AuthoredUI.isNoteDocument(LESSON.groups))return 'questions';
 return LESSON?(LESSON.groups.length>1&&n<=LESSON.groups[0].end?'passage':'questions'):n<=25?'passage':'questions';
}
function audioScope(){return LESSON?.variant==='parts34'?'Part 3 và Part 4':LESSON?.parts?.length?LESSON.title?.startsWith('Part ')?LESSON.title:'Listening · 4 part':`Listening Part ${LESSON?.part||3}`;}
let PASSAGE={},HEADINGS=[],MCQ=[],BANK=[],FLOW=[],SUMMARY=[],STUDENTS=[],identity,entryInfo,entryToken='',sessionToken='';
let db={students:{}},studentId='',route='',routeParams=new URLSearchParams(),lastTick=0,lastSave=0;
let saveError=false,simulatedOffline=false,toastTimeout,modalAction=null,fontSize=17,lease=null,queue=Promise.resolve(),debounce,networkFailed=false,busy=false,ready=false;
let activeMs=0,leaseBaseline=0,lastPulse=0,checkpointKey='',pendingOperation=null,pulsePending=false,activating=false;
let journalBridge=null,journalReady=null,journalAbort=null,journalScope=null,journalEpoch=0,journalPending=0,audioJournalTrace='';
function stopListeningJournal(){journalEpoch++;journalAbort?.abort();journalAbort=null;journalReady=null;journalScope=null;try{journalBridge?.stop();}catch{}journalBridge=null;}
function configureListeningJournal(context){
 const a=current();
 if(location.pathname.endsWith('/teacher.html')||!identity||!a){if(journalScope)stopListeningJournal();return;}
 if(!context){if(journalScope&&(journalScope.studentRef!==identity.studentRef||journalScope.classCode!==identity.classCode||journalScope.attemptId!==a.id))stopListeningJournal();return;}
 if(context.studentRef!==identity.studentRef||context.classCode!==identity.classCode||context.attemptId!==a.id||context.attemptNo!==a.no){stopListeningJournal();return;}
 if(journalScope?.bindingId!==context.bindingId)stopListeningJournal();
 journalScope={bindingId:context.bindingId,studentRef:identity.studentRef,classCode:identity.classCode,attemptId:a.id,attemptNo:a.no};
 const epoch=journalEpoch;
 journalReady=import('./journal.mjs?v=20261201-cloud1').then(({startListeningPracticeJournal})=>{
  if(epoch!==journalEpoch)return null;
  if(!journalBridge){
   const controller=new AbortController();
   journalAbort=controller;
   journalBridge=startListeningPracticeJournal(API+'/journal-events',async body=>{
    const token=sessionToken;
    if(!token||controller.signal.aborted)return null;
    const response=await fetch(API+'/journal-context',{method:'POST',credentials:'omit',cache:'no-store',
     redirect:'error',headers:{'Content-Type':'application/json',Authorization:`Bearer ${token}`,
      ...(personalEntry&&entryValidated?{'X-Izone-Document':docId,'X-Izone-Assignment':entryInfo.assignmentCode}:{})},
     body:JSON.stringify(body),signal:AbortSignal.any([controller.signal,AbortSignal.timeout(5000)])});
    return response.ok?response.json():null;
   });
  }
  return journalBridge.bind(context);
 }).catch(()=>null);
}
function emitListeningJournal(method,fields,traceId,requestId){
 if(!journalReady||journalPending>=64)return;
 const ready=journalReady;journalPending++;
 void ready.then(channel=>channel?.[method](fields,traceId,requestId)).catch(()=>{}).finally(()=>journalPending--);
}
function journalControl(path,body){
 if(!journalScope||body?.attemptId!==journalScope.attemptId)return null;
 const action=/^\/(begin|resume|reset|submit|pause)(?:\?|$)/.exec(path)?.[1];if(!action)return null;
 const traceId=body.operationId||crypto.randomUUID(),requestId=crypto.randomUUID(),started=performance.now();
 const fields={action,sequence:body.snapshot?.sequence??body.recovery?.snapshot?.sequence??current()?.sequence??0};
 // Capture this channel before an ACK can change the current learner or attempt.
 const ready=journalReady;
 emitListeningJournal('control',{...fields,phase:'sent'},traceId,requestId);
 let finished=false;
 return(phase,httpStatus)=>{
  if(finished)return;finished=true;
  const data={...fields,phase,...(httpStatus?{httpStatus}:{}),durationMs:Math.min(600000,Math.max(0,Math.round(performance.now()-started)))};
  void ready?.then(channel=>channel?.control(data,traceId,requestId)).catch(()=>{});
 };
}
function observeListeningAudio(state,reason,extra={},attemptId=current()?.id){
 if(!journalScope||attemptId!==journalScope.attemptId||attemptId!==current()?.id)return;
 try{
 const ms=value=>Math.max(0,Math.round(Number.isFinite(value)?value*1000:0));
 const fields={state,...(reason?{reason}:{}),volumePermille:Math.min(1000,ms(audio.volume)),mediaMuted:audio.muted,
  audioPositionMs:ms(audio.currentTime),bufferedUntilMs:audio.buffered.length?ms(audio.buffered.end(audio.buffered.length-1)):0,
  readyState:audio.readyState,networkState:audio.networkState,...(audio.error?{mediaError:audio.error.code}:{}),...extra};
 emitListeningJournal('audio',fields,audioJournalTrace||undefined);
 }catch{}
}
const journalPauseReason=reason=>({hidden:'hidden','audio-buffering':'buffering','audio-error':'media_error',offline:'network',manual:'user',identity:'user',closed:'aborted'}[reason]||'unknown');
const resultCache=new Map();
const resultView=createPracticeResultView({root:app,api:API,context:resultTrackingContext,
 request:(path,options)=>request(path,undefined,false,false,options),
 loadResult:({signal,scope})=>serial(async()=>{signal.throwIfAborted();return request('/result/'+encodeURIComponent(scope.attemptId),undefined,false,false,{signal});}),
 acceptResult:acceptObservedResult,acceptProgress:acceptResultProgress,onRevoked:revokeResultView});
function resultTrackingContext(){
 if(route!=='result'||!sessionToken||!serverCapabilities.studentStateStream||!serverCapabilities.studentResultRevision||location.pathname.endsWith('/teacher.html'))return null;
 const a=record()?.attempts.find(value=>value.no===+(routeParams.get('attempt')||current()?.no));if(a?.status!=='submitted'||a.detailsLoaded===false||!resultCache.has(a.id))return null;
 return{token:sessionToken,initialResult:resultCache.get(a.id),scope:{bindingId:identity.bindingId,studentRef:identity.studentRef,assignmentId:identity.assignmentId,attemptId:a.id,attemptNo:a.no,code:CODE},
  headers:{Authorization:'Bearer '+sessionToken,...(personalEntry&&entryValidated?{'X-Izone-Document':docId,'X-Izone-Assignment':entryInfo.assignmentCode}:{})}};
}
function putResultMarkup(markup,preserve){if(preserve)patchPracticeResultView(app,markup);else app.innerHTML=markup;}
function acceptObservedResult(data){
 if(!practiceResultMatches(identity,(LESSON??{code:CODE,lesson:8}),record()?.attempts.find(a=>a.id===data?.attempt?.id),data))return;
 resultCache.set(data.attempt.id,AuthoredUI.correctPublishedExplanationLabels(data));apply(data,{preserve:true});MCQ=data.definition.mcq;resultScreen({preserve:true});
 window.ListeningReview?.refresh?.(reviewContext(record().attempts.find(a=>a.id===data.attempt.id),data),patchPracticeResultView);
}
function acceptResultProgress(value){
 const rec=record(),a=rec?.attempts.find(attempt=>attempt.id===value.attemptId);if(!a)return;
 const changedFirst=rec.firstCompleted!==value.firstCompleted;identity={...identity,...value.identity};
 rec.events=[...(rec.events||[]).filter(event=>event.attempt!==a.no),...value.events].sort((a,b)=>a.sequence-b.sequence);rec.firstCompleted=value.firstCompleted;networkFailed=false;
 if(changedFirst)resultScreen({preserve:true});else{patchPracticeResultPart(app,'[data-practice-docs]',docsNotice(a));patchPracticeResultPart(app,'.identity-bar',identityBar());}
}
function revokeResultView(){
 resultView.close();stopListeningJournal();window.ListeningReview?.reset();resultCache.clear();try{sessionStorage.removeItem(SESSION);}catch{}sessionToken='';studentId='';identity=null;app.replaceChildren();navigate('login');notify('Phiên xem kết quả đã đổi. Hãy xác nhận lại người học; bản nháp trên thiết bị vẫn được giữ.');
}

let teacherGoogleScript;
let teacherReads,clearTeacherResult;
if(location.pathname.endsWith('/teacher.html')){
 try{
  const {createTeacherResultScope,clearTeacherResult:clearResult}=await import('../shared/practice-teacher-result.mjs?v=1');
  clearTeacherResult=clearResult;
  teacherReads=createTeacherResultScope('listening',()=>new URLSearchParams(location.hash.slice(1)).get('submission')||routeParams.get('submission'));
 }catch{
  app.textContent='Chưa tải được màn xem kết quả. Hãy tải lại trang.';
  return;
 }
}
const legacyTeacherToken=()=>{try{return sessionStorage.getItem('listening-teacher-token')||'';}catch{return '';}};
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
 // stopLocal has already queued the same message for this attempt's resume card.
 if(!submission&&message&&message===recoveryNotice&&!saveError&&failedPlaybackAttempt!=null&&
    failedPlaybackAttempt===current()?.id&&location.hash.split('?')[0]==='#resume')return;
 // stopLocal changes the hash before the resume card exists. Wait for that
 // exact command's view instead of showing a toast on top of the actions.
 if(submission&&route==='exercise'&&!saveError){
  notify.held={submission,message};
  return;
 }
 if(recovery&&route==='resume'&&showPracticeRecoveryNotice(app,message))return;
 const t=document.querySelector('#toast');delete t.dataset.gradingActivity;t.textContent=message;t.hidden=false;clearTimeout(toastTimeout);toastTimeout=setTimeout(()=>t.hidden=true,4000);}
function footer(){return `<footer class="page-footer">IZONE · Listening thực chiến · Buổi ${LESSON?.lesson||8}${annotationBackup()?textBtn('Xem Highlight/Note đã sao lưu','show-annotation-backup'):''}</footer>`;}
courseIdentity.subscribe(()=>{if(identity)notify('Người đã nhớ ở tab khác vừa đổi. Bài tại đây vẫn giữ nguyên người và nháp.');});
async function loginSelected(id,classCode,{selection=null,remember=true}={}){
 const expectedClass=sharedEntry?CLASSES.find(c=>c.id===classCode)?.classCode:classCode;
 const generation=rosterGeneration,form=document.querySelector('#login-form');
 const currentSelection=()=>generation===rosterGeneration&&(selection?courseIdentity.isCurrent(selection):
  form?.isConnected&&form.querySelector('#student-select').value===id&&form.querySelector('#class-select').value===classCode);
 const {accountTicket}=await import(qa225?'../shared/practice-account.js?tenant=qa225-listening':'../shared/practice-account.js?v=20261231-tab1&verifyBuild=3112c');
 if(!currentSelection())return false;
 const ticket=await accountTicket({classRef:expectedClass,studentRef:id,code:CODE},Boolean(selection),selection?undefined:form.querySelector('#student-select').selectedOptions?.[0]?.textContent);
 if(!ticket||!currentSelection())return false;
 const context=selection?courseIdentity.automaticContext(selection):courseIdentity.prepare(id,expectedClass);
 const response=sharedEntry?await request('/shared-login',{code:CODE,classId:classCode,studentRef:id},false,false,{ticket}):await request('/login',{entryToken,studentRef:id,classCode},false,false,{ticket});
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
  if(['missing','ambiguous'].includes(remembered.status))notify('Bài đã mở đúng người. Hồ sơ chưa đối chiếu được với danh tính chung; chưa ghi nhớ cho bài tiếp theo.');
  else if(!['ok','empty'].includes(remembered.status))notify('Bài đã mở đúng người; trình duyệt chưa nhớ được cho bài tiếp theo.');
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
let changingStudent=false;
async function changeStudent(){
 if(changingStudent)return;
 delete resume.afterPause;
 const comparison=app.querySelector('.resume-card details[open]');
 if(comparison)comparison.open=false;
 resultView.close();
 // recoverLocal marks a paused read-only copy with a null owner. Leaving
 // that view must not advance the sequence before an answer is chosen.
 const leaving=current();
 if(leaving&&!(leaving.status==='paused'&&leaving.owner===null)&&!persist(false))return;
 changingStudent=true;
 resultRead++;
 try{
  pause('identity',false);await queue;
  if(!classroomBinding){
   let forgotten;
   try{forgotten=await courseIdentity.forget();}catch{forgotten=null;}
   if(forgotten?.status!=='empty'){notify('Chưa đổi được người học. Bài và nháp vẫn được giữ.');return;}
  }
  try{sessionStorage.removeItem(SESSION);}catch{}
  stopListeningJournal();window.ListeningReview?.reset();clearListeningAudioMemory();resultCache.clear();
  sessionToken='';studentId='';identity=null;navigate('login');
 }finally{changingStudent=false;}
}
function completionCopy(a){const first=record()?.firstCompleted;return a.no===1?'Hoàn thành ngay từ lần đầu.':first&&first!==a.no?`Kết quả lượt luyện lại số ${a.no} · Lần hoàn thành đầu tiên: lượt ${first}.`:`Hoàn thành sau ${a.no-1} lần reset · Kết quả của lần làm bài số ${a.no}.`;}
function identityBar(){return `<div class="identity-bar"><span><strong>${escape(identity?.name)}</strong> <span>· Lớp ${escape(identity?.classCode)}</span></span>${textBtn('Đổi người học','change-student')}</div>`;}
const MAX_DRAFT_BYTES=512*1024;
let annotationLimit=100;
const jsonBytes=value=>new TextEncoder().encode(JSON.stringify(value)).length;
const annotationBackupKey=()=>`${cacheKey()}:annotations:${current()?.id}`;
function annotationBackup(){
 try{return ownedPracticeDraft(localStorage.getItem(annotationBackupKey()),identity);}catch{return null;}
}
function showAnnotationBackup(){
 const items=annotationBackup()?.snapshot?.annotations;
 if(!Array.isArray(items))return;
 openModal('Highlight/Note đã sao lưu',`<ol>${items.map(item=>`<li>${escape(item.quote)}${item.note?' · '+escape(item.note):''}</li>`).join('')}</ol>`,'Đóng',()=>{});
}
function cacheKey(){return `listening-practice67-draft:${identity?.bindingId}`;}
function snapshot(){const a=current();return{phase:a.phase||'listening',audioPosition:listeningSnapshotPosition(a,LESSON),answers:a.answers,flags:a.flags,notes:a.notes,annotations:a.annotations,scroll:a.scroll,activeQuestion:a.activeQuestion,tab:a.tab,mobilePane:a.mobilePane||'passage',notesOpen:!!a.notesOpen,highlighted:a.highlighted,sequence:a.sequence,activeMs:Math.round(activeMs)};}
function persist(schedule=true,grant,confirmed){
 // After a tab handoff the new owner keeps the draft. Operation receipts stay in sessionStorage.
 if(!current()||!lease?.id)return true;
 try{
  const a=current(),sequence=a.sequence+1;
  const reviewOwner={bindingId:identity.bindingId,studentRef:identity.studentRef,classCode:identity.classCode,assignmentId:identity.assignmentId??null};
  const draft={reviewOwner,attemptId:a.id,lease,snapshot:{...snapshot(),sequence},remainingMs:a.remainingMs,pendingOperation};
  const scope={product:'listening',bindingId:identity.bindingId,studentRef:identity.studentRef,classCode:identity.classCode,assignmentId:identity.assignmentId,attemptId:a.id};
  const key=cacheKey();
  let accepted;
  try{accepted=savePracticeDraft(localStorage,key,draft,scope,TAB,grant,confirmed);}
  catch(error){persist.failed={scope,tabId:TAB,key,raw:JSON.stringify(draft)};throw error;}
  persist.failed=null;
  if(!accepted){
   clearTimeout(debounce);lastTick=0;a.status='paused';a.pauseReason='conflict';lease=null;
   stopAudio();setActivating(false);closeModal();navigate('resume');return false;
  }
  a.sequence=draft.snapshot.sequence;lastSave=performance.now();
  if(schedule&&route==='exercise'&&current().status==='running'){clearTimeout(debounce);debounce=setTimeout(()=>sendPulse(),500);}return true;
 }catch{stopAudio();saveError=true;lastTick=0;if(current())current().status='paused';showStorageError();return false;}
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
  const scope={product:'listening',bindingId:identity.bindingId,studentRef:identity.studentRef,classCode:identity.classCode,assignmentId:identity.assignmentId,attemptId:a.id};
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
let active67=false, seen67=null, busy67=null;
function before67(){
 if(!active67||current()||!sessionToken||sessionToken===seen67||classroomBinding&&!classroomPreparation?.canBegin)return false;
 if(busy67===sessionToken)return true;
 const token=busy67=sessionToken, owner=identity?.bindingId;
 const live=()=>token===sessionToken&&identity?.bindingId===owner&&route==='prep';
 app.replaceChildren();
 const notice=document.createElement('p');notice.setAttribute('role','status');
 notice.textContent='Đang kiểm tra phần ôn của em…';app.append(notice);
 import('./k67.mjs?v=2712u&hint=cb6a442d8806').then(m=>m.prepare67(data=>request('/pre-homework/k67',data),live)).then(result=>{
   if(!live())return;
   if(result.lesson)setAuthoredLesson(result.lesson);
   seen67=token;prep();
 }).catch(()=>{
   if(!live())return;
   notice.textContent='Chưa đọc được tiến độ. Bài chính chưa tính giờ. ';
   const b=document.createElement('button');b.textContent='Thử lại';b.onclick=()=>prep();notice.append(b);
 }).finally(()=>{if(busy67===token)busy67=null});
 return true;
}
function apply(response,{preserve=false}={}){
 // A compact save receipt does not change the active learner's preparation.
 const sameLearner67=!!identity?.bindingId&&identity.bindingId===response.identity?.bindingId;
 if(!sameLearner67)seen67=null;
 if(!sameLearner67||!preserve||response.hasSupport67!==undefined)active67=!!response.hasSupport67;

 if(!preserve)routesAvailable=!!response.listeningRoutes;
 if(identity?.bindingId!==response.identity?.bindingId){AUTHORED_DEF=null;PASSAGE={};lease=null;pendingOperation=null;}
 if(classroomBinding&&response.preparation)classroomPreparation=response.preparation;
 response=expandPracticeHistory(response,{identity,attempts:record()?.attempts});
 for(const attempt of response.attempts||[])if(attempt.detailsLoaded===false)resultCache.delete(attempt.id);
 serverCapabilities=response.capabilities||{};
 if(Number.isSafeInteger(response.annotationLimit)&&response.annotationLimit>0)annotationLimit=response.annotationLimit;
 setAuthoredLesson(response.lesson);
 identity=response.identity;studentId=identity.studentRef;checkpointKey=cacheKey();
 const local=current();db.students[studentId]={attempts:response.attempts,events:response.events,firstCompleted:response.firstCompleted};
 const a=current();if(preserve&&local&&a?.id===local.id&&['running','paused'].includes(a.status)&&local.sequence>=a.sequence){Object.assign(a,snapshotFrom(local));a.remainingMs=Math.min(local.remainingMs,a.remainingMs);a.owner=TAB;}
 if(response.definition){AUTHORED_DEF=response.definition;({mcq:MCQ,bank:BANK,flow:FLOW}=response.definition);PASSAGE={loaded:true};}
 if(response.lease){lease=response.lease;activeMs=0;leaseBaseline=a.usedMs;a.owner=TAB;pendingOperation=null;}
 configureListeningJournal(response.listeningJournal);
 return a;
}
function snapshotFrom(a){return{phase:a.phase,audioPosition:a.audioPosition,answers:a.answers,flags:a.flags,notes:a.notes,annotations:a.annotations,scroll:a.scroll,activeQuestion:a.activeQuestion,tab:a.tab,mobilePane:a.mobilePane,notesOpen:a.notesOpen,highlighted:a.highlighted,sequence:a.sequence};}
async function request(path,body,teacher=false,keepalive=false,{signal,ticket}={}){
 const timeout=ticket?18000:path==='/classroom-login'?22000:5000;
 const journalFinish=teacher?null:journalControl(path,body);
 if(!teacher)path=practiceHistoryPath(path);
 const token=teacher?legacyTeacherToken():sessionToken;
 let response;try{
  let options={method:body?'POST':'GET',headers:{...(ticket?{'X-Izone-Practice-Account':ticket}:{}),...(body?{'Content-Type':'application/json'}:{}),...(token?{Authorization:`Bearer ${token}`}:{ }),...(personalEntry&&entryValidated&&!teacher?{'X-Izone-Document':docId,'X-Izone-Assignment':entryInfo.assignmentCode}:{}),...(classroomBinding&&identity?.documentId&&!teacher?{'X-Izone-Document':identity.documentId,'X-Izone-Assignment':requestedLesson}:{})},...(body?{body:JSON.stringify(body)}:{}),signal:signal?AbortSignal.any([signal,AbortSignal.timeout(timeout)]):AbortSignal.timeout(timeout),keepalive};
  if(teacher){const {teacherSessionRequestOptions}=await import('../shared/teacher-session-client.js?startup=20261026-v2');options=teacherSessionRequestOptions({...options,cache:'no-store'});}
  response=await fetch(`${API}${path}`,options);}
 catch(error){journalFinish?.('unknown');if(signal?.aborted)throw signal.reason||error;networkFailed=true;throw Object.assign(new Error('Chưa kết nối được máy chủ. Bài đã tạm dừng; bản nháp được giữ trên thiết bị.'),{code:'NETWORK'});}
 let value;try{value=await response.json();}catch(error){journalFinish?.('unknown',response.status);throw error;}
 journalFinish?.(response.ok?'confirmed':'rejected',response.status);
 if(!response.ok)throw Object.assign(new Error(value.error.message),{status:response.status,code:value.error.code,httpStatus:response.status});networkFailed=false;return value;
}
function serial(fn){const next=queue.then(fn);queue=next.catch(()=>{});return next;}
function setActivating(value){activating=value;document.querySelectorAll('[data-action="request-reset"],[data-action="request-submit"]').forEach(button=>button.disabled=value||!isOnline());}
async function sendPulse(){
 if(route!=='exercise'||current()?.status!=='running'||busy||pulsePending||activating||bufferingCheck)return;
 pulsePending=true;
 clearTimeout(debounce);
 return serial(async()=>{
  if(route!=='exercise'||current()?.status!=='running'||bufferingCheck)return;
  lastPulse=performance.now();consumeTime();rememberScroll();if(!persist(false))return;
  const id=current().id,proof=lease,draft=structuredClone(snapshot());
  try{let response=await request('/pulse'+(serverCapabilities.compactPulseAck?'?ack=compact-v1':''),{attemptId:id,lease:proof,snapshot:draft});
   if(current()?.id!==id||lease?.id!==proof.id)return;
   response=expandPracticePulseAck(response,{identity,lesson:LESSON,record:record(),lease:proof,snapshot:draft,capabilities:serverCapabilities});
   if(response.attempts.at(-1)?.status!=='submitted'&&(current().status!=='running'||route!=='exercise'))return;
   apply(response,{preserve:true});activeMs=Math.max(activeMs,current().usedMs-leaseBaseline);savedStatus('Đã lưu trên máy chủ');
   if(current().status==='submitted'){lease=null;lastTick=0;await loadResult(current().no);}
  }catch(e){if(current()?.id!==id||!proof?.id||lease?.id!==proof.id)return;stopLocal(e.code,e.message);notify(e.message);}
 }).finally(()=>pulsePending=false);
}
function savedStatus(text){const el=document.querySelector('.autosave-status');if(el)el.textContent=text;}
let recoveryNotice='';
// A reviewed retry uses an archived command. Never persist it over another draft on failure.
function stopLocal(reason,message='',preserveDraft=false){recoveryNotice=message;consumeTime();stopAudio();observeListeningAudio('failed',reason==='NETWORK'?'network':'unknown');setActivating(false);rememberScroll();lastTick=0;clearTimeout(debounce);if(current()){current().status='paused';current().pauseReason=reason;if(!preserveDraft)persist(false);}closeModal();if(!saveError)navigate('resume');}
function tick(){if(current()?.status!=='running'||route!=='exercise')return;if(document.hidden||!navigator.onLine){pause(document.hidden?'hidden':'offline');return;}consumeTime();updateProgress();if(performance.now()-lastSave>900)persist(false);if(current().remainingMs<=0){finish('timeout');return;}if(performance.now()-lastPulse>4500)sendPulse();}
function clearPendingOperation(){
 pendingOperation=null;try{sessionStorage.removeItem(`listening-operation:${identity.bindingId}`);}catch{}
}
// Ở cuối hai phút rà, gói lưu đến chậm có thể làm máy chủ còn vài phần giây.
// Giữ nguyên nháp và mã nộp. Chỉ máy chủ được quyết định thời điểm hết giờ.
async function confirmOperation(action,op){
 const {payload}=op;
 const timed=action==='submit'&&payload.method==='timeout'&&current()?.route?.clock==='audio-v1';
 const same=()=>pendingOperation===op&&current()?.id===payload.attemptId&&lease?.id===payload.lease?.id;
 const delays=[220,540,1350,3100];
 for(let i=0;;i++){
  try{return await request('/'+action,payload);}
  catch(e){
   if(!timed||e.code!=='TIME_NOT_EXHAUSTED'||i>=delays.length||!same())throw e;
   await new Promise(resolve=>setTimeout(resolve,delays[i]));
   if(!same()||!navigator.onLine)throw e;
  }
 }
}
async function perform(action,payload,reviewed=false,reviewedRaw){
 const sentOwner=identity,sentAttempt=current();
 if(busy||activating||changingStudent)return;busy=true;clearTimeout(debounce);
 if(action==='resume'&&current()?.route)payload.variant=current().route.variant;
 const op=pendingOperation?.action===action?pendingOperation:{action,payload:{operationId:crypto.randomUUID(),...payload}};
 if(action==='submit'&&op!==pendingOperation)op.payload=JSON.parse(JSON.stringify(op.payload));
 pendingOperation=op;
 let reservation,received=false;
 const guarded=action==='resume'||action==='submit';
 const activeLesson=()=>(LESSON??{code:CODE,lesson:8});
 const scopeAtSend=()=>JSON.stringify([activeLesson()?.code,activeLesson()?.lesson,identity?.bindingId,identity?.studentRef,identity?.classCode,identity?.assignmentId,current()?.id,current()?.leaseId]);
 const sentScope=guarded?scopeAtSend():null;
 const liveSubmit=action==='submit'?practiceSubmitGuard(op,()=>({
  changingStudent,token:sessionToken,operation:pendingOperation,scope:scopeAtSend(),attempt:current(),lease
 })):null;
 const clearActivity=action==='submit'?showActivity('Đang gửi bài…'):null;
 try{sessionStorage.setItem(`listening-operation:${identity.bindingId}`,JSON.stringify(op));if(!reviewed&&!persist(false))return;
 if(reviewed&&action==='submit'){
  try{reservation=rememberPracticeRejection(localStorage,'listening',identity,sentAttempt,op,crypto.randomUUID());}catch{}
  if(!reservation){notify('Chưa thể giữ bản đối chiếu trên thiết bị. Chưa gửi lại bài. Giữ thẻ này mở và kiểm tra dung lượng.',true);return;}
 }
 const observed=action==='submit'?undefined:observePracticeDraft(localStorage,cacheKey());
 await serial(async()=>{if(action==='submit'){
   const saved=await readPracticeSubmission({identity:sentOwner,lesson:activeLesson(),attempt:sentAttempt,operation:op,tab:TAB,
    live:liveSubmit,send:()=>confirmOperation(action,op),read:()=>request('/state')});
   if(!liveSubmit())return;
   if(!saved){if(reviewed){notify('Chưa xác minh được phản hồi cho lượt này. Giữ thẻ đang mở và chọn “Chỉ kiểm tra kết quả”.',true);return;}throw Error('Chưa xác minh được phản hồi cho lượt này. Giữ thẻ đang mở và nhấn Tiếp tục để kiểm tra lại.');}
   received=true;
   lastTick=0;clearTimeout(debounce);
   apply(saved);lease=null;clearPendingOperation();
   await loadResult(current().no);
   return;
  }
  const response=await confirmOperation(action,op);
  received=true;
  if(guarded){
   if(identity!==sentOwner||current()!==sentAttempt||pendingOperation!==op||sentScope!==scopeAtSend())return;
   if(!practiceReplyMatches(identity,activeLesson(),sentAttempt,response,TAB)){
    notify('Chưa xác minh được phản hồi cho lượt này. Giữ thẻ đang mở và nhấn Tiếp tục để kiểm tra lại.',true);
    return;
   }
  }
  if(action==='resume')recoveryNotice='';
  clearPendingOperation();apply(response,{preserve:!!response.attempts.at(-1)?.progressRecovery});
  const grant=response.lease?.id&&observed?{...observed,leaseId:response.lease.id,attemptId:current()?.id,reviewedRaw}:undefined;
  if(!persist(false,grant,op))return;
  lastPulse=performance.now();
  if(current()?.status==='submitted'){lastTick=0;await loadResult(current().no);}else if(response.lease){
   // Đề mở sau ACK tạo lượt. Gửi mốc kích hoạt cùng lúc mở đề, không chờ thêm ACK để chạy giờ.
   const id=current().id,proof=lease;current().status='running';lastTick=0;activating=true;busy=false;navigate('exercise');
   await startPlayback(id,proof);

  }else{lastTick=0;current().status='paused';if(!current().progressRecovery)lease=null;navigate('resume');if(current().progressRecovery)notify(current().progressRecovery.message);}
 });}catch(e){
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
   try{sessionStorage.setItem(`listening-operation:${identity.bindingId}`,JSON.stringify(pendingOperation));}catch{}
   e.message=saved?'Bản gửi trước đã bị từ chối. Nhấn Tiếp tục để đối chiếu nháp, không gửi lại bản đó.':'Chưa giữ được bản bị từ chối. Giữ thẻ này mở và kiểm tra dung lượng thiết bị.';
  }else if(e.httpStatus>=400&&e.httpStatus<500)clearPendingOperation();
  if(['begin','reset'].includes(action)&&routesAvailable&&!activating){
   if(['ROUTE_CHANGED','STUDY_REQUIRED','READINESS_UNAVAILABLE','NEW_ATTEMPTS_PAUSED'].includes(e.code)){
    clearPendingOperation();launchStudy(action==='reset');
   }else if(e.code==='ATTEMPT_EXISTS'||e.code==='ATTEMPT_CHANGED')location.reload();
  }else stopLocal(e.code,e.message,reviewed&&action==='submit');
  notify(e.message,reviewed||action==='resume'||action==='submit',action==='submit'?pendingOperation:null);}finally{try{reservation?.(false);}catch{}clearActivity?.();busy=false;}
}

// Giữ tiến độ nghe và giờ rà trong lượt; tải audio qua API có kiểm chủ bài.
const BUFFERING_GRACE_MS=750, BUFFERING_MIN_PROGRESS_SECONDS=.025;
let bufferingCheck=null;
function clearBufferingCheck(){
 if(bufferingCheck)clearTimeout(bufferingCheck.timer);
 bufferingCheck=null;
}
function isListeningPlayback(attempt){
 return route==='exercise'&&attempt?.status==='running'&&attempt.owner===TAB&&attempt.phase==='listening'&&!audio.paused;
}
function onAudioWaiting(){
 observeListeningAudio('waiting','buffering');
 const attempt=current();
 if(!audioStarted||seekingAudio||!isListeningPlayback(attempt))return;
 const position=audio.currentTime;
 // Another waiting event only starts a new window if playback actually advanced.
 if(bufferingCheck&&position-bufferingCheck.position<BUFFERING_MIN_PROGRESS_SECONDS)return;
 clearBufferingCheck();
 const generation=playbackGeneration,id=attempt.id;
 const timer=setTimeout(()=>{
  bufferingCheck=null;
  const latest=current();
  if(generation!==playbackGeneration||latest?.id!==id||!isListeningPlayback(latest))return;
  // Chrome can queue waiting and playing back-to-back even with a full buffer.
  // Trust movement of the media timeline before pausing the attempt.
  if(audio.currentTime-position<BUFFERING_MIN_PROGRESS_SECONDS)pause('audio-buffering');
 },BUFFERING_GRACE_MS);
 bufferingCheck={position,timer};
}
function stopAudio(){clearBufferingCheck();playbackGeneration++;audioStarted=false;audioFetchController?.abort();audioFetchController=null;audio.pause();}
function consumeTime(){
 const a=current();if(!a||a.status!=='running'||a.owner!==TAB||!lastTick)return;
 const now=performance.now();
 if(a.phase==='listening'){
  if(!seekingAudio&&!audio.paused){const position=Math.min(AUDIO_DURATION,audio.currentTime);activeMs+=Math.max(0,position-(a.audioPosition||0))*1000;a.audioPosition=position;}
 }else activeMs+=now-lastTick;
 a.remainingMs=Math.max(0,FULL_TIME-leaseBaseline-activeMs);a.reviewRemainingMs=a.phase==='review'?a.remainingMs:REVIEW_TIME;lastTick=now;
}
function audioToolbar(a) {
    return `<section class="listening-audio-bar" aria-label="${audioScope()}"><div class="audio-heading"><strong id="audio-phase">${a.phase==='review'?'Rà bài trong 2 phút':`${audioScope()} · Nghe một lượt`}</strong><span id="audio-position">${timeLabel((a.route?.clock==="audio-v1"?Math.floor(a.audioPosition||0):(a.audioPosition||0))*1000)} / ${timeLabel((a.route?.clock==="audio-v1"?Math.floor(AUDIO_DURATION):AUDIO_DURATION)*1000)}</span></div><progress id="audio-progress" max="${AUDIO_DURATION}" value="${a.audioPosition||0}" aria-label="Tiến độ nghe"></progress><div class="audio-controls"><span id="audio-status" role="status">${a.phase==='review'?'Audio đã kết thúc':'Đang chuẩn bị audio…'}</span><label>Âm lượng <input id="audio-volume" type="range" min="0" max="1" step="0.05" value="${audio.volume}" aria-label="Âm lượng"></label><button type="button" class="cbt-tool-button" data-action="audio-play" id="audio-play" hidden>Phát audio để tiếp tục</button></div></section>`;
  }
function updateAudioToolbar() {
    const a=current(),progress=document.querySelector('#audio-progress');if(!a||!progress)return;
    progress.value=a.audioPosition||0;
    document.querySelector('#audio-phase').textContent=a.phase==='review'?'Rà bài trong 2 phút':`${audioScope()} · Nghe một lượt`;
    document.querySelector('#audio-position').textContent=timeLabel((a.route?.clock==="audio-v1"?Math.floor(a.audioPosition||0):(a.audioPosition||0))*1000)+' / '+timeLabel((a.route?.clock==="audio-v1"?Math.floor(AUDIO_DURATION):AUDIO_DURATION)*1000);
    if(a.phase==='review')document.querySelector('#audio-status').textContent='Audio đã kết thúc · kiểm tra đáp án rồi nộp';
  }

let failedPlaybackAttempt=null;
async function startPlayback(id,proof){
 clearBufferingCheck();
 const generation=++playbackGeneration;audioStarted=false;seekingAudio=true;
 if(journalScope)audioJournalTrace=crypto.randomUUID();
 const audioLoadStarted=performance.now();observeListeningAudio('loading',undefined,{},id);
 const a=current();
 if(a.phase==='listening'){
  if(audioBlobAttempt!==id){
   // A multipart download can exceed 20 seconds while each part is healthy.
   // Keep its budget separate from the exam clock; pause/reset/identity change
   // cancels through stopAudio, and each network part has its own timeout.
   const controller=audioFetchController=new AbortController(),timer=setTimeout(()=>controller.abort(),120000);
   let blob;
   try{blob=await fetchListeningAudio(`${API}/audio/${id}`,{headers:{Authorization:`Bearer ${sessionToken}`},expectedSha256:a.route?.audioSha256,signal:controller.signal});}
   catch(error){const reason=error.name==='AbortError'?'aborted':[401,403].includes(error.httpStatus)?'access_denied':error.httpStatus?'http_error':error.message==='AUDIO_VERSION_MISMATCH'?'integrity':error.name==='TypeError'?'network':'unknown';observeListeningAudio('failed',reason,error.httpStatus?{httpStatus:error.httpStatus}:{},id);throw error;}
   finally{clearTimeout(timer);if(audioFetchController===controller)audioFetchController=null;}
   if(generation!==playbackGeneration||current()?.id!==id)return;
   if(audioBlob)URL.revokeObjectURL(audioBlob);audioBlob=URL.createObjectURL(blob);audioBlobAttempt=id;audio.src=audioBlob;
  }
  if(audio.readyState===0)await new Promise((resolve,reject)=>{const timer=setTimeout(()=>{cleanup();reject(new Error('Audio chưa sẵn sàng.'));},10000);const done=()=>{cleanup();resolve();};const error=()=>{
   cleanup();
   const again=failedPlaybackAttempt===id;
   failedPlaybackAttempt=id;
   reject(new Error(again?'Vẫn chưa phát được. Giữ thẻ này và báo giáo viên. Đừng Reset.':'Chưa phát được âm thanh. Nhấn Tiếp tục để thử lại.'));
  };const cleanup=()=>{clearTimeout(timer);audio.removeEventListener('loadedmetadata',done);audio.removeEventListener('error',error);};audio.addEventListener('loadedmetadata',done);audio.addEventListener('error',error);audio.load();});
  if(generation!==playbackGeneration||current()?.id!==id||current()?.status!=='running')return;
  failedPlaybackAttempt=null;
  observeListeningAudio('ready',undefined,{durationMs:Math.min(600000,Math.round(performance.now()-audioLoadStarted))},id);
  audio.currentTime=Math.min(a.audioPosition||0,AUDIO_DURATION);audio.playbackRate=1;seekingAudio=false;
 }
 if(document.hidden||!navigator.onLine){pause(document.hidden?'hidden':'offline');return;}
 const activated=await request('/activate',{attemptId:id,lease:proof});
 if(generation!==playbackGeneration||current()?.id!==id||lease?.id!==proof.id||current()?.status!=='running'||route!=='exercise')return;
 apply(activated,{preserve:true});
 if(a.phase==='listening'){
  if(document.hidden||!navigator.onLine){pause(document.hidden?'hidden':'offline');return;}
  try{await audio.play();}catch(e){if(e.name==='NotAllowedError'){observeListeningAudio('autoplay_blocked',undefined,{},id);setActivating(false);const status=document.querySelector('#audio-status'),button=document.querySelector('#audio-play');if(status)status.textContent='Nhấn Phát audio để bắt đầu';if(button){button.hidden=false;if(LESSON?.readAheadMs)button.textContent='Tiếp tục nghe';}return;}observeListeningAudio('failed','media_error',{},id);throw e;}
 }
 if(generation!==playbackGeneration||current()?.id!==id||current()?.status!=='running'||route!=='exercise'){audio.pause();return;}
 lastTick=performance.now();setActivating(false);document.querySelector('#audio-play').hidden=true;
 if(a.phase==='listening')document.querySelector('#audio-status').textContent='Đang nghe · tốc độ gốc';
}
function audioFinished(){const a=current();if(a?.status!=='running'||a.owner!==TAB||a.phase!=='listening')return;consumeTime();a.audioPosition=AUDIO_DURATION;activeMs=Math.max(activeMs,AUDIO_DURATION*1000-leaseBaseline);a.phase='review';a.reviewRemainingMs=REVIEW_TIME;lastTick=performance.now();persist(false);updateProgress();sendPulse();}
audio.addEventListener('ended',()=>{clearBufferingCheck();observeListeningAudio('ended');audioFinished();});
audio.addEventListener('playing',()=>{audioStarted=true;observeListeningAudio('playing');});
audio.addEventListener('waiting',onAudioWaiting);
audio.addEventListener('error',()=>{observeListeningAudio('failed','media_error');if(current()?.status==='running')pause('audio-error');});
audio.addEventListener('volumechange',()=>observeListeningAudio(audio.paused?'paused':'playing','user'));
document.addEventListener('input',e=>{if(e.target.id==='audio-volume')audio.volume=Number(e.target.value);});

function begin(){if(classroomBinding&&!classroomPreparation?.canBegin)return;
 if(routesAvailable&&(route==='new-attempt'||!current())){
  if(!plannedVariant||busy||activating)return;
  if(route==='new-attempt')return reset(plannedVariant);
  return perform('begin',{owner:TAB,variant:plannedVariant});
 }if(current()?.status==='submitted'){loadResult(current().no);return;}if(current())return resume();perform('begin',{owner:TAB});}
function resume(){
 if(changingStudent)return;
 if(resume.afterPause){resume.afterPause();return;}
 if(!navigator.onLine){notify('Khôi phục kết nối trước khi tiếp tục.');return;}
 // Tiếp tục luôn giữ lượt hiện tại; không phát lại Reset cũ khi trạng thái kết quả chưa rõ.
 if(pendingOperation?.action==='reset')clearPendingOperation();
 if(pendingOperation?.action==='submit')return reviewResume();
 if(pendingOperation){perform(pendingOperation.action,pendingOperation.payload);return;}
 const a=current();if(!a)return begin();
 let recovery;
 try{const local=ownedPracticeDraft(localStorage.getItem(cacheKey()),identity);
  recovery=practiceRecovery(a,local);
  if(recovery&&recovery.snapshot.sequence===a.sequence&&!Array.isArray(recovery.snapshot.annotations))return reviewResume();
  if(recovery){
   if(!fitsRecovery(a.id,recovery)){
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
 // Lesson 8 uses the original player and intentionally leaves LESSON null.
 const read=()=>({identity,lesson:LESSON??{code:CODE,lesson:8},attempt:current(),operation:pendingOperation,
  ready:reviewResume.active===token&&!busy&&!activating&&!changingStudent&&!modal.open&&navigator.onLine&&route==='resume'});
 const review={
  read,storage:localStorage,key:cacheKey(),product:'listening',tab:TAB,notify:message=>notify(message,true),snapshotFrom,modal,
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
   if(recovery&&(!Array.isArray(recovery.snapshot.annotations)||!fitsRecovery(attempt.id,recovery))){
    notify('Bản đã chọn vượt giới hạn lưu. Giữ thẻ này mở và kiểm tra lại Highlight/Note.');return;
   }
   perform('resume',{attemptId:attempt.id,owner:TAB,...(recovery?{recovery}:{})},true,reviewedRaw);
  }
 });
}
function fitsRecovery(attemptId,recovery){
 return recovery.snapshot.annotations.length<=annotationLimit&&
  jsonBytes({attemptId,operationId:attemptId,owner:TAB,recovery})<=MAX_DRAFT_BYTES;
}
function reviewRecoveryAnnotations(attemptId,local){
 const annotations=local.snapshot.annotations;
 const choices=annotations.map((item,index)=>`<li><label><input type="checkbox" value="${index}" ${index<annotationLimit?'checked':''}> ${escape(item.quote)}${item.note?' · '+escape(item.note):''}</label></li>`).join('');
 let recovery;
 openModal('Chọn Highlight/Note để tiếp tục',`<p>Chọn tối đa ${annotationLimit} mục vừa dung lượng gửi. Đáp án và lượt làm được giữ. Bản Highlight/Note đầy đủ sẽ được lưu trên thiết bị.</p><p role="status" data-recovery-status></p><ol>${choices}</ol>`,'Tiếp tục lần '+current().no,()=>{
  if(current()?.id!==attemptId||!recovery)return;
  try{localStorage.setItem(annotationBackupKey(),JSON.stringify(local));}
  catch{notify('Chưa lưu được bản Highlight/Note đầy đủ. Hãy giữ nguyên tab này.');return;}
  perform('resume',{attemptId,owner:TAB,recovery});
 });
 const update=()=>{
  const items=Array.from(modal.querySelectorAll('input:checked'),input=>annotations[Number(input.value)]);
  const candidate={lease:local.lease,snapshot:{...local.snapshot,sequence:local.snapshot.sequence+1,annotations:items}};
  recovery=fitsRecovery(attemptId,candidate)?candidate:null;
  modal.querySelector('[data-recovery-status]').textContent=`${items.length} mục đã chọn${recovery?'':' · hãy bỏ chọn thêm mục'}`;
  modal.querySelector('[data-action="confirm-modal"]').disabled=!recovery;
 };
 modal.querySelector('ol').addEventListener('change',update);
 update();
}
function pause(reason='manual',shouldRender=true){
 const a=current();if(!a||a.status!=='running'||a.owner!==TAB)return;
 consumeTime();stopAudio();observeListeningAudio('paused',journalPauseReason(reason));setActivating(false);rememberScroll();if(!persist(false))return;const input={attemptId:a.id,lease,snapshot:snapshot()};
 a.status='paused';a.pauseReason=reason;lastTick=0;clearTimeout(debounce);closeModal();
 const sameOwner=practicePauseGuard(identity,LESSON);
 let task;
 if(navigator.onLine)task=serial(async()=>{
  if(!sameOwner(identity,LESSON))return;try{
  if(current()?.id!==input.attemptId||lease?.id!==input.lease.id)return;
  // Pulse trước đó có thể đã ACK trong hàng đợi; gửi nháp mới nhất cùng đúng lease.
  input.snapshot=snapshot();
  const keepalive=reason==='hidden'||reason==='closed';
  if(keepalive&&jsonBytes(input)>64*1024)return;
  const response=await request('/pause',input,false,keepalive);
  if(!changingStudent&&sameOwner(identity,LESSON)&&current()?.id===input.attemptId&&lease?.id===input.lease.id){apply(response,{preserve:true});if(current().status==='submitted'){lease=null;await loadResult(current().no);}else if(!persist(false))return;else if(current().progressRecovery&&shouldRender)navigate('resume');}
 }catch(e){if(sameOwner(identity,LESSON))notify(e.message);}});
 if(task)deferPracticeResume(resume,task,()=>({
  binding:identity?.bindingId,student:identity?.studentRef,attempt:current()?.id,lease:lease?.id,
  ready:!changingStudent&&sameOwner(identity,LESSON)&&route==='resume'&&current()?.status==='paused'&&!saveError&&!busy
 }));
 if(shouldRender&&!saveError)navigate('resume');
}
function finish(method){if(busy||activating||!lease?.id||!current()||!['running','paused'].includes(current().status))return;consumeTime();rememberScroll();stopAudio();lastTick=0;if(!persist(false))return;perform('submit',{attemptId:current().id,lease,snapshot:snapshot(),method});}
function reset(variant){if(busy||activating)return;consumeTime();stopAudio();rememberScroll();lastTick=0;const a=current();perform('reset',{attemptId:a.id,owner:TAB,...(variant?{variant}:{}),...(['running','paused'].includes(a.status)&&lease?{lease,snapshot:snapshot()}:{} )});}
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
   if(!practiceResultMatches(identity,(LESSON??{code:CODE,lesson:8}),a,response))throw Error('RESULT_MISMATCH');
   resultCache.set(a.id,AuthoredUI.correctPublishedExplanationLabels(response));apply(response);MCQ=response.definition.mcq;
  }catch(e){
   if(currentRead())clearResultRetry=showActivity('Bài đã lưu · Chưa mở được kết quả',false,()=>{if(currentRead())void loadResult(no);});
   return;
  }finally{clearActivity();}
 }
 if(currentRead())navigate(`result?attempt=${no}`);
}
function docsNotice(a){const e=record()?.events.findLast(e=>e.attempt===a.no&&e.type==='completed'),verified=e?.docs==='verified';return `<div data-practice-docs="${escape(a.id)}" class="note ${verified?'success':'warning'}">${verified?'✓ Đã cập nhật tình trạng trong tài liệu bài tập.':e?.docsIssue==='write_unavailable'&&e?.docs!=='blocked'?'Kết quả đã lưu. Docs đang chờ quyền ghi; hệ thống sẽ tự thử lại.':e?.docs==='blocked'?'Bài đã nộp. Chưa cập nhật được Docs; giảng viên cần kiểm tra ô trạng thái.':'Bài đã nộp và được lưu trên máy chủ. Đang cập nhật tình trạng trong Docs.'} ${identity.documentUrl?`<a href="${escape(identity.documentUrl)}" target="_blank" rel="noopener noreferrer">Mở tài liệu ↗</a>`:''}</div>`;}
function docs(){app.innerHTML=hero('BUỔI 8 · LISTENING THỰC CHIẾN','Science experiment for Year 12 students',LESSON?`${escape(AuthoredUI.sourceLabel(LESSON))} · ${total()} câu`:'Cambridge IELTS 19 · Test 3 · Listening Part 3 · 10 câu')+`<section class="card card-pad"><h2>Làm bài thực chiến</h2><p>Chọn đúng lớp và tên trước khi bắt đầu. Bài đang làm được lưu để bạn tiếp tục bằng thời gian còn lại.</p>${btn('Mở bài Listening →','open-assignment')}${identity?.documentUrl?`<p><a target="_blank" rel="noopener noreferrer" href="${escape(identity.documentUrl)}">Mở tài liệu bài tập ↗</a></p>`:''}</section>`+footer();}
function login(){
 const awaitingScope=CODE===routeCode||LESSON?.parts?.length>1||total()>10;
 const selected=personalEntry?entryInfo.selectedStudentRef:'';
 const classOptions=sharedEntry?CLASSES.map(c=>`<option value="${escape(c.id)}" ${c.id===selectedClassId?'selected':''}>${escape(c.classCode)}</option>`).join(''):`<option value="${escape(entryInfo?.classCode)}" ${selected?'selected':''}>${escape(entryInfo?.classCode)}</option>`;
 app.innerHTML=`<div class="login-layout"><section><span class="kicker">BUỔI ${LESSON?.lesson||8} · LISTENING THỰC CHIẾN</span><h1>${escape((awaitingScope?LESSON?.title?.replace(/\s*·\s*Full Listening$/i,''):LESSON?.title)||'Science experiment for Year 12 students')}</h1><p class="login-copy">Nghe một lượt ở tốc độ gốc.<br>${awaitingScope?'Chọn tên để xem số câu và thời gian của bài được giao.':total()+' câu và '+REVIEW_TIME/60000+' phút rà bài sau audio.'}</p><ul class="login-tasks"><li><span>01</span><div><strong>Chuẩn bị</strong><p>${awaitingScope?'Xem hướng dẫn trước khi bắt đầu.':LESSON?escape(LESSON.groups.map(g=>g.label).join(' · ')):'Nhắc nhanh MCQ và Flow-chart completion.'}</p></div></li><li><span>02</span><div><strong>Làm bài</strong><p>${awaitingScope?'Nghe và trả lời':total()+' câu'} · Tự lưu · Có thể tiếp tục lần đang làm.</p></div></li><li><span>03</span><div><strong>Xem kết quả</strong><p>Điểm, đáp án và số lần làm bài.</p></div></li></ul></section><section class="card login-card"><h2>${personalEntry?'Xác nhận người học':'Bạn học lớp nào?'}</h2><p class="muted">${personalEntry?`Bài của ${escape(STUDENTS[0]?.name)} · ${escape(entryInfo.classCode)}. Nếu không phải bạn, hãy mở link Homework của mình.`:'Chọn đúng lớp và tên trước khi bắt đầu.'}</p><form id="login-form"><label for="class-select">Lớp</label><select id="class-select" required ${personalEntry?'disabled':''}><option value="">Chọn lớp của bạn</option>${classOptions}</select><label for="student-select">Học viên</label><select id="student-select" required ${(sharedEntry?selectedClassId:selected)?'':'disabled'}><option value="">Chọn tên của bạn</option>${STUDENTS.map(s=>`<option value="${escape(s.id)}" ${s.id===selected?'selected':''}>${escape(s.name)}</option>`).join('')}</select><p class="memory-help">Xác minh bằng tài khoản Google của lớp để mở bài. Khi dùng chung thiết bị, hãy chọn Đổi người học.</p><button class="button full" id="login-submit" ${selected?'':'disabled'}><span>Mở bài Listening</span><span>→</span></button><p class="form-error" role="status" id="login-error"></p></form></section></div>`;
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
 endStudy();
 stopClassroomRefresh?.();stopClassroomRefresh=null;
 resultView.close();
 if(saveError)return showStorageError();if(!ready)return;
 const [name,query]=location.hash.slice(1).split('?');
 const next=classroomBinding&&name.startsWith('classroom=')?(sessionToken?'prep':'login'):name||'login';
 if(route==='exercise'&&next!=='exercise'&&current()?.status==='running')pause('leave',false);
 route=next;routeParams=new URLSearchParams(query||'');document.body.classList.toggle('reading',route==='exercise');document.body.classList.toggle('cbt-mode',route==='exercise');closeModal();
 if(!['login','docs','teacher'].includes(route)&&!studentId)return navigate('login');
 if(route==='prep'&&['running','paused'].includes(current()?.status))return navigate('resume');
 if(route==='exercise'&&!Object.keys(PASSAGE).length)return navigate('resume');
 if(route==='result'){const a=record()?.attempts.find(x=>x.no===+(routeParams.get('attempt')||current()?.no));if(a?.status==='submitted'&&(a.detailsLoaded===false||!resultCache.has(a.id))){loadResult(a.no);return;}}
 if(route==='login'&&classroomBinding)return classroomLoginScreen();
 if(route==='new-attempt'){
  if(!routesAvailable||!current()||current().status==='running'||current().status==='paused'&&!lease)return backToWork();
  return launchStudy(true);
 }
 ({docs,login,prep,resume:resumeScreen,exercise,result:resultScreen,teacher:teacherScreen}[route]||login)();if(route!=='exercise')window.scrollTo(0,0);
 if(route==='resume'&&current()?.progressRecovery){const note=document.createElement('p');note.className='note warning';note.textContent=current().progressRecovery.message;app.querySelector('.resume-card>div:last-child')?.prepend(note);}
 if(notify.held){
  const held=notify.held;
  delete notify.held;
  if(route==='resume'&&held.submission===pendingOperation)notify(held.message,true);
 }
 if(route==='prep'&&classroomBinding)refreshClassroomStart();
 if(route==='login'&&!app.querySelector('[data-action="change-student"]'))app.insertAdjacentHTML('beforeend',textBtn('Đổi người học','change-student'));
}
async function teacherScreen(afterLogin=false){
 window.ListeningReview?.reset();
 const {submissionId,current:stillViewing}=teacherReads.begin();
 closeModal();modal.replaceChildren();
 clearTeacherResult(app);
 if(!submissionId){app.innerHTML='<section class="card card-pad"><h1>Mở bài từ link kết quả</h1><p>Giảng viên mở link trong tài liệu homework của học viên.</p></section>';return;}
 try{const response=await request(`/teacher/result/${encodeURIComponent(submissionId)}`,undefined,true);if(!stillViewing())return;
  apply(response);resultCache.set(response.attempt.id,AuthoredUI.correctPublishedExplanationLabels(response));MCQ=response.definition.mcq;
  const a=response.attempt;app.innerHTML='<div class="teacher-banner">Giảng viên xem bài · Chỉ xem '+textBtn('Đăng xuất','teacher-logout')+'</div>'+(response.supportReport67?'<p class="card card-pad">'+escape(response.supportReport67)+'</p>':'')+hero('BUỔI 8 · KẾT QUẢ LISTENING','Science experiment for Year 12 students',`${escape(identity.name)} · ${escape(identity.classCode)} · Lần làm ${a.no}`)+`<section class="card card-pad"><h2>${a.finalScore}/${total()} câu đúng</h2><p>${completionCopy(a)}</p><p>Bắt đầu: ${dateLabel(a.startedAt)} · Nộp bài: ${dateLabel(a.completedAt)}</p><p>${a.method==='timeout'?'Hệ thống thu bài khi hết giờ':'Học viên chủ động nộp bài'} · ${a.no-1} lần reset trước lượt này</p></section>`+teacherHistory(response,a)+resultTable(a)+`<section class="card card-pad"><h3>Ghi chú học viên</h3><p style="white-space:pre-wrap">${escape(a.notes||'Chưa có ghi chú.')}</p></section>`+footer();
  warmReviewResult(a,response);
 }catch(e){if(!stillViewing())return;if(e.code!=='TEACHER_LOGIN_REQUIRED'){app.innerHTML=`<section class="card card-pad"><h1>Chưa mở được kết quả</h1><p>${escape(e.message)}</p>${e.code==='ACCESS_DENIED'?btn('Đăng xuất và đổi tài khoản','teacher-logout'):''}</section>`;return;}
  app.innerHTML=hero('BUỔI 8 · GIẢNG VIÊN','Đăng nhập để xem kết quả','Dùng tài khoản Google đã có quyền lớp.')+'<section class="card card-pad"><label class="teacher-login-remember"><input id="teacher-remember" type="checkbox" checked> Tự đăng nhập Google trên thiết bị này</label><div id="google-signin"></div><p id="teacher-error" role="status"></p></section>';
  if(afterLogin)document.querySelector('#teacher-error').textContent='Trình duyệt chưa giữ được phiên. Hãy cho phép cookie cho trang này rồi đăng nhập lại.';
  let config;try{config=await request('/config');}catch(error){if(stillViewing())document.querySelector('#teacher-error').textContent=error.message;return;}if(!stillViewing())return;if(!config.googleClientId){document.querySelector('#teacher-error').textContent='Chưa cấu hình đăng nhập Google.';return;}
  try{
   if(!window.google?.accounts?.id){
    teacherGoogleScript ||= new Promise((resolve,reject)=>{const script=document.createElement('script');script.src='https://accounts.google.com/gsi/client';script.onload=resolve;script.onerror=()=>{teacherGoogleScript=null;reject(new Error('Không tải được đăng nhập Google. Hãy tải lại trang để thử lại.'));};document.head.append(script);});
    await teacherGoogleScript;if(!stillViewing())return;
   }
   google.accounts.id.initialize({client_id:config.googleClientId,callback:async response=>{if(!stillViewing())return;try{
    await request('/teacher/login',{credential:response.credential,remember:document.querySelector('#teacher-remember').checked},true);if(!stillViewing())return;
    try{sessionStorage.removeItem('listening-teacher-token');}catch{}
    await teacherScreen(true);
   }catch(error){if(!stillViewing())return;const status=document.querySelector('#teacher-error');if(status)status.textContent=error.message;}}});
   google.accounts.id.renderButton(document.querySelector('#google-signin'),{theme:'outline',size:'large',text:'signin_with'});
  }catch(error){if(stillViewing())document.querySelector('#teacher-error').textContent=error.message;}
 }
}
async function teacherLogout(){
 const {current:stillViewing}=teacherReads.begin();
 window.ListeningReview?.reset();clearListeningAudioMemory();
 closeModal();modal.replaceChildren();
 resultCache.clear();db={students:{}};identity=null;
 app.textContent='Đang đăng xuất…';
 try{
  await request('/teacher/logout',{},true);if(!stillViewing())return;
  try{sessionStorage.removeItem('listening-teacher-token');localStorage.setItem('listening-teacher-logout',crypto.randomUUID());}catch{}
  window.google?.accounts?.id?.disableAutoSelect();
  await teacherScreen();
 }catch(error){
  if(!stillViewing())return;
  app.textContent='Chưa xác nhận được đăng xuất. Hãy tải lại trang để kiểm tra phiên trước khi rời máy.';
 }
}
function teacherHistory(response,selected){
 return '<section class="section"><h2>Lịch sử làm bài</h2><p class="small muted">Lần hoàn thành đầu tiên: '+(response.firstCompleted||'Chưa có')+'</p><div class="history">'+response.attempts.map(a=>a.status==='submitted'?`<button type="button" data-action="teacher-result" data-submission="${a.submissionId}" class="${a.id===selected.id?'selected':''}">Lần ${a.no}<span>${a.finalScore}/${attemptTotal(a)} · Đã nộp</span></button>`:`<details class="card card-pad"><summary>Lần ${a.no} · ${a.status==='reset'?'Đã reset':'Chưa nộp'} · ${countAnswered(a)}/${attemptTotal(a)} đã nhập</summary><p>Bắt đầu: ${dateLabel(a.startedAt)} · Còn ${timeLabel(a.remainingMs)}</p><div class="table-wrap"><table><thead><tr><th>Câu</th><th>Bài làm đã lưu</th></tr></thead><tbody>${(CODE===routeCode?Array.from({length:attemptTotal(a)},(_,i)=>i+(attemptTotal(a)===20?21:1)):Object.keys(KEY)).map(n=>`<tr><td>${n}</td><td>${escape(a.answers[n]||'—')}</td></tr>`).join('')}</tbody></table></div><p style="white-space:pre-wrap">${escape(a.notes||'Chưa có ghi chú.')}</p></details>`).join('')+'</div></section>';
}

function openModal(title,body,confirmLabel,confirm,style='') {
    closeModal(); modalAction=confirm;
    modal.innerHTML=`<h2 id="modal-title">${title}</h2>${body}<div class="actions">${btn('Quay lại','close-modal','outline')}${btn(confirmLabel,'confirm-modal',style)}</div>`;
    modal.showModal(); modal.querySelector('[data-action="close-modal"]').focus();
  }

function closeModal() { if (modal.open) modal.close(); modalAction=null; }

function rememberScroll() {
    const a=current(); if(!a || route!=='exercise' || a.owner!==TAB)return;
    a.scroll ||= {passage:0,questions:{}};
    const passage=document.querySelector('#passage-scroll'),questions=document.querySelector('#question-scroll');
    if(passage)a.scroll.passage=passage.scrollTop;
    if(questions)a.scroll.questions.all=questions.scrollTop;
    const part=document.querySelector('#readingView')?.dataset.listeningPart;if(LESSON?.parts?.length&&part){a.scroll.questions[part+'-left']=passage?.scrollTop||0;a.scroll.questions[part+'-right']=questions?.scrollTop||0;}
  }

function requestReset() {
    const n=current()?.no;
    openModal('Làm lại từ đầu?',`<p>Bạn sẽ bắt đầu <strong>lần làm bài số ${n+1}</strong> với audio từ đầu và 2 phút rà bài. Đáp án lần hiện tại sẽ không chuyển sang lần mới.</p><p>Lịch sử lần ${n} vẫn được giữ. Kết quả và tài liệu bài tập sẽ ghi rõ số lần reset.</p>`,routesAvailable?'Xem lại phần chuẩn bị':'Reset và bắt đầu lại',prepareReset,'red');
  }

function requestSubmit() {
    if(!lease?.id)return;
    const blank=total()-countAnswered(current());
    openModal('Nộp bài Listening?',`<p>Bạn đã trả lời <strong>${total()-blank}/${total()} câu</strong>${blank?` và còn <strong>${blank} câu trống</strong>`:''}.</p><p>Sau khi nộp, bạn có thể xem điểm, đáp án và bằng chứng. Muốn làm tiếp một lượt mới, hãy dùng Reset.</p>`,'Nộp bài',()=>finish('manual'));
  }

function hero(kicker,title,copy) { if(LESSON){kicker=kicker.replace('BUỔI 8',`BUỔI ${LESSON.lesson}`);if(title==='Science experiment for Year 12 students')title=escape(LESSON.title);copy=copy.replace('10 câu',`${total()} câu`);}return `<section class="hero"><div><span class="kicker">${kicker}</span><h1>${title}</h1><p class="hero-copy">${copy}</p></div><span class="lesson-index" aria-hidden="true">${LESSON?String(LESSON.lesson).padStart(2,'0'):'08'}</span></section>`; }

function prep() {if(before67())return;
    const a=current();
    if(!a&&routesAvailable&&(!classroomBinding||classroomPreparation?.canBegin))return launchStudy();
    if(LESSON){app.innerHTML=hero(`BUỔI ${LESSON.lesson} · CHUẨN BỊ LÀM BÀI`,escape(LESSON.title),'Nghe một lượt ở tốc độ gốc; sau audio có thời gian rà bài.')+identityBar()+AuthoredUI.prepHtml({...LESSON,groups:AUTHORED_DEF?.groups||LESSON.groups},a,'listening',btn,textBtn)+footer();return;}
    app.innerHTML=hero('BUỔI 8 · CHUẨN BỊ LÀM BÀI','Science experiment for Year 12 students','Nghe một lượt ở tốc độ gốc. Khoảng đọc đề nằm sẵn trong audio; sau audio có 2 phút rà bài.')+identityBar()+`<div class="meta-row section"><span><strong>Cam 19 · Test 3 · Part 3</strong></span><span>10 câu · 21–30</span><span>Audio 7:39 + rà bài 2:00</span></div><section class="card"><div class="section-heading"><h2><span class="step-number">01</span>Nhắc nhanh phương pháp</h2></div><div class="method-grid"><section><h3>Multiple Choice</h3><ul><li>Đọc câu hỏi, xác định kịch bản audio</li><li>Đọc A-C: đọc hiểu + đào sâu ý nghĩa (dịch tiếng Việt / paraphrase tiếng Anh / tưởng tượng hình ảnh / so sánh các phương án với nhau...)</li><li>Nghe audio: để ý thái độ người nói, nhận định rõ ít nhất 2/3 option trong A B C</li></ul></section><section><h3>Flow-chart completion</h3><ul><li>Đọc các bước và ngân hàng A–H.</li><li>Đoán loại từ, ý nghĩa cần điền; gạch từ khóa.</li><li>Nghe theo trình tự, đối chiếu ý rồi chọn chữ cái.</li></ul></section></div></section><div class="prep-bottom"><section><h3>Trước khi bắt đầu</h3><p class="muted">Kiểm âm lượng và dùng tai nghe. Mỗi lượt nghe một lần, không tua hoặc đổi tốc độ.</p><p class="small muted">Đóng bài, chuyển tab, mất mạng hoặc audio bị đứng: bài tạm dừng và giữ vị trí nghe. Nhấn Tiếp tục để quay lại.</p><p class="small muted">Reset tạo lượt mới, audio về đầu; lịch sử và số lần làm vẫn được giữ.</p></section><section class="start-panel"><span class="kicker">${a?.status==='submitted'?'BẠN ĐÃ CÓ KẾT QUẢ':'SẴN SÀNG LÀM BÀI'}</span><h3>${a?.status==='submitted'?`Lần ${a.no} · ${a.finalScore}/${total()} câu đúng`:'10 câu · Nghe một lượt'}</h3><p class="small muted">${identity.entryMode==='shared'?'Khi nhấn Bắt đầu, hệ thống ghi nhận lượt làm và phát audio.':'Khi nhấn Bắt đầu, tài liệu bài tập ghi nhận lần làm và audio được phát.'}</p>${a?.status==='submitted'?btn('Xem kết quả →','show-result')+textBtn('Reset và làm lại từ đầu','request-reset'):btn('Bắt đầu làm bài →','begin')}</section></div>`+footer();
  }
function resumeScreen() {
    const a=current(); if(!a) { navigate('prep'); return; }
    const offline=!isOnline(), conflict=a.pauseReason==='conflict';
    const pendingHint=practiceSubmissionHint(pendingOperation,a);
    const lookup=!offline&&pendingHint&&!pendingOperation.rejectedDraft;
    const audioRetry=!offline&&!conflict&&!pendingHint&&failedPlaybackAttempt===a.id;
    const summary=lookup||audioRetry
     ?`<div><span class="kicker">Lần ${a.no} · Còn ${timeLabel(a.remainingMs)}</span><p class="muted" style="margin:4px 0 8px">Đã trả lời ${countAnswered(a)}/${attemptTotal(a)} · Đánh dấu ${a.flags.length} câu · Reset ${a.no-1} lần</p><span class="pill good">✓ Đã giữ bản nháp</span></div>`
     :`<div><span class="kicker">LẦN LÀM BÀI SỐ ${a.no}</span><div class="remaining-big">${timeLabel(a.remainingMs)}</div><p class="muted">Thời gian còn lại</p><div class="resume-stats"><div><strong>${countAnswered(a)}/${attemptTotal(a)}</strong><span>Đã trả lời</span></div><div><strong>${a.flags.length}</strong><span>Câu đánh dấu</span></div><div><strong>${a.no-1}</strong><span>Lần reset</span></div></div><span class="pill good">✓ Đã giữ bản nháp</span></div>`;
    const check=lookup?btn('Chỉ kiểm tra kết quả','lookup-receipt','outline full','style="margin-bottom:10px"'):'';
    app.innerHTML=hero('BUỔI 8 · TIẾP TỤC BÀI LISTENING',offline?'Bài đang tạm dừng':conflict?'Bài vừa được mở ở tab khác':pendingHint?(pendingOperation.rejectedDraft?'Bản gửi trước bị từ chối':'Chưa có biên nhận'):audioRetry?'Âm thanh chưa phát':'Bạn còn thời gian để làm tiếp',offline?'Đáp án đã được giữ trên thiết bị. Khôi phục kết nối rồi tiếp tục đúng chỗ đang dừng.':lookup?'Đồng hồ đã dừng. Bạn có thể kiểm tra kết quả mà không gửi lại bài.':pendingHint?'Thời gian làm bài đã tạm dừng. Nhấn Tiếp tục để kiểm tra lần nộp trước.':audioRetry?'Đồng hồ đã dừng. Giữ lần làm bài này.':'Thời gian không trôi khi bạn rời màn làm bài. Tiếp tục lần hiện tại hoặc reset để bắt đầu lại.')+identityBar()+`<p id="listening-recovery-notice" class="m170-recovery-notice" role="status" ${recoveryNotice?'':'hidden'}>${escape(recoveryNotice)}</p><section class="card resume-card">${summary}<div>${audioRetry?'':`<h2>${offline?'Kết nối đang tạm ngắt':pendingHint?'Kiểm tra lần nộp trước':'Sẵn sàng tiếp tục?'}</h2><p class="muted">${conflict?'Tiếp tục tại đây sẽ chuyển quyền làm bài về tab này. Tab kia sẽ tạm dừng. ':''}${pendingHint||(conflict?'':'Bạn sẽ quay lại phần câu hỏi đã mở, với toàn bộ đáp án và ghi chú.')}</p>`}${offline?`<div class="note warning">Đồng hồ đã dừng. Trong lúc mất mạng, vùng đề và câu hỏi được đóng lại.</div>${btn('Kiểm tra kết nối','check-network','outline')}`:check+btn(`Tiếp tục lần ${a.no} →`,'resume','full')}<div style="margin-top:16px">${textBtn('Reset và làm lại từ đầu','request-reset',offline?'disabled':'')}</div></div></section>`+footer();
    showPracticeComparison(app,'listening',()=>({identity,attempt:current(),lesson:LESSON,switching:changingStudent,visible:route==='resume'&&!saveError}));
  }

function exercise() {
    const a=current(); if(!a || a.status!=='running') { navigate(a?.status==='submitted'?`result?attempt=${a.no}`:'resume'); return; }
    recoveryNotice='';
    app.innerHTML=`<header class="topbar"><a class="design-brand" href="#docs"><img class="m170-logo" src="../shared/master170/assets/izone-logo-color.png" alt="IZONE — IELTS chiến lược" width="145" height="48"></a><h1>Listening thực chiến · Buổi ${LESSON?.lesson||8}</h1><details class="identity-options homework-options"><summary><span class="homework-student">${escape(student()?.name)} · </span>Lần ${a.no}</summary><div class="identity-options-body"><p>${escape(student()?.name)} · Lớp ${escape(identity?.classCode)}</p>${textBtn('Tạm dừng','pause')}${textBtn('Reset bài','request-reset')}<a href="#docs">Xem tài liệu bài tập ↗</a></div></details></header>
    <div class="page-shell"><section id="readingView" class="panel test-panel cbt-test-form" data-design-pane="${a.mobilePane||'passage'}" aria-label="Bài Listening"><div class="cbt-semantic-stage questions-grid"><div class="cbt-semantic-pane"><div class="cbt-toolbar"><div class="cbt-test-heading"><div><h2>Listening - ${total()} câu</h2></div><div class="cbt-toolbar-controls"><nav class="cbt-part-nav" aria-label="Chuyển part Listening">${AuthoredUI.partNavHtml(LESSON,a.activeQuestion)}</nav><div class="cbt-text-size"><button type="button" class="cbt-tool-button" data-action="font-down" aria-label="Giảm cỡ chữ">A−</button><strong id="font-percent">${Math.round(fontSize/17*100)}%</strong><button type="button" class="cbt-tool-button" data-action="font-up" aria-label="Tăng cỡ chữ">A+</button></div><button type="button" class="cbt-tool-button" data-action="notes">Notes</button>${LESSON?.parts?.length?'<button type="button" class="cbt-tool-button" data-action="review">Rà soát bài</button>':''}</div><div class="cbt-heading-actions"><div id="timer" class="cbt-reading-clock">Còn <strong>${timeLabel(a.remainingMs)}</strong><span>/ audio + 2 phút rà bài</span></div><span class="answer-count" id="answered-progress"></span><span class="autosave-status" data-status="saved">Đã giữ trên thiết bị</span><button type="button" class="button button-primary cbt-heading-submit" data-action="request-submit">Nộp bài Listening</button></div></div><nav class="reading-view-switch" aria-label="Vùng Reading"><button type="button" data-action="mobile-pane" data-pane="passage" aria-pressed="${(a.mobilePane||'passage')==='passage'}">${LESSON?(LESSON.groups.length>1?'Nhóm đầu':'Hướng dẫn'):'Câu 21–25'}</button><button type="button" data-action="mobile-pane" data-pane="questions" aria-pressed="${a.mobilePane==='questions'}">${LESSON?'Câu hỏi':'Câu 26–30'}</button></nav></div>${audioToolbar(a)}<div class="cbt-content-viewport" data-font-size="${Math.round(fontSize/17*100)}"><section class="cbt-reading-section"><article class="cbt-reading-passage" id="passage-scroll" aria-label="Câu 21–25"></article><article class="cbt-reading-questions" id="question-scroll" aria-label="Câu 26–30"></article></section></div></div></div><div class="cbt-question-nav-wrap">${LESSON?.parts?.length?'':'<div class="cbt-review-bar"><span id="review-count"></span><button type="button" class="cbt-review-open" data-action="review">Rà soát bài</button></div>'}<nav class="cbt-question-nav" aria-label="Đi đến câu hỏi">${Object.keys(KEY).map(n=>`<button type="button" class="cbt-question-button" data-action="jump" data-question="${n}" aria-label="Câu ${n}">${n}</button>`).join('')}</nav><p class="cbt-nav-legend">Navy đậm: đang chọn · Navy nhạt: đã trả lời · Gạch vàng: cần xem lại</p><aside id="review-panel" class="cbt-review-panel" hidden></aside></div></section></div><aside class="cbt-note-panel" id="notes-panel" hidden><header><strong>Ghi chú cá nhân</strong><button type="button" class="cbt-review-close" data-action="notes" aria-label="Đóng ghi chú">×</button></header><div class="homework-notes"><label for="notes">Tự lưu cùng lần làm bài</label><textarea id="notes" placeholder="Nén ý, từ khóa hoặc điểm cần kiểm lại…">${escape(a.notes)}</textarea></div></aside><footer class="reading-demo-footer">IZONE · Listening thực chiến · Buổi ${LESSON?.lesson||8}${annotationBackup()?textBtn('Xem Highlight/Note đã sao lưu','show-annotation-backup'):''}</footer>`;
    renderQuestions(); updateProgress();setActivating(activating);

    document.querySelector('#passage-scroll').scrollTop=a.scroll?.passage || 0;
    document.querySelector('#notes-panel').hidden=!a.notesOpen;
  }
function flag(n) { return `<button type="button" class="cbt-flag-button flag ${current().flags.includes(+n)?'is-flagged':''}" data-action="flag" data-question="${n}" aria-label="Đánh dấu câu ${n}" aria-pressed="${current().flags.includes(+n)}">⚑</button>`; }


function authoredQuestions(){
 const a=current(),part=AuthoredUI.partForQuestion(LESSON,a.activeQuestion);
 const groups=part?AUTHORED_DEF.groups.filter(g=>g.start>=part.start&&g.end<=part.end):AUTHORED_DEF.groups;
 const write=(n,value)=>{if(!writable())return;a.answers[n]=value;if(LESSON.parts?.length)a.activeQuestion=+n;persist();updateProgress();};
 const left=document.querySelector('#passage-scroll'),right=document.querySelector('#question-scroll'),view=document.querySelector('#readingView');
 if(left.parentElement===right)right.before(left);
 if(LESSON.audioMs!==undefined){
  const single=Boolean(part&&part.splitAfter===undefined);
  view.classList.toggle('listening-single-part',single);view.dataset.listeningPart=part?.id||'single';
  if(part){left.dataset.annotationRootKey=`listening-${part.id}-left`;right.dataset.annotationRootKey=`listening-${part.id}-right`;}
  const leftGroups=part?(single?[]:groups.filter(g=>g.end<=part.splitAfter)):groups.length>1?groups.slice(0,1):[];
  const rightGroups=part?(single?groups:groups.filter(g=>g.start>part.splitAfter)):groups.length>1?groups.slice(1):groups;
  if(part)view.querySelector('.cbt-test-heading h2').textContent=part.title;
  left.innerHTML=leftGroups.length?AuthoredUI.groupsHtml(leftGroups,a,flag,{practiceLayout:Boolean(part)}):`<header class="cbt-passage-header"><h3>${escape(part?.title||LESSON.title)}</h3><p>${escape(groups[0].instruction)}</p></header>`;
  right.innerHTML=AuthoredUI.groupsHtml(rightGroups,a,flag,{documentNotes:single,practiceLayout:Boolean(part)});
  const notesDocument=!part&&AuthoredUI.mountNoteDocument(view,groups,LESSON.title);
  left.setAttribute('aria-label',part?`${part.title} · Nhóm đầu`:'Nhóm câu đầu');right.setAttribute('aria-label',part?`${part.title} · Câu hỏi`:'Câu hỏi');
  if(part){left.scrollTop=a.scroll?.questions[part.id+'-left']||0;right.scrollTop=a.scroll?.questions[part.id+'-right']||0;}
  if(single||notesDocument)setMobilePane('questions');
 }else{
  left.innerHTML=`<header class="cbt-passage-header"><h3>${escape(LESSON.title)}</h3></header><div class="cbt-passage-body">${Object.entries(AUTHORED_DEF.passage).map(([id,text])=>`<div class="cbt-passage-paragraph paragraph" data-paragraph="${escape(id)}" id="paragraph-${escape(id)}"><span class="cbt-paragraph-label">${escape(id)}</span><p>${escape(text)}</p></div>`).join('')}</div>`;
  right.innerHTML=AuthoredUI.groupsHtml(groups,a,flag);
 }
 AuthoredUI.bindMultiple(view,write);window.ReadingAnnotations?.install();
}

function renderQuestions() {
 if(LESSON?.authored)return authoredQuestions();
    const a=current(),left=document.querySelector('#passage-scroll'),right=document.querySelector('#question-scroll');if(!left||!right)return;
    const group=(title,instruction,content)=>`<section class="design-question-group"><header class="cbt-subsection-heading"><h4>${title}</h4>${instruction}</header><div class="design-question-content">${content}</div></section>`;
    const mcq=MCQ.map(q=>`<article class="cbt-question-card" id="q-${q.n}" data-question-number="${q.n}" role="group" aria-labelledby="stem-${q.n}"><div class="cbt-question-heading"><span class="cbt-question-number">${q.n}</span><p id="stem-${q.n}">${escape(q.text)}</p>${flag(q.n)}</div><div class="cbt-choice-list">${q.options.map((text,i)=>{const letter='ABC'[i];return `<label class="cbt-choice"><input type="radio" name="answer-${q.n}" value="${letter}" data-answer="${q.n}" ${a.answers[q.n]===letter?'checked':''}><span class="cbt-choice-letter">${letter}</span><span>${escape(text)}</span></label>`;}).join('')}</div></article>`).join('');
    const slot=n=>`<span class="cbt-select-answer" data-question-number="${n}"><span class="cbt-blank-number">${n}</span><span data-answer-slot><select class="cbt-answer-select" data-answer="${n}" id="answer-${n}" aria-label="Câu ${n}"><option value="">Nhấn để chọn</option>${BANK.map(([letter])=>`<option value="${letter}" ${a.answers[n]===letter?'selected':''}>${letter}</option>`).join('')}</select></span>${flag(n)}</span>`;
    const bank=`<aside class="cbt-option-bank listening-bank"><h4>Options A–H</h4>${BANK.map(([letter,word])=>`<div><strong>${letter}</strong><span>${word}</span></div>`).join('')}</aside>`;
    const flow=`${bank}<section class="listening-flow" aria-label="Science experiment procedure">${FLOW.map(([n,text,suffix],i)=>`<div class="flow-step" id="q-${n}" data-question-number="${n}"><p>${escape(text)} ${slot(n)}${suffix}</p></div>${i<4?'<div class="flow-arrow" aria-hidden="true">↓</div>':''}`).join('')}</section>`;
    left.innerHTML=group('Questions 21–25','<p>Choose the correct letter, <strong>A, B or C</strong>.</p><p>Science experiment for Year 12 students</p>',mcq);
    right.innerHTML=group('Questions 26–30','<p>Complete the flowchart below.</p><p>Choose <strong>FIVE answers</strong> from the box and write the correct letter, <strong>A–H</strong>, next to Questions 26–30.</p>',flow);
    right.scrollTop=a.scroll?.questions.all||0;window.ReadingAnnotations?.install();
  }
function updateProgress() {
    const a=current(); if(!a) return;
    const timer=document.querySelector('#timer');
    if(timer) { timer.querySelector('strong').textContent=a.phase==='listening'?timeLabel(((a.route?.clock==="audio-v1"?Math.floor(AUDIO_DURATION):AUDIO_DURATION)-(a.audioPosition||0))*1000):timeLabel(a.reviewRemainingMs??a.remainingMs);updateAudioToolbar(); timer.classList.toggle('is-warning',a.remainingMs<60000); }
    document.querySelectorAll('button[data-listening-part]').forEach(button=>{const p=AuthoredUI.partForQuestion(LESSON||{},a.activeQuestion),selected=p?button.dataset.listeningPart===p.id:true;button.classList.toggle('is-active',selected);button.setAttribute('aria-pressed',String(selected));});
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
    syncReading(a);revealActiveQuestion();
  }

function revealActiveQuestion(force=false){
    if(!LESSON?.parts?.length)return;
    const nav=document.querySelector('.cbt-question-nav'),n=String(current()?.activeQuestion||'');
    if(!nav||(!force&&nav.dataset.activeQuestion===n))return;
    nav.dataset.activeQuestion=n;
    const button=nav.querySelector(`[data-question="${n}"]`);if(!button||nav.scrollWidth<=nav.clientWidth+1)return;
    const box=nav.getBoundingClientRect(),item=button.getBoundingClientRect();
    // Chỉ cuộn hàng số khi đổi câu/đổi kích thước; timer không kéo vùng người dùng đang đọc.
    if(item.left<box.left)nav.scrollLeft-=box.left-item.left;
    else if(item.right>box.right)nav.scrollLeft+=item.right-box.right;
}
window.addEventListener('resize',()=>revealActiveQuestion(true));

function switchTab(tab) { jump(tab==='headings'?14:tab==='mcq'?21:24); }

function jump(n) {
    if(!Object.hasOwn(KEY,n)||inReadAhead(current())&&n>30)return;
    const a=current();rememberScroll();a.activeQuestion=n;a.tab=LESSON?LESSON.groups.find(g=>n>=g.start&&n<=g.end).kind:n<=25?'mcq':'flowchart';
    const part=AuthoredUI.partForQuestion(LESSON||{},n);if(part&&document.querySelector('#readingView')?.dataset.listeningPart!==part.id)renderQuestions();
    const pane=questionPane(n);
    if(matchMedia('(max-width:980px)').matches)setMobilePane(pane);
    const el=document.querySelector(`#q-${n}`),scroll=document.querySelector(pane==='passage'?'#passage-scroll':'#question-scroll');
    if(el&&scroll)scroll.scrollTo({top:el.getBoundingClientRect().top-scroll.getBoundingClientRect().top+scroll.scrollTop-16,behavior:'auto'});
    document.querySelector(`[data-answer="${n}"], [data-authored-pair^="${n},"], [data-authored-pair$=",${n}"]`)?.focus({preventScroll:true});rememberScroll();persist();updateProgress();
  }
function spotParagraph(letter) {
    document.querySelectorAll('.paragraph').forEach(p=>p.classList.toggle('spot',p.dataset.paragraph===letter));
    const p=document.querySelector(`#paragraph-${letter}`), scroll=document.querySelector('#passage-scroll');
    if(p && scroll) scroll.scrollTo({top:p.getBoundingClientRect().top-scroll.getBoundingClientRect().top+scroll.scrollTop-16,behavior:'auto'});
  }

function setMobilePane(pane) {
    current().mobilePane=pane;
    document.querySelector('#readingView').dataset.designPane=pane;
    document.querySelectorAll('.reading-view-switch button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.pane===pane)));
    persist();
  }

function changeFont(delta) {
    const percent=Math.min(120,Math.max(90,Math.round(fontSize/17*100)+delta));fontSize=17*percent/100;
    document.querySelector('.cbt-content-viewport').dataset.fontSize=percent;
    document.querySelector('#font-percent').textContent=percent+'%';
  }

function review(filter='all') {
    const a=current(), panel=document.querySelector('#review-panel');if(!panel)return;
    const rows=Object.keys(KEY).filter(n=>!inReadAhead(a)||n<=30).filter(n=>filter==='blank'?!normal(a.answers[n]):filter==='flagged'?a.flags.includes(+n):true);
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
        text=`<${tag} data-source-background="${background||''}" data-source-foreground="${foreground||''}" style="${style}">${text}</${tag}>`;
      }
      return text;
    }).join('');
  }

function explanationParagraphs(paragraphs) {
    return paragraphs.map(p=>`<p class="${p.bullet?'explanation-bullet':''}">${explanationRuns(p.runs)}</p>`).join('');
  }
  // Lời giải nằm ngay dưới hàng kết quả, giữ mọi đoạn chữ và màu từ Docs.

function explanationContent(e) {
 if(LESSON?.authored)return AuthoredUI.analysisHtml(e,explanationParagraphs);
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
    return `<article class="explanation-question evidence" data-explanation-question="${n}" aria-label="Giải thích câu ${n}">${e.prompt?`<div class="explanation-prompt">${explanationRuns(e.prompt.runs)}</div>`:''}<div class="explanation-body"><section class="explanation-analysis">${analysis}</section><aside class="explanation-evidence"><h4>Bằng chứng · ${e.paragraph}</h4><blockquote>${explanationParagraphs(evidence)}</blockquote><p class="explanation-evidence-hint">Từ cùng màu liên kết ý trong câu hỏi với bằng chứng; chữ đỏ giữ phần đối chiếu trong tài liệu.</p></aside></div></article>`;
  }

function reviewContext(attempt,data){return {attempt,data,owner:identity?.bindingId||identity?.studentRef,
 role:location.pathname.endsWith('/teacher.html')?'teacher':'student',
 token:location.pathname.endsWith('/teacher.html')?legacyTeacherToken():sessionToken};}
function warmReviewResult(attempt,data){window.ListeningReview?.warm(reviewContext(attempt,data));}
// Chỉ thay điểm mở lời giải; lấy đúng lượt đang xem, giữ mọi luồng làm bài gốc.
function toggleExplanation(number,button) {
 const id=button.closest('[data-attempt-id]')?.dataset.attemptId;
 const data=resultCache.get(id),attempt=record()?.attempts.find(a=>a.id===id)||data?.attempt;
 if(!data||!attempt)return;
 if(!data.review){
  const row=document.getElementById(`explanation-${number}`);if(!row)return;
  row.hidden=!row.hidden;button.setAttribute('aria-expanded',String(!row.hidden));
  button.textContent=row.hidden?'Xem giải thích':'Ẩn giải thích';return;
 }
 window.ListeningReview.open({...reviewContext(attempt,data),number,trigger:button,
  renderParagraphs:explanationParagraphs,renderContent:explanationContent,
 });
}

function resultTable(a) {
    const data=resultCache.get(a.id)?.explanations;
    return `<section class="card section answer-explanations" data-attempt-id="${escape(a.id)}" aria-labelledby="explanations-title"><div class="section-heading"><h2 id="explanations-title">Đáp án và giải thích</h2><span class="pill">${total()} câu</span></div><div class="table-wrap detail-table-wrap"><table class="result-table detail-table"><thead><tr><th scope="col">Câu</th><th scope="col">Bài làm</th><th scope="col">Đáp án đúng</th><th scope="col">Kết quả</th><th scope="col">Giải thích</th></tr></thead><tbody>${Object.keys(KEY).map(n=>{
      const row=a.result.rows.find(r=>r.number===+n),correct=row.state==='correct',blank=row.state==='blank';
      const state=correct?'correct':blank?'blank':'incorrect';
      const answers=resultCache.get(a.id).key[n];const key=LESSON?answers.join(' / '):n>=21&&n<=23?answers[0].toUpperCase():answers.join(' / ');
      return `<tr class="detail-row detail-row-${state}" data-result-question="${n}"><td>${String(n).padStart(2,'0')}.</td><td data-label="Bài làm">${escape(a.answers[n]||'—')}</td><td data-label="Đáp án đúng">${key}</td><td class="${correct?'mark-good':blank?'muted':'mark-bad'}"><span class="detail-result-cell result-${state}"><span class="detail-result-icon" aria-hidden="true">${correct?'✓':blank?'–':'✕'}</span>${correct?'Đúng':blank?'Bỏ trống':'Sai'}</span></td><td><button type="button" class="explanation-button" data-action="explanation-toggle" data-question="${n}" aria-haspopup="dialog">Xem giải thích</button></td></tr><tr class="inline-explanation-row" id="explanation-${n}" hidden><td colspan="5">${explanationContent(data?.entries?.[n])}</td></tr>`;
    }).join('')}</tbody></table></div></section>`;
  }

function attemptHistory(rec,selected,teacher=false,id=studentId) {
    return `<div class="history">${rec.attempts.map(a=>`<button type="button" data-action="${teacher?'teacher-attempt':'result-attempt'}" data-student="${id}" data-attempt="${a.no}" class="${a.no===selected?'selected':''}">Lần ${a.no}<span>${a.status==='submitted'?`${a.finalScore}/${attemptTotal(a)} · Đã nộp`:a.status==='reset'?'Đã reset':`Đang làm · ${countAnswered(a)}/${attemptTotal(a)}`}</span></button>`).join('')}</div>`;
  }

function resultScreen({preserve=false}={}) {
    const rec=record(); const a=rec?.attempts.find(a=>a.no===+(routeParams.get('attempt') || current()?.no));
    if(!a) { navigate('prep'); return; }
    const selectedData=resultCache.get(a.id);
    if(selectedData?.lesson){setAuthoredLesson(selectedData.lesson);AUTHORED_DEF=selectedData.definition;}
    const submitted=a.status==='submitted';
    const markup=hero(submitted?'BUỔI 8 · KẾT QUẢ LISTENING':'BUỔI 8 · LỊCH SỬ LÀM BÀI',submitted?'Bạn đã hoàn thành bài nghe':`Lần ${a.no} đã ${a.status==='reset'?'reset':'tạm dừng'}`,submitted?completionCopy(a):'Bài này chưa được nộp. Đáp án đúng chỉ mở sau khi hoàn thành.')+identityBar()+`<div class="meta-row section"><span>Lần làm bài <strong>${a.no}</strong></span><span>${submitted?(a.method==='timeout'?'Hệ thống thu bài khi hết giờ':'Bạn chủ động nộp bài'):'Chưa nộp bài'}</span><span>Đã làm <strong>${timeLabel(a.usedMs??FULL_TIME-a.remainingMs)}</strong></span></div>${submitted?`${practiceDraftNotice(localStorage,cacheKey(),identity,a,escape)}<section class="result-summary"><div class="score-box"><strong>${a.finalScore}<span>/${attemptTotal(a)}</span></strong><small>Số câu trả lời đúng<br>${LESSON?.variant==='parts34'?'Điểm Part 3 và Part 4':LESSON?.parts?.length?'Điểm toàn bài Listening':`Điểm của riêng Listening Part ${LESSON?.part||3}`}</small></div><div class="score-details"><h2>${escape(LESSON?.title||'Science experiment for Year 12 students')}</h2><p class="small muted">${LESSON?escape(AuthoredUI.sourceLabel(LESSON))+` · Câu ${LESSON.questionIds[0]}–${LESSON.questionIds.at(-1)}`:'Cambridge 19 · Test 3 · Part 3 · Câu 21–30'}</p><div class="type-scores">${(LESSON?.parts?.map(p=>({...p,label:p.title.split(' · ')[0]}))||LESSON?.groups||[{start:21,end:25,label:'Multiple Choice'},{start:26,end:30,label:'Flow-chart completion'}]).map(g=>`<div><strong>${resultFor(a,g.start,g.end)}/${g.end-g.start+1}</strong><span>${escape(g.label)}</span></div>`).join('')}</div></div></section>${docsNotice(a)}`:`<div class="note">${countAnswered(a)}/${attemptTotal(a)} câu đã trả lời. ${a.status==='reset'?'Lần này được lưu trong lịch sử nhưng không có điểm hoàn thành.':'Bạn có thể tiếp tục bằng thời gian còn lại.'}</div>`}<div class="actions section">${current()?.status==='paused'?btn('Tiếp tục lần đang làm','resume'):''}${btn('Reset và làm lại từ đầu','request-reset','outline')}${textBtn('Về tài liệu bài tập','show-docs')}</div><section class="section"><h3>Lịch sử làm bài</h3>${attemptHistory(rec,a.no)}</section>${submitted?resultTable(a):''}`+footer();
    putResultMarkup(markup,preserve);if(submitted)resultView.sync();else resultView.close();
    if(submitted)warmReviewResult(a,resultCache.get(a.id));
  }
// Các thao tác chỉ ghi khi tab đang giữ lượt làm. Chọn chữ dùng adapter nguyên bản của Term Test.
document.addEventListener('click',event=>{
 const target=event.target.closest('[data-action]');if(!target||target.disabled)return;
 const a=current(),n=+target.dataset.question;
 const actions={
  'open-assignment':()=>navigate('login'),'show-docs':()=>identity?.documentUrl?window.open(identity.documentUrl,'_blank','noopener'):navigate('docs'),
  'change-student':changeStudent,
  'retry-preparation':()=>launchStudy(route==='new-attempt'),'cancel-reset':backToWork,
  begin,resume,'lookup-receipt':()=>reviewResume(true),'show-annotation-backup':showAnnotationBackup,pause:()=>pause(),'request-reset':requestReset,'request-submit':requestSubmit,'show-result':()=>loadResult(a.no),
  'close-modal':closeModal,'confirm-modal':()=>{const fn=modalAction;closeModal();fn?.();},
  tab:()=>switchTab(target.dataset.tab),jump:()=>jump(n),
  flag:()=>{if(!writable())return;a.flags=a.flags.includes(n)?a.flags.filter(x=>x!==n):[...a.flags,n];persist();updateProgress();},
  review:()=>review(),'review-filter':()=>review(target.dataset.filter),'close-review':()=>document.querySelector('#review-panel').hidden=true,
  'review-jump':()=>{document.querySelector('#review-panel').hidden=true;jump(n);},'mobile-pane':()=>setMobilePane(target.dataset.pane),
  notes:()=>{window.ReadingAnnotations?.closeNotePanel();window.ReadingAnnotations?.refreshNotes();const p=document.querySelector('#notes-panel');p.hidden=!p.hidden;a.notesOpen=!p.hidden;persist();if(!p.hidden)document.querySelector('#notes').focus();},
  'audio-play':()=>startPlayback(current().id,lease).catch(e=>{stopLocal('audio-error',e.message);notify(e.message);}),
  'find-start':()=>{
   const start=app.querySelector('.start-panel [data-action="begin"]');
   start?.focus({preventScroll:true});
   start?.scrollIntoView({block:'center'});
  },
  'font-up':()=>changeFont(10),'font-down':()=>changeFont(-10),'explanation-toggle':()=>toggleExplanation(n,target),
  highlight:()=>{if(!writable())return;const letter=document.querySelector('.paragraph.spot')?.dataset.paragraph;if(!letter)return;a.highlighted=a.highlighted.includes(letter)?a.highlighted.filter(x=>x!==letter):[...a.highlighted,letter];persist();document.querySelector(`#paragraph-${letter}`).classList.toggle('highlighted',a.highlighted.includes(letter));},
  'result-attempt':()=>loadResult(target.dataset.attempt),'check-network':async()=>{try{await request('/state');networkFailed=false;refreshPracticeConnection(app,render);notify(practiceSubmissionHint(pendingOperation,current())?(pendingOperation.rejectedDraft?'Đã kết nối. Nhấn Tiếp tục để đối chiếu các bản.':'Đã kết nối. Chọn “Chỉ kiểm tra kết quả” nếu bạn chưa muốn gửi lại.'):'Đã kết nối. Nhấn Tiếp tục để làm bài.',true);}catch(e){notify(e.message,true);}},
  'teacher-logout':teacherLogout,
  'teacher-result':()=>{location.hash=`submission=${target.dataset.submission}`;},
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
 const a=current();try{pendingOperation=JSON.parse(sessionStorage.getItem(`listening-operation:${identity.bindingId}`)||'null');}catch{pendingOperation=null;}if(!a||!['running','paused'].includes(a.status))return;
 try{const local=ownedPracticeDraft(localStorage.getItem(cacheKey()),identity);
  const recovery=practiceRecovery(a,local,{operation:pendingOperation});
  if(recovery){Object.assign(a,recovery.snapshot);a.remainingMs=Math.min(a.remainingMs,local.remainingMs);lease=local.lease;activeMs=local.snapshot.activeMs;pendingOperation=pendingOperation||local.pendingOperation||null;}
  else{lease=null;activeMs=0;}
  pendingOperation=rejectedPracticeReview(localStorage,'listening',identity,a,pendingOperation);
  a.status='paused';a.owner=null;
 }catch{saveError=true;showStorageError();}
}
window.addEventListener('hashchange',()=>{if(/(?:^|[?&])classroom=/.test(location.hash.slice(1))&&(!ClassroomUI||ClassroomUI.classroomBindingFromHash(location.hash)!==classroomBinding)){location.reload();return;}resultRead++;clearResultRetry?.();clearResultRetry=null;resultView.close();window.ListeningReview?.reset();if(location.pathname.endsWith('/teacher.html')){route='teacher';teacherScreen();}else render();});
window.addEventListener('offline',()=>pause('offline'));
window.addEventListener('online',()=>{networkFailed=false;if(route==='resume')refreshPracticeConnection(app,render);});
document.addEventListener('visibilitychange',()=>{
 if(journalScope)emitListeningJournal('visibility',{hidden:document.hidden,audioPositionMs:Math.max(0,Math.round((audio.currentTime||0)*1000)),sequence:current()?.sequence||0});
 if(document.hidden){resultView.close();pause('hidden');}else resultView.sync();
});
window.addEventListener('pagehide',()=>{resultView.close();pause('closed',false);});
window.addEventListener('beforeunload',()=>{resultView.close();pause('closed',false);});
window.addEventListener('storage',event=>{
 if(teacherReads?.changed(event.key)&&location.pathname.endsWith('/teacher.html')){
  clearListeningAudioMemory();
  try{sessionStorage.removeItem('listening-teacher-token');}catch{}
  window.ListeningReview?.reset();resultCache.clear();db={students:{}};identity=null;
  // teacherScreen clears results synchronously, preserving the reading position.
  teacherScreen();return;
 }

 if(event.key!==checkpointKey||!event.newValue||!current())return;
 try{const fresh=JSON.parse(event.newValue);if(fresh.attemptId!==current().id||fresh.lease?.id!==lease?.id){stopAudio();setActivating(false);lastTick=0;current().status='paused';current().pauseReason='conflict';lease=null;closeModal();navigate('resume');}}catch{}
});
modal.addEventListener('cancel',()=>modalAction=null);
window.ReadingInteractionBridge={annotationLimit:()=>annotationLimit,annotationFeedback:notify,
 annotationFits:(candidate,replacedId)=>{
  const draft=snapshot(),items=draft.annotations;
  const annotations=replacedId?items.map(item=>item.id===replacedId?candidate:item):[...items,candidate];
  const size=jsonBytes({...draft,annotations});
  return candidate.quote.length<=10000&&(size<=MAX_DRAFT_BYTES-4096||Boolean(replacedId&&size<jsonBytes(draft)));
 },
 current,questionIds:()=>LESSON.questionIds,scope:()=>`${identity?.bindingId}:${current()?.id||''}`,writable,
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
  update(next){classroomPreparation=next;if(routesAvailable&&!current()&&next.canBegin)render();else refreshClassroomStart();}});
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
 app.innerHTML='<section class="card card-pad"><h1>Đang mở bài Listening…</h1><p>Kiểm tra link bài tập và bản lưu gần nhất.</p></section>';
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
   setAuthoredLesson(entryInfo.lesson);entryValidated=true;
  }else if(entryToken){entryInfo=await request('/open',{entryToken});STUDENTS=entryInfo.students;setAuthoredLesson(entryInfo.lesson);}
  if(sessionToken){try{const saved=await request('/state');
    if(personalEntry&&(saved.identity?.bindingId!==entryInfo.bindingId||saved.identity?.studentRef!==entryInfo.selectedStudentRef))throw Object.assign(new Error('Phiên khác chủ link.'),{code:'ENTRY_OWNER_MISMATCH'});
    apply(saved);recoverLocal();
   }catch(e){if(['UNAUTHORIZED','ENTRY_OWNER_MISMATCH'].includes(e.code)){sessionToken='';sessionStorage.removeItem(SESSION);}else throw e;}}
  if(sharedEntry){
   if(sessionToken&&identity?.entryMode!=='shared'){sessionToken='';studentId='';identity=null;sessionStorage.removeItem(SESSION);}
   let catalog;
   try{catalog=await request(`/library/${encodeURIComponent(personalEntry?entryInfo.assignmentCode:requestedLesson)}`);}catch(e){if(e.code!=='LESSON_NOT_OPEN'||!sessionToken)throw e;}
   if(catalog){CLASSES=personalEntry?catalog.classes.filter(c=>c.id===entryInfo.classId&&c.classCode===entryInfo.classCode):catalog.classes;if(!personalEntry)entryInfo=catalog;if(!sessionToken||!current())setAuthoredLesson(catalog.lesson);}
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
 }catch(e){
  if(e.code==='LESSON_NOT_OPEN' && !personalEntry && !classroomRoute && !location.pathname.endsWith('/teacher.html')){
   const recycling=requestedLesson==='67-practice-listening_c19_t2_p3_recycling_footwear';
   const heading=recycling?'Listening thực chiến · Buổi 6':'Listening thực chiến';
   document.title=recycling?heading+' · Recycling footwear':heading;
   document.querySelector('.topbar h1').textContent=heading;
   app.innerHTML='<section class="card card-pad" role="status"><h1>'+(recycling?'Recycling footwear':'Bài Listening chưa mở')+'</h1><p>'+escape(e.message)+'</p><p>Hãy mở lại đường dẫn này khi giáo viên giao bài. Nếu lớp đã nhận bài, hãy báo giáo viên kiểm tra.</p></section>';
   return;
  }
  app.innerHTML=`<section class="card card-pad">${location.pathname.endsWith('/teacher.html')?'<h1>Chưa mở được bài Listening</h1>':'<h1>Chọn tên của bạn</h1><label class="field">Lớp<select disabled><option>Chọn lớp của bạn</option></select></label><label class="field">Học viên<select disabled><option>Chọn tên của bạn</option></select></label>'}<p>${escape(e.message)}</p><p>Giữ nguyên link và thử tải lại khi kết nối ổn định.</p></section>`;}
}
bootstrap();

})();
