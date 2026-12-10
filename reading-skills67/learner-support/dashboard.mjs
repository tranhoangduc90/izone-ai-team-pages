const byId = id => document.getElementById(id);
const root = byId('teacher-app');
const panel = byId('dashboard');
const classPicker = byId('class-picker');
const search = byId('search');
const filter = byId('filter');
const list = byId('students');
const editor = byId('editor');
const form = byId('edit-form');
const feedback = byId('feedback');
const login = byId('login');
const prefix = window.READING67_API_BASE;
const label = {needs_support: 'Cần hỗ trợ', standard: 'Luồng thông thường'};
const sourceName = {
  'mini-test-lesson-5': 'Mini Test Buổi 5', 'term-test-1': 'Term Test 1', 'term-test-2': 'Term Test 2',
};
const formatter = new Intl.DateTimeFormat('vi-VN', {
  dateStyle: 'short', timeStyle: 'short', timeZone: 'Asia/Ho_Chi_Minh',
});
const escape = value => String(value ?? '').replace(/[&<>"']/g, char => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
})[char]);
const normalize = value => value.toLowerCase().normalize('NFD')
  .replace(/\p{M}/gu, '').replaceAll('đ', 'd').trim();
const chip = value => '<span class="badge ' + (value === 'needs_support' ? 'support' : 'regular') +
  '">' + escape(label[value]) + '</span>';
const source = info => sourceName[info.sourceTest] ||
  (info.state === 'conflict' ? 'Kết quả đang đối soát' :
    info.basis === 'latest' ? 'Chưa có bài test đủ điểm' : 'Chưa có kết quả đã xác minh');
const errorText = {
  SUPPORT_SCORES_DENIED: "Tài khoản chưa có quyền xem điểm lớp này.",
  ACCESS_DENIED: 'Tài khoản này chưa được cấp quyền lớp.',
  SUPPORT_WRITE_DENIED: 'Bạn có quyền xem. Quyền chỉnh nhãn không còn hiệu lực.',
  STUDENT_ACCESS_DENIED: 'Học viên không còn thuộc danh sách của lớp này.',
  TEACHER_LOGIN_REQUIRED: 'Phiên đã hết hạn. Vui lòng đăng nhập lại.',
  GOOGLE_IDENTITY_INVALID: 'Google chưa xác minh được tài khoản.',
};
let rows = [];
let canEdit = false;
let canViewScores = false;
let requestClass;
let edit;
let pendingChange;
let saving = false;
let opener;
let activeClass;

async function request(path, {body, signal} = {}) {
  const response = await fetch(prefix + path, {
    credentials: 'include', cache: 'no-store', signal,
    ...(body ? {
      method: 'POST', headers: {'Content-Type': 'application/json', 'X-Izone-Csrf': '1'},
      body: JSON.stringify(body),
    } : {}),
  });
  let data;
  try { data = await response.json(); } catch { data = {}; }
  if (!response.ok) throw Object.assign(
    new Error(errorText[data.error] || 'Chưa đọc được dữ liệu. Hãy thử lại.'),
    {code: data.error, status: response.status},
  );
  return data;
}

function status(message, isError = false) {
  feedback.textContent = message;
  feedback.classList.toggle('is-error', isError);
}

const selectedSkills = {listening: 'Listening', reading: 'Reading', writing: 'Writing'};
const testSlugs = Object.keys(sourceName).reverse();
const displayedBand = new Intl.NumberFormat('vi-VN', {minimumFractionDigits: 1, maximumFractionDigits: 2});
const scoreDialog = byId('score-dialog');
let scoreOpener;
let requestedScores;

function summaryText(test) {
  if (test.average != null) return 'TB ' + displayedBand.format(test.average);
  if (test.complete) return 'Chưa xác định được trung bình chính xác';
  const wait = test.waiting.length ? '. Chờ chấm ' + test.waiting.map(skill => selectedSkills[skill]).join(', ') : '';
  return 'Có điểm ' + test.ready + '/' + test.required + ' kỹ năng' +
    (test.conflict ? '. Đang đối soát' : wait);
}

function scoreCell(row) {
  const scores = row.scoreSummary;
  const latest = scores?.latest;
  const basis = scores?.basis;
  const same = latest && basis?.slug === latest.slug;
  const latestText = latest ? '<strong>' + escape(sourceName[latest.slug]) + '</strong> · ' +
    escape(summaryText(latest)) + (same ? ' · Đang dùng để phân loại' : '') : 'Chưa ghi nhận điểm test';
  const basisText = !same && basis ? '<small>Hệ thống đang dùng <b>' + escape(sourceName[basis.slug]) + '</b> · ' +
    escape(summaryText(basis)) + '</small>' : '';
  const freshness = scores?.stale ? '<small>Đang dùng điểm xác minh lúc ' +
    escape(formatter.format(new Date(scores.verifiedAt))) + '</small>' : '';
  return '<td class="scores-cell">' + latestText + basisText + freshness +
    '<button type="button" class="score-link" data-scores="' + escape(row.id) + '">Xem điểm</button></td>';
}

function skillText(grade) {
  if (grade?.state === 'final') return typeof grade.band === 'number' ? displayedBand.format(grade.band) : grade.band;
  if (grade?.state === 'waiting') return 'Chờ chấm';
  if (grade?.state === 'conflict') return 'Đang đối soát';
  return 'Chưa nhận được điểm';
}

function displayDetails(data) {
  const tests = new Map(data?.assessments.map(item => [item.slug, item]));
  byId('score-rows').innerHTML = testSlugs.map(slug => {
    const test = tests.get(slug);
    const skills = Object.entries(selectedSkills).map(([skill, title]) => '<td data-skill="' + title + '">' +
      escape(skill === 'writing' && slug === 'mini-test-lesson-5' ? '—' : skillText(test?.skills[skill])) + '</td>');
    const card = test ? {
      ...test,
      ready: Object.values(test.skills).filter(grade => grade.state === 'final').length,
      required: Object.keys(test.skills).length,
      waiting: [],
      conflict: test.status === 'conflict',
    } : null;
    const mark = data?.basis?.slug === slug ? '<small>Đang dùng để phân loại</small>' :
      test?.complete ? '<small>Đủ điểm</small>' : '';
    return '<tr><th scope="row">' + escape(sourceName[slug]) + '</th>' + skills.join('') +
      '<td>' + escape(card ? summaryText(card) : 'Chưa ghi nhận điểm') + mark + '</td></tr>';
  }).join('');
  byId('score-table').hidden = false;
  byId('score-status').textContent = data?.verifiedAt
    ? (data.stale ? 'Đang dùng điểm xác minh lúc ' : 'Đã đối chiếu lúc ') + formatter.format(new Date(data.verifiedAt))
    : 'Chưa ghi nhận điểm test.';
}

async function showScoreDetails(row, button) {
  if (!canViewScores) return;
  const targetClass = activeClass;
  const target = new AbortController();
  requestedScores?.abort();
  requestedScores = target;
  scoreOpener = button;
  byId('score-name').textContent = row.name + ' · ' + classPicker.selectedOptions[0].textContent;
  byId('score-status').textContent = 'Đang tải điểm…';
  byId('score-table').hidden = true;
  scoreDialog.showModal();
  byId('close-scores').focus();
  try {
    const data = await request('/teacher/support/classes/' + encodeURIComponent(targetClass) + '/students/' +
      encodeURIComponent(row.id) + '/scores', {signal: target.signal});
    if (!target.signal.aborted && activeClass === targetClass) displayDetails(data.scoreDetails);
  } catch (error) {
    if (!target.signal.aborted) byId('score-status').textContent = error.message;
  }
}

byId('close-scores').addEventListener('click', () => scoreDialog.close());
scoreDialog.addEventListener('close', () => {
  requestedScores?.abort();
  if (scoreOpener?.isConnected) scoreOpener.focus({preventScroll: true});
});
byId('edit-scores').addEventListener('click', event => {
  if (edit) void showScoreDetails(edit.row, event.currentTarget);
});

function render() {
  byId('score-column').hidden = !canViewScores;
  byId('total').textContent = rows.length;
  byId('support-count').textContent = rows.filter(row => row.decision === 'needs_support').length;
  byId('manual-count').textContent = rows.filter(row => row.manualDecision).length;
  const query = normalize(search.value);
  const mode = filter.value;
  const shown = rows.filter(row => normalize(row.name).includes(query) &&
    (mode === 'all' || (mode === 'manual' ? !!row.manualDecision : mode === row.decision)));
  byId('empty').hidden = shown.length > 0;
  byId('empty').textContent = rows.length ? 'Không tìm thấy học viên phù hợp.' : 'Lớp chưa có học viên đang học.';
  list.innerHTML = shown.map(row => '<tr><td>' + escape(row.name) + '</td><td>' + chip(row.decision) +
    '<small' + (row.manualDecision ? ' class="manual">Giảng viên đã chọn' : '>Tự động') +
    '</small></td>' + (canViewScores ? scoreCell(row) : '') +
    '<td class="automatic-cell">' + escape(label[row.automatic.decision]) + '<small>' + escape(source(row.automatic)) +
    '</small></td><td><button type="button" class="btn outline" data-edit="' + escape(row.id) + '">' +
    (canEdit ? 'Chỉnh nhãn' : 'Xem nhãn') + '</button></td></tr>').join('');
}

async function loadClass({keepFeedback = false} = {}) {
  const selected = classPicker.value;
  requestClass?.abort();
  if (!selected) return;
  const controller = new AbortController();
  requestClass = controller;
  const {signal} = controller;
  list.setAttribute('aria-busy', 'true');
  if (activeClass !== selected) {
    rows = [];
    canEdit = false;
    canViewScores = false;
    byId('score-column').hidden = true;
    list.replaceChildren();
    byId('empty').hidden = true;
    for (const id of ['total', 'support-count', 'manual-count']) byId(id).textContent = '–';
  }
  if (!keepFeedback) status('Đang tải lớp…');
  try {
    const data = await request('/teacher/support/classes/' + encodeURIComponent(selected), {signal});
    if (signal.aborted) return;
    activeClass = selected;
    rows = data.students;
    canEdit = data.canEdit;
    canViewScores = data.canViewScores;
    render();
    if (!keepFeedback) status(canEdit ? '' : 'Bạn có quyền xem lớp này.');
  } catch (error) {
    if (!signal.aborted) {
      if (error.status === 401) {
        if (editor.open) editor.close();
        panel.hidden = true;
        rows = [];
        showLogin();
      } else status(error.message, true);
    }
  } finally {
    if (!signal.aborted) list.setAttribute('aria-busy', 'false');
  }
}

function comparison(row) {
  byId('comparison').innerHTML = '<div><small>Đang áp dụng</small>' + chip(row.decision) +
    '</div><div><small>Tự động</small><b>' + escape(label[row.automatic.decision]) +
    '</b><small>' + escape(source(row.automatic)) + '</small></div>';
  byId('auto-hint').textContent = 'Hiện tại sẽ dùng nhãn ' + label[row.automatic.decision] + '.';
}

function openEdit(row, button) {
  edit = {row, classId: activeClass, endpoint: '/teacher/support/classes/' +
    encodeURIComponent(activeClass) + '/students/' + encodeURIComponent(row.id)};
  opener = button;
  pendingChange = null;
  byId('editor-name').textContent = row.name + ' · ' + classPicker.selectedOptions[0].textContent;
  byId('editor-title').textContent = canEdit ? 'Chỉnh nhãn' : 'Xem nhãn';
  byId('edit-fields').hidden = !canEdit;
  byId('save').hidden = !canEdit;
  byId('edit-scores').hidden = !canViewScores;
  byId('note').value = '';
  byId('edit-status').textContent = '';
  byId('history-details').open = false;
  byId('history').replaceChildren();
  byId('history-more').hidden = true;
  comparison(row);
  form.elements.mode.value = row.manualDecision ?? 'automatic';
  editor.showModal();
  (canEdit ? form.querySelector('input:checked') : byId('close-editor')).focus();
}

async function history(before) {
  const selected = edit;
  if (!selected) return;
  if (!before) byId('history').innerHTML = '<li>Đang đọc lịch sử…</li>';
  try {
    const response = await request(selected.endpoint + '/history' + (before ? '?before=' + before : ''));
    if (edit !== selected || !editor.open) return;
    const content = response.entries.map(event => '<li><b>' +
      escape(label[event.previousEffective]) + ' → ' + escape(label[event.nextEffective]) +
      '</b><time>' + escape(formatter.format(new Date(event.createdAt))) + ' · ' + escape(event.actor) +
      '</time><small>' + (event.nextManual ? 'Giảng viên đã chọn' : 'Đã về tự động') + '</small>' +
      (event.note ? '<span>' + escape(event.note) + '</span>' : '') + '</li>').join('');
    if (before) byId('history').insertAdjacentHTML('beforeend', content);
    else byId('history').innerHTML = content || '<li>Chưa có thay đổi từ giảng viên.</li>';
    byId('history-more').hidden = !response.nextBeforeRevision;
    byId('history-more').dataset.before = response.nextBeforeRevision ?? '';
  } catch (error) {
    if (edit === selected && editor.open) byId('history').textContent = error.message;
  }
}

form.addEventListener('submit', async event => {
  event.preventDefault();
  if (!edit || !canEdit || saving) return;
  const selected = edit;
  const values = {mode: form.elements.mode.value, expectedRevision: selected.row.revision, note: byId('note').value};
  const signature = JSON.stringify(values);
  if (pendingChange?.signature !== signature) pendingChange = {signature, operationId: crypto.randomUUID()};
  const {operationId} = pendingChange;
  saving = true;
  byId('save').disabled = true;
  byId('edit-status').textContent = 'Đang lưu…';
  let saved = false;
  try {
    await request(selected.endpoint, {body: {...values, operationId}});
    saved = true;
  } catch (error) {
    if (error.code === 'SUPPORT_REVISION_CONFLICT' || error.code === 'SUPPORT_OPERATION_CONFLICT') {
      pendingChange = null;
      await loadClass({keepFeedback: true});
      const newer = rows.find(row => row.id === selected.row.id);
      if (newer) {
        selected.row = newer;
        comparison(newer);
      }
      if (editor.open) byId('edit-status').textContent = 'Nhãn đã được cập nhật ở nơi khác. Hãy đọc lại trước khi lưu.';
    } else if (error.status && error.status < 500) {
      byId('edit-status').textContent = error.message;
      if (error.status === 403) {
        await loadClass({keepFeedback: true});
        byId('save').hidden = !canEdit;
      }
    } else {
      try {
        const result = await request(selected.endpoint + '/operations/' + operationId);
        saved = result.operation?.status === 'saved';
      } catch { /* Giữ nguyên mã thao tác nếu chưa xác nhận được lần lưu. */ }
      if (!saved) byId('edit-status').textContent = 'Chưa xác nhận được lần lưu. Hãy thử lưu lại.';
    }
  } finally {
    saving = false;
    byId('save').disabled = false;
  }
  if (!saved || edit !== selected) return;
  pendingChange = null;
  editor.close();
  status('Đã lưu nhãn cho ' + selected.row.name + '.');
  await loadClass({keepFeedback: true});
  (list.querySelector('[data-edit="' + selected.row.id + '"]') || search).focus({preventScroll: true});
});

classPicker.addEventListener('change', () => void loadClass());
search.addEventListener('input', render);
filter.addEventListener('change', render);
byId('refresh').addEventListener('click', () => void loadClass());
list.addEventListener('click', event => {
  const button = event.target.closest('[data-edit], [data-scores]');
  const row = button && rows.find(value => value.id === (button.dataset.edit ?? button.dataset.scores));
  if (!row) return;
  if (button.dataset.scores) void showScoreDetails(row, button);
  else openEdit(row, button);
});
for (const button of form.querySelectorAll('[data-close]')) button.addEventListener('click', () => {
  if (!saving) editor.close();
});
editor.addEventListener('cancel', event => { if (saving) event.preventDefault(); });
editor.addEventListener('close', () => { if (opener?.isConnected) opener.focus({preventScroll: true}); });
byId('history-details').addEventListener('toggle', event => { if (event.target.open) void history(); });
byId('history-more').addEventListener('click', event => void history(event.target.dataset.before));

async function enter() {
  const data = await request('/teacher/support/classes');
  login.hidden = true;
  panel.hidden = false;
  byId('logout').hidden = false;
  root.setAttribute('aria-busy', 'false');
  classPicker.replaceChildren(...data.classes.map(row => new Option(row.classCode, row.id)));
  if (!data.classes.length) status('Tài khoản chưa được cấp quyền lớp.');
  else await loadClass();
}

let loginSequence = 0;
async function showLogin() {
  const revision = ++loginSequence;
  login.hidden = false;
  byId('logout').hidden = true;
  byId('teacher-error').textContent = '';
  try {
    const config = await request('/config');
    const finish = async credential => {
      if (revision !== loginSequence) return;
      try {
        await request('/teacher/login', {body: {credential, remember: byId('teacher-remember').checked}});
        await enter();
      } catch (error) { byId('teacher-error').textContent = error.message; }
    };
    const start = () => {
      if (revision !== loginSequence) return;
      const gis = window.google.accounts.id;
      gis.initialize({client_id: config.googleClientId, callback: value => void finish(value.credential)});
      byId('google-button').replaceChildren();
      gis.renderButton(byId('google-button'), {theme: 'outline', size: 'large', text: 'signin_with'});
    };
    if (window.google?.accounts?.id) start();
    else {
      const script = document.createElement('script');
      script.src = 'https://accounts.google.com/gsi/client';
      script.onload = start;
      script.onerror = () => { byId('teacher-error').textContent = 'Chưa tải được đăng nhập Google.'; };
      document.head.append(script);
    }
  } catch (error) { byId('teacher-error').textContent = error.message; }
}

byId('logout').addEventListener('click', async () => {
  try {
    await request('/teacher/logout', {body: {}});
    requestClass?.abort();
    activeClass = null;
    rows = [];
    panel.hidden = true;
    showLogin();
  } catch (error) { status(error.message, true); }
});

try {
  await enter();
} catch (error) {
  if (error.status === 401) await showLogin();
  else byId('boot-status').textContent = error.message;
} finally {
  root.setAttribute('aria-busy', 'false');
  if (!login.hidden || !panel.hidden) byId('boot-status').hidden = true;
}
