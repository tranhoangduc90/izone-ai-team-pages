import assert from 'node:assert/strict';
import test from 'node:test';
import {verifyRequiredListeningImages} from '../term-tests/shared/listening-required-images-v1.mjs';

const urls = new Set(['https://example.test/map.png']);

test('a valid map still loading at 10 seconds is accepted at 12 seconds', async t => {
  t.mock.timers.enable({apis: ['setTimeout']});
  const observations = [];
  t.after(() => { delete globalThis.Image; });
  globalThis.Image = class {
    decode() { return new Promise(resolve => setTimeout(resolve, 12000)); }
    removeAttribute() { assert.fail('A completed image should not be detached'); }
  };
  const result = verifyRequiredListeningImages(urls, {onResult: event => observations.push(event)});
  t.mock.timers.tick(10000);
  await Promise.resolve();
  assert.deepEqual(observations, []);
  t.mock.timers.tick(2000);
  await result;
  assert.equal(observations[0].result, 'verified');
});

test('a hung request times out, is detached and can be retried', async t => {
  t.mock.timers.enable({apis: ['setTimeout']});
  const detached = [];
  let hanging = true;
  t.after(() => { delete globalThis.Image; });
  globalThis.Image = class {
    decode() { return hanging ? new Promise(() => {}) : Promise.resolve(); }
    removeAttribute(name) { detached.push([this.src, name]); }
  };
  const result = verifyRequiredListeningImages(urls);
  const rejected = assert.rejects(result, {code: 'LISTENING_IMAGE_TIMEOUT'});
  t.mock.timers.tick(35000);
  await rejected;
  assert.deepEqual(detached, [['https://example.test/map.png', 'src']]);
  hanging = false;
  await verifyRequiredListeningImages(urls);
});

test('caller cancellation releases a hung image and reports cancellation', async t => {
  const controller = new AbortController();
  const events = [];
  t.after(() => { delete globalThis.Image; });
  globalThis.Image = class {
    decode() { return new Promise(() => {}); }
    removeAttribute(name) { events.push(name); }
  };
  const result = verifyRequiredListeningImages(urls, {
    signal: controller.signal,
    onResult: ({result}) => events.push(result),
  });
  controller.abort();
  await assert.rejects(result, {name: 'AbortError'});
  assert.deepEqual(events, ['src', 'cancelled']);
});

test('zero dimensions are rejected where required and empty packages are immediate', async t => {
  t.after(() => { delete globalThis.Image; });
  globalThis.Image = class {
    decode() { return Promise.resolve(); }
    removeAttribute() {}
  };
  await assert.rejects(verifyRequiredListeningImages(urls, {requireDimensions: true}),
    {code: 'LISTENING_IMAGE_DECODE_FAILED'});
  await verifyRequiredListeningImages(new Set());
});
