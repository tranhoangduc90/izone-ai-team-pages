import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { extname } from 'node:path';
import test from 'node:test';

const textExtensions = new Set(['.html', '.js', '.mjs', '.css', '.json', '.svg', '.txt']);
const packages = [
  ['term-test-1-k56-computer-based/demo-journal-v1', 'offline-worker-listening-images-v2.js', 'offline-assets-listening-images-v2.mjs'],
  ['term-test-2-k56-computer-based/demo-journal-v1', 'offline-worker-listening-images-v2.js', 'offline-assets-listening-images-v2.mjs'],
  ['mini-test-k56', 'offline-worker-paper-shell-v2-verified-exit-v1.js', 'offline-assets-paper-shell-confirmed-departure-v2-verified-exit-v1.mjs'],
  ['term-test-1-k56-computer-based', 'offline-worker-listening-images-v2.js', 'offline-assets-listening-images-v2.mjs'],
  ['term-test-2-k56-computer-based', 'offline-worker-listening-images-v2.js', 'offline-assets-listening-images-v2.mjs'],
  ['mini-test-k56-computer-based', 'offline-worker-mini-cbt-listening-recovery-v2-verified-exit-v1-online-media-v1.js', 'offline-assets-mini-cbt-listening-recovery-v2-verified-exit-v1-online-media-v1.mjs'],
];

function sha256(value) {
  return createHash('sha256').update(value).digest('hex');
}

for (const [route, worker, manifest] of packages) {
  test(`${route}: every active offline resource matches the expected digest`, async () => {
    const scope = new URL(`../term-tests/${route}/`, import.meta.url);
    const base = route.endsWith('/demo-journal-v1') ? new URL('../', scope) : scope;
    const source = await readFile(new URL(worker, scope), 'utf8');
    assert.ok(source.includes(`from './${manifest}'`));
    const { ASSETS, ASSET_HASHES, ASSET_BUILD_ID } = await import(new URL(manifest, scope));
    assert.deepEqual([...ASSETS].sort(), Object.keys(ASSET_HASHES).sort());
    const ordered = Object.fromEntries(Object.entries(ASSET_HASHES).sort(([first], [second]) => first < second ? -1 : first > second ? 1 : 0));
    assert.equal(ASSET_BUILD_ID, sha256(JSON.stringify(ordered)), 'offline build identifier');
    for (const asset of ASSETS) {
      const bytes = await readFile(new URL(asset, base));
      const publicBytes = textExtensions.has(extname(asset))
        ? Buffer.from(bytes.toString('utf8').replace(/\r\n/g, '\n'))
        : bytes;
      assert.equal(sha256(publicBytes), ASSET_HASHES[asset], asset);
    }
  });
}
