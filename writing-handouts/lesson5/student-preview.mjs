import {localStudentCopy} from './student-preview-state.mjs?v=1';

const host = document.getElementById('copy-opening');
const notice = document.getElementById('copy-notice');
if (window.parent !== window) {
  window.addEventListener('message', receive);
  window.parent.postMessage('handout5-copy-ready', location.origin);
}
async function receive(event) {
  if (event.origin !== location.origin || event.source !== window.parent ||
      event.data?.type !== 'handout5-copy-data') return;
  window.removeEventListener('message', receive);
  const copy = event.data.copy;
  if (copy.lesson.activity !== 'lesson5' || copy.session.activity !== 'lesson5') return;

  const editor = localStudentCopy(copy);
  const url = new URL(location.href);
  url.searchParams.set('class', copy.session.classRef);
  history.replaceState(null, '', url);
  document.body.dataset.classRef = copy.session.classRef;
  notice.textContent = copy.empty ? 'Học viên chưa bắt đầu. Bạn đang thử trên một bản sao trống.' :
    'Bạn đang xem bản sao của bài học viên tại lúc mở.';
  globalThis.handout67WritingHandoff = Object.freeze({
    apiBase: editor.base,
    verifiedDocsStudent: copy.session.studentRef,
    previewStorage: editor.drafts,
    openingHost: host,
    request(url, options) {
      const {status, data} = editor.request(url, options);
      return Promise.resolve(new Response(JSON.stringify(data), {
        status, headers: {'Content-Type': 'application/json'}
      }));
    },
    showOpeningError() {
      host.textContent = 'Chưa mở được bản sao. Đóng bản sao rồi thử lại từ dashboard.';
      host.hidden = false;
    },
    finishOpening() {host.hidden = true;}
  });
  window.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !document.querySelector('dialog[open]')) {
      window.parent.postMessage('handout5-copy-close', location.origin);
    }
  });
  await import('../shared/loader.mjs?v=20261230-teacher-copy');
}
