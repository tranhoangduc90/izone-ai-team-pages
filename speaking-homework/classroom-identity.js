import {confirmClassroomHomework} from '../shared/classroom-homework-entry.mjs?v=20261205-speaking&picker=20261217';

const $ = id => document.getElementById(id);
const revealing=['lesson-hero','identity-confirmed','homework-content'];

export function createClassroomSpeakingIdentity({assignmentCode,version,originalDocumentId,lessonNumber,
  request,validateAssignment,onOpened,onReset}) {
  const scope={documentId:originalDocumentId,assignmentCode,version};
  const card=$('identity-form');
  const login=$('login-screen');
  const status=$('identity-message');
  const change=$('change-student');
  let attempt=0,activeSession;

  function showLogin() {
    login.hidden=false;
    for(const id of revealing)$(id).hidden=true;
  }

  async function start() {
    const number=++attempt;
    const current=()=>number===attempt;
    showLogin();
    status.textContent='';
    card.replaceChildren();
    const heading=$('identity-title');
    if(heading)heading.textContent='Chọn tên của bạn';
    const subtitle=login.querySelector('.identity-subtitle');
    if(subtitle)subtitle.textContent='Kiểm tra lớp và tên trước khi mở bài Speaking.';
    const support=login.querySelector('.login-support');
    if(support)support.hidden=true;
    if(!/^[A-Za-z0-9_-]{5,120}$/.test(originalDocumentId)||!/^[a-f0-9]{64}$/.test(version)){
      card.innerHTML='<label class="field">Lớp<select disabled><option>Chọn lớp của bạn</option></select></label><label class="field">Học viên<select disabled><option>Chọn tên của bạn</option></select></label>';
      status.textContent='Hãy mở lại link từ Docs cá nhân trong Classroom.';
      return;
    }
    const verified=await confirmClassroomHomework({
      mount:card,entry:scope,buttonClass:'button button-primary',current,
      request:async (path,{credential}={})=>{
        if(path.endsWith('/challenge'))return request('/classroom-entry/challenge',scope);
        const {session}=await request('/classroom-entry/login',{...scope,credential});
        if(!session||session.documentId!==scope.documentId||session.assignment?.assignmentCode!==assignmentCode||
          session.assignment.digest!==version||session.assignment.lesson!==lessonNumber||!validateAssignment(session.assignment))
          throw Error('Link Homework chưa khớp đúng bài Speaking được giao.');
        return {token:session.accessToken,speaking:session,identity:{
          ownerId:session.studentRef,courseId:session.courseId,name:session.studentName,
          className:session.className,classroomHomework:true,
        }};
      },
    });
    if(!current())return;
    const session=verified.speaking;
    activeSession=session;
    $('active-student').textContent=session.studentName;
    $('active-class').textContent=session.className;
    login.hidden=true;
    for(const id of revealing)$(id).hidden=false;
    await onOpened({
      session,assignment:session.assignment,studentRef:session.studentRef,studentName:session.studentName,
      classCode:session.classCode,documentId:session.documentId,tabId:session.tabId,
    });
  }

  change.addEventListener('click',async ()=>{
    if(change.disabled||!activeSession)return;
    change.disabled=true;
    try{
      if(await onReset?.()===false)return;
      const {accessToken,studentRef}=activeSession;
      activeSession=null;
      await request('/classroom-entry/logout',{accessToken,studentRef}).catch(()=>{});
      void start();
    }finally{change.disabled=false;}
  });
  return {start};
}
