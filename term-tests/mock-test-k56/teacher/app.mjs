import { apiBase } from '../config.mjs';
import { node } from '../questions.mjs';
import { renderResult } from '../result.mjs';

const $ = id => document.getElementById(id);
const storageKey = 'mock-k56-teacher:' + apiBase;
let token = sessionStorage.getItem(storageKey);
let revision = 0;
let detailRevision = 0;
let permissions = {};
let supportAction;
const phases = { not_started: 'Chưa bắt đầu', listening_setup: 'Chuẩn bị nghe', listening: 'Đang nghe',
  reading_ready: 'Chờ Reading', reading: 'Đang làm Reading', writing_ready: 'Chờ Writing', writing: 'Đang viết', complete: 'Đã nộp đủ bài' };
const writing = { submitted: 'Đã nộp', queued: 'Chờ chấm', grading: 'Đang chấm', review_required: 'Cần kiểm tra' };

function status(text) { $('teacher-status').textContent = text; }
function signedOut() {
  token = null;
  ++revision;
  ++detailRevision;
  sessionStorage.removeItem(storageKey);
  $('teacher-dashboard').hidden = true;
  $('teacher-roster').replaceChildren();
  $('result').hidden = true;
  for (const id of ['result-student', 'result-meta', 'scores', 'result-status', 'result-writing', 'result-details', 'result-performance']) {
    $(id).replaceChildren();
  }
  $('sign-out').hidden = true;
  $('teacher-login').hidden = false;
  $('support-dialog').close();
  window.google?.accounts.id.disableAutoSelect();
}

async function request(path, payload) {
  const headers = new Headers();
  if (token) headers.set('Authorization', 'Bearer ' + token);
  if (payload) headers.set('Content-Type', 'application/json');
  const response = await fetch(apiBase + '/api/teacher/' + path, {
    method: payload ? 'POST' : 'GET', headers, body: payload && JSON.stringify(payload),
    cache: 'no-store', signal: AbortSignal.timeout(15000),
  });
  if (response.status === 401) signedOut();
  const data = await response.json();
  if (!response.ok) throw new Error(data.error ?? 'Không tải được khu vực giảng viên.');
  return data;
}

async function readDetail(student, classId) {
  const current = ++detailRevision;
  $('result').hidden = true;
  const query = new URLSearchParams({ classId, studentId: student.id, attemptId: student.attemptId });
  const result = await request('result?' + query);
  if (current !== detailRevision || $('teacher-class').value !== classId || !token) return;
  renderResult(result);
  $('result').hidden = false;
  $('result').scrollIntoView({ block: 'start' });
}

function score(result) {
  return result ? result.correct + '/' + result.max + ' · Band ' + result.band : '—';
}
async function loadClass() {
  const current = ++revision;
  ++detailRevision;
  $('result').hidden = true;
  $('teacher-roster').replaceChildren();
  const classId = $('teacher-class').value;
  if (!classId) return;
  status('Đang tải danh sách lớp…');
  const students = await request('roster?' + new URLSearchParams({ classId }));
  if (current !== revision || !token) return;
  for (const student of students) {
    const row = node('tr');
    const essay = student.results.writing;
    row.append(node('td', student.name), node('td', phases[student.phase]),
      node('td', score(student.results.listening)), node('td', score(student.results.reading)),
      node('td', essay?.status === 'ready' ? 'Band ' + essay.band : writing[essay?.status] ?? '—'));
    const detail = node('td');
    if (student.attemptId && student.phase === 'complete') {
      const button = node('button', 'Xem kết quả', 'button');
      button.type = 'button';
      button.addEventListener('click', () => readDetail(student, classId).catch(error => status(error.message)));
      detail.append(button);
    }
    if (student.attemptId) {
      const actions = [permissions.operator && ['recover', 'Khôi phục'],
        (permissions.replace || permissions.operator) && ['replace', 'Cấp lại lượt']].filter(Boolean);
      for (const [action, label] of actions) {
        const button = node('button', label, 'button');
        button.type = 'button';
        button.addEventListener('click', () => showSupport(action, student, classId));
        detail.append(button);
      }
    }
    row.append(detail);
    $('teacher-roster').append(row);
  }
  status(students.length ? '' : 'Lớp chưa có học viên.');
}

async function showDashboard() {
  const [classes, access] = await Promise.all([request('classes'), request('permissions')]);
  permissions = access;
  renderAcceptance();
  $('teacher-class').replaceChildren(...classes.map(group => new Option(group.name, group.id)));
  $('teacher-login').hidden = true;
  $('sign-out').hidden = false;
  $('teacher-dashboard').hidden = false;
  await loadClass();
}

function renderAcceptance() {
  $('acceptance-control').hidden = !permissions.acceptance;
  $('acceptance-control').textContent = permissions.open ? 'Tạm dừng lượt mới' : 'Mở nhận lượt mới';
}

function showSupport(action, student, classId) {
  const captions = { recover: 'Khôi phục lượt thi', replace: 'Cấp lại lượt thi',
    acceptance: permissions.open ? 'Tạm dừng lượt mới' : 'Mở nhận lượt mới' };
  supportAction = { action, classId, studentId: student?.id, attemptId: student?.attemptId };
  $('support-title').textContent = captions[action];
  $('support-description').textContent = action === 'acceptance' ? 'Áp dụng cho lượt mới toàn khóa K56.' : student.name;
  if (action === 'replace') $('support-description').append('. Lượt hiện tại sẽ được lưu để đối soát. Học viên làm lại từ Listening.');
  $('support-reason').value = '';
  $('support-status').textContent = '';
  $('support-code').hidden = true;
  $('support-code').value = '';
  $('support-code-label').hidden = true;
  $('support-submit').hidden = false;
  $('support-dialog').showModal();
}

async function boot() {
  if (token) {
    try { await showDashboard(); }
    catch (error) { status(error.message); }
  }
  const { googleClientId, challenge } = await request('config');
  if (!googleClientId) {
    if (!token) status('Bản này chưa được cấp cấu hình đăng nhập Google.');
    return;
  }
  const script = node('script');
  script.src = 'https://accounts.google.com/gsi/client';
  script.onerror = () => status('Không tải được nút đăng nhập Google.');
  script.onload = () => {
    window.google.accounts.id.initialize({ client_id: googleClientId, nonce: challenge, callback: async ({ credential }) => {
      try {
        ({ token } = await request('session', { credential, challenge }));
        sessionStorage.setItem(storageKey, token);
        await showDashboard();
      } catch (error) { status(error.message); }
    } });
    window.google.accounts.id.renderButton($('google-sign-in'), { theme: 'outline', size: 'large' });
  };
  document.head.append(script);
}

$('teacher-class').addEventListener('change', () => loadClass().catch(error => status(error.message)));
$('teacher-refresh').addEventListener('click', () => loadClass().catch(error => status(error.message)));
$('acceptance-control').addEventListener('click', () => showSupport('acceptance', null, $('teacher-class').value));
$('support-cancel').addEventListener('click', () => $('support-dialog').close());
$('support-dialog').addEventListener('close', () => {
  supportAction = undefined;
  $('support-code').value = '';
});
$('support-form').addEventListener('submit', async event => {
  event.preventDefault();
  const selected = supportAction;
  if (!selected) return;
  const { action, classId, studentId, attemptId } = selected;
  $('support-submit').disabled = true;
  try {
    const result = await request(action + '?' + new URLSearchParams({ classId }), {
      reason: $('support-reason').value, studentId, attemptId,
      ...(action === 'acceptance' && { open: !permissions.open }),
    });
    if (supportAction !== selected) return;
    if (action === 'acceptance') {
      permissions.open = result.open;
      renderAcceptance();
    }
    if (result.code) {
      $('support-code').value = result.code;
      $('support-code').hidden = false;
      $('support-code-label').hidden = false;
      const recoveryLink = node('a', 'đường dẫn khôi phục');
      recoveryLink.href = new URL('../#recover', location.href).href;
      $('support-status').replaceChildren('Gửi ', recoveryLink, ' và mã riêng cho học viên đã xác minh.');
    } else {
      $('support-status').textContent = 'Đã cập nhật và đọc lại trạng thái.';
      await loadClass();
    }
    $('support-submit').hidden = true;
  } catch (error) { $('support-status').textContent = error.message; }
  finally { $('support-submit').disabled = false; }
});
$('sign-out').addEventListener('click', () => { signedOut(); status('Đã đăng xuất khỏi Mock Test.'); });
boot().catch(error => status(error.message));
