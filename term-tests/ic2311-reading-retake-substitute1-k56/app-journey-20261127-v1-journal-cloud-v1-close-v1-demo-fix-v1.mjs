import {preparationBudget} from '../substitute-skill-shared/preparation-budget-20261127-v1.mjs';
let preparationFailure;
import {connectLegacyDirectory} from '../substitute-skill-shared/class-directory.mjs?v=roster-picker-20261122';
import {createRosterFeedback} from '../substitute-skill-shared/identity-selection-lobby-v1.mjs';
import {connectLegacyPresentation} from '../substitute-skill-shared/legacy-presentation-journey-20261127-v1-lobby-v1.mjs';
import {API,BUILD,PRODUCT,SLUG,CONTENT_VERSION,CONTENT_HASH,DURATION_MS} from './config-journey-20261127-v1.mjs?v=departure-20261125-v2';
import {DurableStore} from './storage.mjs';
import {Telemetry} from './telemetry-journal-cloud-v1.mjs?v=sitting-release-20261122';
import {prepareOffline} from './offline-journey-20261127-v1-journal-cloud-v1-close-v1-demo-fix-v1.mjs';
import {mountNativeReading,nativeLayout,nativeAnnotations} from './native-ui.mjs';
const $=id=>document.getElementById(id),text=(id,value)=>$(id).textContent=value,show=(id,v=true)=>{const result=$(id).hidden=!v;queueMicrotask(()=>legacyUi?.refresh());return result;};
const storage=await new DurableStore().open();let state=await storage.get('current'),preparation=await storage.get('preparation'),roster,content,layoutReady=false,ready=false,busy=false,syncing=false,retryAt=0,failures=0,releaseOwner,ownerHeld=false,baseElapsed=0,baseMono=performance.now(),sealing=false;
let ownerEpoch=0,lastSaved=state?._savedSeq||0,pageLeaving=false;
const tabId=crypto.randomUUID(),ownerId=state?.identity?.ownerId||preparation?.ownerId||crypto.randomUUID();
const journal=new Telemetry({tabId,ownerId});
journal.snapshot=()=>({controllerStateBefore:state?.phase||'initialization',elapsedExamMs:state?.elapsedMs??0,timerRemainingMs:DURATION_MS-(state?.elapsedMs??0),savedRevision:state?.revision??0,startedAt:state?.startedAt||null});
const persist=async()=>{const saved=await storage.put('current',state);globalThis.substituteContinuation?.capture(state,state?.identity?.attemptId);lastSaved=Math.max(lastSaved,saved._savedSeq);};
function note(message){text('notice',message);show('notice');}
const ownerConflict=()=>Object.assign(Error(),{code:'READING_OWNER_CONFLICT'});
async function acquireOwner(){
 if(ownerHeld)return;
 if(!navigator.locks)throw ownerConflict();
 await new Promise((resolve,reject)=>{
  navigator.locks.request('reading-retake:'+state.identity.attemptId,{ifAvailable:true},async lock=>{
   if(!lock||pageLeaving)return reject(ownerConflict());
   await new Promise(release=>{ownerHeld=true;ownerEpoch++;releaseOwner=release;resolve();});
  }).catch(reject);
 });
}
function relinquishOwner(){
 if(!ownerHeld)return;
 ownerHeld=false;ownerEpoch++;
 const release=releaseOwner;releaseOwner=null;release?.();
}
function clock(){if(state?.phase==='playing')state.elapsedMs=Math.min(DURATION_MS,Math.max(state.elapsedMs||0,baseElapsed+performance.now()-baseMono));return state?.elapsedMs||0;}
function checkpoint(){clock();if(state)state.wallAt=Date.now();}
function drawClock(){const remaining=Math.max(0,DURATION_MS-clock()),seconds=Math.ceil(remaining/1000);text('reading-clock',String(Math.floor(seconds/60)).padStart(2,'0')+':'+String(seconds%60).padStart(2,'0'));$('reading-clock').classList.toggle('is-urgent',remaining<=600000);}
function showExam(){show('lobby',false);show('exam');show('readingView');show('identityView');$('page-shell').classList.remove('cbt-bootstrap-shell');text('class-label',state.identity.classCode);text('learner',state.name);drawClock();}
function saveFailure(){note('Không lưu được bài trên thiết bị. Hãy giữ nguyên trang, không tải lại và liên hệ giảng viên.');journal.emit('local_save_failed',{errorCode:'LOCAL_PERSIST_FAILED'});state.storageFailed=true;}
function viewState(){const nodes=[...document.querySelectorAll('#readingView .cbt-reading-passage,#readingView .cbt-reading-questions')];return nodes.map(e=>e.scrollTop);}
function captureUi(){if(!state||!ready)return;state.scroll=viewState();}
async function renderContent(){
 const ui=state?.ui||{flags:{reading:{}},activeSection:{reading:0},fontSize:{reading:100}};
 mountNativeReading({content,grid:$('readingQuestions'),form:$('readingView'),heading:$('exam-heading'),uiState:ui,onUiState:value=>{if(ownerHeld&&state){state.ui=structuredClone(value);void persist().catch(saveFailure);}}});
 await nativeLayout(content.controls);layoutReady=true;legacyUi.refresh();
 if(state)for(const field of document.querySelectorAll('#readingView [data-question]')){field.value=state.answers?.[field.dataset.question]||'';field.dispatchEvent(new Event('input',{bubbles:true}));}
 $('readingView').addEventListener('submit',e=>e.preventDefault());
 $('readingView').addEventListener('input',e=>{const n=e.target.dataset.question;if(!ownerHeld||!n||state?.phase!=='playing')return;if(clock()>=DURATION_MS){void seal('deadline');return;}state.answers[n]=e.target.value;void queueDraft();});
 $('prepare').disabled=!$('student').value;
}
function snapshot(status){return {operationId:crypto.randomUUID(),generation:state.identity.generation,revision:++state.revision,tabId,ownerId,answers:{...state.answers},ui:state.ui,scroll:state.scroll,annotations:state.annotationRaw||null,status,startedAt:state.startedAt,elapsedMs:Math.min(DURATION_MS,clock()),sealedAt:status==='submitted'?new Date().toISOString():null,submitReason:state.submitReason||null};}
function validReceipt(v,p){return v?.ok===true&&v.persisted===true&&v.attemptId===state.identity.attemptId&&v.studentRef===state.identity.studentRef&&v.classCode===state.identity.classCode&&v.generation===state.identity.generation&&v.operationId===p.operationId&&v.revision===p.revision&&v.status===p.status&&typeof v.receiptId==='string';}
const replacementErrors=new Set(['READING_GENERATION_STALE','READING_OWNER_CONFLICT','ATTEMPT_LOCKED','PERMIT_INVALID']);
const submissionReviewErrors=new Set([...replacementErrors,'ATTEMPT_NOT_FOUND','OPERATION_CONFLICT','RESPONSE_STALE',
 'START_CHANGED','CLOCK_RESPONSE_STALE','READING_NOT_FINISHED','SUBMISSION_INVALID','SNAPSHOT_INVALID','ANSWERS_INVALID','TIMING_INVALID']);
function heldMetadata(value){
 const time=v=>typeof v==='string'&&v.endsWith('Z')?Date.parse(v):NaN;
 if(value?.persisted===true&&time(value.heldAt)<time(value.expiresAt))return {heldAt:value.heldAt,expiresAt:value.expiresAt};
 return null;
}
function reconciliation(){
 return state?.pending?.status==='submitted'&&state.reconciliation?.operationId===state.pending.operationId?state.reconciliation:null;
}
function checkSealedReceipt(){
 return synchronize(true,state?.phase==='submitted'&&(!!reconciliation()||!!state.needsTeacher));
}
async function synchronize(force=false,lookupOnly=false){
 if(!ownerHeld||!state?.pending||syncing||(!lookupOnly&&(state.needsTeacher||reconciliation()))||!force&&performance.now()<retryAt)return;
 syncing=true;const pending=structuredClone(state.pending),epoch=ownerEpoch;
 try{
  let r;
  if(pending.status==='submitted'||state.uncertainOperation===pending.operationId){
   journal.emit('reading_receipt_lookup',{operationId:pending.operationId,revisionSent:pending.revision,phase:state.phase});
   r=await journal.request('/operation-status',{operationId:pending.operationId});
   if(epoch!==ownerEpoch)return;
   if(!r.value.persisted){
    if(lookupOnly){
     const review=reconciliation();
     if(review&&r.value.operationId===pending.operationId){
      review.held=heldMetadata(r.value.held);
      await persist();
      if(epoch!==ownerEpoch)return;
     }
     if(state.phase==='submitted')renderFinished();
     return;
    }
    r=null;
   }
  }
  if(!r)r=await journal.request('/snapshot',pending);
  if(epoch!==ownerEpoch)return;
  if(!validReceipt(r.value,pending)){journal.decision(r.requestId,pending.operationId,false,{errorCode:'API_CONTRACT_MISMATCH'});throw Object.assign(Error(),{code:'API_CONTRACT_MISMATCH'});}
  const same=state.pending?.operationId===pending.operationId;journal.decision(r.requestId,pending.operationId,same,{revisionSent:pending.revision,revisionReceived:r.value.revision,receiptId:r.value.receiptId,persisted:true,reason:same?'receipt_verified':'newer_local_revision'});
  journal.serverAckedElapsedMs=r.value.serverAckedElapsedMs;journal.serverAckedAt=r.value.serverNow;
  state.ackedRevision=Math.max(state.ackedRevision||0,r.value.revision);if(same){state.pending=null;state.uncertainOperation=null;}
  if(pending.status==='submitted'){
   state.serverConfirmed=true;state.receipt=r.value.receiptId;state.rawScore=r.value.rawScore;
   journal.emit('reading_receipt_verified',{operationId:pending.operationId,receiptId:state.receipt,
    revisionSent:pending.revision,persisted:true,phase:'submitted'});
   state.reconciliation=null;state.needsTeacher=false;
  }
  await persist();failures=0;text('local-status',state.pending?'Đã lưu trên thiết bị · đang gửi thay đổi mới':'Đã lưu lên máy chủ');if(state.phase==='submitted')renderFinished();
 }catch(e){
  if(epoch!==ownerEpoch)return;
  state.uncertainOperation=pending.operationId;
  retryAt=performance.now()+Math.min(60000,2000*2**Math.min(5,failures++));
  if(replacementErrors.has(e.code)){
   state.needsTeacher=true;
   note('Lượt trên máy chủ cần giảng viên hỗ trợ. Bài trên thiết bị vẫn được giữ.');
  }
  if(pending.status==='submitted'&&submissionReviewErrors.has(e.code)&&!reconciliation()){
   const held=heldMetadata(e.held);
   state.reconciliation={operationId:pending.operationId,code:e.code,held};
   journal.decision(e.requestId,pending.operationId,true,{reason:'submission_needs_review',errorCode:e.code,
    revisionSent:pending.revision,serverOutcome:held?'held':undefined,persisted:false,retryable:false});
  }
  await persist().catch(saveFailure);
  if(epoch!==ownerEpoch)return;
  text('local-status',reconciliation()?'Đã lưu trên thiết bị · cần đối soát':'Đã lưu trên thiết bị · chờ đồng bộ');
  if(state.phase==='submitted')renderFinished();
 }
 finally{syncing=false;}
}
async function queueDraft(){if(!ownerHeld||state?.phase!=='playing')return;checkpoint();state.pending=snapshot('draft');try{await persist();text('local-status','Đã lưu trên thiết bị'+(navigator.onLine?'':' · mất mạng'));void synchronize();}catch{saveFailure();}}
function renderFinished(){show('lobby',false);show('exam',false);show('readingView',false);show('identityView',false);show('finished');$('page-shell').classList.add('cbt-bootstrap-shell');
 if($('download-sealed'))show('download-sealed',!!state.sealed&&!state.serverConfirmed);
 if(state.phase==='technical_stop'){text('finish-title','Cần giảng viên hỗ trợ');text('finish-message','Bài đã lưu được giữ nguyên. Mốc giờ chưa thể phục hồi an toàn. Hãy liên hệ giảng viên; hệ thống không tự cấp lại 40 phút.');show('new-attempt');return;}
 const review=reconciliation();
 const needsReview=!!review||!!state.needsTeacher;
 if(state.serverConfirmed){
  text('finish-title','Đã nộp thành công');
  text('finish-message','Máy chủ đã nhận bài Reading'+(Number.isInteger(state.rawScore)?' · '+state.rawScore+'/26 câu đúng.':'.')+' Điểm Term Test 1 Reading được đồng bộ riêng; giảng viên theo dõi trạng thái ghi điểm.');
 }else if(needsReview){
  text('finish-title','Bài đã khóa · cần đối soát');
  const stored=review?.held?'Máy chủ đã giữ một bản để đối soát. ':'Bản chốt vẫn được giữ trên thiết bị này. ';
  text('finish-message',stored+'Hãy tải bản chốt và liên hệ giảng viên kèm mã đối soát.');
 }else{
  text('finish-title','Bài đã khóa · chờ đồng bộ');
  text('finish-message','Bài đã được khóa và lưu trên thiết bị. Hệ thống sẽ gửi lại khi kết nối được máy chủ. Hãy giữ dữ liệu trình duyệt này; nếu đã đóng trang, mở lại cùng trình duyệt để đồng bộ.');
 }
 text('receipt',state.receipt?'Biên nhận: '+state.receipt:needsReview&&state.sealed?'Mã đối soát: '+state.sealed.operationId:'Chưa có biên nhận máy chủ.');
 text('sync-now',needsReview?'Kiểm tra biên nhận':'Kiểm tra và gửi lại');
 show('sync-now',!state.serverConfirmed);show('new-attempt',!!state.needsTeacher);
}
function downloadSealed(){
 if(!ownerHeld||state?.serverConfirmed||!state?.sealed)return;
 const {attemptId,studentRef,classCode,generation}=state.identity;
 const {operationId,revision,startedAt,sealedAt,elapsedMs,submitReason,answers}=state.sealed;
 const payload={version:1,product:PRODUCT,testSlug:SLUG,contentVersion:CONTENT_VERSION,
  attemptId,studentRef,classCode,generation,operationId,revision,startedAt,sealedAt,elapsedMs,submitReason,answers};
 const url=URL.createObjectURL(new Blob([JSON.stringify(payload,null,2)],{type:'application/json'}));
 const link=document.createElement('a');link.href=url;link.download='reading-retake-'+operationId+'.json';link.click();
 setTimeout(()=>URL.revokeObjectURL(url),30000);
 journal.emit('submission_backup_download_requested',{operationId,revisionSent:revision});
}
async function seal(reason,waitForDelivery=false){
 if(!ownerHeld||state?.phase!=='playing'||sealing)return;sealing=true;checkpoint();captureUi();if(reason==='deadline')state.elapsedMs=DURATION_MS;state.submitReason=reason;state.phase='submitted';state.sealed=snapshot('submitted');state.pending=structuredClone(state.sealed);$('readingView').inert=true;$('confirm-submit').close();
 try{await persist();journal.emit('submission_sealed',{operationId:state.sealed.operationId,revisionSent:state.sealed.revision,elapsedExamMs:state.elapsedMs,submitReason:reason});renderFinished();if(waitForDelivery)await synchronize(true);else void synchronize(true);return true;}catch{state.storageFailed=true;note('Không xác nhận được lưu bền trên thiết bị. Giữ nguyên trang và liên hệ giảng viên.');renderFinished();text('finish-message','Bài chưa gửi thành công; bộ nhớ thiết bị đang lỗi. Hãy giữ nguyên trang, không tải lại và liên hệ giảng viên.');}finally{sealing=false;}
}
const managedAssignmentClasses=({known:new Map(),has(code){return this.known.get(code)===true;},async check(code){
    if(!/^IC\d{3,8}$/.test(String(code)))return false;
    if(this.known.has(code))return this.has(code);
    const {assignmentClient}=await import('../substitute-assignment-full/assignment-browser-journey-v2.mjs?v=preparation-recovery-20261125');
    const result=await assignmentClient('https://ducizone.ddns.net/substitute-teacher-api/assignments/v1/')('student/entry',{query:{testId:"substitute-test-1-k56-reading-makeup",classCode:code}});
    if(typeof result.managed!=='boolean')throw Error('ASSIGNMENT_SCOPE_UNAVAILABLE');
    this.known.set(code,result.managed);return result.managed;
  }});
let assignmentEntry;
async function assignmentWait(classCode,studentRef){
 if(!(managedAssignmentClasses.check?await managedAssignmentClasses.check(classCode):managedAssignmentClasses.has(classCode)))return false;
 if(!assignmentEntry){
  const [{createStudentEntry},{assignmentClient}]=await Promise.all([
    import('../substitute-assignment-full/assignment-student-entry-journey-v2.mjs?v=preparation-recovery-20261125'),import('../substitute-assignment-full/assignment-browser-journey-v2.mjs?v=preparation-recovery-20261125')]);
  const target=document.createElement('div');target.className='assignment-entry';$('student').parentElement.after(target);
  assignmentEntry=createStudentEntry({requirePrepared:true,api:assignmentClient('https://ducizone.ddns.net/substitute-teacher-api/assignments/v1/'),testId:"substitute-test-1-k56-reading-makeup",target,
    enabledForClass:code=>managedAssignmentClasses.has(code)});
 }
 if(assignmentEntry.session({classCode,studentRef}))return false;
 return assignmentEntry.select({classCode,studentRef,onReady:async()=>{
   if(($('student').value||state?.identity?.studentRef)!==studentRef)throw Error('ASSIGNMENT_SELECTION_CHANGED');
   await prepare();
   if(preparationFailure)throw preparationFailure;
   return ready;
 }});
}
const lookupAssignmentSession=(classCode,studentRef)=>assignmentEntry?.session({classCode,studentRef})?.token;
async function confirmAssignmentStart(){
 const {classCode,studentRef,attemptId}=state.identity;
 if(!managedAssignmentClasses.has(classCode))return null;
 if(navigator.onLine===false)throw Error('ASSIGNMENT_ONLINE_REQUIRED');
 const assignmentSession=lookupAssignmentSession(classCode,studentRef);
 if(!assignmentSession || !assignmentEntry.canStart({classCode,studentRef}))throw Error('WAITING_SESSION_REQUIRED');
 const {value}=await journal.request('/assignment/start',{attemptId},{assignmentSession});
 if(value.attemptId!==attemptId||!Number.isFinite(Date.parse(value.startedAt)))throw Error('NATIVE_ATTEMPT_CONFLICT');
 return value.startedAt;
}
async function prepare(){
 if(!state?.permit&&await legacyUi.restoreSelected())return;
 if(state?.permit&&state.phase==='prepared'&&await assignmentWait(state.identity.classCode,state.identity.studentRef))return;
 if(busy||!layoutReady||(!$('student').value&&!state?.permit))return;busy=true;$('prepare').disabled=true;show('retry',false);
 const budget=preparationBudget(),wait=value=>budget.wait(value);preparationFailure=null;
 try{
  if(!state?.permit){
   const studentRef=$('student').value,classCode=$('class').value;
   const student=roster?.students.find(item=>item.studentRef===studentRef);
   if(!student||roster.classCode!==classCode)throw Object.assign(Error(),{code:'STUDENT_NOT_ALLOWED'});
   if(await assignmentWait(classCode,studentRef))return;
   $('class').disabled=true;$('student').disabled=true;
   if(preparation?.studentRef!==studentRef)preparation={studentRef,ownerId,operationId:crypto.randomUUID()};
   await wait(storage.put('preparation',preparation));
   const r=await wait(journal.request('/prepare',{classCode,studentRef,ownerId,tabId,operationId:preparation.operationId},{permit:null,assignmentSession:lookupAssignmentSession(classCode,studentRef)}));
   if(r.value.identity.contentVersion!==CONTENT_VERSION||r.value.identity.contentHash!==CONTENT_HASH||
      r.value.identity.studentRef!==studentRef||r.value.identity.classCode!==classCode)throw Object.assign(Error(),{code:'CONTENT_MISMATCH'});
   state={permit:r.value.permit,identity:r.value.identity,name:student.name,phase:'prepared',revision:r.value.revision,answers:Object.fromEntries(Array.from({length:26},(_,i)=>[i+1,''])),elapsedMs:0,pending:null,serverConfirmed:false,clockOffset:Date.parse(r.value.serverNow)-Date.now(),ui:{flags:{reading:{}},activeSection:{reading:0},fontSize:{reading:100}}};
   const transfer=globalThis.substituteContinuation;
   if(transfer?.session.running && transfer.session.runId===state.identity.attemptId){
     const saved=transfer.read(state.identity.attemptId);
     if(!journal.permit)journal.bind(state.identity,state.permit);
     const current=await wait(journal.request('/attempt',{attemptId:state.identity.attemptId},{permit:state.permit}));
     const latest=current.value;
     if(['submitted','technical_stop'].includes(latest.status))throw Error('ALREADY_SUBMITTED');
     state.startedAt=await confirmAssignmentStart();
     state.revision=Math.max(latest.revision,saved?.revision||0);
     const answers=saved?.revision>=latest.revision?saved?.answers:latest.snapshot?.answers;
     Object.assign(state.answers,answers??latest.snapshot?.answers??{});
     state.phase='playing';
     await wait(acquireOwner());
     
     state.elapsedMs=Math.max(0,Date.parse(r.value.serverNow)-Date.parse(state.startedAt));
     state.wallAt=Date.now();await persist();
     if(!await restoreClock())return;
     if(state.elapsedMs>=DURATION_MS){await seal('deadline');return;}
     for(const field of document.querySelectorAll('#readingView [data-question]'))
       field.value=state.answers?.[field.dataset.question]||'';
     await nativeAnnotations({content,identity:state.identity,storage,onError:saveFailure,onChange:raw=>{
       if(ownerHeld&&state?.phase==='playing'){state.annotationRaw=raw;void queueDraft();}
     }});
     ready=true;showExam();drawClock();return;
     
   }
  }
  await wait(acquireOwner());await wait(persist());if(!journal.permit)journal.bind(state.identity,state.permit);$('student').disabled=true;
  await wait(prepareOffline({journal,signal:budget.signal,onProgress:(n,total)=>{$('download').value=n/total;text('prepare-status','Đang tải và xác minh '+n+'/'+total+' tài nguyên…');}}));
  await wait(document.fonts.ready);if([...document.querySelectorAll('link[data-native-style]')].some(link=>!link.sheet))throw Object.assign(Error(),{code:'CACHE_INCOMPLETE'});
  await wait(nativeAnnotations({content,identity:state.identity,storage,onError:saveFailure,onChange:raw=>{if(ownerHeld&&state?.phase==='playing'){state.annotationRaw=raw;void queueDraft();}}}));state.offlineReady=true;await wait(persist());ready=true;text('prepare-status','Sẵn sàng trên thiết bị. Bạn có thể bắt đầu và làm hết bài dù mất mạng.');$('download-step').dataset.state='complete';$('start-step').dataset.state='active';$('start').disabled=false;journal.emit('app_ready',{phase:'ready'});
 }catch(e){if(e?.code==='ASSIGNMENT_PREPARATION_TIMEOUT'){preparationFailure=e;$('start').disabled=true;ready=false;}
  if(e.code==='ALREADY_SUBMITTED'){
   const selected=$('student').selectedOptions[0];
   if(selected?.value)selected.remove();
   $('student').value='';
   text('prepare-status','Bài này đã được nộp.');
  }else{
   text('prepare-status','Chưa sẵn sàng ('+(e.code==='ASSIGNMENT_PREPARATION_TIMEOUT'?'quá 10 giây':e.code||'CACHE_UNAVAILABLE')+'). Bạn chưa nên bắt đầu. Kết nối mạng và thử lại; nếu vẫn lỗi, liên hệ giảng viên.');
   show('retry');
  }
 }
 finally{budget.close();
  busy=false;
  if(!state?.permit){$('class').disabled=$('class').options.length===1;$('student').disabled=!roster?.students.length;}
  $('prepare').disabled=ready||!$('student').value;
 }
}
$('student').onchange=()=>{$('prepare').disabled=!layoutReady||!$('student').value;};$('prepare').onclick=prepare;$('retry').onclick=prepare;
$('start').onclick=async()=>{if(!ownerHeld||!ready||busy||state?.phase!=='prepared')return;busy=true;try{const officialStart=await confirmAssignmentStart();state.phase='playing';state.startedAt=officialStart??new Date(Date.now()+(state.clockOffset||0)).toISOString();state.elapsedMs=0;state.wallAt=Date.now();baseElapsed=0;baseMono=performance.now();state.ui??={flags:{reading:{}},activeSection:{reading:0},fontSize:{reading:100}};await persist();showExam();journal.emit('exam_started',{phase:'playing',startedAt:state.startedAt});await queueDraft();}catch{saveFailure();}finally{busy=false;}};
$('submit').onclick=()=>{if(!ownerHeld||state?.phase!=='playing')return;if(clock()>=DURATION_MS)return void seal('deadline');text('confirm-text','Bạn đã nhập '+Object.values(state.answers).filter(v=>v.trim()).length+'/26 câu. Xác nhận nộp và khóa bài?');$('confirm-submit').showModal();};$('cancel-submit').onclick=()=>$('confirm-submit').close();$('accept-submit').onclick=()=>void seal('manual');$('sync-now').onclick=async()=>{
 const button=$('sync-now');button.disabled=true;
 try{await checkSealedReceipt();}finally{button.disabled=false;}
};
$('download-sealed')?.addEventListener('click',downloadSealed);
$('new-attempt').onclick=async()=>{if(!ownerHeld||busy)return;busy=true;const epoch=ownerEpoch;try{state.replacement??={ownerId:crypto.randomUUID(),operationId:crypto.randomUUID()};await persist();if(epoch!==ownerEpoch)return;const r=await journal.request('/prepare',{classCode:state.identity.classCode,studentRef:state.identity.studentRef,...state.replacement,tabId},{permit:null});if(epoch!==ownerEpoch)return;if(r.value.identity.generation<=state.identity.generation)throw Error();await storage.put('attempt:'+state.identity.attemptId,state);await storage.put('current',{permit:r.value.permit,identity:r.value.identity,name:state.name,phase:'prepared',revision:0,answers:{},elapsedMs:0,clockOffset:Date.parse(r.value.serverNow)-Date.now()});location.reload();}catch{note('Chưa có lượt mới được giảng viên xác nhận. Bài hiện tại vẫn được giữ.');}finally{busy=false;}};
addEventListener('online',()=>{retryAt=0;void synchronize(true);});
addEventListener('pagehide',()=>{
 pageLeaving=true;
 if(!ownerHeld)return;
 checkpoint();captureUi();void persist().catch(()=>{});$('readingView').inert=true;journal.emit('page_departed',{phase:state.phase});
 relinquishOwner();
});
addEventListener('pageshow',event=>{pageLeaving=false;if(event.persisted&&state?.permit)void restoreCachedPage();});
async function restoreCachedPage(){
 try{
  await acquireOwner();
  const saved=await storage.get('current');
  if(saved?.identity?.attemptId!==state.identity.attemptId||saved.identity.generation!==state.identity.generation)throw ownerConflict();
  if(saved._savedSeq>lastSaved){relinquishOwner();location.reload();return;}
  if(state.phase==='playing'&&!await restoreClock())return;
  $('readingView').inert=state.phase!=='playing';
  if(state.phase==='playing'){
   drawClock();
   journal.emit('attempt_restored',{phase:'playing',elapsedExamMs:state.elapsedMs});
   if(state.elapsedMs>=DURATION_MS){await seal('deadline');return;}
  }
  retryAt=0;void checkSealedReceipt();
 }catch{
  relinquishOwner();$('readingView').inert=true;
  note('Chưa giành lại quyền mở bài này. Hãy dùng tab đang làm hoặc tải lại trang sau khi đóng tab đó.');
  journal.emit('restore_failed',{errorCode:'READING_OWNER_CONFLICT'});
 }
}
async function restoreClock(){
 const gap=Date.now()-state.wallAt;
 if(!Number.isFinite(gap)||gap< -2000){
  state.phase='technical_stop';state.pending=snapshot('technical_stop');await persist();renderFinished();
  journal.emit('restore_failed',{errorCode:'CLOCK_INVALID'});void synchronize(true);return false;
 }
 state.elapsedMs=Math.min(DURATION_MS,(state.elapsedMs||0)+Math.max(0,gap));
 baseElapsed=state.elapsedMs;baseMono=performance.now();checkpoint();
 journal.emit('reading_timer_restored',{phase:state.phase,startedAt:state.startedAt,durationMs:DURATION_MS,
  elapsedExamMs:state.elapsedMs,timerRemainingMs:Math.max(0,DURATION_MS-state.elapsedMs),reason:'local_clock_checkpoint'});
 return true;
}
setInterval(()=>{if(ownerHeld&&state?.phase==='playing'){drawClock();if(clock()>=DURATION_MS)void seal('deadline');else{checkpoint();captureUi();void persist().catch(saveFailure);}}void synchronize();},1000);
setInterval(()=>{if(state?.phase==='playing')void queueDraft();},10000);

const controlledDeparture=()=>{
 let pending=false,allowed=false;
 const active=()=>ownerHeld&&state?.phase==='playing'&&!sealing;
 window.addEventListener('beforeunload',event=>{
  if(allowed||!ownerHeld||state?.phase!=='playing'&&!sealing&&!state?.storageFailed)return;
  event.preventDefault();
  event.returnValue=true;
 });
 for(const [action,label] of [['reload','Tải lại trang'],['leave','Rời trang']]){
  const button=document.createElement('button');
  button.type='button';
  button.className='button button-secondary';
  button.textContent=label;
  $('submit').before(button);
  button.addEventListener('click',async()=>{
   if(pending||!active())return;
   pending=true;
   const epoch=ownerEpoch,attemptId=state.identity.attemptId;
   const sameAttempt=()=>ownerEpoch===epoch&&state?.identity.attemptId===attemptId;
   const dialog=document.createElement('dialog');
   dialog.className=$('confirm-submit').className;
   dialog.setAttribute('aria-label','Xác nhận rời bài thi');
   const heading=document.createElement('h2'),message=document.createElement('p');
   heading.textContent=action==='reload'?'Tải lại bài thi':'Rời trang bài thi';
   message.textContent='Nếu xác nhận, phần Reading sẽ được khóa và nộp với câu trả lời hiện tại. Khi mở lại, bạn có thể xem kết quả hoặc trạng thái chờ biên nhận.';
   const actions=document.createElement('div');
   actions.className='retake-confirm-actions';
   const stay=document.createElement('button'),confirm=document.createElement('button');
   stay.type=confirm.type='button';
   stay.className='button button-secondary';
   stay.textContent='Ở lại làm bài';
   stay.autofocus=true;
   confirm.className='button button-primary';
   confirm.textContent=action==='reload'?'Tải lại và nộp phần này':'Rời trang và nộp phần này';
   stay.onclick=()=>dialog.close('stay');
   confirm.onclick=()=>dialog.close('seal');
   actions.append(stay,confirm);
   dialog.append(heading,message,actions);
   document.body.append(dialog);
   try{
    const decision=await new Promise(resolve=>{
     dialog.addEventListener('close',()=>resolve(dialog.returnValue),{once:true});
     dialog.showModal();
    });
    if(decision!=='seal'||!sameAttempt()||!active())return;
    if(clock()>=DURATION_MS){
     await seal('deadline',true);
     return;
    }
    if(!await seal('manual',true)||!sameAttempt())return;
    allowed=true;
    if(action==='reload')location.reload();
    else location.assign(new URL('../substitute-test-1-k56-dashboard/',location.href));
   }catch{
    allowed=false;
    if(sameAttempt())saveFailure();
   }finally{
    dialog.remove();
    pending=false;
   }
  });
 }
};
controlledDeparture();

const legacyUi=connectLegacyPresentation({skill:'reading',sourceSlug:'substitute-test-1-k56',getState:()=>state,storage,persist,isBusy:()=>busy||syncing,isReady:()=>layoutReady,onPrepare:()=>prepare(),beforeLeave:async()=>{if(ownerHeld&&state?.phase==='playing'){checkpoint();captureUi();await persist();}},release:()=>{relinquishOwner();},readReview:async receiptId=>(await journal.request('/review',{receiptId},{permit:state.permit})).value});

try{
 content=await fetch('content.json').then(r=>{if(!r.ok)throw Error();return r.json();});const sha=[...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(content))))].map(n=>n.toString(16).padStart(2,'0')).join('');if(content.contentVersion!==CONTENT_VERSION||sha!==CONTENT_HASH)throw Error('CONTENT_MISMATCH');
 const classPicker=$('class'),studentPicker=$('student');
 function fillStudents(label){
  studentPicker.replaceChildren(new Option(label,''));
  for(const s of roster?.students??[])studentPicker.add(new Option(s.name,s.studentRef));
  studentPicker.disabled=!roster?.students.length;
  $('prepare').disabled=true;
 }
 if(state?.permit){
  await acquireOwner();journal.bind(state.identity,state.permit);
  const {classCode,studentRef}=state.identity;
  roster={classCode,students:[{studentRef,name:state.name}]};
  classPicker.replaceChildren(new Option(classCode,classCode));
  fillStudents('Chọn tên của bạn');studentPicker.value=studentRef;
 }else{
  let catalog;
  try{
   ({value:catalog}=await journal.request('/self-enrollment',null,{permit:null,method:'GET'}));
  }catch(error){
   if(error.code!=='NOT_FOUND')throw error;
   const {value:legacy}=await journal.request('/roster?purpose=prepare',null,{permit:null,method:'GET'});
   if(legacy.contentHash!==CONTENT_HASH||legacy.classCode!=='IC2311'||!Array.isArray(legacy.students))throw Error('CONTENT_MISMATCH');
   const directory=await connectLegacyDirectory();
   if(directory.canEnter(legacy.classCode)){
    roster=legacy;classPicker.value=legacy.classCode;
    fillStudents('Chọn tên của bạn');
   }
  }
  if(catalog){
   if(catalog.contentHash!==CONTENT_HASH||!Array.isArray(catalog.classes))throw Error('CONTENT_MISMATCH');
   let latestRosterRequest=0;
   const feedback=createRosterFeedback($('student'),loadRoster,$('identity-status'));
   async function loadRoster(){
   const request=++latestRosterRequest,classCode=classPicker.value;
   roster=null;fillStudents(classCode?'Đang tải danh sách…':'Chọn lớp trước');feedback(classCode?'Đang tải danh sách học viên…':'');
   if(!classCode)return;
   try{
    const {value:members}=await journal.request('/self-enrollment/roster?class='+encodeURIComponent(classCode),null,{permit:null,method:'GET'});
    if(request!==latestRosterRequest)return;
    if(members.classCode!==classCode||!Array.isArray(members.students))throw Error('CONTENT_MISMATCH');
    roster=members;fillStudents('Chọn tên của bạn');
    feedback(members.students.length?'':'Không có học viên đủ điều kiện trong lớp này.');
   }catch{
    if(request!==latestRosterRequest)return;
    fillStudents('Chưa tải được danh sách');feedback('Không tải được danh sách học viên.',true);
   }
   }
   classPicker.addEventListener('change',loadRoster);
   await connectLegacyDirectory({enable:true});
  }
 }
 await renderContent();
 if(state?.phase==='submitted'||state?.phase==='technical_stop'){renderFinished();void checkSealedReceipt();}
 else if(state?.phase==='playing'){
  if(await restoreClock()){ready=true;await nativeAnnotations({content,identity:state.identity,storage,onError:saveFailure,onChange:raw=>{if(ownerHeld&&state?.phase==='playing'){state.annotationRaw=raw;void queueDraft();}}});showExam();await new Promise(requestAnimationFrame);document.querySelectorAll('#readingView .cbt-reading-passage,#readingView .cbt-reading-questions').forEach((e,i)=>e.scrollTop=state.scroll?.[i]||0);journal.emit('attempt_restored',{phase:'playing',elapsedExamMs:state.elapsedMs});if(state.elapsedMs>=DURATION_MS)await seal('deadline');}
 }else if(state?.permit)await prepare();
}catch(e){text('identity-status',e.code==='READING_OWNER_CONFLICT'?'Bài này đang mở ở tab khác. Hãy quay lại tab đó để tiếp tục.':'Chưa tải đủ bài hoặc danh sách học viên. Hãy kết nối mạng và thử tải lại. Dữ liệu đã lưu được giữ nguyên.');journal.emit('startup_failed',{errorCode:e.code||'CONTENT_MISMATCH'});}
