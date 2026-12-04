const IMAGE_TIMEOUT_MS = 35_000;

function imageError(code, message) {
  return Object.assign(new Error(message), {code});
}

export async function verifyRequiredListeningImages(urls, {signal, requireDimensions = false, onResult} = {}) {
  signal?.throwIfAborted();
  const startedAt = performance.now();
  const pending = new Set();
  let timer;
  let abort;
  let result = 'verified';
  try {
    if (!urls.size) return;
    const timeout = new Promise((_, reject) => {
      timer = setTimeout(() => reject(imageError(
        'LISTENING_IMAGE_TIMEOUT',
        'Ảnh đề Listening tải quá lâu. Hãy bấm Thử tải lại.'
      )), IMAGE_TIMEOUT_MS);
      abort = () => reject(signal.reason);
      signal?.addEventListener('abort', abort, {once: true});
    });
    const decoded = Promise.all([...urls].map(async url => {
      const image = new Image();
      pending.add(image);
      image.src = url;
      try {
        await image.decode();
        if (requireDimensions && (!image.naturalWidth || !image.naturalHeight)) throw new Error();
      } catch {
        throw imageError(
          'LISTENING_IMAGE_DECODE_FAILED',
          'Chưa đọc được ảnh bắt buộc của đề Listening. Hãy bấm Thử tải lại.'
        );
      }
      pending.delete(image);
    }));
    await Promise.race([timeout, decoded]);
    signal?.throwIfAborted();
  } catch (error) {
    result = signal?.aborted ? 'cancelled' : error?.code ?? 'failed';
    throw error;
  } finally {
    clearTimeout(timer);
    if (abort) signal?.removeEventListener('abort', abort);
    for (const image of pending) image.removeAttribute('src');
    try {
      onResult?.({result, elapsedMs: Math.round(performance.now() - startedAt), images: urls.size});
    } catch { /* Diagnostic logging must not block exam entry. */ }
  }
}
