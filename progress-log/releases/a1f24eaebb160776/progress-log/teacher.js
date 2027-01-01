import {groups,breakdown} from '/izone-ai-team-pages/progress-log/releases/a1f24eaebb160776/progress-log/answer-policy.js';
import {beginScreen} from '/izone-ai-team-pages/progress-log/releases/a1f24eaebb160776/progress-log/screen-timings.js';
const loadClassAnalyticsView=()=>import('/izone-ai-team-pages/progress-log/releases/a1f24eaebb160776/progress-log/class-analytics-view.js');
import {commentPanel,bindDialogDismiss} from '/izone-ai-team-pages/progress-log/releases/a1f24eaebb160776/progress-log/session-comments.js';
import {hasLocalCommentDraft,commentEditor,journeyLinkManager,openStudentJourney,clearCommentDrafts} from '/izone-ai-team-pages/progress-log/releases/a1f24eaebb160776/progress-log/teacher-session-comments.js';
import {contentTitle,sessionHeading} from '/izone-ai-team-pages/progress-log/releases/a1f24eaebb160776/progress-log/session-presentation.js';
import {createTeacherLiveUpdates,paintConnection} from '/izone-ai-team-pages/progress-log/releases/a1f24eaebb160776/progress-log/teacher-live-updates.js';
import {createDraftDisplayTimings} from '/izone-ai-team-pages/progress-log/releases/a1f24eaebb160776/progress-log/teacher-draft-display-timings.js';
import {writingResultLink} from '/izone-ai-team-pages/progress-log/releases/a1f24eaebb160776/progress-log/student-test-results.js';
import {readLearningResponse} from '/izone-ai-team-pages/progress-log/releases/a1f24eaebb160776/progress-log/api-response.js';
import {answerOptionLabel} from '/izone-ai-team-pages/progress-log/releases/a1f24eaebb160776/progress-log/answer-option-label.js';
import {renderTeacherClassPortal} from '/izone-ai-team-pages/progress-log/releases/a1f24eaebb160776/progress-log/teacher-class-portal.js';
import {observeSubmissionWindow, submissionWindowMessage, windowCanSubmit} from '/izone-ai-team-pages/progress-log/releases/a1f24eaebb160776/progress-log/submission-window.js';
/*
 * Dữ liệu nhận vào: phiên đăng nhập ứng dụng, lớp được phân quyền và thư viện câu hỏi từ backend.
 * Xử lý: giảng viên chọn 2–3 câu, gán checkpoint, phát hành form bất biến và xem trạng thái nộp/điểm danh.
 * Kết quả: một link lớp để gửi cho học viên; mọi override điểm danh có lý do và operation ID riêng.
 * Khi lỗi: giao diện giữ dữ liệu đang chọn, không giả vờ đã lưu và hiện thông báo để thử lại.
 */
import { createTeacherLoginPreference } from '/izone-ai-team-pages/progress-log/releases/a1f24eaebb160776/shared/teacher-login-preference.js';
import { createTeacherAuthState } from '/izone-ai-team-pages/progress-log/releases/a1f24eaebb160776/shared/teacher-auth-state.js';
import { createTeacherSessionClient, teacherSessionRequestOptions } from '/izone-ai-team-pages/progress-log/releases/a1f24eaebb160776/shared/teacher-session-client.js';
// Keep the review and statistics graph off the initial list of classes.
let overviewViews;
async function loadOverviewViews(){
  return overviewViews??=await import('/izone-ai-team-pages/progress-log/releases/a1f24eaebb160776/progress-log/teacher-course-overview.js');
}
// The form editor and its dependencies are loaded only when its panel is requested.
import {resolveTeacherAssignment} from '/izone-ai-team-pages/progress-log/releases/a1f24eaebb160776/progress-log/teacher-entry-context.js';
import {renderSpeakingRoster} from '/izone-ai-team-pages/progress-log/releases/a1f24eaebb160776/progress-log/thuy-live/speaking-results.js';
import {renderThuyRoster,showThuyDetail,mountThuyTeacherLayout} from '/izone-ai-team-pages/progress-log/releases/a1f24eaebb160776/progress-log/thuy-live/teacher-view.js';
import {keywordSelection} from '/izone-ai-team-pages/progress-log/releases/a1f24eaebb160776/progress-log/thuy-live/keyword-selection.js';
import {clearThuyAnalytics,refreshThuyResponses,renderThuyAnalytics} from '/izone-ai-team-pages/progress-log/releases/a1f24eaebb160776/progress-log/thuy-live/question-analytics.js';
import {legacyFeedbackForView} from '/izone-ai-team-pages/progress-log/releases/a1f24eaebb160776/progress-log/thuy-live/feedback-policy.js';
import {mountAssignmentManagement} from '/izone-ai-team-pages/progress-log/releases/a1f24eaebb160776/progress-log/thuy-live/assignment-management.js';
import {COPY_STUDENT_LINK_LABEL,decorateCopyStudentLinkButton,studentAssignmentLink} from '/izone-ai-team-pages/progress-log/releases/a1f24eaebb160776/progress-log/student-assignment-link.js';
import {applyCalendarToJourney,renderPortalCalendar,watchPortalCalendar} from '/izone-ai-team-pages/progress-log/releases/a1f24eaebb160776/progress-log/portal-calendar.js';

const config = window.PROGRESS_LOG_CONFIG || {};
// Link chung luôn dùng preset đã duyệt; giữ tham số cũ chỉ cho đường tương thích được chỉ định rõ.
const THUY_UI=new URLSearchParams(location.search).get('presentation')!=='legacy';
let thuySkills;
const loadCourseSkills=()=>import('/izone-ai-team-pages/progress-log/releases/a1f24eaebb160776/progress-log/thuy-live/course-skills.js');
if(THUY_UI)document.body.classList.add('thuy-live','thuy-teacher');
const sessionClient = createTeacherSessionClient({
  apiBaseUrl: config.API_BASE_URL,
  sessionPath: '/api/auth/session', sharedProduct: 'mapping'
});
const loginPreference = createTeacherLoginPreference(() => window.localStorage);
const state = {
  authenticated: false,
  authGeneration: 0,
  reviewer: null,
  classes: [],
  assignments: [],
  library: [],
  dashboard: null,
  liveByStudent: new Map(),
  dashboardGeneration: 0,
  dashboardLoading: 0,
  liveLoadingFor: '',
  overview: null,
  overviewGeneration: 0,
  overviewController: null,
  analyticsGeneration: 0,
  detailGeneration: 0,
  detailController: null,
  detailTarget: null,
  journeyPlan: null,
  journeyPlanAssignmentId: '',
  journeyPlanGeneration: 0,
  journeyPlanDirty: false,
  journeyPlanDrafts:new Map(),
  journeyPlanConflict:null,
  journeyPlanDateDraft: new Map(),
  journeyTestSourceDraft: new Map(),
  journeyErpSchedule: null,
  journeyErpScheduleAssignmentId: '',
  journeyErpScheduleGeneration: 0,
  journeyTestSources: null,
  journeyTestSourcesAssignmentId: '',
  journeyTestSourcesGeneration: 0,
  attendanceContext: null,
  pendingAttendance: new Map(),
  attendanceOperationId: null,
  reportStudent: null,
  studentJourneyLink: '',
  draftStudent: null,
  draftJourneyLink: '',
  feedbackOperationId: null
};

const elements = Object.fromEntries([
  'teacherName', 'teacherNotice', 'teacherAccessView', 'googleSignInButton', 'rememberTeacherLogin', 'teacherWorkspace', 'teacherLogoutButton',
  'createTab', 'dashboardTab', 'createPanel', 'dashboardPanel', 'publishForm', 'teacherClassSelect',
  'overviewTab', 'overviewPanel', 'overviewClassSelect', 'overviewFilter', 'overviewStatus', 'courseOverview', 'courseAnalytics', 'courseAnalyticsStatus',
  'refreshOverviewButton', 'openClassOverviewButton', 'questionAnalyticsStatus', 'questionAnalytics',
  'scoresTab', 'insightTab', 'scoresPanel', 'insightPanel',
  'journeyDetailDialog', 'journeyDetailStatus', 'journeyDetailContent', 'retryJourneyDetailButton',
  'journeyPlanSection', 'overviewPlanHost', 'dashboardPlanHost',
  'sessionNumber', 'formTitle', 'skillFilter', 'questionLibrary', 'publishButton', 'publishResult', 'rosterCount',
  'studentLink', 'copyLinkButton', 'assignmentSelect', 'dashboardTitle', 'refreshDashboardButton',
  'journeyPlanForm', 'journeyPlanConflict', 'journeyPlanTotal', 'journeyPlanTests', 'journeyPlanDates', 'journeyPlanStatus', 'saveJourneyPlanButton', 'reloadJourneyPlanButton',
  'loadJourneyErpScheduleButton', 'journeyErpScheduleStatus', 'journeyPlanDatesDetails',
  'loadJourneyTestSourcesButton', 'journeyTestSourcesStatus', 'journeyPlanTestSources',
  'previewStudentButton', 'openStudentFormButton', 'copyCurrentLinkButton', 'liveUpdatedAt',
  'blockControls', 'classInsights', 'dashboardSummary', 'studentList', 'attendanceDialog', 'attendanceForm', 'attendanceStudentName',
  'attendanceStatus', 'attendanceReason', 'attendanceSyncHint', 'saveAttendanceButton', 'reportDialog', 'reportStudentName',
  'reportScope', 'reportSystemContent', 'reportHumanNote', 'saveTeacherNoteButton', 'reportDeliveryStatus',
  'markReportDeliveredButton', 'copyStudentJourneyLinkButton', 'studentJourneyLinkStatus',
  'draftDialog', 'draftStudentName', 'draftStatus', 'draftAnswers',
  'draftSpeakingFeedback', 'draftFeedbackStatus', 'sendDraftFeedbackButton',
  'draftJourneyLinkStatus', 'copyDraftJourneyLinkButton'
].map(id => [id, document.getElementById(id)]));
const authView = createTeacherAuthState({panel:elements.teacherAccessView,notice:elements.teacherNotice,badge:elements.teacherName,retry:initializeAuthentication});

elements.attendanceDialog.addEventListener('close',()=>{if(!elements.attendanceDialog.open)state.attendanceContext=null;});
const classPortal=document.createElement('section');classPortal.id='teacherClassPortal';classPortal.hidden=true;elements.teacherWorkspace.prepend(classPortal);
const thuyLayout=THUY_UI?mountThuyTeacherLayout(elements,{onMode:showThuyMode,onResultTab:refreshThuyResults,onHome:()=>{
  if(state.activePanel==='create'&&['dashboard','overview'].includes(state.classPanel))switchPanel(state.classPanel,{returning:true});else showClassPortal();
},onClass:classId=>{
  selectThuyClass(classId);
  if (!elements.overviewPanel.hidden) {
    void loadCourseOverview();
    void loadJourneyPlan();
  } else void loadDashboard();
}}):null;
document.body.classList.remove('progress-starting');
const connectionHost=document.getElementById('teacherConnectionStatus');
const draftDisplayTimings=createDraftDisplayTimings({
  send:(body,signal)=>fetch(`${config.API_BASE_URL}/api/learning/teacher/draft-display-timings`,teacherSessionRequestOptions({
    method:'POST',headers:{'Content-Type':'application/json'},cache:'no-store',body:JSON.stringify(body),signal
  })),
  active:()=>state.authenticated,
  generation:()=>state.authGeneration
});
const liveTraces=new WeakMap();
const liveUpdates=createTeacherLiveUpdates({
  read:async({assignmentId,after,force,signal,reason})=>{
    const path='/teacher/assignments/'+encodeURIComponent(assignmentId)+'/live-updates?after='+after+'&force='+(force?'1':'0')+(state.questionResponses?'&view='+thuyReadView():'')+(state.submittedPartAnalytics?'&submittedParts=1':'')+(state.draftAnalytics?'&draftAnalytics=1':'');
    const trace=beginScreen('teacher','dashboard',reason);
    if(reason==='retry')trace?.retry();
    try{
      const update=state.draftAnalytics?
        await draftDisplayTimings.read(()=>apiRequest(path,{signal,trace}),payload=>payload.update):
        (await apiRequest(path,{signal,trace})).update;
      if(trace&&update){
        trace.board?.('live',update.revision);
        liveTraces.set(update,trace);
        const cancel=()=>trace.cancel('class_change');
        if(signal.aborted)cancel();
        else signal.addEventListener('abort',cancel,{once:true});
      }else trace?.cancel();
      return update;
    }catch(error){trace?.fail(error);throw error;}
  },
  apply(update){
    const trace=liveTraces.get(update);
    try{applyLiveUpdate(update);trace?.ready();}catch(error){trace?.fail(error);throw error;}
  },
  url:id=>config.API_BASE_URL+'/api/learning/teacher/assignments/'+encodeURIComponent(id)+'/events',
  active:()=>state.authenticated&&!document.hidden&&!elements.dashboardPanel.hidden,
  onState:value=>paintConnection(connectionHost,elements.refreshDashboardButton,value),
  onUnavailable:id=>{
    if(!state.authenticated||elements.assignmentSelect.value!==id)return;
    const row=state.assignments.find(item=>item.assignment_id===id);
    if(row)row.live_updates_enabled=false;
    state.liveEnabled=false;
    if(!elements.dashboardPanel.hidden&&!document.hidden)void loadDashboard({quiet:true});
  },
  onAccessDenied:clearDeniedView
});
const journeyAnalytics=THUY_UI?mountJourneyAnalytics():null;
function mountJourneyAnalytics(){
  const disclosure=document.createElement('details');
  disclosure.hidden=true;
  const heading=document.createElement('summary');
  heading.textContent='Thống kê câu hỏi theo buổi';
  const label=document.createElement('label'),picker=document.createElement('select');
  label.append('Buổi học ',picker);
  const status=document.createElement('small'),refresh=document.createElement('button');
  status.setAttribute('role','status');
  refresh.type='button';refresh.className='button secondary';refresh.textContent='Làm mới';
  const host=document.createElement('div');
  const controls=document.createElement('div');
  controls.append(label,' ',refresh,' ',status);
  disclosure.append(heading,controls,host);
  thuyLayout.courseResults.before(disclosure);
  let assignmentId='',classId='',definition=null;
  const stream=createTeacherLiveUpdates({
    read:async({assignmentId,after,force,signal})=>(await apiRequest(
      '/teacher/assignments/'+encodeURIComponent(assignmentId)+'/live-updates?view=overview&submittedParts=1&draftAnalytics=1&after='+after+'&force='+(force?'1':'0'),{signal})).update,
    url:id=>config.API_BASE_URL+'/api/learning/teacher/assignments/'+encodeURIComponent(id)+'/events',
    active:()=>state.authenticated&&!document.hidden&&!elements.overviewPanel.hidden&&disclosure.open,
    onState:value=>paintConnection(status,refresh,value),
    onUnavailable:id=>{
      if(id!==assignmentId)return;
      const row=state.assignments.find(item=>item.assignment_id===id);
      if(row)row.live_updates_enabled=false;
      stop();journeyAnalytics.setClass(classId);
    },
    onAccessDenied:clearDeniedView,
    apply:update=>{
      if(update.assignmentId!==assignmentId||classId!==elements.overviewClassSelect.value)return;
      if(update.dashboard){
        if(update.dashboard.assignmentId!==assignmentId||
            (update.dashboard.classId!=null&&String(update.dashboard.classId)!==classId))throw Error('Dữ liệu không cùng buổi.');
        definition=update.dashboard.definition;
      }
      if(!update.analytics)return;
      if(update.analytics.assignmentId!==assignmentId)throw Error('Dữ liệu không cùng phiếu.');
      const target=assignmentId,query=update.analytics.draftAnalytics?'?submittedParts=1&draftAnalytics=1':'?submittedParts=1';
      renderThuyAnalytics(host,update.analytics,{definition,
        syncResponses:()=>stream.refresh({force:true}),
        readResponses:async(itemVersionId,signal)=>{
          try{return (await apiRequest(
            '/teacher/assignments/'+encodeURIComponent(target)+'/question-analytics/'+encodeURIComponent(itemVersionId)+'/responses'+query,{signal})).detail;}
          catch(error){
            if(error.code==='ASSIGNMENT_ACCESS_DENIED'&&assignmentId===target&&!signal.aborted){
              stop();status.textContent='Quyền xem buổi đã thay đổi.';
            }
            throw error;
          }
        }});
    }
  });
  function stop(){
    stream.stop();assignmentId='';definition=null;
    clearThuyAnalytics(host);host.replaceChildren();
  }
  function start(){
    const chosen=picker.value;
    if(!disclosure.open||disclosure.hidden||elements.overviewPanel.hidden||!chosen)return;
    if(assignmentId===chosen)return;
    stop();assignmentId=chosen;void stream.start(chosen);
  }
  disclosure.addEventListener('toggle',()=>{if(disclosure.open)start();else stop();});
  picker.addEventListener('change',start);
  refresh.addEventListener('click',event=>{event.preventDefault();if(assignmentId)void stream.refresh({force:true});});
  return {stop,resume:()=>{if(assignmentId)stream.resume();},
    setClass(id){
      const options=state.assignments.filter(row=>String(row.class_id)===id&&row.draft_analytics_enabled===true&&row.live_updates_enabled===true&&['published','closed'].includes(row.status));
      const keep=classId===id&&options.some(row=>row.assignment_id===picker.value);
      const previous=keep?picker.value:elements.assignmentSelect.value;
      if(classId!==id||!keep)stop();
      classId=id;
      disclosure.hidden=!options.length;
      const ordered=[...options].sort((a,b)=>b.session_number-a.session_number);
      picker.replaceChildren(...ordered.map(row=>new Option('Buổi '+row.session_number+' · '+row.title,row.assignment_id)));
      if(options.some(row=>row.assignment_id===previous))picker.value=previous;
      start();
    }};
}
const managementHost=THUY_UI?document.createElement('div'):null;
if(managementHost){managementHost.className='thuy-assignment-actions';managementHost.hidden=true;}
const canManageClass=classId=>state.classes.find(row=>String(row.class_id)===String(classId))?.can_manage!==false;
const assignmentManagement=THUY_UI?mountAssignmentManagement({host:managementHost,getContext:()=>{
  const context=state.dashboard||{classId:thuyLayout.classes.value,className:state.classes.find(c=>String(c.class_id)===thuyLayout.classes.value)?.class_name||''};
  const classId=context.classId||thuyLayout.classes.value;
  return canManageClass(classId)?{...context,classId,rosterUpdateEnabled:state.rosterUpdateClasses?.has(String(classId))}:null;
},
  request:apiRequest,onChanged:async(context,action)=>{
    if(action==='withdraw'){try{history.replaceState(null,'',location.pathname+location.search);}catch{/* URL không được chặn xử lý bài hoặc màn đang xem. */}await loadWorkspace();if(thuyLayout){thuyLayout.classes.value=String(context.classId);elements.overviewClassSelect.value=String(context.classId);refreshAssignmentSelect();}await loadDashboard();
      setNotice('Đã thu hồi và giữ lịch sử. Vào Kho bài tập để giao phiếu thay thế cho buổi '+context.sessionNumber+'.');}
    else if(state.dashboard?.assignmentId===context.assignmentId)await loadDashboard();
  }}):null;
function thuyReadView(){
  return thuyLayout?.showingAnalytics() ? 'overview' : 'roster';
}

function refreshThuyResults(){
  renderStudentList();
  if(!state.questionResponses||elements.dashboardPanel.hidden)return;
  liveUpdates.stop();
  if(thuyReadView()!=='overview')clearThuyAnalytics(elements.questionAnalytics);
  void loadDashboard({quiet:true});
}

function showThuyMode(mode){
  const previous=thuyReadView();
  state.thuyMode=mode;
  thuyLayout.setMode(mode);
  for(const button of document.querySelectorAll('[data-thuy-mode]'))button.setAttribute('aria-pressed',String(button.dataset.thuyMode===mode));
  renderStudentList();
  if(previous!==thuyReadView())refreshThuyResults();
}

function clearDeniedView(error){
  if(!state.authenticated)return;
  const missing=error.status===404;
  if(missing)try{history.replaceState(null,'',location.pathname+location.search);}catch{/* Không giữ dữ liệu cũ. */}
  clearTeacherLogin();
  if(missing&&THUY_UI)void initializeAuthentication();
  else if(error.status===401){authView.signedOut();initializeGoogle();}
  else authView.failed(error);
  setNotice(error.message||'Quyền xem phiếu đã thay đổi.','error');
}

function showClassPortal(){
  liveUpdates.stop();state.dashboardGeneration++;state.analyticsGeneration++;state.analyticsController?.abort();
  clearThuyAnalytics(elements.questionAnalytics);elements.questionAnalytics.replaceChildren();
  for(const dialog of [elements.draftDialog,elements.journeyDetailDialog])if(dialog.open)dialog.close();
  try{history.replaceState(null,'',location.pathname+location.search);}catch{/* URL không được chặn xử lý bài hoặc màn đang xem. */}
  state.refreshClassLabels=renderTeacherClassPortal(classPortal,{classes:state.classes,assignments:state.assignments,
    pending:editorWorkspace?.deferred,onOpen:openClass});
  switchPanel('classes');
}
function clearThuyAssignmentLink(){
  thuyLayout.learner.href=new URL('./',location.href).href;
  if(new URLSearchParams(location.hash.slice(1)).has('assignment')){
    try{history.replaceState(null,'',location.pathname+location.search);}catch{/* Keep the view usable if history is unavailable. */}
  }
}

function selectThuyClass(classId){
  thuyLayout.classes.value=elements.teacherClassSelect.value=elements.overviewClassSelect.value=classId;
  refreshAssignmentSelect();
  thuyLayout.setPanel(state.activePanel);
  for(const dialog of [elements.draftDialog,elements.journeyDetailDialog])if(dialog.open)dialog.close();
  if(state.attendanceContext?.assignmentId!==elements.assignmentSelect.value&&elements.attendanceDialog.open)elements.attendanceDialog.close();
  if(state.dashboard?.assignmentId!==elements.assignmentSelect.value){
    liveUpdates.stop();
    state.dashboardGeneration++;
    state.dashboard=null;
    state.liveByStudent.clear();
    syncCopyStudentLink();
    clearThuyAssignmentLink();
    thuyLayout.count.textContent=elements.assignmentSelect.value?'':'Chưa có phiếu';
  }
}
function openClass(classId){
  selectThuyClass(classId);
  switchPanel('dashboard');
}
const editorHost=document.getElementById('formDraftEditor');
const editorStatus=document.createElement('p');
editorStatus.setAttribute('role','status');
editorHost.before(editorStatus);
editorStatus.hidden=true;
let formEditor,editorRequest,editorWorkspace,restoreEditor;
const editorModule=()=>import('/izone-ai-team-pages/progress-log/releases/a1f24eaebb160776/progress-log/teacher-form-editor.js');
function mountFormEditor(createFormDraftEditor){
  return createFormDraftEditor({host:editorHost,apiRequest,libraryEnabled:THUY_UI,
  onManagementChanged:async()=>{await loadWorkspace();await loadDashboard();},
  readDelivered:async request=>{
    const workspace=editorWorkspace,generation=state.authGeneration,email=state.reviewer?.email;
    const previous=workspace?.assignments,ids=previous?.map(a=>a.assignment_id).join(',');
    const options=await request('/teacher/options?includeOrigins=1');
    if(!email||!state.authenticated||generation!==state.authGeneration||workspace!==editorWorkspace||
       !previous||previous!==workspace.assignments||previous.map(a=>a.assignment_id).join(',')!==ids||
       options.reviewer?.email!==email||!Array.isArray(options.assignments))throw Error('Danh sách đã thay đổi.');
    const current=options.assignments.map(withRosterUpdateCapability);
    previous.splice(0,previous.length,...current);
    return previous;
  },
  onPublished:published=>{
    if(!state.assignments.some(row=>row.assignment_id===published.assignmentId))state.assignments.unshift(withRosterUpdateCapability({
      assignment_id:published.assignmentId,public_token:published.publicToken,
      class_id:published.classId,class_name:state.classes.find(row=>String(row.class_id)===String(published.classId))?.class_name||'',
      session_number:published.sessionNumber,title:published.title,status:'published'}));
    const list=editorWorkspace?.assignments;
    if(list&&!list.some(row=>row.assignment_id===published.assignmentId)){
      list.unshift(state.assignments.find(row=>row.assignment_id===published.assignmentId));
    }
    refreshAssignmentSelect(published.assignmentId);
  }});
}

function prepareEditor(){
  const workspace=editorWorkspace;
  if(!workspace||!state.authenticated)return;
  const context=()=>({classId:thuyLayout?.classes.value||workspace.classId,sessionNumber:state.dashboard?.sessionNumber||workspace.sessionNumber});
  if(workspace.loaded){
    if(THUY_UI)formEditor.setContext(context());
    return;
  }
  if(editorRequest)return editorRequest;
  const current=()=>workspace===editorWorkspace&&state.authenticated&&workspace.generation===state.authGeneration;
  editorHost.hidden=true;
  editorStatus.hidden=false;
  editorStatus.textContent='Đang mở kho và biểu mẫu…';
  const trace=beginScreen('teacher','editor',workspace.retry?'retry':'navigation');
  if(workspace.retry)trace?.retry();
  const request=Promise.all([editorModule(),apiRequest('/teacher/options?includeOrigins=1',{trace})])
    .then(([module,options])=>{
      if(!current())return;
      if(options.reviewer?.email!==state.reviewer.email){
        clearTeacherLogin();
        throw Error('Tài khoản đã thay đổi. Hãy đăng nhập lại.');
      }
      // Use the full, freshly authorized targets here. The picker may still have snapshot labels.
      const classes=(options.classes||[]).filter(row=>/^[1-9]\d{0,17}$/u.test(String(row.class_id)));
      const assignments=workspace.assignments=(options.assignments||[]).map(withRosterUpdateCapability);
      formEditor??=mountFormEditor(module.createFormDraftEditor);
      formEditor.setWorkspace({classes,assignmentClasses:options.assignmentClasses,
        assignmentClassStatus:options.assignmentClassStatus,assignments,...context()});
      workspace.loaded=true;
      editorHost.hidden=false;
      editorStatus.hidden=true;
      if(restoreEditor){formEditor.restoreNavigation(restoreEditor);restoreEditor=null;}
      trace?.ready();
    }).catch(error=>{
      trace?.fail(error);workspace.retry=true;
      if(!current())return;
      const retry=document.createElement('button');
      retry.type='button';retry.textContent='Thử lại';
      retry.addEventListener('click',()=>void prepareEditor(),{once:true});
      editorStatus.replaceChildren('Chưa mở được kho bài tập. '+error.message+' ',retry);
    }).finally(()=>{trace?.cancel();if(editorRequest===request)editorRequest=null;});
  editorRequest=request;
  return request;
}

// The picker may keep its already authorized display, never a delivery grant.
const classReadWarning=document.createElement('div');
classReadWarning.hidden=true;
classReadWarning.className='notice error';
classReadWarning.id='teacherClassReadWarning';
classReadWarning.setAttribute('role','status');
function showClassReadWarning(){
  const workspace=editorWorkspace;
  const problem=workspace?.readProblem;
  classReadWarning.hidden=!state.authenticated||classPortal.hidden||!problem||config.PORTAL_READ_RECOVERY===false;
  if(classReadWarning.hidden){classReadWarning.replaceChildren();return;}
  if(!classPortal.contains(classReadWarning))classPortal.querySelector('h1')?.after(classReadWarning);
  const button=document.createElement('button');
  button.type='button';button.className='button';button.textContent='Thử lại';
  button.addEventListener('click',()=>{
    if(workspace!==editorWorkspace||button.disabled||!state.authenticated)return;
    button.disabled=true;
    const action=problem==='labels'?updateClassLabels(workspace):loadWorkspace();
    void action.catch(error=>{if(workspace===editorWorkspace)setNotice(error.message,'error');}).finally(()=>{button.disabled=false;});
  });
  classReadWarning.replaceChildren(problem==='labels'?'Chưa xác minh được trạng thái lớp. ':'Chưa cập nhật được danh sách lớp. ',
    'Danh sách được đọc lúc '+new Date(workspace.readAt).toLocaleTimeString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh'})+'. ',button);
}
function discardChangedAccount(){
  const error=Error('Tài khoản hoặc quyền xem lớp đã thay đổi. Hãy đăng nhập lại.');
  clearTeacherLogin();
  authView.failed(error);
  setNotice(error.message,'error');
  return error;
}
async function updateClassLabels(workspace){
  try{
    const options=await apiRequest('/teacher/options?view=class-status');
    if(workspace!==editorWorkspace||workspace.generation!==state.authGeneration)return;
    if(options.reviewer?.email&&options.reviewer.email!==state.reviewer?.email){discardChangedAccount();return;}
    if(!options.reviewer?.email||options.assignmentClassStatus!=='ready'||!Array.isArray(options.classes))
      throw Error('Chưa xác minh được trạng thái lớp.');
    const labels=new Map(options.classes.map(row=>[String(row.class_id),row]));
    if(state.classes.some(row=>!labels.has(String(row.class_id)))){discardChangedAccount();return;}
    for(const row of state.classes){
      const value=labels.get(String(row.class_id));
      if(value){row.class_status=value.class_status;row.class_started_at=value.class_started_at;}
    }
    workspace.deferred=false;
    if(workspace.readProblem==='labels')workspace.readProblem=null;
    if(state.activePanel==='classes')state.refreshClassLabels?.();
  }catch{
    if(workspace===editorWorkspace&&workspace.generation===state.authGeneration&&!workspace.readProblem)workspace.readProblem='labels';
  }finally{if(workspace===editorWorkspace)showClassReadWarning();}
}
window.progressLogUpdateGuard=()=>state.authenticated&&!document.querySelector('dialog[open]')&&!getSelection()?.toString()
  &&(state.activePanel==='classes'||state.activePanel==='create'&&editorWorkspace?.loaded&&formEditor.canUpdate());
window.progressLogCapturePresentation=()=>({panel:state.activePanel,editor:formEditor?.captureNavigation()});

function setNotice(message, kind = '') {
  elements.teacherNotice.textContent = message;
  elements.teacherNotice.className = `notice${kind ? ` ${kind}` : ''}`;
  elements.teacherNotice.toggleAttribute('data-idle',message==='Sẵn sàng.');
}

async function apiRequest(path, { method = 'GET', body, signal, trace, keepSessionOnClassDenied = false } = {}) {
  if (!config.API_BASE_URL) throw new Error('Chưa cấu hình địa chỉ API.');
  if (!state.authenticated) throw new Error('Bạn chưa đăng nhập Google.');
  const generation = state.authGeneration;
  const call=trace?.request(path);
  const response = await (call?.send??fetch)(`${config.API_BASE_URL}/api/learning${path}`, teacherSessionRequestOptions({
    method,
    headers: {
      ...(body === undefined ? {} : { 'Content-Type': 'application/json' })
    },
    body: body === undefined ? undefined : JSON.stringify(body),
    cache: 'no-store', signal
  }));
  trace?.response(response);
  let payload;
  try{payload=await readLearningResponse(response,{signal,call});}
  catch(error){
    if (generation !== state.authGeneration) throw new Error('Lượt đăng nhập đã thay đổi.');
    const deniedAssignmentClass=error.code==='CLASS_ACCESS_DENIED'&&(keepSessionOnClassDenied||path.startsWith('/teacher/assignment-sessions?'));
    if (error.status === 401 || (error.status === 403 && !/^\/teacher\/form-(drafts|library|catalog|publications)/.test(path)&&!deniedAssignmentClass)) {
      clearTeacherLogin();
      setNotice(error.message, 'error');
      if(error.status===401){authView.signedOut();initializeGoogle();}else authView.failed(error);
    }
    throw error;
  }
  if (generation !== state.authGeneration) throw new Error('Lượt đăng nhập đã thay đổi.');
  return payload;
}

function fillSelect(select, items, valueKey, labelBuilder) {
  const options = items.map(item => {
    const option = document.createElement('option');
    option.value = item[valueKey];
    option.textContent = labelBuilder(item);
    return option;
  });
  select.replaceChildren(...options);
}

const overviewCalendar=document.createElement('details');
overviewCalendar.hidden=true;
elements.overviewStatus.after(overviewCalendar);
const teacherCalendarWatcher=watchPortalCalendar({
  visible:()=>state.authenticated&&state.activePanel==='overview'&&!elements.overviewPanel.hidden,
  async read(owner,signal){
    const response=await apiRequest('/teacher/course-calendar?classId='+encodeURIComponent(owner.classId),{signal});
    return String(response.classId)===owner.classId?response.portalSchedule:null;
  },
  apply(calendar,owner){
    if(String(state.overview?.classId)!==owner.classId)return;
    const refreshed=applyCalendarToJourney(state.overview,calendar);
    if(refreshed!==state.overview){
      state.overview=refreshed;
      if(THUY_UI&&state.thuyCourse&&String(state.thuyCourse.overview.classId)===owner.classId){
        state.thuyCourse={...state.thuyCourse,overview:refreshed,people:refreshed.students};
        paintCourseOverview();
      }else overviewViews.updateCourseOverviewSchedule(elements.courseOverview,{...refreshed,students:refreshed.students.map(person=>personWithDrafts(person,refreshed))});
    }
    renderPortalCalendar(overviewCalendar,refreshed.portalSchedule);
  },
  onError(_error,owner){
    if(String(state.overview?.classId)===owner.classId&&state.overview.portalSchedule){
      const calendar={...state.overview.portalSchedule,stale:true};
      if(!state.overview.portalSchedule.stale){
        state.overview=applyCalendarToJourney(state.overview,calendar);
        if(THUY_UI&&state.thuyCourse)state.thuyCourse={...state.thuyCourse,overview:state.overview};
        paintCourseOverview();
      }
      renderPortalCalendar(overviewCalendar,calendar);
    }
  }
});

function switchPanel(panel,{returning=false}={}) {
  const previous=state.activePanel;
  if(THUY_UI&&previous!==panel)closeThuyCommentDialogs();
  state.panelScroll??=new Map();if(previous)state.panelScroll.set(previous,window.scrollY);
  if(THUY_UI&&panel==='create'&&previous!=='create'){
    state.classPanel=previous;state.suspendedDialogs=[elements.draftDialog,elements.journeyDetailDialog].filter(dialog=>dialog.open);
    for(const dialog of state.suspendedDialogs)dialog.hidden=true;document.body.classList.remove('has-thuy-detail');
  }else if(THUY_UI&&previous==='create'&&panel!=='create'){
    for(const dialog of state.suspendedDialogs||[])if(dialog.open)dialog.hidden=false;
    if((state.suspendedDialogs||[]).some(dialog=>dialog.open&&!dialog.classList.contains('thuy-inline-detail')))document.body.classList.add('has-thuy-detail');state.suspendedDialogs=[];
  }
  state.activePanel=panel;
  classPortal.hidden=panel!=='classes';
  showClassReadWarning();
  if(panel!=='overview')journeyAnalytics?.stop();
  if(panel!=='dashboard'){liveUpdates.stop();clearThuyAnalytics(elements.questionAnalytics);}
  if(THUY_UI){thuyLayout.setPanel(panel);if(panel==='dashboard')showThuyMode(state.thuyMode||'progress');}
  const creating = panel === 'create';
  if(creating)void prepareEditor();
  elements.createPanel.hidden = !creating;
  elements.dashboardPanel.hidden = panel !== 'dashboard';
  elements.overviewPanel.hidden = panel !== 'overview';
  teacherCalendarWatcher.resume();
  elements.createTab.classList.toggle('active', creating);
  elements.dashboardTab.classList.toggle('active', panel === 'dashboard');
  elements.overviewTab.classList.toggle('active', panel === 'overview');
  (THUY_UI||panel==='overview'?elements.overviewPlanHost:elements.dashboardPlanHost).append(elements.journeyPlanSection);
  if (panel === 'dashboard') void loadDashboard({quiet:returning});
  if (panel === 'overview') { void loadCourseOverview({preserve:returning});void loadJourneyPlan(); }
  if(previous==='create'||panel==='create')requestAnimationFrame(()=>{if(state.activePanel===panel)window.scrollTo(0,state.panelScroll.get(panel)||0);});
}

function personWithDrafts(person,overview){
  if(!state.reviewer?.email||!overview?.portalSchedule)return person;
  const slots=new Map(overview.sessions.map(row=>[row.sessionNumber,row]));
  return {...person,cells:person.cells.map(cell=>{
    const target={classId:overview.classId,studentRef:person.studentRef,sessionNumber:cell.sessionNumber,
      portalSessionId:slots.get(cell.sessionNumber)?.erpSessionId,assignmentId:cell.assignmentId};
    return hasLocalCommentDraft(target,state.reviewer.email)?{...cell,hasLocalDraft:true}:cell;
  })};
}
function showThuyPersonSummary(person,{open=true}={}) {
  if(open){state.detailController?.abort();state.detailGeneration++;state.detailTarget=null;}
  const dialog=elements.journeyDetailDialog;dialog.dataset.summaryStudent=person.studentRef;
  elements.retryJourneyDetailButton.hidden=true;elements.journeyDetailStatus.textContent='';
  const onOpen=(studentRef,sessionNumber)=>void openJourneyDetail({classId:state.overview.classId,studentRef,sessionNumber});
  person=personWithDrafts(person,state.overview);
  const course={...state.thuyCourse,overview:{...state.overview,coverage:{testResults:state.overview.testCoverage,portalTests:state.overview.portalTestCoverage}}};
  thuySkills.renderPersonSkills(elements.journeyDetailContent,course,person,{onOpen,studentView:true,teacherView:true,writingResultUrl:(result,task)=>writingResultLink(result,task,{teacherClassId:state.overview.classId,studentRef:person.studentRef})});
  const header=dialog.querySelector('.report-heading');header.querySelector('b').textContent='Hành trình · '+person.name;
  let nav=header.querySelector('.thuy-summary-nav');if(!nav){nav=document.createElement('span');nav.className='thuy-summary-nav';header.append(nav);}
  const people=thuySkills.teacherSkillPeople(elements.courseOverview),index=people.findIndex(p=>p.studentRef===person.studentRef);
  const signature=JSON.stringify([index,people.map(p=>p.studentRef)]);
  if(nav.dataset.signature!==signature){nav.dataset.signature=signature;nav.replaceChildren();for(const [step,label]of [[-1,'Học viên trước'],[1,'Học viên tiếp theo']]){
    const button=document.createElement('button');button.type='button';button.className='button';button.textContent=step<0?'‹':'›';button.setAttribute('aria-label',label);button.disabled=index<0||!people[index+step];button.addEventListener('click',()=>{const ordered=thuySkills.teacherSkillPeople(elements.courseOverview),at=ordered.findIndex(p=>p.studentRef===dialog.dataset.summaryStudent),person=ordered[at+step];if(at>=0&&person)showThuyPersonSummary(person);});nav.append(button);
  }}
  for(const row of elements.courseOverview.querySelectorAll('tbody tr[data-student-ref]'))row.classList.toggle('thuy-selected-student',row.dataset.studentRef===person.studentRef);
  if(open)showThuyDetail(dialog);
}

function paintCourseOverview() {
  if (!state.overview) return;
  if(THUY_UI){
    const historical=state.overview.students.filter(p=>p.current===false).length;
    thuyLayout.count.textContent=(state.overview.counts?.currentStudents??state.overview.students.length-historical)+' học viên';
    if(!state.thuyCourse){elements.courseOverview.textContent='Đang đọc số tự báo và phản hồi Speaking từ các phiếu đã có…';return;}
    const onOpen=(studentRef,sessionNumber)=>void openJourneyDetail({classId:state.overview.classId,studentRef,sessionNumber});
    thuySkills.renderTeacherSkills(elements.courseOverview,state.thuyCourse,{onOpen,onSummary:person=>showThuyPersonSummary(person),onViewChange:()=>{const selected=elements.journeyDetailDialog.dataset.summaryStudent,person=state.thuyCourse.people.find(p=>p.studentRef===selected);if(person&&elements.journeyDetailDialog.open)showThuyPersonSummary(person,{open:false});}});
    const selected=elements.journeyDetailDialog.dataset.summaryStudent;
    if(selected&&elements.journeyDetailDialog.open){const person=state.thuyCourse.people.find(p=>p.studentRef===selected);if(person)showThuyPersonSummary(person,{open:false});}
    return;
  }
  const visibleOverview={...state.overview,students:state.overview.students.map(person=>personWithDrafts(person,state.overview))};
  overviewViews.renderCourseOverview(elements.courseOverview,visibleOverview,{filter:elements.overviewFilter.value,
    onOpen:(student,cell)=>void openJourneyDetail({classId:state.overview.classId,
      studentRef:student.studentRef,sessionNumber:cell.sessionNumber}),
    onComment:state.overview.journeyCommentsEnabled?(student,cell)=>void openJourneyDetail({classId:state.overview.classId,
      studentRef:student.studentRef,sessionNumber:cell.sessionNumber,focusComment:true}):undefined,
    onJourney:state.overview.journeyCommentsEnabled?student=>viewJourney({classId:state.overview.classId,studentRef:student.studentRef},student.name):undefined});
}
function viewJourney(target,studentName){if(!canManageClass(target.classId))return;const generation=state.authGeneration;void openStudentJourney({request:apiRequest,target,studentName,current:()=>state.authenticated&&generation===state.authGeneration});}
function manageJourney(target,studentName) {
  const generation=state.authGeneration;
  journeyLinkManager({request:apiRequest,target,studentName,current:()=>state.authenticated&&generation===state.authGeneration});
}
function closeThuyCommentDialogs(host=document) {
  for(const dialog of host.querySelectorAll('.thuy-comment-action-dialog[open]'))dialog.close();
}
function mountCommentEditor(root,dialog,target,studentName,comment,focus=false,displaySessionNumber,inline=false) {
  const classOption=state.classes.find(row=>String(row.class_id)===String(target.classId));
  dialog.querySelector('.thuy-person-link')?.remove();
  if(!canManageClass(target.classId)||(THUY_UI&&!classOption)){
    const note=commentPanel(comment,{compact:true});if(note)root.prepend(note);
    return;
  }
  const generation=state.authGeneration,detailGeneration=dialog.dataset.thuyGeneration;
  const current=()=>state.authenticated&&generation===state.authGeneration&&
    (inline?root.isConnected&&state.dashboard?.assignmentId===dialog.dataset.assignment&&canManageClass(target.classId):dialog.open)&&
    (!THUY_UI||(dialog.dataset.thuyGeneration===detailGeneration&&root.contains(editor.element)));
  const actionRequest=(path,options)=>apiRequest(path,{...options,keepSessionOnClassDenied:true});
  // Chỉ mời chuyển sau xác nhận thao tác chủ động trên bảng kết quả.
  const assignment=state.dashboard?.assignmentId;
  function candidates(action,confirmed=false){
    const dashboard=state.dashboard;
    if(!current()||!dashboard||dashboard.assignmentId!==assignment||!canManageClass(target.classId)||
       String(dashboard.classId)!==String(target.classId)||dashboard.sessionNumber!==target.sessionNumber||
       state.draftStudent?.studentRef!==target.studentRef)return null;
    const people=new Map(dashboard.students.map(person=>[person.studentRef,person]));
    const ordered=Array.from(elements.studentList.querySelectorAll('tr[data-student]'),row=>people.get(row.dataset.student)).filter(Boolean);
    const i=ordered.findIndex(person=>person.studentRef===target.studentRef);
    if(i<0)return null;
    const overview=String(state.overview?.classId)===String(target.classId)?state.overview:null;
    const cell=person=>(overview?.students.find(s=>s.studentRef===person.studentRef)?.cells||person.cells)
      ?.find(c=>c.sessionNumber===target.sessionNumber&&(!c.assignmentId||c.assignmentId===assignment));
    const hasDraft=person=>cell(person)?.hasOwnDraft||person.hasOwnDraft||
      hasLocalCommentDraft({...target,studentRef:person.studentRef},state.reviewer.email);
    if(confirmed&&action==='draft'&&cell(ordered[i]))cell(ordered[i]).hasOwnDraft=true;
    const rows=ordered.slice(i+1).concat(ordered.slice(0,i)).filter(person=>
      person.sessionComment?.visibility!=='visible'&&cell(person)?.sessionComment?.visibility!=='visible');
    return action==='draft'?rows.filter(person=>!hasDraft(person)):rows;
  }
  function onConfirmed(action){
    const rows=candidates(action,true);
    if(!rows)return null;
    const next=rows[0];
    const message=action==='draft'?'Gợi ý theo danh sách chưa gửi, bỏ qua nháp đã biết.':`Còn ${rows.length} học viên chưa nhận được góp ý trong bộ lọc.`;
    if(!next)return {message:action==='draft'?'Không còn gợi ý khác trong bộ lọc.':message};
    return {message,label:'Tiếp theo · '+next.name+(next.discriminator?' · '+next.discriminator:''),open(){
      const fresh=candidates(action)?.[0];
      if(fresh?.studentRef!==next.studentRef)return false;
      openDraft(fresh,true);
      return true;
    }};
  }
  const editor=commentEditor({target,studentName,comment,displaySessionNumber,reviewerKey:state.reviewer.email,
    onConfirmed:THUY_UI&&dialog===elements.draftDialog?onConfirmed:null,
    request:apiRequest,historyRequest:actionRequest,compact:THUY_UI,allowSpeaking:THUY_UI,host:dialog,className:classOption?.class_name,current,
    onSaved:note=>{
      const person=state.dashboard?.classId===target.classId&&state.dashboard?.sessionNumber===target.sessionNumber
        ?state.dashboard.students.find(s=>s.studentRef===target.studentRef):null;
      const {review:privateReview,...publicNote}=note;
      if(person)person.sessionComment=publicNote;
      const cell=String(state.overview?.classId)===String(target.classId)?state.overview.students.find(s=>s.studentRef===target.studentRef)?.cells.find(c=>c.sessionNumber===target.sessionNumber):null;
      if(cell){cell.sessionComment=publicNote;if(note.visibility==='visible')delete cell.hasOwnDraft;}
      const coursePerson=state.thuyCourse?.sessions.find(s=>s.number===target.sessionNumber)?.students.find(s=>s.studentRef===target.studentRef);
      if(coursePerson){coursePerson.sessionComment=publicNote;coursePerson.publishedFeedback=note.visibility==='visible'?note.noteText:'';}
      renderStudentList();paintCourseOverview();
      if(state.dashboard?.results?.speaking&&String(state.dashboard.classId)===String(target.classId)&&!elements.dashboardPanel.hidden){
        if(state.liveEnabled)void liveUpdates.refresh({force:true});
        else void loadDashboard({quiet:true});
      }
    }});
  const links=document.createElement('button');links.type='button';links.className='mini-action';
  const linkTarget={classId:target.classId,studentRef:target.studentRef};
  if(THUY_UI){
    links.classList.add('thuy-person-link');links.textContent='Quản lý link Hành trình';
    links.addEventListener('click',()=>{
      const actionCurrent=()=>current()&&!dialog.hidden;
      if(actionCurrent())journeyLinkManager({request:actionRequest,target:linkTarget,studentName,current:actionCurrent,
        host:dialog,opener:links,className:classOption.class_name});
    });
    root.prepend(editor.element);
    if(inline)editor.element.querySelector('h3').textContent='Nhận xét Speaking';
    if(inline){
      const actions=editor.element.querySelector('.comment-menu');
      actions.prepend(links);
    }else if(dialog===elements.draftDialog)elements.draftStudentName.after(links);
    else{
      const person=document.createElement('div'),name=document.createElement('strong');
      person.className='thuy-comment-person';name.textContent=studentName;
      person.append(name,links);editor.element.before(person);
    }
  }else{
    links.textContent='Quản lý link Hành trình riêng';
    links.addEventListener('click',()=>manageJourney(linkTarget,studentName));
    editor.element.append(links);root.append(editor.element);
  }
  if(focus)editor.focus();return editor;
}

async function loadCourseOverview({preserve=true}={}) {
  const classId=elements.overviewClassSelect.value;
  journeyAnalytics?.setClass(classId);
  state.overviewController?.abort();
  const generation=++state.overviewGeneration;
  const keeping=preserve&&String(state.overview?.classId)===String(classId);
  if(!keeping){
    if(state.overview){state.detailGeneration++;state.detailController?.abort();state.detailTarget=null;}
    if(elements.journeyDetailDialog.open)elements.journeyDetailDialog.close();
    state.overview=null;if(THUY_UI)state.thuyCourse=null;
    teacherCalendarWatcher.set(null,null);renderPortalCalendar(overviewCalendar,null);
    elements.courseOverview.replaceChildren();elements.courseAnalytics.replaceChildren();elements.courseAnalyticsStatus.textContent='';}
  if (!classId) { elements.overviewStatus.textContent='Chưa có lớp được cấp quyền.';return; }
  const trace=beginScreen('teacher','overview','navigation');
  const controller=new AbortController();state.overviewController=controller;
  const timer=setTimeout(()=>controller.abort(),15000);
  if(!keeping)elements.overviewStatus.textContent='Đang tải hành trình lớp…';
  elements.courseOverview.setAttribute('aria-busy','true');
  try {
    const [payload]=await Promise.all([
      apiRequest('/teacher/classes/'+encodeURIComponent(classId)+'/overview',{trace,signal:controller.signal}),
      loadOverviewViews()
    ]);
    if (generation!==state.overviewGeneration || classId!==elements.overviewClassSelect.value) {trace?.cancel('class_change');return;}
    if (String(payload.overview.classId)!==classId) throw new Error('Dữ liệu trả về không khớp lớp đã chọn.');
    state.overview=payload.overview;
    teacherCalendarWatcher.set({key:classId,classId},state.overview.portalSchedule);
    if(!state.overview.portalSchedule)renderPortalCalendar(overviewCalendar,null);
    if(state.overview.progressLogMapped===false){
      elements.overviewStatus.textContent='Lớp này chưa có dữ liệu Progress Log.';
      elements.courseOverview.replaceChildren();elements.courseAnalytics.replaceChildren();
      trace?.ready();return;
    }
    const counts=state.overview.counts;
    elements.overviewStatus.textContent=state.overview.className+' · '+counts.currentStudents+' học viên hiện hành · '
      +state.overview.totalSessions+' buổi theo kế hoạch · '+counts.complete+' phiếu nộp đủ'
      +(state.overview.testCoverage==='temporarily_unavailable'?' · Chưa đọc được nguồn Test.':'')
      +(state.overview.planOutdated?' · Kế hoạch cần giảng viên xác nhận lại.':'');
    if(state.overview.rosterCoverage==='mapping_unverified') elements.overviewStatus.textContent+=' · Danh sách chưa được đối chiếu snapshot ERP mới nhất.';
    if(!THUY_UI&&state.overview.scheduleStatus==='needs_review') elements.overviewStatus.textContent+=' · Có lịch cần đối chiếu; các mốc đã chốt vẫn được giữ. Mở Kế hoạch buổi học để xem ngày trước/sau.';
    if(state.overview.scheduleStatus==='temporarily_unavailable') elements.overviewStatus.textContent+=' · Chưa đọc được lịch hiện hành; đang giữ dữ liệu đã lưu.';
    if(THUY_UI)elements.overviewStatus.textContent=[
      state.overview.testCoverage==='temporarily_unavailable'&&'Chưa tải đủ điểm Test. Hãy làm mới để thử lại.',
      state.overview.planOutdated&&'Kế hoạch cần giảng viên xác nhận lại.',
      state.overview.rosterCoverage==='mapping_unverified'&&'Danh sách chưa được đối chiếu snapshot ERP mới nhất.',
      !THUY_UI&&state.overview.scheduleStatus==='needs_review'&&'Có lịch cần đối chiếu. Mở Kế hoạch buổi học để xem ngày trước/sau.',
      state.overview.scheduleStatus==='temporarily_unavailable'&&'Chưa đọc được lịch hiện hành; đang giữ dữ liệu đã lưu.'
    ].filter(Boolean).join(' · ');
    paintCourseOverview();
    if(!THUY_UI)trace?.ready();
    await loadClassBasicAnalytics(classId,generation,controller.signal,THUY_UI?trace:null);
  } catch(error) {
    if(generation!==state.overviewGeneration||classId!==elements.overviewClassSelect.value){trace?.cancel('class_change');return;}
    trace?.fail(error,controller.signal.aborted);
    if (generation===state.overviewGeneration) elements.overviewStatus.textContent='Chưa tải được hành trình: '
      +(controller.signal.aborted?'Thời gian chờ đã hết. Hãy làm mới để thử lại.':error.message);
  } finally {
    trace?.cancel(generation===state.overviewGeneration?'superseded':'class_change');clearTimeout(timer);
    if(generation===state.overviewGeneration) elements.courseOverview.setAttribute('aria-busy','false');
  }
}

// Use one authorized projection for the class. The legacy reads below also serve
// tabs that remain open while the API rolls back.
async function loadClassBasicAnalytics(classId,generation,signal,initialView) {
  const trace=beginScreen('teacher','statistics','navigation');
  elements.courseAnalyticsStatus.textContent='Đang đọc kết quả từ các Progress Log đã có…';
  const forms=[],assignments=state.assignments.filter(a=>String(a.class_id)===String(classId)&&['published','closed'].includes(a.status));
  try {
    const current=()=>generation===state.overviewGeneration&&classId===elements.overviewClassSelect.value&&!signal.aborted;
    const view=THUY_UI?'skills':'questions';
    const aggregate=state.courseAnalytics?apiRequest('/teacher/classes/'+encodeURIComponent(classId)+'/analytics?view='+view,{trace,signal})
      .catch(error=>{
        if(error.status===404&&['USE_FULL_READ','REQUEST_FAILED','NOT_FOUND',undefined].includes(error.code)){trace?.retry();return null;}
        throw error;
      }):null;
    const [data,module]=await Promise.all([aggregate,THUY_UI?loadCourseSkills():loadClassAnalyticsView()]);
    if(!current())return;
    if(THUY_UI)thuySkills=module;
    if(data){
      if(String(data.classId)!==String(classId)||data.view!==view||!Array.isArray(data.forms))throw Error('Dữ liệu thống kê chưa khớp lớp.');
      for(const form of data.forms){
        if(THUY_UI)forms.push({sessionNumber:form.sessionNumber,assignmentId:form.assignmentId,definition:form.definition,
          dashboard:{students:form.students},live:{students:form.students}});
        else forms.push(form);
      }
    }
    if(THUY_UI){
      if(!data)for(let offset=0;offset<assignments.length;offset+=3){
        const rows=await Promise.all(assignments.slice(offset,offset+3).map(async assignment=>{
          const query='?assignment='+encodeURIComponent(assignment.assignment_id);
          const {dashboard}=await apiRequest('/teacher/dashboard'+query,{trace,signal});
          const {live}=await apiRequest('/teacher/live-drafts'+query,{trace,signal});
          if(dashboard.assignmentId!==assignment.assignment_id||live.assignmentId!==assignment.assignment_id||String(dashboard.classId)!==String(classId))throw Error('Dữ liệu kỹ năng chưa khớp phiếu và lớp.');
          return {sessionNumber:Number(assignment.session_number),assignmentId:assignment.assignment_id,definition:dashboard.definition,dashboard,live};
        }));
        if(generation!==state.overviewGeneration||classId!==elements.overviewClassSelect.value)return;forms.push(...rows);
      }
      if(new Set(forms.map(form=>form.sessionNumber)).size!==forms.length)throw Error('Có nhiều phiếu cùng buổi cần đối chiếu; chưa gộp số liệu.');
      state.thuyCourse=thuySkills.buildSkillCourse(state.overview,forms);paintCourseOverview();elements.courseAnalytics.hidden=true;
      elements.courseAnalyticsStatus.textContent='';trace?.ready();initialView?.ready();return;
    }
    if(!data)for(let offset=0;offset<assignments.length;offset+=3){
      const rows=await Promise.all(assignments.slice(offset,offset+3).map(async a=>{
        const data=await apiRequest('/teacher/assignments/'+encodeURIComponent(a.assignment_id)+'/question-analytics',{trace,signal});
        if(data.analytics.assignmentId!==a.assignment_id)throw Error('Thống kê không khớp phiếu của lớp.');
        return {id:a.assignment_id,sessionNumber:Number(a.session_number),title:a.title,analytics:data.analytics};
      }));
      if(generation!==state.overviewGeneration||classId!==elements.overviewClassSelect.value)return;forms.push(...rows);
    }
    const course={classId,className:state.overview.className,overview:state.overview,assignments:forms};
    const onOpen=(studentRef,sessionNumber)=>void openJourneyDetail({classId,studentRef,sessionNumber});
    module.renderClassAnalytics(elements.courseAnalytics,course,{onOpen,onSummary:person=>{
      state.detailController?.abort();state.detailGeneration++;state.detailTarget=null;
      elements.retryJourneyDetailButton.hidden=true;elements.journeyDetailStatus.textContent='Kết quả từ '+forms.length+' phiếu đã có · chỉ đọc.';
      module.renderStudentClassSummary(elements.journeyDetailContent,course,person,{onOpen});
      if(!elements.journeyDetailDialog.open)elements.journeyDetailDialog.showModal();
    }});
    elements.courseAnalyticsStatus.textContent='Đã đọc '+forms.length+' Progress Log của '+course.className+'. Buổi chưa có phiếu là bình thường.';
    trace?.ready();
  } catch(error) {
    if(generation!==state.overviewGeneration||classId!==elements.overviewClassSelect.value)return;
    trace?.fail(error,signal.aborted);initialView?.fail(error,signal.aborted);
    const message='Chưa đọc được thống kê lớp. '+(signal.aborted?'Quá thời gian chờ. Hãy làm mới để thử lại.':error.message);
    elements.courseAnalyticsStatus.textContent=message;
    if(THUY_UI&&!state.thuyCourse){
      elements.courseOverview.textContent=state.overview.className+' · '+state.overview.counts.currentStudents+
        ' học viên · '+state.overview.counts.complete+' phiếu nộp đủ. '+message;
    }
  } finally {trace?.cancel(generation===state.overviewGeneration?'superseded':'class_change');}
}

async function openJourneyDetail(target) {
  delete elements.journeyDetailDialog.dataset.summaryStudent;
  elements.journeyDetailDialog.querySelector('.thuy-summary-nav')?.remove();
  elements.journeyDetailDialog.querySelector('.report-heading>b').textContent='Chi tiết buổi học';
  if(THUY_UI)closeThuyCommentDialogs(elements.journeyDetailDialog);
  if(THUY_UI&&!elements.overviewPanel.hidden){const nav=document.createElement('span'),back=document.createElement('button');nav.className='thuy-summary-nav';back.type='button';back.className='button';back.textContent='← Tổng quan học viên';back.addEventListener('click',()=>{const person=state.thuyCourse?.people.find(p=>p.studentRef===target.studentRef);if(person)showThuyPersonSummary(person);});nav.append(back);elements.journeyDetailDialog.querySelector('.report-heading').append(nav);}
  state.detailController?.abort();
  const generation=++state.detailGeneration;
  state.detailTarget=target;
  const controller=new AbortController();state.detailController=controller;
  const timer=setTimeout(()=>controller.abort(),15000);
  elements.journeyDetailContent.replaceChildren();
  elements.retryJourneyDetailButton.hidden=true;
  elements.journeyDetailStatus.textContent='Đang tải buổi học…';
  if(THUY_UI)showThuyDetail(elements.journeyDetailDialog);
  else if (!elements.journeyDetailDialog.open) elements.journeyDetailDialog.showModal();
  try {
    const path='/teacher/classes/'+encodeURIComponent(target.classId)+'/sessions/'+target.sessionNumber
      +'/students/'+encodeURIComponent(target.studentRef);
    const [payload,views]=await Promise.all([apiRequest(path,{signal:controller.signal}),loadOverviewViews()]);
    if(generation!==state.detailGeneration||!elements.journeyDetailDialog.open) return;
    const detail=payload.detail;
    if(String(detail.classId)!==String(target.classId)||detail.student.studentRef!==target.studentRef
      ||detail.sessionNumber!==target.sessionNumber) throw new Error('Dữ liệu buổi học không khớp học viên đã chọn.');
    views.renderSessionDetail(elements.journeyDetailContent,THUY_UI?legacyFeedbackForView(detail,{teacher:true}):detail,{session:state.overview?.sessions.find(s=>s.sessionNumber===target.sessionNumber)||{}});
    if(detail.commentTargetNeedsReview){
      const warning=document.createElement('p');warning.className='notice';
      warning.textContent='Lịch cũ và đích nhận xét chưa khớp. Hãy kiểm tra buổi trên Portal trước khi gửi.';
      elements.journeyDetailContent.prepend(warning);
    }else if(state.overview?.journeyCommentsEnabled||state.dashboard?.journeyCommentsEnabled)mountCommentEditor(elements.journeyDetailContent,elements.journeyDetailDialog,
      {classId:String(target.classId),studentRef:target.studentRef,sessionNumber:target.sessionNumber,
        ...(detail.portalSessionId&&detail.assignmentId?{assignmentId:detail.assignmentId}:{}),
        ...(detail.portalSessionId?{portalSessionId:detail.portalSessionId}:{})},
      detail.student.name,detail.sessionComment,target.focusComment,detail.displaySessionNumber);
    elements.journeyDetailStatus.textContent='Bản dữ liệu hiện hành; chi tiết chỉ để xem lại.';
    if(THUY_UI&&target.focusItem)requestAnimationFrame(()=>{
      const question=elements.journeyDetailContent.querySelector('[data-review-item="'+CSS.escape(target.focusItem)+'"]');
      if(question){question.tabIndex=-1;question.focus({preventScroll:true});question.scrollIntoView({block:'start'});}
    });
  } catch(error) {
    if(generation===state.detailGeneration&&elements.journeyDetailDialog.open) {
      elements.journeyDetailStatus.textContent='Chưa đọc được buổi học: '+(controller.signal.aborted?'Thời gian chờ đã hết.':error.message);
      elements.retryJourneyDetailButton.hidden=false;
    }
  } finally { clearTimeout(timer); }
}

// Keep the existing nodes (including open details, focus and text selection) on unchanged polls.
// Attaching the comparison to the rendered node also invalidates it when a view is cleared.
const renderedViews=new WeakMap();
function paintWhenChanged(host,data,paint){
  const signature=JSON.stringify(data,(key,value)=>['generatedAt','serverNow','capturedAt','observedAt'].includes(key)?undefined:value);
  if(host.firstChild&&renderedViews.get(host.firstChild)===signature)return;
  const result=paint();
  if(host.firstChild)renderedViews.set(host.firstChild,signature);
  return result;
}
function paintDashboardSections(){
  const {assignmentId,classId,students,blockReleases,classInsights}=state.dashboard;
  if(!THUY_UI)paintWhenChanged(elements.dashboardSummary,[assignmentId,students],()=>
    elements.dashboardSummary.replaceChildren(...buildSummary(students)));
  paintWhenChanged(elements.blockControls,[assignmentId,canManageClass(classId),blockReleases,
    students.map(s=>s.checkpoints)],()=>
    elements.blockControls.replaceChildren(...blockReleases.map(buildBlockControl)));
  paintWhenChanged(elements.classInsights,[assignmentId,classInsights],()=>renderClassInsights(classInsights||[]));
}
function paintQuestionAnalytics(analytics,assignmentId){
  if(!THUY_UI)return paintWhenChanged(elements.questionAnalytics,[assignmentId,analytics],()=>drawQuestionAnalytics(analytics,assignmentId));
  return drawQuestionAnalytics(analytics,assignmentId);
}
function drawQuestionAnalytics(analytics,assignmentId){
  const assignment=state.assignments.find(item=>item.assignment_id===assignmentId);
  const changed=(THUY_UI?renderThuyAnalytics:overviewViews.renderQuestionAnalytics)(elements.questionAnalytics,analytics,{definition:state.dashboard?.definition,
    syncResponses:state.questionResponses?()=>{
      if(elements.assignmentSelect.value!==assignmentId||thuyReadView()!=='overview')return;
      return state.liveEnabled?liveUpdates.refresh({force:true}):loadQuestionAnalytics(assignmentId,{quiet:true});
    }:null,
    readResponses:state.questionResponses?async(itemVersionId,signal)=>{
      const query=new URLSearchParams();
      if(analytics.parts)query.set('submittedParts','1');
      if(analytics.draftAnalytics)query.set('draftAnalytics','1');
      const path='/teacher/assignments/'+encodeURIComponent(assignmentId)+'/question-analytics/'+encodeURIComponent(itemVersionId)+'/responses'+(query.size?'?'+query:'');
      try{
        if(!analytics.draftAnalytics)return (await apiRequest(path,{signal})).detail;
        return draftDisplayTimings.read(()=>apiRequest(path,{signal}),payload=>payload.detail);
      }
      catch(error){if(error.code==='ASSIGNMENT_ACCESS_DENIED'&&elements.assignmentSelect.value===assignmentId&&!signal.aborted){showClassPortal();setNotice(error.message,'error');}throw error;}
    }:null,
    onDisplay:({detail,outcome,current,appliedAtMs})=>draftDisplayTimings.observe({assignmentId,timing:detail.displayTiming,outcome,appliedAtMs,
      current:()=>current()&&elements.assignmentSelect.value===assignmentId&&thuyReadView()==='overview'&&!elements.dashboardPanel.hidden}),
    onStudent:(student,focusItem)=>void openJourneyDetail({
    classId:String(assignment.class_id),sessionNumber:Number(assignment.session_number),studentRef:student.studentRef,focusItem})});
  elements.questionAnalyticsStatus.textContent=THUY_UI?'':analytics.submittedCount+'/'+analytics.rosterCount
    +' học viên có bài nộp hiện hành. Mỗi học viên chỉ được đếm một lần.';
  return changed;
}
async function loadQuestionAnalytics(assignmentId,{quiet=false}={}) {
  const generation=++state.analyticsGeneration;
  state.analyticsController?.abort();const controller=new AbortController();state.analyticsController=controller;
  const timer=setTimeout(()=>controller.abort(),15_000);
  if(!quiet&&!elements.questionAnalytics.childElementCount)elements.questionAnalyticsStatus.textContent='Đang đọc bài nộp và kết quả chấm…';
  try {
    const query=new URLSearchParams();
    if(state.questionResponses)query.set('view','summary');
    if(state.submittedPartAnalytics)query.set('submittedParts','1');
    if(state.draftAnalytics)query.set('draftAnalytics','1');
    const payload=await apiRequest('/teacher/assignments/'+encodeURIComponent(assignmentId)+'/question-analytics'+(query.size?'?'+query:''),{signal:controller.signal});
    if(generation!==state.analyticsGeneration||elements.assignmentSelect.value!==assignmentId||
        (state.questionResponses&&thuyReadView()!=='overview')) return;
    if(payload.analytics.assignmentId!==assignmentId) throw new Error('Thống kê không khớp phiếu.');
    paintQuestionAnalytics(payload.analytics,assignmentId);return true;
  } catch(error) {
    if(generation===state.analyticsGeneration&&state.questionResponses&&error.code==='ASSIGNMENT_ACCESS_DENIED'){
      showClassPortal();setNotice(error.message,'error');return false;
    }
    if(generation===state.analyticsGeneration) elements.questionAnalyticsStatus.textContent='Chưa đọc được thống kê: '+(error.name==='AbortError'?'Quá thời gian chờ; hãy làm mới phiếu.':error.message);
    return false;
  }finally{clearTimeout(timer);}
}

function buildLibraryRow(item, index) {
  const row = document.createElement('label');
  row.className = 'library-row';
  row.dataset.skills = (item.skillCodes || []).join(' ');
  const checkbox = document.createElement('input');
  checkbox.type = 'checkbox';
  checkbox.value = item.id;
  checkbox.checked = index < 2;
  checkbox.dataset.libraryId = item.id;
  const copy = document.createElement('span');
  copy.className = 'library-copy';
  const title = document.createElement('b');
  title.textContent = item.title;
  const prompt = document.createElement('small');
  const skills = (item.skillCodes || []).join(', ');
  prompt.textContent = skills ? `${skills} · ${item.prompt}` : item.prompt;
  copy.append(title, prompt);
  const checkpoint = document.createElement('select');
  checkpoint.setAttribute('aria-label', `Thời điểm cho câu ${item.title}`);
  checkpoint.dataset.checkpointFor = item.id;
  checkpoint.append(...[1, 2, 3].map(number => {
    const option = document.createElement('option');
    option.value = String(number);
    option.textContent = `Lần ${number}`;
    option.selected = number === Math.min(index + 1, 2);
    return option;
  }));
  row.append(checkbox, copy, checkpoint);
  return row;
}

function renderLibrary() {
  const skill = elements.skillFilter.value;
  if (!elements.questionLibrary.childElementCount) {
    elements.questionLibrary.replaceChildren(...state.library.map(buildLibraryRow));
  }
  for (const row of elements.questionLibrary.children) {
    row.hidden = Boolean(skill && !row.dataset.skills.split(' ').includes(skill));
    if (row.hidden) row.querySelector('input[type="checkbox"]').checked = false;
  }
}

function releaseLabel(status) {
  return { locked: 'Chưa mở', open: 'Đang mở', closed: 'Đã đóng' }[status] || status;
}

function buildBlockControl(release) {
  const row = document.createElement('div');
  row.className = 'block-control';
  const copy = document.createElement('div');
  const title = document.createElement('b');
  title.textContent = THUY_UI?state.dashboard.definition.blocks.find(b=>b.blockId===release.blockId)?.title||`Phần ${release.checkpoint}`:`Phần ${release.checkpoint}`;
  const status = document.createElement('small');
  status.textContent = releaseLabel(release.status);
  copy.append(title, status);
  const owner=state.dashboard;
  const block=owner.definition?.blocks?.find(b=>b.blockId===release.blockId);
  const managed=canManageClass(owner.classId);
  if(release.partScores===true&&block?.items.some(i=>i.maxScore>0&&i.graderType!=='none')){
    const info=document.createElement('small');
    const questions=block.items.filter(i=>i.maxScore>0&&i.graderType!=='none');
    const modern=owner.definition.answerPolicyVersion===2;
    const by=groups(owner.definition,block);
    const eligible=questions.filter(i=>i.releasePolicy!=='hidden');
    const shown=release.answersReleased===true||eligible.every(i=>i.releasePolicy==='immediate'||
      (i.releasePolicy!=='teacher_release'&&owner.definition.answerReleasePolicy==='immediate'));
    info.textContent='Điểm hiện sau khi nộp · '+(!eligible.length?'Đáp án được đặt ẩn từng câu':shown?'Đã mở đáp án':'Đang ẩn đáp án');
    if(modern)info.textContent=breakdown(by,release.answersReleased===true);
    copy.append(info);
    if(managed&&(modern?by.teacher_release.length&&!release.answersReleased:eligible.length&&!shown)){
      const answers=document.createElement('button');
      answers.type='button';answers.className='button';answers.textContent=modern?'Mở đáp án cho '+by.teacher_release.length+' câu':'Mở đáp án';
      answers.addEventListener('click',async()=>{
        if(state.dashboard?.assignmentId!==owner.assignmentId||answers.disabled||
          !canManageClass(owner.classId)||!answers.isConnected)return;
        const count=owner.students.filter(s=>s.checkpoints?.some(c=>c.blockId===release.blockId)).length;
        const label=owner.className+' · Buổi '+owner.sessionNumber+' · '+block.title+(modern?
          '\nMở câu '+by.teacher_release.join(', ')+(by.hidden.length?'\nTiếp tục ẩn câu '+by.hidden.join(', '):''):'');
        if(!window.confirm(label+'\n'+count+'/'+owner.students.length+' đã nộp. Mở đáp án cho học viên đã nộp phần này và những bạn nộp sau? Không thể thu lại đáp án đã xem.'))return;
        answers.disabled=true;
        try{
          const response=await apiRequest('/teacher/blocks/answers',{method:'POST',
            body:{assignmentId:owner.assignmentId,blockId:release.blockId}});
          if(response.release?.assignmentId!==owner.assignmentId||response.release.blockId!==release.blockId||
             response.release.answersReleased!==true)throw Error('Chưa xác nhận mở đáp án.');
          if(state.dashboard?.assignmentId===owner.assignmentId)await loadDashboard();
        }catch{
          if(state.dashboard?.assignmentId!==owner.assignmentId)return;
          info.textContent='Chưa xác nhận được. Tải lại bảng lớp để kiểm tra trước khi thử lại.';
          try{await loadDashboard();}catch{ /* Keep the warning and do not repeat the write. */ }
        }
      });
      copy.append(answers);
    }
  }
  if(!managed){row.append(copy);return row;}
  if(THUY_UI){
    const count=state.dashboard.students.filter(s=>s.checkpoints?.some(c=>c.blockId===release.blockId)).length;
    status.textContent=(release.status==='open'?'Đã mở':'Đang đóng')+' · '+count+'/'+state.dashboard.students.length+' đã nộp';
    const toggle=document.createElement('button');toggle.type='button';toggle.className='button'+(release.status==='open'?'':' primary');
    toggle.textContent=release.status==='open'?'Đóng':'Mở';toggle.value=release.status==='open'?'closed':'open';toggle.setAttribute('aria-label',toggle.textContent+' phần '+release.checkpoint);
    toggle.addEventListener('click',()=>void setBlockRelease(release,toggle));row.append(copy,toggle);return row;
  }
  const select = document.createElement('select');
  for (const [value, label] of [['locked', 'Chưa mở'], ['open', 'Mở cho học viên'], ['closed', 'Đóng phần']]) {
    const option = new Option(label, value, false, value === release.status);
    select.append(option);
  }
  select.setAttribute('aria-label', `Trạng thái phần ${release.checkpoint}`);
  select.addEventListener('change', () => void setBlockRelease(release, select));
  row.append(copy, select);
  return row;
}

async function setBlockRelease(release, select) {
  select.disabled = true;
  try {
    await apiRequest('/teacher/blocks/release', {
      method: 'POST',
      body: {
        assignmentId: state.dashboard.assignmentId,
        blockId: release.blockId,
        status: select.value,
        operationId: crypto.randomUUID()
      }
    });
    await loadDashboard();
  } catch (error) {
    select.value = release.status;
    setNotice(error.message, 'error');
  } finally {
    select.disabled = false;
  }
}

function renderClassInsights(insights) {
  if (!insights.length) {
    const empty = document.createElement('p');
    empty.className = 'muted compact';
    empty.textContent = 'Chưa có đủ dữ liệu để kết luận ở cấp lớp.';
    elements.classInsights.replaceChildren(empty);
    return;
  }
  elements.classInsights.replaceChildren(...insights.map(insight => {
    const card = document.createElement('article');
    const title = document.createElement('b');
    title.textContent = insight.title;
    const summary = document.createElement('p');
    summary.textContent = insight.summary;
    const count = document.createElement('small');
    count.textContent = `${insight.affectedCount} học viên liên quan`;
    card.append(title, summary, count);
    return card;
  }));
}

function studentLink(publicToken) {
  return studentAssignmentLink(publicToken,{thuy:THUY_UI});
}

function selectedLibraryItems() {
  return [...elements.questionLibrary.querySelectorAll('input[type="checkbox"]:checked')].map(input => {
    const checkpoint = elements.questionLibrary.querySelector(`[data-checkpoint-for="${input.dataset.libraryId}"]`);
    return {
      libraryItemId: input.dataset.libraryId,
      checkpoint: Number(checkpoint.value),
      required: true
    };
  });
}

function assignmentLabel(item) {
  const originalTitle = String(item.title || '').trim();
  const prefix = originalTitle.match(/^Buổi\s+(\d+)(?=\s|[-–—:·]|$)/iu);
  const title = prefix && Number(prefix[1]) === Number(item.session_number)
    ? originalTitle.slice(prefix[0].length).replace(/^[\s:·–—-]+/u, '').trim()
    : originalTitle;
  const className = String(item.class_name || '').trim();
  const sessionLabel = `Buổi ${item.session_number}`;
  const shortTitle = title.split(/\s*·\s*/u).filter(part => {
    const label = part.trim().toLocaleLowerCase('vi');
    return label !== className.toLocaleLowerCase('vi') && label !== sessionLabel.toLocaleLowerCase('vi');
  }).join(' · ');
  return [className, sessionLabel, shortTitle].filter(Boolean).join(' · ');
}

function refreshAssignmentSelect(selectedId = '') {
  const assignments=THUY_UI?state.assignments.filter(a=>String(a.class_id)===thuyLayout.classes.value):state.assignments;
  if (!assignments.length) {
    const option = document.createElement('option');
    option.value = '';
    option.textContent = 'Chưa có phiếu nào';
    elements.assignmentSelect.replaceChildren(option);
    return;
  }
  fillSelect(elements.assignmentSelect, assignments, 'assignment_id', THUY_UI?a=>'Buổi '+a.session_number:assignmentLabel);
  elements.assignmentSelect.value = selectedId || assignments[0].assignment_id;
}

function withRosterUpdateCapability(assignment){
  return {...assignment,rosterUpdateEnabled:state.rosterUpdateClasses?.has(String(assignment.class_id))===true};
}

async function loadWorkspace(trace=beginScreen('teacher','classes','navigation')) {
  const generation = state.authGeneration;
  setNotice('Đang tải lớp của bạn…');
  const requestId=state.workspaceSequence=(state.workspaceSequence||0)+1;
  let options;
  try{
    // The legacy board also uses the overview renderer for its initial question list.
    [options]=await Promise.all([apiRequest('/teacher/options?view=entry',{trace}),THUY_UI?null:loadOverviewViews()]);
    if(!options.reviewer?.email||!Array.isArray(options.classes)||!Array.isArray(options.assignments))
      throw Error('Danh sách lớp chưa đầy đủ. Hãy thử lại.');
  }catch(error){
    if(generation!==state.authGeneration||requestId!==state.workspaceSequence){trace?.cancel();throw error;}
    trace?.fail(error);
    if(editorWorkspace?.generation===generation){editorWorkspace.readProblem='entry';showClassReadWarning();}
    throw error;
  }
  if (generation !== state.authGeneration||requestId!==state.workspaceSequence){trace?.cancel();return;}
  if(state.reviewer?.email&&state.reviewer.email!==options.reviewer?.email){
    trace?.cancel();throw discardChangedAccount();
  }
  state.reviewer = options.reviewer;
  // Chỉ đưa lớp có mã ERP hợp lệ vào bộ chọn; lớp thử mã âm không thuộc API lớp thật.
  state.classes = (options.classes || []).filter(item => /^[1-9]\d{0,17}$/u.test(String(item.class_id)));
  state.rosterUpdateClasses=new Set((options.capabilities?.rosterUpdateClasses||[]).map(String));
  state.assignments = (options.assignments || []).map(withRosterUpdateCapability);
  const entryAssignment = resolveTeacherAssignment(state.assignments,state.classes,location.href);
  state.courseAnalytics=options.capabilities?.courseAnalytics===true;
  state.liveAvailable=THUY_UI&&options.capabilities?.liveUpdates===true;
  state.questionResponses=THUY_UI&&options.capabilities?.questionResponses===true;
  state.submittedPartAnalytics=THUY_UI&&options.capabilities?.submittedPartAnalytics===true;
  state.draftAnalytics=THUY_UI&&options.capabilities?.draftAnalytics===true;
  state.liveEnabled=false;
  state.library=[];
  if(THUY_UI){fillSelect(thuyLayout.classes,state.classes,'class_id',c=>c.class_name);if(entryAssignment)thuyLayout.classes.value=String(entryAssignment.class_id);}
  editorRequest=null;
  editorWorkspace={generation,classId:entryAssignment?.class_id,sessionNumber:entryAssignment?.session_number,
    readAt:Date.now(),readProblem:options.assignmentClassStatus==='unavailable'?'labels':null,
    deferred:options.assignmentClassStatus==='deferred'};
  if(editorWorkspace.deferred&&THUY_UI&&state.classes.length)void updateClassLabels(editorWorkspace);
  elements.teacherName.textContent = state.reviewer.name || state.reviewer.email;
  fillSelect(elements.teacherClassSelect, state.classes, 'class_id', item => item.class_name);
  fillSelect(elements.overviewClassSelect, state.classes, 'class_id', item => item.class_name);
  const showAll = document.getElementById('showAllJourneyClasses');
  const refreshClasses = () => {
    const current = elements.overviewClassSelect.value;
    const withForms=state.classes.filter(c=>state.assignments.some(a=>String(a.class_id)===String(c.class_id)));
    const visible = THUY_UI || showAll.checked || !withForms.length ? state.classes : withForms;
    fillSelect(elements.overviewClassSelect, visible, 'class_id', item=>item.class_name);
    if (visible.some(c=>String(c.class_id)===current)) elements.overviewClassSelect.value=current;
  };
  showAll.onchange = () => {refreshClasses();void loadCourseOverview();};
  refreshClasses();
  refreshAssignmentSelect(entryAssignment?.assignment_id || '');
  if (entryAssignment) {
    elements.teacherClassSelect.value = entryAssignment.class_id;
    elements.overviewClassSelect.value = entryAssignment.class_id;
  }
  renderLibrary();
  elements.teacherAccessView.hidden = true;
  elements.teacherWorkspace.hidden = false;
  const restored=window.progressLogUpdatePresentation;
  const editorLink=location.hash==='#create'||new URLSearchParams(location.search).get('panel')==='create';
  if(!entryAssignment&&(editorLink||THUY_UI&&restored?.panel==='create')){
    restoreEditor=restored?.editor;
    if(THUY_UI&&state.classes.some(c=>String(c.class_id)===restoreEditor?.classId))thuyLayout.classes.value=restoreEditor.classId;
    delete window.progressLogUpdatePresentation;
    switchPanel('create');
  }else if(entryAssignment||!THUY_UI)switchPanel('dashboard');
  else showClassPortal();
  trace?.ready();
  setNotice(state.classes.length ? 'Sẵn sàng.' : 'Tài khoản chưa được cấp lớp nào.', state.classes.length ? '' : 'error');
}

async function publishReflection(event) {
  event.preventDefault();
  const items = selectedLibraryItems();
  if (items.length < 2 || items.length > 3) {
    setNotice('Hãy chọn từ 2 đến 3 câu hỏi.', 'error');
    return;
  }
  elements.publishButton.disabled = true;
  setNotice('Đang chốt version và roster của lớp…');
  try {
    const payload = await apiRequest('/teacher/reflection-forms/publish', {
      method: 'POST',
      body: {
        title: elements.formTitle.value.trim(),
        courseCode: '',
        classId: elements.teacherClassSelect.value,
        sessionNumber: Number(elements.sessionNumber.value),
        opensAt: null,
        closesAt: null,
        items
      }
    });
    const published = payload.published;
    elements.studentLink.value = studentLink(published.publicToken);
    elements.rosterCount.textContent = `${published.rosterCount} học viên`;
    elements.publishResult.hidden = false;
    state.assignments.unshift({
      assignment_id: published.assignmentId,
      public_token: published.publicToken,
      class_id: elements.teacherClassSelect.value,
      class_name: elements.teacherClassSelect.selectedOptions[0]?.textContent || '',
      session_number: Number(elements.sessionNumber.value),
      title: elements.formTitle.value.trim(),
      status: 'published'
    });
    refreshAssignmentSelect(published.assignmentId);
    setNotice('Đã tạo phiếu. Sao chép đúng một link để gửi cho lớp.');
  } catch (error) {
    setNotice(error.message, 'error');
  } finally {
    elements.publishButton.disabled = false;
  }
}

function attendanceLabel(status) {
  return {
    self_confirmed: 'Tự động điểm danh',
    teacher_confirmed: 'GV xác nhận',
    pending_teacher: 'Chờ GV',
    not_eligible: 'Chưa đủ điều kiện'
  }[status] || 'Chưa nộp';
}

function formatSavedAt(value) {
  if (!value) return 'chưa có bản lưu';
  return new Date(value).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
}

function definitionItems() {
  return state.dashboard?.definition?.blocks?.flatMap(block => block.items || []) || [];
}

function answerText(item, value) {
  if (['single_choice', 'multi_choice_group'].includes(item.interactionType)) {
    const entries = Array.isArray(value) ? value : [value];
    if (item.layoutType === 'matching_pairs') {
      const pairs = item.interactionConfig?.matchingPrompts || [];
      return pairs.map((prompt, index) => `${prompt} → ${answerOptionLabel(item, entries[index], '—')}`).join('\n') || '—';
    }
    return entries.filter(entry => entry != null && entry !== '').map(entry => answerOptionLabel(item, entry)).join(' · ') || '—';
  }
  if (Array.isArray(value)) {
    return value.map((entry, index) => `${index + 1}. ${String(entry || '').trim() || '—'}`).join('\n');
  }
  if (value && typeof value === 'object') return `${value.correct ?? '—'} / ${value.total ?? '—'}`;
  return String(value ?? '').trim() ? String(value ?? '') : '—';
}

function itemApplies(item, responses) {
  if (item.layoutType !== 'conditional_other_text') return true;
  const dependencyId = item.interactionConfig?.visibleWhenItemVersionId;
  return Boolean(dependencyId && responses?.[dependencyId] === item.interactionConfig.visibleWhenValue);
}

function verdictLabel(verdict) {
  return {
    correct: 'Đúng', incorrect: 'Chưa đúng', partial: 'Đúng một phần', pending: 'Đang chấm',
    manual_review: 'Cần xem', ungraded: 'Không chấm điểm'
  }[verdict] || '';
}

function draftAnswerCards(live){
  const responses=live.submissionId?live.finalResponses:live.draftResponses;
  const resultByItem=new Map((live.gradingResult?.items||[]).map(item=>[item.itemVersionId,item]));
  return definitionItems().filter(item=>itemApplies(item,responses)).map(item=>{
    const card=document.createElement('article'),heading=document.createElement('b'),answer=document.createElement('p');
    heading.textContent=item.layoutType==='conditional_other_text'?item.prompt:`Câu ${item.displayNumber||item.position}. ${item.prompt}`;
    answer.textContent=answerText(item,responses?.[item.itemVersionId]);
    if(THUY_UI&&item.layoutType==='keyword_selection')answer.replaceChildren(keywordSelection(item,responses?.[item.itemVersionId],()=>{},{disabled:true}));
    card.append(heading,answer);const result=resultByItem.get(item.itemVersionId);
    if(result&&result.verdict!=='ungraded'){const verdict=document.createElement('small');verdict.className=`draft-verdict ${result.verdict}`;verdict.textContent=verdictLabel(result.verdict);card.append(verdict);}
    return card;
  });
}
function draftAnswerSignature(live){return JSON.stringify({assignmentId:state.dashboard?.assignmentId,definition:state.dashboard?.definition,live},
  (key,value)=>['generatedAt','observedAt','capturedAt','serverNow'].includes(key)?undefined:value);}
function paintOpenDraft(){
  if(!elements.draftDialog.open||!state.draftStudent)return;
  const student=state.dashboard?.students.find(s=>s.studentRef===state.draftStudent.studentRef);
  if(!student){elements.draftDialog.close();return;}
  state.draftStudent=student;const live=state.liveByStudent.get(student.studentRef)||{};
  const answers=elements.draftAnswers.querySelector('[data-live-answers]');
  const signature=draftAnswerSignature(live);
  if(answers&&answers.dataset.signature!==signature){const scroll=elements.draftDialog.scrollTop;answers.replaceChildren(...draftAnswerCards(live));answers.dataset.signature=signature;elements.draftDialog.scrollTop=scroll;}
  elements.draftStatus.textContent=live.submissionId?`Đã nộp lúc ${formatSavedAt(live.submittedAt)} · đây là bản cuối.`:
    live.attemptId?`Bản lưu số ${live.draftRevision||0} · lưu lúc ${formatSavedAt(live.draftUpdatedAt)}.`:'Chưa bắt đầu · Chưa có bài làm';
  elements.draftStatus.hidden=THUY_UI&&Boolean(live.submissionId);
}
function openDraft(student,focusComment=false) {
  const live = state.liveByStudent.get(student.studentRef)||{};
  if (!live?.attemptId&&!THUY_UI) {
    return void openJourneyDetail({classId:state.dashboard.classId,studentRef:student.studentRef,
      sessionNumber:state.dashboard.sessionNumber,focusComment});
  }
  state.draftStudent = student;
  state.draftJourneyLink = '';
  state.feedbackOperationId = crypto.randomUUID();
  elements.draftJourneyLinkStatus.textContent = 'Link không hết hạn, chỉ mất hiệu lực khi được thay hoặc thu hồi.';
  elements.copyDraftJourneyLinkButton.textContent = 'Lấy link Hành trình riêng';
  elements.draftSpeakingFeedback.value = student.teacherSessionFeedback?.noteText || '';
  elements.draftFeedbackStatus.textContent = student.teacherSessionFeedback
    ? `Đã gửi nhận xét · bản ${student.teacherSessionFeedback.revision}. Chỉnh sửa rồi gửi lại để cập nhật.`
    : 'Chưa gửi nhận xét.';
  elements.draftDialog.querySelector('.thuy-person-link')?.remove();
  elements.draftStudentName.textContent = student.discriminator
    ? `${student.name} · ${student.discriminator}`
    : student.name;
  elements.draftStatus.textContent = THUY_UI&&!live.attemptId?'Chưa bắt đầu · Chưa có bài làm':live.submissionId
    ? `Đã nộp lúc ${formatSavedAt(live.submittedAt)} · đây là bản cuối.`
    : `Bản lưu số ${live.draftRevision || 0} · lưu lúc ${formatSavedAt(live.draftUpdatedAt)}. Nội dung có thể chậm hơn thao tác gõ vài giây.`;
  elements.draftStatus.hidden=THUY_UI&&Boolean(live.submissionId);
  const answers=document.createElement('div');answers.dataset.liveAnswers='1';answers.append(...draftAnswerCards(live));
  answers.dataset.signature=draftAnswerSignature(live);
  elements.draftAnswers.replaceChildren(answers);
  if(THUY_UI)showThuyDetail(elements.draftDialog);else elements.draftDialog.showModal();
  if(state.dashboard.journeyCommentsEnabled) mountCommentEditor(elements.draftAnswers,elements.draftDialog,
    {classId:state.dashboard.classId,studentRef:student.studentRef,sessionNumber:state.dashboard.sessionNumber,
      ...(state.dashboard.portalSessionId&&state.dashboard.assignmentId?{assignmentId:state.dashboard.assignmentId}:{}),
      ...(state.dashboard.portalSessionId?{portalSessionId:state.dashboard.portalSessionId}:{})},
    student.name,student.sessionComment,focusComment,state.dashboard.displaySessionNumber);
}

function buildSummary(students) {
  const counts = [
    ['Đã nộp phiếu', students.filter(item => item.submissionId).length],
    ['Còn câu trống', students.filter(item => item.completeness === 'incomplete').length],
    ['Chưa nộp', students.filter(item => !item.submissionId).length]
  ];
  return counts.map(([label, value]) => {
    const card = document.createElement('div');
    card.className = 'summary-item';
    const number = document.createElement('b');
    number.textContent = String(value);
    const text = document.createElement('small');
    text.textContent = label;
    card.append(number, text);
    return card;
  });
}

function canAdjustAttendance(dashboard=state.dashboard){
  return Boolean(dashboard && state.classes.some(row=>String(row.class_id)===String(dashboard.classId)&&row.can_manage!==false));
}

function openAttendance(student) {
  const dashboard = state.dashboard;
  if(!canAdjustAttendance(dashboard) || !dashboard.students.some(row=>row.studentRef===student.studentRef))return;
  const key = dashboard.assignmentId+':'+student.studentRef;
  const pending = state.pendingAttendance.get(key);
  state.attendanceContext = {key,assignmentId:dashboard.assignmentId,studentRef:student.studentRef,
    authGeneration:state.authGeneration,operationId:pending?.operationId||crypto.randomUUID(),saving:false};
  elements.attendanceStudentName.textContent = student.discriminator
    ? `${student.name} · ${student.discriminator}`
    : student.name;
  elements.attendanceStatus.value = pending?.status || student.attendanceStatus || 'teacher_confirmed';
  elements.attendanceReason.value = pending?.reason ?? student.attendanceReason ?? '';
  elements.attendanceStatus.disabled = elements.attendanceReason.disabled = Boolean(pending);
  elements.saveAttendanceButton.disabled = false;
  updateAttendanceSyncHint();
  elements.attendanceDialog.showModal();
}

function updateAttendanceSyncHint() {
  elements.attendanceSyncHint.textContent = elements.attendanceStatus.value === 'teacher_confirmed'
    ? 'Có mặt: Progress Log sẽ gửi yêu cầu ghi Portal sau khi lưu. Nếu Portal đã có trạng thái khác, hệ thống dừng để kiểm tra, không tự ghi đè.'
    : 'Trạng thái này chỉ được lưu trong Progress Log; chưa thay đổi điểm danh trên Portal.';
}

function addReportSection(container, title, values) {
  if (!Array.isArray(values) || !values.length) return;
  const section = document.createElement('section');
  const heading = document.createElement('h3');
  heading.textContent = title;
  const list = document.createElement('ul');
  for (const value of values) {
    const item = document.createElement('li');
    item.textContent = typeof value === 'string' ? value : value?.text || '';
    if (item.textContent) list.append(item);
  }
  if (list.childElementCount) section.append(heading, list);
  container.append(section);
}

function openReport(student) {
  const report = student.latestReport;
  if (!report) return;
  const output = report.systemOutput || {};
  state.reportStudent = student;
  state.studentJourneyLink = '';
  elements.studentJourneyLinkStatus.textContent = 'Link không hết hạn. Chỉ mất hiệu lực khi được thay hoặc thu hồi.';
  elements.reportStudentName.textContent = student.discriminator
    ? `${student.name} · ${student.discriminator}`
    : student.name;
  elements.reportScope.textContent = `Buổi ${report.fromSessionNumber}–${report.toSessionNumber}`;
  elements.reportSystemContent.replaceChildren();
  addReportSection(elements.reportSystemContent, 'Điều đã tiến bộ', output.progress);
  addReportSection(elements.reportSystemContent, 'Điều còn lặp lại', output.recurringIssues);
  if (output.nextAction?.text) addReportSection(elements.reportSystemContent, 'Một việc tiếp theo', [output.nextAction]);
  if (!elements.reportSystemContent.childElementCount) {
    const fallback = document.createElement('p');
    fallback.textContent = report.systemMarkdown || 'Hệ thống chưa có đủ dữ liệu để kết luận.';
    elements.reportSystemContent.append(fallback);
  }
  elements.reportHumanNote.value = report.humanNote || '';
  const sent = report.delivery?.status === 'sent';
  elements.reportDeliveryStatus.textContent = sent
    ? `Đã xác nhận gửi lúc ${new Date(report.delivery.sentAt).toLocaleString('vi-VN')}.`
    : 'Chưa xác nhận đã gửi.';
  elements.markReportDeliveredButton.hidden = sent;
  elements.markReportDeliveredButton.disabled = !elements.reportHumanNote.value.trim();
  elements.reportDialog.showModal();
}

function studentJourneyUrl(accessToken) {
  const url = new URL('journey.html', window.location.href);
  url.hash = new URLSearchParams({ access: accessToken }).toString();
  return url.toString();
}

async function copyStudentJourneyLink() {
  const student = state.reportStudent;
  if(student&&state.dashboard?.classId)manageJourney({classId:state.dashboard.classId,studentRef:student.studentRef},student.name);
}

async function sendDraftFeedback() {
  const student = state.draftStudent;
  const assignmentId = state.dashboard?.assignmentId;
  const noteText = elements.draftSpeakingFeedback.value.trim();
  if (!student || !assignmentId || !elements.draftDialog.open) return;
  if (noteText && noteText === student.teacherSessionFeedback?.noteText) {
    elements.draftFeedbackStatus.textContent = 'Nhận xét này đã được gửi.';
    return;
  }
  if (!noteText || noteText.length > 500) {
    elements.draftFeedbackStatus.textContent = 'Hãy viết nhận xét từ 1 đến 500 ký tự.';
    return;
  }
  elements.sendDraftFeedbackButton.disabled = true;
  elements.draftSpeakingFeedback.disabled = true;
  elements.draftFeedbackStatus.textContent = 'Đang gửi nhận xét…';
  try {
    const payload = await apiRequest('/teacher/session-feedback', {
      method: 'PUT',
      body: {
        assignmentId, studentRef: student.studentRef, noteText,
        expectedRevision: Number(student.teacherSessionFeedback?.revision || 0),
        operationId: state.feedbackOperationId
      }
    });
    if (payload.feedback?.studentRef !== student.studentRef || payload.feedback.noteText !== noteText) {
      throw new Error('Nhận xét lưu không khớp học viên; hãy tải lại trước khi gửi tiếp.');
    }
    student.teacherSessionFeedback = payload.feedback;
    if (state.draftStudent !== student || state.dashboard?.assignmentId !== assignmentId
      || !elements.draftDialog.open) return;
    state.feedbackOperationId = crypto.randomUUID();
    elements.draftFeedbackStatus.textContent = `Đã gửi đến tổng hợp của học viên · bản ${payload.feedback.revision}.`;
  } catch (error) {
    elements.draftFeedbackStatus.textContent = `Chưa xác nhận đã gửi: ${error.message}`;
  } finally {
    elements.sendDraftFeedbackButton.disabled = false;
    elements.draftSpeakingFeedback.disabled = false;
  }
}

async function copyDraftJourneyLink() {
  const student = state.draftStudent;
  if(student&&state.dashboard?.classId)manageJourney({classId:state.dashboard.classId,studentRef:student.studentRef},student.name);
}

async function saveTeacherHumanNote() {
  const student = state.reportStudent;
  const report = student?.latestReport;
  const noteText = elements.reportHumanNote.value.trim();
  if (!student || !report || !noteText) {
    setNotice('Hãy viết một lời nhắn thật, ngắn gọn trước khi gửi tổng kết.', 'error');
    return;
  }
  elements.saveTeacherNoteButton.disabled = true;
  try {
    await apiRequest('/teacher/reports/human-note', {
      method: 'PUT',
      body: {
        reportId: report.reportId,
        assignmentId: state.dashboard.assignmentId,
        studentRef: student.studentRef,
        noteText
      }
    });
    report.humanNote = noteText;
    elements.markReportDeliveredButton.disabled = false;
    setNotice('Đã lưu lời nhắn thật của giảng viên.');
  } catch (error) {
    setNotice(error.message, 'error');
  } finally {
    elements.saveTeacherNoteButton.disabled = false;
  }
}

async function markReportDelivered() {
  const student = state.reportStudent;
  const report = student?.latestReport;
  if (!student || !report) return;
  elements.markReportDeliveredButton.disabled = true;
  try {
    await apiRequest('/teacher/reports/delivery', {
      method: 'POST',
      body: {
        reportId: report.reportId,
        assignmentId: state.dashboard.assignmentId,
        studentRef: student.studentRef,
        operationId: crypto.randomUUID()
      }
    });
    elements.reportDeliveryStatus.textContent = 'Đã xác nhận gửi.';
    elements.markReportDeliveredButton.hidden = true;
    await loadDashboard();
  } catch (error) {
    setNotice(error.message, 'error');
  } finally {
    elements.markReportDeliveredButton.disabled = false;
  }
}

function buildStudentRow(student) {
  const live = state.liveByStudent.get(student.studentRef);
  const row = document.createElement('div');
  row.className = 'student-row';
  const copy = document.createElement('div');
  copy.className = 'student-copy';
  const name = document.createElement('b');
  name.textContent = student.discriminator ? `${student.name} · ${student.discriminator}` : student.name;
  const heading=document.createElement('div');heading.className='student-name-heading';heading.append(name);
  if(state.dashboard.journeyCommentsEnabled){const journey=document.createElement('button');journey.type='button';
    journey.className='mini-action';journey.textContent='Hành trình riêng ↗';
    journey.addEventListener('click',()=>viewJourney({classId:state.dashboard.classId,studentRef:student.studentRef},student.name));heading.append(journey);}
  const detail = document.createElement('small');
  const submissionText = student.submissionId
    ? (student.completeness === 'complete' ? 'Đã nộp phiếu · đủ câu trả lời' : 'Đã nộp phiếu · còn câu trống')
    : 'Chưa nộp';
  detail.textContent = submissionText;
  if (!student.submissionId && student.checkpoints?.length) {
    detail.textContent = `Đã nộp ${student.checkpoints.length} phần · chưa nộp phiếu cuối`;
  } else if (!student.submissionId && live?.draftRevision > 0) {
    detail.textContent = `Đang nhập · bản lưu ${live.draftRevision} lúc ${formatSavedAt(live.draftUpdatedAt)}`;
  }
  copy.append(heading, detail);
  const blocks = state.dashboard?.definition?.blocks || [];
  const listeningBlock = blocks.find(block => (block.items || []).some(item =>
    (item.skillCodes || []).includes('listening') && item.maxScore > 0));
  const listeningScore = (student.checkpointScores || []).find(score =>
    score.blockId === listeningBlock?.blockId);
  if (listeningScore) {
    const score = document.createElement('span');
    score.className = 'student-listening-score';
    score.textContent = `Listening ${listeningScore.correct}/${listeningScore.total} câu đúng`;
    copy.insertBefore(score, detail);
  }
  if (blocks.length) {
    const progress = document.createElement('div');
    progress.className = 'student-block-progress';
    for (const [index, block] of blocks.entries()) {
      const submitted = (student.submissionId && student.completeness === 'complete')
        || (student.checkpoints || []).some(item => item.blockId === block.blockId);
      const draftAnswers = live?.draftResponses || {};
      const typing = (block.items || []).some(item => {
        const answer = draftAnswers[item.itemVersionId];
        return Array.isArray(answer)
          ? answer.some(value => String(value ?? '').trim())
          : answer !== undefined && String(answer ?? '').trim();
      });
      const release = (state.dashboard.blockReleases || []).find(item => item.blockId === block.blockId);
      const stateLabel = submitted ? 'Đã nộp' : typing ? 'Đang nhập' : release?.status === 'locked' ? 'Chưa mở' : 'Chưa nộp';
      const chip = document.createElement('span');
      chip.className = `block-progress-pill ${submitted ? 'submitted' : typing ? 'typing' : ''}`;
      chip.textContent = `Phần ${index + 1}: ${stateLabel}`;
      progress.append(chip);
    }
    copy.append(progress);
  }
  if (student.portalSync || ['self_confirmed', 'teacher_confirmed'].includes(student.attendanceStatus)) {
    const portal = document.createElement('small');
    portal.className = `portal-sync-status${student.portalSync?.status === 'complete' ? ' complete' : ''}`;
    portal.textContent = {
      complete: student.portalSync?.readbackAt ? 'Portal: đã đối chiếu Có mặt' : 'Portal: trạng thái cũ cần đối chiếu',
      queued: 'Portal: đang chờ đồng bộ',
      processing: 'Portal: đang đồng bộ',
      retry_wait: 'Portal: đang thử lại',
      review_required: 'Portal: cần đối soát buổi điểm danh',
      failed: 'Portal: đồng bộ lỗi'
    }[student.portalSync?.status] || 'Portal: chưa có xác nhận đồng bộ';
    if (student.portalSync?.reviewReason === 'teacher_decision') {
      portal.textContent = 'Portal: đã dừng yêu cầu điểm danh theo điều chỉnh của giảng viên.';
    } else if (student.portalSync?.reviewReason === 'teacher_decision_during_processing') {
      portal.textContent = 'Portal: giảng viên đã đổi điểm danh khi đang đồng bộ; cần đối chiếu kết quả.';
    }
    if (student.portalSync?.reviewRequired) portal.textContent = student.portalSync.reviewReason === 'write_outcome_unknown'
      ? 'Portal: chưa xác định kết quả lần ghi trước; cần đối soát, chưa ghi lại.'
      : 'Portal: cần đối soát buổi điểm danh; giữ nguyên đích đã ghi.';
    if (student.portalSync?.targetSessionId) portal.textContent += ` · Buổi ERP ${student.portalSync.targetSessionId}`;
    copy.append(portal);
  }
  const status = document.createElement('span');
  status.className = `status-pill${['self_confirmed', 'teacher_confirmed'].includes(student.attendanceStatus) ? ' good' : ''}`;
  status.textContent = attendanceLabel(student.attendanceStatus);
  const actions = document.createElement('div');
  actions.className = 'student-actions';
  if (state.dashboard.journeyCommentsEnabled) {
    const draftButton = document.createElement('button');
    draftButton.className = 'button draft-button';
    draftButton.type = 'button';
    draftButton.textContent = student.sessionComment?.visibility==='visible' ? 'Nhận xét' : 'Thêm nhận xét';
    draftButton.addEventListener('click', () => openDraft(student,true));
    actions.append(draftButton);
  }
  if (student.latestReport) {
    const reportButton = document.createElement('button');
    reportButton.className = 'button report-button';
    reportButton.type = 'button';
    reportButton.textContent = 'Xem tổng kết';
    reportButton.addEventListener('click', () => openReport(student));
    actions.append(reportButton);
  }
  const attendanceButton = document.createElement('button');
  attendanceButton.className = 'button';
  attendanceButton.type = 'button';
  attendanceButton.textContent = 'Điều chỉnh';
  attendanceButton.addEventListener('click', () => openAttendance(student));
  actions.append(attendanceButton);
  row.append(copy, status, actions);
  const note=commentPanel(student.sessionComment,{compact:true});if(note)row.append(note);
  row.tabIndex=0;row.setAttribute('role','group');row.setAttribute('aria-label','Bài làm của '+student.name);
  row.addEventListener('click',event=>{if(event.target.closest('button,a,input,textarea,select,summary')||window.getSelection()?.toString())return;openDraft(student);});
  row.addEventListener('keydown',event=>{if(event.target===row&&['Enter',' '].includes(event.key)){event.preventDefault();openDraft(student);}});
  return row;
}

function speakingTarget(dashboard,student){
  return {classId:dashboard.classId,studentRef:student.studentRef,sessionNumber:dashboard.sessionNumber,
    ...(dashboard.portalSessionId?{assignmentId:dashboard.assignmentId,portalSessionId:dashboard.portalSessionId}:{})};
}

function renderStudentList() {
  const tab=THUY_UI&&document.getElementById('thuyResultsStudents');
  if(tab){
    const title=state.dashboard?.results?.speaking?'Kết quả của từng học viên':'Nhận xét cá nhân';
    if(tab.textContent!==title)tab.textContent=title;
  }
  if(THUY_UI&&state.thuyMode==='results'&&state.dashboard?.results?.speaking){
    const dashboard=state.dashboard;
    const canEdit=state.classes.some(row=>String(row.class_id)===String(dashboard.classId)&&row.can_manage===true);
    renderSpeakingRoster(elements.studentList,{dashboard,reviewerKey:state.reviewer.email,liveByStudent:state.liveByStudent,
      canEdit,onOpen:openDraft,hasDraft:student=>hasLocalCommentDraft(speakingTarget(dashboard,student),state.reviewer.email),
      mount:(cell,student)=>{
        cell.dataset.assignment=dashboard.assignmentId;
        mountCommentEditor(cell,cell,speakingTarget(dashboard,student),student.name,student.sessionComment,
          false,dashboard.displaySessionNumber,true);
      }});
    return;
  }
  if(THUY_UI&&state.dashboard){renderThuyRoster(elements.studentList,{dashboard:state.dashboard,liveByStudent:state.liveByStudent,
    mode:state.thuyMode||'progress',
    query:state.thuySearch||'',filter:state.thuyFilter||'all',onQuery:value=>{state.thuySearch=value;renderStudentList();},
    onFilter:value=>{state.thuyFilter=value;renderStudentList();},onOpen:openDraft,onAttendance:canAdjustAttendance()?openAttendance:null});return;}
  const dashboard=state.dashboard;
  paintWhenChanged(elements.studentList,[dashboard?.assignmentId,dashboard?.journeyCommentsEnabled,
    dashboard?.blockReleases,dashboard?.students,[...state.liveByStudent]],()=>
    elements.studentList.replaceChildren(...(dashboard?.students || []).map(buildStudentRow)));
}

async function loadLiveDrafts({ quiet = false } = {}) {
  const assignmentId = state.dashboard?.assignmentId;
  if (!assignmentId || state.liveLoadingFor === assignmentId) return;
  const generation = state.dashboardGeneration;
  state.liveLoadingFor = assignmentId;
  try {
    const payload = await apiRequest(`/teacher/live-drafts?assignment=${encodeURIComponent(assignmentId)}`);
    if (generation !== state.dashboardGeneration || payload.live.assignmentId !== assignmentId) return;
    state.liveByStudent = new Map((payload.live.students || []).map(student => [student.studentRef, student]));
    for(const student of state.dashboard.students){const live=state.liveByStudent.get(student.studentRef);if(live&&Object.hasOwn(live,'sessionComment'))student.sessionComment=live.sessionComment;}
    elements.liveUpdatedAt.textContent = `Tự cập nhật mỗi 8 giây · bản lưu lúc ${formatSavedAt(payload.live.generatedAt)}`;
    renderStudentList();
    paintOpenDraft();return true;
  } catch (error) {
    if (!quiet) setNotice(`Chưa tải được bản nháp: ${error.message}`, 'error');
    return false;
  } finally {
    if (state.liveLoadingFor === assignmentId) state.liveLoadingFor = '';
  }
}

function currentJourneyPlanDates() {
  const dates = new Map(state.journeyPlanDateDraft || []);
  for (const select of elements.journeyPlanDates.querySelectorAll('select[data-erp-for-session]')) {
    const number = Number(select.dataset.erpForSession);
    if (select.dataset.date) dates.set(number, {
      sessionNumber: number, date: select.dataset.date,
      ...(select.value ? { erpSessionId: select.value } : {})
    });
    else dates.delete(number);
  }
  state.journeyPlanDateDraft = dates;
  return [...dates].sort(([left], [right]) => left - right)
    .map(([, item]) => item);
}

function journeyErpLabel(item) {
  const [year, month, day] = item.date.split('-');
  const weekday = new Date(Date.UTC(Number(year), Number(month) - 1, Number(day))).getUTCDay();
  if (item.statusCode === 2) return 'Buổi đã hủy · ' + day + '/' + month + '/' + year;
  return 'Buổi ERP ' + (item.numberSource === 'proposal' ? 'dự kiến ' : '')
    + item.erpSessionNumber + ' · ' + (weekday ? 'T' + (weekday + 1) : 'CN')
    + ' ' + day + '/' + month + '/' + year;
}

// Chỉ tạo đề xuất trên màn hình. Lịch lệch số dòng/mốc hoặc trạng thái chưa rõ cần người dạy ghép.
function proposeJourneyPlanDates(total, draft, schedule) {
  const dates = new Map(draft.map(item => [item.sessionNumber, { ...item }]));
  const sessions = (schedule.sessions || []).filter(item => item.proposalEligible);
  const used = new Set(draft.map(item => item.erpSessionId).filter(Boolean));
  const ambiguous = schedule.ambiguous || sessions.length !== Number(total)
    || new Set(sessions.map(item => item.erpSessionId)).size !== sessions.length
    || draft.some(item => item.erpSessionId
      && sessions.find(s => s.erpSessionId === item.erpSessionId)?.erpSessionNumber !== item.sessionNumber);
  if (ambiguous) return {dates:[...dates.values()],added:0,message:'Lịch hoặc mốc đã chốt cần đối chiếu; hãy chọn từng buổi ERP.'};
  let added = 0;
  sessions.forEach(item => {
    const number = item.erpSessionNumber;
    if (dates.has(number) || used.has(item.erpSessionId) || !item.proposalEligible) return;
    dates.set(number,{sessionNumber:number,date:item.date,erpSessionId:item.erpSessionId});
    used.add(item.erpSessionId); added += 1;
  });
  return {dates:[...dates.values()].sort((a,b)=>a.sessionNumber-b.sessionNumber),added,
    message:added ? 'Đã đề xuất ' + added + ' buổi; chưa lưu, giảng viên cần xác nhận.' : 'Giữ nguyên các buổi đã chọn.'};
}

function renderJourneyPlanDateInputs(totalSessions, sessionDates) {
  const total = Math.min(100, Math.max(1, Number(totalSessions) || 1));
  const dates = new Map(sessionDates.map(item => [item.sessionNumber, item]));
  const tests = new Set(elements.journeyPlanTests.value.split(/[\s,;]+/).map(Number));
  const available = state.journeyErpScheduleAssignmentId === currentJourneyContext()
    ? state.journeyErpSchedule : null;
  const rows = Array.from({ length: total }, (_, index) => {
    const number = index + 1;
    const label = document.createElement('label');
    const title = document.createElement('span');
    title.textContent = sessionHeading({sessionNumber:number,sessionKind:tests.has(number)?'test':'lesson'},(state.assignments||[]).find(a=>String(a.class_id)===String(state.journeyPlan?.classId||state.dashboard?.classId||elements.overviewClassSelect?.value)&&Number(a.session_number)===number));
    const saved = dates.get(number);
    const select = document.createElement('select');
    select.dataset.erpForSession = String(number);
    select.dataset.date = saved?.date || '';
    const empty = document.createElement('option');
    empty.value = '';
    empty.textContent = 'Chưa chọn buổi ERP';
    select.append(empty);
    if (saved?.erpSessionId && !available?.sessions.some(item => item.erpSessionId === saved.erpSessionId)) {
      const missing = document.createElement('option');
      missing.value = saved.erpSessionId;
      missing.textContent = 'Buổi đã chốt · cần đối chiếu lại';
      select.append(missing);
    }
    for (const item of available?.sessions || []) {
      const option = document.createElement('option');
      option.value = item.erpSessionId;
      option.textContent = journeyErpLabel(item);
      option.disabled = ![0,1].includes(item.statusCode);
      select.append(option);
    }
    select.value = saved?.erpSessionId || '';
    label.append(title, select);
    const source = available?.sessions.find(item => item.erpSessionId === saved?.erpSessionId);
    const prior = state.journeyPlan?.sessionDates?.find(item => item.sessionNumber === number);
    if (saved?.erpSessionId && available && (!source || source.statusCode===2)) {
      const note=document.createElement('small');
      note.textContent=source?'ERP đã hủy mốc này; giữ bản chốt và chọn buổi bù sau khi đối chiếu.':'ERP không còn dòng đã chốt; không tự ghép buổi kế tiếp.';
      label.append(note);
    }
    const protectedNumbers=available?.usedSessionNumbers || available?.assignmentSessionNumbers || [];
    if (prior?.erpSessionId && protectedNumbers.includes(number)) {
      select.disabled = true;
      const lock = document.createElement('small');
      lock.textContent = 'Đã có lượt làm/điểm danh · giữ mốc đã chốt';
      label.append(lock);
    }
    if (saved?.date && (!source || source.date !== saved.date)) {
      const note = document.createElement('small');
      note.textContent = 'Ngày đã chốt: ' + saved.date + (source?' → ERP: '+source.date:'') + ' · chưa áp dụng';
      label.append(note);
      if (source && [0,1].includes(source.statusCode) && !protectedNumbers.includes(number)) {
        const accept = document.createElement('button');
        accept.type = 'button'; accept.className = 'button text-button';
        accept.textContent = 'Dùng ngày ERP mới (chưa lưu)';
        accept.addEventListener('click', () => {
          onJourneyPlanDateChange({target:select});
          renderJourneyPlanDateInputs(total, currentJourneyPlanDates());
        });
        label.append(accept);
      }
    } else if (saved && (!prior || prior.erpSessionId !== saved.erpSessionId || prior.date !== saved.date)) {
      const note = document.createElement('small'); note.textContent = 'Đề xuất/chỉnh sửa · chưa xác nhận'; label.append(note);
    }
    const timeChange=available?.scheduleChanges?.find(s=>s.sessionNumber===number && s.reason==='time_changed');
    if (timeChange) {
      const note=document.createElement('small');note.textContent='Giờ ERP đã đổi: '+timeChange.after.startsAt.slice(11,16)+'–'+timeChange.after.endsAt.slice(11,16)+' · chưa xác nhận';label.append(note);
      if (!protectedNumbers.includes(number)) {
        const accept=document.createElement('button');accept.type='button';accept.className='button text-button';accept.textContent='Ghi nhận giờ mới (chưa lưu)';
        accept.addEventListener('click',()=>{state.journeyPlanDirty=true;elements.journeyPlanStatus.textContent='Có giờ học mới cần xác nhận.';});label.append(accept);
      }
    }
    return label;
  });
  elements.journeyPlanDates.replaceChildren(...rows);
}

function currentJourneyTestSources() {
  const draft = new Map(state.journeyTestSourceDraft || []);
  for (const select of elements.journeyPlanTestSources.querySelectorAll('select[data-test-session]')) {
    const number = Number(select.dataset.testSession);
    if (select.value) draft.set(number, select.value);
    else draft.delete(number);
  }
  state.journeyTestSourceDraft = draft;
  return [...draft].sort(([left], [right]) => left - right)
    .map(([sessionNumber, testSlug]) => ({ sessionNumber, testSlug }));
}

function renderJourneyTestSourceInputs(testSources) {
  const numbers = [...new Set(elements.journeyPlanTests.value.split(/[\s,;]+/)
    .map(Number).filter(number => Number.isInteger(number) && number > 0))].sort((a, b) => a - b);
  const byNumber = new Map(testSources.map(item => [item.sessionNumber, item.testSlug]));
  const available = state.journeyTestSourcesAssignmentId === currentJourneyContext()
    ? state.journeyTestSources : null;
  const rows = numbers.map(number => {
    const label = document.createElement('label');
    const title = document.createElement('span');
    title.textContent = 'Buổi Test ' + number;
    const select = document.createElement('select');
    select.dataset.testSession = String(number);
    const empty = document.createElement('option');
    empty.value = '';
    empty.textContent = 'Chưa ghép bài Test';
    select.append(empty);
    const selected = byNumber.get(number) || '';
    if (selected && !available?.tests.some(item => item.testSlug === selected)) {
      const missing = document.createElement('option');
      missing.value = selected;
      missing.textContent = selected + ' · cần đối chiếu lại';
      select.append(missing);
    }
    for (const item of available?.tests || []) {
      const option = document.createElement('option');
      option.value = item.testSlug;
      const evidence = item.classEvidence === 'result'
        ? item.studentsWithResult + ' học viên có kết quả'
        : item.classEvidence === 'roster'
          ? 'đã có danh sách lớp, chưa có kết quả'
          : 'chưa có dấu hiệu của lớp này';
      option.textContent = item.title + ' · ' + evidence;
      select.append(option);
    }
    select.value = selected;
    label.append(title, select);
    return label;
  });
  elements.journeyPlanTestSources.replaceChildren(...rows);
}

function currentJourneyContext() {
  return elements.overviewPanel && !elements.overviewPanel.hidden
    ? (elements.overviewClassSelect.value?'class:'+elements.overviewClassSelect.value:'')
    : elements.assignmentSelect.value;
}

function journeyContextQuery(context) {
  return context.startsWith('class:')?'classId='+encodeURIComponent(context.slice(6))
    :'assignment='+encodeURIComponent(context);
}

function journeyContextBody(context) {
  return context.startsWith('class:')?{classId:context.slice(6)}:{assignmentId:context};
}

async function loadJourneyErpSchedule() {
  if(state.journeyPlan?.portalManaged)return;
  const assignmentId = currentJourneyContext();
  if (!assignmentId || !state.journeyPlan || state.journeyPlanAssignmentId !== assignmentId) return;
  const generation = ++state.journeyErpScheduleGeneration;
  state.journeyErpScheduleController?.abort();
  const controller = new AbortController();
  state.journeyErpScheduleController = controller;
  const timeout = setTimeout(() => controller.abort(), 20_000);
  elements.loadJourneyErpScheduleButton.disabled = true;
  elements.journeyErpScheduleStatus.textContent = 'Đang đọc lịch ERP…';
  try {
    const payload = await apiRequest('/teacher/erp-schedule?' + journeyContextQuery(assignmentId), {signal:controller.signal});
    if (generation !== state.journeyErpScheduleGeneration
      || currentJourneyContext() !== assignmentId) return;
    if(String(payload.schedule.classId)!==String(state.journeyPlan.classId))throw new Error('Lịch ERP không khớp lớp đang mở.');
    const draft = currentJourneyPlanDates();
    state.journeyErpSchedule = payload.schedule;
    state.journeyErpScheduleAssignmentId = assignmentId;
    if (!state.journeyPlan.totalSessions && !state.journeyPlanDirty && payload.schedule.sessions.length) {
      elements.journeyPlanTotal.value = Math.max(state.journeyPlan.highestKnownSession,
        payload.schedule.sessions.filter(item => item.proposalEligible).length);
    }
    const proposal = proposeJourneyPlanDates(elements.journeyPlanTotal.value, draft, payload.schedule);
    state.journeyPlanDateDraft = new Map(proposal.dates.map(item=>[item.sessionNumber,item]));
    if (proposal.added) state.journeyPlanDirty = true;
    renderJourneyPlanDateInputs(elements.journeyPlanTotal.value, proposal.dates);
    const byId = new Map(payload.schedule.sessions.map(item => [item.erpSessionId, item]));
    const changed = draft.filter(item => item.erpSessionId
      && byId.get(item.erpSessionId)?.date !== item.date).length;
    elements.journeyErpScheduleStatus.textContent = 'Đã đọc ' + payload.schedule.sessions.length
      + ' buổi ERP. ' + proposal.message
      + (changed ? ' Có ' + changed + ' buổi cần đối chiếu lại vì dòng ERP thiếu hoặc ngày đã đổi.' : '');
  } catch (error) {
    if (generation !== state.journeyErpScheduleGeneration
      || currentJourneyContext() !== assignmentId) return;
    state.journeyErpSchedule = null;
    elements.journeyErpScheduleStatus.textContent = (error.name === 'AbortError' ? 'Đọc lịch quá thời gian chờ.' : error.message)
      + ' Bản chỉnh vẫn được giữ; hãy đọc lại lịch trước khi xác nhận.';
  } finally {
    clearTimeout(timeout);
    if (generation === state.journeyErpScheduleGeneration) elements.loadJourneyErpScheduleButton.disabled = false;
  }
}

async function loadJourneyTestSources() {
  const assignmentId = currentJourneyContext();
  if (!assignmentId || !state.journeyPlan || state.journeyPlanAssignmentId !== assignmentId) return;
  const generation = ++state.journeyTestSourcesGeneration;
  elements.loadJourneyTestSourcesButton.disabled = true;
  elements.journeyTestSourcesStatus.textContent = 'Đang đọc nguồn Test…';
  try {
    const payload = await apiRequest('/teacher/test-sources?' + journeyContextQuery(assignmentId));
    if (generation !== state.journeyTestSourcesGeneration
      || currentJourneyContext() !== assignmentId) return;
    const draft = currentJourneyTestSources();
    state.journeyTestSources = payload.sources;
    state.journeyTestSourcesAssignmentId = assignmentId;
    renderJourneyTestSourceInputs(draft);
    elements.journeyTestSourcesStatus.textContent = 'Có ' + payload.sources.tests.length
      + ' bài Test có thể ghép. Bài chưa có kết quả cần giảng viên kiểm đúng nguồn của lớp trước khi chọn.';
  } catch (error) {
    if (generation !== state.journeyTestSourcesGeneration
      || currentJourneyContext() !== assignmentId) return;
    elements.journeyTestSourcesStatus.textContent = 'Chưa đọc được nguồn Test: ' + error.message;
  } finally {
    if (generation === state.journeyTestSourcesGeneration) elements.loadJourneyTestSourcesButton.disabled = false;
  }
}

function onJourneyPlanDateInput(event) {
  if (!event.target?.matches?.('select[data-erp-for-session]')) return;
}

function onJourneyPlanDateChange(event) {
  if (!event.target?.matches?.('select[data-erp-for-session]')) return;
  const selected = state.journeyErpSchedule?.sessions.find(item => item.erpSessionId === event.target.value);
  if (selected) {
    event.target.dataset.date = selected.date;
  } else if (!event.target.value) {
    event.target.dataset.date = '';
  }
  state.journeyPlanDirty = true;
  elements.journeyPlanStatus.textContent = 'Có thay đổi chưa lưu.';
}

function renderJourneyPlan(plan) {
  const assignmentId = currentJourneyContext();
  if (state.journeyPlanAssignmentId !== assignmentId) {
    state.journeyErpSchedule = null;
    state.journeyErpScheduleAssignmentId = '';
    state.journeyErpScheduleGeneration += 1;
    state.journeyTestSources = null;
    state.journeyTestSourcesAssignmentId = '';
    state.journeyTestSourcesGeneration += 1;
  }
  state.journeyPlan = plan;
  state.journeyPlanAssignmentId = assignmentId;
  state.journeyPlanDirty = false;
  state.journeyPlanConflict=null;elements.journeyPlanConflict.hidden=true;elements.journeyPlanConflict.replaceChildren();
  elements.journeyPlanTotal.value = plan.totalSessions || Math.max(plan.highestKnownSession, 1);
  elements.journeyPlanTotal.readOnly=plan.portalManaged===true;
  elements.journeyPlanDatesDetails.hidden=plan.portalManaged===true;
  elements.saveJourneyPlanButton.textContent=plan.portalManaged?'Lưu cấu hình Test':'Xác nhận kế hoạch lớp';
  elements.journeyPlanTests.value = plan.testSessionNumbers.join(', ');
  state.journeyPlanDateDraft = new Map((plan.sessionDates || []).map(item => [item.sessionNumber, item]));
  state.journeyTestSourceDraft = new Map((plan.testSources || []).map(item => [item.sessionNumber, item.testSlug]));
  renderJourneyPlanDateInputs(elements.journeyPlanTotal.value, plan.sessionDates || []);
  renderJourneyTestSourceInputs(plan.testSources || []);
  elements.journeyErpScheduleStatus.textContent = 'Chưa đối chiếu lại lịch ERP.';
  elements.journeyTestSourcesStatus.textContent = 'Chưa đọc nguồn Test.';
  elements.journeyPlanForm.hidden = false;
  elements.journeyPlanStatus.textContent = plan.portalManaged?'Ngày học và thứ tự buổi cập nhật từ Portal.'
    :plan.revision
    ? 'Đã xác nhận ' + plan.totalSessions + ' buổi · sửa lần ' + plan.revision
    : 'Chưa xác nhận; Journey chỉ hiện các mốc đã có bằng chứng.';
}

async function loadJourneyPlan({ force = false } = {}) {
  const assignmentId = currentJourneyContext();
  if (!assignmentId) {
    ++state.journeyPlanGeneration;
    elements.journeyPlanForm.hidden = true;
    return;
  }
  if (state.journeyPlanDirty && !force && !elements.journeyPlanForm.hidden
    && state.journeyPlanAssignmentId === assignmentId) return;
  if(state.journeyPlan&&state.journeyPlanDirty)cacheJourneyPlanDraft();
  const generation = ++state.journeyPlanGeneration;
  if (state.journeyPlanAssignmentId !== assignmentId) {
    elements.journeyPlanConflict.hidden = true;
    elements.journeyPlanTests.setCustomValidity?.('');
  }
  const classId=assignmentId.startsWith('class:')?assignmentId.slice(6):String(state.assignments.find(row=>row.assignment_id===assignmentId)?.class_id||'');
  if(!canManageClass(classId)){
    elements.journeyPlanForm.hidden=true;
    elements.journeyPlanStatus.textContent='Bạn đang xem lớp này ở chế độ chỉ đọc.';
    return;
  }
  const cached=state.journeyPlanDrafts.get(classId);
  if(cached&&!force){
    renderJourneyPlan(cached.plan);elements.journeyPlanTotal.value=cached.total;elements.journeyPlanTests.value=cached.tests;
    state.journeyPlanDateDraft=new Map(cached.dates.map(row=>[row.sessionNumber,row]));
    state.journeyTestSourceDraft=new Map(cached.testSources.map(row=>[row.sessionNumber,row.testSlug]));
    state.journeyErpSchedule=cached.schedule;state.journeyErpScheduleAssignmentId=assignmentId;
    state.journeyTestSources=cached.sources;state.journeyTestSourcesAssignmentId=assignmentId;state.journeyPlanDirty=true;
    renderJourneyPlanDateInputs(cached.total,cached.dates);renderJourneyTestSourceInputs(cached.testSources);
    elements.journeyPlanStatus.textContent='Đã khôi phục phần chỉnh chưa lưu của lớp này trong phiên.';
    if(elements.journeyPlanDatesDetails.open)void loadJourneyErpSchedule();return;
  }
  if(force)state.journeyPlanDrafts.delete(classId);
  if (state.journeyPlanAssignmentId !== assignmentId) {
    elements.journeyPlanForm.hidden = true;
    elements.journeyPlanStatus.textContent = 'Đang tải kế hoạch lớp…';
  }
  try {
    const payload = await apiRequest('/teacher/journey-plan?' + journeyContextQuery(assignmentId));
    if (generation !== state.journeyPlanGeneration || currentJourneyContext() !== assignmentId) return;
    renderJourneyPlan(payload.plan);
    if (elements.journeyPlanDatesDetails.open) void loadJourneyErpSchedule();
  } catch (error) {
    if (generation !== state.journeyPlanGeneration || currentJourneyContext() !== assignmentId) return;
    elements.journeyPlanForm.hidden = true;
    elements.journeyPlanStatus.textContent = 'Chưa tải được kế hoạch: ' + error.message;
  }
}

// Giữ bản chỉnh theo ID lớp khi chuyển phiếu/tab/lớp; chỉ ở bộ nhớ phiên, xóa khi đăng xuất.
function cacheJourneyPlanDraft() {
  if(!state.journeyPlan||!state.journeyPlanDirty)return;
  state.journeyPlanDrafts.set(String(state.journeyPlan.classId),structuredClone({plan:state.journeyPlan,
    total:elements.journeyPlanTotal.value,tests:elements.journeyPlanTests.value,dates:currentJourneyPlanDates(),
    testSources:currentJourneyTestSources(),schedule:state.journeyErpSchedule,sources:state.journeyTestSources}));
}

function showJourneyPlanConflict(latest) {
  state.journeyPlanConflict=latest;const host=elements.journeyPlanConflict;host.replaceChildren();host.hidden=false;
  const heading=document.createElement('h3');heading.textContent='Đối chiếu kế hoạch mới nhất';host.append(heading);
  const info=document.createElement('p');info.textContent='Máy chủ: bản '+latest.revision+' · '+latest.totalSessions+' buổi · Test '+latest.testSessionNumbers.join(', ')+'. Phần đang chỉnh vẫn được giữ.';host.append(info);
  const local=new Map(currentJourneyPlanDates().map(row=>[row.sessionNumber,row]));
  const current=new Map((latest.sessionDates||[]).map(row=>[row.sessionNumber,row]));
  for(const number of new Set([...local.keys(),...current.keys()])){
    const left=local.get(number),right=current.get(number);
    if(left?.date===right?.date&&left?.erpSessionId===right?.erpSessionId)continue;
    const line=document.createElement('p');line.textContent='Buổi '+number+' · đang chỉnh: '+(left?.date||'chưa chọn')+' · máy chủ: '+(right?.date||'chưa chọn');host.append(line);
  }
  const use=document.createElement('button');use.type='button';use.className='button';use.textContent='Dùng kế hoạch máy chủ';
  use.addEventListener('click',()=>{
    if(!window.confirm('Bỏ phần chỉnh chưa lưu để dùng kế hoạch máy chủ vừa đối chiếu?'))return;
    state.journeyPlanDrafts.delete(String(latest.classId));renderJourneyPlan(latest);void loadJourneyErpSchedule();
  });
  const keep=document.createElement('button');keep.type='button';keep.className='button';keep.textContent='Giữ phần chỉnh để xác nhận lại';
  keep.addEventListener('click',()=>{
    if(!window.confirm('Giữ phần đang chỉnh và dùng phiên bản máy chủ vừa đối chiếu làm căn cứ lưu tiếp?'))return;
    state.journeyPlan=latest;state.journeyPlanConflict=null;host.hidden=true;state.journeyPlanDirty=true;
    cacheJourneyPlanDraft();elements.journeyPlanStatus.textContent='Đã đối chiếu bản '+latest.revision+'. Đọc lại lịch ERP trước khi xác nhận.';void loadJourneyErpSchedule();
  });host.append(use,keep);
}

async function saveJourneyPlan(event) {
  event.preventDefault();
  const plan = state.journeyPlan;
  if (!plan || state.journeyPlanAssignmentId !== currentJourneyContext()) return;
  const raw = elements.journeyPlanTests.value.trim();
  if (raw && !/^\d+(?:[\s,;]+\d+)*$/.test(raw)) {
    elements.journeyPlanTests.setCustomValidity('Nhập số buổi Test, cách nhau bằng dấu phẩy.');
    elements.journeyPlanTests.reportValidity();
    return;
  }
  const testSessionNumbers = raw ? [...new Set(raw.split(/[\s,;]+/).map(Number))]
    .sort((a, b) => a - b) : [];
  const totalSessions = Number(elements.journeyPlanTotal.value);
  if (!Number.isInteger(totalSessions) || !plan.portalManaged&&totalSessions < plan.highestKnownSession
    || testSessionNumbers.some(number => number < 1 || number > totalSessions)) {
    elements.journeyPlanStatus.textContent = 'Tổng số buổi phải bao gồm mọi mốc đã có dữ liệu và mọi buổi Test.';
    return;
  }
  const sessionDates = currentJourneyPlanDates();
  const testSources = currentJourneyTestSources()
    .filter(item => testSessionNumbers.includes(item.sessionNumber));
  if (!plan.portalManaged&&(!state.journeyErpSchedule?.fingerprint || state.journeyErpScheduleAssignmentId !== currentJourneyContext())) {
    elements.journeyPlanStatus.textContent = 'Hãy đọc lịch ERP trước khi xác nhận; bản chỉnh vẫn được giữ.';
    return;
  }
  if (!plan.portalManaged&&state.journeyErpScheduleAssignmentId === currentJourneyContext()) {
    const byId = new Map((state.journeyErpSchedule?.sessions || [])
      .map(item => [item.erpSessionId, item.date]));
    if (sessionDates.some(item => {
      const prior = plan.sessionDates?.find(s=>s.sessionNumber===item.sessionNumber);
      const changed = !prior || prior.erpSessionId!==item.erpSessionId || prior.date!==item.date;
      return changed && item.erpSessionId && byId.get(item.erpSessionId) !== item.date;
    })) {
      elements.journeyPlanStatus.textContent = 'Có ngày đã ghép không khớp lịch ERP. Hãy đối chiếu lại buổi đã chọn.';
      return;
    }
  }
  if (sessionDates.some(item => item.sessionNumber > totalSessions)) {
    elements.journeyPlanStatus.textContent = 'Còn ngày đã nhập ở buổi ngoài tổng số buổi. Hãy tăng tổng số buổi hoặc xóa ngày đó trước khi lưu.';
    return;
  }
  const assignmentId = state.journeyPlanAssignmentId;
  const body = { ...journeyContextBody(assignmentId), totalSessions,
    testSessionNumbers, testSources, sessionDates, expectedRevision: plan.revision,
    ...(plan.portalManaged?{}:{expectedScheduleFingerprint:state.journeyErpSchedule.fingerprint}) };
  const operationKey = JSON.stringify(body);
  if (state.journeyPlanOperation?.key !== operationKey)
    state.journeyPlanOperation = {key:operationKey,id:crypto.randomUUID()};
  body.operationId = state.journeyPlanOperation.id;
  elements.saveJourneyPlanButton.disabled = true;
  try {
    const payload = await apiRequest('/teacher/journey-plan', {
      method: 'PUT',
      body
    });
    if (currentJourneyContext() !== assignmentId) return;
    state.journeyPlanDrafts.delete(String(plan.classId));
    renderJourneyPlan(payload.plan);
    setNotice(plan.portalManaged?'Đã lưu cấu hình Test.':'Đã xác nhận kế hoạch buổi học cho cả lớp.');
  } catch (error) {
    if (currentJourneyContext() !== assignmentId) return;
    elements.journeyPlanStatus.textContent = 'Chưa lưu: ' + error.message;
    if (error.status === 409) {
      cacheJourneyPlanDraft();setNotice('Kế hoạch lớp đã thay đổi. Bản chỉnh vẫn được giữ; đối chiếu bản mới trước khi xác nhận.', 'error');
      try{const latest=await apiRequest('/teacher/journey-plan?'+journeyContextQuery(assignmentId));
        if(currentJourneyContext()===assignmentId)showJourneyPlanConflict(latest.plan);
      }catch{elements.journeyPlanStatus.textContent='Chưa đọc được bản mới; phần chỉnh vẫn còn. Hãy thử đọc lại sau.';}
    }
  } finally {
    elements.saveJourneyPlanButton.disabled = false;
  }
}

function renderTeacherSubmissionWindow(value) {
  const host = document.getElementById('teacherSubmissionWindow');
  if (!host) return;
  const now = performance.now();
  const window = observeSubmissionWindow(value, now);
  const message = THUY_UI && !windowCanSubmit(window, now) ? '' : submissionWindowMessage(window, now);
  if (host.textContent !== message) host.textContent = message;
  host.hidden = !message;
}

function applyLiveUpdate(update){
  if(update.assignmentId!==elements.assignmentSelect.value)throw Error('Phiếu đang xem đã đổi.');
  for(const value of [update.dashboard,update.live,update.analytics])if(value&&value.assignmentId!==update.assignmentId)throw Error('Dữ liệu không cùng phiếu.');
  const people=update.dashboard?.students||state.dashboard?.students||[];
  if(update.live?.students.some(s=>!people.some(person=>person.studentRef===s.studentRef)))throw Error('Học viên không thuộc phiếu đang xem.');
  if(update.dashboard){
    const previous=state.dashboard;state.dashboard=update.dashboard;syncCopyStudentLink();
    thuyLayout.count.textContent=state.dashboard.students.length+' học viên';
    thuyLayout.learner.href=new URL('./thuy.html#assignment='+state.dashboard.publicToken,location.href).href;
    elements.dashboardTitle.textContent=state.dashboard.title;
    renderTeacherSubmissionWindow(state.dashboard.submissionWindow);
    paintDashboardSections();
    if(!previous||update.full||JSON.stringify(previous.submissionWindow)!==JSON.stringify(state.dashboard.submissionWindow))assignmentManagement?.refresh();
    if(!THUY_UI&&previous?.assignmentId!==state.dashboard.assignmentId)void loadJourneyPlan();
  }
  if(update.live){
    if(!update.live.partial)state.liveByStudent.clear();
    for(const student of update.live.students)state.liveByStudent.set(student.studentRef,student);
    for(const student of state.dashboard.students){const live=state.liveByStudent.get(student.studentRef);if(live&&Object.hasOwn(live,'sessionComment'))student.sessionComment=live.sessionComment;}
  }
  if(update.analytics&&(!state.questionResponses||thuyReadView()==='overview')){
    const presentation=paintQuestionAnalytics(update.analytics,update.assignmentId);
    if(update.analytics.parts){
      performance.clearMarks('progress-log-question-analytics');
      const mark=performance.mark('progress-log-question-analytics',{detail:{revision:update.revision}});
      if(update.displayTiming&&presentation){
        const root=elements.questionAnalytics;
        const outcome=presentation.initial?'initial':update.full?'recovery':presentation.changed?'rendered':'unchanged';
        draftDisplayTimings.observe({assignmentId:update.assignmentId,timing:update.displayTiming,outcome,
          appliedAtMs:mark?performance.timeOrigin+mark.startTime:undefined,
          current:()=>presentation.current()&&root.isConnected&&!root.closest('[hidden]')&&
            elements.assignmentSelect.value===update.assignmentId&&thuyReadView()==='overview'});
      }
    }
  }
  if(update.dashboard||update.live){renderStudentList();paintOpenDraft();}
  elements.liveUpdatedAt.textContent='Dữ liệu máy chủ đã đọc lúc '+formatSavedAt(update.generatedAt)+'. Nháp chỉ xuất hiện sau khi máy chủ nhận.';
  setNotice('');
}
async function loadDashboard({ quiet = false } = {}) {
  const assignmentId = elements.assignmentSelect.value;
  const selected=state.assignments.find(a=>a.assignment_id===assignmentId);
  state.liveEnabled=state.liveAvailable&&selected?.live_updates_enabled===true;
  if(selected)try{history.replaceState(null,'',location.pathname+location.search+'#assignment='+encodeURIComponent(selected.public_token));}catch{/* URL không được chặn xử lý bài hoặc màn đang xem. */}
  if(state.attendanceContext?.assignmentId!==assignmentId&&elements.attendanceDialog.open)elements.attendanceDialog.close();
  if(state.dashboard?.assignmentId!==assignmentId){
    liveUpdates.stop();state.dashboardGeneration++;state.analyticsGeneration++;state.analyticsController?.abort();
    if(elements.draftDialog.open)elements.draftDialog.close();
    state.dashboard=null;state.dashboardRead=null;syncCopyStudentLink();state.liveByStudent.clear();elements.studentList.replaceChildren();clearThuyAnalytics(elements.questionAnalytics);elements.questionAnalytics.replaceChildren();elements.questionAnalyticsStatus.textContent='';
    elements.dashboardTitle.textContent=elements.liveUpdatedAt.textContent='';
    elements.dashboardSummary.replaceChildren();elements.blockControls.replaceChildren();
  }
  if (!assignmentId) {
    state.dashboard=null;assignmentManagement?.refresh();
    state.dashboardGeneration += 1;
    state.liveByStudent.clear();
    elements.dashboardTitle.textContent = 'Chưa có phiếu để theo dõi';
    renderTeacherSubmissionWindow(null);
    if(thuyLayout){
      thuyLayout.count.textContent='Chưa có phiếu';
      clearThuyAssignmentLink();
    }
    elements.dashboardSummary.replaceChildren();
    elements.studentList.replaceChildren();
    return;
  }
  if(state.liveEnabled){await liveUpdates.start(assignmentId);return;}
  const trace=beginScreen('teacher','dashboard',quiet?'background':'navigation');
  if (!quiet) setNotice('Đang tải tình hình lớp…');
  state.dashboardLoading += 1;
  const generation = ++state.dashboardGeneration;
  try {
    const payload = await apiRequest(`/teacher/dashboard?assignment=${encodeURIComponent(assignmentId)}`,{trace});
    if (generation !== state.dashboardGeneration) return;
    if(payload.dashboard?.assignmentId!==assignmentId||!Array.isArray(payload.dashboard.students)
      ||(selected?.class_id!=null&&String(payload.dashboard.classId)!==String(selected.class_id)))
      throw Error('Dữ liệu không khớp phiếu đang xem.');
    // Phiếu vừa giao chưa qua /options. Vẽ ngay rồi chỉ mở luồng khi máy chủ đã xác nhận.
    if(selected&&selected.live_updates_enabled==null&&typeof payload.liveUpdatesEnabled==='boolean'){
      selected.live_updates_enabled=payload.liveUpdatesEnabled;
    }
    const previousAssignmentId = state.dashboard?.assignmentId;
    state.dashboard = payload.dashboard;
    syncCopyStudentLink();
    if(THUY_UI){thuyLayout.count.textContent=state.dashboard.students.length+' học viên';thuyLayout.learner.href=new URL('./thuy.html#assignment='+state.dashboard.publicToken,location.href).href;thuyLayout.setPanel(elements.createPanel.hidden?(elements.overviewPanel.hidden?'dashboard':'overview'):'create');}
    assignmentManagement?.refresh();
    renderTeacherSubmissionWindow(state.dashboard.submissionWindow);
    if (previousAssignmentId !== assignmentId) {
      state.liveByStudent.clear();
      if(!THUY_UI)void loadJourneyPlan();
    }
    elements.dashboardTitle.textContent = THUY_UI?state.dashboard.title:state.dashboard.className+' · '+sessionHeading(state.dashboard,{title:state.dashboard.title||state.dashboard.definition?.title});
    paintDashboardSections();
    renderStudentList();trace?.board?.('poll',payload.boardRevision);trace?.ready();
    if (!quiet) setNotice(THUY_UI?'':`Đã cập nhật ${state.dashboard.students.length} học viên.`);
    if(state.liveAvailable&&selected?.live_updates_enabled===true&&!elements.dashboardPanel.hidden){
      state.liveEnabled=true;
      await liveUpdates.start(assignmentId);
      return;
    }
    const view=state.questionResponses?thuyReadView():'full';
    const results=await Promise.all([
      ...(view==='overview'?[]:[loadLiveDrafts({quiet:true})]),
      ...(view==='roster'?[]:[loadQuestionAnalytics(assignmentId,{quiet})])
    ]);
    if(generation!==state.dashboardGeneration)return;
    const ok=results.every(Boolean);
    if(ok)state.dashboardRead={assignmentId,at:Date.now()};
    paintConnection(connectionHost,elements.refreshDashboardButton,{kind:ok?'fallback':'partial',
      lastRead:state.dashboardRead?.assignmentId===assignmentId?state.dashboardRead.at:0});
  } catch (error) {
    if(generation!==state.dashboardGeneration)return;
    trace?.fail(error);
    if([401,403,404].includes(error.status)&&elements.assignmentSelect.value===assignmentId){clearDeniedView(error);return;}
    if(elements.assignmentSelect.value!==assignmentId)return;
    const lastRead=state.dashboardRead?.assignmentId===assignmentId?state.dashboardRead.at:0;
    paintConnection(connectionHost,elements.refreshDashboardButton,{kind:'partial',lastRead});
    setNotice('Chưa cập nhật được tình hình lớp. Bấm Làm mới để thử lại.', 'error');
  } finally {
    trace?.cancel(generation===state.dashboardGeneration?'superseded':'class_change');state.dashboardLoading -= 1;
  }
}

async function saveAttendance(event) {
  event.preventDefault();
  if (event.submitter?.value === 'cancel') {
    elements.attendanceDialog.close();
    return;
  }
  const context = state.attendanceContext;
  if (!context || context.saving || !canAdjustAttendance() || context.assignmentId !== state.dashboard.assignmentId ||
      context.assignmentId !== elements.assignmentSelect.value || context.authGeneration !== state.authGeneration) return;
  const pending = state.pendingAttendance.get(context.key);
  if (!pending && (!elements.attendanceReason.reportValidity() || !elements.attendanceReason.value.trim())) return;
  const request = pending || { assignmentId: context.assignmentId, studentRef: context.studentRef,
    status: elements.attendanceStatus.value, reason: elements.attendanceReason.value.trim(), operationId: context.operationId };
  const authStillValid = () => context.authGeneration === state.authGeneration;
  const isCurrent = () => authStillValid() && state.attendanceContext === context && context.assignmentId === elements.assignmentSelect.value;
  state.pendingAttendance.set(context.key,request);
  context.saving = true;
  elements.attendanceStatus.disabled = elements.attendanceReason.disabled = true;
  elements.saveAttendanceButton.disabled = true;
  try {
    const response = await apiRequest('/teacher/attendance/override', { method:'POST',body:request });
    if (authStillValid() && state.pendingAttendance.get(context.key) === request) state.pendingAttendance.delete(context.key);
    if (!isCurrent()) return;
    elements.attendanceDialog.close();
    await loadDashboard();
    if (authStillValid() && context.assignmentId === elements.assignmentSelect.value) setNotice(response.attendance.portalSyncQueued
      ? 'Đã lưu xác nhận. Portal đang được đồng bộ; xem trạng thái trong danh sách học viên.'
      : 'Đã lưu trong Progress Log.');
  } catch (error) {
    if ([400,401,403,404,422].includes(error.status) && authStillValid() && state.pendingAttendance.get(context.key) === request) {
      state.pendingAttendance.delete(context.key);
      context.operationId=crypto.randomUUID();
      if(isCurrent()) elements.attendanceStatus.disabled = elements.attendanceReason.disabled = false;
    }
    if (isCurrent()) setNotice(error.message, 'error');
  } finally {
    context.saving=false;
    if(isCurrent()) elements.saveAttendanceButton.disabled = false;
  }
}

async function copyStudentLink() {
  try {
    await navigator.clipboard.writeText(elements.studentLink.value);
    elements.copyLinkButton.textContent = 'Đã sao chép';
    window.setTimeout(() => { elements.copyLinkButton.textContent = 'Sao chép'; }, 1_500);
  } catch {
    elements.studentLink.select();
    setNotice('Trình duyệt chưa cho sao chép tự động; link đã được chọn để bạn sao chép.', 'error');
  }
}

function currentStudentLink() {
  return state.dashboard?.assignmentId===elements.assignmentSelect.value ? studentLink(state.dashboard.publicToken) : '';
}

function syncCopyStudentLink() {
  if(THUY_UI)elements.copyCurrentLinkButton.hidden=!currentStudentLink()||!canManageClass(state.dashboard?.classId);
}

function openCurrentStudentForm() {
  const link = currentStudentLink();
  if (link) window.open(link, '_blank', 'noopener,noreferrer');
}

async function previewAsStudent() {
  const assignmentId = state.dashboard?.assignmentId;
  if (!assignmentId) return;
  const tab = window.open('about:blank', '_blank');
  elements.previewStudentButton.disabled = true;
  try {
    const payload = await apiRequest('/teacher/demo-grants', {
      method: 'POST', body: { assignmentId }
    });
    const url = new URL(THUY_UI?'./demo/thuy.html':'./demo/', window.location.href);
    if(THUY_UI)url.searchParams.set('presentation','thuy');
    url.hash = new URLSearchParams({ grant: payload.grant }).toString();
    if (tab) { tab.opener = null; tab.location.replace(url.toString()); }
    else window.location.assign(url.toString());
  } catch (error) {
    if (tab) tab.close();
    setNotice(error.message, 'error');
  } finally {
    elements.previewStudentButton.disabled = false;
  }
}

async function copyCurrentStudentLink() {
  const link = currentStudentLink();
  if (!link) return;
  try {
    await navigator.clipboard.writeText(link);
    if(link!==currentStudentLink())return;
    copyCurrentLinkLabel.textContent = 'Đã sao chép';
    window.setTimeout(() => { copyCurrentLinkLabel.textContent = COPY_STUDENT_LINK_LABEL; }, 1_500);
  } catch {
    setNotice(`Không sao chép tự động được. Link học viên: ${link}`, 'error');
  }
}

let googleScriptLoading=false;
function initializeGoogle(attempt = 0) {
  if (!authView.needsLogin) return;
  if (!config.GOOGLE_CLIENT_ID) {
    setNotice('Chưa cấu hình Google Client ID.', 'error');
    return;
  }
  if (!window.google?.accounts?.id) {
    if(!googleScriptLoading){googleScriptLoading=true;const script=document.createElement('script');script.src='https://accounts.google.com/gsi/client';script.async=true;script.onerror=()=>{googleScriptLoading=false;script.remove();authView.failed(new Error('Không tải được đăng nhập Google. Hãy thử lại.'));};document.head.append(script);}
    if (attempt < 30) window.setTimeout(() => initializeGoogle(attempt + 1), 200);
    else setNotice('Không tải được nút đăng nhập Google.', 'error');
    return;
  }
  window.google.accounts.id.initialize({
    client_id: config.GOOGLE_CLIENT_ID,
    auto_select: loginPreference.read(),
    callback: async response => {
      if (!response.credential) return;
      clearTeacherLogin();
      const generation=state.authGeneration;
      authView.checking();
      const trace=beginScreen('teacher','classes','login');
      try {
        await sessionClient.login(response.credential);
        if(generation!==state.authGeneration){trace?.cancel();return;}
        state.authenticated = true;
        await loadWorkspace(trace);
        if(generation===state.authGeneration)authView.ready();
      } catch (error) {
        if(generation!==state.authGeneration){trace?.cancel();return;}
        trace?.fail(error);
        setNotice(error.message, 'error');
        authView.failed(error);
      }
    }
  });
  window.google.accounts.id.renderButton(elements.googleSignInButton, {
    theme: 'outline', size: 'large', shape: 'pill', text: 'signin_with', locale: 'vi'
  });
  if (loginPreference.read() && !state.authenticated) {
    window.google.accounts.id.prompt();
  }
}

function clearTeacherLogin({explicitLogout=false}={}) {
  state.activePanel=null;state.classPanel=null;state.panelScroll=new Map();state.suspendedDialogs=[];
  for(const dialog of [elements.draftDialog,elements.journeyDetailDialog]){if(dialog.open)dialog.close();dialog.hidden=false;}
  liveUpdates.stop();classPortal.replaceChildren();classPortal.hidden=true;
  state.liveEnabled=false;state.dashboardGeneration++;
  // Session expiry and class changes hide the editor but keep its owner-scoped drafts.
  if(explicitLogout && state.reviewer?.email)clearCommentDrafts(state.reviewer.email);
  document.querySelectorAll('.journey-link-dialog[open]').forEach(dialog=>dialog.close());
  closeThuyCommentDialogs();
  formEditor?.clear();
  editorRequest=editorWorkspace=restoreEditor=state.refreshClassLabels=null;
  state.dashboardRead=null;showClassReadWarning();
  editorHost.hidden=editorStatus.hidden=true;
  editorStatus.replaceChildren();
  assignmentManagement?.dispose();
  state.journeyPlanDrafts.clear();state.journeyPlanConflict=null;elements.journeyPlanConflict.hidden=true;
  state.analyticsController?.abort();state.journeyErpScheduleController?.abort();
  state.overviewGeneration+=1;state.analyticsGeneration+=1;state.detailGeneration+=1;
  state.overviewController?.abort();state.detailController?.abort();
  state.overview=null;state.thuyCourse=null;state.detailTarget=null;state.draftStudent=null;
  state.thuySearch='';state.thuyFilter='all';
  teacherCalendarWatcher.set(null,null);
  overviewCalendar.replaceChildren();overviewCalendar.hidden=true;
  for(const select of [elements.teacherClassSelect,elements.overviewClassSelect,elements.assignmentSelect,thuyLayout?.classes])select?.replaceChildren();
  if(thuyLayout){
    // The shared header is outside teacherWorkspace. A denied deep link must
    // not leave the previous class name on screen during or after an SSO change.
    thuyLayout.setPanel('classes');
    thuyLayout.count.textContent='';
    thuyLayout.learner.removeAttribute('href');
  }
  elements.dashboardTitle.textContent=elements.liveUpdatedAt.textContent=elements.questionAnalyticsStatus.textContent='';
  elements.blockControls.replaceChildren();
  clearThuyAnalytics(elements.questionAnalytics);
  elements.courseOverview.replaceChildren();elements.questionAnalytics.replaceChildren();elements.courseAnalytics.replaceChildren();elements.courseAnalyticsStatus.textContent="";elements.journeyDetailContent.replaceChildren();
  if(elements.journeyDetailDialog.open) elements.journeyDetailDialog.close();
  state.authGeneration += 1;
  state.authenticated = false;
  journeyAnalytics?.stop();
  state.reviewer = null;
  state.classes = [];
  state.assignments = [];
  state.library = [];
  state.dashboard = null;
  state.liveByStudent.clear();
  state.journeyPlan = null;
  state.journeyPlanAssignmentId = '';
  state.journeyPlanGeneration += 1;
  state.journeyPlanDirty = false;
  state.journeyPlanDateDraft = new Map();
  state.journeyTestSourceDraft = new Map();
  state.journeyErpSchedule = null;
  state.journeyErpScheduleAssignmentId = '';
  state.journeyErpScheduleGeneration += 1;
  state.journeyTestSources = null;
  state.journeyTestSourcesAssignmentId = '';
  state.journeyTestSourcesGeneration += 1;
  elements.journeyPlanForm.hidden = true;
  elements.teacherName.textContent = 'Chưa đăng nhập';
  elements.teacherAccessView.hidden = false;
  elements.teacherWorkspace.hidden = true;
  for (const id of ['studentList', 'questionLibrary', 'classInsights', 'dashboardSummary', 'draftAnswers']) elements[id].replaceChildren();
  state.pendingAttendance.clear();
  state.attendanceContext=null;
  for (const id of ['attendanceDialog', 'reportDialog', 'draftDialog']) if (elements[id].open) elements[id].close();
}

elements.createTab.addEventListener('click', () => switchPanel('create'));
elements.dashboardTab.addEventListener('click', () => switchPanel('dashboard'));
elements.overviewTab.addEventListener('click',()=>switchPanel('overview'));
elements.overviewClassSelect.addEventListener('change',()=>{void loadCourseOverview();void loadJourneyPlan();});
elements.overviewFilter.addEventListener('change',paintCourseOverview);
elements.refreshOverviewButton.addEventListener('click',()=>void loadCourseOverview());
elements.openClassOverviewButton.addEventListener('click',()=>{
  const assignment=state.assignments.find(item=>item.assignment_id===elements.assignmentSelect.value);
  if(assignment) elements.overviewClassSelect.value=String(assignment.class_id);
  switchPanel('overview');
});
elements.retryJourneyDetailButton.addEventListener('click',()=>{
  if(state.detailTarget) void openJourneyDetail(state.detailTarget);
});
elements.journeyDetailDialog.addEventListener('close',()=>{
  if(elements.journeyDetailDialog.open)return; // Sự kiện đóng cũ không hủy lần mở nhanh tiếp theo.
  state.detailGeneration+=1;state.detailController?.abort();state.detailTarget=null;
  delete elements.journeyDetailDialog.dataset.summaryStudent;
  for(const row of elements.courseOverview.querySelectorAll('.thuy-selected-student'))row.classList.remove('thuy-selected-student');
  elements.journeyDetailContent.replaceChildren();
});
elements.publishForm.addEventListener('submit', event => void publishReflection(event));
elements.copyLinkButton.addEventListener('click', () => void copyStudentLink());
elements.assignmentSelect.addEventListener('change', () => void loadDashboard());
elements.journeyPlanForm.addEventListener('submit', event => void saveJourneyPlan(event));
elements.loadJourneyErpScheduleButton.addEventListener('click', () => void loadJourneyErpSchedule());
elements.loadJourneyTestSourcesButton.addEventListener('click', () => void loadJourneyTestSources());
elements.reloadJourneyPlanButton.addEventListener('click', () => {
  if (state.journeyPlanDirty && !window.confirm('Bỏ thay đổi chưa lưu và tải kế hoạch mới nhất?')) return;
  state.journeyPlanDirty = false;
  void loadJourneyPlan({ force: true });
});
for (const id of ['journeyPlanTotal', 'journeyPlanTests']) {
  elements[id].addEventListener('input', () => {
    state.journeyPlanDirty = true;
    elements.journeyPlanStatus.textContent = 'Có thay đổi chưa lưu.';
    elements.journeyPlanTests.setCustomValidity('');
    renderJourneyPlanDateInputs(elements.journeyPlanTotal.value, currentJourneyPlanDates());
    renderJourneyTestSourceInputs(currentJourneyTestSources());
  });
}
elements.journeyPlanDates.addEventListener('input', event => {
  onJourneyPlanDateInput(event);
  state.journeyPlanDirty = true;
  elements.journeyPlanStatus.textContent = 'Có thay đổi chưa lưu.';
});
elements.journeyPlanDates.addEventListener('change', onJourneyPlanDateChange);
elements.journeyPlanDatesDetails.addEventListener('toggle', () => {
  if (elements.journeyPlanDatesDetails.open) void loadJourneyErpSchedule();
});
elements.journeyPlanTestSources.addEventListener('change', () => {
  state.journeyPlanDirty = true;
  elements.journeyPlanStatus.textContent = 'Có thay đổi chưa lưu.';
});
// Chỉ chuyển vùng hiển thị của thống kê; dữ liệu và bộ đọc bài giữ nguyên.
function switchInsightTab(scores, focus = false) {
  elements.scoresPanel.hidden = !scores;
  elements.insightPanel.hidden = scores;
  for (const [button, selected] of [[elements.scoresTab, scores], [elements.insightTab, !scores]]) {
    button.setAttribute('aria-selected', String(selected));
    button.tabIndex = selected ? 0 : -1;
    if (focus && selected) button.focus();
  }
}
elements.scoresTab.addEventListener('click', () => switchInsightTab(true));
elements.insightTab.addEventListener('click', () => switchInsightTab(false));
for (const button of [elements.scoresTab, elements.insightTab]) {
  button.addEventListener('keydown', event => {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
    event.preventDefault();
    switchInsightTab(event.key === 'Home' || (event.key !== 'End' && button === elements.insightTab), true);
  });
}
elements.refreshDashboardButton.addEventListener('click', () => {
  if(!classPortal.hidden){void loadWorkspace().catch(error=>setNotice(error.message,'error'));return;}
  if(!elements.overviewPanel.hidden){void loadCourseOverview();return;}
  if(!elements.createPanel.hidden)return;
  const assignmentId=elements.assignmentSelect.value;
  const refresh=state.liveEnabled?liveUpdates.refresh({force:true}):loadDashboard();
  void Promise.resolve(refresh).then(()=>{
    if(state.questionResponses&&elements.assignmentSelect.value===assignmentId&&thuyReadView()==='overview')
      refreshThuyResponses(elements.questionAnalytics);
  });
  if (!state.journeyPlanDirty) void loadJourneyPlan({ force: true });
});
elements.openStudentFormButton.addEventListener('click', openCurrentStudentForm);
elements.previewStudentButton.addEventListener('click', () => void previewAsStudent());
const copyCurrentLinkLabel=decorateCopyStudentLinkButton(elements.copyCurrentLinkButton);
elements.copyCurrentLinkButton.addEventListener('click', () => void copyCurrentStudentLink());
elements.attendanceForm.addEventListener('submit', event => void saveAttendance(event));
elements.attendanceStatus.addEventListener('change', updateAttendanceSyncHint);
elements.attendanceStatus.addEventListener('change', () => { state.attendanceOperationId = crypto.randomUUID(); });
elements.attendanceReason.addEventListener('input', () => { state.attendanceOperationId = crypto.randomUUID(); });
elements.skillFilter.addEventListener('change', renderLibrary);
elements.markReportDeliveredButton.addEventListener('click', () => void markReportDelivered());
elements.saveTeacherNoteButton.addEventListener('click', () => void saveTeacherHumanNote());
elements.copyStudentJourneyLinkButton.addEventListener('click', () => void copyStudentJourneyLink());
elements.sendDraftFeedbackButton.addEventListener('click', () => void sendDraftFeedback());
elements.copyDraftJourneyLinkButton.addEventListener('click', () => void copyDraftJourneyLink());
for(const dialog of document.querySelectorAll('dialog'))bindDialogDismiss(dialog);
if(THUY_UI){
  for(const [id,step] of [['thuyPreviousStudent',-1],['thuyNextStudent',1]])document.getElementById(id)?.addEventListener('click',()=>{
    const people=state.dashboard?.students||[],index=people.findIndex(s=>s.studentRef===state.draftStudent?.studentRef);
    if(index+step>=0&&index+step<people.length)openDraft(people[index+step]);
  });
  for(const detail of [elements.draftDialog,elements.journeyDetailDialog]){
    detail.addEventListener('close',()=>{if(!detail.open)closeThuyCommentDialogs(detail);});
  }
  document.addEventListener('keydown',event=>{
    if(event.key==='Escape'&&!document.querySelector('.thuy-comment-action-dialog[open]'))
      for(const dialog of [elements.draftDialog,elements.journeyDetailDialog])if(dialog.open&&!dialog.hidden)dialog.close();
  });
  let outside=null;
  document.addEventListener('pointerdown',event=>{if(event.target.closest('.thuy-header-actions')){outside=null;return;}const dialog=[elements.draftDialog,elements.journeyDetailDialog].find(d=>d.open&&!d.hidden&&!d.contains(event.target));outside=dialog?{dialog,generation:dialog.dataset.thuyGeneration}:null;});
  document.addEventListener('click',event=>{if(outside?.dialog.open&&!outside.dialog.hidden&&outside.generation===outside.dialog.dataset.thuyGeneration&&!outside.dialog.contains(event.target))outside.dialog.close();outside=null;});
}
elements.draftSpeakingFeedback.addEventListener('input', () => { state.feedbackOperationId = crypto.randomUUID(); });
elements.rememberTeacherLogin.checked = loginPreference.read();
elements.rememberTeacherLogin.addEventListener('change', () => {
  if (loginPreference.set(elements.rememberTeacherLogin.checked)) return;
  elements.rememberTeacherLogin.checked = loginPreference.read();
  setNotice('Trình duyệt chưa lưu được lựa chọn tự đăng nhập.', 'error');
});
elements.teacherLogoutButton.addEventListener('click', async () => {
  if(formEditor&&!formEditor.confirmDiscard())return;
  clearTeacherLogin({explicitLogout:true});
  const generation=state.authGeneration;
  try { await sessionClient.logout(); } catch { /* Đã xóa dữ liệu hiển thị trên máy dùng chung. */ }
  if(generation!==state.authGeneration)return;
  window.google?.accounts?.id?.disableAutoSelect();
  authView.signedOut();
  const forgotten = loginPreference.set(false);
  elements.rememberTeacherLogin.checked = !forgotten;
  setNotice(forgotten ? 'Đã đăng xuất.' : 'Đã đăng xuất, nhưng trình duyệt chưa xóa được lựa chọn tự đăng nhập.', forgotten ? '' : 'error');
  initializeGoogle();
});

async function initializeAuthentication() {
  const generation=state.authGeneration;
  authView.checking();
  const trace=beginScreen('teacher','classes','restore',true);
  try {
    const checking=performance.now();
    const restored = await sessionClient.restore().finally(()=>trace?.sessionWait?.(checking));
    if(generation!==state.authGeneration){trace?.cancel();return;}
    if (restored) {
      state.authenticated = true;
      await loadWorkspace(trace);
      if(generation===state.authGeneration)authView.ready();
    } else {
      trace?.cancel('signed_out');
      authView.signedOut();
      setNotice('Đăng nhập Google để mở lớp của bạn.');
    }
  } catch (error) {
    if(generation!==state.authGeneration){trace?.cancel();return;}
    trace?.fail(error);clearTeacherLogin();
    setNotice(`Không thể khôi phục phiên: ${error.message}`, 'error');
    authView.failed(error);
    initializeGoogle();
  } finally {
    if(generation===state.authGeneration)initializeGoogle();
  }
}

void initializeAuthentication();

window.setInterval(() => {
  if (state.liveEnabled||!state.authenticated || !elements.assignmentSelect.value || document.hidden || elements.dashboardPanel.hidden || state.dashboardLoading) return;
  void loadDashboard({ quiet: true });
}, 8_000);
document.addEventListener('visibilitychange',()=>{
  if(document.hidden||!state.authenticated)return;
  if(!elements.overviewPanel.hidden)journeyAnalytics?.resume();
  if(!elements.dashboardPanel.hidden){if(state.liveEnabled)liveUpdates.resume();else if(!state.dashboardLoading)void loadDashboard({quiet:true});}
});
window.addEventListener('online',()=>{
  if(!state.authenticated||document.hidden||elements.dashboardPanel.hidden)return;
  if(state.liveEnabled)liveUpdates.resume();
  else if(!state.dashboardLoading)void loadDashboard({quiet:true});
});
window.addEventListener('storage',event=>{
  if(!['izone:teacher-sso-login','izone:teacher-sso-logout'].includes(event.key))return;
  clearTeacherLogin({explicitLogout:event.key==='izone:teacher-sso-logout'});
  if(event.key==='izone:teacher-sso-login')void initializeAuthentication();else {authView.signedOut();setNotice('Bạn đã đăng xuất ở tab khác.');initializeGoogle();}
});
window.addEventListener('pagehide',()=>liveUpdates.stop());
window.addEventListener('pageshow',event=>{if(event.persisted&&state.authenticated&&!elements.dashboardPanel.hidden)void loadDashboard();});
