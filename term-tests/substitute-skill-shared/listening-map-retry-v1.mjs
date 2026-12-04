import {verifyRequiredListeningImages} from '../shared/listening-required-images-v1.mjs';

export async function verifyListeningMapWithRetry(src, status, onResult) {
  const url = new URL(src, document.baseURI);
  if (url.origin !== location.origin) throw new Error('Đường dẫn sơ đồ Listening không đúng.');
  let retrying = false;
  while (true) {
    try {
      await verifyRequiredListeningImages(new Set([url.href]), {onResult});
      if (retrying) status.textContent = '';
      return;
    } catch (error) {
      if (!error.code?.startsWith('LISTENING_IMAGE_')) throw error;
      const retry = document.createElement('button');
      retry.type = 'button';
      retry.className = 'button button-secondary';
      retry.textContent = 'Thử tải lại ảnh';
      status.replaceChildren(document.createTextNode(error.message + ' '), retry);
      await new Promise(resolve => retry.addEventListener('click', resolve, {once: true}));
      retrying = true;
      status.textContent = 'Đang tải lại ảnh Listening…';
    }
  }
}
