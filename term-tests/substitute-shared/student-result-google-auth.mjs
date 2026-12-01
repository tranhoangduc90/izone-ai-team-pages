const clientPattern = /^[a-z0-9-]+\.apps\.googleusercontent\.com$/;
const frameUrl = new URL('./student-result-sign-in/', import.meta.url);

export function createStudentResultGoogleAuth(clientId) {
  if (!clientPattern.test(clientId)) throw new TypeError('Invalid student Google client');
  return ({ signal, container, onReady }) => new Promise((resolve, reject) => {
    if (signal.aborted) { reject(signal.reason); return; }
    const frame = document.createElement('iframe');
    const source = new URL(frameUrl);
    source.searchParams.set('client', clientId);
    frame.title = 'Đăng nhập Google để xác minh tài khoản';
    frame.className = 'student-result-sign-in-frame';
    frame.referrerPolicy = 'strict-origin-when-cross-origin';
    frame.allow = 'identity-credentials-get';
    let timeout = setTimeout(() => finish(null, new Error('Không tải được nút đăng nhập Google.')), 15000);

    function finish(credential, error) {
      clearTimeout(timeout);
      window.removeEventListener('message', receive);
      signal.removeEventListener('abort', cancel);
      frame.remove();
      if (error) reject(error);
      else resolve(credential);
    }
    function cancel() { finish(null, signal.reason); }
    function receive(event) {
      if (event.origin !== source.origin || event.source !== frame.contentWindow ||
          event.data?.channel !== 'izone-substitute-student-google') return;
      const { kind, credential } = event.data;
      if (kind === 'ready') {
        clearTimeout(timeout);
        timeout = setTimeout(() => finish(null, new Error('Thời gian xác minh Google đã hết.')), 120000);
        onReady?.();
      }
      if (kind === 'error') finish(null, new Error('Không tải được nút đăng nhập Google.'));
      if (kind === 'credential' && typeof credential === 'string' && credential.length <= 16000 &&
          /^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(credential)) finish(credential);
    }

    window.addEventListener('message', receive);
    signal.addEventListener('abort', cancel, { once: true });
    frame.src = source.href;
    container.replaceChildren(frame);
  });
}
