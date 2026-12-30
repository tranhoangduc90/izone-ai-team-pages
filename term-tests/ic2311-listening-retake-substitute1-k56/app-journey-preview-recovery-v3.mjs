import {verifyListeningMapWithRetry} from '../substitute-skill-shared/listening-map-retry-v1.mjs';
import {preparationBudget} from '../substitute-skill-shared/preparation-budget-20261127-v1.mjs';
let preparationFailure;
import {playbackCheckpoint,checkpointPosition,storeRecoveryAudio,readRecoveryAudio} from '../substitute-shared/alias-listening-recovery-v1.mjs?v=listening-recovery-20261125-v2';
import {createVerifiedAliasPreview} from '../substitute-shared/alias-preview-recovery-v3.mjs';
import {connectLegacyDirectory} from '../substitute-skill-shared/class-directory.mjs?v=roster-picker-20261122';
import {createRosterFeedback} from '../substitute-skill-shared/identity-selection-lobby-v1.mjs';
import {connectLegacyPresentation} from '../substitute-skill-shared/legacy-presentation-journey-20261127-v1-lobby-v1.mjs';
import {bindStandaloneListeningReport,requireStandaloneListeningVisible,
 verifyStandaloneListeningPackage,sendStandaloneListeningReport} from '../substitute-shared/standalone-listening-report-v1.mjs';
import {observeRetakeMedia} from '../shared/retake-media-observation-v1.mjs';
import {API,BUILD,AUDIO,CONTENT_VERSION,REVIEW_MS,PRODUCT,SLUG} from './config.mjs?v=20261112-submission-reconciliation';
import {DurableStore} from './storage.mjs';
import {Telemetry} from './telemetry-journal-cloud-v1.mjs?v=sitting-release-20261122';
import {heldMetadata,pendingReview,submissionReview,downloadListeningSeal,activateListeningShell} from './submission-reconciliation-preview-recovery-v3.mjs';
import {beginAudioDownloadStatus} from '../shared/cbt-audio-download-status.mjs?v=20261111-audio-status-v1';
import {LocalPlayer,downloadAudio} from './audio-listening-preview-recovery-v3.mjs';
import {mountNativeListening,nativeLayout,nativeAnnotations} from './native-ui.mjs?v=20261110-continuity-v1';
const $=id=>document.getElementById(id),text=(id,value)=>$(id).textContent=value;
const params=new URLSearchParams(location.search),cohort=params.get('course')==='56';
function show(id,value=true){queueMicrotask(()=>legacyUi?.refresh());$(id).hidden=!value;if(id==='exam'){$('listeningView').hidden=!value;$('identityView').hidden=!value;$('page-shell').classList.toggle('cbt-bootstrap-shell',!value);if(value)$('lobby').hidden=true;}if(id==='finished'&&value)$('lobby').hidden=true;}
const storage=await new DurableStore(cohort?'k56:':'').open().catch(e=>{text('identity-status',e.message);throw e;});
let reportProfile,takeReport,reportSending=false,retryReportAt=0;
let state=await storage.get('current'),preparation=await storage.get('preparation'),busy=false,syncing=false,syncFailures=0,retryAt=0,content,roster,prepared=false,reviewMono=null,presentationReady=false,trialPassed=false,reviewAsset;
if(cohort){document.title='Listening thi lại · Khóa 56';text('roster-note','Chọn lớp và đúng họ tên của bạn. Danh sách chỉ hiện học viên chưa nộp.');$('view-review').href='../ic2311-retake-review/?skill=listening&course=56';}
const tabId=crypto.randomUUID(),audioOwnerId=state?.identity?.audioOwnerId||preparation?.audioOwnerId||crypto.randomUUID();
let releaseOwner,ownerHeld=false,ownerEpoch=0,leavingPage=false,lastSavedAt=state?._savedAt??0,durablePending=state?.pending?.operationId??null;
async function acquireOwner(){
 if(ownerHeld)return;if(!navigator.locks?.request)throw Object.assign(Error(),{code:'BROWSER_OWNER_LOCK_UNAVAILABLE'});
 await new Promise((resolve,reject)=>{
  navigator.locks.request('listening-retake:'+state.identity.attemptId,{ifAvailable:true},async lock=>{
   if(!lock||leavingPage){reject(Object.assign(Error(),{code:'AUDIO_OWNER_CONFLICT'}));return;}
   await new Promise(release=>{
    ownerHeld=true;ownerEpoch++;
    releaseOwner=()=>{ownerHeld=false;ownerEpoch++;releaseOwner=null;release();};
    resolve();
   });
  }).catch(reject);
 });
}
const journal=new Telemetry({tabId,audioOwnerId}),player=new LocalPlayer($('audio'),journal);journal.snapshot=()=>player.snapshot();
const sampleMedia=observeRetakeMedia($('audio'),journal,()=>ownerHeld&&state?.phase==='playing');
const note=message=>{text('notice',message);show('notice');};
const done=id=>$(id).classList.add('done');
async function persist(){
 const operationId=state?.pending?.operationId??null;
 const saved=await storage.put('current',state);globalThis.substituteContinuation?.capture(state,state?.identity?.attemptId);lastSavedAt=Math.max(lastSavedAt,saved._savedAt);
 if(operationId===(state?.pending?.operationId??null))durablePending=operationId;
}
async function flushListeningReport(){
 const report=state?.listeningReport;
 if(!ownerHeld||reportSending||!report||navigator.onLine===false||
    state.interruptionReceipt?.operationId!==report.operationId||Date.now()<retryReportAt)return;
 reportSending=true;
 retryReportAt=Date.now()+15000;
 const epoch=ownerEpoch;
 try{
  const delivery=await sendStandaloneListeningReport({endpoint:API+'/listening-report',report,authorization:state.permit});
  if(epoch!==ownerEpoch||state.listeningReport!==report)return;
  journal.emit('listening_report_delivery',{operationId:report.operationId,outcome:delivery});
  delete state.listeningReport;
  await persist();
 }catch{}finally{reportSending=false;}
}
function snapshot(status=state.phase){return {operationId:crypto.randomUUID(),generation:state.identity.generation,revision:++state.revision,tabId,audioOwnerId,recoveryId:state.recoveryId??null,answers:{...state.answers},status:['submitted','technical_stop'].includes(status)?status:'draft',startedAt:state.startedAt||null,audioEndedAt:state.audioEndedAt||null,sealedAt:status==='submitted'?new Date().toISOString():null,submitReason:state.submitReason||null,playedSeconds:state.eofPlayedSeconds??(resumePending?(resumePosition??0):player.snapshot().playerCurrentTime),reviewElapsedMs:reviewMono===null?0:Math.max(0,performance.now()-reviewMono)};}
function validReceipt(v,p){return v?.ok===true&&v.persisted===true&&v.attemptId===state.identity.attemptId&&v.studentRef===state.identity.studentRef&&v.classCode===state.identity.classCode&&v.generation===state.identity.generation&&v.operationId===p.operationId&&v.revision===p.revision&&v.status===p.status&&typeof v.receiptId==='string';}
async function synchronize(force=false,lookupOnly=false){
 if(!ownerHeld||syncing||!state?.permit||!state.pending||state.pending.operationId!==durablePending||
  (!lookupOnly&&pendingReview(state))||navigator.onLine===false||!force&&performance.now()<retryAt)return;
 syncing=true;
 const epoch=ownerEpoch;
 let pending;
 try{
  while(state.pending?.operationId===durablePending&&state.pending){
   pending=structuredClone(state.pending);
   let r;
   if(pending.status==='submitted'||state.uncertainOperation===pending.operationId){
    r=await journal.request('/operation-status',{operationId:pending.operationId});
    if(epoch!==ownerEpoch)return;
    if(!r.value.persisted){
     if(lookupOnly){
      const review=pendingReview(state);
      if(review&&r.value.operationId===pending.operationId){
       review.held=heldMetadata(r.value.held);
       await persist();
       if(epoch===ownerEpoch)renderFinished();
      }
      return;
     }
     r=null;
    }
   }
   if(!r)r=await journal.request('/snapshot',pending,{operationId:pending.operationId});
   if(epoch!==ownerEpoch)return;
   if(!validReceipt(r.value,pending)){journal.decision(r.requestId,pending.operationId,false,{errorCode:'AUDIO_CONTRACT_MISMATCH',errorOrigin:'controller',reason:'receipt_mismatch',revisionSent:pending.revision,revisionReceived:r.value?.revision??null});throw Object.assign(Error(),{code:'AUDIO_CONTRACT_MISMATCH'});}
   const same=state.pending?.operationId===pending.operationId;
   journal.serverAckedHeardSeconds=r.value.serverAckedHeardSeconds??null;journal.serverAckedAt=r.value.serverNow;
   journal.decision(r.requestId,pending.operationId,same,{revisionSent:pending.revision,revisionReceived:r.value.revision,receiptId:r.value.receiptId,persisted:true,reason:same?'receipt_verified':'newer_local_revision'});
   state.ackedRevision=Math.max(state.ackedRevision||0,pending.revision);state.uncertainOperation=null;
   if(same)state.pending=null;
   const submitted = pending.status === 'submitted' && state.sealed?.operationId === pending.operationId;
   const interruption=pending.status==='technical_stop'&&same;
   const review=state.reconciliation;
   if(submitted){state.receipt=r.value;state.serverConfirmed=true;state.reconciliation=null;}
   if(interruption)state.interruptionReceipt=r.value;
   try { await persist(); }
   catch (error) {
     if (submitted) {
       state.pending = pending;
       state.serverConfirmed = false;
       state.receipt = null;
       state.reconciliation = review;
     }
     if(interruption){state.pending=pending;state.interruptionReceipt=null;}
     throw error;
   }
   if(epoch!==ownerEpoch)return;
   syncFailures=0;text('save-status','Đã lưu lên máy chủ');
   if(interruption)void flushListeningReport();
   if(interruption&&$('technical').open)text('interruption-save-status','Máy chủ đã nhận thông tin gián đoạn.');
   if(submitted||interruption&&state.interruptionConfirmed)renderFinished();
  }
 }catch(e){
  if(epoch!==ownerEpoch||!pending)return;
  state.uncertainOperation=pending.operationId;
  if(state.pending?.operationId!==pending.operationId)journal.emit('operation_superseded',{operationId:pending.operationId,reason:'newer_local_revision',serverOutcome:'unknown'});
  const review=submissionReview(pending,e);
  if(review&&state.pending?.operationId===pending.operationId&&!pendingReview(state)){
   state.reconciliation=review;
   journal.decision(e.requestId,pending.operationId,true,{reason:'submission_needs_review',errorCode:review.code,
    revisionSent:pending.revision,serverOutcome:review.held?'held':undefined,persisted:false,retryable:false});
  }
  retryAt=performance.now()+Math.min(60000,2000*2**Math.min(5,syncFailures++));
  await persist().catch(()=>{});
  if(epoch!==ownerEpoch)return;
  text('save-status',pendingReview(state)?'Đã lưu trên thiết bị · cần đối soát':'Đã lưu trên thiết bị · chờ đồng bộ');
  if(state.phase==='submitted')renderFinished();
 }
 finally{syncing=false;}
}
async function queueDraft(){
 if(!ownerHeld||!state||!['playing','review'].includes(state.phase))return;state.pending=snapshot();
 try{await persist();text('save-status',navigator.onLine?'Đã lưu trên thiết bị':'Mất mạng · đáp án vẫn được lưu trên thiết bị');void synchronize();}
 catch{
  if(!ownerHeld||state.pending?.status!=='draft')return;
  const pending=state.pending,epoch=ownerEpoch;
  note('Không lưu được đáp án trên thiết bị. Hệ thống đang thử lưu lên máy chủ.');
  try{
   const r=await journal.request('/snapshot',pending);
   if(epoch!==ownerEpoch)return;
   if(!validReceipt(r.value,pending))throw Error();
   state.ackedRevision=Math.max(state.ackedRevision||0,r.value.revision);
  }catch{if(epoch===ownerEpoch)note('Chưa lưu được đáp án. Hãy giữ trang mở để thử lưu lại; audio vẫn tiếp tục.');}
 }
}
function reportedByLearner(){
 return state?.phase==='technical_stop' && state.stopReason==='LEARNER_CANNOT_HEAR';
}
function renderFinished(){
 show('identity',false);show('preparation',false);show('exam',false);$('confirm-submit').close();show('finished');
 const review=pendingReview(state);
 show('sync-now',state.phase==='technical_stop'?!state.interruptionReceipt:!state.serverConfirmed);
 text('sync-now',review?'Kiểm tra biên nhận':'Kiểm tra và gửi lại');
 if($('download-sealed'))show('download-sealed',!!state.sealed&&!state.serverConfirmed);
 text('finish-title',state.phase==='technical_stop'?'Cần giảng viên hỗ trợ':state.serverConfirmed?'Đã nộp thành công':review?'Bài làm đã được khóa · cần đối soát':'Bài làm đã được khóa · chờ đồng bộ');
 text('finish-message',state.phase==='technical_stop'?
  'Hãy liên hệ giảng viên sau buổi thi để nhận bài Listening thay thế. '+(state.interruptionReceipt?'Máy chủ đã nhận thông tin gián đoạn.':'Thông tin gián đoạn đã lưu trên thiết bị và sẽ gửi khi có mạng.'):state.serverConfirmed?'Máy chủ đã xác nhận nhận bài Listening. Bạn có thể đóng trang.':'Bài làm đã được lưu trên thiết bị này, chưa được máy chủ xác nhận. Hệ thống sẽ tự gửi khi có kết nối. Hãy giữ trang mở; nếu đã đóng trang, mở lại liên kết này trên cùng thiết bị và trình duyệt khi có mạng. Không xóa dữ liệu trình duyệt trước khi có xác nhận nộp thành công.');
 if(review){
  const stored=review.held?'Máy chủ đã giữ một bản để đối soát. ':'Bản chốt vẫn được giữ trên thiết bị này. ';
  text('finish-message',stored+'Hãy tải bản chốt và liên hệ giảng viên kèm mã đối soát.');
 }
 text('receipt',state.serverConfirmed?'Biên nhận: '+state.receipt.receiptId+' · '+new Date(state.receipt.serverNow).toLocaleString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh'}):review?'Mã đối soát: '+review.operationId:'Mã lượt: '+state.identity.attemptId.slice(0,8));
 show('check-new-attempt',state.phase==='technical_stop');if(state.localPersistFailed)text('finish-message','Bộ nhớ trình duyệt đang gặp lỗi; một phần bài có thể chưa lưu được. Không đóng trang và liên hệ giảng viên ngay để kiểm tra phần đã lưu.');
 if(reportedByLearner()){
  show('check-new-attempt',false);
  text('finish-title','Bài thi Listening đã dừng');
  const status=state.interruptionReceipt?'Máy chủ đã nhận thông tin gián đoạn.':state.localPersistFailed?'Chưa lưu được sự cố. Vui lòng giữ trang này mở và báo ngay cho giám thị.':'Đã lưu trên thiết bị. Hệ thống sẽ tự gửi khi có mạng. Nếu đóng trang, hãy mở lại liên kết trên cùng trình duyệt và thiết bị để đồng bộ.';
  text('finish-message','Vui lòng thông báo ngay cho giám thị để được hướng dẫn làm bài Listening trên nền tảng khác. '+status);
 }
 const link = $('view-review');
 const confirmed = state.phase === 'submitted' && state.serverConfirmed && !state.pending && state.receipt?.receiptId;
 if (link) link.hidden = !confirmed;
 legacyUi?.refresh();
 if (!document.body.dataset.substituteInlineResult && link && confirmed && navigator.onLine && !state.localPersistFailed && new URLSearchParams(location.search).get('result') !== '0') {
   location.replace(link.href);
 }
}
async function presentInterruption(){
 const dialog=$('technical');
 $('ack-interruption').disabled=true;
 $('retry-interruption').hidden=true;
 if(reportedByLearner()){
  if($('notice').textContent.includes('Audio và bài thi vẫn tiếp tục'))show('notice',false);
  dialog.querySelector('h2').textContent='Bài thi Listening đã dừng';
  dialog.querySelector('p').textContent='Vui lòng thông báo ngay cho giám thị để được hướng dẫn làm bài Listening trên nền tảng khác.';
  text('ack-interruption','Tôi đã hiểu');
 }
 if(!dialog.open)dialog.showModal();
 text('interruption-save-status','Đang lưu trạng thái gián đoạn trên thiết bị…');
 try{
  await persist();
  $('ack-interruption').disabled=false;
  text('interruption-save-status',state.interruptionReceipt?'Máy chủ đã nhận thông tin gián đoạn.':'Đã lưu trên thiết bị. Thông tin sẽ được gửi khi có mạng.');
  void synchronize(true);
 }catch{
  text('interruption-save-status',reportedByLearner()?'Chưa lưu được sự cố. Vui lòng giữ trang này mở và báo ngay cho giám thị.':'Chưa lưu được trên thiết bị. Hãy thử lưu lại.');
  $('retry-interruption').hidden=false;
 }
}
async function technicalStop(reason,report){
 if(!state||['submitted','technical_stop'].includes(state.phase))return;
 const learner=reason==='LEARNER_CANNOT_HEAR';
 state.phase='technical_stop';
 player.finish('technical_stop',reason,{stopAudio:learner});
 state.pending=snapshot('technical_stop');
 if(learner&&report){
  state.pending.stopReason=reason;
  state.listeningReport={...report,operationId:state.pending.operationId};
 }
 state.stopReason=reason;state.interruptionConfirmed=false;
 $('listeningView').inert=true;
 journal.emit('technical_stop',{reason,operationId:state.pending.operationId,audioAfter:player.snapshot()});
 await presentInterruption();
}
async function cacheReviewAudio() {
 if (!reviewAsset || !globalThis.caches) return;
 const key = new URL('../ic2311-retake-review/verified-audio-' + reviewAsset.hash + '.mp3', location.href);
 try {
   const cache = await caches.open('ic2311-retake-review-audio-v1');
   await cache.put(key, new Response(reviewAsset.blob));
 } catch {}
}
async function seal(reason,{reconcile=true}={}){
 if(!ownerHeld||!['playing','review'].includes(state?.phase)||busy)return;busy=true;
 try{state.submitReason=reason;state.phase='submitted';state.sealed=snapshot('submitted');state.pending=structuredClone(state.sealed);player.finish('submitted',reason,{stopAudio:reason==='manual'});$('listeningView').inert=true;await persist();void cacheReviewAudio();journal.emit('submission_sealed',{operationId:state.sealed.operationId,revisionSent:state.sealed.revision,submitReason:reason});renderFinished();player.clear();if(reconcile)void synchronize(true);return true;}
 catch{note('Chưa lưu được bài đã khóa trên thiết bị. Giữ trang mở và liên hệ giảng viên ngay.');$('confirm-submit').close();show('finished');text('finish-message','Chưa xác nhận lưu được bài trên thiết bị. Không đóng trang; hãy liên hệ giảng viên.');}
 finally{busy=false;}
}
async function renderContent(){
 reportProfile=await verifyStandaloneListeningPackage(content,content.sourceSlug);
 if(reportProfile.sha256!==AUDIO.hash)throw Object.assign(Error(),{code:'AUDIO_HASH_MISMATCH'});
 const uiState=await storage.get('ui:'+state?.identity?.attemptId)||{flags:{listening:{}},activeSection:{listening:0},fontSize:{listening:100}};
 mountNativeListening({content,answers:state?.answers,grid:$('listeningQuestions'),form:$('listeningView'),heading:$('exam-heading'),uiState,onUiState:value=>{if(state?.identity)void storage.put('ui:'+state.identity.attemptId,value).catch(()=>note('Chưa lưu được đánh dấu/cỡ chữ trên thiết bị. Đáp án được lưu riêng.'));}});
 $('listeningView').addEventListener('submit',event=>event.preventDefault());$('listeningView').addEventListener('input',event=>{const n=event.target.dataset.question;if(!n||!['playing','review'].includes(state.phase))return;state.answers[n]=event.target.value;void queueDraft();});
 await nativeLayout(content.controls);presentationReady=true;legacyUi.refresh();$('prepare').disabled=!presentationReady||!$('student').value;text('identity-status','');
}
async function loadContent(){
 const key='content:'+CONTENT_VERSION;
 const cached=await storage.get(key);
 if(cached?.contentVersion===CONTENT_VERSION&&cached.sourceSlug==='substitute-test-1-k56'&&cached.controls?.length===40)
  return cached;
 const response=await fetch('content.json?v='+CONTENT_VERSION);
 if(!response.ok)throw Error('CONTENT_UNAVAILABLE');
 const value=await response.json();
 if(value.contentVersion!==CONTENT_VERSION||value.sourceSlug!=='substitute-test-1-k56'||value.listening.sections.length!==4||
  value.controls.length!==40||new Set(value.controls.map(c=>c.number)).size!==40||
  value.controls.some(c=>!Number.isInteger(c.number)||c.number<1||c.number>40))throw Error('CONTENT_CONTRACT_MISMATCH');
 await storage.put(key,value);
 return value;
}
async function restoreReview(){
 content=await loadContent();
 await renderContent();
 const ended=Date.parse(state.audioEndedAt);
 if(!Number.isFinite(ended))throw Error('REVIEW_TIME_UNAVAILABLE');
 const reviewElapsedMs=Math.min(REVIEW_MS,Math.max(0,Date.now()-ended));
 reviewMono=performance.now()-reviewElapsedMs;
 journal.emit('audio_review_restored',{phase:'review',reason:'eof_anchor_retained',elapsedMs:reviewElapsedMs,
  timeoutMs:REVIEW_MS,positionAfter:state.eofPlayedSeconds??AUDIO.seconds});
 state.eofPlayedSeconds??=AUDIO.seconds;
 show('preparation',false);show('exam');text('learner',state.learnerName||'Lượt đã xác nhận');
 $('audio-problem').disabled=true;
 await nativeAnnotations({content,identity:state.identity,storage,onError:()=>{}});
}
async function prepareOfflineShell(){
 if(!('serviceWorker' in navigator)||!globalThis.caches)return false;
 let timer;
 try{
  return await Promise.race([new Promise(resolve=>{timer=setTimeout(()=>resolve(false),6000);}), (async()=>{
   const worker=await activateListeningShell('./offline-sw-preview-recovery-v3.js');
   if(!worker)return false;
   const urls=[new URL("../substitute-skill-shared/listening-map-retry-v1.mjs",location.href).href,
    new URL("../shared/listening-required-images-v1.mjs",location.href).href,...performance.getEntriesByType('resource').map(entry=>entry.name),
    ...Array.from(document.querySelectorAll('script[src],link[href],img[src]'),element=>element.src||element.href)];
   const {port1,port2}=new MessageChannel();
   try{return await new Promise(resolve=>{
    port1.onmessage=event=>resolve(event.data?.ok===true);
    worker.postMessage({type:'PREPARE_LISTENING_SHELL',urls},[port2]);
   });}finally{port1.close();}
  })()]);
 }catch{return false;}finally{clearTimeout(timer);}
}
const managedAssignmentClasses=({known:new Map(),has(code){return this.known.get(code)===true;},async check(code){
    if(!/^IC\d{3,8}$/.test(String(code)))return false;
    if(this.known.has(code))return this.has(code);
    const {assignmentClient}=await import('../substitute-assignment-full/assignment-browser-journey-v2.mjs?v=preparation-recovery-20261125');
    const result=await assignmentClient('https://ducizone.ddns.net/substitute-teacher-api/assignments/v1/')('student/entry',{query:{testId:"substitute-test-1-k56-listening-makeup",classCode:code}});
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
  assignmentEntry=createStudentEntry({requirePrepared:true,api:assignmentClient('https://ducizone.ddns.net/substitute-teacher-api/assignments/v1/'),testId:"substitute-test-1-k56-listening-makeup",target,
    enabledForClass:code=>managedAssignmentClasses.has(code)});
 }
 if(assignmentEntry.session({classCode,studentRef}))return false;
 return assignmentEntry.select({classCode,studentRef,onReady:async()=>{
   if(($('student').value||state?.identity?.studentRef)!==studentRef)throw Error('ASSIGNMENT_SELECTION_CHANGED');
   await prepare();
   if(preparationFailure)throw preparationFailure;
   return prepared;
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
async function prepare(retry=false){
 if(!state?.permit&&await legacyUi.restoreSelected())return;
 if(state?.permit&&state.phase==='prepared'&&await assignmentWait(state.identity.classCode,state.identity.studentRef))return;
 if(busy||!presentationReady||(!$('student').value&&!state?.permit))return;busy=true;$('prepare').disabled=true;$('class').disabled=true;show('preparation');show('retry-preparation',false);
 const audioStatus=beginAudioDownloadStatus($('prepare-status'),$('download'),{retry,preparing:true});
 const budget=preparationBudget(),wait=value=>budget.wait(value);preparationFailure=null;
 try{
  done('check-content');done('check-storage');
  if(!state?.permit){const studentRef=$('student').value,student=roster.students.find(item=>item.studentRef===studentRef),classCode=$('class').value;
   if(!student||!classCode||roster.classCode!==classCode)throw Error('ROSTER_SELECTION_MISMATCH');
   if(await assignmentWait(classCode,studentRef))return;
   if(preparation?.studentRef!==studentRef)preparation={studentRef,audioOwnerId,operationId:crypto.randomUUID()};await wait(storage.put('preparation',preparation));const operationId=preparation.operationId;
   const r=await wait(journal.request(cohort?'/self-enrollment/prepare':'/prepare',{classCode,studentRef,audioOwnerId,tabId,operationId},{permit:null,operationId,assignmentSession:lookupAssignmentSession(classCode,studentRef)}));
   if(r.value.identity.contentVersion!==CONTENT_VERSION||r.value.identity.audioHash!==AUDIO.hash||r.value.identity.studentRef!==studentRef||r.value.identity.classCode!==classCode)throw Error('PREPARE_CONTRACT_MISMATCH');
   state={permit:r.value.permit,identity:r.value.identity,learnerName:student.name,revision:r.value.revision,answers:Object.fromEntries(Array.from({length:40},(_,i)=>[i+1,''])),phase:'prepared',pending:null,serverConfirmed:false};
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
     
     state.startedMono=performance.now();
     state.audioEndedAt=saved?.audioEndedAt??latest.snapshot?.audioEndedAt;
     if(state.audioEndedAt){
       state.phase='review';state.eofPlayedSeconds=saved?.eofPlayedSeconds??AUDIO.seconds;
     }else{
       const position=saved?.playbackCheckpoint?.position??latest.snapshot?.playedSeconds;
       if(!Number.isFinite(position))throw Error('AUDIO_CHECKPOINT_MISSING');
       state.playbackCheckpoint=playbackCheckpoint(state.identity,AUDIO.hash,position,AUDIO.seconds);
     }
     await persist();prepared=true;
     if(state.phase==='review')await restoreReview();else await restorePlayback();
     return;
     
   }
   await wait(persist());
  }
  await wait(acquireOwner());if(!journal.permit)journal.bind(state.identity,state.permit);done('check-permit');$('student').disabled=true;
  const shellPreparation=prepareOfflineShell();
  const downloadedAt=performance.now();
  const asset=await wait(downloadAudio({journal,retry,signal:budget.signal,onProgress:(loaded,total)=>audioStatus.progress({loaded,total}),onPhase:audioStatus.phase}));
  audioStatus.phase('Đang chuẩn bị trình phát…');
  reviewAsset=asset;
  const verifiedAt=performance.now();
  done('check-audio');await wait(storeRecoveryAudio(SLUG,asset).catch(()=>{}));
  await wait(player.attach(asset));
  takeReport??=bindStandaloneListeningReport({profile:reportProfile,audio:$('audio'),form:$('listeningView'),
   host:$('exam-heading'),button:$('audio-problem'),active:()=>ownerHeld&&!busy&&state?.phase==='playing',
   assetHash:AUDIO.hash,observe:(action,detail)=>{
    // The shared player consumes clicks during reading gaps. A standalone manual stop still ends this attempt.
    if(detail.classification==='planned_silence' && !resumePending)void technicalStop('LEARNER_CANNOT_HEAR');
    journal.emit('listening_report_classified',{positionAfter:detail.positionAfter,outcome:detail.classification,
     reason:detail.classificationReason,gapId:detail.gapId,remainingSeconds:detail.remainingSeconds});
   }});
  journal.emit('listening_question_package_verified',{sampleCount:40});
  journal.emit('app_ready',{phase:'player_ready',elapsedMs:performance.now()-verifiedAt,
   totalElapsedMs:performance.now()-downloadedAt,audioAfter:player.snapshot()});await wait(document.fonts.ready);if([...document.querySelectorAll('link[data-native-style]')].some(link=>!link.sheet))throw Object.assign(Error(),{code:'NATIVE_STYLE_UNAVAILABLE'});await wait(nativeAnnotations({content,identity:state.identity,storage,onError:()=>note('Chưa lưu được Highlight/Note. Đáp án vẫn được lưu riêng; hãy giữ trang mở.')}));done('check-player');
  audioStatus.phase('Đang kiểm tra khả năng làm bài khi mất mạng…');
  await wait(shellPreparation);const shellReady=await wait(prepareOfflineShell());if(!shellReady)throw Object.assign(Error(),{code:'CACHE_INCOMPLETE'});
  journal.emit('app_ready',{phase:shellReady?'offline_shell_ready':'offline_shell_partial'});
  prepared=true;$('trial').dataset.ready='true';$('preview').disabled=false;$('download-step').dataset.state='complete';$('preview-step').dataset.state='active';show('trial');audioStatus.finish('Sẵn sàng trên thiết bị. Nếu mất mạng từ bây giờ, bạn vẫn nghe thử, bắt đầu và làm hết bài được.',{ready:true});journal.emit('app_ready',{phase:'ready',audioAfter:player.snapshot()});
 }catch(e){if(e?.code==='ASSIGNMENT_PREPARATION_TIMEOUT'){preparationFailure=e;$('start').disabled=true;prepared=false;$('preview').disabled=true;}
  if(e.code==='ALREADY_SUBMITTED'){
   audioStatus.finish('Bài này đã được nộp. ');
   const link=document.createElement('a');
   link.href='../ic2311-retake-review/?skill=listening&view=by-name';
   link.textContent='Xem kết quả';
   if(!cohort)$('prepare-status').append(link);
   document.dispatchEvent(new Event('retake-already-submitted'));
   return;
  }
  audioStatus.finish('Chưa chuẩn bị được bài thi ('+(e.code==='ASSIGNMENT_PREPARATION_TIMEOUT'?'quá 10 giây':e.code||'PREPARATION_FAILED')+'). Bạn chưa nên bắt đầu. Hãy thử lại; nếu vẫn lỗi, liên hệ giảng viên để được tổ chức thi lại.');show('retry-preparation');}
 finally{budget.close();busy=false;if(cohort&&!state?.permit)$('class').disabled=false;$('prepare').disabled=prepared||!presentationReady||!$('student').value;}
}
$('student').addEventListener('change',()=>{$('prepare').disabled=busy||!presentationReady||!$('student').value;});$('prepare').onclick=()=>prepare();$('retry-preparation').onclick=()=>prepare(true);
const verifiedPreview=createVerifiedAliasPreview({
 official:$('audio'),startButton:$('start'),journal,
 onReady:()=>{
  if(!prepared)return;
  trialPassed=true;$('start').disabled=false;
  window.IZONE_CBT_AUDIO_START_LABEL($('start'),true);
  text('preview-status','Phát bình thường. Nếu nghe rõ và sẵn sàng, nhấn Bắt đầu thi Listening.');
  $('start-step').dataset.state='active';$('preview-step').dataset.state='complete';
 },
 onStopped:(reason,qualified)=>{
  if(reason==='preview_error')$('preview').textContent='Thử lại nghe thử';
  if(!qualified&&['preview_limit','preview_end','preview_error'].includes(reason))
   text('preview-status','Chưa nghe đủ 10 giây ở tốc độ 1×. Hãy bấm Nghe thử lại.');
 }
});
$('preview').onclick=async()=>{
 if(!prepared||busy)return;busy=true;$('preview').disabled=true;trialPassed=false;$('start').disabled=true;
 window.IZONE_CBT_AUDIO_START_LABEL($('start'));
 text('preview-status','Đang kiểm tra phát âm thanh…');
 try{$('preview').textContent='Nghe lại 30 giây đầu';await verifiedPreview.start();}
 catch{ text('preview-status','Chưa phát được âm thanh. Hãy thử nghe lại trước khi bắt đầu.'); }
 finally{busy=false;$('preview').disabled=false;}
};
for(const id of ['volume','exam-volume'])$(id).oninput=()=>{const v=Number($(id).value);player.setVolume(v);verifiedPreview.setVolume(v);$('volume').value=v;$('exam-volume').value=v;};
$('start').onclick=async()=>{
 if(busy||!prepared||!trialPassed)return;busy=true;$('start').disabled=true;
 try{
 verifiedPreview.stop('official_start');
 const officialStart=await confirmAssignmentStart();
 show('preparation',false);show('exam');
 requireStandaloneListeningVisible($('listeningView'));
 journal.emit('listening_question_view_opened',{sampleCount:40});
 state.phase='playing';state.playbackCheckpoint=playbackCheckpoint(state.identity,AUDIO.hash,0,AUDIO.seconds);state.startedAt=officialStart??new Date().toISOString();state.startedMono=performance.now();
 state.learnerName=roster.students.find(s=>s.studentRef===state.identity.studentRef)?.name??state.learnerName;text('classLabel',state.identity.classCode);await persist();
 await player.start();text('learner',state.learnerName);text('phase-label','Đang nghe');
 journal.emit('official_player_started',{phase:'playing',elapsedMs:performance.now()-state.startedMono,audioAfter:player.snapshot()});await queueDraft();}
 catch(e){show('exam',false);show('preparation');state.phase='prepared';state.startedAt=null;await persist().catch(()=>{});
 text('preview-status','Chưa bắt đầu được audio ('+(e.code||'PLAY_FAILED')+'). Nhấn Bắt đầu để thử lại.');$('start').disabled=false;}
 finally{busy=false;}
};
let resumePending=false, resumePosition, playSample;
function saveCheckpoint(){
 const audio=$('audio');
 if(!ownerHeld||state?.phase!=='playing'||resumePending||audio.paused||audio.seeking||audio.playbackRate!==1)return;
 const position=audio.currentTime,now=performance.now(),prior=playSample;
 playSample={position,now};
 if(!prior||position<=prior.position||position-prior.position>(now-prior.now)/1000+.15)return;
 const current=playbackCheckpoint(state.identity,AUDIO.hash,position,AUDIO.seconds);
 if(!current||state.playbackCheckpoint?.position>position)return;
 if(position-(state.playbackCheckpoint?.position??0)<.75)return;
 state.playbackCheckpoint=current;
 void persist().catch(()=>note('Chưa lưu được mốc nghe. Hãy giữ trang mở.'));
}
$('audio').addEventListener('timeupdate',saveCheckpoint);
for(const name of ['pause','seeking','waiting','ratechange'])$('audio').addEventListener(name,()=>{playSample=undefined;});
async function restorePlayback({mounted=false}={}){
 resumePending=true;playSample=undefined;
 if(!mounted){
  content=await loadContent();
  await renderContent();
  await nativeAnnotations({content,identity:state.identity,storage,onError:()=>{}});
 }
 show('preparation',false);show('exam');
 text('learner',state.learnerName||'Lượt đã xác nhận');
 text('phase-label','Listening tạm dừng');
 show('alias-resume');
 $('audio-problem').disabled=true;
 $('alias-resume').disabled=true;
 resumePosition=checkpointPosition(state.playbackCheckpoint,state.identity,AUDIO);
 if(resumePosition===undefined){
  note('Bài làm được giữ. Chưa có mốc nghe đủ tin cậy để phát tiếp. Hãy liên hệ giảng viên.');
  return;
 }
 try{
  if(!mounted||!$('audio').currentSrc.startsWith('blob:')){
   let asset=await readRecoveryAudio(SLUG,AUDIO);
   if(!asset&&navigator.onLine){
    asset=await downloadAudio({journal,onProgress:()=>{}});
    await storeRecoveryAudio(SLUG,asset).catch(()=>{});
   }
   if(!asset)throw Error('AUDIO_RECOVERY_CACHE_UNAVAILABLE');
   await player.attach(asset);
   reviewAsset=asset;
  }
  $('alias-resume').disabled=false;
  note('Đã giữ câu trả lời và mốc nghe. Bấm Nghe tiếp để tiếp tục đúng lượt.');
 }catch{
  note('Đã giữ bài và mốc nghe. Hãy kết nối mạng, rồi tải lại để chuẩn bị đúng tệp audio.');
 }
}
$('alias-resume').onclick=async()=>{
 if(!ownerHeld||busy||!resumePending||resumePosition===undefined)return;
 busy=true;$('alias-resume').disabled=true;
 try{
  await player.start(resumePosition);
  if(!ownerHeld)return;
  resumePending=false;
  show('alias-resume',false);show('notice',false);
  $('audio-problem').disabled=false;
  text('phase-label','Đang nghe');
 }catch{note('Audio chưa tiến ổn định. Bài được giữ. Hãy bấm Nghe tiếp để thử lại.');}
 finally{busy=false;$('alias-resume').disabled=false;}
};
const departureDialog=$('alias-departure-confirm');
$('alias-controlled-reload').onclick=()=>{
 if(ownerHeld&&!busy&&['playing','review'].includes(state?.phase))departureDialog.showModal();
};
$('alias-departure-stay').onclick=()=>departureDialog.close();
$('alias-departure-apply').onclick=async()=>{
 departureDialog.close();
 if(await seal('manual',{reconcile:false})){
  await synchronize(true);
  location.reload();
 }
};

player.onEnded=async()=>{if(state?.phase!=='playing')return;state.phase='review';state.audioEndedAt=new Date().toISOString();state.eofPlayedSeconds=player.snapshot().playerCurrentTime;reviewMono=performance.now();journal.emit('audio_natural_ended',{phase:'review',audioAfter:player.snapshot()});$('audio-problem').disabled=true;
 const pending=queueDraft();
 journal.emit('audio_review_started',{phase:'review',reason:'natural_eof',timeoutMs:REVIEW_MS,
  operationId:state.pending?.operationId,positionAfter:state.eofPlayedSeconds,audioAfter:player.snapshot()});
 await pending;};
player.onFault=reason=>{journal.emit('audio_media_event',{reason,audioAfter:player.snapshot()});};
$('audio-problem').onclick=()=>{if(state?.phase==='playing'&&!resumePending&&!busy)void technicalStop('LEARNER_CANNOT_HEAR',takeReport?.());};
$('technical').addEventListener('cancel',event=>event.preventDefault());
$('retry-interruption').onclick=()=>void presentInterruption();
$('ack-interruption').onclick=async()=>{
 if(state?.phase!=='technical_stop')return;
 state.interruptionConfirmed=true;
 try{await persist();$('technical').close();renderFinished();}
 catch{state.interruptionConfirmed=false;await presentInterruption();}
};
$('submit').onclick=()=>{if(!['playing','review'].includes(state?.phase))return;const empty=Object.values(state.answers).filter(v=>!v.trim()).length;text('confirm-text','Bạn còn '+empty+' câu chưa trả lời.'+(state.phase==='playing'?' Nộp bây giờ sẽ kết thúc phần nghe.':''));$('confirm-submit').showModal();};
$('cancel-submit').onclick=()=>$('confirm-submit').close();$('accept-submit').onclick=()=>{$('confirm-submit').close();void seal('manual');};$('confirm-submit').addEventListener('click',e=>{if(e.target===$('confirm-submit'))$('confirm-submit').close();});
$('sync-now').onclick=async()=>{
 if(!ownerHeld)return;
 retryAt=0;
 const button=$('sync-now');button.disabled=true;
 try{if(state?.pending&&state.pending.operationId!==durablePending)await persist();await synchronize(true,!!pendingReview(state));}
 catch{note('Chưa lưu được trên thiết bị. Hãy giữ trang mở và thử lại.');}
 finally{button.disabled=false;}
};
$('download-sealed')?.addEventListener('click',()=>{
 if(!ownerHeld||state?.serverConfirmed||!state?.sealed)return;
 downloadListeningSeal(state,PRODUCT,SLUG,CONTENT_VERSION);
 journal.emit('submission_backup_download_requested',{operationId:state.sealed.operationId,revisionSent:state.sealed.revision});
});
$('check-new-attempt').onclick=async()=>{
 if(busy||state?.phase!=='technical_stop')return;busy=true;
 try{if(!state.replacementPreparation)state.replacementPreparation={operationId:crypto.randomUUID(),audioOwnerId:crypto.randomUUID()};await persist();const {operationId,audioOwnerId:owner}=state.replacementPreparation;const r=await journal.request(cohort?'/self-enrollment/replacement':'/prepare',{classCode:state.identity.classCode,studentRef:state.identity.studentRef,operationId,tabId,audioOwnerId:owner},{permit:cohort?state.permit:null,operationId});if(r.value.identity.generation<=state.identity.generation||r.value.identity.contentVersion!==CONTENT_VERSION||r.value.identity.audioHash!==AUDIO.hash||r.value.identity.studentRef!==state.identity.studentRef||r.value.identity.classCode!==state.identity.classCode)throw Error('NEW_GENERATION_REQUIRED');await storage.put('attempt:'+state.identity.attemptId,state);state={permit:r.value.permit,identity:r.value.identity,learnerName:state.learnerName,revision:r.value.revision,answers:Object.fromEntries(Array.from({length:40},(_,i)=>[i+1,''])),phase:'prepared',pending:null,serverConfirmed:false};await persist();location.reload();}catch{note('Chưa có lượt mới được xác nhận. Hãy giữ bài hiện tại và liên hệ giảng viên; hệ thống không tự reset lượt thi.');}finally{busy=false;}
};
addEventListener('offline',()=>{if(['playing','review'].includes(state?.phase))note('Bạn đang mất kết nối. Audio và bài thi vẫn tiếp tục. Đáp án đang được lưu trên thiết bị này.');});
addEventListener('online',()=>{retryAt=0;retryReportAt=0;void synchronize(true);void flushListeningReport();});
addEventListener('pagehide',()=>{
 verifiedPreview.stop('pagehide');
 leavingPage=true;
 if(ownerHeld&&state&&['playing','review','technical_hold'].includes(state.phase)){
  saveCheckpoint();if(state.phase==='playing')player.suspend();
  state.departed=true;void persist().catch(()=>{});journal.emit('page_departed',{phase:state.phase,audioAfter:player.snapshot()});
 }
 releaseOwner?.();
});
addEventListener('pageshow',event=>{
 leavingPage=false;
 if(!event.persisted||(!state?.pending&&!['playing','review','technical_hold'].includes(state?.phase)))return;
 void acquireOwner().then(async()=>{
  const saved=await storage.get('current');
  if(saved?.identity?.attemptId!==state.identity.attemptId||saved?._savedAt>lastSavedAt){
   releaseOwner?.();location.reload();return;
  }
  if(['submitted','technical_stop'].includes(state.phase))return synchronize(true,!!pendingReview(state));
  if(state.phase==='review'){
   reviewMono=performance.now()-Math.min(REVIEW_MS,Math.max(0,Date.now()-Date.parse(state.audioEndedAt)));
  }else{
   journal.emit('audio_restore_exam_observed',{reason:'bfcache_reload_during_audio',audioAfter:player.snapshot()});
   return restorePlayback({mounted:true});
  }
 }).catch(()=>note('Lượt thi đang mở ở tab khác. Hãy quay lại đúng tab.'));
});
setInterval(()=>{sampleMedia();if(ownerHeld&&state?.phase==='review'&&reviewMono!==null){const left=Math.max(0,REVIEW_MS-(performance.now()-reviewMono));text('phase-label','Rà đáp án · '+Math.ceil(left/60000)+' phút');if(left<=0)void seal('review_deadline');}if(state?.pending)void synchronize();if(state?.listeningReport)void flushListeningReport();},1000);
const legacyUi=connectLegacyPresentation({skill:'listening',sourceSlug:'substitute-test-1-k56',getState:()=>state,storage,persist,isBusy:()=>busy||syncing,isReady:()=>presentationReady,onPrepare:()=>prepare(),beforeLeave:async()=>{if(ownerHeld&&state?.phase==='playing'){saveCheckpoint();player.suspend();await persist();}},release:()=>{ownerEpoch++;ownerHeld=false;releaseOwner?.();},readReview:async receiptId=>(await journal.request('/review',{receiptId},{permit:state.permit})).value});

try{
 if(state?.permit){if(state.pending||state.listeningReport||!['submitted','technical_stop'].includes(state.phase))await acquireOwner();journal.bind(state.identity,state.permit);if(state.phase==='technical_stop'&&state.interruptionConfirmed===false)await presentInterruption();
 else if(['submitted','technical_stop'].includes(state.phase)){renderFinished();void synchronize(true,!!pendingReview(state));}
 else if(state.phase==='review')await restoreReview();
 else if(state.phase==='playing'){
  journal.emit('audio_restore_exam_observed',{reason:'reload_during_audio',audioAfter:player.snapshot()});
  await restorePlayback();
 }}
 if(!state||state.phase==='prepared'){
  if(![...document.styleSheets].some(sheet=>sheet.href?.includes('/native-upgrades.css')))throw Error('STYLESHEET_UNAVAILABLE');
  const results=await Promise.all([loadContent(),cohort?(state?null:journal.request('/self-enrollment',null,{permit:null,method:'GET'})):journal.request('/roster?purpose=prepare',null,{permit:null,method:'GET'})]);content=results[0];
  roster=cohort?{classCode:state?.identity?.classCode,students:state?[{...state.identity,name:state.learnerName}]:[]}:results[1].value;
  if(!cohort&&(roster.classCode!=='IC2311'||roster.contentVersion!==CONTENT_VERSION))throw Error('CONTENT_CONTRACT_MISMATCH');
  await verifyListeningMapWithRetry('assets/kinney-hotel-plan.png', $('identity-status'),
   result => journal.emit('audio_observed',{reason:'question_image_verification',imageResult:result}));
  function fillPicker(label='Chọn tên của bạn'){const select=$('student');select.replaceChildren(new Option(label,''));for(const s of roster.students)select.add(new Option(s.name,s.studentRef));select.disabled=!roster.students.length;select.dispatchEvent(new Event('change'));}
  if(!state&&!cohort){
   const directory=await connectLegacyDirectory();
   if(directory.canEnter('IC2311'))$('class').value='IC2311';
   else roster={...roster,students:[]};
  }
  fillPicker();await renderContent();
  if(cohort&&!state){
   const {value}=results[1];if(value.contentVersion!==CONTENT_VERSION||!Array.isArray(value.classes))throw Error('CONTENT_CONTRACT_MISMATCH');
   const classPicker=$('class');
   fillPicker('Chọn lớp trước');
   let rosterRequest=0;
   const feedback=createRosterFeedback($('student'),loadRoster,$('identity-status'));
   async function loadRoster(){
    const token=++rosterRequest,classCode=classPicker.value;roster={students:[]};
    fillPicker(classCode?'Đang tải danh sách…':'Chọn lớp trước');feedback(classCode?'Đang tải danh sách học viên…':'');
    if(!classCode)return;
    try{const {value:members}=await journal.request('/self-enrollment/roster?class='+encodeURIComponent(classCode),null,{permit:null,method:'GET'});
     if(token!==rosterRequest)return;
     if(members.classCode!==classCode||!Array.isArray(members.students))throw Error('ROSTER_SCOPE_MISMATCH');
     roster=members;fillPicker();
     feedback(members.students.length?'':'Không có học viên đủ điều kiện trong lớp này.');
    }catch{if(token===rosterRequest){fillPicker('Chưa tải được danh sách');feedback('Không tải được danh sách học viên.',true);}}
   }
   classPicker.addEventListener('change',loadRoster);
   await connectLegacyDirectory({enable:true});
  }else if(!roster.students.length)text('identity-status','Hiện không còn học viên trong danh sách vào thi. Nếu bạn cần hỗ trợ, hãy liên hệ giảng viên.');
  if(state?.phase==='prepared'){$('class').replaceChildren(new Option(state.identity.classCode,state.identity.classCode));$('student').value=state.identity.studentRef;void prepare();}
 }
}catch(e){if(e.code==='AUDIO_OWNER_CONFLICT'){show('identity',false);note('Bài Listening đang mở ở tab khác. Hãy quay lại tab đó để tiếp tục; trang này không thay đổi bài đang làm.');}else text('identity-status','Chưa tải được nội dung hoặc danh sách học viên. Hãy kết nối mạng và tải lại trước khi bắt đầu.');}

if(!cohort)void import('../ic2311-retake-review/student-review-entry.mjs?v=1')
  .then(({attachStudentReview})=>attachStudentReview({api:API,skill:'listening'})).catch(()=>{});
