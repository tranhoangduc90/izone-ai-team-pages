import {verifyRequiredListeningImages} from '../shared/listening-required-images-v1.mjs';

export async function prepareOnlineListeningImages(apiRequest, testSlug, scope, onResult) {
  const manifest = await apiRequest('/api/term-tests/' + testSlug + '/session/listening-images', {
    method: 'POST',
    headers: {'Content-Type': 'application/json'},
    body: JSON.stringify(scope),
  });
  if (!Array.isArray(manifest.images) || typeof manifest.proof !== 'string') {
    throw Object.assign(new Error('Chưa nhận được danh mục ảnh Listening của lượt này.'), {
      code: 'LISTENING_IMAGE_MANIFEST_INVALID',
    });
  }
  const urls = new Set();
  for (const src of manifest.images) {
    const url = new URL(src || '', location.href);
    const embeddedPng = testSlug !== 'term-test-2' && typeof src === 'string' && src.length <= 2 * 1024 * 1024 &&
      /^data:image\/png;base64,[A-Za-z0-9+/]+={0,2}$/.test(src);
    if (!src || (!embeddedPng && url.origin !== location.origin)) {
      throw Object.assign(new Error('Ảnh đề Listening chưa đúng phiên bản.'), {code: 'LISTENING_IMAGE_SOURCE_INVALID'});
    }
    urls.add(url.href);
  }
  await verifyRequiredListeningImages(urls, {onResult});
  return {urls, proof: manifest.proof};
}
