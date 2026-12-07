import {patchReadingView} from './reading-view.mjs?v=20261027-reading1';
import { teacherSessionRequestOptions } from './teacher-session-client.js?startup=20261026-v2';
import { renderPracticeDefinitionHtml as definitionHtml } from './teacher-practice-definition.js?v=20261028-full-test1';
import {createPracticeTeacherTracker} from './practice-teacher-tracking.mjs?v=20261102-tsto1';

// Nhận dữ liệu chỉ đọc từ API của từng sản phẩm. Không dùng danh tính học viên,
// không gọi begin/open/pulse/submit và không tạo trình phát hoặc yêu cầu audio.
const product = document.body.dataset.product;
const speaking = product === 'speaking';
const speakingTracker = speaking ? await import('./speaking-teacher-tracking.mjs?v=20261102-speaking1') : null;
const query = new URLSearchParams(location.search);
const config = speaking ? window.TERM_TEST_APP_CONFIG : window[product === 'reading' ? 'READING_CONFIG' : 'LISTENING_CONFIG'];
const base = String(speaking ? config.API_BASE_URL : config.apiBase).replace(/\/$/, '');
const progressPath = speaking ? '/api/speaking-homework-independent/teacher/progress' : '/teacher/progress';
const titles = { speaking: 'Speaking Homework', reading: 'Reading thực chiến', listening: 'Listening thực chiến' };
const defaults = { reading: query.get('lesson') === '7' ? '67-practice-reading_matching_heading_mcq' : '67-practice-reading_matching_names_sentence_endings_mcq', listening: '67-practice-listening_mcq_flowchart' };
const state = { code: query.get('code') || (/^67-practice-/.test(query.get('lesson')||'') ? query.get('lesson') : '') || defaults[product] || '', classes: [], classId: '', students: [], selected: null, detail: null, attemptId: null, focusRef: null, classroom: null };
const $ = id => document.getElementById(id);
const escape = value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uuid = value => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value || '');
const workId = value => uuid(speaking && String(value).startsWith('legacy_') ? value.slice(7) : value);
const date = value => value && Number.isFinite(Date.parse(value)) ? new Date(value).toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit' }) : 'Chưa có bản lưu';
const status = unit => unit?.status === 'submitted' ? 'Đã nộp' : !unit || unit.status === 'not_started' ? 'Chưa có tiến trình' : unit.status === 'reset' ? 'Đã reset' : 'Có tiến trình chưa nộp';
let generation = 0, controller = new AbortController(), timer, googleLoading;
let bootGeneration = null, resumeBoot = false;
let stateStreamEnabled=false,tracking=null,trackingKey=null;
const back = new URL(query.get('back') || './index.html', location.href);
$('student-return').href = back.origin === location.origin ? back.href : './index.html';
$('page-title').textContent = titles[product];

function notice(message, kind = '') { $('notice').textContent = message; $('notice').dataset.kind = kind; $('notice').hidden = !message; }
function closeTracking(){tracking?.close();tracking=null;trackingKey=null;}
function resetRequests() { closeTracking();generation++;controller.abort();controller = new AbortController();clearTimeout(timer);return generation; }
function rememberView({ unitId = state.selected, attemptId = state.attemptId, view = 'detail', clearEntry = false } = {}) {
  // URL chỉ nhớ vị trí xem; máy chủ vẫn kiểm quyền lớp và bài ở mọi yêu cầu.
  const url = new URL(location.href), fragment = new URLSearchParams(url.hash.slice(1));
  url.searchParams.set('code', state.code);url.searchParams.set('classId', state.classId);
  if (clearEntry) { fragment.delete('entry');if(!state.classroom)url.searchParams.delete('documentId'); }
  if (uuid(state.focusRef)) fragment.set('student', state.focusRef);else fragment.delete('student');
  if (workId(unitId)) fragment.set('unit', unitId);else fragment.delete('unit');
  if (uuid(attemptId)) fragment.set('attempt', attemptId);else fragment.delete('attempt');
  if (view === 'list') fragment.set('view', 'list');else fragment.delete('view');
  url.hash = fragment.toString();
  if (url.href !== location.href) try{history.pushState({}, '', url);}catch{/* URL không được chặn xử lý bài hoặc màn đang xem. */}
}
async function request(path, body, { method = body ? 'POST' : 'GET', signal = controller.signal } = {}) {
  const response = await fetch(base + path, teacherSessionRequestOptions({ method, cache: 'no-store',
    headers: body ? { 'Content-Type': 'application/json' } : {}, ...(body ? { body: JSON.stringify(body) } : {}),
    signal: AbortSignal.any([signal, AbortSignal.timeout(15000)]) }));
  const value = await response.json().catch(() => ({}));
  if (!response.ok || value.ok === false) {
    const error = new Error(value.message || value.error?.message || 'Chưa tải được dữ liệu. Hãy thử lại.');
    error.status = response.status;error.code = value.error?.code || value.error;
    const retryAfter=response.headers.get('retry-after');
    if(retryAfter!==null){const seconds=Number(retryAfter),delay=Number.isFinite(seconds)?seconds*1000:Date.parse(retryAfter)-Date.now();if(Number.isFinite(delay))error.retryAfterMs=Math.max(0,delay);}
    throw error;
  }
  return value;
}
function privateClear() {
  closeTracking();
  state.students = [];state.detail = null;state.selected = null;state.attemptId = null;state.focusRef = null;state.readingIdentity=null;state.docsState=null;
  $('search').value = '';
  $('rows').replaceChildren();$('detail').replaceChildren();$('detail').hidden = true;$('list-panel').hidden = false;$('workspace').hidden = true;document.body.classList.remove('teacher-view-detail');
}
async function handle(error, epoch = generation) {
  if (epoch !== generation || error.name === 'AbortError') return;
  if ([401,403,423].includes(error.status)) {
    resetRequests();privateClear();
    if (error.status === 401) await showLogin();
    else { $('auth').hidden = true;notice(error.message + ' Bạn có thể đăng xuất để đổi tài khoản.', 'error'); }
  } else { notice(error.message + ' Sẽ tự thử lại; nội dung đang hiện là bản đọc trước đó.', 'error');schedule(); }
}
function schedule() {
  clearTimeout(timer);
  if (!document.hidden && !$('workspace').hidden) {if(stateStreamEnabled){ensureTracking();return;}timer = setTimeout(() => refresh(true), 30000);}
}
function detailPath(id,attemptId=state.attemptId){
  const path=progressPath+'/units/'+encodeURIComponent(id);
  return speaking?path:path+'?'+new URLSearchParams({history:'on-demand-v1',...(uuid(attemptId)?{attemptId}:{})});
}
function ensureTracking(){
  if(!stateStreamEnabled||document.hidden||$('workspace').hidden||!state.classId){closeTracking();return;}
  const selectedClass=state.classes.find(value=>value.classId===state.classId);
  const scope={classId:state.classId,code:state.code,unitId:state.selected||null,...(speaking?{classCode:selectedClass.classCode}:{})},key=JSON.stringify(scope);if(tracking&&trackingKey===key)return;closeTracking();trackingKey=key;
  const params=new URLSearchParams({classId:scope.classId,code:scope.code,...(scope.unitId?{unitId:scope.unitId}:{})}),epoch=generation;
  const current=()=>generation===epoch&&trackingKey===key&&!document.hidden&&!$('workspace').hidden;
  const listParams=new URLSearchParams(speaking?{assignmentCode:scope.code,classCode:scope.classCode}:{classId:scope.classId,code:scope.code});
  let recovering=false;
  const callbacks={
    loadStudents:({signal})=>request(progressPath+'/students?'+listParams,undefined,{signal}),
    loadDetail:({signal})=>request(detailPath(scope.unitId),undefined,{signal}),
    onStudents(value){
      if(!current())return;const changed=JSON.stringify(state.students)!==JSON.stringify(value.students);state.students=value.students;
      if(changed)renderRows();
      const titleChanged=value.assignment?.title&&$('page-title').textContent!==value.assignment.title;
      if(titleChanged)$('page-title').textContent=value.assignment.title;
      if(state.detail&&titleChanged)renderDetail();
      if(state.selected&&!state.students.some(student=>student.units.some(unit=>unit.id===state.selected))){
        closeTracking();state.selected=null;state.detail=null;state.attemptId=null;state.readingIdentity=null;state.docsState=null;$('detail').replaceChildren();$('detail').hidden=true;$('list-panel').hidden=false;document.body.classList.remove('teacher-view-detail');
        notice('Bài vừa xem không còn trong danh sách được truy cập. Hãy chọn lại từ danh sách.','error');schedule();
      }
    },
    onDetail(value){if(!current()||state.selected!==scope.unitId)return;state.detail=value;renderDetail();notice('Đã đọc bản lưu mới; chỉ xem bài học viên.');},
    onError:error=>{if(current()){recovering=true;void handle(error,epoch);}},
    onUnavailable(){if(current()){recovering=true;notice('Chưa đọc được trạng thái mới; giữ bản đang xem và tự thử lại.','error');}},
    onSynchronized(){if(current()&&recovering){recovering=false;notice('Đã kiểm tra bản lưu; chỉ xem bài học viên.');}},
    onUnsupported(){if(!current())return;closeTracking();stateStreamEnabled=false;schedule();}
  };
  if(speaking){
    const selectedStore=scope.unitId?(scope.unitId.startsWith('legacy_')?'legacy':'independent'):null;
    const stores=['independent','legacy'].map(id=>{
      const path='/api/speaking-homework'+(id==='independent'?'-independent':'')+'/teacher/progress';
      const query=new URLSearchParams({classId:scope.classId,classCode:scope.classCode,code:scope.code,
        ...(id===selectedStore?{unitId:scope.unitId.replace(/^legacy_/,'')}:{})});
      return{id,url:base+path+'/events?'+query,poll:async({signal})=>(await request(path+'/state?'+query,undefined,{signal})).state};
    });
    tracking=speakingTracker.createSpeakingTeacherTracker({scope,stores,...callbacks,isCurrent:current,
      fetcher:(url,options)=>fetch(url,teacherSessionRequestOptions(options)),
      onDocs(value){if(current()&&state.selected===value.unitId)state.docsState=value;}
    });
  }else tracking=createPracticeTeacherTracker({scope,...callbacks,url:base+progressPath+'/events?'+params,
    poll:({signal})=>request(progressPath+'/status?'+params,undefined,{signal})});
}
function renderRows() {
  const search = $('search').value.trim().toLocaleLowerCase('vi');
  const filter = $('status-filter').value;
  const selected = state.students.filter(student => (!state.focusRef || student.studentRef === state.focusRef) && student.name.toLocaleLowerCase('vi').includes(search))
    .filter(student => !filter || (filter === 'empty' ? !student.units.length || student.units.every(u => u.status === 'not_started')
      : filter === 'submitted' ? student.units.some(u => u.status === 'submitted') : student.units.some(u => !['submitted', 'not_started'].includes(u.status))));
  const markup = selected.length ? selected.map(student => {
    const units = student.units;
    return `<tr data-reading-key="student:${escape(student.studentRef)}"><td><strong>${escape(student.name)}</strong>${student.active === false ? '<small>Không còn trong danh sách đang học</small>' : ''}</td><td>${units.length ? units.map(u => `<span class="badge ${u.status === 'submitted' ? 'done' : 'pending'}">${status(u)}</span>`).join(' ') : '<span class="badge">Chưa có tiến trình</span>'}</td><td>${units.length ? units.map(u => speaking ? `Đã gửi ${u.sentLinks} link` : `Đã lưu ${u.answered} câu`).join('<br>') : 'Chưa có bài lưu trên máy chủ'}</td><td>${units.length ? units.map(u => date(u.savedAt)).join('<br>') : '—'}</td><td><div class="teacher-unit-links">${units.length ? units.map((u, i) => `<button type="button" class="text" data-unit="${escape(u.id)}">Xem bài${units.length > 1 ? ' ' + (i + 1) : ''} →</button>`).join('') : '<span class="small muted">Chưa có bản để xem</span>'}</div></td></tr>`;
  }).join('') : '<tr><td colspan="5" class="teacher-empty">Không có học viên phù hợp với bộ lọc hiện tại.</td></tr>';
  const incoming=document.createElement('tbody');incoming.innerHTML=markup;
  patchReadingView($('rows'),incoming,{nodeKey:node=>node.nodeType===1?(node.id||node.dataset.readingKey||node.dataset.unit||''):''});
  $('list-count').textContent = `${selected.length}/${state.students.length} học viên · Hiển thị tiến trình đã lưu, không phải trạng thái trực tuyến`;
}
async function refresh(quiet = false) {
  const epoch = resetRequests();
  try {
    if (!quiet) notice('Đang đọc bản lưu và kiểm quyền lớp…');
    const selectedClass = state.classes.find(c => c.classId === state.classId);
    const params = new URLSearchParams(speaking ? { assignmentCode: state.code, classCode: selectedClass.classCode } : { code: state.code, classId: state.classId });
    const listPath=state.classroom
      ? progressPath+'/classroom/students?'+new URLSearchParams(state.classroom)
      : progressPath+'/students?'+params;
    const value = await request(listPath);
    if (epoch !== generation) return;
    state.students = value.students;$('class-label').textContent = selectedClass.classCode;
    if (value.assignment?.title) $('page-title').textContent = value.assignment.title;
    const focused = state.students.find(s => s.studentRef === state.focusRef);
    if (focused && !$('search').value) $('search').value = focused.name;
    renderRows();notice('Bản đọc lúc ' + date(new Date().toISOString()) + '. Nội dung chưa gửi lên máy chủ sẽ chưa xuất hiện.');
    if (state.selected) {
      if (state.students.some(s => s.units.some(u => u.id === state.selected))) await loadDetail(state.selected, epoch, false);
      else { state.selected = null;state.detail = null;$('detail').replaceChildren();$('detail').hidden = true;$('list-panel').hidden = false;notice('Bài vừa xem không còn trong danh sách được truy cập. Hãy chọn lại từ danh sách.', 'error'); }
    }
    schedule();
  } catch (error) { await handle(error, epoch); }
}
async function boot() {
  const epoch = resetRequests();privateClear();state.classroom=null;$('auth').hidden = true;
  bootGeneration = epoch;resumeBoot = false;
  try {
    notice('Đang khôi phục đăng nhập của bạn…');
    await window.IzoneTeacherSso?.restore(speaking ? 'mapping' : product);
    const routeQuery = new URLSearchParams(location.search), routeHash = new URLSearchParams(location.hash.slice(1));
    state.code = routeQuery.get('code') || state.code;
    if (speaking && !state.code) throw new Error('Link chưa xác định bài Speaking. Hãy mở “Giảng viên” từ đúng bài học.');
    let entry;
    const entryToken = routeHash.get('entry');
    if(speaking&&routeQuery.get('documentId'))entry=await request(progressPath+'/entry?'+new URLSearchParams({assignmentCode:state.code,documentId:routeQuery.get('documentId')}));
    if (!speaking && entryToken) entry = await request(progressPath + '/entry', { entryToken });
    if (!speaking && !entryToken && routeQuery.get('documentId')) entry = await request(progressPath + '/entry', { documentId:routeQuery.get('documentId'),code:state.code });
    if (epoch !== generation) return;
    if (entry) { state.classroom=speaking?entry.classroom||null:null;state.code = entry.code;state.selected = entry.id || (entry.unitIds?.length===1?entry.unitIds[0]:null);state.focusRef = uuid(entry.studentRef) ? entry.studentRef : null; }
    if (speaking && uuid(routeHash.get('student'))) state.focusRef = routeHash.get('student');
    if (workId(routeHash.get('unit'))) state.selected = routeHash.get('unit');
    if (routeHash.get('view') === 'list') state.selected = null;
    state.attemptId = uuid(routeHash.get('attempt')) ? routeHash.get('attempt') : null;
    const options=state.classroom
      ? {classes:[{classId:entry.classId,classCode:entry.classCode}]}
      : await request(progressPath+'/classes?'+new URLSearchParams(speaking?{assignmentCode:state.code}:{code:state.code}));
    if (epoch !== generation) return;
    state.classes = options.classes;
    const stores=options.capabilities?.teacherStateStores;
    stateStreamEnabled=options.capabilities?.teacherStateStream===true&&(!speaking||(Array.isArray(stores)&&stores.length===2&&new Set(stores).size===2&&stores.every(id=>['independent','legacy'].includes(id))));
    if (!state.classes.length) throw new Error('Tài khoản chưa có lớp được cấp quyền cho bài này.');
    const wanted = entry?.classId || routeQuery.get('classId');
    const wantedName = routeQuery.get('class') || routeQuery.get('classCode');
    const chosen=state.classes.find(c => c.classId === wanted || c.classCode === wantedName);
    if((wanted||wantedName)&&!chosen)throw new Error('Tài khoản chưa có quyền xem lớp trong link này. Hãy kiểm tra lại lớp hoặc tài khoản Google.');
    state.classId = chosen?.classId || state.classes[0].classId;
    $('class-select').innerHTML = state.classes.map(c => `<option value="${escape(c.classId)}">${escape(c.classCode)}</option>`).join('');
    $('class-select').value = state.classId;$('class-select').disabled=Boolean(state.classroom);$('workspace').hidden = false;
    await refresh();
  } catch (error) { await handle(error, epoch); }
  finally { if (bootGeneration === epoch) bootGeneration = null; }
}
function safeLink(value) {
  try { const url = new URL(value);return url.protocol === 'https:' && ['chatgpt.com', 'docs.google.com'].includes(url.hostname) ? url.href : ''; } catch { return ''; }
}
function speakingLinkStatus(link) {
  if (link.status === 'accepted') return 'Đã xác nhận';
  if (link.status === 'pending') return 'Đang kiểm';
  if (link.checkCode === 'SHARE_NON_TEXT_TURN') return 'Cần link Share có chữ';
  if (link.checkCode === 'PRACTICE_INCOMPLETE') return 'Cần thêm phần luyện';
  return 'Cần xem lại';
}
function reviewControl(link) {
  if (link.reviewStatus === 'expired') return '<p class="small muted">Bản hội thoại lưu để xem lại đã hết hạn.</p>';
  if (link.reviewStatus !== 'available' || !uuid(link.linkId)) return '';
  return `<div data-reading-key="review:${escape(link.linkId)}" data-review-panel>
    <button type="button" class="text" data-review-link="${escape(link.linkId)}">Đọc bản hội thoại đã kiểm</button>
    <div role="status" aria-live="polite"></div></div>`;
}
async function showSpeakingReview(button) {
  const unitId=state.selected, linkId=button.dataset.reviewLink;
  if (!speaking || !uuid(unitId) || !uuid(linkId)) return;
  const content=button.parentElement.querySelector('[role="status"]');
  content.textContent='Đang đọc hội thoại đã lưu…';
  button.disabled=true;
  try {
    const answer=await request(`${progressPath}/units/${unitId}/review/${linkId}`);
    if (!button.isConnected || state.selected!==unitId) return;
    if (answer.status!=='available') {
      content.textContent=answer.status==='expired'?'Bản hội thoại đã hết hạn.':'Chưa có bản hội thoại đã lưu.';
      return;
    }
    const list=document.createElement('ol');
    for (const message of answer.snapshot.messages) {
      const row=document.createElement('li');
      const participant=message.role==='user'?'Học viên':'Chatbot';
      row.textContent=participant+' · '+message.text;
      list.append(row);
    }
    content.replaceChildren(list);
  } catch(error) {
    if (button.isConnected && state.selected===unitId) content.textContent=error.message;
  } finally {
    if (button.isConnected && state.selected===unitId) button.disabled=false;
  }
}
function renderDetail() {
  const data = state.detail;if (!data) return;
  document.body.classList.add('teacher-view-detail');
  const selected = data.attempts?.find(a => a.id === state.attemptId) || data.attempts?.at(-1);
  state.attemptId = selected?.id || null;
  const submitted = speaking ? data.status === 'submitted' : selected?.status === 'submitted';
  let content;
  if (speaking) {
    const assignment=data.assignment;
    const requiredPracticeCount = Number(assignment.requiredPracticeCount || 0);
    const rows = [...assignment.parts.map((p, i) => ({ key:'main:'+p.part_key,label: p.display_title || p.title || `Phần luyện ${i + 1}`, link: data.links.find(l => l.kind === 'main' && l.part === p.part_key) })),
      ...Array.from({ length: requiredPracticeCount }, (_, i) => ({ key:'practice:'+(i+1),label: `Bài bổ trợ ${i + 1}`, link: data.links.find(l => l.kind === 'practice' && l.slot === i + 1) })),
      ...data.links.filter(l => l.kind === 'practice' && Number(l.slot) > requiredPracticeCount).sort((a,b) => a.slot-b.slot)
        .map(link => ({ key:'practice:'+link.slot,label: `Luyện thêm ${link.slot}`, link }))];
    content = `<section class="teacher-paper"><h2>Các phần đã gửi lên máy chủ</h2>${rows.map(({ key,label, link }) => `<div class="teacher-link-row" data-reading-key="${escape(key)}"><h3>${escape(label)}</h3>${link ? `<p><span class="badge ${link.status === 'accepted' ? 'done' : 'pending'}">${speakingLinkStatus(link)}</span> · Bản gửi lúc ${date(link.savedAt)}</p>${safeLink(link.url) ? `<a href="${escape(safeLink(link.url))}" target="_blank" rel="noopener noreferrer">Mở hội thoại học viên đã gửi ↗</a>` : '<p>Link lưu chưa hợp lệ.</p>'}${reviewControl(link)}` : '<p class="muted">Chưa có link lưu trên máy chủ.</p>'}</div>`).join('')}<p class="small muted">Link đang gõ hoặc phần luyện chưa chia sẻ có thể vẫn ở phía học viên.</p></section>`;
  } else {
    const answers = selected?.answers || {};
    const questions = [...(data.questionIds || Object.keys(answers))].sort((a, b) => Number(a) - Number(b));
    const attemptSelect = data.attempts?.length ? `<div class="teacher-attempts"><label for="attempt-select">Lần làm</label><select id="attempt-select">${data.attempts.map(a => `<option value="${a.id}" ${a.id === state.attemptId ? 'selected' : ''}>Lần ${a.no} · ${status(a)}</option>`).join('')}</select></div>` : '';
    content = attemptSelect + `<div class="teacher-grid"><section class="teacher-paper"><h2>Đề bài để đối chiếu</h2>${definitionHtml(data.definition,data.questionIds,data.code)}</section><section class="teacher-paper"><h2>Bài làm đã lưu</h2>${selected ? `<p class="small muted">${submitted ? `Đã nộp${Number.isFinite(selected.finalScore) ? ' · ' + selected.finalScore + ' câu đúng' : ''}` : 'Chưa nộp · Chưa có kết quả chính thức'}</p>${questions.length ? questions.map(n => `<div class="teacher-answer"><span>Câu ${escape(n)}</span><span>${escape(answers[n] || 'Chưa nhập')}</span></div>`).join('') : '<p class="muted">Chưa có câu trả lời được lưu.</p>'}<h3 style="margin-top:26px">Ghi chú học viên</h3><div class="teacher-notes">${escape(selected.notes || 'Chưa có ghi chú.')}</div>` : '<p class="muted">Chưa có lần làm nào được lưu. Việc xem trang này không tạo lượt làm bài.</p>'}</section></div>`;
  }
  const markup = `<a class="teacher-back" href="#students" id="detail-back">← Về danh sách học viên</a><p class="teacher-kicker">${escape($('page-title').textContent)}</p><div class="teacher-detail-heading"><div><h1>${escape(data.student.name)}</h1><span class="badge ${submitted ? 'done' : 'pending'}">${submitted ? 'Đã nộp · Chỉ xem' : 'Chưa nộp · Chỉ xem'}</span><p class="teacher-saved">${escape(data.student.classCode)} · ${date(data.savedAt || data.submittedAt || data.links?.at(-1)?.savedAt)}</p></div><button class="secondary" id="refresh-detail">Cập nhật bài đã lưu</button></div>${content}${safeLink(data.documentUrl) ? `<a class="teacher-document" target="_blank" rel="noopener noreferrer" href="${escape(safeLink(data.documentUrl))}">Mở tài liệu bài tập ↗</a>` : ''}`;
  const identity=JSON.stringify([state.code,state.classId,state.selected,state.attemptId,...(speaking?[data.student.studentRef]:[])]);
  if(state.readingIdentity===identity&&$('detail').firstChild){
    // Vẫn đọc nền; chỉ sửa vùng đổi, giữ thẻ đang mở/đóng, bôi chọn và vị trí đọc.
    const template=document.createElement('template');template.innerHTML=markup;
    patchReadingView($('detail'),template.content,{
      nodeKey:node=>node.nodeType===1?(node.id||node.dataset.readingKey||''):'',
      boundary:(existing,incoming)=>existing.hasAttribute('data-review-panel')&&incoming.hasAttribute('data-review-panel')
        ?'keep':existing.nodeName==='DETAILS'&&incoming.nodeName==='DETAILS'&&existing.innerHTML===incoming.innerHTML?'keep':undefined
    });
  }else $('detail').innerHTML=markup;
  state.readingIdentity=identity;
  $('detail').hidden = false;$('list-panel').hidden = true;
}
async function loadDetail(id, epoch = resetRequests(), navigate = true, requestedAttemptId) {
  if (!workId(id)) return;
  const selectedAttemptId=requestedAttemptId??(state.selected===id?state.attemptId:null);
  if(state.selected!==id){state.attemptId=null;state.docsState=null;}
  state.selected = id;
  try {
    const data = await request(detailPath(id,selectedAttemptId));
    if (epoch !== generation || state.selected !== id) return;
    if(!speaking)state.attemptId=selectedAttemptId;
    state.detail = data;renderDetail();if (navigate) rememberView();notice('Chỉ xem bản đã lưu; không khởi động, nộp hoặc chấm bài thay học viên.');schedule();
  } catch (error) { await handle(error, epoch); }
}
async function showLogin() {
  bootGeneration = null;resumeBoot = false;
  $('auth').hidden = false;notice('Đăng nhập Google để kiểm quyền lớp.');
  $('remember-wrap').hidden = speaking;
  try {
    const clientId = speaking ? config.GOOGLE_CLIENT_ID : (await request('/config')).googleClientId;
    if (!clientId) throw new Error('Chưa cấu hình đăng nhập Google.');
    googleLoading ||= new Promise((resolve, reject) => {
      const script = document.createElement('script');script.src = 'https://accounts.google.com/gsi/client';
      script.onload = resolve;script.onerror = () => { googleLoading = null;reject(new Error('Chưa tải được Google. Hãy tải lại trang.')); };document.head.append(script);
    });
    await googleLoading;
    window.google.accounts.id.initialize({ client_id: clientId, auto_select: false, callback: async value => {
      try {
        await request(speaking ? '/api/auth/session' : '/teacher/login', { credential: value.credential, ...(!speaking ? { remember: $('remember').checked } : {}) });
        await boot();
      } catch (error) { await handle(error); }
    } });
    window.google.accounts.id.renderButton($('google-signin'), { type: 'standard', theme: 'outline', size: 'large', text: 'signin_with' });
  } catch (error) { notice(error.message, 'error'); }
}
$('logout').addEventListener('click', async () => {
  bootGeneration = null;resumeBoot = false;
  resetRequests();privateClear();
  try {
    await request(speaking ? '/api/auth/session' : '/teacher/logout', speaking ? undefined : {}, { method: speaking ? 'DELETE' : 'POST' });
    try { localStorage.setItem(`${product}-teacher-logout`, crypto.randomUUID()); } catch { /* Cookie vẫn là nguồn phiên. */ }
    window.google?.accounts?.id?.disableAutoSelect();await showLogin();
  } catch (error) { notice('Chưa xác nhận đăng xuất trên máy chủ. ' + error.message, 'error'); }
});
$('class-select').addEventListener('change', () => { privateClear();state.classId = $('class-select').value;rememberView({ view: 'list', clearEntry: true });$('workspace').hidden = false;$('list-panel').hidden = false;refresh(); });
$('refresh').addEventListener('click', () => refresh());
$('retry').addEventListener('click', () => boot());
$('search').addEventListener('input', () => {
  if (state.focusRef) { state.focusRef = null;rememberView({ view: state.selected ? 'detail' : 'list', clearEntry: true }); }
  renderRows();
});
$('status-filter').addEventListener('input', renderRows);
$('rows').addEventListener('click', event => { const button = event.target.closest('[data-unit]');if (button) loadDetail(button.dataset.unit); });
$('detail').addEventListener('click', event => {
  const review=event.target.closest('[data-review-link]');
  if(review)void showSpeakingReview(review);
  if (event.target.closest('#refresh-detail')) loadDetail(state.selected);
  if (event.target.closest('#detail-back')) { event.preventDefault();resetRequests();state.selected = null;state.detail = null;state.attemptId = null;rememberView({ view: 'list' });$('detail').hidden = true;$('detail').replaceChildren();$('list-panel').hidden = false;document.body.classList.remove('teacher-view-detail');schedule(); }
});
$('detail').addEventListener('change', event => { if (event.target.id === 'attempt-select') {
  const wanted=event.target.value;
  if(!speaking&&wanted!==state.attemptId){event.target.value=state.attemptId;void loadDetail(state.selected,undefined,true,wanted);}
  else {state.attemptId=wanted;renderDetail();rememberView();}
} });
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    // Nếu đang kiểm quyền lần đầu, ghi nhớ để vào lại khi quay về tab; chưa có workspace để refresh.
    resumeBoot ||= bootGeneration !== null;
    clearTimeout(timer);controller.abort();generation++;
    closeTracking();
  } else if (resumeBoot) { resumeBoot = false;boot(); }
  else if (!$('workspace').hidden) refresh(true);
});
window.addEventListener('storage', event => {
  if(event.key===`${product}-teacher-logout`||event.key==='izone:teacher-sso-logout'){resetRequests();privateClear();showLogin();}
  else if(event.key==='izone:teacher-sso-login')boot();
});
window.addEventListener('popstate', () => boot());
boot();
