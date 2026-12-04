import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');

for (const skill of ['listening', 'reading', 'writing']) {
  test('Term 1 K56 ' + skill + ' fallback pins the bytes loaded by its worker', async () => {
    const entry = new URL('../term-tests/term-test-1-k56-' + skill + '-fallback/', import.meta.url);
    const html = await readFile(new URL('index.html', entry), 'utf8');
    const bootstrapPath = html.match(/src="([^"]*bootstrap[^"]*\.mjs)"/)?.[1];
    assert.ok(bootstrapPath, 'the entry loads a skill bootstrap');
    const bootstrap = await readFile(new URL(bootstrapPath, entry), 'utf8');
    const workerPath = bootstrap.match(/workerPath\s*[:=]\s*'\.\/(offline-worker[^']*\.js)'/)?.[1] ?? 'offline-worker.js';
    const worker = await readFile(new URL(workerPath, entry), 'utf8');
    const manifestPath = worker.match(/'(\.\/offline-assets[^']*\.mjs)'/)?.[1];
    assert.ok(manifestPath, 'the worker imports its own manifest');
    const { ASSETS, ASSET_HASHES } = await import(new URL(manifestPath, entry));
    assert.deepEqual(ASSETS, Object.keys(ASSET_HASHES));
    const mismatches = await Promise.all(ASSETS.map(async asset => {
      const actual = sha256(await readFile(new URL(asset, entry)));
      return actual === ASSET_HASHES[asset] ? null : asset;
    }));
    assert.deepEqual(mismatches.filter(Boolean), [], 'all assets must match the worker manifest');
  });
}
