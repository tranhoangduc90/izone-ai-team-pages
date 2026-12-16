import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const root = new URL('../term-tests/', import.meta.url);
const cbt = new URL('term-test-1-k56-computer-based/', root);
const routes = [
  ['CBT', cbt],
  ['CBT demo', new URL('demo-journal-v1/', cbt)],
  ['Listening fallback', new URL('term-test-1-k56-listening-fallback/', root)]
];

async function loadEntry(route) {
  const index = await readFile(new URL('index.html', route), 'utf8');
  const base = new URL(index.match(/<base href="([^"]+)"/)?.[1] ?? './', route);
  const bootstrap = new URL(index.match(/src="([^"?]*bootstrap-[^"?]+)[?"]/)[1], base);
  const source = await readFile(bootstrap, 'utf8');
  const modulePath = source.match(/['"]([^'"]*listening-preparation[^'"]*\.mjs)['"]/)[1];
  const { verifyListeningPreparation } = await import(new URL(modulePath, bootstrap));
  const callSites = source.split('\n').filter(line => line.includes('await verifyListeningPreparation('));
  return { index, bootstrap, source, modulePath, callSites, verifyListeningPreparation };
}

function imageFixture(t, decode) {
  const slots = index => Array.from({ length: 10 }, (_, i) => ({
    dataset: { answerSlot: String(index * 10 + i + 1) }
  }));
  const sections = Array.from({ length: 4 }, (_, i) => ({ label: 'Part', range: 'Questions', html: String(i) }));
  const content = { baseTestSlug: 'term-test-1-k56', listening: { sections } };
  const config = { slug: content.baseTestSlug, listening: {
    controls: Array.from({ length: 40 }, (_, i) => ({ number: i + 1 }))
  } };
  const closed = [];
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const before = Object.getOwnPropertyDescriptors(globalThis);
  t.after(() => {
    for (const name of ['Image', 'document', 'location']) {
      if (before[name]) Object.defineProperty(globalThis, name, before[name]);
      else delete globalThis[name];
    }
  });
  globalThis.location = new URL('https://example.test/term1/');
  globalThis.document = { baseURI: 'https://example.test/term1/', createElement() {
    return { content: {
      textContent: 'Listening question',
      querySelectorAll(selector) {
        if (selector === 'img') return this.index === 1
          ? ['map.png', 'diagram.png'].map(src => ({ alt: 'Diagram', getAttribute: () => src }))
          : [];
        return slots(this.index);
      }
    }, set innerHTML(html) { this.content.index = Number(html); } };
  } };
  globalThis.Image = class {
    decode() { return decode(this.src); }
    removeAttribute(name) { assert.equal(name, 'src'); closed.push(this.src); }
  };
  return { content, config, closed };
}

function prepare(entry, callSite, fixture) {
  const previousTimeout = callSite.match(/AbortSignal\.timeout\((\d+)\)/);
  if (!previousTimeout) {
    const options = callSite.includes('document.baseURI') ? { baseUrl: document.baseURI } : undefined;
    return entry.verifyListeningPreparation(fixture.content, fixture.config, options);
  }
  const controller = new AbortController();
  setTimeout(() => controller.abort(new DOMException('signal timed out', 'TimeoutError')), Number(previousTimeout[1]));
  return entry.verifyListeningPreparation(fixture.content, fixture.config, controller.signal);
}

for (const [name, route] of routes) {
  test(name + ' accepts required images that finish after the former ten-second limit', async t => {
    const entry = await loadEntry(route);
    assert.equal(entry.callSites.length, name === 'Listening fallback' ? 2 : 1);
    let imageDecoded = false;
    const fixture = imageFixture(t, () => new Promise(resolve => setTimeout(resolve, 12_000)));
    const results = Promise.all(entry.callSites.map(callSite => prepare(entry, callSite, fixture)));
    const observed = results.then(value => { imageDecoded = true; return value; });
    t.mock.timers.tick(10_001);
    await Promise.resolve();
    assert.equal(imageDecoded, false);
    t.mock.timers.tick(2_000);
    for (const value of await observed) assert.deepEqual(value, { parts: 4, questions: 40, fields: 40, images: 2 });
  });
}

test('a stalled decode settles with a retryable error and releases the image requests', async t => {
  const entry = await loadEntry(cbt);
  if (entry.callSites[0].includes('AbortSignal.timeout')) {
    assert.fail('The entry relies on a signal that cannot settle a hung Image.decode()');
  }
  const fixture = imageFixture(t, () => new Promise(() => {}));
  const result = assert.rejects(prepare(entry, entry.callSites[0], fixture), { code: 'LISTENING_IMAGE_TIMEOUT' });
  t.mock.timers.tick(35_000);
  await result;
  assert.equal(fixture.closed.length, 2);
});

test('a broken image still blocks Listening preparation', async t => {
  const entry = await loadEntry(cbt);
  const fixture = imageFixture(t, async src => {
    if (src.endsWith('/diagram.png')) throw new Error('Image decode failed');
  });
  await assert.rejects(prepare(entry, entry.callSites[0], fixture), /ảnh bắt buộc/);
});

for (const [name, route] of routes) {
  test(name + ' caches the released verifier and its matching entry', async () => {
    const { index, bootstrap, source, modulePath } = await loadEntry(route);
    const workerName = name === 'CBT demo'
      ? 'offline-worker-preview-recovery-v2.js'
      : source.match(/['"]\.\/(offline-worker-[^'"]+\.js)['"]/)[1];
    const worker = await readFile(new URL(workerName, route), 'utf8');
    const manifestName = worker.match(/['"]\.\/(offline-assets-[^'"]+\.mjs)['"]/)[1];
    const { ASSETS, ASSET_HASHES, ASSET_BUILD_ID } = await import(new URL(manifestName, route));
    const base = name === 'CBT demo' ? cbt : route;
    const verifier = new URL(modulePath, bootstrap).href;
    const pinned = name === 'Listening fallback' ? 'index-preview-recovery-v1.html' : 'index-preview-recovery-v2.html';
    assert.equal(await readFile(new URL(pinned, route), 'utf8'), index);
    assert.ok(ASSETS.some(file => new URL(file, base).href === verifier));
    assert.deepEqual(ASSETS, Object.keys(ASSET_HASHES));
    const sha256 = value => createHash('sha256').update(value).digest('hex');
    for (const asset of ASSETS) {
      if (name === 'Listening fallback' || /listening-images-v2|listening-preparation-v2|preview-recovery-v[12]/.test(asset)) {
        assert.equal(sha256(await readFile(new URL(asset, base))), ASSET_HASHES[asset], asset);
      }
    }
    assert.equal(sha256(JSON.stringify(ASSET_HASHES)), ASSET_BUILD_ID);
  });
}
