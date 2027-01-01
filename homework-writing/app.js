import runtime from './runtime-config.js?subject=1&living=20261214-1&v=20261111-student-entry-r2&q51=1';
import {frontendConfiguration,createOnlineAccess,retryHomeworkRead} from './online-access.js?verify=3112b&subject=1&young=13&law=15&living=20261214-1&v=20261212-traffic-entry-title&q51=3&googlebudget=1&q51Results=1&q51Worksheet=20261210&picker=20261217c&verifyBuild=3112c';
import {setupRichReview} from './rich-review.js';
import {mountIntegratedReview,equalReview,locateRevision} from './integrated-review.js?reviewTitles=1&subject=2&space=6&v=20261211-q51-review-parity';
import {basicSubmissionError} from './submission-check.js';
import {vietnameseWritingError} from './submission-language.js';
import { accountIdentity, loginViewHtml, studentHomeHtml, docsViewHtml, studentViewHtml, teacherListHtml, teacherReviewHtml, operatorViewHtml, operatorLibraryHtml, operatorReviewHtml } from './views.js?subject=2&space=4&young=13&law=15&v=20261211-traffic-labels&prior=20261208-feedback-notation&googlebudget=1&q51Review=20261211-parity&tablet=1';
import { setupLoginForm } from './login-form.js';
import { draftKey, loadBackup, saveBackup, flushBackups, listBackups } from './drafts.js';
import { setupFeedbackCards } from './feedback-cards.js?v=20261208-feedback-notation';
import { feedbackTabsHtml, setupFeedbackTabs, teacherCommentsHtml } from './feedback-tabs.js?tacc=2&v=20261210-q51-keep-badge';
import {feedbackBlockHtml,overallFeedback} from './feedback-format.js?v=20261208-feedback-notation';
import {setupSourceVersions} from './source-versions.js';
import { setupTeacherComments } from './teacher-comments.js';
import { setupTeacherFilters } from './teacher-filters.js';
import {lesson3Status} from './assignment-status.js';
import { setupStudentFilters } from './student-filters.js?space=4';
import { setupHandoutPreview } from './handout-preview.js?subject=2&living=20261214-1&v=20261211-traffic-labels&prior=20261119-lesson5-full-outline&ideas=20261215-ideas&chain=20270101ff1';
import {handoutReadOnlyHtml,setupReadOnlyHandout} from './handout-view.js?subject=2&ideas=20261215-ideas';
import {setupStudentAlignment,alignmentTeacherQueueHtml,alignmentTeacherViewHtml} from './handout-alignment.js';
import {setWriting67Scope} from './master170-writing67.js';
import {setupSplitPanes} from './split-panes.js';
import {approvedOutlineVersion,devHandoutUrl,isDevWritingEntry,linkedHandoutUrl} from './fast-food-dev-entry.js?v=20261205-classroom-guided';
import {languageCards} from './language-cards.js';
import {setupReviewHighlights} from './review-highlights.js';
import {initialRevisionText,shouldRestoreRevisionBackup} from './revision-draft.js';
import {highlightHtml} from './text-highlights.js';

const $ = selector => document.querySelector(selector);
const personalAssignment=new URLSearchParams(location.search).get('assignment');
const initialPageTitle = document.title;
import {mountCheck} from './young-check.js?v=5';
const lawTitle='Phạt tù hay biện pháp thay thế? · Homework Writing Lesson 15 · IZONE';
const youngTitle='Lãnh đạo trẻ hay lớn tuổi? · Homework Writing Lesson 13 · IZONE';
const trafficPageTitle = 'Giảm ùn tắc giao thông · Homework Writing Lesson 11 · IZONE';
const q51AssignmentPattern=/^hw-classroom-writing-(?:practice0[12]|subject-choices)-[0-9]+-[0-9]+$/;
const subjectId=id=>/^hw-classroom-writing-subject-choices-[1-9][0-9]*-[1-9][0-9]*$/.test(id??'');
const subjectTitle='Writing thực chiến Task 1 · Subject Choices';
const twoRoundId=id=>subjectId(id)||/^hw-classroom-writing-practice02-[1-9][0-9]*-[1-9][0-9]*$/.test(id??'');
if(runtime.q51TermOrigin&&q51AssignmentPattern.test(personalAssignment??''))
  document.title=subjectId(personalAssignment)?subjectTitle+' · IZONE':twoRoundId(personalAssignment)?'Writing thực chiến 02 · Living Alone · IZONE':'Writing thực chiến 01 · IZONE';
else if(/^hw-classroom-writing-lesson(?:11|13|15)-[0-9]+-[0-9]+$/.test(personalAssignment??''))
  document.title=personalAssignment?.includes('lesson15-')?lawTitle:personalAssignment?.includes('lesson13-')?youngTitle:trafficPageTitle;

import {guidedWritingExperience,trafficExperience,splitWritingParts,splitFashionParts,splitTrafficParts,joinWritingParts,wordCount} from './guided-writing.js?young=13&law=15&v=20261211-traffic-labels';
const lesson3Experience = assignment => assignment?.experience==='fast-food-introduction-v1'||guidedWritingExperience(assignment);
const practice01Writing = assignment => ['writing-practice-q51','writing-practice-q25','writing-practice-subject-choices'].includes(assignment?.experience);
const integratedTeacherExperience = assignment => lesson3Experience(assignment)||practice01Writing(assignment);
const integratedPublishedFeedback = (assignment,role) =>
  lesson3Experience(assignment)||(role==='student'&&practice01Writing(assignment));
function setLesson3Chrome(enabled,{keepBrand=false}={}){
  document.body.classList.toggle('fast-food-demo',enabled);
  if(!onlineAccess)return;
  const brand=$('.brand');
  if(enabled&&!keepBrand)brand.removeAttribute('href');
  else brand.setAttribute('href','./');
}
const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const uid = () => crypto.randomUUID();
const events = { received: 'Đã nhận bài · đang xử lý', ai_ready: 'AI xong · chờ GV', returned: 'GV đã trả bài', revision_received: 'HV đã nộp bản sửa' };
const deliveryLabel = value => ({ delivered: 'Đã cập nhật', failed: 'Cần thử lại', pending: 'Đang chờ' })[value] || value;
const date = value => value ? new Date(Number(value)).toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit' }) : '';
let me, csrf, assignments = [], model, generation = 0, saveTimer, working = false, teacherView;
let frontend,onlineAccess,changingAccess=false;
function setRoute(params={}){const u=onlineAccess?onlineAccess.routeUrl(params):new URL('.',import.meta.url);if(!onlineAccess)u.search=new URLSearchParams(params).toString();history.replaceState(history.state,'',u);}
async function completeOnlineSession(session){me=session.person;csrf=session.csrf;await home();}
async function changeOnlineAccess(){
  if(changingAccess)return;changingAccess=true;
  try{await preserveLocalWork();clearTimeout(saveTimer);generation++;me=null;csrf=null;model=null;teacherView=null;onlineAccess.invalidate();account();void loginView().catch(showPageError);}finally{changingAccess=false;}
}
const teacherFilterStates = new Map();
const studentFilterStates = new Map();
let teacherCommentsEditor;
let studentAlignment,handoutEditor,richReview,integratedTeacher;
let reviewHighlights,reviewToolbarObserver;
function clearTeacherComments() { integratedTeacher?.destroy();integratedTeacher=null;richReview?.destroy();richReview=null;teacherCommentsEditor?.destroy(); teacherCommentsEditor = null; reviewHighlights?.destroy(); reviewHighlights=null;reviewToolbarObserver?.disconnect(); }
const sessionChannel = new BroadcastChannel('homework-writing-5667-local-session');
sessionChannel.onmessage = async e => {
  if(onlineAccess)return;
  if (!me || !e.data || !['login', 'logout'].includes(e.data.action)) return;
  if ((e.data.action === 'logout' && e.data.personId === me.id) || (e.data.action === 'login' && e.data.personId !== me.id)) {
    await preserveLocalWork();
    clearTimeout(saveTimer); generation++; me = null; csrf = null; model = null; teacherView = null;
    loginView().catch(showPageError);
  }
};
async function preserveLocalWork(){const results=await Promise.allSettled([persist(),model&&handoutEditor?.backup(),teacherView&&me&&reviewDirty()?saveBackup(draftKey(me.id,teacherView.id,'teacher-review'),{version:teacherView.version,result:collectTeacherReview()}):Promise.resolve()]);if(results.some(r=>r.status==='rejected'))notice('Chưa lưu được bản sao vào bộ nhớ bền. Nội dung vẫn được giữ trong tab này.');}
 const notice = message => { $('#notice').textContent = message; clearTimeout(notice.timer); notice.timer = setTimeout(() => { $('#notice').textContent = ''; }, 5500); };
async function api(url, body, method = body === undefined ? 'GET' : 'POST') {
  const actor=me?.id,stamp=onlineAccess?.stamp();
  let r;
  try { r = await fetch((frontend?.apiBase||'/api') + url, { method,keepalive:url==='/session/logout',credentials:onlineAccess?'include':'same-origin', headers: { 'Content-Type': 'application/json', ...(!onlineAccess?{'X-HW-Local':'1'}:onlineAccess.headers()), ...(me ? { 'X-HW-Person': me.id } : {}), ...(csrf ? { 'X-HW-Csrf': csrf } : {}) }, ...(body === undefined ? {} : { body: JSON.stringify(body) }) }); }
  catch { if(actor!==me?.id||onlineAccess&&!onlineAccess.isCurrent(stamp))throw Object.assign(Error('Phiên đã đổi; chưa dùng phản hồi cũ.'),{stale:true,handled:true});throw Object.assign(Error('Mất kết nối với Homework. Nội dung chưa xác nhận vẫn được giữ trên thiết bị nếu lưu dự phòng thành công.'), { network: true }); }
  const data = await r.json();
  if(actor!==me?.id||onlineAccess&&!onlineAccess.isCurrent(stamp))throw Object.assign(Error('Phiên đã đổi; chưa dùng phản hồi cũ.'),{stale:true,handled:true});
  if (!r.ok) {
    // A teacher without permission for this submission cannot fix it by silently restoring the same session.
    if(onlineAccess&&me?.role==='teacher'&&method==='GET'&&url.startsWith('/teacher/submissions/')&&
        r.status===403&&data.code==='TEACHER_NOT_ASSIGNED')
      throw Object.assign(Error(data.message||'Giảng viên chưa có quyền duyệt bài này.'),{status:r.status,...data});
    if(onlineAccess&&me&&(r.status===401||['STUDENT_ACCESS_DENIED','GOOGLE_OWNER_MISMATCH','HOMEWORK_ENTRY_NOT_FOUND','HOMEWORK_ENTRY_OWNER_MISMATCH','HOMEWORK_ENTRY_CHANGED','TEACHER_ACCESS_DENIED','HOMEWORK_ACCOUNT_NOT_BOUND','TEACHER_NOT_ASSIGNED'].includes(data.code))){void changeOnlineAccess().catch(showPageError);throw Object.assign(Error(data.message||'Quyền vào bài đã thay đổi.'),{status:r.status,...data,handled:true});}
    if (r.status === 401 && me) { await preserveLocalWork();clearTimeout(saveTimer); generation++; me = null; csrf = null; model = null; teacherView = null; loginView().catch(showPageError); }
    throw Object.assign(Error(data.message || 'Chưa xử lý được yêu cầu.'), { status: r.status, ...data });
  }
  return data;
}
function account() {
  setWriting67Scope(me ? [me.classId] : []);
  clearTimeout(notice.timer); $('#notice').textContent = '';
  $('#account').innerHTML = me ? `<span class="account-name" title="${esc(accountIdentity(me))}">${esc(accountIdentity(me))}</span><button class="text-button" id="logout">Đăng xuất</button>` : '';
  if (me) $('#logout').onclick = async () => {
    if (!mayLeaveReview()) return;
    clearTimeout(saveTimer);
    try { await Promise.all([preserveLocalWork(),api('/session/logout', {})]);if(onlineAccess)await onlineAccess.afterLogout();else sessionChannel.postMessage({ action: 'logout', personId: me.id }); generation++; me = null; csrf = null; model = null; teacherView = null; await loginView({forceChoose:true}); }
    catch (e) { notice(e.message); }
  };
}
async function loginView(options={}) {
  if(window.fastFood){document.body.replaceChildren();location.replace(options.forceChoose?location.href:window.fastFood.back);return;}
  if(!personalAssignment)document.title=initialPageTitle;
  clearTeacherComments();
  if(onlineAccess){account();try{await completeOnlineSession(await onlineAccess.open($('#app'),options));}catch(e){if(!e.stale)onlineAccess.showError($('#app'),e);}return;}
  account(); const people = await api('/demo/people');
  $('#app').innerHTML = loginViewHtml(people);
  setupLoginForm(people);
  $('#login').onclick = async () => {
    $('#login').disabled = true;
    try { const r = await api('/session/login', { personId: $('#profile').value, remembered: true }); me = r.person; csrf = r.csrf; sessionChannel.postMessage({ action: 'login', personId: me.id }); await home(); }
    catch (e) { $('#login-error').innerHTML = `<p class="error-panel">${esc(e.message)}</p>`; $('#login').disabled = false; }
  };
}
function renderLegacyPractice01RoundOne({roundOne,roundTwoSubmitted}) {
  const link=new URL(location.href);
  link.searchParams.set('mode','student');
  link.searchParams.set('q51View','continue');
  const continueHtml=me.role==='student'&&roundOne&&!roundTwoSubmitted
    ?'<section><h2>Bài chưa hoàn thành · Còn lượt 2 bắt buộc</h2><a class="primary" href="'+esc(link.href)+'">Tiếp tục lượt 2</a></section>'
    :'';
  const status=roundOne?.status;
  const summary=status==='scored'?'Band '+Number(roundOne.band).toFixed(1)
    :status==='too_short'?'Bài viết quá ngắn để chấm theo tiêu chí'
    :status==='grading_failed'?'Đã nộp, chưa có điểm'
    :roundOne?'Đã nộp, đang chấm':'Chưa có biên nhận nộp lượt 1';
  const grade=roundOne?.score?.writingGrade;
  const criteria=[
    ['taskResponse','Task Response'],
    ['coherenceCohesion','Coherence and Cohesion'],
    ['lexicalResource','Lexical Resource'],
    ['grammaticalRange','Grammatical Range and Accuracy'],
  ];
  const details=grade?'<dl>'+criteria.map(([key,label])=>'<dt>'+esc(label)+'</dt><dd>'+
    esc(Number(grade.criteria[key]).toFixed(1))+'</dd>').join('')+'</dl><p>'+esc(grade.feedback)+'</p>':'';
  $('#app').innerHTML='<section class="card"><h1>Kết quả Writing · Lượt 1</h1>'+continueHtml+
    '<p role="status">'+esc(summary)+'</p>'+details+'</section>';
}

async function showPractice01RoundOne(query) {
  const gen=generation,assignmentId=query.get('assignment'),documentId=query.get('documentId');
  const path='/q51/round-one?'+new URLSearchParams({assignmentId,documentId,view:'result'});
  const continueUrl=new URL(location.href);
  continueUrl.searchParams.set('mode','student');
  continueUrl.searchParams.set('q51View','continue');
  const panel=document.createElement('section');
  panel.className='card';
  panel.innerHTML='<h1>Kết quả Writing · Lượt 1</h1><div id="q51-result-status" role="status"></div><div id="q51-result-next"></div>';
  const root=$('#app');
  root.replaceChildren(panel);
  const targetStatus=panel.querySelector('#q51-result-status');
  const next=panel.querySelector('#q51-result-next');
  const active=()=>generation===gen&&panel.isConnected;
  let lastState,shownDetail=false;
  const subject=subjectId(assignmentId),living=twoRoundId(assignmentId),received=Date.now();
  let initial=true;
  async function render(){
    let value;
    try{value=await api(path);}
    catch(error){
      if(!active())return;
      if(initial||[401,403].includes(error.status))throw error;
      setTimeout(()=>void poll(),20000);
      return;
    }
    if(!active())return;
    if(value.termPagesResult!==true)return renderLegacyPractice01RoundOne(value);
    initial=false;
    const {roundOne,roundTwoSubmitted,prompt}=value;
    const status=roundOne?.status;
    const late=living&&status==='submitted'&&Date.now()-(Date.parse(roundOne?.receipt?.receivedAt)||received)>=600000;
    const state=JSON.stringify([status,roundOne?.band,roundOne?.receipt?.receiptId,roundTwoSubmitted,late]);
    if(state!==lastState){
      lastState=state;
      targetStatus.textContent=status==='scored'?(subject?'Task 1 · Band ':'Task 2 · Band ')+Number(roundOne.band).toFixed(1)
        :status==='too_short'?'Bài viết quá ngắn để chấm theo tiêu chí.'
        :status==='grading_failed'?'Đã nhận bài. Hiện chưa có điểm.'
        :late?'Đã nhận bài lượt 1. Chấm lâu hơn dự kiến. Em không cần nộp lại. Em có thể làm lượt 2 và xem điểm từ Docs.'
        :living&&roundOne?'Đã nhận bài lượt 1. AI đang chấm, thường mất 5–10 phút.'+(me.role==='student'&&!roundTwoSubmitted?' Em có thể bắt đầu lượt 2 ngay.':'')
        :roundOne?'Đã nhận bài. Kết quả thường có sau 5–10 phút. Em có thể mở lại từ Docs để xem.':'Chưa có biên nhận nộp lượt 1.';
      if(me.role==='student'&&roundOne&&!roundTwoSubmitted){
        if(!next.firstChild){
          next.innerHTML='<h2>Bài chưa hoàn thành · Còn lượt 2 bắt buộc</h2><a class="primary">Tiếp tục lượt 2</a>';
          next.querySelector('a').href=continueUrl.href;
          if(living){
            next.className='q51-intro-reminder';
            next.querySelector('a').textContent=roundOne?.status==='submitted'?'Bắt đầu lượt 2':'Tiếp tục lượt 2';
          }
        }
      }else if(next.firstChild)next.replaceChildren();
      if(!shownDetail&&(status==='scored'&&roundOne.score?.writingGrade||status==='too_short')){
        const {mountK67WritingResult}=await import('./q51-result-31911a9/view.js?subject=2&v=20261214-practice-label');
        if(!active())return;
        await mountK67WritingResult(panel,{subject,
          roundOne:subject&&roundOne.score?.writingGrade?{...roundOne,score:{...roundOne.score,writingGrade:{...roundOne.score.writingGrade,taskOne:true}}}:roundOne,prompt,
          practiceLabel:(subject?subjectTitle:living?'Writing thực chiến 02 · Living Alone':'Writing thực chiến 01')+
            (/^IC[0-9]+$/.test(value.classCode??'')?' · Lớp '+value.classCode:''),
          learner:me.role==='student'?me.label:'',
          nextHref:me.role==='student'&&!roundTwoSubmitted?continueUrl.href:undefined,
          switchAccount:()=>$('#logout')?.click(),
        });
        shownDetail=true;
      }
    }
    if(roundOne&&status==='submitted'&&active())setTimeout(()=>void poll(),15000);
  }
  async function poll(){
    if(!active())return;
    try{await render();}
    catch(error){if(active())targetStatus.textContent=error.message;}
  }
  await render();
}

function fastFoodCards(gen,rows){
  if(!me?.fastFood)return;
  const current=()=>generation===gen;
  const initial=!rows.length?[...document.querySelectorAll('#app .page-heading,#app .teacher-controls,#app .queue-summary,#app #teacher-queue,#app .student-home-controls,#app .student-lessons')].filter(n=>!n.hidden):[];
  const busy=document.createElement('p');
  if(initial.length){
    busy.setAttribute('role','status');busy.textContent='Đang tải danh sách Fast Food…';
    initial.forEach(n=>n.hidden=true);$('#app').prepend(busy);
  }
  import('./fast-food/launch.js?v=20270101ff1').then(m=>current()&&m.list(api,$('#app'),current,rows.length))
    .catch(()=>{if(current())notice('Chưa tải được Fast Food. Hãy làm mới danh sách.');})
    .finally(()=>{busy.remove();initial.forEach(n=>n.hidden=false)});
}
document.addEventListener('visibilitychange',()=>{
  if(document.visibilityState==='visible')handoutEditor?.refreshChain?.();
});
async function home() {
  clearTeacherComments();
  generation++; model = null; teacherView = null; account();
  setLesson3Chrome(!!runtime.richReviewDemo);
  $('#app').innerHTML = '<p class="loading">Đang mở không gian của bạn…</p>';
  try {
    const queryFood=new URLSearchParams(location.search);
    if(queryFood.has('fastFood') || (me.fastFood && me.role==='student' && onlineAccess?.personal && queryFood.get('workspace')==='k67')){
      const gen=generation;
      const {resolveEntry}=await import('./fast-food/docs-entry.js?v=20270101ff1');
      if(gen!==generation)return;
      let entry;
      try{entry=await resolveEntry(queryFood,me,onlineAccess,api);}
      catch(e){if(gen!==generation)return;throw e;}
      if(gen!==generation)return;
      if(entry){
        const launch=await import('./fast-food/launch.js?v=20270101ff1');
        if(gen===generation)await launch.open(api,entry,()=>generation===gen);
        return;
      }
    }
    if(new URLSearchParams(location.search).get('view')==='handout'){const q=new URLSearchParams(location.search);q.delete('view');setRoute(Object.fromEntries(q));}
    const entryQuery=new URLSearchParams(location.search);
    if(q51AssignmentPattern.test(entryQuery.get('assignment')??'')&&entryQuery.get('documentId')&&entryQuery.get('q51View')==='result')
      return await showPractice01RoundOne(entryQuery);
    if (me.role === 'student') {
      const query = entryQuery;
      if(query.get('lesson5')==='entry'&&onlineAccess){
        const selection=JSON.parse(sessionStorage.getItem('izone:lesson5-entry-selection')||'null');
        if(!selection?.studentRef||!selection?.classRef)throw Error('Hãy chọn lại lớp và tên trong Handout Lesson 5.');
        const next=await onlineAccess.lesson5Entry(selection);
        const url=new URL(next.url||'../writing-handouts/lesson5/?outline=local',location.href);
        if(url.origin!==location.origin||!['ready','pending_docs','not_registered'].includes(next.status))throw Error('Chưa xác minh được đích bài Lesson 5.');
        sessionStorage.removeItem('izone:lesson5-entry-selection');
        location.replace(url.href);
        return;
      }
      assignments = await api('/assignments');
      if (!runtime.richReviewDemo && query.get('view') === 'docs-debug') return docsView();
      if (query.get('submission')) {
        const submission = query.get('submission');
        const owned = await api('/student/submissions/' + encodeURIComponent(submission));
        return await openStudent(owned.assignment.id, { resultSubmissionId: submission });
      }
      if (runtime.richReviewDemo) {
        const id = query.get('assignment') || assignments.find(assignment => assignment.writingPart === 'introduction')?.id;
        return id ? await openStudent(id) : showDocsEntry();
      }
      const requested=assignments.find(a=>a.id===query.get('assignment'));
      if((lesson3Experience(requested)&&onlineAccess?.personal)||guidedWritingExperience(requested))return await openStudent(requested.id,{fromDocs:true});
      return query.get('assignment')&&query.get('view')!=='assignments' ? openStudent(query.get('assignment')) : studentHome();
    }
    if (me.role === 'teacher') {
      const id = new URLSearchParams(location.search).get('submission');
      return id ? await openReview(id) : runtime.richReviewDemo ? showDocsEntry() : teacherList();
    }
    return operatorLibrary();
  } catch (e) { showPageError(e); }
}
function showDocsEntry() {
  $('#app').innerHTML = '<section class="card"><h1>Mở bài từ Google Docs</h1><p>Mở đường dẫn của bài bạn cần xem hoặc duyệt.</p></section>';
}
async function studentHome() {
  document.title=initialPageTitle;
  clearTimeout(saveTimer); await flushBackups(); const gen = ++generation;
  const rows = await api('/student/home');
  if (gen !== generation) return;
  model = null; setRoute({});
  $('#app').innerHTML = studentHomeHtml(rows, me, {compactStatus:runtime.richReviewDemo});
  fastFoodCards(gen,rows);
  $('#refresh-home').onclick = () => studentHome().catch(showPageError);
  if (!studentFilterStates.has(me.id)) studentFilterStates.set(me.id, {});
  setupStudentFilters($('#app'), {rows,compactStatus:runtime.richReviewDemo,state:studentFilterStates.get(me.id),onOpen:id=>openStudent(id).catch(showPageError)});
}
async function studentWorkspace(){
  if(working)return;
  const actor=me?.id,gen=generation,assertCurrent=()=>{if(actor!==me?.id||gen!==generation)throw Object.assign(Error('Phiên đã đổi; chưa dùng phản hồi cũ.'),{stale:true,handled:true});};
  if(model&&!locked())await saveDraft();await preserveLocalWork();assertCurrent();
  if(onlineAccess?.personal){const session=await onlineAccess.workspace();assertCurrent();me=session.person;csrf=session.csrf;account();}
  return studentHome();
}
function standaloneHandout(){
  const query=new URLSearchParams(location.search),student=me.role==='student';
  const id=query.get(student?'assignment':'submission');
  if(!id||!['student','teacher'].includes(me.role))throw Error('Link handout không phù hợp với tài khoản đang đăng nhập.');
  const gen=++generation;model=null;teacherView=null;
  $('#app').innerHTML=`<button type="button" id="back-handout" class="text-button back">← Về bài Writing</button><section class="card standalone-handout">${handoutReadOnlyHtml()}</section>`;
  $('#back-handout').onclick=()=>{setRoute(student?{assignment:id}:{submission:id});home();};
  const viewer=setupReadOnlyHandout($('.handout-reader'),{
    ...(student?{assignmentId:id}:{submissionId:id}),isCurrent:()=>generation===gen,
    loadHandout:()=>api(student?'/student/assignments/'+encodeURIComponent(id)+'/handout':'/teacher/submissions/'+encodeURIComponent(id)+'/handout?kind='+handoutKind)
  });
  return viewer.reload();
}
function showPageError(e) {
  if(e.handled||e.stale)return;
  if(onlineAccess&&!me){onlineAccess.showError($('#app'),e);return;}
  if(runtime.richReviewDemo){
    $('#app').innerHTML = `<section class="card"><h1>Chưa mở được bài</h1><p>${esc(e.message)}</p><button id="retry-page">Thử lại</button></section>`;
    $('#retry-page').onclick = () => (me ? home() : start()).catch(showPageError);
    return;
  }
  $('#app').innerHTML = `<section class="card"><h1>Chưa mở được bài</h1><p>${esc(e.message)}</p><button id="home">Về danh sách</button></section>`;
  if(!me){$('#home').textContent='Thử lại';$('#home').onclick=()=>start().catch(showPageError);}else $('#home').onclick = () => { setRoute({}); home(); };
}
function q51Introduction(living=false,subject=false){
  return `<section class="card q51-intro" aria-labelledby="q51-intro-title">
    <div class="page-heading">
      <div>
        <h1 id="q51-intro-title">${subject?subjectTitle:living?'Writing thực chiến 02 · Living Alone':'Writing thực chiến 01'}</h1>
        <p>IELTS Writing Task ${subject?1:2}</p>
      </div>
    </div>
    <p class="q51-intro-lead">Em sẽ làm cùng một đề qua hai lượt.</p>
    <div class="q51-intro-rounds">
      <section aria-labelledby="q51-intro-round-one">
        <h2 id="q51-intro-round-one">Lượt 1 · Tự viết ${subject?'trong 30 phút':living?'trong 45 phút':'như đi thi'}</h2>
        <ul>
          <li>Em tự viết bài trong ${subject?'30 phút, gồm 5 phút lập dàn ý. Em viết tối thiểu 150 từ trong thời gian này':living?'45 phút':'40 phút'}. Hết giờ, hệ thống tự nộp bài.</li>
          <li>Bài được chấm theo 4 tiêu chí IELTS như Term Test. Em sẽ nhận band và nhận xét theo từng tiêu chí.${living?' Thời gian chấm thường là 5–10 phút.':''}</li>
        </ul>
      </section>
      <section aria-labelledby="q51-intro-round-two">
        <h2 id="q51-intro-round-two">Lượt 2 · Viết lại có hướng dẫn</h2>
        <ul>
          <li>${subject?'Qua hai cuộc trò chuyện, em đọc bảng, chọn đặc điểm nổi bật':'ChatGPT dẫn dắt em đọc đề, '+(living?'phân tích yêu cầu':'chọn lập trường')} và chốt ý cho hai đoạn thân bài.</li>
          <li>${subject?'Em tự chốt nhận định, viết Overview và dàn ý từng câu bằng tiếng Việt. Webapp kiểm từng phần và gợi ý từ vựng theo bài của em.':'Webapp kiểm ý, giúp em hoàn thiện dàn ý A–X–B và gợi ý từ vựng theo dàn ý.'}</li>
          <li>Em viết lại cả bài theo thời gian của mình và nộp cho giảng viên.</li>
          <li>Giảng viên trả bài. Em đọc nhận xét, sửa bài rồi nộp bản sửa.</li>
        </ul>
      </section>
    </div>
    <p class="q51-intro-reminder">Nộp lượt 1 xong, em có thể bắt đầu lượt 2 trong lúc chờ điểm. Bài hoàn thành khi em nộp bản sửa ở lượt 2.</p>
    <div class="q51-intro-actions">
      <p id="q51-intro-timer">Đồng hồ bắt đầu khi em bấm “Bắt đầu Writing” ở màn tiếp theo.</p>
      <button type="button" id="q51-launch" class="primary" aria-describedby="q51-intro-timer">Chuẩn bị làm lượt 1</button>
    </div>
    <p id="q51-launch-status" role="status"></p>
  </section>`;
}

async function openPractice01Worksheet(id,documentId,gen,{editing=false}={}){
  let stage=new URLSearchParams(location.search).get('q51Stage')==='outline'?'outline':'ideas';
  const request=(route,body)=>{
    if(generation!==gen)throw Error('Bài đang mở đã đổi.');
    return api('/q51/worksheet/'+route,body);
  };
  const initial=await request('ideas/open',{resume:stage==='ideas'});
  if(generation!==gen)return;
  const openHomework=target=>{
    const destination=new URL(target,location.href);
    if(destination.origin!==location.origin||destination.pathname!==new URL('./',location.href).pathname||
      destination.searchParams.get('assignment')!==id||destination.searchParams.get('documentId')!==documentId)
      throw Error('Chưa xác nhận được bài Homework đích.');
    // Keep the verified Docs session only for the transition from worksheet to writing.
    if(twoRoundId(id)&&destination.searchParams.get('mode')==='student')
      destination.searchParams.set('q51View','continue');
    location.assign(destination);
  };
  if(initial.href)return openHomework(initial.href);
  const subject=subjectId(id);
  if(subject&&initial.session?.activity!=='subject-choices-preparation')throw Error('Em mở lại đúng bài Subject Choices từ Docs.');
  if(!subject&&twoRoundId(id)){
    if(initial.session?.activity!=='practice02-ideas')throw Error('Bài luyện đang mở chưa đúng đề. Em hãy vào lại từ Docs.');
    if(initial.session.completed&&initial.session.outlineAvailable)stage='outline';
    else if(!initial.session.completed)stage='ideas';
  }
  const root=$('#app');
  const frame=document.createElement('iframe');
  frame.title=subject?'Subject Choices · Đọc bảng và chốt dàn ý':stage==='outline'?'Chuẩn hóa dàn ý':'Chốt ý hai thân bài';
  frame.className='q51-worksheet-frame';
  frame.src=new URL('./practice01-worksheet/index.html?subject=1&v=20261214-writing-living-alone-v1&ideas=20261215-ideas',location.href);
  frame.addEventListener('load',()=>{
    if(generation!==gen||!frame.isConnected)return;
    const target=frame.contentWindow;
    const mount=subject?target.mountSubjectWorksheet:target.mountQ51Worksheet;
    if(typeof mount!=='function'){
      root.innerHTML='<p role="alert">Chưa tải được màn luyện. Em hãy mở lại từ Docs.</p>';
      return;
    }
    const fitFrame=()=>{
      frame.style.height=Math.max(560,target.document.body.scrollHeight+12)+'px';
    };
    const observer=new ResizeObserver(()=>{
      if(!frame.isConnected){observer.disconnect();return;}
      fitFrame();
    });
    observer.observe(target.document.body);
    const preserveReadingPosition=(sections,update)=>{
      const viewport=window.visualViewport;
      const viewportTop=viewport?.offsetTop??0;
      const readingEdge=viewportTop+(viewport?.height??window.innerHeight)*0.4;
      const frameTop=frame.getBoundingClientRect().top;
      const anchor=sections.find(section=>{
        const {top,bottom}=section.getBoundingClientRect();
        return frameTop+top<readingEdge&&frameTop+bottom>viewportTop;
      });
      const position=()=>frame.getBoundingClientRect().top+anchor.getBoundingClientRect().top;
      const before=anchor?position():null;
      update();
      if(!anchor?.isConnected)return;
      // The parent scrolls. Native anchoring cannot see content move inside the iframe.
      fitFrame();
      const shift=position()-before;
      if(Math.abs(shift)>=1)window.scrollBy({top:shift,behavior:'instant'});
    };
    mount({stage,initial,request,openHomework,preserveReadingPosition,
      navigate:next=>{
        if(next!=='outline'||generation!==gen)return;
        setRoute({assignment:id,q51Stage:next});
        void openPractice01Worksheet(id,documentId,gen).catch(showPageError);
      },
    });
  },{once:true});
  root.replaceChildren(frame);
  if(editing){
    const back=document.createElement('button');
    back.type='button';back.id='living-keep-outline';back.textContent='← Về bài viết với dàn ý đã xác nhận';
    back.onclick=async()=>{
      if(generation!==gen)return;
      back.disabled=true;
      try{await openStudent(id);}catch(error){showPageError(error);}
    };
    root.prepend(back);
  }
}

function openTrafficPreparation(id, documentId, gen) {
  const access = onlineAccess;
  const stamp = access.stamp();
  const ref = access.verifiedDocsOwner();
  if (!ref || !documentId) throw Error('Em hãy mở bài từ Docs cá nhân.');
  const frame = document.createElement('iframe');
  const law=id.includes('lesson15-');
  const young=id.includes('lesson13-');
  frame.title = law?lawTitle:young?youngTitle:'Chuẩn bị bài Writing · Giảm ùn tắc giao thông';
  frame.className = 'traffic-handout-frame';
  const apiBase = frontend.apiBase + '/student/assignments/' + encodeURIComponent(id) + '/handout-editor';
  const writingUrl = new URL('.',location.href);
  writingUrl.search = new URLSearchParams({mode:'student',assignment:id,documentId,workspace:'k67'});
  const isCurrent = () => frame.isConnected && generation===gen && onlineAccess===access && access.isCurrent(stamp);
  frame.trafficBridge = Object.freeze({
    apiBase, verifiedDocsStudent:ref, fixedWritingBar:true, writingUrl:writingUrl.href, isCurrent,
    async request(input, options={}) {
      if (!isCurrent()) throw Object.assign(Error('ACCOUNT_CHANGED'),{status:401});
      const url=new URL(input);
      if (!url.href.startsWith(apiBase+'/')) throw Error('HANDOUT_PATH_MISMATCH');
      const headers=new Headers(options.headers);
      const native=headers.get('Authorization');
      if (native) headers.set('X-HW-Handout',native);
      for (const [name,value] of Object.entries(access.headers())) headers.set(name,value);
      headers.set('X-HW-Csrf',csrf);
      headers.set('X-HW-Person',me.id);
      return fetch(url,{...options,credentials:'include',headers});
    },
    openWriting(url) {
      if (isCurrent() && url===writingUrl.href) void openStudent(id,{fromDocs:true}).catch(showPageError);
    },
  });
  const frameUrl=new URL(law?'../writing-handouts/lesson15/':young?'../writing-handouts/lesson13/':'../writing-handouts/lesson11/',import.meta.url);
  frameUrl.searchParams.set('embedded','traffic');
  frame.addEventListener('load',()=>{
    const body=frame.contentDocument?.body;
    if(!body||!isCurrent())return;
    const resize=()=>{
      if(!isCurrent()){observer.disconnect();return;}
      const height=Math.ceil(body.getBoundingClientRect().height);
      if(height>0)frame.style.height=height+'px';
    };
    const observer=new ResizeObserver(resize);
    observer.observe(body);
    resize();
  },{once:true});
  frame.src=frameUrl.href;
  model=null;
  const wrapper=document.createElement('section');
  wrapper.className='traffic-preparation';
  const heading=document.createElement('h1');
  heading.textContent='Chuẩn bị';
  wrapper.append(heading,frame);
  $('#app').replaceChildren(wrapper);
}

async function openStudent(id, { resultSubmissionId = null, fromDocs = false } = {}) {
  clearTimeout(saveTimer); await flushBackups(); const gen = ++generation;
  const state = await api('/student/assignments/' + encodeURIComponent(id));
  if (gen !== generation) return;
  const documentId=new URLSearchParams(location.search).get('documentId');
  let confirmedOutline;
  const linked=state.assignment.approvedOutlineRequired===true;
  const lesson5=guidedWritingExperience(state.assignment);
  if(onlineAccess&&(onlineAccess.personal||lesson5)&&!state.submission&&(linked||isDevWritingEntry(me,id,documentId))){
    const version=lesson5?(state.outlineConfirmation?.version??null):approvedOutlineVersion(documentId);
    const candidate=linked&&!lesson5&&me.fastFood===true&&state.assignment.experience==='fast-food-introduction-v1';
    if(candidate||version!==null)confirmedOutline=await api('/student/assignments/'+encodeURIComponent(id)+'/handout');
    if(gen!==generation)return;
    if(candidate&&confirmedOutline?.assignmentId===id&&confirmedOutline.fastFoodChain){
      // Only the server may select the reference path. The submission gate stays authoritative.
      if(confirmedOutline.fastFoodChain.confirmed!==true)confirmedOutline=null;
    }else if(lesson5&&state.outlineConfirmation&&confirmedOutline?.status==='source_unavailable'){
      // A confirmed writer can keep drafting through a temporary read outage.
      confirmedOutline={sourceVersion:version,sourceSessionRef:state.outlineConfirmation.sessionRef};
    }else if(confirmedOutline?.status!=='ready'||confirmedOutline.assignmentId!==id||confirmedOutline.sourceVersion!==version||
        (lesson5&&confirmedOutline.sourceSessionRef!==state.outlineConfirmation?.sessionRef)||
        (linked&&confirmedOutline.outlineApproved!==true)){
      if(trafficExperience(state.assignment))return openTrafficPreparation(id,documentId,gen);
      location.replace(linked?linkedHandoutUrl(id,documentId):devHandoutUrl(documentId));
      return;
    }
  }
  setWriting67Scope([state.assignment.classId]);
  if(onlineAccess&&practice01Writing(state.assignment)&&!state.practice01Ready){
    model=null;
    const route=new URLSearchParams(location.search);
    const subject=subjectId(id),living=twoRoundId(id);
    if(state.assignment.experience!==(subject?'writing-practice-subject-choices':living?'writing-practice-q25':'writing-practice-q51'))throw Error('Bài Writing chưa khớp link cá nhân.');
    const continueRoundTwo=route.get('q51View')==='continue';
    setRoute({assignment:id,...(continueRoundTwo&&route.get('q51Stage')==='outline'?{q51Stage:'outline'}:{})});
    if(continueRoundTwo&&documentId&&onlineAccess.practice01WorksheetAvailable())
      return openPractice01Worksheet(id,documentId,gen);
    let stage='unknown';
    if(!continueRoundTwo&&documentId){
      try {
        const entry=await api('/q51/round-one?'+new URLSearchParams({assignmentId:id,documentId,view:'entry'}));
        stage=entry.entryStage;
      } catch {
        // The existing launch remains available during a status read outage.
      }
      if(gen!==generation)return;
      if(stage==='collected'){
        setRoute({assignment:id,q51View:'result'});
        return showPractice01RoundOne(new URLSearchParams(location.search));
      }
    }
    if(living&&!continueRoundTwo&&!['in_progress','not_started'].includes(stage)){
      $('#app').innerHTML='<section class="card"><h1>Đang kiểm tra lượt làm bài</h1><p>Chưa đọc được trạng thái mới nhất. Em hãy thử lại để mở đúng bước đang làm.</p><button type="button" id="retry-stage" class="primary">Thử lại</button></section>';
      $('#retry-stage').onclick=()=>location.reload();
      return;
    }
    $('#app').innerHTML=stage==='not_started'?q51Introduction(living,subject):
      `<section class="card"><h1>${esc(state.assignment.title)}</h1><p>${esc(me.label)} · Writing Task ${subject?1:2} · ${subject?30:living?45:40} phút</p><button type="button" id="q51-launch" class="primary">Vào bài Writing</button><p id="q51-launch-status" role="status"></p></section>`;
    const button=$('#q51-launch'),status=$('#q51-launch-status');
    if(continueRoundTwo)button.textContent='Tiếp tục lượt 2';
    if(stage==='in_progress')button.textContent='Tiếp tục lượt 1';
    button.onclick=async()=>{
      if(button.disabled)return;
      status.textContent='Đang mở bài Writing…';
      button.disabled=true;
      try {
        if(living){
          if(!documentId||!onlineAccess.practice01WorksheetAvailable())throw Error('Màn làm bài chưa sẵn sàng. Em hãy mở lại từ Docs.');
          if(continueRoundTwo)return openPractice01Worksheet(id,documentId,gen);
          const {openExam}=await import('./practice02-exam/open.js?subject=1&v=20261214-1');
          if(gen!==generation)return;
          return await openExam({subject,root:$('#app'),name:me.label,resume:stage==='in_progress',
            active:()=>gen===generation,request:(action,payload={})=>{
              if(gen!==generation)throw Error('Bài đang mở đã đổi.');
              return api('/q51/worksheet/exam/'+action,{...payload,assignmentId:id,documentId});
            },
            finish:async()=>{
              if(gen!==generation)return;
              setRoute({assignment:id,q51View:'result'});
              return showPractice01RoundOne(new URLSearchParams(location.search));
            }});
        }
        const {action,proof}=await onlineAccess.practice01Entry();
        if(gen!==generation)return;
        if(!runtime.q51TermOrigin||action!==runtime.q51TermOrigin+'/writing-practice/launch'||typeof proof!=='string')
          throw Error('Chưa xác nhận được đường vào bài Writing.');
        const form=document.createElement('form');
        form.method='post';form.action=action;
        const token=document.createElement('input');
        token.type='hidden';token.name='proof';token.value=proof;
        form.append(token);
        if(continueRoundTwo){
          const intent=document.createElement('input');
          intent.type='hidden';intent.name='intent';intent.value='continue';form.append(intent);
        }
        document.body.append(form);form.submit();
      } catch(error) {
        if(gen===generation){status.textContent=error.message;button.disabled=false;}
      }
    };
    if(stage==='in_progress')button.click();
    return;
  }
  const compact=lesson3Experience(state.assignment);
  const resultRoute = resultSubmissionId && state.submission?.id === resultSubmissionId ? resultSubmissionId
    : fromDocs&&compact&&onlineAccess?.personal&&state.publication ? state.submission.id : null;
  const showResult = resultRoute && state.publication;
  const practiceFeedback=practice01Writing(state.assignment)&&!!state.publication;
  const reviewFirst=state.publication&&!compact&&!practiceFeedback&&!state.assignment.handoutRequired&&!runtime.richReviewDemo;
  const keepPane=model?.id===id&&(!reviewFirst||model.state.publication?.id===state.publication.id);
  setLesson3Chrome(compact||practiceFeedback||!!runtime.richReviewDemo,{keepBrand:practiceFeedback});
  const directSubmission = runtime.richReviewDemo && state.assignment.writingPart==='introduction' ? state.submission?.id : null;
  const submission = directSubmission || resultRoute;
  setRoute({assignment:id,...(submission?{submission}:{})});
  const kind = state.publication ? 'revision' : 'original';
  const server = kind === 'revision' ? state.revisionDraft : state.draft;
  const revisionRound=state.revisionRound?.number||1;
  const storageKey = draftKey(me.id,id,kind==='revision'&&revisionRound>1?'revision:'+revisionRound:kind);
  let backup, backupError, otherBackups = [];
  try { backup = await loadBackup(storageKey); otherBackups = await listBackups(storageKey); } catch { backupError = true; }
  if (gen !== generation) return;
  model = { id, kind, state, storageKey, revisionRound, text: kind==='revision'?initialRevisionText(state):server.text, baseRevision: server.revision,
    confirmedOutline,
    resultSubmissionId: resultRoute,
    showContentOnEntry:fromDocs&&compact&&showResult?.result.languageOutcome==='no_sentence_changes',
    handoutMode:showResult?'feedback':keepPane?model.handoutMode:reviewFirst?'feedback':'handout',
    lastSavedText: server.text, history: [], pendingSave: null, pendingSubmit: null, conflict: null, saving: null, backupError, otherBackups };
  if (backup) {
    model.history = backup.history || [];
  }
  if (backup && (kind!=='revision'||shouldRestoreRevisionBackup(state,backup))) {
    model.pendingSubmit = backup.pendingSubmit;
    if(kind==='revision'&&!server.text.trim()&&backup.baseRevision===server.revision&&backup.revisionPrefillVersion===2)model.text=backup.text;
    if (backup.text !== server.text && (backup.text !== backup.lastSavedText || backup.pendingSave)) {
      model.text = backup.text; model.baseRevision = backup.baseRevision; model.lastSavedText = backup.lastSavedText;
      model.pendingSave = backup.pendingSave;
      if (server.revision !== backup.baseRevision && backup.lastSavedText !== server.text) model.conflict = server;
      else model.baseRevision = server.revision;
    }
  }
  if (state.revision&&!state.revisionEditable) model.text = state.revision.text;
  else if (kind === 'original' && state.submission) model.text = state.submission.text;
  renderStudent();
  if(showResult)$('#approved-feedback')?.focus();
  if(kind==='revision'&&!locked()&&model.text!==model.lastSavedText){const current=model;await persist();if(gen===generation&&model===current)setSaveStatus(backup?'Đã giữ bản sửa trên thiết bị · chưa đồng bộ':'Đã mở bản sửa từ bài đã nộp · chưa lưu lên hệ thống');}
  if (model.pendingSubmit && !state.submission && kind === 'original') await recoverReceipt();
}
function locked() { return model.kind === 'original' ? !!model.state.submission : (model.state.features?.revisionRounds?!model.state.revisionEditable:!!model.state.revision); }
function persist() {
  if (!model) return Promise.resolve();
  const current = model;
  return saveBackup(model.storageKey, { text: model.text, baseRevision: model.baseRevision, lastSavedText: model.lastSavedText,
    history: model.history, pendingSave: model.pendingSave, pendingSubmit: model.pendingSubmit,revisionRound:model.revisionRound,revisionInitialized:model.kind==='revision',revisionPrefillVersion:model.kind==='revision'?2:null }).catch(() => {
      current.backupError = true; if (model === current) setSaveStatus('Chưa lưu dự phòng được trên thiết bị. Hãy lưu máy chủ hoặc giữ một bản sao.', true);
    });
}
function setSaveStatus(text, error = false) { const e = $('#save-status'); if (e) { e.textContent = text; e.className = error ? 'error-text' : ''; } }
function drawQ51RoundOneStatus(node,roundOne){
  if(!node||!roundOne)return;
  const status=roundOne.status==='scored'?'Lượt 1 · Band '+Number(roundOne.band).toFixed(1)
    :roundOne.status==='too_short'?'Lượt 1 · Bài viết quá ngắn'
    :roundOne.status==='grading_failed'?'Lượt 1 · Đã nộp, chưa có điểm'
    :'Lượt 1 · Đã nộp, đang chấm';
  if(node.textContent===status)return;
  node.textContent=status;
}

async function refreshQ51RoundOneStatus(){
  const current=model,query=new URLSearchParams(location.search),documentId=query.get('documentId');
  if(!current||me?.role!=='student'||!practice01Writing(current.state.assignment)||!documentId||
    document.hidden||current.q51RoundOnePending||Date.now()<(current.q51RoundOneNext||0))return;
  if(['scored','too_short'].includes(current.q51RoundOne?.status))return;

  current.q51RoundOnePending=true;
  current.q51RoundOneNext=Date.now()+45000;
  const gen=generation;
  try{
    const {roundOne}=await api('/q51/round-one?'+new URLSearchParams({
      assignmentId:current.id,documentId,view:'progress'
    }));
    if(gen!==generation||model!==current||!roundOne)return;
    current.q51RoundOne=roundOne;
    drawQ51RoundOneStatus($('#q51-round-one-status'),roundOne);
  }catch{
    // A transient read may leave an existing progress indicator in place.
  }finally{current.q51RoundOnePending=false;}
}

function renderStudent() {
  const { state, text } = model, a = state.assignment;
  if(subjectId(a.id))document.title=subjectTitle+' · IZONE';
  else if(trafficExperience(a))document.title=a.id.includes('lesson15-')?lawTitle:a.id.includes('lesson13-')?youngTitle:trafficPageTitle;
  else if(document.title===subjectTitle+' · IZONE'||document.title===trafficPageTitle||document.title===lawTitle||document.title===youngTitle)document.title=initialPageTitle;
  const practiceFeedback=practice01Writing(a)&&!!state.publication;
  $('#app').innerHTML = studentViewHtml({ me, model, assignments, isLocked: locked(), feedback: state.publication ? resultHtml(state.publication.result, true, practiceFeedback,a) : '', compactStatus: lesson3Experience(a)||practiceFeedback, practiceFeedback, delivery: state.submission && !practice01Writing(a) && !lesson3Experience(a) && !runtime.richReviewDemo ? deliveryHtml(state.deliveries) : '' });
  if(practice01Writing(a)){
    if(twoRoundId(model.id)){
      $('#app .student-layout')?.classList.add('living-alone');
      const receipt=$('#app .submission-confirmation strong');
      if(receipt&&state.submission){
        receipt.textContent=state.submission.status==='revision_received'
          ?'✓ Đã nhận bản sửa lượt 2. Em đã hoàn thành bài.'
          :state.submission.status==='grading_failed'?'Đã nhận bài lượt 2. Chưa chấm xong, em không cần nộp lại.'
          :state.publication?'Giảng viên đã trả bài. Em xem nhận xét rồi nộp bản sửa.'
          :'✓ Đã nhận bài lượt 2. Em chờ giảng viên trả bài rồi mở lại từ Docs để sửa.';
      }
    }
    const status=document.createElement('p');
    status.id='q51-round-one-status';
    status.setAttribute('role','status');
    status.textContent='Lượt 1 · Đã nộp';
    $('#app .page-heading > div')?.append(status);
    drawQ51RoundOneStatus(status,model.q51RoundOne);
    void refreshQ51RoundOneStatus();
    const essay=$('#essay');
    if(essay&&!locked()){
      const hint=document.createElement('p');
      hint.id='q51-english-draft-hint';
      hint.className='muted';
      hint.textContent=twoRoundId(model.id)?(model.kind==='revision'
        ?'Em đọc nhận xét, sửa bài bằng tiếng Anh rồi nộp bản sửa để hoàn thành.'
        :'Lượt 2 · Em viết lại cả bài bằng tiếng Anh. Không giới hạn thời gian. Sau khi giảng viên trả bài, em sửa rồi nộp bản sửa.'):'Dùng dàn ý để viết bài bằng tiếng Anh.';
      essay.before(hint);
      const description=[essay.getAttribute('aria-describedby'),hint.id].filter(Boolean);
      essay.setAttribute('aria-describedby',description.join(' '));
    }
  }
  const promptDialog=$('#writing-prompt-dialog');
  if(promptDialog){
    $('#open-writing-prompt').onclick=()=>promptDialog.showModal();
    promptDialog.onclick=event=>{
      if(event.target!==promptDialog)return;
      const bounds=promptDialog.getBoundingClientRect();
      if(event.clientX<bounds.left||event.clientX>bounds.right||event.clientY<bounds.top||event.clientY>bounds.bottom)promptDialog.close();
    };
  }
  const alignmentModel=model,alignmentGeneration=generation;
  studentAlignment=setupStudentAlignment({panel:$('#handout-check-panel'),api,assignmentId:model.id,kind:model.kind,revisionRound:model.revisionRound,isCurrent:()=>generation===alignmentGeneration&&model===alignmentModel});
  if(state.assignment.handoutRequired&&!locked())studentAlignment.draw(model.kind==='revision'?state.revisionHandoutCheck:state.handoutCheck);
  const handoutModel=model, handoutPerson=me.id;
  handoutEditor=setupHandoutPreview($('#app'),{assignment:a,person:me,initialMode:handoutModel.handoutMode,
    revisitOutline:onlineAccess&&twoRoundId(a.id)&&!state.submission?async()=>{
      if(working||handoutModel.pendingSubmit)throw Error('Em chờ xác nhận thao tác nộp bài rồi kiểm tra lại nhé.');
      const documentId=new URLSearchParams(location.search).get('documentId');
      if(!documentId||!onlineAccess.practice01WorksheetAvailable())throw Error('Em mở lại bài từ Docs để sửa dàn ý nhé.');
      working=true;
      const editor=$('#essay'),wasReadOnly=editor?.readOnly;
      if(editor)editor.readOnly=true;
      try{
        await persist();await saveDraft();await flushBackups();
        if(model!==handoutModel||me?.id!==handoutPerson)return;
        const gen=++generation;
        clearTimeout(saveTimer);
        setRoute({assignment:a.id,q51View:'continue',q51Stage:'outline'});
        model=null;
        try{await openPractice01Worksheet(a.id,documentId,gen,{editing:true});}
        catch(error){if(gen===generation){await openStudent(a.id);notice(error.message);}}
      }finally{working=false;if(editor?.isConnected)editor.readOnly=wasReadOnly;}
    }:onlineAccess&&guidedWritingExperience(a)&&!state.submission?async()=>{
      await persist();
      await saveDraft();
      if(model!==handoutModel||me?.id!==handoutPerson)return;
      const documentId=new URLSearchParams(location.search).get('documentId');
      if(trafficExperience(a))return openTrafficPreparation(a.id,documentId,++generation);
      const url=linkedHandoutUrl(a.id,documentId);
      url.searchParams.set('outline','review');
      location.assign(url);
    }:null,
    onModeChange:mode=>{handoutModel.handoutMode=mode;},
    loadHandout:async({refresh=false,isCurrent=()=>true}={})=>{
      const confirmed=handoutModel.confirmedOutline;
      const retryingSource=guidedWritingExperience(a)&&refresh;
      if(confirmed&&!confirmed.fastFoodChain&&(!guidedWritingExperience(a)||confirmed.status==='ready'&&!retryingSource))return confirmed;
      const result=await api('/student/assignments/'+encodeURIComponent(a.id)+'/handout');
      if(confirmed?.fastFoodChain||result.fastFoodChain){
        if(!isCurrent()||result.assignmentId!==a.id||!result.fastFoodChain)throw Error('Hãy mở lại đúng lượt giao.');
        handoutModel.confirmedOutline=result.fastFoodChain.confirmed===true?result:null;
        return result;
      }
      if(twoRoundId(a.id)&&!handoutModel.state.submission&&result.status==='ready'){
        const stamp=handoutModel.state.outlineConfirmation;
        if(!stamp||result.sourceVersion!==stamp.version||result.sourceSessionRef!==stamp.sessionRef||!result.outlineApproved)
          throw Error('Dàn ý vừa thay đổi. Em bấm Cập nhật trạng thái trước khi nộp nhé.');
      }
      if(confirmed&&result.status==='ready'){
        if(result.assignmentId!==a.id||result.sourceVersion!==confirmed.sourceVersion||
          result.sourceSessionRef!==confirmed.sourceSessionRef||result.outlineApproved!==true){
          throw Error('Dàn ý đã đổi. Em có thể lưu nháp rồi về Handout để xác nhận lại dàn ý.');
        }
        if(isCurrent())handoutModel.confirmedOutline=result;
      }
      return result;
    },
    saveHandout:body=>api('/student/assignments/'+encodeURIComponent(a.id)+'/handout',body,'PUT'),
    onHandoutChange:()=>{handoutModel.pendingSubmit=null;studentAlignment.draw(null);void persist();},
    isCurrent:()=>model===handoutModel && me?.id===handoutPerson && generation===alignmentGeneration});
  setupSplitPanes($('#app'));
  if (state.publication) {
    setupPublicationHistory($('#app'),state,'student',state.submission.id,generation);
    const feedbackKey = 'hw5667:feedback-card:' + JSON.stringify([me.id, model.id, state.publication.id, state.publication.review_version]);
    setupFeedbackTabs($('#approved-feedback'), {
      storageKey: feedbackKey + ':tab',
      initialTab: model.showContentOnEntry ? 'overall' : undefined
    });
    model.showContentOnEntry=false;
    if(integratedPublishedFeedback(a,'student'))mountIntegratedReview($('#approved-feedback'),{
      taskOne:subjectId(a.id),result:state.publication.result,storageKey:feedbackKey,
      showStudentKeepBadge:lesson3Experience(a)||practice01Writing(a),guideStudent:lesson3Experience(a)||practiceFeedback,practiceFeedback,revisionTarget:model.kind==='revision'&&!locked()?$('#essay'):null
    });
    else {
      const review=$('#approved-feedback');
      setupFeedbackCards(review, { storageKey: feedbackKey });
      if(model.kind==='revision'&&!locked()){
        const jump=()=>{
          const source=review.querySelector('[data-feedback-card]:not([hidden]) .original [lang=en]');
          locateRevision($('#essay'),source?.offsetWidth?source.textContent.trim():'');
        };
        review.querySelector('.mobile-jump[href="#essay"]')?.addEventListener('click',event=>{
          event.preventDefault();jump();
        });
        for(const source of review.querySelectorAll('[data-feedback-card] .original [lang=en]')){
          const button=document.createElement('button');
          button.type='button';button.className='quiet';button.textContent='Tìm câu này trong bản sửa';
          button.addEventListener('click',jump);source.after(button);
        }
      }
    }
    $('.study-context').tabIndex = 0;
    $('.editor-card').tabIndex = 0;
    $('.editor-card').setAttribute('aria-label', 'Đề bài và bài làm của em');
  }
  $('#refresh').onclick = () => openStudent(model.id, { resultSubmissionId: model.resultSubmissionId }).catch(showPageError);
  if ($('#student-home')) $('#student-home').onclick = () => studentWorkspace().catch(editorError);
  if (!locked()) {
    const activeModel=model;
    mountCheck(model,{api,saveDraft,locateRevision,current:()=>model===activeModel,busy:()=>working});
    const edit = () => { const current = model;const body2=$('#essay-body2');const conclusion=$('#essay-conclusion');const body1=$('#essay-body1');current.text=body1?joinWritingParts($('#essay').value,body1.value,body2.value,conclusion.value):body2?joinWritingParts($('#essay').value,body2.value,...(conclusion?[conclusion.value]:[])):$('#essay').value;body1?.removeAttribute('aria-invalid');conclusion?.removeAttribute('aria-invalid');studentAlignment?.draw(null);$('#essay').removeAttribute('aria-invalid');body2?.removeAttribute('aria-invalid'); if($('#editor-error').dataset.errorCode==='SUBMISSION_INVALID')$('#editor-error').replaceChildren(); updateWordCounts(current.text); current.checkChanged?.();persist().then(() => { if (model === current && !current.backupError) setSaveStatus('Đã lưu trên thiết bị này · chờ đồng bộ'); }); clearTimeout(saveTimer); saveTimer = setTimeout(() => saveDraft().catch(editorError), 1500); };
    for(const field of document.querySelectorAll('#essay,#essay-body1,#essay-body2,#essay-conclusion'))field.oninput=edit;
    $('#save').onclick = () => saveDraft().catch(editorError);
    $('#submit').onclick = () => submitDraft().catch(editorError);
    if(onlineAccess)$('#sample')?.closest('.demo-tool').remove();else $('#sample').onclick = () => { $('#essay').value = a.writingPart==='introduction' ? 'People is eating fast food more often, and it cause health problems when consumed too frequently. Some argue that banning it completely is the only solution. I disagree because a total ban would be hard to enforce and clearer nutrition labels could help people make healthier choices.' : 'People is interested in learning together. Students can share their ideas and support each other.'; $('#essay').dispatchEvent(new Event('input')); };
  }
  if (model.conflict) showConflict();
  const backups = [...model.otherBackups.map(b => ({ text: b.text })), ...model.history.flatMap(h => [{ text: h.text }, { text: h.serverText }])]
    .filter((b, i, all) => b.text && b.text !== model.text && all.findIndex(x => x.text === b.text) === i);
  if (backups.length) {
    const panel = document.createElement('details'); panel.className = 'block';
    panel.innerHTML = `<summary>Bản dự phòng từ tab khác và xung đột · ${backups.length}</summary>${backups.map((b, i) => `<article class="conflict"><pre>${esc(b.text)}</pre>${!locked() ? `<button data-restore-backup="${i}">Đưa bản này vào ô viết</button>` : ''}</article>`).join('')}`;
    $('.editor-card').append(panel);
    panel.querySelectorAll('[data-restore-backup]').forEach(b => b.onclick = async () => {
      model.history.push({ text: model.text, at: Date.now() }); model.text = backups[Number(b.dataset.restoreBackup)].text;
      setEssayText(model.text);model.checkChanged?.(); await persist(); setSaveStatus('Đã khôi phục bản dự phòng · chưa lưu lên hệ thống');
    });
  }
}
function setEssayText(text){
  const body1=$('#essay-body1');
  const body2=$('#essay-body2');
  if(body1){
    const [intro,first,second,last]=splitTrafficParts(text);
    $('#essay').value=intro;body1.value=first;body2.value=second;$('#essay-conclusion').value=last;
  }else if(body2){const conclusion=$('#essay-conclusion');const [intro,body,last]=conclusion?splitFashionParts(text):splitWritingParts(text);$('#essay').value=intro;body2.value=body;if(conclusion)conclusion.value=last;}
  else $('#essay').value=text;
  updateWordCounts(text);
}
function updateWordCounts(text){
  const count=$('#word-count');
  if(count)count.textContent=wordCount(text)+' từ';
  const first=$('#essay-body1');
  if(first)$('#body1-word-count').textContent=wordCount(first.value)+' từ';
  const body=$('#essay-body2');
  if(body){
    $('#intro-word-count').textContent=wordCount($('#essay').value)+' từ';
    $('#body-word-count').textContent=wordCount(body.value)+' từ';
    const conclusion=$('#essay-conclusion');
    if(conclusion)$('#conclusion-word-count').textContent=wordCount(conclusion.value)+' từ';
  }
}
function deliveryHtml(rows) {
  return `<details class="block"><summary>Trạng thái Docs và email mô phỏng</summary><ul class="delivery-list">${rows.map(r => `<li><span>${esc(events[r.event])}<small> · ${r.channel === 'docs' ? 'Docs giả' : 'Email GV giả'}</small></span><span>${esc(deliveryLabel(r.status))}</span></li>`).join('')}</ul></details>`;
}
function marked(text, ranges, field) {
  let out = '', at = 0;
  for (const h of ranges || []) {
    const r = h[field]; if (!r || r.start < at || r.end > text.length || r.end <= r.start) continue;
    out += esc(text.slice(at, r.start)) + '<mark>' + esc(text.slice(r.start, r.end)) + '</mark>'; at = r.end;
  }
  return out + esc(text.slice(at));
}
function resultHtml(result,useCards=false,showStudentKeepBadge=false,assignment) {
  if(useCards)return feedbackTabsHtml(result,{esc,marked,showStudentKeepBadge,taskOne:assignment?.taskType==='task_1'});
  result={...result,feedback:overallFeedback(result.feedback)};
  const ranges=key=>result.teacherHighlights?.[key]?.ranges||[];
  return `<h3>Nhận xét chung</h3>${feedbackBlockHtml(result.feedback,ranges('feedback'))}${result.trcc?`<h3>Ý và mạch bài · ${assignment?.taskType==='task_1'?'TA/CC':'TR/CC'}</h3>${feedbackBlockHtml(result.trcc,ranges('trcc'))}`:''}<h3>Nhận xét về ngôn ngữ</h3>${languageCards(result).map(card=>`<article class="sentence"><h4>Câu ${esc(card.item)}${card.correctionCount>1?' · Sửa '+(card.correctionIndex+1):''}</h4><div class="sentence-comparison"><div class="original"><small>Câu gốc</small><div>${marked(card.original_text,card.highlights,'original')}</div></div><div class="revised"><small>Gợi ý đã duyệt</small><div>${ranges('card:'+card.id+':revised').length?highlightHtml(card.revised_text,ranges('card:'+card.id+':revised')):marked(card.revised_text,card.revisedHighlights,'revised')}</div></div></div>${feedbackBlockHtml(card.explanation,ranges('card:'+card.id+':explanation'))}</article>`).join('')}${teacherCommentsHtml(result.teacherComments,esc,result.teacherHighlights)}`;
}

function editorError(e) {
  const panel=$('#editor-error');if(!panel)return;
  panel.dataset.errorCode=e.code||'';const progress=$('#submit-progress');if(progress)progress.textContent='';
  panel.innerHTML = `<div class="error-panel"><strong>${esc(e.message)}</strong>${e.details?.errors ? '<ul>' + e.details.errors.map(x => `<li>${esc(x.message)}</li>`).join('') + '</ul>' : ''}</div>`;
  if(e.code==='SUBMISSION_INVALID'){panel.tabIndex=-1;panel.focus({preventScroll:true});panel.scrollIntoView({block:'nearest'});for(const field of document.querySelectorAll('#essay,#essay-body1,#essay-body2,#essay-conclusion'))field.setAttribute('aria-invalid','true');}
}
function showConflict() {
  const owner = model, current = owner.conflict;
  const panel = $('#conflict');
  const existing = $('#compare-draft');
  if (existing && panel.dataset.revision === String(current.revision)) return;
  existing?.remove();
  panel.dataset.revision = String(current.revision);
  const compare = document.createElement('button');
  compare.id = 'compare-draft';
  compare.type = 'button';
  compare.className = 'button';
  compare.textContent = 'Có bản mới · So sánh';
  compare.setAttribute('aria-controls','conflict');
  compare.onclick = () => {
    const heading = panel.querySelector('h3');
    heading.tabIndex = -1;
    heading.focus({preventScroll:true});
    panel.scrollIntoView({block:'center',behavior:'instant'});
  };
  $('#save-status').after(compare);
  $('#conflict').innerHTML = `<section class="conflict"><h3>Có bản lưu từ tab khác</h3><p>Bản đang gõ vẫn ở ô viết. Bản trên hệ thống (phiên bản ${current.revision}) ở dưới để em đối chiếu.</p><pre>${esc(current.text)}</pre><div class="actions"><button id="use-server">Dùng bản trên hệ thống</button><button id="keep-local">Giữ bản đang gõ và lưu</button></div><small>Cả hai nội dung được giữ trong lịch sử dự phòng trên thiết bị.</small></section>`;
  const resolve = async keepLocal => {
    if (model !== owner || model.conflict !== current) return;
    model.history.push({ text: model.text, serverText: current.text, at: Date.now() });
    model.baseRevision = current.revision; model.lastSavedText = current.text; model.pendingSave = null; model.conflict = null;
    if (!keepLocal) { model.text = current.text; setEssayText(current.text); }
    await persist();
    if (model !== owner || model.conflict || !panel.isConnected) return;
    panel.replaceChildren();
    compare.remove();
    if (keepLocal) await saveDraft(); else setSaveStatus('Đã dùng bản trên hệ thống · bản ' + current.revision);
  };
  $('#use-server').onclick = () => resolve(false).catch(editorError); $('#keep-local').onclick = () => resolve(true).catch(editorError);
}
async function saveDraft() {
  clearTimeout(saveTimer); const m = model, gen = generation;
  if (m.conflict) { showConflict(); throw Error('Hãy chọn bản muốn giữ sau khi đối chiếu.'); }
  if (locked()) return;
  if (m.saving) { await m.saving; return saveDraft(); }
  if (m.text === m.lastSavedText && !m.pendingSave) return;
  const payload = m.pendingSave || { kind: m.kind, revisionRound:m.revisionRound,text: m.text, expectedRevision: m.baseRevision, clientMutationId: uid() };
  m.pendingSave = payload; await persist(); setSaveStatus('Đang lưu lên hệ thống…');
  m.saving = (async () => {
    try {
      const r = await api('/student/assignments/' + encodeURIComponent(m.id) + '/draft', payload, 'PUT');
      if (gen !== generation) return;
      m.baseRevision = r.revision; m.lastSavedText = payload.text; m.pendingSave = null;m.checkSaved?.(); await persist();
      setSaveStatus(m.text === payload.text ? 'Đã lưu nháp trên hệ thống · bản ' + r.revision : 'Đã lưu bản trước · đang giữ thay đổi mới trên thiết bị');
    } catch (e) {
      if (gen !== generation) return;
      if (e.code === 'DRAFT_CONFLICT') { m.conflict = e.details.current; m.pendingSave = null; showConflict(); }
      setSaveStatus(m.conflict ? 'Nháp khác phiên bản. Bản đang gõ vẫn được giữ.' :
        'Chưa xác nhận lưu máy chủ. Nội dung đang gõ vẫn được giữ.', true);
      throw e;
    } finally { m.saving = null; }
  })();
  await m.saving;
  if (gen === generation && m.text !== m.lastSavedText) await saveDraft();
}
async function recoverReceipt() {
  const m = model, gen = generation;
  try {
    const receipt = await api('/student/receipts/' + encodeURIComponent(m.pendingSubmit.idempotencyKey));
    if (gen !== generation) return;
    m.pendingSubmit = null; await persist(); await openStudent(receipt.assignmentId);
  } catch (e) { if (gen === generation) setSaveStatus(e.status === 404 ? 'Chưa xác nhận được bài đã nộp. Em có thể bấm Nộp để thử lại.' : 'Chưa xác nhận được kết quả nộp. Hãy kết nối lại rồi kiểm tra trạng thái.', true); }
}
async function submitDraft() {
  if (working) return; working = true;
  const gen = generation;
  let phase = 'save';
  const button = $('#submit'); button.disabled = true;
  try {
    await handoutEditor?.flush();await saveDraft(); if (gen !== generation || !model) return; const m = model;
    phase = 'prepare';
    const conclusion=$('#essay-conclusion');
    const missing=conclusion&&[$('#essay'),$('#essay-body1'),$('#essay-body2'),conclusion].filter(Boolean).find(field=>!field.value.trim());
    if(missing){
      missing.setAttribute('aria-invalid','true');
      missing.focus();
      throw Error($('#essay-body1')?'Em hãy viết đủ bốn đoạn.':'Em hãy điền đủ Mở bài, Thân bài 1 và Kết bài.');
    }
    const directError=vietnameseWritingError(m.text)||basicSubmissionError(m.text);
    if(directError)throw Object.assign(Error('Bài chưa được nhận.'),{code:'SUBMISSION_INVALID',details:{errors:[directError]}});
    if (m.text !== m.lastSavedText) throw Error('Hãy lưu hết nội dung trước khi nộp.');
    let handoutCheckId=m.pendingSubmit?.draftRevision===m.baseRevision?m.pendingSubmit.handoutCheckId:null;
    if(m.state.assignment.handoutRequired&&!handoutCheckId){
      const revision=m.baseRevision,text=m.text,handoutHash=handoutEditor?.fingerprint;
      const result=await studentAlignment.run({draftRevision:revision,text,unchanged:()=>model===m&&m.text===text&&m.baseRevision===revision&&handoutEditor?.fingerprint===handoutHash&&!handoutEditor?.isDirty()});
      if(!result||gen!==generation||model!==m)return;handoutCheckId=result.id;
    }
    if (!m.pendingSubmit || m.pendingSubmit.draftRevision !== m.baseRevision) m.pendingSubmit = { draftRevision: m.baseRevision,revisionRound:m.revisionRound, idempotencyKey: uid() };
    if(handoutCheckId)m.pendingSubmit.handoutCheckId=handoutCheckId;
    if(m.kind==='original'&&twoRoundId(m.id)){
      const stamp=m.state.outlineConfirmation;
      if(!stamp){m.pendingSubmit=null;throw Error('Em mở lại bài để xác nhận dàn ý trước khi nộp nhé.');}
      m.pendingSubmit.outlineVersion=stamp.version;
      m.pendingSubmit.outlineSessionRef=stamp.sessionRef;
    }
    if(m.kind==='original'&&m.state.assignment.approvedOutlineRequired){
      m.pendingSubmit.outlineVersion=m.confirmedOutline?.sourceVersion;
      if(guidedWritingExperience(m.state.assignment))m.pendingSubmit.outlineSessionRef=m.confirmedOutline?.sourceSessionRef;
    }
    await persist();
    if (gen !== generation || model !== m) return;
    phase = 'submit';
    await api('/student/assignments/' + encodeURIComponent(m.id) + (m.kind === 'revision' ? '/revision' : '/submit'), m.pendingSubmit);
    if (gen !== generation || model !== m) return;
    phase = 'refresh';
    m.pendingSubmit = null; await persist();
    const compact = lesson3Experience(m.state.assignment);
    if (!compact) notice(m.kind === 'revision' ? 'Đã nhận bản sửa của em.' : 'Đã nhận bài hợp lệ và xếp hàng chấm.');
    await openStudent(m.id);
  } catch (e) {
    if(['PRACTICE_OUTLINE_STALE','SUBMISSION_INVALID','HANDOUT_CHECK_REQUIRED','HANDOUT_CHECK_STALE','LESSON3_OUTLINE_NOT_CONFIRMED','LESSON5_OUTLINE_NOT_CONFIRMED','LESSON7_OUTLINE_NOT_CONFIRMED','LESSON9_OUTLINE_NOT_CONFIRMED','LESSON15_OUTLINE_NOT_CONFIRMED','LESSON13_OUTLINE_NOT_CONFIRMED','LESSON11_OUTLINE_NOT_CONFIRMED'].includes(e.code)&&gen===generation&&model){model.pendingSubmit=null;await persist();}
    if((e.code==='LESSON3_OUTLINE_NOT_CONFIRMED'&&onlineAccess?.personal||['LESSON7_OUTLINE_NOT_CONFIRMED','LESSON9_OUTLINE_NOT_CONFIRMED','LESSON15_OUTLINE_NOT_CONFIRMED','LESSON13_OUTLINE_NOT_CONFIRMED','LESSON11_OUTLINE_NOT_CONFIRMED'].includes(e.code)&&onlineAccess)&&gen===generation&&model){
      await persist();
      const documentId=new URLSearchParams(location.search).get('documentId');
      if(trafficExperience(model.state.assignment))return openTrafficPreparation(model.id,documentId,++generation);
      const back=linkedHandoutUrl(model.id,documentId);
      if(model.confirmedOutline?.fastFoodChain)back.searchParams.set('ffChain','1');
      location.assign(back);
      return;
    }
    if (e.network && phase === 'save') e.message = 'Bài chưa được gửi. Chưa xác nhận lưu nháp. Em giữ nguyên nội dung, thử lưu lại rồi mới nộp.';
    if (e.network && phase === 'submit') e.message = 'Chưa xác nhận được kết quả nộp. Em giữ nguyên nội dung và dùng Cập nhật trạng thái để kiểm tra.';
    throw e;
  } finally { working = false; if (document.contains(button)){button.disabled = false;model?.checkRefresh?.();} }
}

async function docsView() {
  clearTimeout(saveTimer); await flushBackups(); const gen = ++generation; model = null;
  setRoute({view:'docs-debug'});
  const states = [];
  for (const a of assignments) states.push(await api('/student/assignments/' + encodeURIComponent(a.id)));
  if (gen !== generation) return;
  $('#app').innerHTML = docsViewHtml(states, me, events);
  document.querySelectorAll('[data-open]').forEach(b => b.onclick = () => openStudent(b.dataset.open).catch(showPageError));
  $('#docs-refresh').onclick = () => docsView().catch(showPageError);
}
async function teacherList() {
  document.title=initialPageTitle;
  clearTeacherComments();
  const gen = ++generation; teacherView = null;
  setRoute({});
  const [rows,scopes,alignmentRows]=await Promise.all([api('/teacher/submissions?includeUnsubmitted=1'),api('/assignments?homeOnly=1'),api('/teacher/handout-checks')]);
  if (gen !== generation) return;
  setWriting67Scope(scopes.map(a => a.classId));
  $('#app').innerHTML = teacherListHtml(rows, me, scopes);
  fastFoodCards(gen,rows);
  $('#app').insertAdjacentHTML('beforeend',alignmentTeacherQueueHtml(alignmentRows));
  document.querySelectorAll('[data-alignment-review]').forEach(b=>b.onclick=()=>openAlignmentReview(b.dataset.alignmentReview).catch(showPageError));
  if (!teacherFilterStates.has(me.id)) teacherFilterStates.set(me.id, {});
  const filters = teacherFilterStates.get(me.id);
  const onOpen = id => {
    filters.scrollY = scrollY;
    filters.selectedId = id;
    const row = rows.find(item => String(item.id) === id);
    openReview(id, { fromList: true, studentLabel: row?.label }).catch(showPageError);
  };
  setupTeacherFilters($('#app'), { rows, assignments: scopes, state: filters, onOpen });
  $('#refresh-teacher').onclick = () => teacherList().catch(showPageError);
  requestAnimationFrame(() => {
    if (gen !== generation) return;
    window.scrollTo(0, filters.scrollY || 0);
    const selected = [...document.querySelectorAll('#teacher-queue [data-review]')].find(b => b.dataset.review === filters.selectedId);
    selected?.focus({ preventScroll: true });
  });
}
async function openAlignmentReview(id){
 clearTeacherComments();const gen=++generation;teacherView=null;const data=await api('/teacher/handout-checks/'+encodeURIComponent(id));if(gen!==generation)return;
 $('#app').innerHTML=alignmentTeacherViewHtml(data);$('#back-alignment-list').onclick=()=>teacherList().catch(showPageError);
 setupSplitPanes($('#app'));
 // Đây là kết quả đọc của GV; các nút yêu cầu xem lại chỉ dành cho màn HV.
 $('#alignment-teacher-result').querySelectorAll('button').forEach(b=>b.remove());
 for(const [selector,decision]of [['#alignment-allow','allow'],['#alignment-revise','revise']])$(selector).onclick=async()=>{
  const message=$('#alignment-teacher-message').value;if(!message.trim()){$('#alignment-teacher-error').textContent='GV cần ghi lý do để học viên biết.';return;}
  $('#alignment-allow').disabled=true;$('#alignment-revise').disabled=true;
  try{await api('/teacher/handout-checks/'+encodeURIComponent(id)+'/decision',{expectedVersion:data.check.version,decision,message});if(gen===generation){await teacherList();notice('Đã lưu xác nhận đối chiếu handout.');}}
  catch(e){if(gen===generation){$('#alignment-teacher-error').textContent=e.message;$('#alignment-allow').disabled=false;$('#alignment-revise').disabled=false;}}
 };
}
async function openReview(id,{editPublished=false,fromList=false,studentLabel}={}) {
  clearTeacherComments();
  const gen=++generation,actor=me?.id,stamp=onlineAccess?.stamp(),route=location.href;
  const data=await retryHomeworkRead(()=>api('/teacher/submissions/'+encodeURIComponent(id)),
    ()=>generation===gen&&me?.id===actor&&route===location.href&&(!onlineAccess||onlineAccess.isCurrent(stamp)),
    delay=>notice('Đang chờ lượt mở bài. Hệ thống sẽ thử lại sau '+Math.ceil(delay/1000)+' giây.')).catch(error=>{
      if (gen === generation) throw error;
    });
  if (gen !== generation) return;
  setWriting67Scope([data.assignment.classId]);
  if(subjectId(data.assignment.id))document.title=subjectTitle+' · IZONE';
  else if(trafficExperience(data.assignment))document.title=data.assignment.id.includes('lesson15-')?lawTitle:data.assignment.id.includes('lesson13-')?youngTitle:trafficPageTitle;
  else if(document.title===subjectTitle+' · IZONE'||document.title===trafficPageTitle||document.title===lawTitle||document.title===youngTitle)document.title=initialPageTitle;
  const directReview = integratedTeacherExperience(data.assignment);
  setLesson3Chrome(directReview||!!runtime.richReviewDemo);
  const editing=!!data.review&&(directReview||!data.publication||editPublished);data.editingReview=editing;
  teacherView = { id, data, version: data.review?.version, result: structuredClone(data.review?.result) };
  if(editing){const backup=await loadBackup(draftKey(me.id,id,'teacher-review')).catch(()=>null);if(gen!==generation)return;if(backup?.version===data.review.version&&backup.result)data.review.result=backup.result;}
  setRoute({submission:id});
  $('#app').innerHTML = teacherReviewHtml(data, data.publication ? resultHtml(data.publication.result, true,false,data.assignment) : '', editing ? feedbackTabsHtml(data.review.result, { esc, marked, editable: true,taskOne:data.assignment.taskType==='task_1' }) : '', { directEdit: directReview });
  if (fromList) {
    const heading = $('#app h1');
    if (heading) {
      if (studentLabel) {
        heading.classList.add('review-student-title');
        heading.prepend(studentLabel + ' · ');
      }
      heading.tabIndex = -1;
      heading.focus({ preventScroll: true });
    }
    window.scrollTo({ top: 0, behavior: 'instant' });
  }
  setupSplitPanes($('#app'));
  const reviewRoot = $('.review-column'), reviewKey = 'hw5667:teacher-view:' + JSON.stringify([me.id, id]);
  let selectedRevisionId=data.revision?.id;let handoutKind='original';try{handoutKind=sessionStorage.getItem(reviewKey+':handout-kind')||'original';}catch{}
  const handout=setupReadOnlyHandout($('#source-panel-handout .handout-reader'),{
    assignmentId:data.assignment.id,submissionId:id,isCurrent:()=>gen===generation,
    loadHandout:()=>api('/teacher/submissions/'+encodeURIComponent(id)+'/handout?kind='+handoutKind+(handoutKind==='revision'&&selectedRevisionId?'&revisionId='+encodeURIComponent(selectedRevisionId):''))
  });
  setupSourceVersions($('#app'),{storageKey:reviewKey+':source:'+String(data.revision?.id||'no-revision'),onSelect:value=>{if(value!=='handout'){handoutKind=value;try{sessionStorage.setItem(reviewKey+':handout-kind',value);}catch{}}if(value==='handout')void handout.reload();}});
  let mounted;
  if(directReview&&(editing||data.publication)){
    mounted=mountIntegratedReview(reviewRoot,{taskOne:subjectId(data.assignment.id),result:editing?data.review.result:data.publication.result,
      editable:editing,storageKey:reviewKey+':card',
      onDirty:()=>{$('#review-status').textContent='Có chỉnh sửa chưa lưu · HV chưa thấy nội dung này.';}});
    if(editing)integratedTeacher=mounted;
  }
  setupFeedbackTabs(reviewRoot, { storageKey: reviewKey + ':tab', onSelect:mounted?.placeActions });
  if(!mounted)setupFeedbackCards(reviewRoot, { storageKey: reviewKey + ':card' });
  if (editing && !directReview) teacherCommentsEditor = setupTeacherComments($('#app'), {
    sourceText: data.submission.text, comments: data.review.result.teacherComments || [],
    onDirty: () => { $('#review-status').textContent = 'Có chỉnh sửa chưa lưu · HV chưa thấy nội dung này.'; },
    onSave: async () => { await saveTeacherReview(); return { dirty: reviewDirty() }; }
  });
  if(editing){
    reviewHighlights=setupReviewHighlights($('.review-form'),data.review.result.teacherHighlights,()=>{$('#review-status').textContent='Có chỉnh sửa chưa lưu · HV chưa thấy nội dung này.';});
    const toolbar=$('.review-toolbar'),form=$('.review-form');
    richReview=setupRichReview($('.review-form'));
    reviewToolbarObserver=new ResizeObserver(()=>form.style.setProperty('--review-toolbar-height',toolbar.getBoundingClientRect().height+'px'));
    reviewToolbarObserver.observe(toolbar);
  }
  for (const [selector, label] of [['.source-column', 'Bài gốc và bản sửa của học viên'], ['.review-column', 'Phản hồi và chỉnh sửa của giảng viên']]) {
    const panel = $(selector); panel.tabIndex = 0; panel.setAttribute('role', 'region'); panel.setAttribute('aria-label', label);
  }
  if ($('#back-teacher')) $('#back-teacher').onclick = () => { if (mayLeaveReview()) teacherList().catch(showPageError); };
  if ($('#reload-review')) $('#reload-review').onclick = () => openReview(id).catch(showPageError);
  if($('#edit-published-review'))$('#edit-published-review').onclick=()=>openReview(id,{editPublished:true}).catch(showPageError);
  if($('#cancel-published-edit'))$('#cancel-published-edit').onclick=()=>{if(mayLeaveReview())void openReview(id);};
  if($('#open-revision-round')){
    const payload={expectedRound:data.revisionRound.number,idempotencyKey:uid()};
    $('#open-revision-round').onclick=async()=>{if(directReview&&!mayLeaveReview())return;const button=$('#open-revision-round');button.disabled=true;try{await api('/teacher/submissions/'+encodeURIComponent(id)+'/revision-rounds',payload);await openReview(id);notice('Đã mở lượt sửa tiếp theo cho học viên.');}catch(e){notice(e.message);if(button.isConnected)button.disabled=false;}};
  }
  if($('#revision-history'))$('#revision-history').onchange=async event=>{
    const wanted=event.target.value;try{const revision=await api('/teacher/submissions/'+encodeURIComponent(id)+'/revisions/'+encodeURIComponent(wanted));if(gen!==generation||$('#revision-history')?.value!==wanted)return;
      selectedRevisionId=revision.id;$('.student-revision').textContent=revision.text;$('#revision-source-note').textContent='Lượt '+revision.round_number+' · Nhận lúc '+new Date(revision.created_ms).toLocaleString('vi-VN');
    }catch(e){notice(e.message);}
  };
  setupPublicationHistory($('#app'),data,'teacher',id,gen);
  if ($('#save-review')) {
    document.querySelectorAll('.review-form textarea').forEach(field => field.addEventListener('input', () => {
      $('#review-status').textContent = reviewDirty() ? 'Có chỉnh sửa chưa lưu · HV chưa thấy nội dung này.' : 'Đang xem bản nhận xét ' + teacherView.version + ' · chưa trả cho HV.';
    }));
    $('#save-review').onclick = () => saveTeacherReview().catch(reviewError);
    $('#approve').onclick = async () => {
      if (working) return; working = true; $('#approve').disabled = true;const publishingForm=$('.review-form');publishingForm.inert=true;
      try { if(teacherView.saving)await teacherView.saving;const result=collectTeacherReview(),fp=JSON.stringify(result);if(!teacherView.pendingPublish||teacherView.pendingPublish.fp!==fp)teacherView.pendingPublish={fp,expectedVersion:teacherView.version,result,expectedPublicationVersion:data.publication?.publication_version||0,idempotencyKey:uid()};await api('/teacher/submissions/' + encodeURIComponent(id) + '/publish', teacherView.pendingPublish); notice('Đã công bố đúng bản GV duyệt cho HV.'); await openReview(id); }
      catch (e) { reviewError(e); } finally { publishingForm.inert=false;working = false; if ($('#approve')) $('#approve').disabled = false; }
    };
  }
}
function setupPublicationHistory(root,data,role,id,gen){
  const select=root.querySelector('#publication-history');if(!select)return;
  const target=root.querySelector('#publication-history-content');let request=0,review;
  select.onchange=async()=>{
    const wanted=select.value,at=++request;
    review?.destroy();review=null;
    target.textContent=wanted?'Đang tải bản nhận xét…':'';
    if(!wanted)return;
    try{const value=await api('/'+role+'/submissions/'+encodeURIComponent(id)+'/publications/'+encodeURIComponent(wanted));if(gen!==generation||at!==request||!target.isConnected)return;
      const practiceStudentFeedback=role==='student'&&practice01Writing(data.assignment);
      target.innerHTML='<h3>Bản đã trả '+value.publication_version+'</h3>'+resultHtml(value.result,true,practiceStudentFeedback,data.assignment);
      // Mỗi snapshot là một vùng độc lập, kể cả quan hệ ARIA giữa tab và panel.
      const ids=new Map();target.querySelectorAll('[id]').forEach(element=>{const old=element.id,next='history-'+value.publication_version+'-'+old;ids.set(old,next);element.id=next;});
      for(const attribute of ['aria-controls','aria-labelledby'])target.querySelectorAll('['+attribute+']').forEach(element=>element.setAttribute(attribute,element.getAttribute(attribute).split(/\s+/).map(id=>ids.get(id)||id).join(' ')));
      setupFeedbackTabs(target);
      if((role==='teacher'&&integratedTeacherExperience(data.assignment))||
        integratedPublishedFeedback(data.assignment,role))review=mountIntegratedReview(target,{taskOne:subjectId(data.assignment.id),result:value.result,practiceFeedback:practiceStudentFeedback,showStudentKeepBadge:practiceStudentFeedback||(role==='student'&&lesson3Experience(data.assignment))});
      else setupFeedbackCards(target);
    }catch(e){if(gen===generation&&at===request&&target.isConnected){review?.destroy();review=null;target.textContent=e.message;}}
  };
}
function reviewDirty() {
  if (!teacherView || !($('#review-feedback')||integratedTeacher)) return false;
  return !equalReview(collectTeacherReview(),teacherView.result);
}
function collectTeacherReview(){
  const result=structuredClone(teacherView.result);
  const integrated=integratedTeacher?.collect();
  if(integrated){
    if(integrated.richReview)result.richReview=integrated.richReview;
    if(integrated.trccText!==undefined)result.trcc=integrated.trccText;
    if(integrated.feedback!==undefined)result.feedback=integrated.feedback;
  }else{
    result.feedback=$('#review-feedback').value;result.trcc=$('#review-trcc').value;
  }
  if (teacherCommentsEditor) {
    const comments = teacherCommentsEditor.collect();
    if (comments.length || 'teacherComments' in result) result.teacherComments = comments;
  }
  const cards=languageCards(result).map(card=>({id:card.id,revised_text:card.revised_text,explanation:card.explanation}));
  document.querySelectorAll('[data-revised]').forEach(e=>{cards.find(c=>c.id===e.dataset.cardKey).revised_text=e.value;});
  document.querySelectorAll('[data-explanation]').forEach(e=>{cards.find(c=>c.id===e.dataset.cardKey).explanation=e.value;});
  const defaults=languageCards(result).map(card=>({id:card.id,revised_text:card.revised_text,explanation:card.explanation}));
  if(result.languageCards||JSON.stringify(cards)!==JSON.stringify(defaults))result.languageCards=cards;
  const highlights=integrated?{...result.teacherHighlights,...reviewHighlights?.collect()}:(reviewHighlights?.collect()||{});
  if(integrated?.trccText!==undefined)delete highlights.trcc;
  if(integrated?.feedback!==undefined)delete highlights.feedback;
  if(Object.keys(highlights).length||result.teacherHighlights)result.teacherHighlights=highlights;
  return result;
}
function mayLeaveReview() {
  return !reviewDirty() || confirm('Phản hồi chưa được lưu. Bạn muốn rời bài và bỏ các chỉnh sửa?');
}
function reviewError(e) { if ($('#review-error')) $('#review-error').innerHTML = `<div class="error-panel">${esc(e.message)} Nội dung đang chỉnh vẫn ở đây; tải lại sau khi giữ một bản sao nếu có xung đột.</div>`; }
async function saveTeacherReview() {
  if (teacherView?.saving) { await teacherView.saving; return saveTeacherReview(); }
  const view = teacherView, gen = generation, result = collectTeacherReview();
  if (equalReview(result,view.result)) return;
  view.saving = api('/teacher/submissions/' + encodeURIComponent(view.id) + '/review', { expectedVersion: view.version, result }, 'PUT');
  try {
    const saved = await view.saving;
    if (gen !== generation || teacherView !== view) throw Error('Phiên hoặc bài đang mở đã đổi. Bản lưu chỉ thuộc bài trước.');
    integratedTeacher?.commit(result,saved.result);
    view.version = saved.version; view.result = saved.result; teacherCommentsEditor?.commit(saved.result.teacherComments || []);
    $('#review-status').textContent = reviewDirty() ? 'Đã lưu bản trước; còn chỉnh sửa mới chưa lưu.' : 'Đã lưu bản nhận xét ' + saved.version + ' · chưa trả cho HV.';
  } finally { view.saving = null; }
}
async function operatorView() {
  const gen = ++generation; const data = await api('/operator/overview');
  if (gen !== generation) return;
  $('#app').innerHTML = operatorViewHtml(data, events);
  const back = document.createElement('button'); back.className = 'text-button back'; back.textContent = '← Tất cả bài học viên';
  back.onclick = () => operatorLibrary().catch(showPageError); $('#app').prepend(back);
  $('#ops-refresh').onclick = () => operatorView().catch(showPageError);
  $('#set-fault').onclick = async () => {
    try { const r = await api('/operator/fault', { name: $('#fault-name').value, remaining: Number($('#fault-count').value) }); $('#fault-feedback').textContent = 'Đã đặt ' + r.remaining + ' lượt lỗi cho ' + r.name + '.'; }
    catch (e) { notice(e.message); }
  };
  document.querySelectorAll('[data-retry]').forEach(b => b.onclick = async () => {
    try { await api('/operator/' + b.dataset.type + '/' + encodeURIComponent(b.dataset.retry) + '/retry', {}); await operatorView(); notice('Đã xếp lại đúng bước lỗi.'); }
    catch (e) { notice(e.message); }
  });
}
async function operatorLibrary() {
  const gen = ++generation; model = null; teacherView = null;
  const data = await api('/operator/library'); if (gen !== generation) return;
  setRoute({}); $('#app').innerHTML = operatorLibraryHtml(data);
  if (!teacherFilterStates.has(me.id)) teacherFilterStates.set(me.id, {});
  setupTeacherFilters($('#app'), { rows: data.submissions, assignments: data.assignments, classIds: data.classes, state: teacherFilterStates.get(me.id), onOpen: id => openOperatorReview(id).catch(showPageError) });
  $('#refresh-operator-library').onclick = () => operatorLibrary().catch(showPageError);
  $('#open-ops').onclick = () => operatorView().catch(showPageError);
}
async function openOperatorReview(id) {
  const gen = ++generation; const data = await api('/operator/submissions/' + encodeURIComponent(id));
  if (gen !== generation) return;
  const result = data.publication?.result || data.review?.result || data.ai;
  $('#app').innerHTML = operatorReviewHtml(data, result ? resultHtml(result,false,false,data.assignment) : '', data.ai ? resultHtml(data.ai,false,false,data.assignment) : '');
  setupSplitPanes($('#app'));
  $('#operator-back').onclick = () => operatorLibrary().catch(showPageError);
  for (const selector of ['.source-column', '.review-column']) { const panel = $(selector); panel.tabIndex = 0; panel.setAttribute('role', 'region'); panel.setAttribute('aria-label', selector === '.source-column' ? 'Bài học viên' : 'Phản hồi bài viết'); }
}
let polling = false;
setInterval(() => { if (me) api('/session').catch(() => {}); }, 15000);
setInterval(async () => {
  void refreshQ51RoundOneStatus();
  if (polling || !me || me.role !== 'student' || !model || !locked()) return;
  polling = true; const gen = generation, id = model.id;
  try {
    const state = await api('/student/assignments/' + encodeURIComponent(id));
    if (gen !== generation) return;
    const before = model.state;
    const compactStatus = lesson3Experience(state.assignment);
    const statusChanged = compactStatus
      ? lesson3Status(state.submission) !== lesson3Status(before.submission) || state.revision?.id !== before.revision?.id
      : state.submission?.status !== before.submission?.status;
    if (state.publication?.id!==before.publication?.id || state.revisionRound?.number!==before.revisionRound?.number || statusChanged) {
      await openStudent(id, { resultSubmissionId: model.resultSubmissionId });
    }
  } catch { /* Giữ màn hiện tại khi mất mạng; không biến thành thành công. */ }
  finally { polling = false; }
}, 5000);
window.addEventListener('beforeunload', e => {
  const dirtyDraft = model && !locked() && (model.text !== model.lastSavedText || model.pendingSubmit);
  if (dirtyDraft || reviewDirty()) { if (dirtyDraft) persist(); e.preventDefault(); e.returnValue = ''; }
});
async function start() {
  frontend=frontendConfiguration(runtime);
  if(frontend.mode==='online'&&new URLSearchParams(location.search).get('workspace')==='k67'&&!new URLSearchParams(location.search).has('documentId')){
    const course=await import('./course-writing.js?verify=3112&v=20261225b&verifyBuild=3112c');
    if(course.courseRoute(new URLSearchParams(location.search))){
      const css=document.createElement('link');css.rel='stylesheet';css.href=new URL('./course-writing.css?v=20261225b',import.meta.url).href;
      document.head.append(css);
      return course.mountCourse($('#app'),frontend.apiBase);
    }
  }
  if(runtime.richReviewDemo) $('.brand').removeAttribute('href');
  if(frontend.mode==='online'){onlineAccess=createOnlineAccess(frontend,{onWarning:message=>requestAnimationFrame(()=>notice(message)),onTeacherChanged:changeOnlineAccess,onReady:session=>completeOnlineSession(session).catch(showPageError)});$('.brand').onclick=async e=>{e.preventDefault();try{if(lesson3Experience(model?.state.assignment)||integratedTeacherExperience(teacherView?.data.assignment))return;if(me?.role==='student')await studentWorkspace();else if(me&&mayLeaveReview()){await preserveLocalWork();setRoute({});await home();}else if(!me)await loginView();}catch(error){if(model)editorError(error);else showPageError(error);}};await loginView();return;}
  try { const session = await api('/session'); me = session.person; csrf = session.csrf; await home(); }
  catch (e) { if (e.status === 401) await loginView(); else showPageError(e); }
}
start().catch(showPageError);
