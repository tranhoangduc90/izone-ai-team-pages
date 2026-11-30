import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { selectMiniK56BrowserBatch } from '../term-tests/shared/exam-journal/mini-k56-browser-batch-v1.mjs';

const route = { destination: 'pubsub-v1', pilotId: 'k56-mini-261116' };
const event = length => ({ type: 'audio_observed', data: { action: 'ổ'.repeat(length) } });

test('Mini partitions technical events by byte size before sealing', () => {
  const selection = selectMiniK56BrowserBatch([event(8500), event(8500), event(8500)], route);
  assert.deepEqual(selection, { ...route, count: 2 });
  assert.deepEqual(selectMiniK56BrowserBatch([event(20000), event(1)], route),
    { destination: 'collector-v1', count: 1 });
});

test('Mini preserves content order and the Collector setting', () => {
  const content = { type: 'content_checkpoint', data: { text: 'synthetic response' } };
  assert.deepEqual(selectMiniK56BrowserBatch([event(1), content, event(1)], route), { ...route, count: 1 });
  const collector = { destination: 'collector-v1' };
  assert.deepEqual(selectMiniK56BrowserBatch([content, event(1)], route), { ...collector, count: 1 });
  assert.deepEqual(selectMiniK56BrowserBatch([content, event(1)], collector), { ...collector, count: 2 });
});

function onlyCandidate(source, pattern, label) {
  const values = [...new Set([...source.matchAll(pattern)].map(match => match[1]))];
  assert.equal(values.length, 1, label);
  return values[0];
}

test('Mini K56 entry pins its verified shell and journal assets', async () => {
  const root = new URL('../term-tests/mini-test-k56-computer-based/', import.meta.url);
  const entry = await readFile(new URL('index.html', root), 'utf8');
  const bootstrapName = onlyCandidate(entry, /<script\b[^>]*\bsrc="(bootstrap-[a-z0-9-]+\.js)(?=[?"])/gi, 'One Mini K56 bootstrap in index.html');
  const bootstrap = await readFile(new URL(bootstrapName, root), 'utf8');
  const workerName = onlyCandidate(bootstrap, /\bminiOffline\.workerPath\s*=\s*['"](\.\/offline-worker-[a-z0-9-]+\.js)['"]/g, 'One Mini K56 offline worker in bootstrap');
  const worker = await readFile(new URL(workerName, root), 'utf8');
  const manifestName = onlyCandidate(worker, /\bfrom\s*['"](\.\/offline-assets-[a-z0-9-]+\.mjs)['"]/g, 'One Mini K56 asset manifest in the selected worker');
  const { ASSETS, ASSET_HASHES } = await import(new URL(manifestName, root));
  assert.equal(ASSETS.includes('index.html'), false);
  assert.equal(Object.keys(ASSET_HASHES).length, ASSETS.length);
  for (const name of ['bridge-mini-browser-cloud-v1.mjs', 'transport-mini-browser-cloud-v1.mjs',
    'legacy-drain-mini-browser-cloud-v1.mjs', 'bootstrap-capture.mjs', 'outbox.mjs', 'sealed-batch.mjs']) {
    assert.ok(ASSETS.includes('../shared/exam-journal/' + name), name);
  }
  for (const asset of ASSETS) {
    const raw = await readFile(new URL(asset, root));
    const hash = data => createHash('sha256').update(data).digest('hex');
    const normalized = /\.(mjs|js|html|css|svg)$/.test(asset) ? raw.toString('utf8').replace(/\r\n/g, '\n') : raw;
    assert.ok(hash(raw) === ASSET_HASHES[asset] || hash(normalized) === ASSET_HASHES[asset], asset);
  }
});
