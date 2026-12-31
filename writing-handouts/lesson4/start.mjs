import {nameFields} from '../../shared/verified-name-picker.mjs?v=20261217-1';
import {classroomGuidedLesson} from '../../homework-writing/fast-food-dev-entry.js?v=20261205-classroom-guided';
import runtime from '../../homework-writing/runtime-config.js?v=20261111-ic2363';
import { frontendConfiguration, createOnlineAccess } from '../../homework-writing/online-access.js?v=20261211-writing-private-profile&picker=20261217c&verifyBuild=3112c';
import { lesson7Entry, rememberLesson7Entry } from '../shared/lesson7-context.mjs?v=20261230-lesson7';

import { rememberLesson5Entry } from '../shared/lesson5-context.mjs?v=20261230';
import { lesson9Entry, rememberLesson9Entry } from '../shared/lesson9-context.mjs?v=20261225-classroom-fashion';

const card = document.getElementById('lesson-access');
const root = document.getElementById('lesson-access-body');
const openingStatus = root.querySelector('[role="status"]');
const config = frontendConfiguration(runtime);
const query = new URLSearchParams(location.search);
const assignment = query.get('assignment');
const activity = document.body.dataset.activity;
const inClassFashion = activity === 'lesson9' && query.get('from') === 'lesson8';
const inClassLesson7 = activity === 'lesson7' && query.get('from') === 'lesson6';
const classroomIdeas = /^hw-classroom-writing-(lesson[468])-[1-9][0-9]{0,19}-[1-9][0-9]{0,19}$/.exec(assignment || '')?.[1] === (inClassFashion ? 'lesson8' : inClassLesson7 ? 'lesson6' : activity);
const directFashionEntry = inClassFashion && !classroomIdeas && query.get('early') === '1'
  ? { assignmentId: assignment, documentId: query.get('documentId') }
  : null;
const docsContext = activity === 'lesson7' ? lesson7Entry()
  : inClassFashion ? directFashionEntry ?? lesson9Entry() : null;
const documentId = docsContext?.documentId || query.get('documentId');

function showOpeningError(host, error, retry) {
  if (error.stale) return;
  const denied = [401, 403].includes(error.status);
  const status = document.createElement('p');
  status.setAttribute('role', 'alert');
  status.textContent = denied ? 'Hãy mở lại bài từ nút Writing trong Docs cá nhân của bạn.' :
    'Chưa mở được dàn ý. Bài đã lưu vẫn được giữ.';
  if (denied) {
    host.replaceChildren(status); nameFields(host);
    return;
  }
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'primary';
  button.textContent = 'Thử lại';
  button.onclick = () => {
    showOpening();
    retry();
  };
  host.replaceChildren(status, button); nameFields(host);
}

function showOpening() {
  if (openingStatus.parentElement !== root) root.replaceChildren(openingStatus);
}

async function start() {
  const classroomFashion = activity==='lesson9'&&!inClassFashion && classroomGuidedLesson(assignment,documentId)==='lesson9';
  const legacy = /^hw-k67-writing-lesson[4689]-\d+$/.test(assignment || '') &&
    ((activity==='lesson7'||inClassFashion) ? docsContext : assignment.startsWith('hw-k67-writing-'+activity+'-'));
  if (query.get('mode') !== 'student' || query.get('workspace') !== 'k67' ||
      !['lesson4','lesson6','lesson7','lesson8','lesson9'].includes(activity) ||
      !(legacy||classroomIdeas&&(!(inClassFashion||inClassLesson7)||docsContext)||classroomFashion) || !/^[\w-]{20,200}$/.test(documentId || '')) {
    throw Object.assign(Error('WRITING_ENTRY_REQUIRED'), { status: 403 });
  }
  const access = createOnlineAccess(config, { onReady: enter, showOpening, compactStudentEntry: true, docsContext });
  async function enter(session) {
    const studentRef = access.verifiedDocsOwner();
    const stamp = access.stamp();
    if (session.person?.role !== 'student' || !studentRef) throw Object.assign(Error('WRITING_ENTRY_REQUIRED'), { status: 403 });
    showOpening();
    const apiBase = config.apiBase + '/student/assignments/' + encodeURIComponent(assignment) + '/handout-editor' + (docsContext?'/'+activity:'');
    const sourceUrl = new URL('../lesson6/',location.href);
    sourceUrl.search = new URLSearchParams({mode:'student',workspace:'k67',assignment,documentId});
    function prepareLesson7(){
      rememberLesson7Entry({assignmentId:assignment,documentId});
      const url=new URL('../lesson7/',location.href);
      url.search=new URLSearchParams({from:'lesson6',mode:'student',workspace:'k67',assignment});
      return url.href;
    }
    function request(input, options = {}) {
      const url = new URL(input);
      if (!url.href.startsWith(apiBase + '/')) throw Error('HANDOUT_PATH_MISMATCH');
      if (!access.isCurrent(stamp)) throw Object.assign(Error('ACCOUNT_CHANGED'), { status: 401 });
      const headers = new Headers(options.headers);
      const native = headers.get('Authorization');
      if (native) headers.set('X-HW-Handout', native);
      for (const [name, value] of Object.entries(access.headers())) headers.set(name, value);
      headers.set('X-HW-Csrf', session.csrf);
      return fetch(url, { ...options, headers });
    }
    const writingUrl=new URL('../../homework-writing/',import.meta.url);
    writingUrl.search=new URLSearchParams({mode:'student',assignment,documentId,workspace:'k67'});
    globalThis.handout67WritingHandoff = Object.freeze({
      apiBase, request, verifiedDocsStudent: studentRef, showOpeningError,
      ...(activity==='lesson4'&&classroomIdeas?{prepareLesson5:()=>rememberLesson5Entry({assignmentId:assignment,documentId})}:{}),
      lesson5Entry:selection=>access.lesson5Entry(selection),
      ...(activity==='lesson6'?{prepareLesson7,classroomLesson6:classroomIdeas}:{}),
      ...(activity==='lesson8'?{prepareLesson9:()=>rememberLesson9Entry({assignmentId:assignment,documentId})}:{}),
      ...(activity==='lesson7'?{writingUrl:sourceUrl.href}:{}),
      ...(activity==='lesson9'&&!inClassFashion?{writingUrl:writingUrl.href,fixedWritingBar:true,reviewOutline:true,isCurrent:()=>access.isCurrent(stamp)}:{}),
      ...(inClassFashion?{isCurrent:()=>access.isCurrent(stamp)}:{}),
      ...(activity==='lesson9'?{draft9:await import('../shared/lesson9-draft.mjs?v=2')}:{}),
      openingHost: root,
      finishOpening() {
        card.hidden = true;
        document.getElementById('lesson-access-style')?.remove();
      },
    });
    if(activity==='lesson4')await import('../shared/loader.mjs?chain=1&v=20261205-classroom-ideas-cta&ideas=20261215-ideas&next=20261230');
    else if(activity==='lesson8')await import('../shared/loader.mjs?chain=1&v=20261205-classroom-ideas-cta&ideas=20261215-ideas');
    else if(activity==='lesson9')await import('../shared/loader.mjs?v=20261206-verified-class-label&ideas=20261215-ideas&save9=5');
    else await import(activity==='lesson6'?'../shared/loader.mjs?chain=1&v=20261205-classroom-ideas-cta&ideas=20261215-ideas&lesson7=1':'../shared/loader.mjs?v=20261125-lesson7&ideas=20261215-ideas&lesson7=1');
  }
  await enter(await access.open(root));
}

const boot = () => start().catch(error => showOpeningError(root, error, boot));
void boot();
