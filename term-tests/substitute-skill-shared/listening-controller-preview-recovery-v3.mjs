import {preparationBudget} from './preparation-budget-20261127-v1.mjs';
let preparationFailure;
import {loadClassDirectory} from './class-directory.mjs?v=roster-picker-20261122';
import {bindIdentitySelection,restorePreparedSelection,bindClosedLobbyRestore} from './identity-selection-lobby-v1.mjs';
import {verifyStandaloneListeningPackage,requireStandaloneListeningVisible,bindStandaloneListeningReport,sendStandaloneListeningReport} from '../substitute-shared/standalone-listening-report-v1.mjs';
import {nativeVisibility,updateNativeShell,audioProgress} from './native-shell.mjs?v=20261118-parity12-v1';
import {portalStatus} from './portal-status.mjs';
import {DurableStore,PREFIX} from './storage.mjs';
import {prepareWritingOffline as prepareOffline} from './offline-preview-recovery-v3.mjs';
import {createAudioTools} from './audio-departure-preview-recovery-v3.mjs';
const $=id=>document.getElementById(id),text=(id,v)=>{const e=$(id);e.textContent=v;if(id==='notice')e.hidden=!v;},show=(id,v=true)=>nativeVisibility(id,v);
const testId=document.body.dataset.test,skill=document.body.dataset.skill,isListening=skill==='listening',REAL_API='https://ducizone.ddns.net/substitute-teacher-api/skill-makeup/v1/tests/'+testId;
let state,storage,content,native,player,busy=false,syncing=false,ownerHeld=false,releaseOwner,epoch=0,baseNow=Date.now(),baseMono=performance.now(),saveTimer,mounted=false,trialPassed=false;
let playbackStarted=false,stallReported=false,eofInFlight=false,eofNeedsSave=false,sealedNeedsSave=false;
const build='substitute-skill-listening-departure-preview-v1';
let takeReport, nextReportAt=0,resumePosition;
const earlyObservations=[];
const earlySubmissions=[];
let submissionJournal,submissionJournalLoading=false;
function emitSubmission(action,fields={}) {
 const identity=state?.identity;
 if(!identity||identity.classCode==='DEMO')return;
 if(submissionJournal){submissionJournal.emit(action,fields);return;}
 if(earlySubmissions.length<24)earlySubmissions.push([identity,action,fields]);
 if(submissionJournalLoading)return;
 submissionJournalLoading=true;
 void import('./submission-journal-v1-journal-cloud-v1.mjs').then(({createSubmissionJournal})=>{
  submissionJournal=createSubmissionJournal({endpoint:REAL_API,build:'substitute-skill-rw-journal-v1',
   getIdentity:()=>state?.identity?.classCode==='DEMO'?null:state?.identity,section:'reading'});
  for(const [owner,event,data] of earlySubmissions.splice(0)){
   if(owner.attemptId===state?.identity?.attemptId&&owner.generation===state.identity.generation)
    submissionJournal.emit(event,data);
  }
 }).catch(()=>{earlySubmissions.length=0;}).finally(()=>{submissionJournalLoading=false;});
}

const quietJournal={emit(action,data){if(!isListening){emitSubmission(action,data);return;}if(isListening&&state?.identity&&state.identity.classCode!=='DEMO'&&earlyObservations.length<16)earlyObservations.push([state.identity,action,data]);}};
let observation=quietJournal, journalLoading=false;
function listenJournal(){
 if(!isListening||!state?.identity||state.identity.classCode==='DEMO'||journalLoading||observation!==quietJournal)return;
 journalLoading=true;
 observation.emit('owner_acquired');
 void import('./listening-journal-report-v1-journal-cloud-v1.mjs').then(({createListeningJournal})=>{
  observation=createListeningJournal({endpoint:REAL_API,build,getIdentity:()=>state?.identity?.classCode!=='DEMO'?state?.identity:undefined,getMedia:()=>player?.snapshot()});
  for(const [identity,action,data] of earlyObservations.splice(0)){
   if(identity.attemptId===state?.identity?.attemptId&&identity.generation===state.identity.generation)observation.emit(action,data);
  }
 }).catch(()=>{earlyObservations.length=0;}).finally(()=>{journalLoading=false;});
}

function audioEvidence(event, data={}){
 const observations=state.audioObservations||=[];
 observations.push({event,at:Date.now(),build,positionMs:Math.round((player?.snapshot().playerCurrentTime||0)*1000),...data});
 if(observations.length>24)observations.shift();
 observation.emit(event,{...data,mediaReason:data.cause,audioEndedAtMs:state.audioEndedAt,deadlineAtMs:state.deadlineAt});
}
function setWaitingForAudio(waiting){
 $('listening-clock').closest('[role=timer]').hidden=!state.audioEndedAt;const viewport=$('questions');$('objective-form').inert=waiting&&!viewport;if(viewport)viewport.inert=waiting;$(skill+'View').classList.toggle('awaiting-audio',waiting);
 $('submit').disabled=!ownerHeld||state?.phase!=='draft'||!!state.sealed;if(state.audioEndedAt)text('official-audio-status','Đã kết thúc audio · đang rà soát bài.');
}
function saveAudioCheckpoint(){
 if(!playbackStarted||!player||state?.phase!=='draft'||state.audioEndedAt||state.sealed)return;
 const sample=player.snapshot();
 if(sample.playbackRate===1&&sample.verifiedAudioSha256===content.audio.hash&&
    sample.lastAdvancedPosition>=0&&sample.lastAdvancedPosition<content.audio.seconds)
  state.audioCheckpoint={hash:content.audio.hash,position:sample.lastAdvancedPosition};
}
const audioCacheKey=()=>new URL('./verified-audio-'+content.audio.hash,location.href).href;
async function verifiedAudio(downloadAudio,options){
 const cache=await caches.open('substitute-skill-audio:'+testId).catch(()=>null);
 if(cache){
  const reply=await cache.match(audioCacheKey()).catch(()=>null);
  if(reply?.ok){
   const bytes=await reply.arrayBuffer();
   const hash=[...new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))].map(byte=>byte.toString(16).padStart(2,'0')).join('');
   if(bytes.byteLength===content.audio.bytes&&hash===content.audio.hash)
    return {blob:new Blob([bytes],{type:'audio/mpeg'}),hash,size:bytes.byteLength};
  }
 }
 options.signal?.throwIfAborted();const asset=await downloadAudio(options);options.signal?.throwIfAborted();
 if(cache)await cache.put(audioCacheKey(),new Response(asset.blob)).catch(()=>{});
 return asset;
}
function disposeListening(){
 player?.dispose();
 player=null;
 playbackStarted=false;
}
async function mountPlayer(profile,budget){
 const wait=value=>budget?budget.wait(value):Promise.resolve(value);
 const journal={emit:(action,data)=>observation.emit(action,data)};
 const {downloadAudio,LocalPlayer}=createAudioTools(content.audio);
 const asset=await wait(verifiedAudio(downloadAudio,{journal,onProgress:audioProgress,signal:budget?.signal}));
 if(!ownerHeld||state?.sealed||!['prepared','draft'].includes(state?.phase))return;
 player=new LocalPlayer($('official-audio'),journal);
 player.onFault=code=>void stop('learner_report',code);
 player.onEnded=()=>void ended();
 await wait(player.attach(asset));
 takeReport=bindStandaloneListeningReport({profile,audio:$('official-audio'),form:$(skill+'View'),host:$('exam-heading'),
  button:$('cannot-hear'),active:()=>ownerHeld&&state?.phase==='draft'&&!state.audioEndedAt&&!state.sealed&&playbackStarted,
  assetHash:content.audio.hash,observe:(action,fields)=>{
   if(directStopEnabled && fields.classification==='planned_silence')reportSoundProblem();
   observation.emit(action,fields);
  }});
 player.setVolume(state.audioVolume??Number($('volume').value));
}
async function recoverListeningDraft(){
 setWaitingForAudio(true);
 await display();
 setWaitingForAudio(true);
 if(!ownerHeld||state?.phase!=='draft'||state.sealed)return;
 show('cannot-hear');
 const start=$('start-audio');
 show('start-audio');
 start.textContent='Nghe tiếp';
 start.disabled=true;
 const checkpoint=state.audioCheckpoint;
 if(!checkpoint||checkpoint.hash!==content.audio.hash||!Number.isFinite(checkpoint.position)||
    checkpoint.position<0||checkpoint.position>=content.audio.seconds){
  text('official-audio-status','Đã giữ nháp. Chưa xác minh được mốc nghe, hãy liên hệ giảng viên.');
  return;
 }
 resumePosition=checkpoint.position;
 const profile=await verifyStandaloneListeningPackage(content,content.sourceSlug);
 if(profile.sha256!==content.audio.hash)throw Error('AUDIO_HASH_MISMATCH');
 await mountPlayer(profile);
 if(!ownerHeld||state?.phase!=='draft'||state.sealed||!player)return;
 start.disabled=false;
 text('official-audio-status','Đã giữ nháp. Bấm Nghe tiếp để tiếp tục tại mốc đã lưu.');
}
function displayPlaybackRetry(){
 $('start-audio').hidden=false;
 $('start-audio').disabled=false;
 text('local-status','Trình duyệt yêu cầu bấm Phát audio. Câu trả lời sẽ mở khi audio chạy.');text('official-audio-status','Bấm Phát audio để tiếp tục. Câu trả lời mở khi audio chạy.');
}
async function playOfficial(){
 const start=$('start-audio');
 start.disabled=true;
 try{
  requireStandaloneListeningVisible($(skill+'View'));
  const activePlayer=player;
  await activePlayer.start(resumePosition);
  if(!ownerHeld||state.phase!=='draft'||state.sealed){
   activePlayer.dispose();
   return;
  }
  playbackStarted=true;
  resumePosition=undefined;
  saveAudioCheckpoint();
  start.hidden=true;
  setWaitingForAudio(false);
  text('local-status','Audio đang phát.');
  audioEvidence('playback_started');
  void persist().catch(fail);
 }catch(error){
  if(!ownerHeld||state.phase!=='draft')return;
  if(resumePosition!==undefined){
   show('start-audio');
   start.disabled=false;
   text('official-audio-status','Chưa xác minh audio đã phát tiếp. Hãy bấm Nghe tiếp để thử lại.');
   return;
  }
  if(error.code==='PLAY_NOT_ALLOWED'){
   audioEvidence('playback_waiting_for_gesture',{code:error.code});
   displayPlaybackRetry();
   void persist().catch(fail);
   return;
  }
  await stop('learner_report',error.code||'PLAY_FAILED');
 }
}
async function confirmAudioEnd(){
 if(eofInFlight||eofNeedsSave||!ownerHeld||state?.phase!=='draft'||!state.audioEndedAt||state.lastServer?.audioEndedAt)return;
 eofInFlight=true;
 const e=epoch,id=state.identity.attemptId;
 try{
  const v=await api('audio-ended',{...state.identity,audioEndedAt:state.audioEndedAt});
  if(!current(e,id)||state.phase!=='draft')return;
  anchor(v);state.deadlineAt=v.deadlineAt;state.lastServer=v;
  audioEvidence('eof_confirmed');
  await persist();
 }catch(error){if(current(e,id)&&state.phase==='draft'){observation.emit('eof_request_failed',{code:error.code,http:error.status,audioEndedAtMs:state.audioEndedAt,deadlineAtMs:state.deadlineAt});fail(error);}}
 finally{eofInFlight=false;}
}
async function saveAudioEnd(){
 if(!eofNeedsSave||!ownerHeld||state.phase!=='draft')return;
 const e=epoch,id=state.identity.attemptId;
 try{await persist();}
 catch(error){if(current(e,id)&&state.phase==='draft'){observation.emit('eof_local_save_failed',{code:error.code,audioEndedAtMs:state.audioEndedAt,deadlineAtMs:state.deadlineAt});fail(error);}return;}
 if(!current(e,id)||!eofNeedsSave||state.phase!=='draft')return;
 eofNeedsSave=false;
 observation.emit('eof_local_saved',{audioEndedAtMs:state.audioEndedAt,deadlineAtMs:state.deadlineAt,persisted:true});
 setWaitingForAudio(false);
 show('cannot-hear',false);
 text('notice','');
 tick();
 void confirmAudioEnd();
}
function fail(e){text('notice',({CLASS_NOT_ELIGIBLE:'Lớp này chưa được cấp quyền dự thi bài này. Hãy liên hệ giảng viên.',CLASS_DIRECTORY_UNAVAILABLE:'Chưa tải được toàn bộ danh sách lớp. Hãy thử lại khi có mạng.',OWNER_BUSY:'Bài đang mở ở tab khác. Hãy quay lại tab đó.',SKILL_GENERATION_STALE:'Giảng viên đã cấp lại lượt. Bản cũ được giữ để đối soát.',ALREADY_SUBMITTED:'Bạn đã nộp bài này. Hãy liên hệ giảng viên nếu cần hỗ trợ.',ATTEMPT_ALREADY_ACTIVE:'Bạn đang có một lượt thi. Hãy dùng trình duyệt đang làm hoặc nhờ giảng viên cấp lại.',SKILL_TEST_UNAVAILABLE:'Bài chưa mở hoặc đang tạm đóng.',SKILL_INTAKE_CLOSED:'Bài đang tạm đóng nhận lượt mới. Hãy liên hệ giảng viên.',LOCAL_PERSIST_FAILED:'Không lưu được trên thiết bị. Giữ nguyên trang và liên hệ giảng viên.'}[e.code]||'Chưa hoàn tất kết nối. Bài trên thiết bị vẫn được giữ; hãy thử lại khi có mạng.'));if(e.code==='SKILL_GENERATION_STALE'){freeze();show('replace-attempt');}}
const managedAssignmentClasses=({known:new Map(),has(code){return this.known.get(code)===true;},async check(code){
    if(!/^IC\d{3,8}$/.test(String(code)))return false;
    if(this.known.has(code))return this.has(code);
    const {assignmentClient}=await import('../substitute-assignment-full/assignment-browser-journey-v2.mjs?v=preparation-recovery-20261125');
    const result=await assignmentClient('https://ducizone.ddns.net/substitute-teacher-api/assignments/v1/')('student/entry',{query:{testId:testId,classCode:code}});
    if(typeof result.managed!=='boolean')throw Error('ASSIGNMENT_SCOPE_UNAVAILABLE');
    this.known.set(code,result.managed);return result.managed;
  }});
let assignmentEntry;
let assignmentSessionHeaders=()=>({});
async function checkAssignmentEntry(studentRef){
 restorePreparedSelection(state,$('class'),$('student'));
 const classCode=$('class').value;
 if(state?.startedAt||state?.sealed)return false;
 if(!(managedAssignmentClasses.check?await managedAssignmentClasses.check(classCode):managedAssignmentClasses.has(classCode)))return false;
 if(!assignmentEntry){
  const [{createStudentEntry,assignmentSessionHeaders:forSession},{assignmentClient}]=await Promise.all([
    import('../substitute-assignment-full/assignment-student-entry-journey-v2.mjs?v=preparation-recovery-20261125'),import('../substitute-assignment-full/assignment-browser-journey-v2.mjs?v=preparation-recovery-20261125')]);
  assignmentSessionHeaders=forSession;
  const target=document.createElement('div');target.className='assignment-entry';$('student').parentElement.after(target);
  assignmentEntry=createStudentEntry({requirePrepared:true,api:assignmentClient('https://ducizone.ddns.net/substitute-teacher-api/assignments/v1/'),testId,target,
    enabledForClass:code=>managedAssignmentClasses.has(code)});
 }
 const identity={classCode,studentRef};
 if(assignmentEntry.session(identity))return false;
 return assignmentEntry.select({...identity,onReady:async()=>{
  if($('class').value!==classCode||$('student').value!==studentRef)throw Error('ASSIGNMENT_SELECTION_CHANGED');
  await prepare();
  if(preparationFailure)throw preparationFailure;
  return isListening ? !$('preview').disabled : !$('start').disabled;
 }});
}
async function api(action,body,method='POST',keepalive=false){const r=await fetch(((state?.identity?.classCode||state?.classCode||$('class').value)==='DEMO'?REAL_API.replace('/v1/tests/','/v1/demo/tests/'):REAL_API)+'/'+action,{method,cache:'no-store',credentials:'omit',headers:method==='POST'?{'Content-Type':'application/json',
      ...(['prepare','start'].includes(action)?assignmentSessionHeaders(assignmentEntry?.session({
        classCode:body?.classCode||state?.classCode||$('class').value,
        studentRef:body?.studentRef||state?.studentRef||$('student').value})):{} )}:{},...(method==='POST'?{body:JSON.stringify(body)}:{}),keepalive,signal:AbortSignal.timeout(12000)}),v=await r.json();if(!r.ok)throw Object.assign(Error(),{code:v.code,status:r.status});return v;}
async function own(){if(ownerHeld)return;if(!navigator.locks)throw Object.assign(Error(),{code:'OWNER_BUSY'});await new Promise((resolve,reject)=>navigator.locks.request('substitute-skill:'+testId,{ifAvailable:true},async lock=>{if(!lock)return reject(Object.assign(Error(),{code:'OWNER_BUSY'}));ownerHeld=true;resolve();await new Promise(r=>releaseOwner=r);}).catch(reject));}

const personKey=(c,r)=>testId+':person:'+encodeURIComponent(c)+':'+encodeURIComponent(r);
async function retainPerson(){if(state?.prepareOperation)await storage.put(personKey(state.identity?.classCode||state.classCode,state.identity?.studentRef||state.studentRef),structuredClone(state));}
async function restorePerson(c,r,budget){const pending=storage.get(personKey(c,r));const saved=await (budget?budget.wait(pending):pending);if(saved?.prepareOperation){state=saved;content=saved.content;}}
async function leaveCurrent({reset=false,abandon=false}={}){
 epoch++;clearTimeout(saveTimer);freeze();disposeListening();
 if(abandon){await storage.put(testId+':history:'+(state.identity?.attemptId||state.prepareOperation),structuredClone(state));await storage.put(personKey(state.identity?.classCode||state.classCode,state.identity?.studentRef||state.studentRef),{});}else if(!reset)await retainPerson();
 const saved=state;state={};
 if(reset){await storage.put(personKey('DEMO',saved?.identity?.studentRef||saved?.studentRef||'demo'),{});}
 await storage.put(testId,{});ownerHeld=false;releaseOwner?.();if(reset)localStorage.setItem('substitute-skill-demo-reset:'+testId,JSON.stringify({attemptId:saved?.identity?.attemptId,nonce:crypto.randomUUID()}));
 const url=new URL(location.href);if(reset)url.searchParams.set('class','DEMO');else url.searchParams.delete('class');location.replace(url.href);
}

const persist=()=>{if(!ownerHeld)throw Object.assign(Error(),{code:'OWNER_BUSY'});state.savedAt=Date.now();globalThis.substituteContinuation?.capture(state,state.identity?.attemptId);return storage.put(testId,state);};
const current=(e,id)=>ownerHeld&&epoch===e&&state?.identity?.attemptId===id;
const now=()=>Math.max(baseNow+performance.now()-baseMono,state?.lastTime||0);
const anchor=v=>{baseNow=v.serverNow;baseMono=performance.now();};
function payload(){return {...state.identity,revision:state.revision,capturedAt:Math.min(now(),state.deadlineAt??Infinity),snapshot:{answers:structuredClone(state.answers||{})}};}
function freeze(){if($('objective-form'))$('objective-form').inert=true;$('submit').disabled=true;}
function portal(v){text('portal-status',portalStatus(v));}
const directStopEnabled=isListening && ['substitute-test-2-k56-listening-makeup','substitute-test-2-k67-listening-makeup'].includes(testId);
let stopStorageError=false;
function reportSoundProblem(){
  if(!directStopEnabled)return $('confirm-stop').showModal();
  if(!ownerHeld||state?.phase!=='draft'||state.audioEndedAt||state.sealed)return;
  state.manualAudioStop=true;state.reportedAt=now();
  void stop('learner_report','learner_report',takeReport?.());
}
function manualStop(){
 return directStopEnabled && state?.phase==='technical_stop' && state.manualAudioStop===true;
}
function showManualStop(){
 show('lobby',false);show('exam',false);show('result-ready',false);show('finished',false);
 updateNativeShell(state,content,state.lastServer||{},()=>persist());
 show('result-ready',false);show('finished',false);show('replace-attempt',false);
 let panel=$('listening-stop-summary');
 if(!panel){
  panel=document.createElement('section');
  panel.id='listening-stop-summary';panel.className='panel transition-card';
  panel.innerHTML='<h2>Bài thi Listening đã dừng</h2><p>Vui lòng thông báo ngay cho giám thị để được hướng dẫn làm bài Listening trên nền tảng khác.</p><p id="stop-save-state" role="status"></p><button type="button" id="ack-listening-stop" class="button button-primary">Tôi đã hiểu</button>';
  $('finished').after(panel);
  $('ack-listening-stop').onclick=async()=>{
   if(!manualStop()||!ownerHeld)return;
   const button=$('ack-listening-stop');
   button.disabled=true;
   if(!stopStorageError)state.stopAcknowledged=true;
   try{
    await persist();stopStorageError=false;showManualStop();void sync();
   }catch{
    state.stopAcknowledged=false;stopStorageError=true;showManualStop();
   }finally{button.disabled=false;}
  };
 }
 const sent=!state.stopPending && state.lastServer?.status==='technical_stop';
 text('stop-save-state',stopStorageError?'Chưa lưu được sự cố. Vui lòng giữ trang này mở và báo ngay cho giám thị.':sent?'Máy chủ đã nhận thông tin gián đoạn.':'Đã lưu trên thiết bị. Hệ thống sẽ tự gửi khi có mạng. Nếu đóng trang, hãy mở lại liên kết trên cùng trình duyệt và thiết bị để đồng bộ.');
 text('ack-listening-stop',stopStorageError?'Thử lưu lại':'Tôi đã hiểu');
 show('ack-listening-stop',stopStorageError||!state.stopAcknowledged);
 panel.hidden=false;
}
function finish(v=state.lastServer||{}){
 if(manualStop()){showManualStop();return;}
 if($('listening-stop-summary'))show('listening-stop-summary',false);
$('confirm-submit').close();show('lobby',false);show('exam',false);show('finished');show('change-person',!!v.receipt);text('receipt',v.receipt?'Mã biên nhận: '+v.receipt.receiptId:state.phase==='technical_stop'?'Gián đoạn kỹ thuật · chưa thu bài để chấm.':'Bản nộp đã lưu trên thiết bị · đang chờ biên nhận');text('grading-status',state.phase==='technical_stop'?'Bài và nhật ký gián đoạn được giữ. Hãy liên hệ giảng viên để được cấp lại; không ghi điểm 0.':v.receipt?'Đã nhận và chấm bài.':'Chưa xác nhận máy chủ đã nhận. Hãy giữ trang hoặc mở lại trên thiết bị này.');portal(v);if(v.result)text('score',(isListening?'Listening':'Reading')+': '+v.result.score+' / '+v.result.max+' · Band '+v.result.band);updateNativeShell(state,content,v,()=>persist());}

async function check(){if(!ownerHeld||!state?.identity||busy||syncing)return;const e=epoch,id=state.identity.attemptId;try{const v=await api('status',state.identity);if(!current(e,id))return;anchor(v);state.lastServer=v;if(v.receipt){if(state.sealed&&state.sealed.operationId!==v.receipt.operationId)throw Error('RECEIPT_CONFLICT');state.phase='submitted';state.sealed=null;await persist();if(current(e,id))finish(v);}else if(state.phase==='technical_stop')await sync();}catch(error){if(current(e,id))fail(error);}}
async function sync(){if(!ownerHeld||busy||syncing||!state?.identity)return;syncing=true;const e=epoch,id=state.identity.attemptId;try{
 if(state.stopPending){
  if(manualStop() && state.pending){
   const pending=structuredClone(state.pending);
   await api('snapshot',pending);
   if(!current(e,id)||!manualStop())return;
   state.pending=null;
  }
  const v=await api('interrupt',{...state.identity,reason:state.stopPending});
  if(!current(e,id))return;
  state.lastServer=v;state.stopPending=null;
  try{await persist();stopStorageError=false;}
  catch(error){if(!manualStop())throw error;stopStorageError=true;}
  finish(v);
 }
 else if(state.sealed){
  if(sealedNeedsSave){
   try{await persist();}catch(error){observation.emit('seal_save_failed',{operationId:state.sealed?.operationId,code:error.code});throw error;}
   if(!current(e,id))return;
   sealedNeedsSave=false;
   if(isListening){player?.finish('submitted',state.sealed.automatic?'deadline':'manual',{stopAudio:true});disposeListening();}
   observation.emit('seal_saved',{operationId:state.sealed?.operationId,persisted:true,revision:state.sealed?.revision});
   text('notice','');
   finish({...state.lastServer,receipt:null});
  }
  const operationId=state.sealed.operationId;
  observation.emit('receipt_lookup',{operationId});
  let v=await api('receipt',state.identity);
  if(!current(e,id))return;
  if(!v.receipt){
   observation.emit('receipt_missing',{operationId});
   observation.emit('submit_requested',{operationId});
   try{v=await api('submit',state.sealed);}
   catch(error){if(current(e,id))observation.emit('submit_failed',{operationId,code:error.code,http:error.status});throw error;}
  }
  if(!current(e,id))return;
  if(v.receipt?.operationId!==operationId)throw Error('RECEIPT_CONFLICT');
  observation.emit('receipt_observed',{operationId,receiptId:v.receipt.receiptId});
  state.lastServer=v;state.phase='submitted';state.sealed=null;await persist();if(current(e,id))finish(v);}
 else if(state.phase==='draft'&&state.pending){const pending=structuredClone(state.pending);await api('snapshot',pending);if(!current(e,id))return;if(state.pending?.revision===pending.revision)state.pending=null;await persist();text('local-status','Đã lưu trên hệ thống');}
 if(current(e,id)&&state.listeningReport&&state.phase==='technical_stop'&&state.lastServer?.status==='technical_stop'
    &&!state.stopPending&&Date.now()>=nextReportAt){
  const report=state.listeningReport;
  nextReportAt=Date.now()+15000;
  try{
   const status=await sendStandaloneListeningReport({endpoint:REAL_API+'/listening-report',proof:state.identity,report});
   if(current(e,id)&&state.listeningReport===report){
    delete state.listeningReport;
    observation.emit('manual_report_delivery',{reportVersion:1,deliveryStatus:status,operationId:report.operationId});
    await persist();
   }
  }catch{}
 }
 }catch(error){
  if(current(e,id)){
   text('local-status',sealedNeedsSave?'Đang chờ lưu bản chốt trên thiết bị':'Đã lưu trên thiết bị · chờ kết nối');
   fail(error);
  }
 }finally{syncing=false;}
}
async function changed(){if(!ownerHeld||state.phase!=='draft'||state.sealed)return;if(state.deadlineAt&&now()>=state.deadlineAt)return seal(true);state.revision++;state.lastTime=now();state.pending=payload();try{await persist();text('local-status','Đã lưu trên thiết bị');clearTimeout(saveTimer);saveTimer=setTimeout(sync,700);}catch(e){freeze();fail(e);}}
let mounting;
async function mount(){if(mounted)return;if(mounting)return mounting;const mountEpoch=epoch,mountId=state?.identity?.attemptId;const current=()=>{if(epoch!==mountEpoch||state?.identity?.attemptId!==mountId)throw Error('ASSIGNMENT_SELECTION_CHANGED');};mounting=(async()=>{const module=await import('./native-'+skill+'.mjs');current();native=module;const ui=state.ui??={flags:{[skill]:{}},activeSection:{[skill]:0},fontSize:{[skill]:100}};native[isListening?'mountNativeListening':'mountNativeReading']({content,answers:state.answers,grid:$(skill+'Questions'),form:$(skill+'View'),heading:$('exam-heading').closest('.section-heading'),uiState:ui,onUiState:value=>{state.ui=structuredClone(value);void persist().catch(fail);}});await native.nativeLayout(content.controls,content.sourceSlug);current();for(const f of document.querySelectorAll('[data-question]')){f.value=state.answers?.[f.dataset.question]||'';f.dispatchEvent(new Event('input',{bubbles:true}));}await native.nativeAnnotations({content,identity:state.identity,storage,onError:fail});current();$(skill+'View').addEventListener('submit',e=>e.preventDefault());$(skill+'View').addEventListener('input',e=>{const n=e.target.dataset.question;if(n&&state.phase==='draft'){state.answers[n]=e.target.value;void changed();}});mounted=true;})();try{return await mounting;}finally{mounting=null;}}
async function display(){show('lobby',false);show('finished',false);show('exam');text('learner',state.name+' · '+state.identity.classCode);await mount();updateNativeShell(state,content,undefined,()=>persist());tick();}
function tick(){
 if(!ownerHeld||state?.phase!=='draft'||state.sealed||eofNeedsSave)return;
 if(isListening&&!state.audioEndedAt){
  const audio=player?.snapshot();
  if(!playbackStarted){
   text('listening-clock','Chờ phát audio');
   return;
  }
  saveAudioCheckpoint();
  const heard=Math.floor(audio.playerCurrentTime);
  text('listening-clock','Đang nghe · '+Math.floor(heard/60)+':'+String(heard%60).padStart(2,'0'));
  if(audio.lastAdvanceAgeMs>15000&&!stallReported){
   stallReported=true;
   audioEvidence('playback_not_advancing',{ageMs:Math.round(audio.lastAdvanceAgeMs)});
   text('local-status','Audio chưa tiến. Nếu không nghe được, bấm Tôi không nghe được.');
   void persist().catch(fail);
  }else if(audio.lastAdvanceAgeMs<=15000&&stallReported){
   stallReported=false;
   audioEvidence('playback_advanced');
   text('local-status','Audio đang phát.');
   void persist().catch(fail);
  }
  return;
 }
 const left=Math.max(0,state.deadlineAt-now()),s=Math.ceil(left/1000);
 text(skill+'-clock',(isListening?'Điền đáp án · ':'')+(isListening?String(Math.floor(s/60)).padStart(2,'0'):Math.floor(s/60))+':'+String(s%60).padStart(2,'0'));if(isListening)$('listening-clock').setAttribute('aria-label','Còn '+s+' giây để điền đáp án Listening');
 if(!left)void seal(true);
}
async function ended(){
 if(state.phase!=='draft'||state.audioEndedAt||state.sealed)return;
 eofNeedsSave=true;
 state.audioEndedAt=Math.max(now(),state.startedAt+content.audio.seconds*1000);
 state.deadlineAt=state.audioEndedAt+content.reviewMs;
 audioEvidence('media_eof');
 freeze();
 show('cannot-hear',false);
 await saveAudioEnd();
}
async function stop(reason,cause=reason,report){if(!ownerHeld||state?.phase!=='draft'||state.audioEndedAt||state.sealed)return;
 if(report&&reason==='learner_report'&&state.identity.classCode!=='DEMO')state.listeningReport=report;
audioEvidence('technical_stop',{cause,nativeReason:reason});state.phase='technical_stop';state.stopPending=reason;clearTimeout(saveTimer);player?.finish('technical_stop',reason,{stopAudio:true});disposeListening();freeze();
 try{await persist();finish();void sync();}
 catch(e){
  if(!manualStop()){fail(e);return;}
  stopStorageError=true;showManualStop();void sync();
 }}
async function seal(automatic=false,confirmedDeparture=false){
 if(busy||!ownerHeld||state.phase!=='draft'||state.sealed||isListening&&automatic&&(!state.audioEndedAt||eofNeedsSave))return;
 const priorRevision=state.revision,priorPending=state.pending;
 const departureEpoch=epoch,departureAttempt=state.identity.attemptId;
 state.revision++;
 state.sealed={...payload(),operationId:crypto.randomUUID(),automatic,confirmedEarlySubmit:!automatic,...isListening&&state.audioEndedAt?{audioEndedAt:state.audioEndedAt}:{}};
 observation.emit('seal_created',{operationId:state.sealed.operationId,revision:state.revision,automatic,
  deadlineAtMs:state.deadlineAt,deadlineAt:state.deadlineAt,
  ...!isListening&&{answeredCount:Object.values(state.answers).filter(Boolean).length}});
 state.pending=null;
 sealedNeedsSave=true;
 freeze();
 if(!confirmedDeparture){void sync();return;}
 const operationId=state.sealed.operationId;
 await sync();
 if(!current(departureEpoch,departureAttempt))return false;
 if(state.lastServer?.receipt?.operationId===operationId)return true;
 if(state.sealed?.operationId!==operationId)return false;
 if(!sealedNeedsSave)return true;
 state.sealed=null;
 state.revision=priorRevision;
 state.pending=priorPending;
 sealedNeedsSave=false;
 $('objective-form').inert=false;
 setWaitingForAudio(!playbackStarted&&!state.audioEndedAt);
 return false;
}
async function prepare(){if(busy)return;busy=true;let budget=(!state?.startedAt&&!state?.sealed&&state?.phase!=='submitted')?preparationBudget():null;preparationFailure=null;const wait=value=>budget?budget.wait(value):Promise.resolve(value);try{const selected=roster.find(r=>r.studentRef===$('student').value)||state?.prepareOperation&&{name:state.name,studentRef:state.studentRef};if(!selected)return;if(!state?.prepareOperation)await restorePerson($('class').value,selected.studentRef,budget);if(state?.startedAt||state?.sealed||state?.phase==='submitted'){budget?.close();budget=null;}if(await checkAssignmentEntry(selected.studentRef))return;listenJournal();if(state?.sealed||state?.phase==='submitted'){finish();busy=false;await sync();await check();return;}state??={prepareOperation:crypto.randomUUID(),classCode:$('class').value,studentRef:selected.studentRef,name:selected.name};await wait(persist());const v=state.identity?await wait(api('status',state.identity)):await wait(api('prepare',{classCode:state.classCode,studentRef:state.studentRef,operationId:state.prepareOperation}));if(v.status!=='prepared'){budget?.close();budget=null;}state.identity=v.identity;
 const transferred=globalThis.substituteContinuation?.read(v.identity.attemptId);
 if(transferred && v.status==='draft'){
   if(transferred.audioCheckpoint)state.audioCheckpoint=transferred.audioCheckpoint;
   if(transferred.answers && transferred.revision>=v.revision)state.answers=transferred.answers;
 }
 if(!isListening)observation.emit('owner_acquired');listenJournal();state.phase=v.status;state.revision=Math.max(state.revision||0,v.revision);state.lastServer=v;state.startedAt=v.startedAt;state.deadlineAt=v.deadlineAt;state.audioEndedAt=v.audioEndedAt;await wait(persist());if(v.status==='technical_stop'){finish(v);return;}content=await wait(api('content',state.identity));if(content.testId!==testId||content.skill!==skill||content.contentHash!==state.identity.contentHash)throw Error('CONTENT_CONFLICT');if(!isListening)observation.emit('content_verified');state.content=content;state.answers??={};await wait(persist());anchor(v);if(v.status==='submitted'){finish(v);return;}if(v.status==='draft'){if(!Object.keys(state.answers).length&&v.snapshot?.answers)state.answers=structuredClone(v.snapshot.answers);if(isListening&&!v.audioEndedAt)await recoverListeningDraft();else{await display();tick();}return;}text('prepare-status','Đang tải audio và lưu giao diện để phục hồi…');
 const offlinePending=wait(prepareOffline({signal:budget?.signal}));
 const audioPending=(async()=>{
  const profile=await wait(verifyStandaloneListeningPackage(content,content.sourceSlug));
  if(content.audio.hash!==profile.sha256)throw Error('Audio không khớp gói đề đã xác minh.');
  await wait(mount());
  observation.emit('question_package_verified',{reportVersion:1,parts:4,fields:40});
  listenJournal();
  await wait(mountPlayer(profile,budget));
 })();
 const [offline]=await Promise.all([offlinePending,audioPending]);
 state.offlineBuild=offline.build;await wait(persist());
 if(offline.updated){disposeListening();location.reload();return;}
 show('identity-form',false);show('ready');
 if(isListening){
  text('prepare-status','Đã kiểm tra audio. Nghe thử 10 giây rồi xác nhận nghe rõ.');$('preview').disabled=false;$('preview').textContent='Nghe thử 10 giây';$('volume').disabled=false;show('retry-audio',false);text('bootstrapPreviewStatus','Sẵn sàng nghe thử.');}
 else{text('prepare-status','Đã sẵn sàng · '+content.durationMinutes+' phút · '+content.controls.length+' câu');$('start').disabled=false;}
 }catch(e){budget?.cancel();if(state?.phase==='prepared')disposeListening();if(e?.code==='ASSIGNMENT_PREPARATION_TIMEOUT'){preparationFailure=e;$('start').disabled=true;if($('preview'))$('preview').disabled=true;text('prepare-status','Chưa chuẩn bị xong sau 10 giây. Hãy thử lại cùng lượt.');disposeListening();}if(isListening&&state?.phase==='prepared')show('retry-audio');fail(e);if(preparationFailure)text('prepare-status','Chưa chuẩn bị xong sau 10 giây. Hãy thử lại cùng lượt.');}finally{budget?.close();busy=false;updateNativeShell(state,content,undefined,()=>persist());}}
async function start(){
 if(managedAssignmentClasses.has(state?.identity?.classCode)&&!state?.startedAt&&
   (navigator.onLine===false||!assignmentEntry?.canStart(state.identity))){
  text('notice','Chưa xác nhận quyền bắt đầu. Kiểm tra trạng thái Giao bài và kết nối mạng.');return;
 }
 if(busy||isListening&&(!trialPassed||!$('heard').checked))return;
 if(isListening)player?.stopPreview('start');
 busy=true;
 try{
  observation.emit('start_requested');
  const v=await api('start',{...state.identity,...isListening?{audioHash:content.audio.hash}:{}});
  observation.emit('start_confirmed',isListening?{}:{startedAt:v.startedAt,deadlineAt:v.deadlineAt});
  anchor(v);state.phase=v.status;state.startedAt=v.startedAt;state.deadlineAt=v.deadlineAt;state.lastServer=v;
  await persist();
  if(isListening)setWaitingForAudio(true);
  await display();
  if(isListening){
   setWaitingForAudio(true);
   requireStandaloneListeningVisible($(skill+'View'));
   observation.emit('question_view_opened',{reportVersion:1,parts:4,fields:40});
   show('cannot-hear');
   await playOfficial();
  }else $('submit').disabled=false;
 }catch(error){observation.emit('start_failed',{code:error.code,http:error.status});fail(error);}
 finally{busy=false;if(state?.stopPending)void sync();}
}
let roster=[],classDirectory;
async function classes(){classDirectory=await loadClassDirectory(testId,$('class'));text('prepare-status','Chọn lớp, họ tên và xác nhận đúng người trước khi làm bài.');const hinted=new URL(location.href).searchParams.get('class');if(hinted&&[...$('class').options].some(o=>o.value===hinted)){$('class').value=hinted;$('class').dispatchEvent(new Event('change'));}}
bindIdentitySelection({loadRoster:async code=>{classDirectory?.requireEligible(code);return (await api('roster?class='+encodeURIComponent(code),null,'GET')).students;},onRoster:rows=>{roster=rows;},onConfirm:prepare,isBusy:()=>busy});
$('start').onclick=start;
$('submit').onclick=()=>{if(!ownerHeld||state?.phase!=='draft'||state.sealed)return;const empty=content.controls.length-Object.values(state.answers||{}).filter(v=>String(v).trim()).length;$('confirm-submit').querySelector('p').textContent='Bạn còn '+empty+' câu chưa trả lời.'+(isListening&&!state.audioEndedAt?' Xác nhận nộp sẽ kết thúc audio.':'')+' Bài sẽ được khóa sau khi nộp.';$('confirm-submit').showModal();};$('accept-submit').onclick=()=>{$('confirm-submit').close();void seal();};$('cancel-submit').onclick=()=>$('confirm-submit').close();$('check-result').onclick=()=>void check();$('retry-send').onclick=()=>void sync();
if(document.body.hasAttribute('data-controlled-departure')){
 let departurePending=false,departureApproved=false;
 const canDepart=()=>ownerHeld&&state?.phase==='draft'&&!state.sealed;
 window.addEventListener('beforeunload',event=>{
  if(!canDepart()||departureApproved)return;
  event.preventDefault();
  event.returnValue=true;
 });
 for(const [action,label] of [['reload','Tải lại trang'],['leave','Rời trang']]){
  const button=document.createElement('button');
  button.type='button';button.className='button button-secondary';button.textContent=label;
  $('submit').before(button);
  button.addEventListener('click',async()=>{
   if(departurePending||!canDepart())return;
   departurePending=true;
   const e=epoch,id=state.identity.attemptId;
   const dialog=document.createElement('dialog');
   dialog.className=$('confirm-submit').className;
   dialog.setAttribute('aria-label','Xác nhận rời bài thi');
   const heading=document.createElement('h2');
   heading.textContent=action==='reload'?'Tải lại bài thi':'Rời trang bài thi';
   const note=document.createElement('p');
   note.textContent='Hệ thống sẽ nộp phần Listening với câu trả lời hiện tại và kết thúc audio. Khi mở lại, bạn sẽ thấy kết quả hoặc trạng thái chờ biên nhận.';
   const stay=document.createElement('button'),confirm=document.createElement('button');
   stay.type=confirm.type='button';
   stay.className='button button-secondary';stay.textContent='Ở lại làm bài';stay.autofocus=true;
   confirm.className='button';confirm.textContent=action==='reload'?'Tải lại và nộp phần này':'Rời trang và nộp phần này';
   stay.onclick=()=>dialog.close('stay');confirm.onclick=()=>dialog.close('confirm');
   dialog.append(heading,note,stay,confirm);
   document.body.append(dialog);
   try{
    const choice=await new Promise(resolve=>{
     dialog.addEventListener('close',()=>resolve(dialog.returnValue),{once:true});
     dialog.showModal();
    });
    dialog.remove();
    if(choice!=='confirm'||!current(e,id)||!canDepart())return;
    await sync();
    if(!current(e,id)||!canDepart()||!await seal(false,true)||!current(e,id))return;
    departureApproved=true;
    if(action==='reload')location.reload();
    else location.assign(new URL('../substitute-test-1-k56-dashboard/',location.href));
   }catch(error){
    departureApproved=false;
    fail(error);
   }finally{
    dialog.remove();departurePending=false;
   }
  });
 }
}
$('retry-audio').onclick=()=>void prepare();
if(isListening){
 $('preview').onclick=async()=>{
  if(busy||!player)return;
  if(player.previewing){
   player.stopPreview();
   return;
  }
  const activePlayer=player;
  trialPassed=false;
  $('heard').checked=false;
  $('start').disabled=true;
  window.IZONE_CBT_AUDIO_START_LABEL($('start'),false);
  $('preview').textContent='Dừng nghe thử';
  text('bootstrapPreviewStatus','Nghe đủ 10 giây ở tốc độ 1× để mở nút Bắt đầu.');
  try{
   await activePlayer.preview({
    startButton:$('start'),
    onReady:()=>{
     if(activePlayer!==player||state?.phase!=='prepared')return;
     trialPassed=true;
     $('heard').checked=true;
     $('start').disabled=false;
     window.IZONE_CBT_AUDIO_START_LABEL($('start'),true);
     text('bootstrapPreviewStatus','Đã nghe đủ 10 giây. Bạn có thể bắt đầu.');
    },
    onProgress:seconds=>{
     if(activePlayer!==player||trialPassed)return;
     text('bootstrapPreviewStatus','Đang phát đoạn nghe thử · '+Math.floor(seconds)+'/10 giây');
    },
    onStopped:reason=>{
     if(activePlayer!==player)return;
     $('preview').textContent=reason==='error'?'Thử lại nghe thử':'Nghe lại 10 giây';
     if(reason==='start'||reason==='dispose')return;
     text('bootstrapPreviewStatus',trialPassed?'Đã nghe đủ 10 giây. Bạn có thể bắt đầu.':
      reason==='error'?'Chưa phát được đoạn nghe thử. Hãy thử lại.':'Chưa nghe đủ 10 giây ở tốc độ 1×.');
    }
   });
  }catch(e){if(activePlayer===player)fail(e);}
 };
 $('heard').onchange=()=>$('start').disabled=!(trialPassed&&$('heard').checked);$('cannot-hear').onclick=reportSoundProblem;
$('accept-stop').onclick=()=>{$('confirm-stop').close();void stop('learner_report','learner_report',takeReport?.());};$('cancel-stop').onclick=()=>{takeReport?.();$('confirm-stop').close();};$('volume').oninput=()=>{if(!ownerHeld||!state?.identity)return;state.audioVolume=Number($('volume').value);player?.setVolume(state.audioVolume);$('official-volume').value=$('volume').value;void persist().catch(fail);};}
async function archive(){await leaveCurrent({abandon:true});}
$('replace-attempt').onclick=async()=>{if(busy||!ownerHeld)return;busy=true;try{if(state.identity)await api('status',state.identity);else await api('prepare',{classCode:state.classCode,studentRef:state.studentRef,operationId:state.prepareOperation});text('notice','Chưa xác nhận lượt đã được cấp lại.');}catch(e){if(e.code==='SKILL_GENERATION_STALE')await archive();else fail(e);}finally{busy=false;}};
$('change-person').onclick=()=>$('confirm-change-person').showModal();$('cancel-change-person').onclick=()=>$('confirm-change-person').close();$('accept-change-person').onclick=async()=>{if(busy||!state?.lastServer?.receipt)return;busy=true;try{const v=await api('receipt',state.identity);if(v.receipt)await archive();}catch(e){fail(e);}finally{busy=false;}};
addEventListener('online',()=>{void sync();void check();});addEventListener('pagehide',()=>{if(ownerHeld&&state?.identity){state.lastTime=now();saveAudioCheckpoint();void persist().catch(()=>{});disposeListening();}releaseOwner?.();ownerHeld=false;});addEventListener('pageshow',e=>{if(e.persisted)location.reload();});
try{await own();storage=await new DurableStore().open();state=await storage.get(testId);try{const reset=JSON.parse(localStorage.getItem('substitute-skill-demo-reset:'+testId)||'null');if(reset?.attemptId&&state?.identity?.classCode==='DEMO'&&state.identity.attemptId===reset.attemptId){state=null;await storage.put(testId,{});}}catch{}content=state?.content;if(state?.identity){listenJournal();if(state.sealed||state.phase==='submitted'){finish();await sync();await check();}else if(state.phase==='technical_stop'){finish();await sync();await check();}else if(state.phase==='draft'){
 baseNow=Math.max(state.lastTime||state.lastServer.serverNow,(state.lastTime||state.lastServer.serverNow)+Math.max(0,Date.now()-(state.savedAt||Date.now())));baseMono=performance.now();
 let localDraft=true;
 try{
  const v=await api('status',state.identity);
  anchor(v);state.lastServer=v;
  if(v.status==='submitted'||v.status==='technical_stop'){
   localDraft=false;state.phase=v.status;await persist();finish(v);
  }else if(v.status==='draft'){
   state.deadlineAt=v.deadlineAt??state.deadlineAt;
   state.audioEndedAt=v.audioEndedAt??state.audioEndedAt;
  }else throw Object.assign(Error(),{code:'SKILL_GENERATION_STALE',status:409});
 }catch(e){
  if(e.status&&e.status<500){localDraft=false;freeze();}
  fail(e);
 }
 if(localDraft){
  if(isListening&&!state.audioEndedAt)await recoverListeningDraft();
  else{
   observation.emit('eof_restored',{audioEndedAtMs:state.audioEndedAt,deadlineAtMs:state.deadlineAt});
   await display();
   if(isListening&&state.audioEndedAt)void confirmAudioEnd();
  }
 }}

 else await prepare();}else if(state?.prepareOperation)await prepare();else{state=null;await classes();}}catch(e){if(e.code==='OWNER_BUSY'&&isListening){void Promise.resolve().then(()=>{const saved=JSON.parse(localStorage.getItem(PREFIX+testId)||'null');if(!saved?.identity||saved.identity.classCode==='DEMO')return;const getIdentity=()=>{try{const latest=JSON.parse(localStorage.getItem(PREFIX+testId)||'null')?.identity;return latest?.classCode!=='DEMO'&&latest?.attemptId===saved.identity.attemptId&&latest.generation===saved.identity.generation?latest:undefined;}catch{return undefined;}};return import('./listening-journal-report-v1-journal-cloud-v1.mjs').then(({createListeningJournal})=>{if(!getIdentity())return;createListeningJournal({endpoint:REAL_API,build,getIdentity,getMedia:()=>null}).emit('owner_blocked');});}).catch(()=>{});}fail(e);}
if(isListening){$('official-audio').addEventListener('timeupdate',()=>{const a=$('official-audio');$('official-audio-progress').value=a.duration?a.currentTime/a.duration:0;text('official-audio-status',state?.audioEndedAt?'Đã kết thúc audio · đang rà soát bài.':'Đang phát audio · chỉ phát một lượt.');});}
if(isListening)$('start-audio').onclick=async()=>{if(busy||!ownerHeld||state?.phase!=='draft'||playbackStarted)return;busy=true;try{await playOfficial();}finally{busy=false;if(state?.stopPending)void sync();}};
setInterval(tick,250);setInterval(()=>{if(!ownerHeld)return;if(state?.phase==='draft'&&!state.sealed){if(!state.audioEndedAt && player)saveAudioCheckpoint();state.lastTime=now();void persist().catch(fail);}if(state?.stopPending||state?.sealed||state?.listeningReport)void sync();else if(eofNeedsSave)void saveAudioEnd();else if(isListening&&state?.audioEndedAt)void confirmAudioEnd();},3000);setInterval(()=>{if(state?.phase==='submitted')void check();},15000);

addEventListener('skill-demo-reset',async()=>{if(busy||syncing)return;const actual=state?.identity?.classCode||state?.classCode||$('class').value;if(actual!=='DEMO')return;busy=true;try{if(state?.identity){state.resetOperation??=crypto.randomUUID();await persist();await api('reset',{...state.identity,operationId:state.resetOperation});}if(state?.prepareOperation)await storage.put(testId+':demo-history:'+(state.identity?.attemptId||state.prepareOperation),structuredClone(state));await leaveCurrent({reset:true});}catch(e){fail(e);}finally{busy=false;}});
addEventListener('storage',event=>{if(event.key==='substitute-skill-demo-reset:'+testId&&(!state?.identity||state.identity.classCode==='DEMO')){epoch++;clearTimeout(saveTimer);ownerHeld=false;releaseOwner?.();state={};freeze();show('exam',false);show('finished',false);show('result-ready',false);show('lobby');$('lobby').querySelectorAll('button,input,select').forEach(e=>e.disabled=true);updateNativeShell(state,null,{},()=>{});$('reset-demo').hidden=true;text('notice','Lượt DEMO đã được reset ở tab khác. Tiếp tục tại tab vừa reset; tải lại tab này khi cần kiểm tra.');}});
function requestChangePerson(){if(busy||syncing)return;if(!state?.identity){void leaveCurrent().catch(fail);return;}const d=$('confirm-change-person');d.querySelector('p').textContent='Bài làm và thời gian của người hiện tại vẫn được giữ. Bạn có thể chọn lại người này để tiếp tục đúng lượt cũ.';d.showModal();}
$('change-person').onclick=requestChangePerson;
$('accept-change-person').onclick=async()=>{if(busy||syncing)return;busy=true;try{if(isListening&&state?.phase==='draft'&&!state.audioEndedAt){await stop('page_exit');await sync();}await leaveCurrent();}catch(e){fail(e);}finally{busy=false;}};
addEventListener('skill-change-person',requestChangePerson);
bindClosedLobbyRestore({getStorage:()=>storage,testId,personKey,isBusy:()=>busy||syncing||!ownerHeld});
