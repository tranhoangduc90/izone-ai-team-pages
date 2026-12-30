import {isTeacherSessionChange} from '../../shared/teacher-comment-session.mjs?v=20261227';
import {commentOwnerKey} from '../js/teacher-comment-recovery.mjs?v=2';
import '../../shared/teacher-single-sign-on.js?v=20261026-startup2&startup=20261026-v2';
import {createTeacherAuthState} from '../../shared/teacher-auth-state.js?v=20261026-startup2';
import {card,ordered,rowState,states,patchHTML,patchThreads,names,approval,stepLabel,jobText,stamp,writingProgressLabel} from './teacher-dashboard.mjs?v=20261204-fashion-preparation';
import {createFashionPreparation} from './teacher-fashion-preparation.mjs?v=20261204-fashion-preparation';
import {keepReadingPosition} from './teacher-reading-position.mjs?v=20261117';
import {workflowFor,isWhole,isMulti,isPrepared,isOpinion,bodyKey,bodyIndexOf} from '../shared/workflow.mjs?v=20261109-l3-v1&ideas=20261215-ideas';
import {teacherBodies,syncTeacherIdeas} from '../shared/multi-body-teacher.mjs?v=20261109-l3-v1&ideas=20261215-ideas';
import {OUTLINE_DIRECTIONS,isBodyOutline} from '../shared/workflow.mjs?v=20261109-l3-v1&ideas=20261215-ideas';
import {relationMessages} from '../shared/body-outline-ui.mjs?v=20261109-l3-v1&ideas=20261215-ideas';
const outline=isBodyOutline(globalThis.handout67Lesson||{});
const multi=isMulti(globalThis.handout67Lesson||{});
import {classQuery,resolveClassRef} from '../js/class-selection.js';
const whole=isWhole(globalThis.handout67Lesson||{});
const {order:ORDER,fields:FIELDS}=workflowFor(globalThis.handout67Lesson||{});
import {renderActivityList,renderActivityDetail} from './activity-ui.mjs?v=20261117-pinned';
import {savedContent,threadsView,selectionOffsets,fieldHash,installStyles} from '../lesson5-thu/features.mjs?v=20261007-1';
installStyles();
// Nhận cookie giảng viên riêng, đọc tiến độ/bài và ghi góp ý vào đúng phiên/phần.
// Không lưu credential Google trong localStorage. Lỗi giữ lời góp ý để thử lại.
const base=(globalThis.handout67ApiBase||'https://ducizone.ddns.net/api/handout67/v1')+'/teacher';
const lessonActivity=globalThis.handout67Lesson?.activity||'lesson5';
const $=id=>document.getElementById(id);
let studentPreview = null;
function closeStudentPreview() {
 studentPreview?.close();
 studentPreview=null;
}
function installStudentPreview(){
 if(lessonActivity!=='lesson5'||readOnly||document.body?.dataset?.teacherStudentPreview!=='1')return;
 const trigger=document.createElement('button');
 trigger.type='button';
 trigger.className='secondary';
 trigger.textContent='Xem như học viên';
 const status=document.createElement('p');
 status.className='fine-print';
 status.setAttribute('role','status');
 $('detail-refresh').before(trigger);
 $('detail-meta').after(status);
 trigger.addEventListener('click',async()=>{
  const target=selected;
  if(!target||trigger.disabled)return;
  const classRef=$('class-select').value;
  const current=epoch;
  const matches=()=>current===epoch&&selected===target&&$('detail').open&&$('class-select').value===classRef;
  trigger.disabled=true;
  status.textContent='Đang đọc bài hiện tại…';
  try{
   const list=await request('/students?class='+encodeURIComponent(classRef)+'&activity=lesson5');
   if(!matches())return;
   const row=list.students.find(person=>person.studentRef===target.studentRef);
   if(!row)throw Error('Học viên không còn trong danh sách lớp bạn được xem.');
   const source=row.sessionRef?(await request('/sessions/'+encodeURIComponent(row.sessionRef))).session:null;
   if(!matches())return;
   const [{copyLesson5},{showStudentPreview}]=await Promise.all([
    import('./student-preview-state.mjs?v=1'),import('./teacher-student-preview.mjs?v=1')
   ]);
   if(!matches())return;
   closeStudentPreview();
   const copy=copyLesson5({lesson:globalThis.handout67Lesson,classRef,row,source},crypto.randomUUID());
   studentPreview=showStudentPreview(copy,trigger);
   status.textContent='';
  }catch(error){
   if(matches())status.textContent=error.status===401||error.status===403?
    'Phiên giảng viên không còn quyền xem bài này.':'Chưa mở được bản sao. Kiểm tra lớp và học viên rồi thử lại.';
  }finally{
   trigger.disabled=false;
   if(!matches())status.textContent='';
  }
 });
}

const fashionLesson=lessonActivity==='lesson9';
const pinnedRefresh=['lesson5','lesson7'].includes(lessonActivity)&&document.body?.dataset.pinnedRefresh!==undefined;
const preserveReading=pinnedRefresh||fashionLesson;
const refreshPreview=lessonActivity==='lesson5'&&pinnedRefresh&&new URLSearchParams(globalThis.location?.search).get('preview')==='refresh';
const readOnly=refreshPreview||lessonActivity==='lesson4';
if(readOnly)document.body.dataset.handoutReadOnly='true';
if(pinnedRefresh){
 const icon=document.createElement('span');
 icon.className='refresh-preview-icon';
 icon.textContent='↻';
 icon.setAttribute('aria-hidden','true');
 $('refresh').prepend(icon);
 $('refresh').setAttribute('aria-label','Cập nhật');
}
if(refreshPreview){
 const label=document.createElement('p');
 label.className='refresh-preview-label';
 label.textContent='Bản xem trước · Dữ liệu thật · Chỉ đọc';
 $('updated').before(label);
}
if(pinnedRefresh||lessonActivity==='lesson4'){
 const library=document.createElement('a');
 library.href='../library67.html';
 library.id='handout-library-link';
 library.textContent='Thư viện handout Writing 67';
 library.className='fine-print';
 $('updated').after(library);
}
const authView=createTeacherAuthState({panel:$('login'),notice:$('teacher-startup-status'),retry:()=>boot(),hideOnReady:true});
let googleSetup;
async function setupGoogle(){
 if(googleSetup)return googleSetup;
 googleSetup=(async()=>{
  const {clientId}=await request('/config');
  if(!window.google?.accounts?.id)await new Promise((resolve,reject)=>{const script=document.createElement('script');script.src='https://accounts.google.com/gsi/client';script.onload=resolve;script.onerror=()=>{script.remove();reject(Error('Chưa tải được đăng nhập Google. Hãy thử lại.'));};document.head.append(script);});
  window.google.accounts.id.initialize({client_id:clientId,callback:login,auto_select:false});
  window.google.accounts.id.renderButton($('google-signin'),{theme:'outline',size:'large',text:'signin_with',locale:'vi'});
 })().catch(error=>{googleSetup=null;throw error;});return googleSetup;
}
const escape=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const labels={si1:'Cả chuỗi ý 1',si2:'Cả chuỗi ý 2',topic:'Topic sentence và idea',b1:'Điểm B · Ý 1',a1:'Điểm A · Ý 1',x1:'Cầu nối X · Ý 1',b2:'Điểm B · Ý 2',a2:'Điểm A · Ý 2',x2:'Cầu nối X · Ý 2',idea1:'Idea 1',idea2:'Idea 2',topicSentence:'Topic sentence'};
if(multi)for(const b of [1,2]){for(const [k,v] of Object.entries({...labels}))if(!bodyIndexOf(k))labels[bodyKey(b,k)]=v+' · Thân bài '+b;for(const [k,v] of Object.entries({...names}))if(!bodyIndexOf(k))names[bodyKey(b,k)]=v+' · Thân bài '+b;}
if(outline)for(const n of [1,2]){
 labels[bodyKey(n,'topic')]='Thân bài '+n;
 labels[bodyKey(n,'topicSentence')]=names[bodyKey(n,'topicSentence')]='Thông điệp chung';
}
if(isPrepared(globalThis.handout67Lesson||{})){labels.outline='Kế hoạch idea hai thân bài';labels.chosenSolution='Phương án học viên chọn';names.outline=labels.outline;names.chosenSolution=labels.chosenSolution;}
if(isOpinion(globalThis.handout67Lesson||{})){for(const [key,label] of Object.entries({agreementLevel:'Mức độ đồng ý',positionLimit:'Giới hạn hoặc điều kiện',chosenSolution:'Phương án học viên ủng hộ'})){labels[key]=label;names[key]=label;}}
const statuses={draft:'Chưa check',passed:'Đã đạt',revision:'Cần sửa',pending:'Đang chấm',technical_error:'Gặp lỗi'};
if(whole)$('comment-section').innerHTML=ORDER.map(k=>`<option value="${k}">${labels[k]}</option>`).join('');
let epoch=0,rows=[],selected=null,timer=null,loading=false,sending=false,detailSequence=0,detailVersion=null,authBusy=false,actorEmail='';
let activitySequence=0,activityRef=null,activityEvents=[],activityCursor=null;
let detailSession=null,composer=null,activeClass='';
let readGeneration=0;
let pendingManualRefresh=false;
const preparationPanel=fashionLesson?document.createElement('section'):null;
if(preparationPanel)$('detail-content').after(preparationPanel);
const preparation=preparationPanel?createFashionPreparation({
 panel:preparationPanel,
 request,scope:()=>({epoch,classRef:$('class-select').value,studentRef:selected?.studentRef}),
 redraw:()=>renderRows(true),
}):null;
let writingProgress=new Map(),writingClass='',writingReadAt=0,writingRead=null;
function showWritingProgress(){
 if(lessonActivity!=='lesson5')return;
 const students=$('students');
 const render=()=>{
  for(const button of students.querySelectorAll('[data-student]')){
   const label=writingProgressLabel(writingProgress.get(button.dataset.student));
   let note=button.querySelector('[data-writing-progress]');
   if(!label){note?.remove();continue;}
   if(!note){note=document.createElement('p');note.className='fine-print';note.dataset.writingProgress='';button.append(note);}
   const text='Thân bài 2 · '+label;
   if(note.textContent!==text)note.textContent=text;
  }
 };
 if($('detail').open)render();else keepReadingPosition(window,students,'[data-student]',render,node=>node.dataset.student);
 let link=$('lesson5-review-link');
 const item=selected&&writingProgress.get(selected.studentRef);
 if(typeof item?.submissionId!=='string'||!item.submissionId){link?.remove();return;}
 if(!link){link=document.createElement('a');link.id='lesson5-review-link';link.className='text-button';link.target='_blank';link.rel='noopener noreferrer';link.textContent='Xem bài viết ↗';$('detail-refresh').before(link);}
 const url=new URL('../../homework-writing/',location.href);
 url.search=new URLSearchParams({mode:'teacher',workspace:'k67',submission:item.submissionId});
 if(link.href!==url.href)link.href=url.href;
}
async function refreshWritingProgress(classRef,current,force){
 if(lessonActivity!=='lesson5'||!pinnedRefresh||refreshPreview||!globalThis.IzoneTeacherSso||!/^IC[0-9]+$/.test(classRef))return;
 if(writingClass!==classRef){writingClass=classRef;writingProgress=new Map();writingReadAt=0;showWritingProgress();}
 if(writingRead?.classRef===classRef||!force&&Date.now()-writingReadAt<15000)return;
 const attempt={classRef};writingRead=attempt;writingReadAt=Date.now();
 try{
  const response=await fetch('https://ducizone.ddns.net/homework-writing67-api/api/teacher/lesson5-progress?class='+encodeURIComponent(classRef),
   {credentials:'include',cache:'no-store',signal:AbortSignal.timeout(6500)});
  if(current!==epoch||writingRead!==attempt||classRef!==$('class-select').value)return;
  if([401,403,404].includes(response.status)){writingProgress.clear();showWritingProgress();return;}
  if(!response.ok)return;
  const data=await response.json();
  if(current!==epoch||writingRead!==attempt||classRef!==$('class-select').value||data.classRef!==classRef||!Array.isArray(data.students))return;
  writingProgress=new Map(data.students.map(row=>[row.studentRef,row]));showWritingProgress();
 }catch{}finally{if(writingRead===attempt)writingRead=null;}
}
function syncLibraryLink(){
 const link=$('handout-library-link');
 if(link&&activeClass)link.href='../library67.html?class='+encodeURIComponent(activeClass);
}
const hasThreadDraft=()=>!!composer||!!$('comment-text').value.trim()||[...document.querySelectorAll('[data-thread-reply] textarea')].some(el=>el.value.trim());
// A dialog can be closed while its unsent comments still belong to the last detail.
const pendingComments=new Map();
let openedKey=null,identityGeneration=0;
function retainComments(){
 if(!openedKey||!hasThreadDraft())return;
 const replies=new Map();
 for(const form of document.querySelectorAll('[data-thread-reply]')){
  if(form.elements.body.value)replies.set(form.dataset.threadReply,{text:form.elements.body.value,id:form.dataset.requestId,body:form.dataset.requestBody});
 }
 pendingComments.set(openedKey,{section:$('comment-section').value,text:$('comment-text').value,replies,composer});
}
function recoverComments(session){
 const member=rows.find(row=>row.studentRef===selected?.studentRef&&row.sessionRef===session.ref);
 if(!member||session.ref!==selected.ref||readOnly)return;
 if((session.studentRef!=null&&session.studentRef!==member.studentRef)||
    (session.classRef!=null&&session.classRef!==activeClass)||
    (session.activitySlug!=null&&session.activitySlug!==lessonActivity))return;
 openedKey=commentOwnerKey(actorEmail,lessonActivity,{studentRef:member.studentRef,classRef:activeClass,sessionRef:session.ref});
 const saved=pendingComments.get(openedKey);
 if(!saved)return;
 pendingComments.delete(openedKey);
 $('comment-section').value=saved.section;
 $('comment-text').value=saved.text;
 const extra=[];
 for(const form of document.querySelectorAll('[data-thread-reply]')){
  const draft=saved.replies.get(form.dataset.threadReply);
  if(!draft)continue;
  saved.replies.delete(form.dataset.threadReply);
  form.elements.body.value=draft.text;
  if(draft.id&&draft.body===draft.text.trim()){form.dataset.requestId=draft.id;form.dataset.requestBody=draft.body;}
  const panel=form.closest('details');if(panel)panel.open=true;
 }
 for(const draft of saved.replies.values())extra.push(draft.text);
 if(saved.composer){
  const c=saved.composer;
  const target=[...$('detail-content').querySelectorAll('[data-select-field]')].find(node=>node.dataset.selectField===c.field);
  const field=target?.closest('.saved-field');
  if(field){
   composer=c;c.epoch=epoch;
   field.append(c.form);
   c.form.querySelector('.thread-status').textContent='Đã giữ nháp trong thẻ. Kiểm tra lại đoạn đã chọn trước khi gửi.';
  }else extra.push(c.form.elements.body.value);
 }
 $('comment-status').textContent='Đã khôi phục nháp trong thẻ. Kiểm tra trao đổi đã lưu trước khi gửi.';
 for(const text of extra){
  const box=document.createElement('p');
  box.textContent='Vị trí cũ không còn. Bạn có thể chép lại góp ý: '+text;
  $('detail-content').append(box);
 }
}
function sessionChanged(event){
 if(isTeacherSessionChange(event.key))clearTeacherView();
}
function clearTeacherView(denial){
 closeStudentPreview();
 identityGeneration++;epoch++;readGeneration++;detailSequence++;activitySequence++;
 clearTimeout(timer);
 $('dashboard').hidden=true;
 $('detail').hidden=true;
 $('detail').close();
 retainComments();
 openedKey=null;actorEmail='';rows=[];selected=null;activeClass='';
 detailSession=null;detailVersion=null;composer=null;
 loading=false;sending=false;authBusy=false;pendingManualRefresh=false;
 writingProgress.clear();writingRead=null;writingReadAt=0;writingClass='';
 activityRef=null;activityEvents=[];activityCursor=null;
 preparation?.reset();
 for(const id of ['detail-name','detail-meta','detail-content','students','summary','class-select','comment-status','updated']){
  $(id).textContent='';delete $(id).dataset.readHtml;
 }
 delete $('detail-content').dataset.session;
 $('comment-form').hidden=true;$('comment-submit').disabled=true;
 $('comment-text').value='';$('search').value='';
 $('error').hidden=true;$('login-error').hidden=true;
 if(denial){
  authView.failed(denial);
  if(denial.status===401){
   authView.signedOut();
   if(!globalThis.handout67ApiBase?.startsWith('http://127.0.0.1:3199/'))setupGoogle().catch(e=>report(e,'login-error'));
  }
 }
 else boot();
}
window.addEventListener?.('storage',sessionChanged);
async function request(path,method='GET',body){
 if(readOnly&&method!=='GET'&&path!=='/session')throw Error('HANDOUT_READ_ONLY');
 if(multi&&body){const b=bodyIndexOf(body.field||body.section||detailSession?.commentThreads?.find(t=>t.ref===body.threadRef)?.field);if(b!==null)body={...body,bodyIndex:b};}
 const payload=body===undefined?undefined:JSON.stringify(body);
 const requestEpoch=epoch;
 let response,value;
 for(let i=0;i<2;i++){
  if(requestEpoch!==epoch)throw Object.assign(new Error('IDENTITY_CHANGED'),{status:401});
  try{response=await fetch(base+path,{method,credentials:'include',cache:'no-store',redirect:'error',signal:AbortSignal.timeout(15000),headers:{'Content-Type':'application/json',...(method==='GET'?{}:{'X-Handout67-CSRF':'1'})},...(payload===undefined?{}:{body:payload})});value=await response.json();break;}catch(e){if(i===1)throw e;}
 }
 if(requestEpoch!==epoch)throw Object.assign(new Error('IDENTITY_CHANGED'),{status:401});
 if(actorEmail&&(response.status===401||response.status===403)&&
    (path.startsWith('/students?')||path.startsWith('/sessions/'))){
  const denied=Object.assign(Error('TEACHER_ACCESS_CHANGED'),{status:response.status});
  clearTeacherView(denied);
  throw denied;
 }
 if(!response.ok||value.ok!==true)throw Object.assign(new Error(value.error||'TECHNICAL_FAILURE'),{status:response.status});return value;
}
function errorText(error){return error.message==='COMMENT_VERSION_CONFLICT'?'Trao đổi vừa thay đổi. Kiểm tra trạng thái mới trước khi xác nhận lại; lời trả lời đang nhập được giữ.':error.status===409?'Học viên vừa sửa bài. Nhấn Cập nhật để đọc bài mới rồi gửi lại góp ý; lời góp ý đang nhập được giữ.':error.status===401?'Phiên đăng nhập đã hết hạn. Hãy đăng nhập lại.':error.status===403?'Tài khoản của bạn chưa có quyền xem lớp hoặc thao tác này.':'Chưa tải được dữ liệu. Hãy thử lại khi kết nối ổn định.';}
function report(error,target='error'){const node=$(target);node.textContent=errorText(error);node.hidden=false;}
function renderRows(keepPosition=false){
 const q=$('search').value.trim().toLocaleLowerCase('vi'),filter=$('status-filter').value;
 const filtered=ordered(rows.filter(r=>r.displayName.toLocaleLowerCase('vi').includes(q)&&(filter==='all'||rowState(r)===filter)),$('order').value);
 const summary=Object.entries(states).map(([key,label])=>`<button class="teacher-summary-card" data-filter="${key}" data-state="${key}" aria-pressed="${filter===key}"><span>${label}</span><strong>${rows.filter(r=>rowState(r)===key).length}</strong></button>`).join('');
 if(preserveReading)patchHTML($('summary'),summary);else $('summary').innerHTML=summary;
 const focused=document.activeElement?.dataset.student;
 const groups=new Map();for(const r of filtered){const key=r.sessionRef?r.dashboard?.priority??3:5;if(!groups.has(key))groups.set(key,[]);groups.get(key).push(r);}
 const students=[...groups].map(([key,list])=>`<section class="group"><div class="group-heading"><h2>${['Cần hỗ trợ','Lỗi hoặc chờ quá hạn','Bài đã sửa và HV trả lời','Đang làm bài','Đã thông qua','Chưa bắt đầu'][key]} <span class="group-count">${list.length}</span></h2></div><div class="teacher-students">${list.map(r=>card(r,{order:ORDER,totalFields:Object.values(FIELDS).flat().filter(k=>k!=='positionLimit').length,preparationLabel:preparation?.label(r.studentRef)})).join('')}</div></section>`).join('')||'<p class="empty">Không có học viên phù hợp.</p>';
 const list=$('students');
 if(preserveReading){
  const draw=()=>patchHTML(list,students);
  if(keepPosition===true&&!$('detail').open&&list.dataset.readHtml!==students){
   keepReadingPosition(window,list,'[data-student]',draw,card=>card.dataset.student);
  }else draw();
 }else list.innerHTML=students;
 if(focused)$('students').querySelector(`[data-student="${CSS.escape(focused)}"]`)?.focus({preventScroll:true});
 const description=`${filtered.length}/${rows.length} học viên · hỗ trợ và bài đáng chú ý lên trước`;
 if($('list-description').textContent!==description)$('list-description').textContent=description;
 if(pinnedRefresh)showWritingProgress();
}
function schedule(){clearTimeout(timer);if(!$('dashboard').hidden&&!document.hidden)timer=setTimeout(()=>refresh(),5000);}
async function refresh(forceDetail=false){
 if(document.hidden||$('dashboard').hidden)return;
 if(loading){if(pinnedRefresh&&forceDetail)pendingManualRefresh=true;return;}
 clearTimeout(timer);loading=true;const generation=++readGeneration,current=epoch,classRef=$('class-select').value;
 const button=$('detail').open?$('detail-refresh'):$('refresh');
 if(pinnedRefresh&&forceDetail)button.setAttribute('aria-busy','true');
 void refreshWritingProgress(classRef,current,forceDetail);
 void preparation?.refresh(forceDetail);
 try{const value=await request('/students?class='+encodeURIComponent(classRef)+'&activity='+encodeURIComponent(lessonActivity));if(current!==epoch||classRef!==$('class-select').value)return;rows=value.students;renderRows(true);$('updated').textContent='Đã cập nhật '+new Date().toLocaleTimeString('vi-VN')+' · đọc lại sau 5 giây';$('error').hidden=true;
  if(fashionLesson&&selected&&!selected.ref)selected.ref=rows.find(row=>row.studentRef===selected.studentRef)?.sessionRef||null;
  if(selected?.ref&&!sending)await readDetail(selected.ref,{activity:forceDetail});}catch(e){if(current===epoch)report(e);}finally{if(generation===readGeneration){
  loading=false;
  if(pinnedRefresh)button.removeAttribute('aria-busy');
  const repeat=pendingManualRefresh;
  pendingManualRefresh=false;
  if(current===epoch){if(repeat)void refresh(true);else schedule();}
 }}
}
function snapshot(note){return Object.entries(note.snapshot||{}).map(([k,v])=>(labels[k]||k)+': '+v).join('\n\n');}
function renderDetail(session){
 detailSession=session;detailVersion=session.version;
 $('comment-form').hidden=readOnly;if(!readOnly&&!sending)$('comment-submit').disabled=false;
 const content=$('detail-content');
 if(content.dataset.session!==session.ref){
  content.dataset.session=session.ref;
  const field=f=>`<div class="teacher-response-field" data-field-box="${f}"><strong>${names[f]}</strong><span data-current-status="${f}" class="step-status"></span><div data-field-read="${f}"></div><div data-keywords="${f}"></div></div>`;
  content.innerHTML=`<section class="recap"><h3>Bài hiện tại · A → X → B</h3><p class="fine-print">${whole?'Mỗi ý Check chung cả chuỗi A → X → B.':'Thứ tự Check vẫn B → A → X.'} Bôi đen để góp ý đoạn hoặc chọn Comment cả phần.</p>${['idea1','idea2','topicSentence'].map(field).join('')}<div class="recap-scroll"><table class="recap-table"><thead><tr><th>Ý</th><th>Điểm đầu A</th><th>Cầu nối X</th><th>Điểm cuối B</th></tr></thead><tbody>${[1,2].map(n=>`<tr><th>Ý ${n}</th>${['a','x','b'].map(k=>`<td>${field(k+n)}</td>`).join('')}</tr>`).join('')}</tbody></table></div><div id="recap-status"></div></section><div class="teacher-detail-section-layout"><section><h3>Các phần làm bài</h3>${ORDER.map(k=>`<details class="teacher-detail-section expandable" data-history="section-${k}"><summary><span class="section-title">${labels[k]}</span><span data-section-status="${k}" class="step-status"></span><span class="expand-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M5 12h14"/><path class="vertical" d="M12 5v14"/></svg></span></summary><div class="teacher-section-body"><div data-step-read="${k}"></div><div data-history-read="${k}"></div><div data-legacy-read="${k}"></div></div></details>`).join('')}<section class="teacher-detail-vocabulary"><h3>${whole?'Một bảng từ vựng chung':'Từ vựng từng ý'}</h3><div id="vocabulary-read"></div></section><details class="activity-panel"><summary>Nhật ký hoạt động · Giữ hai tháng</summary><p class="fine-print">Lượt trước khi bật tính năng có thể thiếu nhật ký. Mở lượt chấm để xem nội dung và phản hồi AI.</p><p id="activity-state" role="status">Đang tải nhật ký…</p><div id="activity-list"></div><div id="activity-job"></div></details></section><aside class="teacher-note"><h3>Trao đổi GV–HV</h3><p class="fine-print">Đã xử lý chỉ đổi trạng thái trao đổi; không cho qua Check.</p><div id="threads-read"></div></aside></div>`;
  if(outline)content.querySelector('.recap').outerHTML=`<section class="recap"><h3>Quan điểm và hai thân bài</h3><p id="outline-teacher-stance"></p>${[1,2].map(n=>`<section class="handout-body"><h4>Thân bài ${n}</h4>${['topicSentence','idea1','idea2'].map(k=>field(bodyKey(n,k))).join('')}</section>`).join('')}<div id="recap-status"></div></section>`;
  else if(multi)content.querySelector('.recap').outerHTML=teacherBodies(globalThis.handout67Lesson,field,session);
 }
 if(multi&&session.ideaPolicy)syncTeacherIdeas(content,session);
 const d=session.dashboard;
 $('detail-meta').textContent=d?`${d.filled}/${d.totalFields||Object.keys(session.responses).length} ô · ${d.passed}/${ORDER.length} phần thông qua · ${d.checks} Check · ${d.openThreads} trao đổi mở`:'';
 if(lessonActivity==='lesson5'){
  let sourceLine=$('lesson5-outline-source');
  if(!sourceLine){
   sourceLine=document.createElement('p');
   sourceLine.id='lesson5-outline-source';sourceLine.className='fine-print';
   content.querySelector('.recap > p').after(sourceLine);
  }
  const source=session.lesson5IdeaSource;
  const lastSaved=rows.find(row=>row.sessionRef===session.ref)?.updatedAt;
  const origin=source?`${source.fields.map(f=>names[f]).join(', ')} điền ban đầu từ ${source.status==='checked'?'Homework Lesson 4':'nháp Homework Lesson 4'}`:
   (['idea1','idea2'].some(f=>session.responses[f]?.trim())?'Học viên nhập ý trong Lesson 5':'Chưa có ý đã lưu');
  const text=origin+(lastSaved?' · Cập nhật '+stamp(lastSaved):'');
  if(sourceLine.textContent!==text)sourceLine.textContent=text;
 }
 for(const f of Object.keys(session.responses)){
  // Comment đang soạn giữ hash/range gốc; bài mới vẫn cập nhật tiến độ và các vùng khác.
  const node=content.querySelector(`[data-field-read="${f}"]`);
  if(composer?.field!==f)patchHTML(node,savedContent(session,f,{teacher:true}));
  else if(composer.fieldHash){const note=composer.form.querySelector('.thread-status');if(node.dataset.currentText!==undefined&&node.dataset.currentText!==session.responses[f])note.textContent='HV vừa sửa phần này. Bản nháp/đoạn chọn được giữ trên bản trước; chọn lại đoạn trước khi gửi nếu nội dung đã đổi.';}
  if(node)node.dataset.currentText=session.responses[f];
  const k=ORDER.find(k=>FIELDS[k].includes(f)),status=session.steps[k]?.status||'draft';
  const pill=content.querySelector(`[data-current-status="${f}"]`);
  if(pill){pill.className='step-status '+status;pill.textContent=statuses[status];}
  if(node?.closest('td')){node.closest('td').dataset.status=status;node.closest('td').dataset.cell=f;}
 }
 if(outline){
  $('outline-teacher-stance').textContent='Quan điểm của cả bài · '+(OUTLINE_DIRECTIONS[session.responses.stance]||'Chưa chọn');
  content.querySelector('.teacher-detail-vocabulary').hidden=true;
 }
 patchHTML($('recap-status'),outline?`<p class="fine-print">${relationMessages[session.relation]||relationMessages.waiting}</p>`:`<p class="fine-print">${d?.passed===ORDER.length?ORDER.length+'/'+ORDER.length+' phần đã thông qua.':'Tiến độ theo các phần Check.'} ${d?.attested?d.attested+' phần do HV xác nhận được GV đồng ý.':''}</p>`);
 for(const key of ORDER){
  const depth=key.endsWith('_si2')&&session.oneIdeaBodies?.includes(bodyIndexOf(key));
  const actual=depth?key.replace('_si2','_depth'):key;
  const step=session.steps[actual],job=session.processing?.[actual];
  const pill=content.querySelector(`[data-section-status="${key}"]`);pill.className='step-status '+step.status;pill.textContent=stepLabel(!depth&&d?.stepStates[key]||step);
  patchHTML(content.querySelector(`[data-step-read="${key}"]`),`<span class="step-status ${step.status}">${stepLabel(!depth&&d?.stepStates[key]||step)}</span>${approval(step)?`<p class="approval-note">${escape(approval(step))}${step.approval?.at?" · "+stamp(step.approval.at):""}</p>`:''}${step.editedAfterApproval?`<p class="attention-line">Đã sửa sau khi thông qua · ${stamp(step.editedAt)}. Tiến độ giữ nguyên; nhận xét cũ chưa đánh giá nội dung mới.</p>`:''}${job?`<p class="job-line">${escape(jobText(key,job))}</p>`:''}`);
  patchHTML(content.querySelector(`[data-history-read="${key}"]`),[...step.history].reverse().map(h=>`<details class="detail-comments expandable" data-history="${escape(h.jobRef||h.number)}"><summary><span class="section-title">Lần ${h.number} · ${statuses[h.status]}${(depth?Object.keys(h.snapshot||{}):FIELDS[key]).some(f=>(h.snapshot?.[f]||'')!==(session.responses[f]||''))?' · Nhận xét bản trước':''}</span><span class="expand-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M5 12h14"/><path class="vertical" d="M12 5v14"/></svg></span></summary><div class="attempt-content"><h5>Nội dung đã gửi</h5><pre>${escape(snapshot(h))}</pre><h5>Nhận xét AI</h5><p>${escape(h.feedback)}</p></div></details>`).join('')||'<p class="fine-print">Chưa có nhận xét AI.</p>');
  patchHTML(content.querySelector(`[data-legacy-read="${key}"]`),(session.teacherComments||[]).filter(c=>c.section===key).reverse().map(c=>`<details class="detail-comments expandable"><summary><span class="section-title">Giảng viên · ${escape(c.authorName)}</span><span class="expand-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M5 12h14"/><path class="vertical" d="M12 5v14"/></svg></span></summary><div class="attempt-content"><h5>Nội dung lúc góp ý</h5><pre>${escape(snapshot(c))}</pre><h5>Nhận xét</h5><p>${escape(c.feedback)}</p></div></details>`).join(''));
 }
 patchThreads($('threads-read'),(session.commentThreads||[]).map(t=>threadsView([t],{teacher:true}).replace('Trao đổi với giảng viên','Trao đổi · '+escape(names[t.field]||t.field))).join('')||'<p class="empty">Chưa có trao đổi.</p>');
 patchHTML($('vocabulary-read'),(multi?['body1','body2']:whole?[0]:[1,2]).map(n=>{const v=session.vocabulary[multi?n:whole?0:n],status=v?.status==='ready'?'Đã có, khớp bản hiện tại':v?.status==='failed'?'Gặp lỗi; tiến độ vẫn giữ':v?'Đang tạo lại gợi ý':session.ideaPolicy?.depth?.includes(Number(String(n).at(-1)))?'Chưa mở — chờ hoàn thiện lập luận':whole?'Chưa mở — chờ cả hai ý thông qua':'Chưa mở — chờ B/A/X thông qua';return `<p><strong>${multi?'Thân bài '+n.at(-1)+' · Hai ý':n===0?'Chung cho hai ý':'Ý '+n}:</strong> ${status}${session.processing?.['vocab'+n]?'<br>'+escape(jobText('vocab'+n,session.processing['vocab'+n])):''}</p>`;}).join(''));
 if(multi)for(const b of [1,2])for(const n of [1,2])for(const k of ['a','x','b']){const v=session.vocabulary['body'+b];patchHTML(content.querySelector(`[data-keywords="${bodyKey(b,k+n)}"]`),v?.status==='ready'?`<div class="vocab">${(v.groups?.[k.toUpperCase()+n]||[]).map(w=>`<span>${escape(w.phrase)} · ${escape(w.meaningVi)}</span>`).join('')}</div>`:'');}
 else for(const n of [1,2])for(const k of ['a','x','b']){const v=session.vocabulary[whole?0:n];patchHTML(content.querySelector(`[data-keywords="${k+n}"]`),v?.status==='ready'?`<div class="vocab">${(v.groups?.[whole?k.toUpperCase()+n:k.toUpperCase()]||[]).map(w=>`<span>${escape(w.phrase)} · ${escape(w.meaningVi)}</span>`).join('')}</div>`:'');}
}
async function readDetail(ref,{activity=false}={}){
 const current=epoch,sequence=++detailSequence;
 const value=await request('/sessions/'+ref);
 if(current===epoch&&selected?.ref===ref&&sequence===detailSequence){
  const initial=$('detail-content').dataset.session!==ref;
  const draw=()=>renderDetail(value.session);
  if(preserveReading&&!initial)keepDetailPosition(draw);else draw();
  if(initial)recoverComments(value.session);
  if(initial||activity)await readActivity(ref,{preserve:preserveReading&&!initial});
 }
}
function keepDetailPosition(draw){
 const dialog=$('detail');
 keepReadingPosition(dialog,dialog,'[data-field-read], [data-history], [data-activity-event], .activity-panel, #activity-job, .thread, #comment-form',draw,
  node=>node.dataset.activityEvent?'event:'+node.dataset.activityEvent:node);
}
async function readActivity(ref,{more=false,job=null,preserve=false}={}){
 const current=epoch,sequence=++activitySequence;
 const before=more?activityCursor:null;
 if(!preserve)$('activity-state').textContent='Đang tải nhật ký…';
 try{
  const query=new URLSearchParams({limit:'50'});if(before)query.set('before',before);if(job)query.set('job',job);
  const value=await request('/sessions/'+encodeURIComponent(ref)+'/activity?'+query);
  if(current!==epoch||selected?.ref!==ref||sequence!==activitySequence)return;
  if(job)$('activity-job').innerHTML=renderActivityDetail(value.detail);
  else if(preserve&&activityRef===ref){
   // Refresh the reading pane without closing an individual log or resetting Load more.
   const hasEarlier=activityEvents.length>50;
   const refreshed=new Map(value.events.map(event=>[event.event_key,event]));
   if(hasEarlier)for(const event of activityEvents)if(!refreshed.has(event.event_key))refreshed.set(event.event_key,event);
   activityEvents=[...refreshed.values()];
   if(!hasEarlier)activityCursor=value.nextCursor;
   keepDetailPosition(()=>patchHTML($('activity-list'),renderActivityList(activityEvents,activityCursor)));
  }else{
   activityEvents=more&&activityRef===ref?[...activityEvents,...value.events]:value.events;activityRef=ref;activityCursor=value.nextCursor;
   const list=$('activity-list');
   const html=renderActivityList(activityEvents,activityCursor);
   if(pinnedRefresh)patchHTML(list,html);else list.innerHTML=html;
   $('activity-job').innerHTML='';
  }
  $('activity-state').textContent='Nhật ký của đúng phiên đang xem · Giờ Việt Nam';
 }catch(e){if(current===epoch&&selected?.ref===ref&&sequence===activitySequence)$('activity-state').textContent=errorText(e)+' Nhật ký chưa được tải; dữ liệu bài làm vẫn giữ.';}
}
async function openDetail(studentRef){
 if(sending)return;
 const row=rows.find(r=>r.studentRef===studentRef);if(!row)return;
 // Hủy lượt đọc nhật ký trước khi thay DOM, kể cả khi mở lại cùng một bài.
 if($('detail-content').dataset.session===row.sessionRef&&detailSession){selected={studentRef,ref:row.sessionRef};$('detail').hidden=false;if(!$('detail').open)$('detail').showModal();if(pinnedRefresh)showWritingProgress();void preparation?.detail();void readDetail(row.sessionRef,{activity:true}).catch(e=>report(e));return;}
 if(hasThreadDraft()&&!window.confirm('Có lời góp ý chưa gửi. Bỏ bản nháp này để mở bài khác?'))return;
 openedKey=null;composer=null;detailSession=null;
 const current=epoch;detailVersion=null;detailSequence++;activitySequence++;selected={studentRef,ref:row.sessionRef};$('detail').hidden=false;if(!$('detail').open)$('detail').showModal();$('detail-name').textContent=row.displayName;delete $('detail-content').dataset.session;$('detail-content').textContent=row.sessionRef?'Đang tải bài…':fashionLesson?'Handout Lesson 9 chưa bắt đầu.':'Học viên chưa bắt đầu bài làm.';$('comment-form').hidden=true;$('comment-submit').disabled=true;$('comment-text').value='';$('comment-status').textContent='';
 $('detail').scrollTop=0;
 if(fashionLesson)$('detail-meta').textContent='';
 void preparation?.detail();
 if(pinnedRefresh)showWritingProgress();
 if(row.sessionRef){try{await readDetail(row.sessionRef);}catch(e){if(current===epoch&&selected?.ref===row.sessionRef)report(e);}}
}
async function enter(){
 const current=++epoch;
 preparation?.reset();
 if(pinnedRefresh){
  delete $('summary').dataset.readHtml;
  delete $('students').dataset.readHtml;
  $('refresh').removeAttribute('aria-busy');
  $('detail-refresh').removeAttribute('aria-busy');
  pendingManualRefresh=false;
 }
 const result=await request('/classes?activity='+encodeURIComponent(lessonActivity));if(current!==epoch)return;
 $('class-select').innerHTML=result.classes.map(c=>`<option value="${escape(c.classRef)}">${escape(c.className)}</option>`).join('');
 if(!result.classes.length)throw Object.assign(new Error('TEACHER_FORBIDDEN'),{status:403});
 // Mã từ link chỉ chọn trong danh sách máy chủ đã cấp quyền, không tự mở thêm lớp.
 const requested=classQuery(location.search)||document.body.dataset.classRef||'';
 const matched=resolveClassRef(result.classes,requested);
 if(requested&&!matched)throw Object.assign(new Error('TEACHER_FORBIDDEN'),{status:403});
 if(matched)$('class-select').value=matched;
 activeClass=$('class-select').value;
 syncLibraryLink();
 authView.ready();$('dashboard').hidden=false;await refresh();if(current!==epoch)return;schedule();
}
async function login(response){if(authBusy)return;const identity=identityGeneration;authBusy=true;try{const result=await request('/session','POST',{credential:response.credential});actorEmail=result.reviewer.email;await enter();if(identity===identityGeneration)$('login-error').hidden=true;}catch(e){if(identity===identityGeneration)report(e,'login-error');}finally{if(identity===identityGeneration)authBusy=false;}}
$('refresh').addEventListener('click',()=>refresh(true));$('search').addEventListener('input',renderRows);$('status-filter').addEventListener('change',renderRows);$('order').addEventListener('change',renderRows);$('summary').addEventListener('click',event=>{const b=event.target.closest('[data-filter]');if(b){$('status-filter').value=$('status-filter').value===b.dataset.filter?'all':b.dataset.filter;renderRows();}});
$('detail-refresh').addEventListener('click',()=>refresh(true));
$('class-select').addEventListener('change',()=>{
 if(sending||hasThreadDraft()&&!window.confirm('Có lời góp ý chưa gửi. Bỏ bản nháp này để chuyển lớp?')){$('class-select').value=activeClass;return;}
 closeStudentPreview();openedKey=null;activeClass=$('class-select').value;syncLibraryLink();epoch++;readGeneration++;loading=false;clearTimeout(timer);rows=[];preparation?.reset();renderRows();selected=null;composer=null;detailSession=null;detailVersion=null;$('comment-text').value='';$('detail-content').innerHTML='';delete $('detail-content').dataset.session;$('detail').close();$('detail').hidden=true;void refresh();
 if(pinnedRefresh){pendingManualRefresh=false;$('refresh').removeAttribute('aria-busy');$('detail-refresh').removeAttribute('aria-busy');}
});
$('students').addEventListener('click',event=>{const b=event.target.closest('[data-student]');if(b)void openDetail(b.dataset.student);});
// Đóng popup chỉ ẩn; giữ nguyên bản nháp, form, phần mở để tiếp tục khi mở lại.
function closeDetail(){if(sending)return;closeStudentPreview();const studentRef=selected?.studentRef;selected=null;preparation?.clearDetail();detailSequence++;activitySequence++;$('detail').close();$('detail').hidden=true;const trigger=$('students').querySelector(`[data-student="${studentRef}"]`);trigger?.focus();trigger?.scrollIntoView({block:'nearest',behavior:'instant'});}
$('close-detail').addEventListener('click',closeDetail);
let backdropDown=false;
const outside=e=>{const r=$('detail').getBoundingClientRect();return e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom;};
$('detail').addEventListener('pointerdown',e=>{backdropDown=e.target===$('detail')&&outside(e);});
$('detail').addEventListener('pointerup',e=>{if(backdropDown&&e.target===$('detail')&&outside(e))closeDetail();backdropDown=false;});
$('detail').addEventListener('click',event=>{
 const marked=event.target.closest('[data-threads]');if(marked){showThreads(marked.dataset.threads);return;}
 const button=event.target.closest('button');if(!button||!selected?.ref)return;
 if(button.dataset.commentField){void startComposer(button.closest('.saved-field').querySelector('[data-select-field]'));return;}
 if(button.dataset.threadStatus){void sendStatus(button);return;}
 if(button.dataset.logJob)void readActivity(selected.ref,{job:button.dataset.logJob});
 else if(button.dataset.logMore&&activityCursor)void readActivity(selected.ref,{more:true});
});
function showThreads(refs){
 for(const ref of refs.split(','))$('thread-'+ref)?.classList.add('highlight-thread');
 const node=$('thread-'+refs.split(',')[0]);node?.scrollIntoView({block:'center'});node?.querySelector('textarea')?.focus({preventScroll:true});
}
async function startComposer(root,range){
 if(readOnly||!root||!detailSession||sending||composer)return;
 const field=root.dataset.selectField,text=detailSession.responses[field],ref=selected?.ref,current=epoch;
 if(!text?.trim())return;
 const hash=await fieldHash(text);if(current!==epoch||selected?.ref!==ref||!root.isConnected||composer||sending)return;
 const form=document.createElement('form');form.className='comment-composer';form.dataset.commentCreate='1';
 form.innerHTML=`<strong>Comment · ${escape(labels[field]||field)}</strong>${range?`<blockquote>${escape(text.slice(range.start,range.end))}</blockquote>`:'<p>Nhận xét cả phần nội dung này.</p>'}<label>Lời góp ý<textarea name="body" required maxlength="5000" placeholder="Nhập nhận xét cho học viên…"></textarea></label><button class="primary" type="submit">Gửi comment</button><button class="secondary" type="button" data-cancel-comment>Hủy</button><p class="thread-status" role="status"></p>`;
 composer={form,field,fieldHash:hash,range,ref,epoch:current};root.closest('.saved-field').append(form);form.elements.body.focus();
 form.querySelector('[data-cancel-comment]').addEventListener('click',()=>{if(sending)return;form.remove();composer=null;root.focus();});
}
for(const eventName of ['mouseup','keyup'])$('detail-content').addEventListener(eventName,event=>{
 const root=event.target.closest('[data-select-field]');if(!root)return;
 const range=selectionOffsets(root,window.getSelection());if(range)void startComposer(root,range);
});
$('detail-content').addEventListener('keydown',event=>{if(['Enter',' '].includes(event.key)&&event.target.dataset.threads){event.preventDefault();showThreads(event.target.dataset.threads);}});
async function sendStatus(button){
 if(sending||composer||!selected?.ref)return;const ref=selected.ref,current=epoch;
 sending=true;button.disabled=true;detailSequence++;
 try{const value=await request('/sessions/'+ref+'/threads','POST',{action:'status',threadRef:button.dataset.threadStatus,status:button.dataset.status,expectedCommentVersion:detailSession.commentVersion||0,requestId:crypto.randomUUID(),expectedActor:actorEmail});if(current===epoch&&selected?.ref===ref)renderDetail(value.session);}
 catch(e){if(current===epoch){
  report(e);
  if(e.message==='COMMENT_VERSION_CONFLICT')try{
   const latest=await request('/sessions/'+ref);if(current===epoch&&selected?.ref===ref)renderDetail(latest.session);
  }catch(readError){if(current===epoch)report(readError);}
 }}
 finally{if(current===epoch)sending=false;button.disabled=false;}
}
$('detail-content').addEventListener('submit',async event=>{
 const form=event.target.closest('[data-thread-reply],[data-comment-create]');if(!form)return;event.preventDefault();
 if(sending||!selected?.ref)return;const body=form.elements.body.value.trim();if(!body)return;
 const creation=!!form.dataset.commentCreate,c=creation?composer:null,ref=selected.ref,current=epoch;
 if(!creation&&composer){$('comment-status').textContent='Hãy gửi hoặc hủy comment đang soạn trước khi trả lời trao đổi khác; bản nháp đang được giữ.';return;}
 if(creation&&(!c||c.ref!==ref||c.epoch!==current))return;
 if(form.dataset.requestBody!==body){form.dataset.requestBody=body;form.dataset.requestId=crypto.randomUUID();}
 const input={action:creation?'create':'reply',body,requestId:form.dataset.requestId,expectedActor:actorEmail,...(creation?{field:c.field,fieldHash:c.fieldHash,...(c.range?{range:c.range}:{})}:{threadRef:form.dataset.threadReply})};
 const button=form.querySelector('button[type="submit"]'),status=form.querySelector('.thread-status');sending=true;detailSequence++;button.disabled=true;form.elements.body.disabled=true;status.dataset.state='pending';status.textContent='Đang gửi…';
 try{
  const value=await request('/sessions/'+ref+'/threads','POST',input);
  if(current!==epoch||selected?.ref!==ref)return;
  form.elements.body.value='';status.textContent='Đã lưu trao đổi.';delete form.dataset.requestId;delete form.dataset.requestBody;composer?.form.remove();composer=null;renderDetail(value.session);await readActivity(ref);if(current!==epoch)return;$('comment-status').textContent='Đã lưu trao đổi; học viên đọc được trên bài của mình.';
 }catch(e){if(current===epoch&&selected?.ref===ref){status.dataset.state='error';status.textContent=e.message==='COMMENT_CONTENT_CHANGED'?'Nội dung trích đã thay đổi. Lời góp ý vẫn giữ; sao chép rồi hủy, cập nhật bài và chọn lại đoạn.':errorText(e);}}
 finally{if(current===epoch)sending=false;button.disabled=false;form.elements.body.disabled=false;}
});
$('logout').addEventListener('click',async()=>{if(authBusy)return;if(hasThreadDraft()&&!window.confirm('Bỏ lời trao đổi chưa gửi và đăng xuất?'))return;closeStudentPreview();openedKey=null;const identity=++identityGeneration;authBusy=true;epoch++;clearTimeout(timer);selected=null;preparation?.reset();composer=null;detailSession=null;actorEmail='';rows=[];$('detail-content').innerHTML='';delete $('detail-content').dataset.session;$('detail').close();$('detail').hidden=true;$('dashboard').hidden=true;$('login').hidden=true;$('students').innerHTML='';$('comment-text').value='';try{await request('/session','DELETE');}catch(e){if(identity===identityGeneration)report(e,'login-error');}finally{if(identity!==identityGeneration)return;authBusy=false;authView.signedOut();await setupGoogle().catch(e=>report(e,'login-error'));}window.google?.accounts.id.disableAutoSelect();});
$('comment-form').addEventListener('submit',async event=>{
 event.preventDefault();if(sending||!selected?.ref||!Number.isSafeInteger(detailVersion))return;
 if(composer){$('comment-status').textContent='Hãy gửi hoặc hủy comment đang soạn trước khi gửi góp ý theo phần; bản nháp đang được giữ.';return;}
 const ref=selected.ref,current=epoch,feedback=$('comment-text').value.trim(),section=$('comment-section').value;if(!feedback)return;
 sending=true;detailSequence++;$('comment-submit').disabled=true;$('comment-status').textContent='Đang gửi góp ý…';
 try{const value=await request('/sessions/'+ref+'/comments','POST',{section,feedback,expectedActor:actorEmail,expectedVersion:detailVersion,requestId:crypto.randomUUID()});if(current!==epoch||selected?.ref!==ref)return;detailSequence++;renderDetail(value.session);if($('comment-text').value.trim()===feedback)$('comment-text').value='';$('comment-status').textContent='Đã lưu góp ý; học viên sẽ thấy ở đúng phần bài.';await readActivity(ref);if(current===epoch)await refresh();}catch(e){if(current===epoch&&selected?.ref===ref)$('comment-status').textContent=errorText(e);}finally{if(current===epoch){sending=false;$('comment-submit').disabled=false;}}
});
async function boot(){
 const identity=identityGeneration;authView.checking();
 try{const result=await request('/session');actorEmail=result.reviewer.email;await enter();}
 catch(e){
  if(identity!==identityGeneration)return;
  authView.failed(e);
  if(e.status===401){authView.signedOut();if(!globalThis.handout67ApiBase?.startsWith('http://127.0.0.1:3199/'))await setupGoogle().catch(error=>{if(identity===identityGeneration)authView.failed(error);});}
 }
}
$('detail').addEventListener('cancel',e=>{e.preventDefault();$('close-detail').click();});
document.addEventListener('visibilitychange',()=>{if(document.hidden)clearTimeout(timer);else if(!$('dashboard').hidden)void refresh();});
installStudentPreview();
void boot();
