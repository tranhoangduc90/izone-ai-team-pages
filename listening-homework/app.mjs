import {gradingStatus,renderGradingStatus} from '../shared/grading-status.mjs?v=1';
import {setWorkspaceText} from './workspace-status.mjs?v=20261101-space1';
import {hasAnswerContent} from './answer-content.mjs?v=20261227-parts';
import {createListeningWorkspace} from './interactive-workspace.mjs?v=20261102-state1&parts=2712a&audio=20261028-part-rescue-v1&r2=20261107-1';
import {createCourseStudentIdentity} from '../shared/course-student-identity.js?v=20261101-listening-owner1';
import {confirmClassroomHomework,resolveClassroomHomeworkEntry} from '../shared/classroom-homework-entry.mjs?v=20261205-classroom-1&picker=20261217';
import {createTestStateObserver} from '../shared/test-state-observer.mjs?v=20261101-state1';
const $=id=>document.getElementById(id),params=new URLSearchParams(location.search);
const API=location.hostname==='127.0.0.1'||location.hostname==='localhost'?'/api/listening-homework67':'https://ducizone.ddns.net/listening-homework67/api/listening-homework67';
const code=document.body.dataset.assignmentCode||'67-listening-scandinavian-studies';
const classroomIntent=params.get('classroomHomework')==='1'&&params.has('documentId');
const sessionKey=classroomIntent?'listening-homework:classroom:'+JSON.stringify([params.get('documentId'),code,params.get('contentVersion')]):'listening-homework:session:'+code;
const presentationPath=document.body.dataset.presentation||'./interactive-content.json?v=20261028-compact1';
let token='',person=null,content=null,draft=null,config=null,readonly=params.get('teacher')==='1'||params.get('mode')==='teacher',dirty=false,saving=null,saveTimer=null,pendingSave=null,lastAttempt=null,pollTimer=null,audioUrl=null,audioAbort=null,audioTask=null,segmentEnd=null,identityGeneration=0,accessGeneration=0,entryContext=null;
const entryDocument=params.has('documentId')?params.get('documentId'):null;
const sameEntry=(classId,studentRef)=>!entryContext||entryContext.classId===classId&&entryContext.studentRef===studentRef;
function warning(message){text('global-error',message);$('global-error').hidden=false;}
async function resolveEntry(teacher=false){
 if(entryDocument===null)return null;
 if(!config.ownerEntry)throw Error('Chưa xác minh được chủ link Homework. Hãy thử lại từ bản Homework của bạn.');
 const value=await request((teacher?'/teacher/entry':'/entry')+'?'+new URLSearchParams({documentId:entryDocument})),entry=value.entry;
 if(!entry||entry.documentId!==entryDocument||entry.code!==code||!config.ownerEntry.classes.some(c=>c.classId===entry.classId&&c.classCode===entry.classCode)||params.get('class')&&params.get('class')!==entry.classCode)throw Error('Chủ hoặc lớp trong link Homework chưa khớp nguồn đã xác minh.');
 return entry;
}
let loginPending=false,teacherReadGeneration=0,view=null,presentation=null,submitting=false,historyGeneration=0,feedbackRevision='',historySignature='';
let observer=null,observationUnsupported=false,accessRevoked=false,visibleAttempt=null;
let journal=null,journalBinding=null,journalRestore=null,journalEpoch=0,gateSignature='';
function bindJournal(context){
 const epoch=++journalEpoch;journalBinding=null;gateSignature='';
 if(readonly||!context||context.ownerId!==person?.ownerId||context.courseId!==person?.courseId||context.runNo!==draft?.runNo){journalRestore?.abort();journalRestore=null;journal?.stop();journal=null;return;}
 const apply=()=>{journalBinding=journal.bind(context);gateSignature='';completion();};
 if(journal){apply();return;}
 void import('./journal.mjs?v=20261201-cloud1').then(module=>{
  if(epoch!==journalEpoch)return;
  const endpoint=new URL(API+'/journal-events',location.origin);
  const restore=new AbortController();
  journalRestore=restore;
  journal=module.startListeningHomeworkJournal(endpoint.href,code,body=>request('/journal-context',{
    method:'POST',body,signal:restore.signal
  }));apply();
 }).catch(()=>{});
}
const rosterGeneration={student:0,teacher:0};
const memory=createCourseStudentIdentity({product:'listening-homework67',entry:code,requestIdentity:input=>request('/identity/resolve',{method:'POST',body:input})});
const text=(id,value)=>{
 if(id==='grade-status'&&$(id).firstElementChild)$(id).replaceChildren();
 setWorkspaceText(id,value);
};
function renderGradeWait(value,reconnecting=false){
 if(!value||!['queued','processing'].includes(value.status)||dirty||pendingSave)return;
 renderGradingStatus($('grade-status'),gradingStatus(value,{reconnecting}));
}
function problem(error){if(error.name==='TypeError'||error.name==='TimeoutError'||error.name==='AbortError')return 'Kết nối chưa được xác nhận. Bản đang nhập được giữ trên thiết bị; hãy thử lại.';const messages={HOMEWORK_ENTRY_NOT_FOUND:'Chưa xác nhận được chủ link Homework này. Hãy mở lại đúng bản của bạn.',HOMEWORK_ENTRY_OWNER_MISMATCH:'Người đang mở chưa khớp chủ link Homework. Chưa đọc hoặc ghi bài của người khác.',OWNER_SOURCE_UNAVAILABLE:'Chưa kiểm được nguồn chủ bài. Hãy thử lại; dữ liệu vẫn được giữ.',DRAFT_REVISION_CONFLICT:'Có nháp mới hơn trên hệ thống. Bản đang nhập vẫn được giữ trên thiết bị; hãy tải bản này trước khi mở lại trang.',WEB_UNAUTHORIZED:'Phiên học viên đã hết hoặc chưa được xác nhận. Hãy vào lại bằng đúng lớp và tên của bạn.',CLASS_NOT_OPEN:'Bài này chưa mở cho lớp.',BELOW_COMPLETION_THRESHOLD:completionProblem(error.details),PREVIOUS_GRADING_NEEDS_REVIEW:'Lượt chấm trước đang cần kiểm tra kết nối. Bài đã nộp được giữ nguyên; chưa thể gửi trùng lượt đó.'};return messages[error.code]||error.message||'Chưa thực hiện được thao tác. Bài đang nhập vẫn được giữ; bạn có thể thử lại.';}
function completionProblem(details){
 const {answered,total,minimum_required:required}=details||{};
 if(Number.isInteger(answered)&&Number.isInteger(total)&&Number.isInteger(required)
  &&answered>=0&&answered<required&&required<=total){
  return 'Bản nháp có '+answered+'/'+total+' mục đã điền. Cần điền ít nhất '+required+' mục để nộp. Kiểm tra các mục còn trống rồi thử lại.';
 }
 return 'Bài chưa đủ số mục để nộp. Hãy xem yêu cầu của bài và điền thêm các mục còn trống.';
}
async function request(path,options={}){
 const url=new URL(API+path,location.origin);url.searchParams.set('assignmentCode',code);
 let observation;try{observation=options.observation?.binding?.begin(options.observation);}catch{}
 const report=(...args)=>{try{observation?.(...args);}catch{}};
 let response;try{response=await fetch(url,{credentials:'include',cache:'no-store',signal:options.signal?AbortSignal.any([options.signal,AbortSignal.timeout(20000)]):AbortSignal.timeout(20000),method:options.method||'GET',headers:{...(token&&!readonly?{Authorization:'Bearer '+token}:{}),...(entryDocument!==null&&!readonly?{'X-Reading-Homework-Document':entryDocument}:{}),...(options.body?{'Content-Type':'application/json'}:{}),...(options.method==='POST'?{'X-Izone-Csrf':'1'}:{}),...options.headers},...(options.body?{body:JSON.stringify(options.body)}:{})});}catch(error){report('unknown');throw error;}
 let value;try{value=await response.json();}catch{report('unknown',response.status);throw Error('Máy chủ chưa trả được dữ liệu bài. Hãy thử lại.');}
 report(response.ok?'confirmed':'rejected',response.status,value?.revision??value?.draftRevision,value?.error);
 if(!response.ok)throw Object.assign(Error(value.error||'Chưa tải được bài.'),{code:value.error,status:response.status,details:value.details});return value;
}
const storage={get:k=>{try{return JSON.parse(sessionStorage.getItem(k));}catch{return null;}},put:(k,v)=>{try{sessionStorage.setItem(k,JSON.stringify(v));return true;}catch{return false;}},remove:k=>{try{sessionStorage.removeItem(k);}catch{}}};
const backupKey=()=>`listening-homework:backup:${person.ownerId}:${person.courseId}:${content.code}:${content.version}`;
function body(){return view.getBody();}
function backup(){if(!person||!content||readonly)return;const stored=storage.put(backupKey(),{body:body(),revision:draft?.revision||0,pendingSave,dirty:dirty||!!pendingSave});if(!stored)text('save-status','Chưa lưu được trên thiết bị. Hãy giữ trang mở và thử lưu lên hệ thống.');}
function fillBody(value,options){view.setBody(value,options);completion();}
function gate(){const answers=body().answers,validCount=content.items.filter(i=>hasAnswerContent(answers[i.id])).length,totalCount=content.items.length,requiredCount=Math.ceil(totalCount*content.minimumCompletion);return{validCount,totalCount,requiredCount,minimumPermille:Math.round(content.minimumCompletion*1000),allowed:!readonly&&!accessRevoked&&validCount>=requiredCount};}
function firstUnanswered(){
 const answers=body().answers;
 return content.items.findIndex(item=>!hasAnswerContent(answers[item.id]));
}
function mountCompletionGuide(){
 if(readonly||document.body.dataset.completionGuide!=='1')return;
 const target=$('threshold'), message=document.createElement('span'), button=document.createElement('button');
 message.id='completion-summary';
 button.id='completion-jump';
 button.type='button';
 button.className='text-button';
 button.hidden=true;
 button.onclick=()=>{
  if(readonly||accessRevoked||gate().allowed)return;
  const item=content.items[firstUnanswered()];
  const controls=$('question-map').querySelectorAll('[data-jump]');
  for(const control of controls){
   if(control.dataset.jump===item?.id){
    control.click();
    return;
   }
  }
 };
 target.replaceChildren(message,document.createTextNode(' '),button);
}
function updateCompletionGuide(value){
 const button=$('completion-jump');
 if(!button)return;
 const first=value.allowed||accessRevoked?-1:firstUnanswered();
 text('completion-summary',first<0
  ?'Điền ít nhất '+value.requiredCount+'/'+value.totalCount+' mục để nộp. Nhận xét dựa trên ý nghĩa.'
  :'Bạn đã điền '+value.validCount+' mục. Cần điền ít nhất '+value.requiredCount+'/'+value.totalCount+' mục để nộp.');
 button.hidden=first<0;
 if(first>=0)text('completion-jump','Đến Mục '+(first+1)+' chưa nhập');
}
function completion(){if(!content||!view)return;const value=gate();updateCompletionGuide(value);text('progress',`${value.validCount}/${value.totalCount} đã nhập`);$('submit').disabled=submitting||!value.allowed;const signature=JSON.stringify(value);if(signature!==gateSignature){gateSignature=signature;try{journalBinding?.observe('submit.gate',{phase:'state',...value});}catch{}}}

function stopObservation(){observer?.close();observer=null;clearTimeout(pollTimer);pollTimer=null;}
function showDocs(value){if(readonly)return;const jobs=value.jobs||[],status=value.status||jobs.filter(j=>j.kind==='status').at(-1)?.status;text('docs-status',status==='verified'?'Đã cập nhật trạng thái về Homework Docs.':status==='not_applicable'?'':value.syncErrorCode==='DOC_WRITE_UNAVAILABLE'?'Bài đã lưu. Homework Docs đang chờ quyền ghi; hệ thống sẽ tự thử lại.':jobs.some(j=>j.status==='blocked')?'Bài trên hệ thống đã giữ; cập nhật Homework Docs đang cần kiểm tra.':'Đang chờ nối trạng thái về đúng Homework Docs của bạn.');}
function revokeAccess(error){if(accessRevoked)return;backup();accessRevoked=true;stopObservation();clearTimeout(saveTimer);view?.revokeAccess();const jump=$('completion-jump');if(jump)jump.hidden=true;$('submit').disabled=true;$('new-run').disabled=true;$('save-retry').disabled=true;warning(problem(error));}
function watchAttempt(id=lastAttempt){
 if(!config?.capabilities?.stateStream||observationUnsupported||accessRevoked||!person||!draft)return false;
 const generation=identityGeneration,key=JSON.stringify([generation,readonly,person.courseId,person.ownerId,id||null]);
 if(observer?.key===key)return true;
 stopObservation();
 const controller=new AbortController(),base=readonly?`/teacher/work/${person.courseId}/${person.ownerId}`:'',query=id?'?attemptId='+encodeURIComponent(id):'';
 const url=new URL(API+base+'/events'+query,location.origin);url.searchParams.set('assignmentCode',code);
 let closed=false,latest=null,applied=null,reading=null,retry=null,transport;
 const current=()=>!closed&&generation===identityGeneration&&!accessRevoked;
 const change=v=>JSON.stringify([v.attemptId,v.status,v.errorCode,v.resultRevision,v.validationRevision,v.recoveryRevision]);
 const handle={key,close(){if(closed)return;closed=true;clearTimeout(retry);controller.abort();transport?.close();}};
 observer=handle;
 async function readResult(){
  if(!current()||reading||retry||!latest?.attemptId||change(latest)===applied)return;
  reading=(async()=>{
   while(current()&&latest?.attemptId&&change(latest)!==applied){
    const wanted=latest,revision=change(wanted);
    try{const value=await attempt(wanted.attemptId,{signal:controller.signal});if(!current())return;if(change(latest)!==revision)continue;await showAttempt(value);if(!current())return;applied=revision;}
    catch(error){if(!current()||controller.signal.aborted)return;if([401,403,423].includes(error.status))return revokeAccess(error);if(visibleAttempt?.attemptId===wanted.attemptId)renderGradeWait(visibleAttempt,true);retry=setTimeout(()=>{retry=null;void readResult();},4000);return;}
   }
  })();
  try{await reading;}finally{reading=null;}
 }
 transport=createTestStateObserver({url:url.href,headers:{...(token&&!readonly?{Authorization:'Bearer '+token}:{}),...(entryDocument!==null&&!readonly?{'X-Reading-Homework-Document':entryDocument}:{})},poll:({signal})=>request(base+'/status'+query,{signal}),onState(value){if(!current())return;showDocs({jobs:value.jobs});latest=value;if(visibleAttempt?.attemptId===value.attemptId&&change(value)===applied)renderGradeWait(visibleAttempt);void readResult();},onRevoked(error){if(current())revokeAccess(error);},onUnavailable(){if(current()){text('docs-status','Đang kiểm tra lại kết nối theo dõi. Bài đã lưu trên hệ thống vẫn được giữ.');if(visibleAttempt?.attemptId===id)renderGradeWait(visibleAttempt,true);}},onUnsupported(){if(!current())return;observationUnsupported=true;stopObservation();if(visibleAttempt)void showAttempt(visibleAttempt);void docsStatus();}});
 return true;
}

function feedbackNode(itemId,feedback){const div=document.createElement('div');div.className='feedback '+feedback.status;const h=document.createElement('strong');h.textContent=({correct:'Đạt ý',partial:'Cần bổ sung',incorrect:'Cần đối chiếu lại',blank:'Chưa trả lời'})[feedback.status]||'Góp ý';if(feedback.totalUnits>1)h.textContent+=` · ${feedback.metUnits}/${feedback.totalUnits} ý`;div.append(h);for(const line of [feedback.reason,feedback.nextStep])if(line){const p=document.createElement('p');p.textContent=line;div.append(p);}if(feedback.writingNotes?.length){const p=document.createElement('p');p.textContent='Góp ý cách viết: '+feedback.writingNotes.join(' ');div.append(p);}if(feedback.modelAnswer){const details=document.createElement('details'),label=document.createElement('summary'),p=document.createElement('p');label.textContent='Đối chiếu đáp án gợi ý';p.textContent=feedback.modelAnswer;details.append(label,p);div.append(details);}return div;}
function entryReady(){const b=$('entry-submit');b.disabled=loginPending||!$('class').value||!$('student').value;b.textContent=loginPending?'Đang mở bài…':'Mở bài Listening →';}
function showWork(visible){$('lesson').hidden=!visible;}
async function render(){
 const generation=identityGeneration;
 if(!presentation){const r=await fetch(new URL(presentationPath,import.meta.url),{cache:'no-store'});if(!r.ok)throw Error('Chưa tải được phần tương tác. Hãy tải lại trang; nháp vẫn được giữ.');presentation=await r.json();}
 if(generation!==identityGeneration)return;
 if(content.code!==code||content.version!==presentation.runtimeVersion||JSON.stringify(content.items.map(i=>i.id))!==JSON.stringify(presentation.items.map(i=>i.id)))throw Error('Nội dung tương tác chưa khớp phiên bản bài trên hệ thống. Nháp vẫn được giữ.');
 view?.destroy();text('lesson-title',content.title);text('person',`${person.name} · ${person.className}`);
 text('threshold',`Điền ít nhất ${Math.ceil(content.items.length*content.minimumCompletion)}/${content.items.length} mục để nộp. Nhận xét dựa trên ý nghĩa; bạn có thể sửa và nộp lại.`);
 mountCompletionGuide();
 view=createListeningWorkspace({data:presentation,readonly,body:draft?.body||{answers:{},annotations:[],notes:'',flags:[]},initialView:storage.get(backupKey()+':view'),onChange:changed,onView:v=>storage.put(backupKey()+':view',v),onHistory:()=>{$('history-dialog').showModal();history().catch(fatal);},captureDiagnostic:()=>journalBinding,audioManifest:async({signal}={})=>{const generation=identityGeneration;const v=await request('/audio'+(readonly?'?teacher=1&classId='+encodeURIComponent(person.courseId):''),{signal,headers:{'X-Izone-Audio-Transport':'r2-direct-v1'}});if(generation!==identityGeneration)throw new DOMException('Identity changed','AbortError');return {manifest:v.audio,download:v.audioDownload};}});
 $('header-status').hidden=false;$('teacher-entry').hidden=true;$('readonly').hidden=!readonly;$('submit').hidden=readonly;$('new-run').hidden=readonly;$('change-person').hidden=readonly;$('teacher-logout').hidden=!readonly;$('history-button').disabled=false;$('access').hidden=true;$('work-area').hidden=false;completion();
}

function changed(){if(readonly||accessRevoked)return;dirty=true;completion();backup();text('save-status','Đang giữ bản nhập trên thiết bị; chờ lưu lên hệ thống…');if(lastAttempt)text('grade-status','Bạn đang sửa nháp. Nhận xét đang hiện thuộc lần nộp trước; nộp lại để được kiểm tra bản sửa.');clearTimeout(saveTimer);saveTimer=setTimeout(()=>flush().catch(saveFailed),700);}
function saveFailed(e){text('save-status',problem(e));$('save-status').classList.add('error-text');$('save-retry').hidden=false;$('download-draft').hidden=false;}
async function flush(){
 if(readonly)return;if(accessRevoked)throw Object.assign(Error('WEB_UNAUTHORIZED'),{code:'WEB_UNAUTHORIZED',status:401});if(saving){await saving;if(dirty)return flush();return;}
 const generation=identityGeneration;
 saving=(async()=>{while(dirty||pendingSave){if(accessRevoked)throw Object.assign(Error('WEB_UNAUTHORIZED'),{code:'WEB_UNAUTHORIZED',status:401});if(!pendingSave){pendingSave={baseRevision:draft.revision,mutationId:crypto.randomUUID(),body:body()};backup();}const sent=pendingSave,captured=journalBinding;try{captured?.queued(sent.mutationId,sent.baseRevision);}catch{}let ack;
 try{
  ack=await request('/draft'+(config.capabilities?.compactDraftAck?'?ack=compact-v1':''),{method:'PUT',body:sent,observation:{binding:captured,kind:'draft.exchange',traceId:sent.mutationId,baseRevision:sent.baseRevision}});
 }catch(error){
  // A confirmed validation failure occurs before store.save. Never rebase a pending draft.
  if(generation===identityGeneration&&!accessRevoked&&sent===pendingSave&&sent.baseRevision===draft.revision&&
     error?.status===400&&error.code==='WEB_INVALID_INPUT'&&sent.body.notes?.length>16000){
   pendingSave=null;
   dirty=true;
   backup();
   if(body().notes?.length<=16000)continue;
  }
  throw error;
 }
 if(generation!==identityGeneration)return;if(ack.revision<draft.revision)throw Object.assign(Error('DRAFT_REVISION_CONFLICT'),{code:'DRAFT_REVISION_CONFLICT'});draft={...ack,body:ack.body||sent.body};pendingSave=null;dirty=JSON.stringify(sent.body)!==JSON.stringify(body());backup();}text('save-status','Đã lưu nháp trên hệ thống.');$('save-status').classList.remove('error-text');$('save-retry').hidden=true;$('download-draft').hidden=true;})();
 try{await saving;}finally{saving=null;}
}
async function loadStudent(expected){stopObservation();identityGeneration++;bindJournal(null);accessRevoked=false;let data=await request('/lesson');if(!data.identity||(classroomIntent&&data.identity.classroomHomework!==true)||!sameEntry(data.identity.courseId,data.identity.ownerId)||expected&&(data.identity.ownerId!==expected.studentRef||data.identity.courseId!==expected.classId))throw Error('Phiên chưa khớp đúng người/lớp. Chưa đọc nháp.');if(data.prepare67){
 const turn=identityGeneration,owner=data.identity;
 const live=()=>turn===identityGeneration&&!accessRevoked&&sameEntry(owner.courseId,owner.ownerId);
 await (await import('./k67.mjs?v=2712u&hint=cb6a442d8806')).prepare67(body=>request('/support67',{method:'POST',body:{...body,run67:data.run67}}),live);
 if(!live())return;
 data=await request('/lesson');
 if(!live()||data.prepare67||data.identity?.courseId!==owner.courseId||data.identity?.ownerId!==owner.ownerId)throw Error('Lượt đã thay đổi. Mở lại link từ lớp.');
}
content=data.content;person=data.identity;if(!classroomIntent)memory.pin(person.ownerId,{classRef:person.courseId});draft=null;await render();draft=await request('/draft');bindJournal(draft.listeningJournal);const saved=storage.get(backupKey());fillBody(draft.body);dirty=false;pendingSave=null;
 if(saved?.pendingSave){pendingSave=saved.pendingSave;fillBody(saved.body);dirty=true;try{await flush();}catch(e){saveFailed(e);}}
 else if(saved&&saved.dirty!==false&&JSON.stringify(saved.body)!==JSON.stringify(draft.body)){fillBody(saved.body);dirty=true;if(saved.revision===draft.revision){await flush().catch(saveFailed);}else{pendingSave={baseRevision:saved.revision,mutationId:crypto.randomUUID(),body:body()};backup();saveFailed({code:'DRAFT_REVISION_CONFLICT'});}}
 else text('save-status',draft.savedAt?'Đã tải nháp đã lưu trên hệ thống.':'Chưa có nháp. Bài sẽ tự lưu khi bạn nhập.');
 await history();watchAttempt();await docsStatus();
}
async function login(classId,studentRef,automatic=false,selection=null){
 if(loginPending)return;loginPending=true;entryReady();$('teacher-entry').disabled=true;$('class').disabled=true;$('student').disabled=true;
 try{
  if(readonly||!sameEntry(classId,studentRef))throw Error('Chỉ xác nhận đúng chủ và lớp của link Homework này.');
  const selected=automatic?memory.automaticContext(selection):memory.prepare(studentRef,$('class').selectedOptions[0]?.textContent||'');
  let headers={};
  if(config.accountRequired){
   const {accountTicket}=await import('../shared/practice-account.js?v=20261231-tab1&verifyBuild=3112c');
   const ticket=await accountTicket({classRef:automatic?selection.alias.classCode:$('class').selectedOptions[0]?.textContent,studentRef,code:config.code},automatic);
   if(!ticket)throw Error('Hãy chọn đúng lớp, tên và xác minh tài khoản Google để mở bài.');
   headers={Authorization:'Bearer '+ticket};
  }
  const value=await request('/student/login',{method:'POST',headers,body:{classId,studentRef}});
  if(automatic&&!memory.isCurrent(selection))throw Error('Người đã nhớ vừa đổi. Hãy xác nhận lại trước khi mở bài.');
  if(!value.token||value.identity?.ownerId!==studentRef||value.identity.courseId!==classId)throw Error('Phiên trả về chưa đúng người/lớp.');
  token=value.token;const stored=storage.put(sessionKey,{token,classId,studentRef}),remembered=await memory.commit(selected,{automatic});await loadStudent({classId,studentRef});
  if(!stored||!['ok','empty'].includes(remembered.status))warning('Bài đã mở; chưa giữ được phiên hoặc nhận diện bền trên thiết bị này. Hãy giữ trang mở và lưu nháp lên hệ thống.');
  }finally{loginPending=false;$('class').disabled=!!entryContext;$('student').disabled=$('student').options.length<=1;$('teacher-entry').disabled=false;entryReady();}
}
async function loadRoster(classId,teacher=false){const key=teacher?'teacher':'student',generation=++rosterGeneration[key],select=$(teacher?'teacher-student':'student');select.replaceChildren(new Option('Chọn tên học viên',''));select.disabled=true;if(!teacher)entryReady();if(!classId)return;const value=await request((teacher?'/teacher/students/':'/classes/')+encodeURIComponent(classId)+(teacher?'':'/students'));if(generation!==rosterGeneration[key])return;const students=!teacher&&entryContext?value.students.filter(s=>classId===entryContext.classId&&s.studentRef===entryContext.studentRef):value.students;select.replaceChildren(new Option(students.length?'Chọn tên học viên':'Chưa có hồ sơ học viên được xác nhận',''));for(const s of students)select.add(new Option(s.name,s.studentRef));select.disabled=!students.length;if(!teacher&&entryContext&&students.length)select.value=entryContext.studentRef;if(!teacher)entryReady();if(!teacher)text('access-status',students.length?(entryContext?`Link Homework này thuộc ${entryContext.name} · ${entryContext.classCode}. Xác nhận đúng người học để mở bài.`:'Chọn lớp, tên rồi xác minh tài khoản Google của bạn.'):'Lớp chưa có hồ sơ học viên đủ điều kiện trong nguồn quyền. Bài được giữ mở; cần hoàn tất hồ sơ để vào làm.');}
function setClasses(id,classes){const select=$(id);select.replaceChildren(new Option('Chọn lớp',''));for(const c of classes)select.add(new Option(c.classCode,c.id));}
async function chooseClassroomStudent(current){
 const endpoint='/student/classroom/name-picker';
 const {choice}=await request(endpoint,{method:'POST',body:{documentId:entryDocument}});
 if(!current())return;
 if(!choice?.classId||!choice.studentRef||!choice.classCode||!choice.name)throw Error('Chưa xác minh được người học của link Homework.');
 const form=$('student-form'),group=$('class'),student=$('student');
 async function confirmChoice(remembered){
  if(!current()||loginPending)return;
  loginPending=true;entryReady();
  try{
   const prepared=remembered?memory.automaticContext(remembered):memory.prepare(choice.studentRef,choice.classCode);
   const session=await request(endpoint,{method:'POST',body:{documentId:entryDocument,
    choice:{classId:choice.classId,studentRef:choice.studentRef}}});
   if(!current())return;
   if(remembered&&!memory.isCurrent(remembered))throw Error('Người học đã nhớ vừa đổi. Hãy tải lại trang.');
   if(!session.token||session.identity?.classroomHomework!==true||!session.identity.courseId||!session.identity.ownerId)
    throw Error('Phiên chưa đúng Homework Classroom.');
   token=session.token;
   const expected={classId:session.identity.courseId,studentRef:session.identity.ownerId};
   const stored=storage.put(sessionKey,{token,...expected});
   const saved=await memory.commit(prepared,{automatic:!!remembered});
   if(!current())return;
   await loadStudent(expected);
   if(!stored||!['ok','empty'].includes(saved.status))warning('Bài đã mở; chưa giữ được phiên hoặc nhận diện bền trên thiết bị này.');
  }finally{loginPending=false;entryReady();}
 }
 const remembered=params.has('fresh')?null:await memory.resolve({
  classCode:choice.classCode,expectedRef:choice.studentRef,allowedClassCodes:[choice.classCode]
 }).catch(()=>null);
 if(!current())return;
  if(remembered?.status==='unique'){
    try{await confirmChoice(remembered);return;}
    catch(error){if(person||!current())throw error;token='';storage.remove(sessionKey);}
  }
 setClasses('class',[{id:choice.classId,classCode:choice.classCode}]);
 group.value=choice.classId;
 group.disabled=true;
 student.replaceChildren(new Option(choice.name,choice.studentRef));
 student.value=choice.studentRef;
 student.disabled=true;
 text('access-title','Xác nhận người học');
 text('access-status',remembered?.status==='wrong_owner'
  ?'Thiết bị đang nhớ người học khác. Xác nhận lớp và tên bên dưới để mở bài này.'
  :'Xác nhận lớp và tên rồi bấm Mở bài Listening.');
 form.onsubmit=async event=>{
  event.preventDefault();
  try{await confirmChoice(null);}catch(error){if(current())text('access-status',problem(error));}
 };
 form.hidden=false;
 entryReady();
}
let classroomMapped=false;
async function classroomAccess(generation){
 const entry=await resolveClassroomHomeworkEntry(request,{documentId:entryDocument,code,version:params.get('contentVersion')});
 const current=()=>!readonly&&generation===accessGeneration;
 if(!current())return;
 $('teacher-entry').hidden=true;
  classroomMapped=entry.namePicker===true;
 const saved=storage.get(sessionKey);
 if(!params.has('fresh')&&saved?.token){
  token=saved.token;
  try{await loadStudent(saved);return;}
  catch(error){token='';if(error.status!==401&&error.status!==403)throw error;storage.remove(sessionKey);}
 }
 if(entry.namePicker===true)return chooseClassroomStudent(current);
  text('access-title','Chọn tên của bạn');
  text('access-status','');
 const mount=document.createElement('div');
 $('access-status').after(mount);
 const session=await confirmClassroomHomework({entry,mount,clientId:config.googleClientId,current,
  request:(path,body)=>request(path,{method:'POST',body}),buttonClass:'button button-primary'});
 if(!current())return;
 token=session.token;
 const expected={classId:session.identity.courseId,studentRef:session.identity.ownerId};
 storage.put(sessionKey,{token,...expected});
 await loadStudent(expected);
}
async function access(){
 const generation=++accessGeneration;$('student-form').hidden=true;text('access-status','Đang kiểm tra đúng người và bài…');
 if(classroomIntent)return classroomAccess(generation);
 const bound=await resolveEntry();if(readonly||generation!==accessGeneration)return;entryContext=bound;
 const data=await request('/classes');if(readonly||generation!==accessGeneration)return;
 const classes=entryContext?data.classes.filter(c=>c.id===entryContext.classId):data.classes;
 if(entryContext&&!classes.length)throw Error('Lớp của link Homework hiện không có trong nguồn quyền.');
 setClasses('class',classes);const classHint=entryContext?.classCode||params.get('class')||'',saved=storage.get(sessionKey),pinned=memory.getPinned();
 if(!params.has('fresh')&&saved&&sameEntry(saved.classId,saved.studentRef)&&(!pinned||pinned.studentRef===saved.studentRef&&(!pinned.classRef||pinned.classRef===saved.classId))&&memory.canRestoreSession()){
  token=saved.token;try{await loadStudent(saved);return;}catch(e){if(e.status!==401&&e.status!==403)throw e;token='';storage.remove(sessionKey);}
 }
 const selection=await memory.resolve({classCode:classHint,allowedClassCodes:classes.map(c=>c.classCode),...(entryContext?{expectedRef:entryContext.studentRef}:{})}).catch(()=>null);if(readonly||generation!==accessGeneration)return;
 if(selection?.status==='unique'&&!params.has('fresh')&&sameEntry(selection.alias.classId,selection.alias.studentRef)){try{await login(selection.alias.classId,selection.alias.studentRef,true,selection);return;}catch(e){if(person)throw e;text('access-status',problem(e));}}
 if(readonly||generation!==accessGeneration)return;$('student-form').hidden=false;text('access-title',entryContext?'Xác nhận người học':'Bạn học lớp nào?');
 if(entryContext){$('class').value=entryContext.classId;$('class').disabled=true;await loadRoster(entryContext.classId);}
 else if(classHint&&classes.some(c=>c.classCode===classHint)){$('class').value=classes.find(c=>c.classCode===classHint).id;await loadRoster($('class').value);}
 else text('access-status','Chọn lớp, tên rồi xác minh tài khoản Google của bạn.');
 entryReady();
}
async function history(){const generation=identityGeneration,read=++historyGeneration;if(!$('history').hasChildNodes())text('history-status','Đang tải lịch sử…');const data=readonly?await request(`/teacher/work/${person.courseId}/${person.ownerId}`):await request('/attempts');if(generation!==identityGeneration||read!==historyGeneration)return;const attempts=data.attempts||[];text('history-status','');const signature=JSON.stringify([identityGeneration,attempts]);if(signature!==historySignature){historySignature=signature;$('history').replaceChildren();if(!attempts.length){text('history','Chưa có lượt nộp. Nháp của bạn được lưu riêng.');lastAttempt=null;visibleAttempt=null;feedbackRevision='';view.setFeedback(null);text('grade-status','');watchAttempt(null);return;}
 for(const a of attempts){const row=document.createElement('div');row.className='history-entry';const info=document.createElement('div');const status={done:'Đã có góp ý',queued:'Đang chờ kiểm tra',processing:'Đang đối chiếu câu trả lời',failed:'Chưa hoàn tất chấm',needs_review:'Cần kiểm tra kết nối lượt chấm'}[a.status]||a.status;info.textContent=`Lượt luyện ${a.runNo} · Bản nháp ${a.draftRevision} · ${status}`;const date=document.createElement('small');date.textContent=new Date(a.createdAt).toLocaleString('vi-VN');info.append(date);const button=document.createElement('button');button.textContent='Xem bản đã nộp';button.onclick=()=>historyDetail(a.attemptId);row.append(info,button);$('history').append(row);}}
 const newest=attempts.find(a=>a.runNo===draft.runNo);
 if(newest){lastAttempt=newest.attemptId;const value=await attempt(newest.attemptId);if(generation!==identityGeneration||read!==historyGeneration)return;await showAttempt(value);}
 else {lastAttempt=null;visibleAttempt=null;feedbackRevision='';view.setFeedback(null);text('grade-status','');watchAttempt(null);}
}
const attempt=(id,options)=>request((readonly?`/teacher/work/${person.courseId}/${person.ownerId}`:'')+'/attempts/'+encodeURIComponent(id),options);
function feedbackFollowUp(grade){
 if(document.body.dataset.completionGuide!=='1')return 'Sửa các mục còn thiếu rồi nộp lại.';
 const rows=Object.values(grade.feedback);
 const blank=rows.filter(row=>row.status==='blank').length;
 const review=rows.filter(row=>row.status==='partial'||row.status==='incorrect').length;
 const next=[];
 if(review)next.push('Xem góp ý ở '+review+' mục cần sửa.');
 if(blank)next.push('Điền thêm '+blank+' mục còn trống.');
 return next.length?next.join(' ')+' Sau đó, bạn có thể nộp lại.':'Mở góp ý từng mục để xem hướng sửa.';
}
async function showAttempt(value){if(!draft||accessRevoked||value.runNo!==draft.runNo)return;lastAttempt=value.attemptId;visibleAttempt=value;clearTimeout(pollTimer);const grade=value.result,watching=watchAttempt(value.attemptId);
 if(value.status==='done'&&grade){const key=JSON.stringify([value.attemptId,grade]);if(key!==feedbackRevision){feedbackRevision=key;view.setFeedback({attemptId:value.attemptId,label:`Lượt ${value.runNo} · Nháp ${value.draftRevision}`,items:content.items.map(i=>({id:i.id,answer:value.snapshot.answers?.[i.id]||'',feedback:grade.feedback[i.id]})).filter(i=>i.feedback)});}const p=grade.grading.summary;text('grade-status',value.draftRevision!==draft.revision?'Nhận xét thuộc bản nộp trước. Bạn đang có nháp mới hơn; nộp lại để kiểm tra bản sửa.':p.allCorrect?`Đã đạt đủ ${p.total}/${p.total} mục.`:`Đã có góp ý: đạt ${p.correctCount}/${p.total} mục. ${feedbackFollowUp(grade)}`);}
 else if(['queued','processing'].includes(value.status)){renderGradeWait(value);if(!watching){const generation=identityGeneration;pollTimer=setTimeout(async()=>{if(generation!==identityGeneration||accessRevoked)return;try{const next=await attempt(value.attemptId);if(generation!==identityGeneration||lastAttempt!==value.attemptId)return;await showAttempt(next);await docsStatus();}catch(e){if(generation===identityGeneration&&lastAttempt===value.attemptId){if([401,403,423].includes(e.status))return revokeAccess(e);text('grade-status',problem(e)+' Bấm tải lại lịch sử để tiếp tục xem.');}}},2500);}}
 else text('grade-status','Bài đã nộp được giữ nguyên; lượt chấm chưa hoàn tất. '+(value.status==='needs_review'?(value.errorCode==='AI_VALIDATION_NEEDS_REVIEW'?'Nhận xét còn điểm cần giảng viên kiểm tra trước khi công bố.':'Cần kiểm tra kết nối trước khi gọi AI lại.'):'Bạn có thể tải lại lịch sử để kiểm tra.'));
 if(dirty||pendingSave)text('grade-status','Bạn đang sửa nháp. Nhận xét đang hiện thuộc lần nộp trước; nộp lại để được kiểm tra bản sửa.');
}
async function historyDetail(id){const generation=identityGeneration,value=await attempt(id);if(generation!==identityGeneration)return;$('history-detail').replaceChildren();text('history-title',`Bản nộp · Lượt ${value.runNo} · Nháp ${value.draftRevision}`);for(const item of content.items){const section=document.createElement('section');section.className='item';const h=document.createElement('h3');h.textContent='Mục '+(content.items.indexOf(item)+1)+'. '+presentation.items.find(i=>i.id===item.id).question;const raw=document.createElement('p');raw.className='history-response';raw.textContent=value.snapshot.answers?.[item.id]||'(Chưa trả lời)';section.append(h,raw);if(value.result?.feedback[item.id])section.append(feedbackNode(item.id,value.result.feedback[item.id]));$('history-detail').append(section);}$('history-view').hidden=false;$('history-view').scrollIntoView({behavior:'smooth'});}
async function docsStatus(){if(readonly||observer||accessRevoked)return;const generation=identityGeneration;try{const v=await request('/homework');if(generation!==identityGeneration)return;showDocs(v);}catch{if(generation===identityGeneration)text('docs-status','Chưa kiểm tra được trạng thái đồng bộ Homework Docs. Bài trên hệ thống vẫn được giữ.');}}
async function submit(){if(submitting||readonly||accessRevoked)return;submitting=true;const button=$('submit');button.disabled=true;try{await flush();let pending=storage.get(backupKey()+':submit');if(!pending||pending.revision!==draft.revision)pending={revision:draft.revision,requestId:crypto.randomUUID()};storage.put(backupKey()+':submit',pending);const captured=journalBinding;try{captured?.observe('submit.gate',{phase:'submit_check',...gate()},pending.requestId);}catch{}const result=await request('/submit',{method:'POST',body:pending,observation:{binding:captured,kind:'submit.exchange',traceId:pending.requestId,revision:pending.revision}});storage.remove(backupKey()+':submit');await showAttempt(result);await docsStatus();await history();}catch(e){text('grade-status',problem(e));}finally{submitting=false;completion();}}

async function teacher(){stopObservation();accessRevoked=false;const generation=++teacherReadGeneration;readonly=true;bindJournal(null);++accessGeneration;++identityGeneration;++rosterGeneration.student;++rosterGeneration.teacher;token='';clearTimeout(pollTimer);showWork(false);$('access').hidden=false;$('work-area').hidden=true;text('access-title','Giảng viên xem bài');text('access-status','Đang khôi phục đăng nhập của bạn…');$('student-form').hidden=true;$('teacher-login').hidden=true;
 try{const data=await request('/teacher/classes'),bound=await resolveEntry(true);if(generation!==teacherReadGeneration)return;setClasses('teacher-class',data.classes);const classId=bound?.classId||params.get('classId'),studentRef=bound?.studentRef||params.get('studentRef');if(classId&&!data.classes.some(c=>c.id===classId))throw Object.assign(Error('Tài khoản chưa có quyền lớp của link này.'),{status:403});$('teacher-entry').hidden=true;$('access').hidden=true;$('work-area').hidden=false;$('header-status').hidden=false;$('teacher-pick').hidden=false;$('readonly').hidden=false;$('change-person').hidden=true;$('teacher-logout').hidden=false;if(classId){$('teacher-class').value=classId;await loadRoster(classId,true);if(generation!==teacherReadGeneration)return;if(studentRef){$('teacher-student').value=studentRef;await teacherWork(classId,studentRef,params.get('attemptId'));}}else text('person','Chọn lớp và học viên để xem nháp và lịch sử.');}
 catch(e){$('access').hidden=false;$('work-area').hidden=true;text('access-status',e.status===401?'Chưa có phiên giảng viên. Đăng nhập Google để xem các lớp bạn có quyền.':e.status===403?'Tài khoản hiện tại chưa có quyền xem lớp này.':problem(e));$('teacher-login').hidden=false;$('google-button').hidden=e.status!==401;if(e.status===401)await googleLogin();}
}
async function googleLogin(){if(config.fixture){const button=document.createElement('button');button.textContent='Giảng viên mẫu (chỉ bản thử)';button.onclick=async()=>{await request('/teacher/login',{method:'POST',body:{credential:'fixture-teacher-allowed',remember:true}});await teacher();};$('google-button').replaceChildren(button);return;}if(!config.googleClientId)return;await new Promise((resolve,reject)=>{if(window.google?.accounts?.id)return resolve();let s=document.getElementById('google-sdk');if(!s){s=document.createElement('script');s.id='google-sdk';s.src='https://accounts.google.com/gsi/client';s.async=true;document.head.append(s);}s.addEventListener('load',resolve,{once:true});s.addEventListener('error',reject,{once:true});});window.google.accounts.id.initialize({client_id:config.googleClientId,callback:async value=>{try{await request('/teacher/login',{method:'POST',body:{credential:value.credential,remember:true}});await teacher();}catch(e){text('access-status',problem(e));}}});window.google.accounts.id.renderButton($('google-button'),{theme:'outline',size:'large',text:'signin_with'});}
function teacherStatus67(value){
 const box=$('teacher-support67');
 text('teacher-support67',value);
 box.hidden=!value;
}

function clearTeacherWork67(){
 // Hide the prior student before starting a read, including an empty selection.
 ++teacherReadGeneration;
 ++identityGeneration;
 stopObservation();
 showWork(false);
 view?.destroy();
 view=null;
 person=null;
 draft=null;
 lastAttempt=null;
 visibleAttempt=null;
 feedbackRevision='';
 historySignature='';
 $('history-button').disabled=true;
 if($('history-dialog').open)$('history-dialog').close();
 $('history-view').hidden=true;
 $('history').replaceChildren();
 $('history-detail').replaceChildren();
 for(const key of ['history-title','history-status','grade-status','docs-status','threshold'])text(key,'');
 $('global-error').hidden=true;
 text('person','Chọn lớp và học viên để xem bài.');
 teacherStatus67('');
 return teacherReadGeneration;
}

function checkedTeacherReport67(data,classId,studentRef){
 if(data?.readonly!==true||data.identity?.ownerId!==studentRef||String(data.identity.courseId)!==String(classId)||data.content?.code!==code){
  throw Error('Bài trả về chưa khớp với học viên và lớp đã chọn.');
 }
 const report=data.supportReport67;
 return typeof report==='string'&&report.trim()
  ?'Ôn trước bài · '+report
  :'Chưa có dữ liệu ôn trước cho lượt này.';
}

async function teacherWork(classId,studentRef,attemptId){
 const generation=clearTeacherWork67();
 if(!classId||!studentRef)return;
 accessRevoked=false;
 text('person','Đang mở bài…');
 teacherStatus67('Đang tải bài và tiến độ ôn…');
 try{
  const data=await request(`/teacher/work/${classId}/${studentRef}`);
  if(generation!==teacherReadGeneration)return;
  const report=checkedTeacherReport67(data,classId,studentRef);
  content=data.content;
  person=data.identity;
  draft=data.draft;
  await render();
  if(generation!==teacherReadGeneration)return;
  $('teacher-pick').hidden=false;
  fillBody(draft.body);
  text('save-status','Nháp học viên · Chỉ xem');
  teacherStatus67(report);
  await history();
  if(attemptId&&generation===teacherReadGeneration)await historyDetail(attemptId);
 }catch(error){
  if(generation!==teacherReadGeneration)return;
  clearTeacherWork67();
  $('teacher-student').value='';
  if(error.status===401||error.status===403){
   teacherStatus67('Chưa xác nhận được quyền xem. Hãy đăng nhập lại bằng tài khoản giảng viên có quyền với lớp này.');
  }else{
   teacherStatus67('Chưa mở được đúng bài. Hãy chọn lại tên học viên để thử lại.');
  }
 }
}
function downloadDraft(){const blob=new Blob([JSON.stringify(body(),null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=code+'-ban-dang-nhap.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
function fatal(e){if($('history-dialog').open)text('history-status',problem(e));if(!$('access').hidden)$('access-retry').hidden=false;text('global-error',problem(e));$('global-error').hidden=false;}
$('access-retry').onclick=()=>location.reload();
$('student').onchange=entryReady;
$('class').onchange=()=>loadRoster($('class').value).catch(fatal);$('student-form').onsubmit=async e=>{e.preventDefault();try{await login($('class').value,$('student').value);}catch(err){text('access-status',problem(err));}};
$('teacher-entry').onclick=()=>{if(loginPending)return;params.set('teacher','1');params.set('mode','teacher');try{window.history.replaceState(window.history.state,'',location.pathname+'?'+params);}catch{/* URL không được chặn xử lý bài hoặc màn đang xem. */}teacher().catch(fatal);};
$('retry-login').onclick=()=>teacher().catch(fatal);
$('teacher-class').onchange=()=>{
 clearTeacherWork67();
 loadRoster($('teacher-class').value,true).catch(fatal);
};
$('teacher-student').onchange=()=>teacherWork($('teacher-class').value,$('teacher-student').value).catch(fatal);
$('teacher-logout').onclick=async()=>{clearTeacherWork67();try{await request('/teacher/logout',{method:'POST'});stopObservation();identityGeneration++;view?.destroy();const next=new URL(location.href);next.searchParams.set('teacher','1');next.searchParams.set('mode','teacher');next.searchParams.set('assignmentCode',code);next.searchParams.delete('fresh');location.href=next.href;}catch(e){fatal(e);}};
$('submit').onclick=submit;$('save-retry').onclick=()=>flush().catch(saveFailed);$('download-draft').onclick=downloadDraft;$('history-refresh').onclick=()=>history().catch(fatal);$('close-history').onclick=()=>{$('history-view').hidden=true;};$('close-history-dialog').onclick=()=>$('history-dialog').close();let outside=false;const historyDialog=$('history-dialog');historyDialog.onpointerdown=e=>{const r=historyDialog.getBoundingClientRect();outside=e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom;};historyDialog.onpointerup=e=>{const r=historyDialog.getBoundingClientRect();if(outside&&(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom))historyDialog.close();outside=false;};historyDialog.onclose=()=>$('history-button').focus({preventScroll:true});
$('change-person').onclick=async()=>{try{if(!accessRevoked)await flush();await request('/student/logout',{method:'POST'});stopObservation();identityGeneration++;view?.destroy();if(audioUrl)URL.revokeObjectURL(audioUrl);audioUrl=null;clearTimeout(pollTimer);token='';person=null;storage.remove(sessionKey);if(!classroomIntent||classroomMapped)await memory.forget();const next=new URL(location.href);next.searchParams.set('assignmentCode',code);next.searchParams.set('fresh','1');next.searchParams.set('mode','student');next.searchParams.delete('teacher');next.searchParams.delete('classId');next.searchParams.delete('studentRef');location.href=next.href;}catch(e){saveFailed(e);}};
$('new-run').onclick=async()=>{if(accessRevoked)return;if(!confirm('Bắt đầu lượt luyện mới? Nháp và các lần nộp cũ vẫn được giữ trong lịch sử.'))return;try{await flush();draft=await request('/reset',{method:'POST',body:{baseRevision:draft.revision,mutationId:crypto.randomUUID()}});journalBinding=null;stopObservation();fillBody(draft.body,{restart:true});bindJournal(draft.listeningJournal);backup();feedbackRevision='';view.setFeedback(null);text('grade-status','Đã mở lượt luyện mới.');await history();}catch(e){saveFailed(e);}};
window.addEventListener('beforeunload',e=>{if(dirty||pendingSave){backup();e.preventDefault();e.returnValue='';}});
window.addEventListener('pagehide',()=>{stopObservation();view?.stop();});
window.addEventListener('pageshow',e=>{if(e.persisted)watchAttempt();});
memory.subscribe(()=>{if(person&&!readonly&&!classroomIntent)warning('Người đã nhớ ở tab khác vừa đổi. Bài và nháp tại tab này vẫn giữ đúng người đang làm.');});
try{config=await request('/config');$('fixture-status').hidden=!config.fixture;const oldAlias=code==='67-listening-scandinavian-studies'&&params.get('assignmentCode')==='67-listening-02';if(params.get('assignmentCode')&&params.get('assignmentCode')!==code&&!oldAlias)throw Error('Mã trong link không khớp bài Listening này.');if(oldAlias||code==='67-listening-scandinavian-studies'&&location.pathname.endsWith('/lesson-2.html')){const canonical=new URL(location.href);canonical.pathname=canonical.pathname.replace('/lesson-2.html','/scandinavian-studies.html');canonical.searchParams.set('assignmentCode',code);try{window.history.replaceState(null,'',canonical);}catch{/* URL không được chặn xử lý bài hoặc màn đang xem. */}}if(readonly)await teacher();else await access();}catch(e){
  if(!readonly&&!person&&$('student-form').hidden){
    text('access-title','Chọn tên của bạn');
    if(!$('access').querySelector('select:not(#student-form select)'))$('access-status').insertAdjacentHTML('afterend','<label class="field">Lớp<select disabled><option>Chọn lớp của bạn</option></select></label><label class="field">Học viên<select disabled><option>Chọn tên của bạn</option></select></label>');
  }
  text('access-status',problem(e));$('access-retry').hidden=false;}
