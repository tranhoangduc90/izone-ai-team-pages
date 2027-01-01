import {historyCards,arrangeHistory,distinctWorksheets} from '/izone-ai-team-pages/progress-log/releases/a1f24eaebb160776/progress-log/session-history.js';
import {beginScreen,entrySource} from '/izone-ai-team-pages/progress-log/releases/a1f24eaebb160776/progress-log/screen-timings.js';
import {contentTitle,skillsLabel,sessionHeading,sessionState} from '/izone-ai-team-pages/progress-log/releases/a1f24eaebb160776/progress-log/session-presentation.js';
import {draftSnapshot,reconcileDraft,renderScoreInput,sameResponses,scoreText} from '/izone-ai-team-pages/progress-log/releases/a1f24eaebb160776/progress-log/score-draft.js';
import {openDraftRecovery,draftMarker,changedDraftResponses,applyDraftResponses} from '/izone-ai-team-pages/progress-log/releases/a1f24eaebb160776/progress-log/draft-recovery.js';
import {applyCalendarToJourney,renderPortalCalendar,watchPortalCalendar} from '/izone-ai-team-pages/progress-log/releases/a1f24eaebb160776/progress-log/portal-calendar.js';
import {createReadCoordinator,visibleRefresh,assignmentStatus,unsupportedRead,readJourney} from '/izone-ai-team-pages/progress-log/releases/a1f24eaebb160776/progress-log/read-coordinator.js';
import {pilotEntry} from '/izone-ai-team-pages/progress-log/releases/a1f24eaebb160776/progress-log/pilot-entry.js';
import {dropdownOptionLabel} from '/izone-ai-team-pages/progress-log/releases/a1f24eaebb160776/progress-log/dropdown-option-label.js';
import {commentPanel,paintJourneyComments,createCommentPoller,bindDialogDismiss} from '/izone-ai-team-pages/progress-log/releases/a1f24eaebb160776/progress-log/session-comments.js';
import {observeSubmissionWindow, windowCanSubmit, submissionWindowMessage} from '/izone-ai-team-pages/progress-log/releases/a1f24eaebb160776/progress-log/submission-window.js';
import {createCourseStudentIdentity,requestMappingStudentIdentity} from '/izone-ai-team-pages/progress-log/releases/a1f24eaebb160776/shared/course-student-identity.js';
import {legacyFeedbackForView} from '/izone-ai-team-pages/progress-log/releases/a1f24eaebb160776/progress-log/thuy-live/feedback-policy.js';
import {assignmentAllowsEntry,createStudentSessionDashboard,dashboardSessionState,latestAssignedSession,preserveSessionComments,renderLatestSession,studentEntryState,studentHistoryRows,visibleStudentSessions} from '/izone-ai-team-pages/progress-log/releases/a1f24eaebb160776/progress-log/student-session-dashboard.js';
import {stampProgressStudent,markProgressLogout,progressPinWasLoggedOut,consumeProgressStudentHandoff} from '/izone-ai-team-pages/progress-log/releases/a1f24eaebb160776/progress-log/student-session-memory.js';
import {writingResultLink} from '/izone-ai-team-pages/progress-log/releases/a1f24eaebb160776/progress-log/student-test-results.js';
import {studentInstructions} from '/izone-ai-team-pages/progress-log/releases/a1f24eaebb160776/progress-log/student-instructions.js';
import { allowedGroup, memoryKey, officialStudent, readMemory, resolveRememberedStudent,
  writeMemory } from '/izone-ai-team-pages/progress-log/releases/a1f24eaebb160776/shared/student-memory.js';

/*
 * Dữ liệu nhận vào: token phiếu trong URL fragment, danh sách lớp và FormDefinitionV1 từ API.
 * Xử lý: học viên xác nhận tên, trả lời từng checkpoint, lưu draft có revision và nộp idempotent.
 * Kết quả: màn hình xác nhận server đã nhận bài và trạng thái điểm danh; token không nằm trong query/log GitHub Pages.
 * Khi lỗi: câu trả lời vẫn ở sessionStorage của tab này, thông báo rõ và không tự coi là đã điểm danh.
 */

const config = window.PROGRESS_LOG_CONFIG || {};
const THUY_UI=location.pathname.endsWith('/thuy.html')||new URLSearchParams(location.search).get('presentation')==='thuy';
let thuySkills;
let renderSessionReview;
let journeyStyle;
function loadJourneyStyle(){
  if(journeyStyle)return;
  journeyStyle=document.createElement('link');
  journeyStyle.rel='stylesheet';
  journeyStyle.href=new URL('/izone-ai-team-pages/progress-log/releases/a1f24eaebb160776/progress-log/journey.css',import.meta.url);
  journeyStyle.addEventListener('error',()=>{journeyStyle.remove();journeyStyle=null;},{once:true});
  document.head.append(journeyStyle);
}
if(THUY_UI){document.body.classList.add('thuy-live','thuy-student');for(const path of ['/izone-ai-team-pages/progress-log/releases/a1f24eaebb160776/progress-log/thuy-live/styles.css','/izone-ai-team-pages/progress-log/releases/a1f24eaebb160776/progress-log/student-session-dashboard.css','/izone-ai-team-pages/progress-log/releases/a1f24eaebb160776/progress-log/the24.css']){const css=document.createElement('link');css.rel='stylesheet';css.href=new URL(path,import.meta.url);document.head.append(css);}}
const AUTOSAVE_IDLE_MIN_MS = 5_000;
const AUTOSAVE_IDLE_MAX_MS = 12_000;
const AUTOSAVE_FORCE_MIN_MS = 25_000;
const AUTOSAVE_FORCE_MAX_MS = 45_000;
const state = {
  publicToken: '',
  assignment: null,
  selectedStudent: null,
  attempt: null,
  responses: {},
  checkpointIndex: 0,
  changeVersion: 0,
  savedVersion: 0,
  idleTimer: 0,
  maxTimer: 0,
  saveChain: Promise.resolve(),
  checkpointSubmissions: new Map(),
  submissionPayload: null,
  submitting: false,
  confirmedStudent: null,
  startingAttempt: false,
  journeyReturnView: 'confirmView',
  journeyLoading: false,
  journeyOnly: false
};

const viewIds = ['identityView', 'confirmView', 'formView', 'resultView', 'journeyLoadingView', 'journeyView', 'journeyDetailView', 'errorView'];
const elements = Object.fromEntries([
  'notice', ...viewIds, 'brandLabel', 'sessionLabel', 'assignmentTitle', 'classLabel', 'studentSelect',
  'chooseStudentButton', 'rememberStudentRow', 'rememberStudent', 'rememberStudentStatus', 'changeRememberedStudent',
  'confirmName', 'confirmContext', 'confirmButton', 'journeyButton', 'backToNamesButton',
  'studentNameLabel', 'formContextLabel', 'saveState', 'progressBar', 'reflectionForm',
  'checkpointLabel', 'checkpointTitle', 'checkpointInstructions', 'questionList', 'previousButton',
  'nextButton', 'submitButton', 'resultTitle', 'attendanceResult', 'completenessResult',
  'journeyResultButton', 'journeyStudentName', 'journeyClassName', 'attendedCount', 'submittedCount',
  'reportCount', 'journeyStatus', 'journeySessions', 'journeyReports', 'journeyReportList', 'journeyBackButton',
  'journeyLoadingStatus', 'journeyRetryButton', 'journeyLoadingBackButton', 'journeySpinner',
  'journeyAssignedCount', 'journeyPlanCount', 'journeyCorrectCount', 'journeyIncorrectCount', 'journeyListTitle', 'journeySummaryButton', 'journeySummaryDialog', 'journeySummaryContent',
  'journeyDetailContent', 'journeyDetailStatus', 'journeyDetailBackButton', 'journeyDetailRetryButton',
  'gradedResults', 'gradedSummary', 'gradedItemList',
  'errorTitle', 'errorMessage', 'retryButton'
].map(id => [id, document.getElementById(id)]));

const studentMemory = {
  key: '', storage: null, group: null, busy: false, preference: true, enabled: false, installed: false
};
let courseIdentity=null;

async function applyCommonStudentMemory(){
  if(!courseIdentity||studentMemory.busy||state.attempt)return;
  const entryParams=new URLSearchParams(location.hash.slice(1)),expectedRef=entryParams.get('student');
  const handoff=consumeProgressStudentHandoff({classId:state.assignment.class.id,studentRefs:state.assignment.roster.map(s=>s.studentRef),expectedRef});
  if(handoff){courseIdentity.pin(handoff.studentRef,{classRef:handoff.classId});stampProgressStudent();elements.rememberStudent.checked=studentMemory.preference=handoff.remember;}
  const own=courseIdentity.getPinned();
  if(own&&progressPinWasLoggedOut())return;
  let selected,selection=null;
  if(own?.studentRef)selected=state.assignment.roster.find(s=>s.studentRef===own.studentRef);
  else{
    selection=await courseIdentity.resolve({studentRefs:state.assignment.roster.filter(officialStudent).map(s=>s.studentRef),expectedRef:expectedRef||''});
    if(selection.status!=='unique')return;
    selected=state.assignment.roster.find(s=>s.studentRef===selection.alias.studentRef);
  }
  if(!selected||expectedRef&&selected.studentRef!==expectedRef){memoryStatus('Chọn đúng người của đường dẫn trước khi mở phiếu. Danh tính và bài cũ được giữ.');return;}
  state.selectedStudent=state.confirmedStudent=selected;elements.studentSelect.value=selected.studentRef;
  studentMemory.busy=true;state.automaticSelection=selection;
  if(THUY_UI&&['sessions','journey'].includes(entryParams.get('view'))){
    await openDashboardOnly();
    if(state.journeyData?.student?.studentRef===selected.studentRef){
      if(selection)await courseIdentity.commit(courseIdentity.automaticContext(selection),{automatic:true});
      courseIdentity.pin(selected.studentRef);stampProgressStudent();
      if(entryParams.get('view')==='journey')await openIntegratedJourney('formView');
    }return;
  }
  if(state.journeyOnly||!windowCanSubmit(observedWindow,performance.now())){
    if(THUY_UI){await openDashboardOnly();if(state.journeyData?.student?.studentRef===selected.studentRef){if(selection)void courseIdentity.commit(courseIdentity.automaticContext(selection),{automatic:true});courseIdentity.pin(selected.studentRef);stampProgressStudent();}return;}
    await openIntegratedJourney('confirmView');
    if(state.journeyData?.student?.studentRef===selected.studentRef&&!elements.journeyView.hidden){
      if(selection)void courseIdentity.commit(courseIdentity.automaticContext(selection),{automatic:true});
      courseIdentity.pin(selected.studentRef);stampProgressStudent();
    }
  }else await startAttempt({selection,pinned:Boolean(own)});
}
function explainStudentExit(text){
  setNotice(text,'error');
  const button=document.getElementById('progressLogChangeStudent');
  if(!button)return;
  let note=document.getElementById('studentExitReason');
  if(!note){
    note=document.createElement('span');
    note.id='studentExitReason';
    note.setAttribute('role','alert');
    button.before(note);
    button.setAttribute('aria-describedby',note.id);
  }
  note.textContent=text;
}
async function changeProgressStudent(){
  document.getElementById('studentExitReason')?.remove();
  document.getElementById('progressLogChangeStudent')?.removeAttribute('aria-describedby');
  if(!courseIdentity)return clearRememberedSelection();
  if(state.startingAttempt||state.submitting){setNotice('Hãy chờ mở hoặc nộp phiếu xong trước khi đổi người.');return;}
  if(state.attempt&&!state.submissionPayload){
    if(storeLocalDraft()===false){explainStudentExit('Chưa thoát. Hãy sao chép phần vừa viết vì thiết bị chưa lưu được nháp.');return;}
    await flushDraft();
    if(state.savedVersion!==state.changeVersion){explainStudentExit('Chưa thoát vì nháp chưa lưu xong. Kiểm tra mạng rồi bấm Đăng xuất lại.');return;}
  }
  if((await courseIdentity.forget()).status!=='empty'){explainStudentExit('Chưa đăng xuất được. Phiếu và nháp vẫn được giữ.');return;}
  markProgressLogout();clearSaveTimers();state.journeyGeneration=(state.journeyGeneration||0)+1;state.journeyController?.abort();
  state.journeyDetailGeneration=(state.journeyDetailGeneration||0)+1;state.journeyDetailController?.abort();
  state.dashboardGeneration=(state.dashboardGeneration||0)+1;state.dashboardController?.abort();studentDashboard?.clear();state.dashboardKey='';
  Object.assign(state,{selectedStudent:null,confirmedStudent:null,attempt:null,responses:{},changeVersion:0,savedVersion:0,
    thuyReadOnly:null,thuyExpanded:new Set(),thuyCompletionError:'',thuyComments:null,
    submissionPayload:null,automaticSelection:null,journeyData:null,journeyLoading:false,dashboardDenied:false,dashboardLoading:false,dashboardReadAt:0,checkpointSubmissions:new Map(),saveChain:Promise.resolve()});
  studentMemory.busy=false;elements.studentSelect.value='';elements.chooseStudentButton.disabled=true;
  elements.journeyDetailContent.replaceChildren();elements.journeySessions.replaceChildren();elements.journeyView.querySelector('#thuyStudentSkills')?.remove();
  syncStudentMemoryControls();showView('identityView');setNotice('Đã đăng xuất. Hãy chọn người học.');
  location.replace(new URL('./student.html',location.href));
}

function progressRosterGroup() {
  if (!state.assignment) return null;
  return {
    classRef: state.assignment.class?.classRef || state.assignment.class?.classId || state.assignment.class?.id || state.assignment.class?.name || '',
    className: state.assignment.class?.name || '',
    students: state.assignment.roster || []
  };
}

function memoryStatus(message = '') {
  elements.rememberStudentStatus.textContent = message;
}

function syncStudentMemoryControls() {
  if(courseIdentity){
    elements.rememberStudentRow.hidden=false;elements.changeRememberedStudent.hidden=true;
    elements.rememberStudent.disabled=courseIdentity.read().status==='unavailable'||Boolean(state.selectedStudent&&!officialStudent(state.selectedStudent));
    elements.rememberStudent.checked=studentMemory.preference;
    if(!elements.rememberStudentStatus.textContent)memoryStatus('Lần sau trình duyệt tự nhận bạn và mở đúng phiếu. Bỏ tick nếu dùng máy chung.');
    return;
  }
  const selected = state.selectedStudent;
  const nonOfficial = Boolean(selected) && !officialStudent(selected);
  elements.rememberStudentRow.hidden = !studentMemory.enabled;
  elements.rememberStudent.disabled = !studentMemory.storage || nonOfficial;
  elements.rememberStudent.checked = studentMemory.preference && !nonOfficial;
  const remembered = readMemory(studentMemory.storage, studentMemory.key);
  elements.changeRememberedStudent.hidden = !studentMemory.enabled || (!selected && !remembered.studentRef);
  if (!studentMemory.enabled) return;
  if (!studentMemory.storage) memoryStatus('Trình duyệt chưa lưu được lựa chọn. Bạn vẫn có thể chọn và làm phiếu.');
  else if (nonOfficial) memoryStatus('Hồ sơ này chỉ dùng trong phiếu hiện tại và không được ghi nhớ.');
  else if (!elements.rememberStudentStatus.textContent) memoryStatus('Bỏ tick nếu dùng máy chung. Bạn vẫn cần xác nhận tên trước khi mở phiếu.');
}

function applyStudentMemory() {
  if (!studentMemory.enabled || studentMemory.busy || state.attempt) return;
  const remembered = readMemory(studentMemory.storage, studentMemory.key);
  const match = resolveRememberedStudent([studentMemory.group], remembered.studentRef, '', config.STUDENT_MEMORY);
  state.selectedStudent = match?.student || null;
  elements.studentSelect.value = match?.studentRef || '';
  elements.chooseStudentButton.disabled = !state.selectedStudent;
  if (match) memoryStatus('Đã chọn sẵn tên của bạn. Kiểm tra trước khi tiếp tục.');
  else if (remembered.studentRef) memoryStatus('Tên đã nhớ không còn phù hợp với danh sách phiếu này. Hãy chọn lại.');
  else if (remembered.status === 'unavailable') memoryStatus('Trình duyệt chưa đọc được ghi nhớ. Bạn vẫn có thể chọn và làm phiếu.');
  else memoryStatus('Bỏ tick nếu dùng máy chung. Hãy chọn đúng tên trước khi mở phiếu.');
  syncStudentMemoryControls();
}

function clearRememberedSelection() {
  if (studentMemory.busy || state.attempt) return false;
  if (!writeMemory(studentMemory.storage, studentMemory.key, '')) {
    memoryStatus('Không thể xóa ghi nhớ trong trình duyệt. Hãy kiểm tra cài đặt lưu dữ liệu.');
    return false;
  }
  state.selectedStudent = null;
  elements.studentSelect.value = '';
  elements.chooseStudentButton.disabled = true;
  memoryStatus('Đã quên lựa chọn trên thiết bị này. Hãy chọn người học.');
  syncStudentMemoryControls();
  elements.studentSelect.focus();
  return true;
}

function installStudentMemory() {
  if(!config.DEMO_MODE&&!['DEMO-56','DEMO-67'].includes(state.assignment.courseCode)){
    courseIdentity=createCourseStudentIdentity({product:'progress-log',entry:state.assignment.assignmentId,requestIdentity:input=>requestMappingStudentIdentity(input,config.API_BASE_URL)});
    studentMemory.enabled=true;
    if(!studentMemory.installed){
      elements.rememberStudent.addEventListener('change',()=>{studentMemory.preference=elements.rememberStudent.checked;});
      const change=elements.changeRememberedStudent.cloneNode(true);change.id='progressLogChangeStudent';change.hidden=false;
      change.textContent='Đăng xuất';change.addEventListener('click',()=>void changeProgressStudent());
      if(THUY_UI){
        const account=document.createElement('div'),name=document.createElement('span');
        account.className='student-account';name.id='progressLogStudentName';account.append(name,change);
        document.querySelector('.topbar').append(account);
      }else document.querySelector('.topbar').append(change);
      studentMemory.installed=true;
    }
    courseIdentity.subscribe(()=>{if(state.attempt||state.confirmedStudent)setNotice('Người đã nhớ vừa đổi ở tab khác. Phiếu này vẫn giữ nguyên người và câu trả lời.');});
    syncStudentMemoryControls();return;
  }
  studentMemory.group = progressRosterGroup();
  studentMemory.enabled = Boolean(config.STUDENT_MEMORY?.enabled && allowedGroup(studentMemory.group, config.STUDENT_MEMORY));
  if (!studentMemory.enabled) {
    elements.rememberStudentRow.hidden = true;
    elements.changeRememberedStudent.hidden = true;
    return;
  }
  studentMemory.key = memoryKey(config.API_BASE_URL, location.href);
  try { studentMemory.storage = window.localStorage; } catch { studentMemory.storage = null; }
  if (!studentMemory.installed) {
    elements.rememberStudent.addEventListener('change', () => { studentMemory.preference = elements.rememberStudent.checked; });
    elements.changeRememberedStudent.addEventListener('click', clearRememberedSelection);
    window.addEventListener('storage', event => {
      if (event.storageArea !== studentMemory.storage || (event.key !== studentMemory.key && event.key !== null)) return;
      if (studentMemory.busy || state.attempt || state.submitting) {
        setNotice('Lựa chọn ghi nhớ đã đổi ở tab khác. Phiếu đang mở vẫn thuộc người học hiện tại.', '');
        return;
      }
      applyStudentMemory();
    });
    studentMemory.installed = true;
  }
  applyStudentMemory();
}

let commentPoller=null;
let studentDashboard=null;
if(THUY_UI&&!config.DEMO_COMPACT_PREVIEW){
  const before=document.createElement('div'),after=document.createElement('div');before.id='studentDashboardLatest';after.id='studentDashboardSessions';after.hidden=true;
  elements.reflectionForm.before(before);elements.reflectionForm.after(after);
  studentDashboard=createStudentSessionDashboard({before,after,onOpen:openDashboardSession,onRetry:()=>void loadStudentDashboard({force:true}),onJourney:()=>void openIntegratedJourney('formView')});
}
const dashboardStudent=()=>state.attempt?.identity?.studentRef||state.thuyReadOnly?.student?.studentRef||state.confirmedStudent?.studentRef;
function renderDashboardViews(){
  const sessions=document.getElementById('studentDashboardSessions');
  if(sessions)sessions.hidden=Boolean(state.attempt||state.thuyReadOnly);
  if(!state.journeyData)return;
  if(!elements.journeyView.hidden)renderIntegratedJourney(state.journeyData);
  if(!elements.formView.hidden)studentDashboard?.render(state.journeyData,{currentId:state.assignment.assignmentId,
    available:!state.dashboardStale,showLatest:!state.attempt&&!state.thuyReadOnly});
}
async function loadStudentDashboard({force=false,source='navigation'}={}){
  if(!studentDashboard||!dashboardStudent())return;
  const studentRef=dashboardStudent(),publicToken=state.publicToken,assignment=state.assignment,key=publicToken+':'+studentRef;
  if(state.dashboardKey===key&&(state.dashboardLoading||!force&&Date.now()-(state.dashboardReadAt||0)<30_000))return;
  state.dashboardController?.abort();const generation=(state.dashboardGeneration||0)+1;state.dashboardGeneration=generation;
  const controller=new AbortController();state.dashboardController=controller;
  if(state.dashboardKey!==key){studentDashboard.clear();state.dashboardReadAt=0;}state.dashboardKey=key;state.dashboardLoading=true;if(!state.dashboardReadAt)studentDashboard.loading();
  const current=()=>state.dashboardGeneration===generation&&dashboardStudent()===studentRef&&publicToken===state.publicToken&&assignment===state.assignment;
  const timer=setTimeout(()=>controller.abort(),15_000);
  const trace=beginScreen('student','journey',source);
  try{
    const previous=state.journeyData?.student?.studentRef===studentRef&&String(state.journeyData.class?.classId)===String(assignment.class.id)
      ?state.journeyData:null;
    const journey=await readJourney((path,opt)=>apiRequest(path,{...opt,trace}),{publicToken,studentRef,identityConfirmed:true,includeSkills:true},previous,controller.signal);
    if(!current())return;
    if(journey.student?.studentRef!==studentRef||String(journey.class?.classId)!==String(assignment.class.id))throw Error('Danh sách chưa khớp học viên và lớp.');
    state.dashboardReadAt=Date.now();
    if(previous===journey&&!state.dashboardStale&&!state.dashboardDenied){trace?.ready();return;}
    state.journeyData=!journey.version||journey.commentsStatus?preserveSessionComments(state.journeyData,journey):journey;
    state.dashboardStale=false;
    if(journey.version&&!journey.commentsStatus&&(!previous||previous.commentsVersion!==journey.commentsVersion)){
      applyStudentComments({studentRef,classId:journey.class.classId,
        comments:journey.sessions.map(row=>row.sessionComment).filter(Boolean)},{studentRef});
    }else renderDashboardViews();
    if(!elements.journeyView.hidden){
      if(previous?.portalSchedule?.version!==journey.portalSchedule?.version||previous?.portalSchedule?.stale!==journey.portalSchedule?.stale)
        startIntegratedCalendar({key,publicToken,studentRef,classId:String(assignment.class.id)},journey.portalSchedule);
      if(previous?.skillsVersion!==journey.skillsVersion||previous?.dataVersion!==journey.dataVersion)
        await loadThuyStudentSkills(journey,{signal:controller.signal,current});
    }
    if(state.dashboardDenied){state.dashboardDenied=false;elements.reflectionForm.hidden=!state.attempt&&!state.thuyReadOnly;if(!elements.reflectionForm.hidden)renderCheckpoint();}
    trace?.ready();
  }catch(error){trace?.fail(error,current()&&controller.signal.aborted);if(current()){
    state.dashboardStale=true;
    if([401,403,404].includes(error.status)){
      state.reviewDialog?.close();storeLocalDraft();state.dashboardDenied=true;state.journeyData=null;studentDashboard.clear();elements.reflectionForm.hidden=true;
      if(!elements.journeyView.hidden){
        elements.journeySessions.replaceChildren();delete elements.journeySessions.dataset.signature;
        elements.journeyView.querySelector('#studentUpcoming')?.replaceChildren();
        elements.journeyView.querySelector('#thuyStudentSkills')?.remove();
        showView('journeyLoadingView');elements.journeyLoadingStatus.textContent=error.message;
        elements.journeySpinner.hidden=true;elements.journeyRetryButton.hidden=false;
      }
    }else renderDashboardViews();
    studentDashboard.error(controller.signal.aborted?'Quá thời gian chờ; hãy thử lại.':error.message);
    return false;
  }}
  finally{trace?.cancel();clearTimeout(timer);if(current())state.dashboardLoading=false;}
}
async function openDashboardOnly(){
  if(!state.confirmedStudent)return;
  elements.studentNameLabel.textContent=state.confirmedStudent.name;elements.formContextLabel.textContent=state.assignment.class.name;
  state.dashboardStarting=true;showView('formView');state.dashboardStarting=false;await loadStudentDashboard();
}
async function openDashboardSession(session,status){
  if(status.readOnly){await openStudentJourneyDetail(session);return;}
  if(!status.canLearn||state.dashboardOpening)return;
  const studentRef=dashboardStudent(),assignment=state.assignment,fromForm=!elements.formView.hidden;
  const stillHere=()=>studentRef===dashboardStudent()&&assignment===state.assignment
    &&(fromForm?!elements.formView.hidden:!elements.journeyView.hidden);
  if(THUY_UI){
    state.dashboardOpening=true;
    try{
      const fresh=await assignmentStatus(apiRequest,{publicToken:session.publicToken,studentRef,
        verifyPortalSchedule:session.portalSessionNumber!=null},AbortSignal.timeout(15000));
      if(!stillHere())return;
      if(!assignmentAllowsEntry(fresh.assignment,session,{studentRef,classId:assignment.class.id})){
        state.dashboardStale=true;renderDashboardViews();
        setNotice('Phiếu hoặc phần đầu hiện đã đóng. Em có thể thử lại sau.');void loadStudentDashboard({force:true});return;
      }
    }catch(error){
      if(stillHere()){state.dashboardStale=true;renderDashboardViews();setNotice('Chưa kiểm tra được quyền mở phiếu. '+error.message,'error');}
      return;
    }finally{state.dashboardOpening=false;}
  }
  if(session.assignmentId===state.assignment.assignmentId&&(state.attempt||state.thuyReadOnly)){
    showView('formView');
    elements.reflectionForm.scrollIntoView({behavior:'smooth',block:'start'});return;
  }
  if(session.assignmentId===state.assignment.assignmentId&&state.confirmedStudent&&!state.attempt){
    await startAttempt();elements.reflectionForm.scrollIntoView({behavior:'smooth',block:'start'});return;
  }
  if(state.attempt&&!state.submissionPayload){
    if(storeLocalDraft()===false)return;await flushDraft();
    if(state.savedVersion!==state.changeVersion){setNotice('Chưa lưu xong nháp. Hãy thử lưu lại trước khi mở buổi khác.','error');return;}
  }
  if(!/^[0-9a-f-]{36}$/iu.test(session.publicToken||'')){setNotice('Chưa có đường mở phiếu hợp lệ.','error');return;}
  if(!stillHere())return;
  const params=new URLSearchParams({assignment:session.publicToken,student:studentRef});
  if(THUY_UI)params.set('view','learn');
  location.hash=params;location.reload();
}
function showView(id) {
  for (const viewId of viewIds) elements[viewId].hidden = viewId !== id;
  if(THUY_UI)for(const [button,active]of [[document.querySelector('#thuyLessonNav'),!['journeyView','journeyDetailView','journeyLoadingView'].includes(id)],
    [document.querySelector('#thuyJourneyNav'),['journeyView','journeyDetailView','journeyLoadingView'].includes(id)]]){button?.classList.toggle('active',active);button?.setAttribute('aria-pressed',String(active));}
  if(THUY_UI){const nav=document.querySelector('#thuyJourneyNav');if(nav)nav.hidden=['identityView','journeyView','journeyLoadingView'].includes(id);}
  if(THUY_UI&&id==='formView'){elements.reflectionForm.hidden=Boolean(state.dashboardDenied)||!state.attempt&&!state.thuyReadOnly;if(!state.dashboardStarting)void loadStudentDashboard();}
  commentPoller?.refresh();
  integratedCalendarWatcher?.resume();
  if(THUY_UI){
    const name=document.querySelector('#progressLogStudentName');
    if(name)name.textContent=['identityView','confirmView'].includes(id)?''
      :state.attempt?.identity.studentName||state.thuyReadOnly?.student.name||state.confirmedStudent?.name||'';
    if(id==='formView')renderDashboardViews();
  }
}

function setNotice(message = '', kind = '') {
  elements.notice.textContent = message;
  elements.notice.className = `notice${kind ? ` ${kind}` : ''}`;
}

let observedWindow = null;
function updateSubmissionWindow(value) {
  observedWindow = observeSubmissionWindow(value, performance.now());
  renderSubmissionWindow();
}

function renderSubmissionWindow() {
  const now = performance.now();
  const host = document.getElementById('submissionWindowNotice');
  const stale=state.statusStale&&state.statusReadAt&&!state.submissionPayload
    ?'Chưa cập nhật được trạng thái phiếu. Bản lúc '+new Date(state.statusReadAt).toLocaleTimeString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh'})+'. Máy chủ sẽ kiểm tra lại khi nộp.':'';
  const open=windowCanSubmit(observedWindow,now);
  // A temporary read failure must not push a question down while the student types.
  // Keep the live region and restore its original position for real deadline changes.
  if(host&&elements.notice&&elements.formView&&(stale||host.previousElementSibling===elements.formView)){
    const anchor=stale&&open&&!elements.formView.hidden?elements.formView:elements.notice;
    if(host.previousElementSibling!==anchor&&anchor.parentElement===host.parentElement)anchor.after(host);
  }
  if(THUY_UI){
    if(host){
      const message=[open?'':submissionWindowMessage(observedWindow,now),stale].filter(Boolean).join(' ');
      if(host.textContent!==message)host.textContent=message;
      host.hidden=!message;
    }
    elements.confirmButton.hidden=false;
    elements.confirmButton.textContent=open&&!state.journeyOnly?'Đúng là em · làm phiếu':'Đúng là em · xem các buổi học';
    for(const button of document.querySelectorAll('[data-thuy-submit]'))button.disabled=state.submitting||state.statusDenied||state.dashboardDenied||!open;
    if(!open)for(const control of elements.questionList.querySelectorAll('input,textarea,select,button.keyword-word'))control.disabled=true;
    if(state.thuyWindowOpen!==undefined&&state.thuyWindowOpen!==open&&!elements.formView.hidden){state.thuyWindowOpen=open;renderCheckpoint();}
    else state.thuyWindowOpen=open;
    return;
  }
  // Bài đã chốt: nút chỉ mở biên nhận đã lưu, kể cả phiếu vừa hết hạn.
  if (state.submissionPayload) {
    if (host) host.hidden = true;
    elements.submitButton.disabled = false;
    return;
  }
  if (host) {
    const message=[submissionWindowMessage(observedWindow,now),stale].filter(Boolean).join(' ');
    if(host.textContent!==message)host.textContent=message;
    host.hidden = !host.textContent;
  }
  if (!windowCanSubmit(observedWindow, now)) {
    state.journeyOnly = true;
    elements.confirmButton.hidden = true;
    elements.submitButton.disabled = true;
    elements.nextButton.disabled = !state.checkpointSubmissions.has(currentBlock()?.blockId);
  }
}

// Trang mở sẵn cập nhật bằng đồng hồ máy chủ; khi mất mạng giữ hạn đã biết và draft.
setInterval(renderSubmissionWindow, 1000);
visibleRefresh(30_000,source=>loadStudentDashboard({force:true,source}),{
  visible:()=>THUY_UI&&!state.journeyLoading&&(!elements.formView.hidden||!elements.journeyView.hidden)
});
visibleRefresh(15_000,async source=>{
  if(!state.assignment?.definition||state.submitting||state.startingAttempt||state.statusDenied||state.journeyOnly&&!observedWindow?.portalSession)return;
  const trace=beginScreen('student','status',source);
  const target=state.assignment,generation=statusGeneration+1;
  try{await refreshBlockReleases({background:true,source,trace});trace?.ready();}
  catch(error){
    trace?.fail(error);
    if(target!==state.assignment||generation!==statusGeneration)return;
    if([401,403,404].includes(error.status)){
      state.reviewDialog?.close();storeLocalDraft();clearSaveTimers();state.statusDenied=true;
      state.journeyData=null;studentDashboard?.clear();elements.reflectionForm.hidden=true;
      fail('Chưa thể tiếp tục phiếu','Quyền xem phiếu đã thay đổi. Hãy mở lại đúng đường dẫn của lớp.');
      return;
    }
    if(config.PORTAL_READ_RECOVERY!==false&&state.statusReadAt&&!state.submissionPayload){
      state.statusStale=true;renderSubmissionWindow();
    }
    return false;
  }
});

function fail(title, message) {
  elements.errorTitle.textContent = title;
  elements.errorMessage.textContent = message;
  setNotice('', '');
  showView('errorView');
}

function readPublicToken() {
  const fragment = new URLSearchParams(window.location.hash.replace(/^#/, ''));
  const token = fragment.get('assignment') || '';
  return /^[0-9a-f]{8}-[0-9a-f-]{27}$/i.test(token) ? token : '';
}

const coordinatedRead=createReadCoordinator();
function apiRequest(path,options={}){
  if(/^\/(?:student\/|assignments\/(?:open|status)|attempts\/(?:result|resume))/.test(path))return coordinatedRead(path+JSON.stringify(options.body||null),signal=>performApiRequest(path,{...options,signal}),{signal:options.signal});
  // These timings stop at the acknowledgement. Rendering and Portal confirmation are separate.
  const screen=path==='/attempts/draft'?'save_ack':path==='/attempts/checkpoints/submit'?'part_ack':
    path==='/attempts/submit'?'final_ack':null;
  if(!screen||options.trace)return performApiRequest(path,options);
  const trace=beginScreen('student',screen,screen==='save_ack'?'background':'navigation');
  return performApiRequest(path,{...options,trace}).then(payload=>{trace?.ready();return payload;},
    error=>{trace?.fail(error);throw error;});
}
async function performApiRequest(path, { method = 'POST', body, signal, trace } = {}) {
  const call=trace?.request(path);
  if (!config.API_BASE_URL) throw new Error('Trang chưa được cấu hình địa chỉ API.');
  const response = await (call?.send??fetch)(`${config.API_BASE_URL}/api/learning${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(config.DEMO_MODE ? { 'x-progress-log-demo': '1' } : {})
    },
    body: body === undefined ? undefined : JSON.stringify(body),
    // Progress Log always sends no-store on data responses. Let the browser reuse
    // only its CORS permission on POST/PATCH, never client-cache a read-only GET.
    cache: !config.DEMO_MODE && (method === 'POST' || method === 'PATCH') ? 'default' : 'no-store',
    signal
  });
  trace?.response(response);
  const payload = await (call?call.json(response):response.json()).catch(error=>{
    if(signal?.aborted)throw signal.reason||error;
    return null;
  });
  if (!response.ok || !payload?.ok) {
    const error = new Error(payload?.message || `Hệ thống trả về mã ${response.status}.`);
    error.code = payload?.error || 'REQUEST_FAILED';
    error.status = response.status;
    error.itemVersionId = payload?.itemVersionId;
    throw error;
  }
  return payload;
}

function activeDraftRecovery() {
  return state.draftRecovery?.key === draftStorageKey() ? state.draftRecovery : null;
}

function reviewScope() {
  const scope = activeDraftRecovery() || state.tabReview;
  return scope?.key === draftStorageKey() && scope?.marker === state.attemptMarker ? scope : null;
}

function recoveryEntries() {
  const recovery = reviewScope();
  if (!recovery || !state.attempt || state.submissionPayload || state.thuyReadOnly) return [];
  const entries = recovery.list().filter(entry => entry.conflict || entry.revision < state.attempt.draftRevision)
    .map(entry => entry.pending?.revision === state.attempt.draftRevision &&
      sameResponses(entry.pending.responses,state.draftServerBase)
      ? {...entry,base:entry.pending.responses,compareOnly:true} : entry);
  if (state.unsavedComparison?.scope === recovery) entries.unshift(state.unsavedComparison);
  if (activeDraftRecovery() && state.draftConflict && !entries.some(entry => entry.id === recovery.documentId)) {
    entries.unshift({id:recovery.documentId, revision:state.attempt.draftRevision,
      base:state.draftServerBase || {}, responses:state.responses, conflict:true});
  }
  return entries.filter(entry => changedDraftResponses(entry).length > 0);
}

function refreshDraftRecovery() {
  if (!draftRecoveryButton) return;
  const available = recoveryEntries().length > 0;
  draftRecoveryButton.hidden = !available;
  elements.saveState.closest('.context-bar')?.classList.toggle('has-draft-recovery',available);
}

async function currentServerDraft(attempt, assignment, student) {
  const {attempt: latest} = await apiRequest('/attempts/resume', {body:{
    publicToken:state.publicToken, studentRef:student.studentRef, clientIdempotencyKey:crypto.randomUUID(), identityConfirmed:true
  }});
  if (state.attempt !== attempt || state.assignment !== assignment || state.selectedStudent !== student ||
      latest.attemptToken !== attempt.attemptToken || latest.identity?.studentRef !== student.studentRef ||
      latest.definitionHash !== assignment.definitionHash ||
      (latest.assignmentId && latest.assignmentId !== assignment.assignmentId) ||
      String(latest.identity.classId)!==String(attempt.identity.classId) ||
      latest.identity.sessionNumber!==attempt.identity.sessionNumber) {
    throw new Error('Phiếu hoặc người học đã đổi. Hãy mở lại đúng phiếu.');
  }
  return latest;
}

async function showDraftRecovery() {
  const entries = recoveryEntries();
  if (entries.length === 0 || state.submitting) return;
  const {attempt, assignment, selectedStudent:student} = state;
  const dialog = document.createElement('dialog');
  dialog.className = 'dialog';
  dialog.setAttribute('aria-label','Khôi phục nháp chưa lưu');
  const scope = reviewScope();
  function currentReview() {
    if (!dialog.open) return false;
    if (reviewScope() === scope && state.attempt === attempt && state.selectedStudent === student &&
        state.assignment === assignment && !state.submissionPayload && !state.submitting &&
        !state.statusDenied && !state.dashboardDenied && !state.thuyReadOnly) return true;
    dialog.close();
    return false;
  }
  let latest;
  let entry = entries[0];
  const heading = document.createElement('h2');
  heading.textContent = 'Khôi phục nháp chưa lưu';
  const explanation = document.createElement('p');
  explanation.textContent = 'Xem các câu có thay đổi trên máy này. Bạn có thể sao chép hoặc đưa các câu còn được sửa trở lại phiếu.';
  const source = document.createElement('select');
  source.setAttribute('aria-label','Chọn bản nháp trên máy');
  for (const [index,value] of entries.entries()) {
    source.add(new Option('Bản nháp ' + (index+1) + ' · phiên bản ' + value.revision,String(index)));
  }
  source.hidden = entries.length < 2;
  const preview = document.createElement('textarea');
  preview.readOnly = true;
  preview.rows = 8;
  preview.setAttribute('aria-label','Nội dung nháp chưa lưu và bản máy chủ');
  const actions = document.createElement('div');
  const apply = document.createElement('button');
  apply.className = 'button primary';
  apply.type = 'button';
  apply.textContent = 'Đưa phần chưa lưu trở lại phiếu';
  apply.disabled = true;
  const close = document.createElement('button');
  close.className = 'button';
  close.type = 'button';
  close.textContent = 'Đóng';
  const status = document.createElement('p');
  status.setAttribute('role','status');
  const questionNumbers = new Map(allItems().map((item,index) => [item.itemVersionId,index+1]));
  const format = value => value?.draftInput !== undefined ? scoreText(value) :
    Number.isFinite(value?.correct) && Number.isFinite(value?.total) ? scoreText(value)+' / '+value.total :
    Array.isArray(value) ? value.map(item=>String(item ?? '')).join(' / ') :
    value && typeof value === 'object' ? JSON.stringify(value) : String(value ?? 'Trống');
  function paint() {
    if (!currentReview()) return;
    entry = entries[Number(source.value)];
    apply.textContent = entry.compareOnly || !THUY_UI ? 'Dùng phần đã chọn và lưu nháp' : 'Đưa phần chưa lưu trở lại phiếu';
    close.textContent = entry.compareOnly || !THUY_UI ? 'Giữ bản trên phiếu' : 'Đóng';
    preview.value = changedDraftResponses(entry).filter(id=>questionNumbers.has(id)).map(id=>
      'Câu ' + questionNumbers.get(id) + '\nTrên máy này: ' + format(entry.responses[id]) +
      (latest ? '\nĐã lưu: ' + format(latest.draft?.[id]) : '')).join('\n\n');
    apply.disabled = !latest || latest.submitted || !windowCanSubmit(observedWindow,performance.now());
  }
  close.addEventListener('click',()=>dialog.close());
  state.reviewDialog?.close();
  state.reviewDialog=dialog;
  dialog.addEventListener('close',()=>{
    if (state.reviewDialog===dialog) state.reviewDialog=null;
    dialog.remove();
  },{once:true});
  source.addEventListener('change',paint);
  apply.addEventListener('click',async()=>{
    if (!currentReview() || !latest || latest.submitted) return;
    apply.disabled=true;
    const chosen = entry;
    if (state.savedVersion !== state.changeVersion && !state.draftConflict) {
      status.textContent='Hãy lưu nội dung đang sửa trước khi áp dụng một bản nháp khác.';
      apply.disabled=false;
      return;
    }
    source.disabled=true;
    try {
      await refreshBlockReleases();
      if (!currentReview()) return;
      const current = await currentServerDraft(attempt,assignment,student);
      if (!currentReview()) return;
      if (current.submitted || !windowCanSubmit(observedWindow,performance.now())) {
        status.textContent='Phiếu đã nộp hoặc đã đóng. Bạn vẫn có thể sao chép nội dung.';
        return;
      }
      if (current.draftRevision !== latest.draftRevision || !sameResponses(current.draft||{},latest.draft||{})) {
        latest=current;
        paint();
        status.textContent='Bản lưu vừa thay đổi. Hãy đối chiếu lại trước khi chọn.';
        return;
      }
      const submitted = new Map((current.checkpointSubmissions || []).map(checkpoint=>[checkpoint.blockId,checkpoint]));
      const editable = new Set(allBlocks().filter(block=>!submitted.has(block.blockId)&&blockIsOpen(block))
        .flatMap(block=>block.items.map(item=>item.itemVersionId)));
      if (!changedDraftResponses(chosen).some(id=>editable.has(id))) {
        status.textContent='Các câu có thay đổi đã khóa hoặc đã nộp. Bạn vẫn có thể sao chép nội dung.';
        return;
      }
      state.attempt.draftRevision = current.draftRevision;
      state.checkpointSubmissions = submitted;
      state.draftServerBase = current.draft || {};
      state.baseRevision = current.draftRevision;
      state.pendingDraft = null;
      state.responses = applyDraftResponses(state.draftServerBase,chosen,editable);
      state.draftConflict = false;
      state.appliedDraftRecoveryId = chosen.id;
      state.changeVersion++;
      dialog.close();
      renderCheckpoint();
      scheduleSave();
      void flushDraft();
    } catch(error) {
      status.textContent=error.message;
      if (currentReview()) apply.disabled=false;
    } finally { source.disabled=false; }
  });
  actions.append(apply,close);
  dialog.append(heading,explanation,source,preview,actions,status);
  document.body.append(dialog);
  dialog.showModal();
  paint();
  try { latest = await currentServerDraft(attempt,assignment,student); paint(); }
  catch(error) { if (currentReview()) status.textContent=error.message; }
}

function draftStorageKey() {
  return state.assignment && state.selectedStudent
    ? `progress-log:draft:${state.assignment.assignmentId}:${state.selectedStudent.studentRef}`
    : '';
}
const learnerStorage=()=>THUY_UI?localStorage:sessionStorage;
import {createFinalReceipt,hasFinalReceipt} from '/izone-ai-team-pages/progress-log/releases/a1f24eaebb160776/progress-log/final-receipt.js';
const finalReceipt=createFinalReceipt({request:apiRequest,storage:()=>sessionStorage,uuid:()=>crypto.randomUUID()});
function finalKey(ref) {
  return JSON.stringify([submittedAttemptKey(ref),'pending',state.assignment.definitionHash,state.assignment.class.id,state.assignment.sessionNumber]);
}
function finalScope(){
  const {attempt,assignment}=state,ref=attempt.identity.studentRef,token=attempt.attemptToken;
  const current=()=>state.attempt===attempt&&attempt.attemptToken===token&&state.assignment===assignment
    &&state.selectedStudent?.studentRef===ref&&!state.statusDenied&&!state.dashboardDenied;
  return {current,send:()=>finalReceipt.submit(finalKey(ref),{attemptToken:token,
    definitionHash:assignment.definitionHash,draftRevision:attempt.draftRevision,responses:state.responses},current)};
}

function storeLocalDraft() {
  if (state.submissionPayload) return true;
  const key = draftStorageKey();
  if (!key) return true;
  const payload = {
    definitionHash: state.assignment.definitionHash,
    attemptMarker: state.attemptMarker,
    serverRevisionAtChange: state.attempt?.draftRevision || 0,
    responses: state.responses,
    expiresAt: Date.now() + (THUY_UI?30*24:12) * 60 * 60 * 1000
  };
  const recovery = activeDraftRecovery();
  if (recovery && state.savedVersion === state.changeVersion) return true;
  try {
    if (recovery) {
      recovery.store({revision:payload.serverRevisionAtChange,base:state.draftServerBase || {},
        responses:payload.responses,conflict:Boolean(state.draftConflict),pending:state.pendingDraft,verifyScore:state.verifyScore});
      // Keep partial text only in the attempt-bound copy, out of the legacy snapshot.
      payload.responses = draftView().wire;
      // Existing release can still read the most recent snapshot if Pages is rolled back.
      payload.recoveryVersion = 1;
    } else if (state.attempt) {
      const view=draftView();
      if (view.invalid.length || state.pendingDraft || state.verifyScore) {
        if (!state.attemptMarker) throw Error('Unavailable draft scope');
        payload.privateDraft={base:state.draftServerBase,responses:payload.responses,
          pending:state.pendingDraft,verifyScore:state.verifyScore,conflict:Boolean(state.draftConflict)};
        payload.responses=view.wire;
      }
    }
    learnerStorage().setItem(key,JSON.stringify(payload));
    return true;
  } catch{setNotice('Trình duyệt chưa giữ được nháp. Đừng đóng trang; hãy lưu lên máy chủ hoặc sao chép câu trả lời.','error');return false;}
}

function readLocalDraft(serverRevision) {
  const key = draftStorageKey();
  if (!key) return null;
  const previous = activeDraftRecovery()?.resume();
  if (previous && !previous.conflict) {
    const sameBase = previous.revision === serverRevision && sameResponses(previous.base,state.draftServerBase);
    const confirmed = previous.pending?.revision === serverRevision
      && sameResponses(previous.pending.responses,state.draftServerBase);
    // A revision and matching body do not identify the tab that saved it.
    if (confirmed && !sameResponses(previous.responses,state.draftServerBase)) return null;
    if (sameBase || confirmed) {
      state.appliedDraftRecoveryId = previous.id;
      state.verifyScore = Boolean(previous.verifyScore);
      if (sameBase && previous.pending) state.pendingDraft = {...previous.pending,version:-1};
      if (confirmed && sameResponses(previous.responses,state.draftServerBase)) {
        activeDraftRecovery().remove(previous.id);
        state.appliedDraftRecoveryId = null;
      }
      return previous.responses;
    }
  }
  try {
    const value = JSON.parse(learnerStorage().getItem(key) || 'null');
    if (!value || value.expiresAt < Date.now() || value.definitionHash !== state.assignment.definitionHash) {
      learnerStorage().removeItem(key);
      return null;
    }
    if (value.attemptMarker && value.attemptMarker!==state.attemptMarker) return null;
    if (activeDraftRecovery() && value.recoveryVersion === 1) return null;
    if (value.privateDraft) {
      const prior=value.privateDraft;
      if (!value.attemptMarker || prior.conflict) return null;
      const same=value.serverRevisionAtChange===serverRevision&&sameResponses(prior.base,state.draftServerBase);
      const confirmed=prior.pending?.revision===serverRevision&&sameResponses(prior.pending.responses,state.draftServerBase);
      if (confirmed && !sameResponses(prior.responses,state.draftServerBase)) {
        const scope=reviewScope();
        if (scope) {
          const entry={revision:serverRevision,base:state.draftServerBase,responses:prior.responses,conflict:true};
          try {
            if (!scope.list().some(x=>x.revision===serverRevision && sameResponses(x.responses,entry.responses))) scope.store(entry);
          } catch {
            state.unsavedComparison={...entry,scope,id:scope.documentId,compareOnly:true};
          }
        }
        return null;
      }
      if (!same&&!confirmed) return null;
      if(same&&prior.pending)state.pendingDraft={...prior.pending,version:-1};
      state.verifyScore=Boolean(prior.verifyScore);
      return prior.responses;
    }
    if (value.serverRevisionAtChange !== serverRevision) return null;
    return value.responses && typeof value.responses === 'object' && !Array.isArray(value.responses)
      ? value.responses
      : null;
  } catch {
    try{learnerStorage().removeItem(key);}catch{}
    return null;
  }
}

function clearLocalDraft() {
  const key = draftStorageKey();
  if (key) try{learnerStorage().removeItem(key);}catch{}
  const recovery = activeDraftRecovery();
  recovery?.remove(recovery.documentId);
  refreshDraftRecovery();
}

// Chỉ giữ mã lượt đã nộp trong tab, tách theo dịch vụ/phiếu/học viên/version.
// Khi tải lại vẫn xác nhận tên và đọc máy chủ; không lưu đáp án hoặc tự mở lượt mới nếu đọc lỗi.
function submittedAttemptKey(studentRef) {
  return `progress-log:submitted:${config.API_BASE_URL}:${state.assignment.assignmentId}:${studentRef}`;
}

function readSubmittedAttempt(studentRef) {
  try {
    const saved = JSON.parse(learnerStorage().getItem(submittedAttemptKey(studentRef)) || 'null');
    if (saved?.definitionHash !== state.assignment.definitionHash
      || saved?.attempt?.identity?.studentRef !== studentRef
      || !/^[0-9a-f]{8}-[0-9a-f-]{27}$/i.test(saved.attempt.attemptToken)) return null;
    return saved.attempt;
  } catch { return null; }
}

function rememberSubmittedAttempt() {
  const attempt = state.attempt;
  if (!attempt?.identity?.studentRef) return;
  try {
    learnerStorage().setItem(submittedAttemptKey(attempt.identity.studentRef), JSON.stringify({
      definitionHash: state.assignment.definitionHash,
      attempt: { attemptToken: attempt.attemptToken, draftRevision: attempt.draftRevision, identity: attempt.identity,
        ...(THUY_UI?{checkpointSubmissions:[...state.checkpointSubmissions.values()]}:{}) }
    }));
  } catch { /* Trình duyệt chặn lưu: màn chữa hiện tại vẫn hoạt động. */ }
}

function setSaveState(label, kind = '') {
  elements.saveState.textContent = label;
  elements.saveState.className = `save-state${kind ? ` ${kind}` : ''}`;
  const retry=document.querySelector('#thuyRetrySave');if(retry)retry.hidden=!label.startsWith('Chưa lưu');
  elements.saveState.closest('.context-bar')?.classList.toggle('has-save-error',label.startsWith('Chưa lưu'));
}

function randomDelay(minimum, maximum) {
  return minimum + Math.floor(Math.random() * (maximum - minimum + 1));
}

function draftView() {
  return draftSnapshot(allItems(),state.responses,state.draftServerBase || {});
}

function showPendingScores(invalid) {
  setSaveState('Chưa lưu '+invalid.length+' câu nhập số');
  const retry = document.querySelector('#thuyRetrySave');
  if (retry) retry.hidden = true;
}

function focusInvalidScore(block) {
  const id = draftView().invalid.find(id=>!block || block.items.some(item=>item.itemVersionId===id));
  if (!id) return false;
  const field = [...elements.questionList.querySelectorAll('[data-score-item]')].find(input=>input.dataset.scoreItem===id);
  field?.focus();
  field?.scrollIntoView({block:'center'});
  setNotice('Sửa số câu đúng ở ô được đánh dấu trước khi nộp.','error');
  return true;
}

function scheduleSave() {
  const {invalid} = draftView();
  if (invalid.length) state.verifyScore = true;
  const stored = storeLocalDraft();
  if (state.draftConflict) {
    setSaveState(stored ? 'Chưa lưu — có hai bản nháp' : 'Chưa lưu — trình duyệt chưa giữ được nháp');
    refreshDraftRecovery();
    return;
  }
  if (invalid.length && stored) showPendingScores(invalid);
  else setSaveState('Đang ghi nhận…');
  window.clearTimeout(state.idleTimer);
  state.idleTimer = window.setTimeout(
    () => void flushDraft(),
    randomDelay(AUTOSAVE_IDLE_MIN_MS, AUTOSAVE_IDLE_MAX_MS)
  );
  if (!state.maxTimer) {
    state.maxTimer = window.setTimeout(
      () => void flushDraft(),
      randomDelay(AUTOSAVE_FORCE_MIN_MS, AUTOSAVE_FORCE_MAX_MS)
    );
  }
}

function clearSaveTimers() {
  window.clearTimeout(state.idleTimer);
  window.clearTimeout(state.maxTimer);
  state.idleTimer = 0;
  state.maxTimer = 0;
}

function draftConflict() {
  return Object.assign(new Error('Một nơi khác vừa lưu nháp. Hãy đối chiếu hai bản trước khi lưu.'),{code:'STALE_DRAFT'});
}

function flushDraft() {
  clearSaveTimers();
  const {attempt,assignment,selectedStudent:student} = state;
  const recovery = activeDraftRecovery();
  const current = () => state.attempt === attempt && state.assignment === assignment && state.selectedStudent === student;
  const skip = () => !current() || !attempt || state.statusDenied || state.dashboardDenied || state.submissionPayload || state.draftConflict ||
    state.rejectedVersion === state.changeVersion || state.savedVersion === state.changeVersion ||
    (state.partialVersion === state.changeVersion && !state.pendingDraft);

  function accept(pending) {
    if (!current()) return;
    attempt.draftRevision = pending.revision;
    state.draftServerBase = pending.responses;
    state.baseRevision = pending.revision;
    state.pendingDraft = null;
    const unchanged = state.changeVersion === pending.version;
    const {invalid} = draftView();
    if (unchanged && !invalid.length) {
      state.savedVersion = pending.version;
      state.verifyScore = false;
      reviewScope()?.remove(state.appliedDraftRecoveryId);
      if (state.unsavedComparison?.id === state.appliedDraftRecoveryId) state.unsavedComparison=null;
      state.appliedDraftRecoveryId = null;
      recovery?.remove(recovery.documentId);
      if(!recovery)clearLocalDraft();
      setSaveState('Đã lưu','saved');
      if (state.draftNotice && elements.notice.textContent === state.draftNotice) setNotice('');
      state.draftNotice = '';
    } else if (unchanged) {
      state.partialVersion = pending.version;
      if (storeLocalDraft()) showPendingScores(invalid);
      else setSaveState('Chưa lưu — trình duyệt chưa giữ được nháp');
    } else scheduleSave();
    refreshDraftRecovery();
  }

  async function check(pending) {
    const latest = await currentServerDraft(attempt,assignment,student);
    const outcome = reconcileDraft(pending,latest,state.draftServerBase);
    if (outcome === 'conflict') throw draftConflict();
    if (outcome === 'accepted') accept(pending);
    return outcome;
  }

  async function send(pending) {
    state.pendingDraft = pending;
    storeLocalDraft();
    let payload;
    try {
      payload = await apiRequest('/attempts/draft',{method:'PATCH',signal:AbortSignal.timeout(15000),body:{
        attemptToken:attempt.attemptToken,revision:pending.revision,
        definitionHash:assignment.definitionHash,responses:pending.responses
      }});
    } catch(error) {
      if (!current()) return;
      if (error.status >= 400 && error.status < 500 && error.status !== 408) {
        state.pendingDraft = null;
        if (error.status === 400 || error.status === 422) state.rejectedVersion = pending.version;
        throw error;
      }
      // A missing acknowledgement is not proof that the write failed.
      if (await check(pending) !== 'accepted') throw error;
      return;
    }
    if (!current()) return;
    if (payload.draft?.revision !== pending.revision || pending.verify) {
      if (await check(pending) !== 'accepted') throw new Error('Chưa đối chiếu được bản lưu. Hãy thử lưu lại.');
    } else accept(pending);
  }

  if (skip()) return state.saveChain;
  state.saveChain = state.saveChain.then(async()=>{
    if (skip()) return;
    const previous = state.pendingDraft;
    if (previous && await check(previous) === 'unwritten') await send(previous);
    if (skip() || state.pendingDraft) return;
    const {wire,invalid} = draftView();
    if (state.baseRevision !== attempt.draftRevision) throw draftConflict();
    if (invalid.length && sameResponses(wire,state.draftServerBase)) {
      state.partialVersion = state.changeVersion;
      if (storeLocalDraft()) showPendingScores(invalid);
      else setSaveState('Chưa lưu — trình duyệt chưa giữ được nháp');
      return;
    }
    await send({revision:attempt.draftRevision+1,responses:structuredClone(wire),version:state.changeVersion,
      verify:Boolean(state.verifyScore && !invalid.length)});
  }).catch(error=>{
    if (!current()) return;
    if (error.code === 'STALE_DRAFT') {
      state.draftConflict = true;
      state.pendingDraft = null;
      const stored = storeLocalDraft();
      setSaveState(stored ? 'Chưa lưu — có hai bản nháp' : 'Chưa lưu — trình duyệt chưa giữ được nháp');
      refreshDraftRecovery();
      if (stored) setNotice('Một nơi khác vừa lưu nháp. Mở phần chưa lưu trên máy này để xem và chọn nội dung cần giữ.','error');
      return;
    }
    const stored = storeLocalDraft();
    setSaveState(stored ? 'Chưa lưu — vẫn còn trên máy' : 'Chưa lưu — trình duyệt chưa giữ được nháp');
    if (error.itemVersionId) {
      const number = allItems().findIndex(item=>item.itemVersionId===error.itemVersionId)+1;
      if (number) error.message = 'Câu '+number+'. '+error.message;
    }
    if (stored) {
      state.draftNotice = error.message;
      setNotice(error.message,'error');
    }
  });
  return state.saveChain;
}

function allBlocks() {
  return state.assignment?.definition?.blocks || [];
}

function allItems() {
  return allBlocks().flatMap(block => block.items || []);
}

function currentBlock() {
  return allBlocks()[state.checkpointIndex];
}

function displayStudent(student) {
  return student.discriminator ? `${student.name} · ${student.discriminator}` : student.name;
}

function responseFor(item) {
  return state.responses[item.itemVersionId] ?? '';
}

function itemIsVisible(item) {
  const dependencyId = item.interactionConfig?.visibleWhenItemVersionId;
  if (!dependencyId) return true;
  const selected = state.responses[dependencyId];
  return Array.isArray(selected)
    ? selected.includes(item.interactionConfig.visibleWhenValue)
    : selected === item.interactionConfig.visibleWhenValue;
}

function itemIsRequired(_item) {
  // Giữ metadata câu hỏi để báo cáo; Progress Log cho phép nộp mọi câu trống.
  return false;
}

function responseIsPresent(item, value) {
  if (item?.layoutType === 'numbered_short_texts') {
    const expected = Number(item.interactionConfig?.responseCount || 0);
    return Array.isArray(value)
      && value.length === expected
      && value.every(entry => String(entry || '').trim().length > 0);
  }
  if (Array.isArray(value)) return value.some(entry => String(entry || '').trim().length > 0);
  if (value && typeof value === 'object') {
    return Number.isInteger(value.correct) && Number.isInteger(value.total) && value.total > 0;
  }
  return String(value ?? '').trim().length > 0;
}

function recordResponse(itemId, value) {
  if(THUY_UI&&(state.thuyReadOnly||state.submissionPayload||allBlocks().some(b=>b.items.some(i=>i.itemVersionId===itemId)&&state.checkpointSubmissions.has(b.blockId))))return;
  if (value === undefined || (Array.isArray(value) && value.length === 0)) delete state.responses[itemId];
  else state.responses[itemId] = value;
  state.changeVersion += 1;
  scheduleSave();
}

const SENTENCE_COMPLETION_LAYOUTS = Object.freeze({
  '56000000-0000-4000-8400-000000000004': [
    { title: 'Task Response:', parts: ['Yêu cầu người viết phải trả lời đúng ', ' và ', '.'] },
    { title: 'Coherence and Cohesion:', parts: ['Đảm bảo sự liên kết về ', ' (Coherence) và liên kết về ', ' (Cohesion).'] },
    { title: 'Lexical Resource:', parts: ['Sử dụng từ vựng đảm bảo tính ', ' và ', '.'] },
    { title: 'Grammatical Range and Accuracy:', parts: ['Sử dụng cấu trúc ngữ pháp đảm bảo tính ', ' và ', '.'] }
  ],
  '56000000-0000-4000-8400-000000000006': [
    { title: '', parts: ['', ' và ', '.'] }
  ]
});

const sentenceMeasureContext = document.createElement('canvas').getContext('2d');

function resizeSentenceBlank(control) {
  const sentence = control.closest('.sentence-text, .reasoning-chain');
  const availableWidth = Math.max(90, (sentence?.clientWidth || 420) - 8);
  if (sentenceMeasureContext) {
    sentenceMeasureContext.font = window.getComputedStyle(control).font;
    const textWidth = sentenceMeasureContext.measureText(control.value || ' ').width;
    control.style.width = `${Math.min(availableWidth, Math.max(108, Math.ceil(textWidth) + 24))}px`;
  }
  control.style.height = 'auto';
  control.style.height = `${Math.max(30, control.scrollHeight)}px`;
}

function buildSentenceCompletion(item) {
  const templates = item.interactionConfig?.sentenceLines || SENTENCE_COMPLETION_LAYOUTS[item.itemVersionId];
  const expected = Number(item.interactionConfig?.responseCount || 0);
  if (!templates || templates.reduce((count, line) => count + line.parts.length - 1, 0) !== expected) return null;
  const existing = Array.isArray(responseFor(item)) ? responseFor(item) : [];
  if(item.interactionConfig?.tableLayout)return worksheetQuestionViews.docsSourceTable(item,{values:existing,
    onChange:value=>recordResponse(item.itemVersionId,value),resizeInput:resizeSentenceBlank,required:itemIsRequired(item)});
  const group = document.createElement('div');
  group.className = 'sentence-group';
  let slot = 0;
  for (const [rowIndex, template] of templates.entries()) {
    const row = document.createElement('div');
    row.className = 'sentence-row';
    if (templates.length > 1 && !item.interactionConfig?.sentenceLines) {
      const marker = document.createElement('span');
      marker.className = 'sentence-index';
      marker.textContent = `${rowIndex + 1}.`;
      row.append(marker);
    }
    const sentence = document.createElement('p');
    sentence.className = 'sentence-text';
    if (template.title) {
      const title = document.createElement('strong');
      title.textContent = `${template.title} `;
      sentence.append(title);
    }
    sentence.append(document.createTextNode(template.parts[0]));
    for (let part = 1; part < template.parts.length; part += 1) {
      const input = document.createElement('textarea');
      input.className = 'sentence-blank';
      input.rows = 1;
      input.maxLength = 2_000;
      input.required = itemIsRequired(item);
      input.value = existing[slot] || '';
      input.setAttribute('aria-label', item.interactionConfig.responseLabels?.[slot] || `${item.prompt} — ô ${slot + 1}`);
      input.addEventListener('input', event => {
        if (!event.isComposing) input.value = input.value.replace(/\s*[\r\n]+\s*/g, ' ');
        resizeSentenceBlank(input);
        recordResponse(item.itemVersionId, [...group.querySelectorAll('textarea')].map(control => control.value));
      });
      input.addEventListener('keydown', event => {
        if (event.key === 'Enter' && !event.isComposing) event.preventDefault();
      });
      sentence.append(input, document.createTextNode(template.parts[part]));
      slot += 1;
    }
    row.append(sentence);
    group.append(row);
  }
  return group;
}

// Nhận câu điền một từ: đặt ô ngay tại dấu chấm, giữ đáp án là chuỗi đơn để lưu/chấm như cũ.
// Dùng cùng ô tự giãn của khóa 56; câu không có đúng một chỗ trống giữ cách nhập hiện hành.
function buildSingleSentenceCompletion(item, label) {
  if (item.interactionType !== 'short_text' || item.pedagogicalTypeCode !== 'sentence_completion') return false;
  const parts = item.prompt.split(/\.{3,}|…+/u);
  if (parts.length !== 2) return false;
  const required = label.querySelector('.required');
  const input = document.createElement('textarea');
  input.className = 'sentence-blank';
  input.rows = 1;
  input.maxLength = 2_000;
  input.required = itemIsRequired(item);
  input.value = String(responseFor(item));
  input.setAttribute('aria-label', item.prompt);
  input.addEventListener('input', event => {
    if (!event.isComposing) input.value = input.value.replace(/\s*[\r\n]+\s*/g, ' ');
    resizeSentenceBlank(input);
    recordResponse(item.itemVersionId, input.value);
  });
  input.addEventListener('keydown', event => {
    if (event.key === 'Enter' && !event.isComposing) event.preventDefault();
  });
  label.classList.add('sentence-text');
  label.replaceChildren(document.createTextNode(parts[0]), input, document.createTextNode(parts[1]));
  if (required) label.append(required);
  return true;
}

function buildReasoningChain(item) {
  const config = item.interactionConfig || {};
  const chain = document.createElement('div');
  chain.className = 'reasoning-chain';
  const before = document.createElement('div');
  before.className = 'reasoning-chain-node';
  before.textContent = config.beforeText;
  const firstArrow = document.createElement('span');
  firstArrow.className = 'reasoning-chain-arrow';
  firstArrow.setAttribute('aria-hidden', 'true');
  firstArrow.textContent = '→';
  const input = document.createElement('textarea');
  input.className = 'sentence-blank reasoning-chain-input';
  input.rows = 1;
  input.maxLength = 2_000;
  input.required = itemIsRequired(item);
  input.value = String(responseFor(item));
  input.placeholder = 'Điền mắt xích còn thiếu';
  input.setAttribute('aria-label', item.prompt);
  input.addEventListener('input', event => {
    if (!event.isComposing) input.value = input.value.replace(/\s*[\r\n]+\s*/g, ' ');
    resizeSentenceBlank(input);
    recordResponse(item.itemVersionId, input.value);
  });
  input.addEventListener('keydown', event => {
    if (event.key === 'Enter' && !event.isComposing) event.preventDefault();
  });
  const secondArrow = firstArrow.cloneNode(true);
  const after = document.createElement('div');
  after.className = 'reasoning-chain-node';
  after.textContent = config.afterText;
  chain.append(before, firstArrow, input, secondArrow, after);
  return chain;
}

function refreshConditionalQuestions() {
  const block = currentBlock();
  if (!block) return;
  const items=THUY_UI?allBlocks().flatMap(part=>part.items):block.items;
  let removedHiddenAnswer = false;
  for (const item of items.filter(candidate => candidate.layoutType === 'conditional_other_text')) {
    const visible = itemIsVisible(item);
    const wrapper = elements.questionList.querySelector(`[data-item-version-id="${item.itemVersionId}"]`);
    if (wrapper) {
      wrapper.hidden = !visible;
      const requiredNow = false;
      for (const control of wrapper.querySelectorAll('input, textarea, select')) {
        control.required = requiredNow;
      }
      const marker = wrapper.querySelector('.required');
      if (marker) marker.hidden = !requiredNow;
    }
    if (!visible && Object.hasOwn(state.responses, item.itemVersionId)
      && !(THUY_UI&&(state.thuyReadOnly||state.submissionPayload||allBlocks().some(part=>part.items.includes(item)&&state.checkpointSubmissions.has(part.blockId))))) {
      delete state.responses[item.itemVersionId];
      removedHiddenAnswer = true;
    }
  }
  if (removedHiddenAnswer) {
    state.changeVersion += 1;
    scheduleSave();
  }
}

function buildChoice(item, option, inputType, optionIndex) {
  const label = document.createElement('label');
  label.className = 'choice';
  const input = document.createElement('input');
  input.type = inputType;
  input.name = item.itemVersionId;
  input.value = option.id;
  input.checked = inputType === 'radio'
    ? responseFor(item) === option.id
    : Array.isArray(responseFor(item)) && responseFor(item).includes(option.id);
  input.addEventListener('change', () => {
    if (inputType === 'radio') recordResponse(item.itemVersionId, input.value);
    else {
      const exclusive = item.interactionConfig?.exclusiveOptionId;
      const controls = [...label.parentElement.querySelectorAll('input:checked')];
      if (input.checked && exclusive) {
        for (const control of controls) {
          if (control !== input && (input.value === exclusive || control.value === exclusive)) control.checked = false;
        }
      }
      const selected = controls.filter(control => control.checked).map(control => control.value);
      const limit = item.interactionConfig?.maxSelections;
      const feedback = label.parentElement.querySelector('[data-selection-feedback]');
      if (feedback) feedback.textContent = '';
      if (input.checked && Number.isInteger(limit) && selected.length > limit) {
        input.checked = false;
        const message = `Em chỉ được chọn tối đa ${limit} phương án. Hãy bỏ một phương án trước khi chọn thêm.`;
        if (feedback) feedback.textContent = message;
        else setNotice(message, 'error');
        return;
      }
      recordResponse(item.itemVersionId, selected);
    }
    for (const choice of label.parentElement.querySelectorAll('.choice')) {
      const checked = choice.querySelector('input').checked;
      choice.classList.toggle('selected', checked);
      choice.querySelector('.choice-key').textContent = checked ? '✓' : choice.dataset.key;
    }
    refreshConditionalQuestions();
  });
  const key = document.createElement('span');
  key.className = 'choice-key';
  label.dataset.key = /^[A-Z]$/.test(option.id) ? option.id : String.fromCharCode(65 + optionIndex);
  key.textContent = input.checked ? '✓' : label.dataset.key;
  label.classList.toggle('selected', input.checked);
  const text = document.createElement('span');
  text.className = 'choice-text';
  text.textContent = option.label;
  label.append(input, key, text);
  return label;
}

function buildSpeakingIssueChecklist(item, questionLabel) {
  const choices = document.createElement('div');
  choices.className = 'choice-list speaking-checklist';
  choices.setAttribute('role', 'group');
  choices.setAttribute('aria-labelledby', questionLabel.id);
  const parentBlock=THUY_UI?allBlocks().find(block=>block.items.includes(item)):currentBlock();
  const children = parentBlock.items.filter(candidate =>
    candidate.layoutType === 'inline_option_text'
    && candidate.interactionConfig.visibleWhenItemVersionId === item.itemVersionId);
  let selected = Array.isArray(responseFor(item)) ? [...responseFor(item)] : [];
  const controls = [];
  const sync = () => {
    for (const control of controls) {
      const checked = selected.includes(control.option.id);
      control.checkbox.checked = checked;
      control.card.classList.toggle('selected', checked);
      control.label.classList.toggle('selected', checked);
      control.key.textContent = checked ? '✓' : control.card.dataset.key;
      if (control.textarea) {
        control.textarea.required = false;
        const reveal=control.child.interactionConfig.showOnlyWhenSelected;
        if(reveal)control.textarea.closest('.speaking-inline-field').hidden=!checked;
        control.textarea.disabled = reveal?!checked:!checked && selected.length >= item.interactionConfig.maxSelections;
        if (!checked && control.textarea.value) {
          control.textarea.value = '';
          recordResponse(control.child.itemVersionId, undefined);
        }
      }
    }
  };
  const setSelection = next => {
    selected = next;
    recordResponse(item.itemVersionId, selected.length ? selected : undefined);
    sync();
  };
  for (const [index, option] of item.options.entries()) {
    const card = document.createElement('div');
    card.className = 'speaking-option';
    card.dataset.key = String(index + 1);
    const label = document.createElement('label');
    label.className = 'choice';
    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
    checkbox.name = item.itemVersionId;
    checkbox.value = option.id;
    const key = document.createElement('span');
    key.className = 'choice-key';
    const title = document.createElement('span');
    title.className = 'choice-text';
    title.textContent = option.label;
    label.append(checkbox, key, title);
    card.append(label);
    const child = children.find(candidate => candidate.interactionConfig.visibleWhenValue === option.id);
    let textarea = null;
    if (child) {
      const field = document.createElement('div');
      field.className = 'speaking-inline-field';
      field.dataset.itemVersionId = child.itemVersionId;
      textarea = document.createElement('textarea');
      textarea.rows = 2;
      textarea.maxLength = 2_000;
      textarea.placeholder = option.id === 'OTHER' ? 'Nêu rõ vấn đề khác…' : 'Em hãy nêu cụ thể…';
      textarea.value = String(responseFor(child));
      textarea.setAttribute('aria-label', child.prompt);
      field.append(textarea);
      card.append(field);
      textarea.addEventListener('input', () => {
        if (textarea.value.trim() && !selected.includes(option.id)) {
          if (selected.length >= item.interactionConfig.maxSelections) {
            textarea.value = '';
            setNotice(`Em chỉ được chọn tối đa ${item.interactionConfig.maxSelections} mục. Hãy bỏ một mục trước khi nhập thêm.`, 'error');
            return;
          }
          setSelection([...selected.filter(id => id !== item.interactionConfig.exclusiveOptionId), option.id]);
        }
        recordResponse(child.itemVersionId, textarea.value || undefined);
      });
    }
    controls.push({ option, card, label, checkbox, key, child, textarea });
    checkbox.addEventListener('change', () => {
      if (checkbox.checked) {
        if (option.id === item.interactionConfig.exclusiveOptionId) {
          setSelection([option.id]);
        } else {
          const otherSelections = selected.filter(id => id !== item.interactionConfig.exclusiveOptionId);
          if (otherSelections.length >= item.interactionConfig.maxSelections) {
            setNotice(`Em chỉ được chọn tối đa ${item.interactionConfig.maxSelections} mục. Hãy bỏ một mục trước khi chọn thêm.`, 'error');
            sync();
            return;
          }
          setSelection([...otherSelections, option.id]);
        }
      } else {
        setSelection(selected.filter(id => id !== option.id));
      }
      setNotice('');
    });
    choices.append(card);
  }
  sync();
  return choices;
}

function buildQuestion(item) {
  const wrapper = document.createElement('div');
  wrapper.className = `question ${item.layoutType || 'plain_prompt'}`;
  if (item.layoutType === 'matching_heading_dropdown' && item.graderType === 'unordered_group_slot') {
    wrapper.classList.add('answer-option-dropdown');
  }
  wrapper.dataset.itemVersionId = item.itemVersionId;
  wrapper.hidden = !itemIsVisible(item);
  const number = document.createElement('span');
  number.className = 'question-number';
  const presentation=THUY_UI?worksheetQuestionViews.questionPresentation(item):null;
  number.textContent = presentation?'Câu '+presentation.number:item.displayNumber || String(item.position);
  const content = document.createElement('div');
  content.className = 'question-content';
  const label = document.createElement('h3');
  label.id = `question-${item.itemVersionId}`;
  label.textContent = presentation?presentation.title:item.prompt;
  if (itemIsRequired(item)) {
    const required = document.createElement('span');
    required.className = 'required';
    required.textContent = ' *';
    required.hidden = !itemIsRequired(item);
    label.append(required);
  }
  wrapper.append(number, content);
  content.append(label);
  if(item.interactionConfig?.hintText){
    const hint=document.createElement('details'),summary=document.createElement('summary'),text=document.createElement('p');
    summary.textContent='Xem gợi ý';text.textContent=item.interactionConfig.hintText;hint.append(summary,text);content.append(hint);
  }
  if (item.helpText) {
    const help = document.createElement('p');
    help.className = 'help';
    help.textContent = item.helpText;
    content.append(help);
  }
  // Matching Information chỉ cần chọn đoạn; giữ nguyên ID và giá trị để nháp/bài cũ đọc được.
  if (THUY_UI && item.pedagogicalTypeCode === 'matching_information'
    && item.interactionType === 'single_choice' && item.skillCodes?.includes('reading')) {
    wrapper.classList.add('matching-information');
    const select = document.createElement('select');
    select.className = 'matching-information-select';
    select.setAttribute('aria-label', `Câu ${item.displayNumber || item.position}: chọn đoạn văn`);
    const placeholder = document.createElement('option');
    placeholder.value = '';placeholder.textContent = 'Chọn đoạn';select.append(placeholder);
    for (const option of item.options) {
      const choice = document.createElement('option');choice.value = option.id;choice.textContent = option.label;select.append(choice);
    }
    select.value = String(responseFor(item) || '');
    select.addEventListener('change', () => recordResponse(item.itemVersionId, select.value || undefined));
    content.append(select);
    return wrapper;
  }
  if (buildSingleSentenceCompletion(item, label)) return wrapper;
  if(item.layoutType==='keyword_selection'&&item.interactionType==='multi_choice_group'){
    content.append(worksheetQuestionViews.keywordSelection(item,responseFor(item),recordResponse));return wrapper;
  }
  if(item.layoutType==='matching_pairs'){
    const existing=Array.isArray(responseFor(item))?responseFor(item):[],group=document.createElement('div');
    group.className='numbered-text-group';
    item.interactionConfig.matchingPrompts.forEach((prompt,index)=>{
      const row=document.createElement('label'),text=document.createElement('span'),select=document.createElement('select');
      text.textContent=prompt;const empty=document.createElement('option');empty.value='';empty.textContent='Chọn vế phải';select.append(empty);
      for(const option of item.options){const choice=document.createElement('option');choice.value=option.id;choice.textContent=option.label;select.append(choice);}
      select.value=existing[index]||'';select.setAttribute('aria-label','Ghép cặp '+(index+1)+': '+prompt);
      select.addEventListener('change',()=>recordResponse(item.itemVersionId,[...group.querySelectorAll('select')].map(s=>s.value)));
      row.append(text,select);group.append(row);
    });content.append(group);
  } else if (item.interactionType === 'number_score') {
    content.append(renderScoreInput(item,responseFor(item),itemIsRequired(item),
      value=>recordResponse(item.itemVersionId,value)));
  } else if (item.layoutType === 'reasoning_chain_completion') {
    content.append(buildReasoningChain(item));
  } else if (item.layoutType === 'numbered_short_texts') {
    const sentence = buildSentenceCompletion(item);
    if (sentence) {
      content.append(sentence);
      return wrapper;
    }
    const count = Number(item.interactionConfig?.responseCount || 0);
    const labels = item.interactionConfig?.responseLabels || [];
    const existing = Array.isArray(responseFor(item)) ? responseFor(item) : [];
    const group = document.createElement('div');
    group.className = 'numbered-text-group';
    for (let index = 0; index < count; index += 1) {
      const row = document.createElement('label');
      row.className = 'numbered-text-row';
      const marker = document.createElement('span');
      marker.textContent = `${index + 1}.`;
      const input = document.createElement('input');
      input.type = 'text';
      input.maxLength = 2_000;
      input.required = itemIsRequired(item);
      input.value = existing[index] || '';
      input.setAttribute('aria-label', labels[index] || `${item.prompt} — ý ${index + 1}`);
      input.placeholder = labels[index] || `Ý ${index + 1}`;
      input.addEventListener('input', () => {
        const values = [...group.querySelectorAll('input')].map(control => control.value);
        recordResponse(item.itemVersionId, values);
      });
      row.append(marker, input);
      group.append(row);
    }
    content.append(group);
  } else if (item.layoutType === 'speaking_issue_checklist') {
    content.append(buildSpeakingIssueChecklist(item, label));
  } else if (item.layoutType === 'matching_heading_dropdown'
    && item.interactionType === 'single_choice') {
    const select = document.createElement('select');
    select.className = 'matching-heading-select';
    select.required = itemIsRequired(item);
    select.setAttribute('aria-labelledby', label.id);
    const placeholder = document.createElement('option');
    placeholder.value = '';
    placeholder.textContent = item.graderType === 'unordered_group_slot' ? 'Chọn' : 'Chọn heading';
    select.append(placeholder);
    for (const option of item.options) {
      const choice = document.createElement('option');
      choice.value = option.id;
      choice.textContent = dropdownOptionLabel(option);
      select.append(choice);
    }
    select.value = String(responseFor(item) || '');
    const preview = document.createElement('p');
    preview.className = 'heading-choice-preview';
    preview.id = label.id + '-choice';
    select.setAttribute('aria-describedby',preview.id);
    const showSelection = () => {
      const selected = item.options.find(option => option.id === select.value);
      preview.textContent = selected ? dropdownOptionLabel(selected) : '';
      preview.hidden = !selected;
    };
    showSelection();
    select.addEventListener('change', () => {
      recordResponse(item.itemVersionId, select.value || undefined);
      showSelection();
    });
    content.append(select, preview);
  } else if (item.interactionType === 'short_text' || item.interactionType === 'long_text') {
    const input = document.createElement(item.interactionType === 'long_text' ? 'textarea' : 'input');
    if (input instanceof HTMLInputElement) input.type = 'text';
    input.value = String(responseFor(item));
    input.maxLength = item.interactionType === 'long_text' ? 12_000 : 2_000;
    input.required = itemIsRequired(item);
    input.setAttribute('aria-label', item.prompt);
    input.addEventListener('input', () => recordResponse(item.itemVersionId, input.value));
    content.append(input);
  } else {
    const choices = document.createElement('div');
    choices.className = 'choice-list';
    choices.setAttribute('role', item.interactionType === 'single_choice' ? 'radiogroup' : 'group');
    choices.setAttribute('aria-labelledby', label.id);
    const inputType = item.interactionType === 'multi_choice_group' && item.graderType !== 'unordered_group_slot'
      ? 'checkbox'
      : 'radio';
    choices.append(...item.options.map((option, index) => buildChoice(item, option, inputType, index)));
    if (inputType === 'checkbox' && Number.isInteger(item.interactionConfig?.maxSelections)) {
      const feedback = document.createElement('span');
      feedback.dataset.selectionFeedback = '';
      feedback.setAttribute('role', 'status');
      feedback.setAttribute('aria-live', 'polite');
      feedback.style.gridColumn = '1 / -1';
      feedback.style.color = 'var(--error, #a01d2a)';
      choices.append(feedback);
    }
    content.append(choices);
  }
  return wrapper;
}

function buildCheckpointQuestions(items) {
  if(THUY_UI){
    const comparison=items.filter(i=>i.groupId==='comparison-reading'&&i.layoutType==='numbered_short_texts');
    if(comparison.length===2)return [worksheetQuestionViews.comparisonTable(comparison,{valueFor:responseFor,onChange:recordResponse,resizeInput:resizeSentenceBlank}),...buildCheckpointQuestions(items.filter(i=>!comparison.includes(i)))];
  }
  const compact = worksheetQuestionViews.buildCompactExercises(items, {
    valueFor: responseFor, requiredFor: itemIsRequired, onChange: recordResponse, resizeInput: resizeSentenceBlank
  });
  if (compact) return compact;
  const flowchart = worksheetQuestionViews.buildDropdownFlowchart(items, {
    valueFor: responseFor, requiredFor: itemIsRequired, onChange: recordResponse
  });
  if (flowchart) return flowchart;
  const questions = [];
  for (let index = 0; index < items.length; index += 1) {
    const first = items[index];
    if(THUY_UI){const keywordGroup=worksheetQuestionViews.buildKeywordGroup(items.slice(index),buildQuestion);if(keywordGroup){questions.push(keywordGroup.element);index+=keywordGroup.count-1;continue;}}
    const group = [first];
    // Chỉ gộp các ô chọn cùng nhóm và nguyên văn câu hỏi/lựa chọn giống nhau.
    // Mỗi ô vẫn dùng item riêng để giữ nháp, required và phản hồi chấm hiện hành.
    if (first.layoutType === 'matching_heading_dropdown'
      && first.interactionType === 'single_choice'
      && first.graderType === 'unordered_group_slot' && first.groupId) {
      while (index + group.length < items.length) {
        const next = items[index + group.length];
        if (next.groupId !== first.groupId || next.layoutType !== first.layoutType
          || next.interactionType !== first.interactionType || next.graderType !== first.graderType
          || next.prompt !== first.prompt || next.helpText !== first.helpText
          || JSON.stringify(next.options) !== JSON.stringify(first.options)) break;
        group.push(next);
      }
    }
    if (group.length === 1) {
      questions.push(buildQuestion(first));
      continue;
    }
    const section = document.createElement('div');
    section.className = 'answer-dropdown-group';
    const heading = document.createElement('h3');
    heading.id = `answer-group-${first.itemVersionId}`;
    heading.textContent = first.prompt;
    section.setAttribute('role', 'group');
    section.setAttribute('aria-labelledby', heading.id);
    section.append(heading);
    if (first.helpText) {
      const help = document.createElement('p');
      help.className = 'help';
      help.textContent = first.helpText;
      section.append(help);
    }
    for (const item of group) {
      const row = buildQuestion(item);
      row.classList.add('answer-dropdown-row');
      const content = row.querySelector('.question-content');
      content.querySelector('h3').remove();
      content.querySelector('.help')?.remove();
      const number = row.querySelector('.question-number');
      number.id = `answer-number-${item.itemVersionId}`;
      row.querySelector('select').setAttribute('aria-labelledby', `${heading.id} ${number.id}`);
      section.append(row);
    }
    questions.push(section);
    index += group.length - 1;
  }
  return questions;
}

function blockIsComplete(block) {
  return block.items.every(item => {
    if (!itemIsRequired(item)) return true;
    const value = responseFor(item);
    return responseIsPresent(item, value);
  });
}

function releaseFor(block) {
  return (state.assignment.blockReleases || []).find(item => item.blockId === block.blockId) || null;
}

function blockIsOpen(block) {
  const release = releaseFor(block);
  return !release || release.status === 'open';
}

import {partScoreText,partScoreNote,partSummary} from '/izone-ai-team-pages/progress-log/releases/a1f24eaebb160776/progress-log/part-score.js';
function showCheckpointFeedback(block) {
  const result = state.checkpointSubmissions.get(block.blockId)?.result;
  const grade=result?.parts?.find(p=>p.blockId===block.blockId);
  if (grade && partScoreText(grade)) {
    const score=document.createElement('p');score.className='checkpoint-score';
    score.textContent=[partScoreText(grade),partScoreNote(grade)].filter(Boolean).join(' · ');
    elements.questionList.prepend(score);
  }
  if (grade?.answerRelease !== 'released' && result?.answerRelease !== 'released') return;
  if (!grade && !result.summary?.maxScore) return;
  const score = document.createElement('p');
  score.className = 'checkpoint-score';
  const correct = result.items.filter(item => item.verdict === 'correct').length;
  const total = result.items.filter(item => item.maxScore > 0).length;
  score.textContent = `${block.title.split(' · ')[0]}: ${correct}/${total} câu đúng`;
  if(!grade)elements.questionList.prepend(score);
  for (const item of grade?.items||result.items) {
    if (!item.expectedAnswer) continue;
    const question = [...elements.questionList.querySelectorAll('[data-item-version-id]')]
      .find(node => node.dataset.itemVersionId === item.itemVersionId);
    if (!question) continue;
    // Notes có ô nhập riêng từng câu: hiện chữa bài bằng kết quả máy chủ, không chấm ở trình duyệt.
    if (question.classList.contains('compact-exercise-answer')) {
      const feedback = document.createElement('p');
      feedback.className = 'heading-feedback ' + (item.verdict === 'correct' ? 'is-correct' : 'is-incorrect');
      const source = block.items.find(candidate => candidate.itemVersionId === item.itemVersionId);
      feedback.textContent = `Câu ${source.displayNumber}: ${item.verdict === 'correct' ? 'Đúng' : 'Sai'}. Đáp án đúng: ${answerLabel(source, item.expectedAnswer)}`;
      question.append(feedback);
      continue;
    }
    const dropdown = question.querySelector('.matching-heading-select');
    if (dropdown) {
      dropdown.value = String(item.rawAnswer || '');
      const summary = question.querySelector('.heading-choice-preview');
      if (summary) {
        summary.textContent = dropdown.value ? dropdown.selectedOptions[0]?.textContent || '' : '';
        summary.hidden = !summary.textContent;
      }
      const feedback = document.createElement('p');
      feedback.className = 'heading-feedback ' + (item.verdict === 'correct' ? 'is-correct' : 'is-incorrect');
      feedback.textContent = (item.verdict === 'correct' ? 'Em chọn đúng.' : 'Em chọn sai.')
        + ' Đáp án đúng: ' + answerLabel(block.items.find(candidate =>
          candidate.itemVersionId === item.itemVersionId), item.expectedAnswer);
      if (question.classList.contains('flowchart-answer')) {
        feedback.textContent = `Câu ${block.items.find(candidate => candidate.itemVersionId === item.itemVersionId).displayNumber}: ` + feedback.textContent;
        question.closest('.flowchart-stage').querySelector('.flowchart-feedback').append(feedback);
      } else question.querySelector('.question-content').append(feedback);
      continue;
    }
    for (const choice of question.querySelectorAll('.choice')) {
      const input = choice.querySelector('input');
      const selected = input.value === item.rawAnswer;
      const expected = input.value === item.expectedAnswer;
      input.checked = selected;
      choice.classList.toggle('selected', selected);
      choice.classList.toggle('feedback-correct', expected);
      choice.classList.toggle('feedback-incorrect', selected && !expected);
      choice.querySelector('.choice-key').textContent = expected ? '✓' : selected ? '✕' : choice.dataset.key;
      if (expected || selected) {
        const feedback = document.createElement('span');
        feedback.className = 'choice-feedback';
        feedback.textContent = expected ? (selected ? 'Em chọn đúng' : 'Đáp án đúng') : 'Em chọn sai';
        choice.append(feedback);
      }
    }
  }
}

function answerLabel(item, answer) {
  const selected = Array.isArray(answer) ? answer : [answer];
  return selected.map((value,index) => {
    const option = item.options?.find(candidate => candidate.id === value);
    if (option && item.layoutType === 'matching_heading_dropdown') return dropdownOptionLabel(option);
    const label=option ? `${option.id}. ${option.label}` : String(value ?? '—');
    return item.layoutType==='matching_pairs'?`${item.interactionConfig.matchingPrompts[index]} → ${label}`:label;
  }).join(', ');
}

function renderFinalFeedback(result) {
  const summary=partSummary(result?.parts,allBlocks());
  const scored = result?.parts ? result.parts.filter(p=>p.answerRelease==='released').flatMap(p=>p.items).filter(i=>i.maxScore>0&&i.expectedAnswer!=null) : result?.answerRelease === 'released'
    ? (result.items || []).filter(item => item.maxScore > 0 && item.expectedAnswer != null)
    : [];
  elements.gradedResults.hidden = !summary.length && scored.length === 0;
  elements.gradedSummary.textContent=summary.join(' · ');
  elements.gradedItemList.replaceChildren();
  if (!scored.length) return;
  const correct = scored.filter(item => item.verdict === 'correct').length;
  if(!summary.length) elements.gradedSummary.textContent = correct+'/'+scored.length+' câu đúng';
  for (const grade of scored) {
    const block = allBlocks().find(candidate => candidate.items.some(item => item.itemVersionId === grade.itemVersionId));
    const item = block?.items.find(candidate => candidate.itemVersionId === grade.itemVersionId);
    if (!item) continue;
    const card = document.createElement('article');
    card.className = `graded-item ${grade.verdict === 'correct' ? 'is-correct' : 'is-incorrect'}`;
    const heading = document.createElement('h3');
    heading.textContent = `Phần ${block.checkpoint} · Câu ${item.displayNumber || item.position}: ${grade.verdict === 'correct' ? 'Đúng' : 'Sai'}`;
    const prompt = document.createElement('p');
    prompt.textContent = item.prompt;
    const chosen = document.createElement('p');
    chosen.textContent = `Em chọn: ${answerLabel(item, grade.rawAnswer)}`;
    const expected = document.createElement('p');
    expected.textContent = `Đáp án đúng: ${answerLabel(item, grade.expectedAnswer)}`;
    card.append(heading, prompt, chosen, expected);
    elements.gradedItemList.append(card);
  }
}

function renderCheckpoint(releaseOnly = false) {
  if(THUY_UI){
    const header=elements.checkpointTitle.closest('.panel-heading');
    header.hidden=Boolean(state.thuyReadOnly);
    if(state.thuyReadOnly){
      const detail=legacyFeedbackForView(state.thuyReadOnly);
      if(elements.questionList.dataset.reviewSubmission!==detail.submissionId){
        renderSessionReview(elements.questionList,detail,{studentView:true});
        elements.questionList.dataset.reviewSubmission=detail.submissionId;
      }
      elements.previousButton.hidden=elements.nextButton.hidden=elements.submitButton.hidden=true;
      return;
    }
    delete elements.questionList.dataset.reviewSubmission;
    elements.questionList.classList.remove('referenceRegion','student-review-compact');
    worksheetQuestionViews.renderThuyLearner({state,elements,releaseOnly:releaseOnly===true,blocks:allBlocks(),buildQuestions:buildCheckpointQuestions,
      canSubmit:!state.dashboardDenied&&!state.thuyReadOnly&&windowCanSubmit(observedWindow,performance.now()),releaseFor,onSubmit:index=>{if(!state.dashboardDenied)void submitThuyPart(index);},
      onJourney:()=>void openIntegratedJourney('formView'),onRetry:()=>void completeThuyForm(),onRefresh:renderCheckpoint});
    const comments=document.createElement('div');comments.id='thuyComments';const comment=commentPanel(state.thuyComments?.find(n=>n.sessionNumber===state.assignment.sessionNumber));if(comment)comments.append(comment);elements.questionList.append(comments);
    refreshConditionalQuestions();renderSubmissionWindow();
    window.requestAnimationFrame(()=>{for(const control of elements.questionList.querySelectorAll('.sentence-blank'))resizeSentenceBlank(control);});return;
  }
  const blocks = allBlocks();
  const block = currentBlock();
  if (!block) return;
  const minutes = Number(state.assignment?.definition?.estimatedMinutes || 0);
  elements.checkpointLabel.textContent = `PHẦN ${state.checkpointIndex + 1}/${blocks.length}${minutes ? ` · ${minutes} PHÚT` : ''}`;
  elements.checkpointTitle.textContent = block.title;
  elements.checkpointInstructions.textContent = studentInstructions(block.instructions||'');
  elements.checkpointInstructions.hidden = !elements.checkpointInstructions.textContent;
  elements.questionList.replaceChildren(...buildCheckpointQuestions(block.items
    .filter(item => item.layoutType !== 'inline_option_text')));
  refreshConditionalQuestions();
  window.requestAnimationFrame(() => {
    for (const control of elements.questionList.querySelectorAll('.sentence-blank')) resizeSentenceBlank(control);
  });
  if (state.checkpointSubmissions.has(block.blockId)) {
    for (const control of elements.questionList.querySelectorAll('input, textarea, select')) control.disabled = true;
    showCheckpointFeedback(block);
  }
  elements.previousButton.hidden = state.checkpointIndex === 0 || Boolean(state.submissionPayload);
  elements.nextButton.hidden = state.checkpointIndex === blocks.length - 1;
  elements.submitButton.hidden = state.checkpointIndex !== blocks.length - 1;
  elements.submitButton.textContent = state.submissionPayload
    ? 'Xem xác nhận điểm danh' : 'Nộp phiếu';
  const nextBlock = blocks[state.checkpointIndex + 1];
  if (nextBlock && state.checkpointSubmissions.has(block.blockId) && !blockIsOpen(nextBlock)) {
    elements.nextButton.textContent = 'Kiểm tra phần tiếp theo';
  } else if (state.checkpointSubmissions.has(block.blockId)) {
    elements.nextButton.textContent = 'Tiếp tục phần tiếp theo';
  } else {
    elements.nextButton.textContent = 'Nộp phần và tiếp tục';
  }
  elements.progressBar.style.width = `${((state.checkpointIndex + 1) / blocks.length) * 100}%`;
  const participation = document.getElementById('participationState');
  if (participation) {
    participation.textContent = participationNotice();
    participation.hidden = !participation.textContent;
  }
  window.scrollTo({ top: 0, behavior: 'smooth' });
  renderSubmissionWindow();
}

function renderRoster(assignment){
  const options=assignment.roster.map(student=>new Option(displayStudent(student),student.studentRef));
  elements.studentSelect.replaceChildren(new Option('Chọn tên của bạn',''),...options);
  elements.chooseStudentButton.disabled=true;
}
let statusGeneration=0;
async function refreshBlockReleases({background=false,source='navigation',trace}={}){
  const generation=++statusGeneration;
  const target=state.assignment,token=state.publicToken;
  const current=()=>generation===statusGeneration&&token===state.publicToken&&target===state.assignment;
  const signal=AbortSignal.timeout(background?7000:15000);
  const body={publicToken:token};
  let {assignment}=config.DEMO_MODE?await apiRequest('/assignments/open',{body,signal})
    :await assignmentStatus((path,opt)=>apiRequest(path,{...opt,trace}),body,signal);
  if(!current())return;
  const different=next=>next.assignmentId!==target.assignmentId||next.definitionHash!==target.definitionHash
    ||next.formVersionId!==target.formVersionId||String(next.class?.id)!==String(target.class.id)
    ||Number(next.sessionNumber)!==Number(target.sessionNumber);
  if(!different(assignment)&&assignment.rosterVersion&&target.rosterVersion!==assignment.rosterVersion&&!assignment.roster)
    ({assignment}=await apiRequest('/assignments/open',{trace,body,signal}));
  if(!current())return;
  if(different(assignment)){
    if(state.attempt)storeLocalDraft();
    updateSubmissionWindow({canSubmit:false,reason:'version_changed'});
    setNotice('Phiếu đã đổi. Kiểm tra lại đúng phiếu trước khi tiếp tục.','error');
    throw Error('Phiếu đã đổi phiên bản.');
  }
  if(assignment.roster&&assignment.rosterVersion&&target.rosterVersion!==assignment.rosterVersion){
    if(!state.startingAttempt&&!state.attempt&&!state.thuyReadOnly&&(!elements.identityView.hidden||!elements.confirmView.hidden)){
      const chosen=state.selectedStudent;
      const next=assignment.roster.find(row=>row.studentRef===chosen?.studentRef);
      renderRoster(assignment);
      if(chosen&&next&&displayStudent(chosen)===displayStudent(next)){
        elements.studentSelect.value=next.studentRef;elements.chooseStudentButton.disabled=false;
      }else if(chosen){
        state.selectedStudent=state.confirmedStudent=null;studentMemory.busy=false;
        showView('identityView');setNotice('Danh sách vừa thay đổi. Hãy chọn lại đúng tên.');
      }
    }
    target.roster=assignment.roster;
    target.rosterVersion=assignment.rosterVersion;
  }
  const changed=JSON.stringify(target.blockReleases)!==JSON.stringify(assignment.blockReleases);
  target.blockReleases=assignment.blockReleases||[];
  target.submissionWindow=assignment.submissionWindow;
  state.statusReadAt=Date.now();state.statusStale=false;
  updateSubmissionWindow(assignment.submissionWindow);
  const storedParts=state.thuyReadOnly?.parts||state.submissionPayload?.result?.parts;
  if (changed && storedParts && !state.submitting && target.blockReleases.some(release=>
      release.answersReleased && storedParts.some(p=>p.blockId===release.blockId &&
        p.status==='scored' && (p.reviewCounts?p.reviewCounts.waiting>0:p.answerRelease==='hidden')))) {
    setNotice('Giảng viên vừa mở đáp án. Mở lại phiếu để xem bài chữa. Bạn không cần nộp lại.');
  }
  if(state.attempt&&!state.submitting&&!state.submissionPayload&&state.selectedStudent&&
    target.blockReleases.some(r=>{
      const res=state.checkpointSubmissions.get(r.blockId)?.result;
      const counts=res?.parts?.find(p=>p.blockId===r.blockId)?.reviewCounts;
      return r.answersReleased&&(counts?counts.waiting>0:res?.answerRelease==='hidden');
    })){
    const latest=await currentServerDraft(state.attempt,target,state.selectedStudent);
    if(!current()||state.submitting||state.submissionPayload)return;
    let refreshed=false;
    for(const read of latest.checkpointSubmissions||[]){
      const local=state.checkpointSubmissions.get(read.blockId);
      if(local?.checkpointSubmissionId&&read.checkpointSubmissionId===local.checkpointSubmissionId&&(read.result?.answerRelease==='released'||read.result?.parts?.some(p=>p.blockId===read.blockId&&p.reviewCounts?.visible>0&&p.reviewCounts.waiting===0)))
        {local.result=read.result;refreshed=true;}
    }
    if(refreshed&&background&&!elements.formView.hidden){
      if(THUY_UI)renderCheckpoint(true);
      else if(state.checkpointSubmissions.has(currentBlock()?.blockId))renderCheckpoint();
      return;
    }
  }
  if(background&&changed&&THUY_UI&&!state.submitting&&!elements.formView.hidden)renderCheckpoint(true);
}

// Nộp từng phần độc lập; hoàn tất tự động chỉ sau khi máy chủ đã nhận mọi phần.
async function submitThuyPart(index){
  if(state.submitting||state.statusDenied||state.dashboardDenied||!state.attempt||state.submissionPayload)return;
  if (focusInvalidScore(allBlocks()[index])) return;
  const attempt=state.attempt,block=allBlocks()[index];
  let received=false;
  state.checkpointIndex=index;state.submitting=true;renderCheckpoint();
  try{
    await refreshBlockReleases();
    if(state.statusDenied||state.dashboardDenied)throw Error('Cần xác minh lại quyền xem phiếu.');
    await submitCurrentCheckpoint();
    received=true;
    setNotice(participationNotice());
    if(allBlocks().every(b=>state.checkpointSubmissions.has(b.blockId)))await completeThuyForm();
  }catch(error){setNotice(error.message+' '+participationNotice(),'error');}
  finally{
    if(state.attempt===attempt){
      state.submitting=false;renderCheckpoint();
      if(received&&!elements.formView.hidden){
        const part=[...elements.questionList.querySelectorAll('[data-part]')].find(el=>el.dataset.part===String(block.blockId));
        const receipt=elements.questionList.querySelector('.thuy-inline-error')||part?.querySelector('[data-part-score]')||part?.querySelector('.thuy-readonly');
        receipt?.scrollIntoView({block:'center',behavior:'instant'});
      }
    }
  }
}
async function completeThuyForm(){
  if(state.submissionPayload||!allBlocks().every(b=>state.checkpointSubmissions.has(b.blockId)))return;
  const scope=finalScope();
  if(!scope.current())return;
  state.submitting=true;state.thuyCompletionError='';
  try{
    if (draftView().invalid.length || state.savedVersion !== state.changeVersion) throw Error('Hãy kiểm tra các câu chưa lưu.');
    const payload=await scope.send();
    if(scope.current()&&payload)showSubmittedOutcome(payload);
  }catch(error){
    if(scope.current())state.thuyCompletionError='Các phần đã được nhận; chưa xác nhận hoàn tất phiếu. '+error.message;
  }finally{if(scope.current()){state.submitting=false;renderCheckpoint();}}
}
async function submitCurrentCheckpoint() {
  if (!windowCanSubmit(observedWindow, performance.now())) {
    const error = new Error('Phiếu đã khóa nhận bài. Câu trả lời đang làm vẫn được giữ lại.');
    error.code = 'ASSIGNMENT_CLOSED';
    throw error;
  }
  const block = currentBlock();
  if (!blockIsOpen(block)) throw new Error('Phần này chưa được giảng viên mở.');
  if (focusInvalidScore(block)) throw Error('Kiểm tra số câu đúng trước khi nộp phần.');
  await flushDraft();
  if (state.draftConflict || state.pendingDraft || (state.savedVersion !== state.changeVersion && state.partialVersion !== state.changeVersion)) {
    throw Error('Chưa lưu xong nháp. Bấm Thử lưu lại rồi nộp phần.');
  }
  if (focusInvalidScore(block)) throw Error('Kiểm tra số câu đúng trước khi nộp phần.');
  const payload = await apiRequest('/attempts/checkpoints/submit', {
    body: {
      attemptToken: state.attempt.attemptToken,
      checkpointSubmissionId: crypto.randomUUID(),
      blockId: block.blockId,
      checkpoint: block.checkpoint,
      draftRevision: state.attempt.draftRevision,
      definitionHash: state.assignment.definitionHash,
      responses: draftView().wire,
      idempotencyKey: `checkpoint:${state.attempt.attemptToken}:${block.blockId}:v1`
    }
  });
  state.checkpointSubmissions.set(block.blockId, payload.checkpointSubmission);
  if (payload.checkpointSubmission.attendance) state.attempt.attendance = payload.checkpointSubmission.attendance;
  return payload.checkpointSubmission;
}

function participationNotice() {
  if (!state.attempt?.attendance?.status) return '';
  if (config.DEMO_MODE || ['DEMO-56', 'DEMO-67'].includes(state.assignment?.courseCode)) {
    return 'Bản dùng thử đã ghi nhận tham gia. Không ghi điểm danh lớp thật.';
  }
  return ['self_confirmed', 'teacher_confirmed'].includes(state.attempt.attendance.status)
    ? 'Đã ghi nhận tham gia trong Progress Log; xem trạng thái đồng bộ Portal ở giảng viên.'
    : 'Điểm danh được giữ theo điều chỉnh của giảng viên.';
}

async function continueToNextCheckpoint() {
  if (!validateCurrentBlock() || state.submitting) return;
  const block = currentBlock();
  const nextBlock = allBlocks()[state.checkpointIndex + 1];
  state.submitting = true;
  elements.nextButton.disabled = true;
  try {
    let justSubmitted = false;
    if (!state.checkpointSubmissions.has(block.blockId)) {
      setNotice('Đang ghi nhận phần này…');
      await submitCurrentCheckpoint();
      justSubmitted = true;
    }
    await refreshBlockReleases();
    const result=state.checkpointSubmissions.get(block.blockId)?.result;
    const grade=result?.parts?.find(part=>part.blockId===block.blockId);
    if (justSubmitted && ['pending','unavailable'].includes(grade?.status)) {
      setNotice(participationNotice()+' '+partScoreText(grade)+' '+(blockIsOpen(nextBlock)
        ? 'Bạn có thể tiếp tục phần tiếp theo.' : 'Chờ giảng viên mở phần tiếp theo.'));
      renderCheckpoint();
      return;
    }
    if (justSubmitted && (result?.answerRelease==='released'||grade?.status==='scored')) {
      setNotice(participationNotice() + ' ' + (blockIsOpen(nextBlock)
        ? 'Phần này đã được chấm. Xem kết quả rồi bấm “Tiếp tục phần tiếp theo”.'
        : 'Phần này đã được chấm. Xem kết quả và chờ giảng viên mở phần tiếp theo.'));
      renderCheckpoint();
      return;
    }
    if (!blockIsOpen(nextBlock)) {
      setNotice(participationNotice() + ' Phần này đã được ghi nhận. Hãy chờ giảng viên mở phần tiếp theo.');
      renderCheckpoint();
      return;
    }
    state.checkpointIndex += 1;
    setNotice(participationNotice() + ' Phần trước đã được ghi nhận.');
    renderCheckpoint();
  } catch (error) {
    setNotice(error.message, 'error');
    if (state.checkpointSubmissions.has(block.blockId)) renderCheckpoint();
  } finally {
    state.submitting = false;
    elements.nextButton.disabled = false;
  }
}

function validateCurrentBlock() {
  if (focusInvalidScore(currentBlock())) return false;
  const invalidControl = elements.questionList.querySelector('textarea:invalid, input:invalid, select:invalid');
  if (!invalidControl) return true;
  setNotice('Có dữ liệu chưa đúng định dạng hoặc vượt giới hạn. Bạn có thể để trống câu chưa làm.', 'error');
  const firstEmpty = invalidControl || elements.questionList.querySelector('textarea, input, select');
  firstEmpty?.reportValidity?.();
  firstEmpty?.focus();
  return false;
}

// Nhận Journey đã lọc theo lớp và học viên; tạo DOM an toàn, không đưa nội dung học viên vào HTML.
// Khi chưa có dữ liệu hoặc request lỗi, phiếu hiện tại vẫn giữ nguyên và học viên có thể quay lại.
function journeyText(tag, value, className = '') {
  const node = document.createElement(tag);
  node.textContent = String(value ?? '');
  if (className) node.className = className;
  return node;
}

function journeyPortalMessage(status) {
  if (status === 'complete') return 'Luồng điểm danh Portal đã xử lý; kết quả thực tế cần được đối chiếu trên Portal.';
  if (status === 'review_required') return 'Portal báo điểm danh cần giảng viên kiểm tra.';
  if (status === 'failed') return 'Đồng bộ Portal chưa thành công; giảng viên cần kiểm tra.';
  if (['queued', 'processing', 'retry_wait'].includes(status)) return 'Yêu cầu điểm danh đang chờ đồng bộ sang Portal.';
  return 'Chưa có trạng thái đồng bộ Portal để đối chiếu.';
}

let integratedSessionOwner='',integratedSessionCards=new Map();
let integratedCalendarWatcher=null,integratedCalendar=null;
function startIntegratedCalendar(owner,calendar){
  if(!calendar){
    integratedCalendarWatcher?.set(null,null);
    if(integratedCalendar)renderPortalCalendar(integratedCalendar,null);
    return;
  }
  if(!integratedCalendar){
    integratedCalendar=document.createElement('details');
    elements.journeySessions.before(integratedCalendar);
  }
  integratedCalendarWatcher??=watchPortalCalendar({
  visible:()=>!elements.journeyView.hidden,
  async read(owner,signal){
    const response=await apiRequest('/student/course-calendar',{body:{
      publicToken:owner.publicToken,studentRef:owner.studentRef,identityConfirmed:true},signal});
    return String(response.classId)===owner.classId&&response.studentRef===owner.studentRef?response.portalSchedule:null;
  },
  apply(calendar,owner){
    const current=state.journeyData;
    if(!current||String(current.class.classId)!==owner.classId||current.student.studentRef!==owner.studentRef)return;
    const updated=applyCalendarToJourney(current,calendar);
    renderPortalCalendar(integratedCalendar,updated.portalSchedule);
    if(updated!==current)renderIntegratedJourney(updated);
  },
  onError(){
    if(state.journeyData?.portalSchedule){
      const calendar={...state.journeyData.portalSchedule,stale:true};
      renderPortalCalendar(integratedCalendar,calendar);
      if(!state.journeyData.portalSchedule.stale)renderIntegratedJourney(applyCalendarToJourney(state.journeyData,calendar));
    }
  }
  });
  integratedCalendarWatcher.set(owner,calendar);
}
function renderIntegratedJourney(journey) {
  state.journeyData=journey;
  const now=Date.now(),history=journey.portalSchedule?journey.sessions.filter(session=>session.erpSessionId||session.assignmentId
    ||session.sessionKind==='test'||session.sessionComment||session.attendanceStatus||session.completeness):journey.sessions;
  const {groups,items:visible}=historyCards(journey,THUY_UI?studentHistoryRows(history,now):history);
  const latest=THUY_UI?latestAssignedSession(visible,now):null;
  const activeSessionNumber=state.attempt||state.thuyReadOnly?state.assignment.sessionNumber:null;
  const statusFor=session=>THUY_UI?studentEntryState(session,now,!state.dashboardStale):dashboardSessionState(session,now);
  if(THUY_UI){
    let host=elements.journeyView.querySelector('#studentUpcoming');
    if(!host){host=document.createElement('section');host.id='studentUpcoming';elements.journeyView.prepend(host);}
    renderLatestSession(host,visible,{now,onOpen:openDashboardSession,available:!state.dashboardStale});
  }
  const signature=JSON.stringify({journey,states:visible.map(statusFor),latest:latest?.sessionNumber,activeSessionNumber},(key,value)=>
    ['serverNow','generatedAt','capturedAt','scheduleCheckedAt','checkedAt','refreshInMs'].includes(key)?undefined:value);
  if(elements.journeySessions.dataset.signature===signature)return;
  elements.journeySessions.dataset.signature=signature;
  elements.journeyStudentName.textContent = THUY_UI?'':'Chào '+journey.student.name+', đây là hành trình học của em';
  elements.journeyClassName.textContent = journey.class.name;
  elements.attendedCount.textContent = journey.summary.attendedSessions;
  elements.submittedCount.textContent = journey.summary.submittedComplete;
  elements.reportCount.textContent = journey.summary.availableReports;
  if(elements.journeyAssignedCount) {
    const sheets=distinctWorksheets(journey.sessions||[]);
    elements.journeyAssignedCount.textContent=sheets.filter(s=>s.assignmentId).length;
    const total=Number(journey.summary.totalSessions);
    const hasTotal=Number.isSafeInteger(total)&&total>0;
    elements.journeyPlanCount.textContent=hasTotal?'Trong kế hoạch '+total+' buổi':'Lịch học của em';
    elements.journeyCorrectCount.textContent=sheets.reduce((n,s)=>n+(s.quizSummary?.correct||0),0);
    elements.journeyIncorrectCount.textContent=sheets.reduce((n,s)=>n+(s.quizSummary?.incorrect||0),0);
    elements.journeyListTitle.textContent=THUY_UI?'Các buổi học':!hasTotal?'Lịch học của em':total+' buổi học, từng bước rõ ràng';
  }
  const owner=journey.class.classId+':'+journey.student.studentRef,keep=new Set();
  if(integratedSessionOwner!==owner){elements.journeySessions.replaceChildren();integratedSessionCards.clear();integratedSessionOwner=owner;}
  const sessions = [...visible].sort((a,b)=>Number(a.sessionNumber)-Number(b.sessionNumber)).map(session => {
    const status = statusFor(session),highlight=session.sessionNumber===latest?.sessionNumber;
    const key=String(session.sessionNumber),cardSignature=JSON.stringify({session,status,highlight,activeSessionNumber},
      (key,value)=>key==='serverNow'?undefined:value),cached=integratedSessionCards.get(key);keep.add(key);
    if(cached?.signature===cardSignature)return cached.element;
    const completed = status.readOnly&&Boolean(status.action);
    const learn = status.canLearn && /^[0-9a-f-]{36}$/iu.test(session.publicToken||'');
    const item = document.createElement(learn&&!THUY_UI?'a':completed||learn?'button':'article');
    item.dataset.sessionNumber=String(session.sessionNumber);
    item.className = 'studentSessionCard session-'+status.kind;
    item.classList.toggle('is-upcoming',highlight);
    if(learn&&THUY_UI){item.type='button';item.addEventListener('click',()=>void openDashboardSession(session,status));}
    else if (learn) {
      item.href='./index.html#'+new URLSearchParams({assignment:session.publicToken,student:journey.student.studentRef});
      item.addEventListener('click',event=>{
        if(new URL(item.href).pathname===window.location.pathname){event.preventDefault();void openDashboardSession(session,status);}
      });
    }
    if (completed) {item.type='button';item.addEventListener('click',()=>void openStudentJourneyDetail(session));}
    const heading = document.createElement('div'); heading.className='studentSessionTop';
    const displayNumber=session.portalSessionNumber??session.sessionNumber;
    const number=session.historyCaption|| (session.scheduleStatus==='cancelled'?'Buổi đã nghỉ':THUY_UI?'Buổi '+displayNumber:'BUỔI '+String(displayNumber).padStart(2,'0'));
    const date=/^\d{4}-\d{2}-\d{2}$/u.test(session.sessionDate||'')?session.sessionDate.split('-').reverse().join('/'):'Chưa xác nhận ngày';
    const time=session.sessionStartTime?.slice(0,5);
    heading.append(journeyText('b',number),journeyText('span',time?date+' · '+time:date));
    const title=contentTitle(session,{title:session.title});
    const bottom=document.createElement('div');bottom.className='studentSessionBottom';
    bottom.append(journeyText('i',status.label));
    if(session.quizSummary?.graded>0)heading.append(journeyText('b',session.quizSummary.correct+'/'+session.quizSummary.graded,'studentSessionScore'));
    item.append(heading,journeyText('strong',title),journeyText('small',skillsLabel(title)||'Trong kế hoạch khóa học'),bottom);
    if(THUY_UI&&session.sessionNumber===activeSessionNumber)item.append(journeyText('small','Đang xem','badge blue'));
    const comment=commentPanel(session.sessionComment,{compact:THUY_UI});if(comment)item.append(comment);
    if(session.testResult){
      const result=journeyText('div','', 'sessionTestScore');
      for(const skill of ['listening','reading','writing']){
        const score=session.testResult[skill];if(!score)continue;
        result.append(journeyText('small',skill==='writing'?'Writing: '+(score.status==='ready'?score.score:score.status==='pending'?'đã nộp, đang chờ điểm':'chưa có bài nộp')
          :skill[0].toUpperCase()+skill.slice(1)+': '+score.correct+'/'+score.total));
      }
      item.append(result);
    }
    if(cached)cached.element.replaceWith(item);integratedSessionCards.set(key,{signature:cardSignature,element:item});return item;
  });
  for(const [key,card]of integratedSessionCards)if(!keep.has(key)){card.element.remove();integratedSessionCards.delete(key);}
  if(!sessions.length)elements.journeySessions.replaceChildren(journeyText('p',THUY_UI?'Chưa có buổi học để hiển thị.':'Chưa có buổi học nào được ghi nhận.','muted'));
  else arrangeHistory(elements.journeySessions,groups,new Map(sessions.map(card=>[Number(card.dataset.sessionNumber),card])));
  paintJourneyComments(elements.journeyView,elements.journeySessions,visible,session=>void openStudentJourneyDetail(session),{showLatest:!THUY_UI});
  const reports = (journey.reports || []).map(report => {
    const item = document.createElement('article');
    item.className = 'history-report';
    item.append(journeyText('b', `Tổng kết đến buổi ${report.toSessionNumber}`),
      journeyText('p', report.systemOutput?.progress?.[0]?.text
        || report.systemMarkdown || 'Chưa có nội dung tổng kết.'));
    if (report.humanNote) item.append(journeyText('p', report.humanNote));
    return item;
  });
  elements.journeyReports.hidden = reports.length === 0;
  if(elements.journeyReportList.innerHTML!==reports.map(report=>report.outerHTML).join(''))elements.journeyReportList.replaceChildren(...reports);
  if(THUY_UI){elements.journeyStatus.textContent='';elements.journeyStatus.hidden=true;return;}
  const inferredCount = (journey.sessions || []).filter(session => session.dataOrigin === 'inferred_gap'
    || (!session.dataOrigin && !session.assignmentId && session.sessionKind !== 'test')).length;
  elements.journeyStatus.textContent = journey.coverage?.planOutdated
    ? 'Kế hoạch ' + journey.coverage.plannedSessions + ' buổi cần được giảng viên kiểm lại: '
      + 'đã có dữ liệu đến buổi ' + journey.coverage.knownThroughSession + '.'
    : journey.coverage?.schedule==='portal'?'Lịch học được cập nhật từ Portal.'
    : journey.coverage?.schedule === 'teacher_confirmed'
      ? 'Giảng viên đã xác nhận kế hoạch ' + journey.coverage.plannedSessions
        + ' buổi. Ngày học chỉ hiện ở buổi đã được xác nhận. '
        + (journey.coverage.testResults === 'connected'
          ? 'Kết quả Test tự cập nhật khi bài hoàn tất; điểm Writing có thể đến sau.'
          : journey.coverage.testResults === 'temporarily_unavailable'
            ? 'Nguồn kết quả Test tạm thời chưa đọc được.'
            : 'Chưa ghép nguồn kết quả Test cho lớp.')
    : sessions.length
      ? 'Có dữ liệu đến buổi ' + (journey.coverage?.knownThroughSession || sessions.at(-1).sessionNumber)
        + '. ' + inferredCount + ' ô buổi chưa có nguồn xác nhận; lịch đầy đủ và điểm Test chưa được nối vào Journey.'
      : 'Chưa có dữ liệu buổi học trong Journey; lịch lớp và kết quả Test chưa được nối.';
  if (journey.scheduleStatus === 'needs_review') {
    elements.journeyStatus.textContent += ' Có điểm danh cần đối soát; giữ nguyên buổi đã ghi. Giảng viên cần kiểm tra.';
  } else if (journey.scheduleStatus === 'temporarily_unavailable') {
    elements.journeyStatus.textContent += ' Chưa đọc được lịch Portal hiện hành; đang giữ dữ liệu đã lưu.';
  }
}

function renderPersonSkillsForStudent(root,overview,forms,person){
  state.thuyStudentCourse=thuySkills.buildSkillCourse(overview,forms);
  thuySkills.renderPersonSkills(root,state.thuyStudentCourse,person,{history:false,studentView:true,
    writingResultUrl:(result,task)=>writingResultLink(result,task,{publicToken:state.publicToken,studentRef:person.studentRef})});
}
async function loadThuyStudentSkills(journey,{signal,current}){
  let root=elements.journeyView.querySelector('#thuyStudentSkills');
  if(!root){root=document.createElement('section');root.id='thuyStudentSkills';elements.journeyView.querySelector('.studentJourney').before(root);}
  const signature=JSON.stringify([journey.student,journey.skillForms,journey.sessions,journey.externalTests],
    (key,value)=>['serverNow','checkedAt','scheduleCheckedAt','refreshInMs','generatedAt'].includes(key)?undefined:value);
  if(root.dataset.signature===signature)return;
  if(!root.hasChildNodes())root.textContent='Đang đọc kết quả bốn kỹ năng…';
  const records=new Map((journey.skillForms||[]).map(form=>[form.sessionNumber,form])),finals=journey.skillForms?[]:journey.sessions.filter(session=>['complete','incomplete'].includes(session.completeness));
  try{
    thuySkills??=await import('/izone-ai-team-pages/progress-log/releases/a1f24eaebb160776/progress-log/thuy-live/course-skills.js');
    for(let offset=0;offset<finals.length;offset+=3){
      const details=await Promise.all(finals.slice(offset,offset+3).map(async session=>{
        const {detail}=await apiRequest('/student/course-session-detail',{body:{publicToken:state.publicToken,studentRef:journey.student.studentRef,identityConfirmed:true,sessionNumber:session.sessionNumber},signal});
        if(detail.student?.studentRef!==journey.student.studentRef||String(detail.classId)!==String(journey.class.classId)||detail.sessionNumber!==session.sessionNumber)throw Error('Chi tiết chưa khớp người, lớp và buổi.');return detail;
      }));if(!current())return;for(const detail of details)records.set(detail.sessionNumber,detail);
    }
    if(!current())return;
    const person={...journey.student,externalTests:journey.externalTests||[],cells:journey.sessions.map(session=>({...session,status:session.completeness,testResult:session.testResult}))};
  const overview={classId:journey.class.classId,sessions:journey.sessions,portalSchedule:journey.portalSchedule,students:[person],coverage:journey.coverage};
    const forms=journey.sessions.map(session=>{
      const source=records.get(session.sessionNumber),detail=source?legacyFeedbackForView(source):null,definition=detail?.definition||{blocks:[]};
      const student={...journey.student,submissionId:detail?.submissionId,sessionComment:session.sessionComment,teacherSessionFeedback:session.teacherSessionFeedback||detail?.teacherSessionFeedback};
      return {sessionNumber:session.sessionNumber,assignmentId:session.assignmentId,definition,dashboard:{students:[student]},live:{students:[{studentRef:person.studentRef,submissionId:detail?.submissionId,finalResponses:detail?.responses||{}}]}};
    });
    renderPersonSkillsForStudent(root,overview,forms,person);
    root.dataset.signature=signature;
  }catch(error){if(current()){root.textContent='Chưa đọc đủ kết quả kỹ năng: '+(signal.aborted?'Hết thời gian chờ.':error.message)+' Lịch sử bên dưới vẫn xem được.';}}
}

// Cập nhật nhãn tại đầu phút theo đồng hồ Việt Nam; không đọc/ghi API để mở khóa.
function scheduleJourneyClock() {
  clearTimeout(state.journeyClock);
  if (!state.journeyData || elements.journeyView?.hidden !== false) return;
  state.journeyClock = setTimeout(() => {
    if (elements.journeyView?.hidden === false) renderIntegratedJourney(state.journeyData);
    scheduleJourneyClock();
  }, 60_000 - Date.now() % 60_000 + 20);
}

async function openStudentJourneyDetail(session,source='navigation') {
  if(elements.journeyDetailView.hidden){state.journeyDetailReturnView=elements.formView.hidden?'journeyView':'formView';state.journeyDetailScroll=window.scrollY;}
  state.journeyDetailController?.abort();
  const generation = (state.journeyDetailGeneration || 0) + 1;
  state.journeyDetailGeneration = generation;state.journeyDetailSession = session;
  const controller = new AbortController();state.journeyDetailController = controller;
  const studentRef = state.journeyData?.student.studentRef, publicToken = state.publicToken;
  const classId = state.assignment.class.id;
  const current=()=>generation===state.journeyDetailGeneration&&publicToken===state.publicToken
    &&studentRef===state.journeyData?.student.studentRef&&elements.journeyDetailView.hidden===false;
  const timer=setTimeout(()=>controller.abort(),15_000);
  elements.journeyDetailContent.replaceChildren();elements.journeyDetailRetryButton.hidden=true;
  elements.journeyDetailStatus.textContent='Đang tải toàn bộ bài làm…';showView('journeyDetailView');
  const trace=beginScreen('student','session',source);
  if(source==='retry')trace?.retry();
  try {
    const payload=await apiRequest('/student/course-session-detail', {trace,body:{publicToken,studentRef,
      identityConfirmed:true,sessionNumber:session.sessionNumber},signal:controller.signal});
    if (!current()) return;
    const detail=payload.detail;
    if (detail.student?.studentRef!==studentRef||String(detail.classId)!==String(classId)
      ||detail.sessionNumber!==session.sessionNumber) throw new Error('Dữ liệu bài làm không khớp học viên và buổi đã chọn.');
    ({renderSessionReview}=await import('/izone-ai-team-pages/progress-log/releases/a1f24eaebb160776/progress-log/session-review.js'));
    if (!current()) return;
    renderSessionReview(elements.journeyDetailContent,THUY_UI?legacyFeedbackForView(detail):detail,{session,studentView:true});elements.journeyDetailStatus.textContent='Bài đã nộp · chỉ để xem lại.';
    trace?.ready();
  } catch(error) {
    trace?.fail(error,current()&&controller.signal.aborted);
    if (!current()) return;
    elements.journeyDetailStatus.textContent='Chưa đọc được bài làm: '+(controller.signal.aborted?'Quá thời gian chờ; bạn có thể thử lại.':error.message);
    elements.journeyDetailRetryButton.hidden=false;
  } finally {trace?.cancel();clearTimeout(timer);}
}
function backToJourneyList() {
  state.journeyDetailGeneration=(state.journeyDetailGeneration||0)+1;state.journeyDetailController?.abort();
  elements.journeyDetailContent.replaceChildren();const view=state.journeyDetailReturnView||'journeyView';showView(view);scheduleJourneyClock();
  requestAnimationFrame(()=>window.scrollTo(0,state.journeyDetailScroll||0));
}

async function openIntegratedJourney(returnView,source='navigation') {
  if (state.journeyLoading || !state.assignment) return;
  const activeStudent=()=>THUY_UI?(state.attempt?.identity?.studentRef||state.thuyReadOnly?.student?.studentRef||state.confirmedStudent?.studentRef)
    :returnView==='resultView'?state.attempt?.identity?.studentRef:state.confirmedStudent?.studentRef;
  const studentRef = activeStudent();
  if (!studentRef) return;
  loadJourneyStyle();
  const assignment = state.assignment;
  const publicToken = state.publicToken;
  const generation = (state.journeyGeneration || 0) + 1;
  state.journeyGeneration = generation;
  const controller = new AbortController();
  state.journeyController = controller;
  let timedOut = false;
  const timeout = setTimeout(() => { timedOut = true; controller.abort(); }, 15_000);
  const current = () => generation === state.journeyGeneration
    && assignment === state.assignment && publicToken === state.publicToken
    && studentRef === activeStudent();
  state.journeyLoading = true;
  state.journeyReturnView = returnView;
  elements.journeyButton.disabled = true;
  elements.journeyResultButton.disabled = true;
  elements.journeyButton.textContent = elements.journeyResultButton.textContent = 'Đang tải hành trình…';
  elements.journeyLoadingView.setAttribute('aria-busy', 'true');
  elements.journeyLoadingStatus.textContent = 'Đang tải hành trình…';
  elements.journeySpinner.hidden = false;
  elements.journeyRetryButton.hidden = true;
  showView('journeyLoadingView');
  setNotice('Đang tải hành trình…');
  const trace=beginScreen('student','journey',source);
  if(source==='retry')trace?.retry();
  try {
    const previous=state.journeyData?.student?.studentRef===studentRef&&String(state.journeyData.class?.classId)===String(assignment.class.id)
      ?state.journeyData:null;
    const journey=await readJourney((path,opt)=>apiRequest(path,{...opt,trace}),{publicToken,studentRef,identityConfirmed:true,includeSkills:THUY_UI},previous,controller.signal);
    if (!current()) return;
    if(state.automaticSelection&&courseIdentity&&!courseIdentity.isCurrent(state.automaticSelection))throw new Error('Người đã nhớ vừa đổi; chưa dùng phản hồi cũ.');
    if (journey.student?.studentRef !== studentRef
      || journey.class?.classId !== assignment.class.id) {
      throw new Error('Dữ liệu trả về không khớp người học và lớp đã chọn.');
    }
    if(THUY_UI){state.dashboardStale=false;state.dashboardReadAt=Date.now();}
    renderIntegratedJourney(journey);
    showView('journeyView');trace?.ready();
    startIntegratedCalendar({key:publicToken+':'+studentRef,publicToken,studentRef,classId:String(journey.class.classId)},journey.portalSchedule);
    scheduleJourneyClock();
    setNotice('Hành trình của bạn đã được cập nhật.');
    if(THUY_UI){
      // Lịch đã mở xong; đọc nhiều bài chi tiết có thời hạn riêng, không dùng nốt 15 giây của lịch.
      clearTimeout(timeout);const skillsTimeout=setTimeout(()=>controller.abort(),60_000);
      try{await loadThuyStudentSkills(journey,{signal:controller.signal,current});}
      finally{clearTimeout(skillsTimeout);}
    }
  } catch (error) {
    if (!current()) return;
    trace?.fail(error,timedOut);
    const message = timedOut ? 'Kết nối mất nhiều thời gian. Bạn có thể thử lại.' : error.message;
    elements.journeyLoadingStatus.textContent = `Chưa tải được hành trình: ${message}`;
    elements.journeyRetryButton.hidden = false;
    setNotice(`Chưa tải được hành trình: ${message}`, 'error');
  } finally {
    trace?.cancel();clearTimeout(timeout);
    if (generation === state.journeyGeneration) {
      state.journeyLoading = false;
      state.journeyController = null;
      elements.journeyLoadingView.setAttribute('aria-busy', 'false');
      elements.journeySpinner.hidden = true;
      elements.journeyButton.disabled = false;
      elements.journeyResultButton.disabled = false;
      elements.journeyButton.textContent = elements.journeyResultButton.textContent = 'Xem hành trình của em';
    }
  }
}

// Hủy lượt đọc khi quay về; câu trả lời và danh tính của phiếu giữ nguyên.
function backFromJourney() {
  clearTimeout(state.journeyClock);if(!THUY_UI)state.journeyData=null;
  state.journeyDetailGeneration=(state.journeyDetailGeneration||0)+1;state.journeyDetailController?.abort();
  state.journeyGeneration = (state.journeyGeneration || 0) + 1;
  state.journeyController?.abort();
  state.journeyController = null;
  state.journeyLoading = false;
  elements.journeyButton.disabled = elements.journeyResultButton.disabled = false;
  elements.journeyButton.textContent = elements.journeyResultButton.textContent = 'Xem hành trình của em';
  showView(state.journeyReturnView);
  setNotice('Bạn có thể tiếp tục với Progress Log.');
}

async function openAssignment() {
  state.publicToken = readPublicToken();
  if (!state.publicToken) {
    location.replace(new URL('./student.html',location.href));
    return;
  }
  const trace=beginScreen('student','picker',entrySource(),true);
  try {
    setNotice('Đang mở phiếu…');
    let assignment;
    state.journeyOnly = false;
    try {
      const opening=window.progressLogOpeningRead;
      delete window.progressLogOpeningRead;
      const prefetched=opening?.publicToken===state.publicToken?await opening.request:null;
      if(opening?.publicToken===state.publicToken){
        trace?.request();
        if(prefetched)trace?.response(prefetched);
        else trace?.retry();
      }
      if(prefetched&&!prefetched.ok)throw Object.assign(new Error(prefetched.payload?.message||'Chưa mở được phiếu.'),{status:prefetched.status});
      const payload = prefetched?.payload?.ok?prefetched.payload:
        await apiRequest('/assignments/open', { trace, body: { publicToken: state.publicToken } });
      assignment = payload.assignment;
    } catch (error) {
      if (error.status !== 404) throw error;
      const payload = await apiRequest('/student/journey-context', {trace,
        body: { publicToken: state.publicToken }
      });
      assignment = payload.assignment;
      state.journeyOnly = true;
    }
    state.assignment = assignment;
    state.statusReadAt=Date.now();state.statusStale=state.statusDenied=false;
    const nextEntry=!config.DEMO_MODE&&config.THUY_PILOT_CLASS_IDS?.includes(String(assignment.class.id))&&pilotEntry(location.href,assignment.class.id);
    if(nextEntry){trace?.cancel();location.replace(nextEntry);return;}
    updateSubmissionWindow(assignment.submissionWindow);
    const courseCode = String(state.assignment.courseCode || '').trim();
    elements.brandLabel.textContent = /^\d{2,3}$/.test(courseCode)
      ? `Progress Log · Khóa ${courseCode}`
      : 'Progress Log · IZONE';
    elements.sessionLabel.textContent = `BUỔI ${state.assignment.sessionNumber}`;
    elements.assignmentTitle.textContent = contentTitle(state.assignment,state.assignment);
    elements.classLabel.textContent = state.assignment.class.name;
    renderRoster(assignment);
    installStudentMemory();
    if(config.DEMO_MODE&&config.DEMO_AUTO_STUDENT&&!state.journeyOnly&&assignment.roster.length){
      // Quyền giảng viên/run đã được boot kiểm; chỉ chọn người giả trong kho demo.
      state.selectedStudent=state.confirmedStudent=assignment.roster[0];elements.studentSelect.value=state.confirmedStudent.studentRef;
      await startAttempt();return;
    }
    const legacyDemo = ['DEMO-56', 'DEMO-67'].includes(courseCode);
    setNotice(state.journeyOnly
      ? 'Phiếu buổi này đã đóng. Chọn đúng tên để xem hành trình.'
      : config.DEMO_MODE
      ? 'Chọn một học viên mẫu để thử. Có thể làm lại bằng nút phía trên.'
      : legacyDemo
      ? 'Mỗi tên demo dùng để nộp một lượt. Nếu tên đã hoàn tất, hãy chọn tên demo khác.'
      : 'Chọn đúng tên để bắt đầu.');
    showView('identityView');trace?.ready();
    if(!state.journeyOnly)void loadWorksheetQuestionViews().catch(()=>{});
    if(courseIdentity)try{await applyCommonStudentMemory();}catch(error){setNotice('Chưa kiểm được người đã nhớ. Bạn vẫn có thể chọn tên. '+error.message,'error');}
  } catch (error) {
    trace?.fail(error);
    fail('Phiếu chưa sẵn sàng', error.message);
  }
}

let worksheetQuestionViews, worksheetQuestionViewsPromise;
function loadWorksheetQuestionViews() {
  if (!worksheetQuestionViewsPromise) {
    worksheetQuestionViewsPromise = import('/izone-ai-team-pages/progress-log/releases/a1f24eaebb160776/progress-log/worksheet-question-views.js')
      .then(views => { worksheetQuestionViews = views; })
      .catch(error => {
        worksheetQuestionViewsPromise = null;
        throw error;
      });
  }
  return worksheetQuestionViewsPromise;
}

async function startAttempt({selection=null,pinned=false}={}) {
  let trace;
  try {
    if (!state.confirmedStudent || state.startingAttempt || state.journeyOnly) return;
    state.startingAttempt = true;
    const chosenStudent=state.confirmedStudent;
    if(THUY_UI&&new URLSearchParams(location.hash.slice(1)).get('view')==='learn'
      &&!assignmentAllowsEntry(state.assignment,state.assignment,{studentRef:chosenStudent.studentRef,classId:state.assignment.class.id})){
      await openIntegratedJourney('confirmView');setNotice('Phiếu hoặc phần đầu hiện đã đóng. Em có thể thử lại sau.');return;
    }
    const identityContext=courseIdentity&&!pinned?(selection?courseIdentity.automaticContext(selection):courseIdentity.prepare(chosenStudent.studentRef,'')):null;
    trace=beginScreen('student','worksheet',state.retryingEntry?'retry':selection||pinned?'restore':
      entrySource()==='journey'?'journey':'direct');
    if(state.retryingEntry)trace?.retry();
    state.retryingEntry=false;
    elements.confirmButton.disabled = true;
    elements.backToNamesButton.disabled = true;
    setNotice('Đang mở phần ghi nhận…');
    // Retry a failed prefetch before creating an attempt. No student-specific data is prefetched.
    try {
      await loadWorksheetQuestionViews();
    } catch {
      throw new Error('Chưa tải được phần làm bài. Kiểm tra kết nối và thử lại.');
    }
    if (state.confirmedStudent !== chosenStudent) return;
    let newAttempt=false;
    if(THUY_UI&&!config.DEMO_MODE){
      // Đọc bài đã nộp trên thiết bị khác trước; đường đọc này không tạo lượt hay điểm danh.
      const body={publicToken:state.publicToken,studentRef:chosenStudent.studentRef,
        identityConfirmed:true,sessionNumber:state.assignment.sessionNumber};
      let previous,prior;
      try{
        const result=await apiRequest('/student/submission-status',{trace,body,signal:AbortSignal.timeout(15000)});
        prior=result.status;
        if(prior?.assignmentId!==state.assignment.assignmentId||prior.studentRef!==chosenStudent.studentRef
          ||String(prior.classId)!==String(state.assignment.class.id)||prior.sessionNumber!==body.sessionNumber
          ||typeof prior.submitted!=='boolean')throw Error('Chưa kiểm được lượt nộp đúng người, lớp và buổi.');
        newAttempt=!prior.submitted&&prior.active===false;
      }catch(error){if(!unsupportedRead(error))throw error;}
      if(!prior||prior.submitted){
        try{previous=await apiRequest('/student/course-session-detail',{trace,body});}
        catch(error){if(prior||error.code!=='JOURNEY_SUBMISSION_NOT_READY')throw error;}
        if(prior&&!previous?.detail?.submissionId)throw Error('Chưa đọc được bài đã nộp. Hãy thử lại.');
      }
      if(state.confirmedStudent!==chosenStudent)return;
      const detail=previous?.detail;
      if(detail?.submissionId){
        if((detail.assignmentId&&detail.assignmentId!==state.assignment.assignmentId)||detail.student.studentRef!==chosenStudent.studentRef||String(detail.classId)!==String(state.assignment.class.id)
          ||detail.sessionNumber!==state.assignment.sessionNumber)throw Error('Bài đã nộp chưa khớp người, lớp và buổi.');
        ({renderSessionReview}=await import('/izone-ai-team-pages/progress-log/releases/a1f24eaebb160776/progress-log/session-review.js'));
        if(state.confirmedStudent!==chosenStudent)return;
        state.thuyReadOnly=detail;state.responses=detail.responses||{};state.checkpointSubmissions=new Map();
        if(courseIdentity){if(!pinned)await courseIdentity.commit(identityContext,{automatic:Boolean(selection),remember:elements.rememberStudent.checked&&officialStudent(chosenStudent)});courseIdentity.pin(chosenStudent.studentRef);stampProgressStudent();}
        elements.studentNameLabel.textContent=chosenStudent.name;elements.formContextLabel.textContent=state.assignment.class.name+' · Buổi '+state.assignment.sessionNumber;
        state.confirmedStudent=null;renderCheckpoint();showView('formView');trace?.ready();setSaveState('Bài đã nộp · Chỉ đọc','saved');setNotice('Đã mở lại bài đã nộp. Không tạo lượt làm mới.');return;
      }
    }
    let remembered = readSubmittedAttempt(chosenStudent.studentRef);
    const pendingFinal=finalReceipt.pending(finalKey(chosenStudent.studentRef));
    let recovered;
    if(!remembered&&pendingFinal){
      try{
        recovered=await finalReceipt.read(pendingFinal.token);
        remembered={attemptToken:pendingFinal.token,identity:{studentRef:chosenStudent.studentRef,
          studentName:chosenStudent.name,classId:state.assignment.class.id,className:state.assignment.class.name,
          sessionNumber:state.assignment.sessionNumber}};
      }catch(error){if(error.code!=='RESULT_NOT_READY')throw error;}
      if(state.confirmedStudent!==chosenStudent)return;
    }
    const savedOutcome = remembered ? recovered || await apiRequest('/attempts/result', {trace,
      body: { attemptToken: remembered.attemptToken }, signal: AbortSignal.timeout(15000)
    }) : null;
    if (remembered && !hasFinalReceipt(savedOutcome)) throw new Error('Chưa đọc lại được bài đã nộp. Hãy thử lại.');
    const openInput={
        publicToken:state.publicToken,studentRef:state.confirmedStudent.studentRef,clientIdempotencyKey:crypto.randomUUID(),identityConfirmed:true
    };
    const payload = remembered ? { attempt: remembered } : newAttempt&&!pendingFinal
      ?await apiRequest('/attempts/start',{trace,body:openInput})
      :await apiRequest('/attempts/resume',{trace,body:openInput}).catch(error=>{
      if(error.status!==404||pendingFinal)throw error;return apiRequest('/attempts/start',{trace,body:openInput});
    });
    if(state.confirmedStudent!==chosenStudent)return;
    if(selection&&courseIdentity&&!courseIdentity.isCurrent(selection))throw new Error('Người đã nhớ vừa đổi. Phiếu chưa nhận phản hồi cũ; hãy chọn lại tên.');
    const opened=payload.attempt;
    if(courseIdentity&&(opened?.identity?.studentRef!==chosenStudent.studentRef
      ||String(opened.identity.classId)!==String(state.assignment.class.id||state.assignment.class.classId)
      ||Number(opened.identity.sessionNumber)!==Number(state.assignment.sessionNumber)
      ||(opened.assignmentId&&opened.assignmentId!==state.assignment.assignmentId)))throw new Error('Phiên trả về chưa khớp người, lớp và buổi. Phiếu cũ được giữ.');
    state.attempt = opened;
    if(courseIdentity){
      if(!pinned)await courseIdentity.commit(identityContext,{automatic:Boolean(selection),remember:elements.rememberStudent.checked&&officialStudent(chosenStudent)})
        .then(result=>{if(!['ok','empty'].includes(result.status))setNotice('Phiếu mở đúng người; trình duyệt chưa nhớ được cho bài khác.');}).catch(()=>{});
      courseIdentity.pin(chosenStudent.studentRef);stampProgressStudent();
    }
    state.checkpointSubmissions = new Map(
      (state.attempt.checkpointSubmissions || []).map(item => [item.blockId, item])
    );
    state.draftServerBase = opened.draft || {};
    state.baseRevision = opened.draft || opened.draftRevision === 0 ? opened.draftRevision : null;
    state.pendingDraft = null;
    state.partialVersion = state.rejectedVersion = -1;
    state.verifyScore = false;
    state.draftNotice = '';
    state.draftConflict = false;
    state.appliedDraftRecoveryId = null;
    state.unsavedComparison=null;
    state.tabReview=null;
    state.draftRecovery = THUY_UI && !remembered && draftStorageKey() && crypto.subtle
      ? await openDraftRecovery({key:draftStorageKey(),definitionHash:state.assignment.definitionHash,attemptToken:opened.attemptToken}).catch(()=>null)
      : null;
    if (!THUY_UI && !remembered && draftStorageKey() && crypto.subtle)
      state.tabReview=await openDraftRecovery({key:draftStorageKey(),definitionHash:state.assignment.definitionHash,attemptToken:opened.attemptToken,tabOnly:true}).catch(()=>null);
    state.attemptMarker=state.draftRecovery?.marker||state.tabReview?.marker||(!remembered&&crypto.subtle?
      await draftMarker(opened.attemptToken).catch(()=>null):null);
    if(state.attempt!==opened||state.confirmedStudent!==chosenStudent||state.selectedStudent?.studentRef!==chosenStudent.studentRef)throw Error('Phiếu đã đổi. Hãy mở lại đúng người.');
    state.responses = !remembered && readLocalDraft(state.attempt.draftRevision) || structuredClone(state.draftServerBase);
    refreshDraftRecovery();
    state.changeVersion = state.pendingDraft || !sameResponses(state.responses,state.draftServerBase) ? 1 : 0;
    state.savedVersion = 0;
    elements.studentNameLabel.textContent = state.attempt.identity.studentName;
    elements.formContextLabel.textContent = state.attempt.identity.className+' · '+sessionHeading({sessionNumber:state.attempt.identity.sessionNumber},state.assignment);
    setSaveState(state.attempt.draftRevision ? 'Đã khôi phục bản lưu' : 'Chưa có thay đổi', state.attempt.draftRevision ? 'saved' : '');
    setNotice('');
    state.checkpointIndex = 0;
    const eligible = officialStudent(state.confirmedStudent) && allowedGroup(studentMemory.group || {}, config.STUDENT_MEMORY);
    if (!courseIdentity && studentMemory.enabled && !writeMemory(studentMemory.storage, studentMemory.key,
      elements.rememberStudent.checked && eligible ? state.confirmedStudent.studentRef : '')) {
      setNotice('Đã mở phiếu, nhưng trình duyệt chưa lưu được lựa chọn. Lần sau bạn có thể cần chọn lại.', 'error');
    }
    state.confirmedStudent = null;
    renderCheckpoint();
    showView('formView');trace?.ready();
    if(state.changeVersion)scheduleSave();
    // Khôi phục bài đã chốt bằng đường đọc; không gửi lại checkpoint hoặc điểm danh.
    if (savedOutcome) {
      showSubmittedOutcome(savedOutcome);
    } else if (allBlocks().every(block => state.checkpointSubmissions.has(block.blockId))) {
      const scope=finalScope();
      try {
        const saved = await apiRequest('/attempts/result', { body: { attemptToken: state.attempt.attemptToken } });
        if(!scope.current())return;
        if (hasFinalReceipt(saved)) showSubmittedOutcome(saved);
      } catch (error) {
        if(!scope.current())return;
        if(THUY_UI&&error.code==='RESULT_NOT_READY')await completeThuyForm();
        else if (error.code !== 'RESULT_NOT_READY') setNotice(error.message, 'error');
      }
    }
  } catch (error) {
    state.retryingEntry=true;trace?.fail(error);
    setNotice(error.message, 'error');
    if(courseIdentity&&state.confirmedStudent&&!state.attempt)showView('confirmView');
    elements.confirmButton.disabled = false;
    elements.backToNamesButton.disabled = false;
  } finally {
    trace?.cancel();
    state.startingAttempt = false;
    studentMemory.busy = Boolean(state.confirmedStudent && !state.attempt);
    syncStudentMemoryControls();
  }
}

// Nhận bài và biên nhận đã được máy chủ chốt; chữa phần cuối bằng renderer hiện có.
// Điểm danh đã ghi nhận trước màn chữa; nút tiếp theo chỉ đổi màn, không nộp lần nữa.
function showSubmittedOutcome(payload) {
  state.reviewDialog?.close();
  state.submissionPayload = payload;
  Object.assign(state.responses,payload.result?.responses||{});
  rememberSubmittedAttempt();
  finalReceipt.forget(finalKey(state.attempt.identity.studentRef),state.attempt.attemptToken);
  state.submitting = false;
  clearSaveTimers();
  clearLocalDraft();
  if (payload.submissionWindow) updateSubmissionWindow(payload.submissionWindow);
  if(THUY_UI){
    for(const item of payload.result?.items||[])state.responses[item.itemVersionId]=item.rawAnswer;
    setSaveState('Đã nộp phiếu','saved');renderCheckpoint();showView('formView');setNotice('Đã nhận đủ các phần. Bạn có thể xem lại bài làm.');return;
  }
  const block = allBlocks().at(-1);
  const result = payload.result;
  const items = (result?.items || []).filter(item => block?.items.some(question => question.itemVersionId === item.itemVersionId));
  if (result?.answerRelease !== 'released' || !items.some(item => item.maxScore > 0 && item.expectedAnswer != null)) {
    showSubmissionReceipt(payload);
    return;
  }
  for (const item of result.items) state.responses[item.itemVersionId] = item.rawAnswer;
  state.checkpointSubmissions.set(block.blockId, {
    ...state.checkpointSubmissions.get(block.blockId), blockId: block.blockId, result: { ...result, items }
  });
  state.checkpointIndex = allBlocks().length - 1;
  setSaveState('Đã nộp phiếu', 'saved');
  renderCheckpoint();
  showView('formView');
  const isDemo = config.DEMO_MODE || ['DEMO-56', 'DEMO-67'].includes(state.assignment.courseCode);
  setNotice((isDemo ? 'Bản dùng thử đã nhận phiếu. Không ghi điểm danh lớp thật.'
    : 'Đã nhận phiếu trong Progress Log.')
    + ' Xem đúng/sai rồi bấm “Xem xác nhận điểm danh”.');
}

function showSubmissionReceipt(payload) {
  clearLocalDraft();
  const receipt = payload.receipt;
  if (payload.submissionWindow) updateSubmissionWindow(payload.submissionWindow);
  const isDemo = config.DEMO_MODE || ['DEMO-56', 'DEMO-67'].includes(state.assignment.courseCode);
  elements.resultTitle.textContent = isDemo
    ? 'Bản dùng thử đã nhận phiếu. Không ghi điểm danh lớp thật.' : receipt.message;
  elements.attendanceResult.textContent = isDemo ? 'Chỉ ghi nhận trong bản dùng thử'
    : receipt.attendanceStatus==="makeup_exempt" ? "Phiếu giao bù · Giữ nguyên chuyên cần và điểm danh Portal"
    : ['self_confirmed', 'teacher_confirmed'].includes(receipt.attendanceStatus)
      ? 'Đã ghi nhận tham gia; xem trạng thái Portal ở giảng viên' : 'Giữ theo trạng thái giảng viên xác nhận';
  elements.completenessResult.textContent = receipt.completeness === 'complete' ? 'Đã nộp phiếu · đủ câu trả lời' : 'Đã nộp phiếu · còn mục chưa trả lời đủ';
  renderFinalFeedback(payload.result);
  setNotice('Đã nhận phiếu. Bạn có thể đóng trang này.');
  showView('resultView');
}

async function submitForm(event) {
  event.preventDefault();
  if (state.submissionPayload) {
    showSubmissionReceipt(state.submissionPayload);
    return;
  }
  if (!windowCanSubmit(observedWindow, performance.now())) {
    setNotice('Phiếu đã khóa nhận bài. Câu trả lời đang làm vẫn được giữ lại.', 'error');
    return;
  }
  if (!validateCurrentBlock() || state.submitting) return;
  const scope=finalScope();
  if(!scope.current())return;
  state.submitting = true;
  elements.submitButton.disabled = true;
  setNotice('Đang nộp phiếu…');
  clearSaveTimers();
  try {
    if (!state.checkpointSubmissions.has(currentBlock().blockId)) {
      await submitCurrentCheckpoint();
    }
    await flushDraft();
    if (focusInvalidScore() || state.savedVersion !== state.changeVersion) throw Error('Hãy kiểm tra các câu chưa lưu.');
    const payload=await scope.send();
    if(scope.current()&&payload)showSubmittedOutcome(payload);
  } catch (error) {
    if(!scope.current())return;
    state.submitting = false;
    elements.submitButton.disabled = false;
    if (error.code === 'ASSIGNMENT_CLOSED') {
      updateSubmissionWindow({ ...observedWindow, canSubmit: false, reason: 'assignment_closed' });
    }
    setNotice(`${error.message} ${participationNotice() || 'Chưa có xác nhận điểm danh.'}`, 'error');
    if (state.checkpointSubmissions.has(currentBlock().blockId)) renderCheckpoint();
  }
}

elements.studentSelect.addEventListener('change', () => {
  if (studentMemory.busy) return;
  courseIdentity?.invalidate();state.automaticSelection=null;
  state.selectedStudent = state.assignment.roster.find(student => student.studentRef === elements.studentSelect.value) || null;
  elements.chooseStudentButton.disabled = !state.selectedStudent;
  memoryStatus('');
  syncStudentMemoryControls();
});

elements.chooseStudentButton.addEventListener('click', () => {
  if (!state.selectedStudent) return;
  state.confirmedStudent = state.selectedStudent;
  studentMemory.busy = true;
  elements.confirmName.textContent = displayStudent(state.confirmedStudent);
  elements.confirmContext.textContent = state.assignment.class.name+" · "+sessionHeading(state.assignment,state.assignment);
  elements.confirmButton.disabled = false;
  elements.confirmButton.hidden = state.journeyOnly&&!THUY_UI;
  setNotice('Kiểm tra kỹ trước khi xác nhận.');
  showView('confirmView');
});

elements.backToNamesButton.addEventListener('click', () => {
  if (elements.backToNamesButton.disabled) return;
  state.confirmedStudent = null;
  state.startingAttempt = false;
  studentMemory.busy = false;
  showView('identityView');
  syncStudentMemoryControls();
});
elements.confirmButton.addEventListener('click', () => void (THUY_UI&&(state.journeyOnly||!windowCanSubmit(observedWindow,performance.now()))?openDashboardOnly():startAttempt()));
elements.journeyButton.addEventListener('click', () => void openIntegratedJourney('confirmView'));
elements.journeyResultButton.addEventListener('click', () => void openIntegratedJourney('resultView'));
elements.journeyBackButton.addEventListener('click', backFromJourney);
elements.journeyLoadingBackButton.addEventListener('click', backFromJourney);
elements.journeyRetryButton.addEventListener('click', () => void openIntegratedJourney(state.journeyReturnView,'retry'));
elements.previousButton.addEventListener('click', () => {
  state.checkpointIndex = Math.max(0, state.checkpointIndex - 1);
  setNotice('');
  renderCheckpoint();
});
elements.nextButton.addEventListener('click', () => void continueToNextCheckpoint());
elements.reflectionForm.addEventListener('submit', event => void submitForm(event));
window.addEventListener('resize', () => {
  for (const control of elements.questionList.querySelectorAll('.sentence-blank')) resizeSentenceBlank(control);
});
elements.retryButton.addEventListener('click', () => void openAssignment());
const retryDraftButton = document.querySelector('#thuyRetrySave');
const recoveryAnchor=retryDraftButton || elements.saveState;
const draftRecoveryButton = recoveryAnchor && document.createElement('button');
if (draftRecoveryButton) {
  draftRecoveryButton.type = 'button';
  draftRecoveryButton.className = 'button';
  draftRecoveryButton.textContent = 'Xem phần chưa lưu trên máy này';
  draftRecoveryButton.hidden = true;
  recoveryAnchor.after(draftRecoveryButton);
  draftRecoveryButton.addEventListener('click',()=>void showDraftRecovery());
  retryDraftButton?.addEventListener('click',()=>{
    if (state.draftConflict) return void showDraftRecovery();
    if (state.rejectedVersion === state.changeVersion) return setNotice(state.draftNotice || 'Hãy sửa câu chưa hợp lệ.','error');
    void flushDraft();
  });
}
document.querySelector('#thuyLessonNav')?.addEventListener('click',()=>{
  const destination=state.attempt||state.thuyReadOnly||state.dashboardKey&&state.confirmedStudent?'formView':state.confirmedStudent?'confirmView':'identityView';
  if(!elements.journeyView.hidden||!elements.journeyLoadingView.hidden||!elements.journeyDetailView.hidden){state.journeyReturnView=destination;backFromJourney();}
  else showView(destination);
});
document.querySelector('#thuyJourneyNav')?.addEventListener('click',()=>{
  if(!state.selectedStudent&&!state.attempt&&!state.thuyReadOnly){setNotice('Chọn đúng tên để xem kết quả học tập.');return;}
  void openIntegratedJourney(state.attempt||state.thuyReadOnly?'formView':'confirmView');
});
window.progressLogUpdateGuard=()=>!state.submitting&&(state.submissionPayload||state.savedVersion===state.changeVersion)
  &&(!elements.journeyView.hidden||!elements.resultView.hidden)&&!document.querySelector('dialog[open]')&&!getSelection()?.toString();
if(THUY_UI){
 const brand=document.querySelector('.topbar .brand');brand.tabIndex=0;brand.setAttribute('role','button');brand.setAttribute('aria-label','Về trang chủ Progress Log');
 const back=document.createElement('button');back.type='button';back.className='button thuy-lesson-home';back.textContent='← Progress log';elements.formView.prepend(back);
 const home=async()=>{
  if(state.submitting)return;
  if(!state.selectedStudent&&!state.attempt&&!state.thuyReadOnly)return;
  if(state.attempt){if(!storeLocalDraft())return;await flushDraft();if(state.savedVersion!==state.changeVersion){setNotice('Chưa lưu xong. Nội dung vẫn được giữ; hãy thử lưu lại.','error');return;}}
  void openIntegratedJourney(state.attempt||state.thuyReadOnly?'formView':'confirmView');
 };
 back.addEventListener('click',()=>void home());brand.addEventListener('click',()=>void home());brand.addEventListener('keydown',event=>{if(['Enter',' '].includes(event.key)){event.preventDefault();void home();}});
 window.progressLogUpdateGuard=()=>!state.submitting&&state.savedVersion===state.changeVersion&&elements.journeyView.hidden===false&&!document.querySelector('dialog[open]')&&!getSelection()?.toString();
}
window.addEventListener('pagehide', () => {
  storeLocalDraft();
  clearSaveTimers();
});
window.addEventListener('pageshow',event=>{if(event.persisted&&progressPinWasLoggedOut()){clearSaveTimers();location.replace(new URL('./student.html',location.href));}});

const commentPaints=new WeakMap();
function refreshVisibleComment(root,note){
  if(!root)return;const signature=JSON.stringify(note||null);if(commentPaints.get(root)===signature)return;
  commentPaints.set(root,signature);root.querySelectorAll('[data-session-comment]').forEach(box=>box.remove());const panel=commentPanel(note);if(panel)root.append(panel);
}
commentPoller=createCommentPoller({request:apiRequest,context:()=>{
  if(config.DEMO_MODE)return null;
  if(THUY_UI&&studentDashboard&&state.journeyData?.version&&!state.journeyData.commentsStatus&&
    state.journeyData.student?.studentRef===dashboardStudent()&&(!elements.formView.hidden||!elements.journeyView.hidden))return null;
  if(THUY_UI&&!elements.formView.hidden){
    if(state.attempt?.attemptToken)return {attemptToken:state.attempt.attemptToken};
    if(state.thuyReadOnly)return {publicToken:state.publicToken,studentRef:state.thuyReadOnly.student.studentRef,identityConfirmed:true};
    if(state.confirmedStudent)return {publicToken:state.publicToken,studentRef:state.confirmedStudent.studentRef,identityConfirmed:true};
  }
  if(!elements.resultView.hidden&&state.attempt?.attemptToken)return {attemptToken:state.attempt.attemptToken};
  if((!elements.journeyView.hidden||!elements.journeyDetailView.hidden)&&state.journeyData)
    return {publicToken:state.publicToken,studentRef:state.journeyData.student.studentRef,identityConfirmed:true};
  return null;
},onData:applyStudentComments});
function applyStudentComments(data,context){
  const person=context.studentRef||state.attempt?.identity?.studentRef;
  if(data.studentRef!==person||String(data.classId)!==String(state.assignment?.class.id))return;
  const byNumber=new Map(data.comments.map(note=>[note.sessionNumber,note]));
  if(THUY_UI){state.thuyComments=data.comments;
    refreshVisibleComment(state.thuyReadOnly?elements.questionList:document.querySelector('#thuyComments'),byNumber.get(state.assignment.sessionNumber));}
  if(state.journeyData?.student.studentRef===person){state.journeyData.sessions=state.journeyData.sessions.map(session=>({...session,sessionComment:byNumber.get(session.sessionNumber)||null}));
    if(THUY_UI&&state.thuyStudentCourse?.people[0]?.studentRef===person){
      for(const session of state.thuyStudentCourse.sessions){const student=session.students[0],note=byNumber.get(session.number);student.publishedFeedback=note?.visibility==='visible'?note.noteText:'';}
      const root=elements.journeyView.querySelector('#thuyStudentSkills');if(root&&!elements.journeyView.hidden)thuySkills.renderPersonSkills(root,state.thuyStudentCourse,state.thuyStudentCourse.people[0],{history:false,studentView:true,
        writingResultUrl:(result,task)=>writingResultLink(result,task,{publicToken:state.publicToken,studentRef:person})});
    }
    renderDashboardViews();}
  if(!elements.journeyDetailView.hidden)refreshVisibleComment(elements.journeyDetailContent,byNumber.get(state.journeyDetailSession?.sessionNumber));
  refreshVisibleComment(elements.resultView,byNumber.get(state.assignment.sessionNumber));
}
bindDialogDismiss(elements.journeySummaryDialog);
void openAssignment().finally(()=>document.body.classList.remove('progress-starting'));

elements.journeyDetailBackButton.addEventListener('click',backToJourneyList);
elements.journeyDetailRetryButton.addEventListener('click',()=>void openStudentJourneyDetail(state.journeyDetailSession,'retry'));
document.addEventListener('keydown',event=>{if(event.key==='Escape'&&!elements.journeyDetailView.hidden)backToJourneyList();});
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&state.journeyData&&!elements.journeyView.hidden)renderIntegratedJourney(state.journeyData);});

elements.journeySummaryButton.addEventListener('click',()=>{
  const table=document.createElement('table'),head=document.createElement('tr');
  for(const label of ['Buổi học','Tình trạng','Đúng','Sai'])head.append(journeyText('th',label));
  const thead=document.createElement('thead');thead.append(head);table.append(thead);const body=document.createElement('tbody');
  for(const session of state.journeyData.sessions.filter(s=>s.assignmentId)){
    const row=document.createElement('tr'),name=document.createElement('td');
    if(['complete','incomplete'].includes(session.completeness)){const button=journeyText('button',sessionHeading(session,session),'button text-button');button.type='button';button.addEventListener('click',()=>{elements.journeySummaryDialog.close();void openStudentJourneyDetail(session);});name.append(button);}
    else name.textContent=sessionHeading(session,session);
    row.append(name,journeyText('td',session.completeness==='complete'?'Đã nộp đủ câu':session.completeness==='incomplete'?'Đã nộp · còn câu trống':'Chưa nộp phiếu cuối'),journeyText('td',session.quizSummary?.graded?session.quizSummary.correct:'—'),journeyText('td',session.quizSummary?.graded?session.quizSummary.incorrect:'—'));body.append(row);
  }
  table.append(body);elements.journeySummaryContent.replaceChildren(table);elements.journeySummaryDialog.showModal();
});
