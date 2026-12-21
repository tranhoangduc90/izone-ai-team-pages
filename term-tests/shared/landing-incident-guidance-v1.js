/*
 * Dữ liệu nhận vào: mã lớp nhập tay hoặc danh sách lớp API trả sau khi Google xác thực giảng viên.
 * Xử lý: chỉ hiện lớp đã được backend cấp quyền, xếp mã mới trước và tạo đúng link bài test.
 * Kết quả: giảng viên chọn lớp rồi mở bản computer-based, answer sheet hoặc trang kết quả.
 * Khi lỗi: giữ ô nhập tay, không hiện dữ liệu lớp và báo rõ để người dùng thử đăng nhập lại.
 */

import { createTeacherLoginPreference } from '../../shared/teacher-login-preference.js?rev=20260918-v1';
import { createTeacherSessionClient, teacherSessionRequestOptions } from '../../shared/teacher-session-client.js?rev=20261026-startup1&startup=20261026-v2';
import { sortClassesNewestFirst } from './landing-model.js?rev=20260904-landing-google-auth-v1';

import {createTeacherAuthState} from '../../shared/teacher-auth-state.js?v=20261026-startup2';
import { demoJournalPage as currentDemoPage } from '../demo/journal-entry-v8.mjs';
const appConfig = window.TERM_TEST_APP_CONFIG || {};
const input = document.getElementById('classCode');
const classSelect = document.getElementById('classSelect');
const classHelp = document.getElementById('classHelp');
const loginBadge = document.getElementById('loginBadge');
const loginStatus = document.getElementById('loginStatus');
const googleSignInButton = document.getElementById('googleSignInButton');
const logoutButton = document.getElementById('logoutButton');
const rememberTeacherLogin = document.getElementById('rememberTeacherLogin');
const classLabel = document.getElementById('classCodeLabel');
const picker = document.getElementById('testPicker');
const actions = document.getElementById('testActions');
const chosenName = document.getElementById('chosenName');
const rescue = document.getElementById('rescue');
const studentLink = document.getElementById('studentLink');
const copyStatus = document.getElementById('copyStatus');
const openExam = document.getElementById('openExam');
const paperAudio = document.getElementById('paperAudio');
const answerSheet = document.getElementById('answerSheet');
const audioRoutes = {
  'term-test-1': 'term-test-1-audio.html',
  'term-test-2': 'term-test-2-audio.html',
  'mini-test-lesson-5': 'mini-test-listening-audio.html'
};
let selectedButton;
let copyVersion = 0;
const loginPreference = createTeacherLoginPreference(() => window.localStorage);
const sessionClient = createTeacherSessionClient({
  apiBaseUrl: appConfig.API_BASE_URL,
  sessionPath: '/api/auth/session'
});

const authView=createTeacherAuthState({panel:document.getElementById('teacher-login-controls'),notice:loginStatus,badge:loginBadge,retry:()=>restoreSession()});
let googleStarted=false;
let authenticated = false;
let loginGeneration = 0;
let examMode = new URLSearchParams(location.search).get('mode') === 'read_first' ? 'read_first' : 'lis_first';
const orderButtons = [...document.querySelectorAll('[data-exam-mode]')];
function showOrder() {
  orderButtons.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.examMode === examMode)));
}
orderButtons.forEach(button => button.addEventListener('click', () => {
  examMode = button.dataset.examMode;
  showOrder();
  refreshLinks();
}));
showOrder();

function selectedClassCode() {
  const value = classSelect.hidden ? input.value : classSelect.value;
  return String(value || '').trim().toUpperCase();
}

function validClassCode(value) {
  return /^[A-Z0-9_-]{2,32}$/.test(value);
}

function showManualEntry(message = 'Bạn vẫn có thể nhập mã lớp khi chưa đăng nhập.') {
  input.hidden = false;
  classSelect.hidden = true;
  classSelect.replaceChildren();
  classHelp.textContent = message;
  loginBadge.textContent = 'Giảng viên chưa đăng nhập';
  logoutButton.hidden = true;
  googleSignInButton.hidden = false;
  classLabel.htmlFor = 'classCode';
  refreshLinks();
}

function showAuthorizedClasses(payload) {
  const classes = sortClassesNewestFirst(payload.classes || []);
  if (!classes.length) throw new Error('Tài khoản chưa được cấp quyền cho lớp nào.');
  const requested = input.value.trim().toUpperCase();
  classSelect.replaceChildren(...classes.map(item => {
    const option = document.createElement('option');
    option.value = item.name;
    option.textContent = item.name;
    return option;
  }));
  const matchingClass = classes.find(item => item.name.toUpperCase() === requested);
  classSelect.value = matchingClass?.name || classes[0].name;
  input.hidden = true;
  classSelect.hidden = false;
  classLabel.htmlFor = 'classSelect';
  classHelp.textContent = 'Chỉ hiển thị các lớp tài khoản này được cấp quyền; lớp mới hơn nằm trên.';
  const reviewerName = payload.reviewer?.displayName || payload.reviewer?.email || 'Giảng viên';
  loginBadge.textContent = `Đã đăng nhập: ${reviewerName}`;
  loginStatus.textContent = `Đã tải ${classes.length} lớp.`;
  logoutButton.hidden = false;
  googleSignInButton.hidden = true;authView.ready();
  refreshLinks();
}

async function loadAuthorizedClasses() {
  if (!appConfig.API_BASE_URL) throw new Error('Chưa cấu hình địa chỉ API.');
  if (!authenticated) throw new Error('Bạn chưa đăng nhập Google.');
  const generation = loginGeneration;
  const response = await fetch(`${appConfig.API_BASE_URL}/api/term-tests/teacher/options`, teacherSessionRequestOptions({ cache: 'no-store' }));
  const payload = await response.json().catch(() => null);
  if (generation !== loginGeneration) return;
  if (!response.ok || !payload?.ok) {
    const error = new Error(payload?.message || (response.status === 401
      ? 'Phiên đăng nhập đã hết hạn; hãy đăng nhập lại.'
      : `Không tải được danh sách lớp (mã ${response.status}).`));
    error.status = response.status;
    throw error;
  }
  showAuthorizedClasses(payload);
}

function resetLogin() {
  loginGeneration += 1;
  authenticated = false;
  showManualEntry();
}

async function connectSession(restoring = false) {
  loginStatus.textContent = restoring ? 'Đang khôi phục phiên đăng nhập...' : 'Đang tải các lớp được cấp quyền...';
  try {
    await loadAuthorizedClasses();
  } catch (error) {
    resetLogin();authView.failed(error);if(authView.needsLogin)setupGoogleSignIn();
  }
}

function setupGoogleSignIn() {
  if(googleStarted)return;googleStarted=true;
  if (!appConfig.GOOGLE_CLIENT_ID) {
    loginStatus.textContent = 'Chưa cấu hình Google OAuth Client ID.';
    return;
  }
  const renderButton = () => {
    window.google.accounts.id.initialize({
      client_id: appConfig.GOOGLE_CLIENT_ID,
      auto_select: loginPreference.read(),
      callback: async response => {
        resetLogin();
        try {
          await sessionClient.login(response.credential || '');
          authenticated = true;
          await connectSession();
        } catch (error) {
          loginStatus.textContent = `Không thể đăng nhập: ${error.message}`;
        }
      }
    });
    window.google.accounts.id.renderButton(googleSignInButton, {
      type: 'standard',
      theme: 'outline',
      size: 'large',
      text: 'signin_with',
      shape: 'rectangular'
    });
    if (loginPreference.read() && !authenticated) window.google.accounts.id.prompt();
  };
  const script = document.createElement('script');
  script.src = 'https://accounts.google.com/gsi/client';
  script.async = true;
  script.defer = true;
  script.onload = renderButton;
  script.onerror = () => { googleStarted=false;authView.failed(new Error('Không tải được nút đăng nhập Google. Hãy thử lại.')); };
  document.head.append(script);
}

function testUrl(route, code) {
  const url = new URL(route, location.href);
  url.search = new URLSearchParams({ class: code, mode: examMode });
  return url.href;
}

function refreshLinks() {
  if (!selectedButton) return;
  const slug = selectedButton.dataset.pick;
  const code = selectedClassCode();
  const valid = validClassCode(code);
  studentLink.value = valid ? testUrl(slug + '-computer-based/', code) : '';
  studentLink.title = studentLink.value;
  const demoPage = currentDemoPage(slug + '-computer-based', 'CODEXDEMO806');
  openExam.href = testUrl('https://ducizone.ddns.net/exam-demo/term-tests/' + demoPage, 'CODEXDEMO806');
  paperAudio.href = audioRoutes[slug];
  if (valid) answerSheet.href = testUrl(slug + '/', code);
  else answerSheet.removeAttribute('href');
  answerSheet.setAttribute('aria-disabled', String(!valid));
  copyVersion++;
  copyStatus.textContent = '';
  delete copyStatus.dataset.success;
}

function reportMissingClass() {
  input.setCustomValidity('Hãy nhập hoặc chọn mã lớp hợp lệ.');
  input.reportValidity();
}

async function copyStudentLink() {
  const url = studentLink.value;
  if (!url) {
    reportMissingClass();
    return;
  }
  const version = ++copyVersion;
  copyStatus.textContent = '';
  try {
    if (!navigator.clipboard?.writeText) throw new Error('Clipboard API unavailable');
    await navigator.clipboard.writeText(url);
  } catch {
    if (version !== copyVersion) return;
    studentLink.select();
    let copied = false;
    try { copied = document.execCommand('copy'); } catch { /* URL remains selected. */ }
    if (!copied) {
      delete copyStatus.dataset.success;
      copyStatus.textContent = 'Hãy nhấn Ctrl+C hoặc ⌘C để sao chép đường dẫn đã chọn.';
      return;
    }
  }
  if (version !== copyVersion) return;
  copyStatus.dataset.success = 'true';
  copyStatus.textContent = 'Link đã được copy, sẵn sàng gửi cho học viên.';
}

picker.querySelectorAll('[data-pick]').forEach(button => {
  button.addEventListener('click', () => {
    selectedButton = button;
    chosenName.textContent = button.textContent.trim();
    rescue.open = false;
    refreshLinks();
    picker.hidden = true;
    actions.hidden = false;
    chosenName.focus();
  });
});
document.getElementById('changeTest').addEventListener('click', () => {
  rescue.open = false;
  copyVersion++;
  actions.hidden = true;
  picker.hidden = false;
  selectedButton.focus();
  selectedButton = undefined;
});
input.addEventListener('input', () => {
  input.setCustomValidity('');
  refreshLinks();
});
classSelect.addEventListener('change', refreshLinks);
studentLink.addEventListener('click', copyStudentLink);
studentLink.addEventListener('keydown', event => {
  if (event.key === 'Enter' || event.key === ' ') {
    event.preventDefault();
    void copyStudentLink();
  }
});
answerSheet.addEventListener('click', event => {
  if (answerSheet.hasAttribute('href')) return;
  event.preventDefault();
  reportMissingClass();
});

document.getElementById('teacherDashboard')?.addEventListener('click', () => {
  const classCode = selectedClassCode();
  const query = validClassCode(classCode) ? `?class=${encodeURIComponent(classCode)}` : '';
  window.location.href = `teacher/${query}`;
});

logoutButton.addEventListener('click', async () => {
  try { await sessionClient.logout(); } catch { /* Vẫn xóa trạng thái hiển thị trên máy dùng chung. */ }
  resetLogin();authView.signedOut();setupGoogleSignIn();
  window.google?.accounts?.id?.disableAutoSelect?.();
  const forgotten = loginPreference.set(false);
  rememberTeacherLogin.checked = !forgotten;
  loginStatus.textContent = forgotten ? 'Đã đăng xuất. Bạn có thể nhập mã lớp hoặc đăng nhập tài khoản khác.' : 'Đã đăng xuất, nhưng trình duyệt chưa xóa được lựa chọn tự đăng nhập.';
});

rememberTeacherLogin.checked = loginPreference.read();
rememberTeacherLogin.addEventListener('change', () => {
  if (loginPreference.set(rememberTeacherLogin.checked)) return;
  rememberTeacherLogin.checked = loginPreference.read();
  loginStatus.textContent = 'Trình duyệt chưa lưu được lựa chọn tự đăng nhập.';
});

async function restoreSession(){
 showManualEntry();authView.checking();
 try{
  const restored=await sessionClient.restore();
  if(!restored){authView.signedOut();setupGoogleSignIn();return;}
  authenticated=true;await connectSession(true);
 }catch(error){authView.failed(error);if(authView.needsLogin)setupGoogleSignIn();}
}
void restoreSession();
