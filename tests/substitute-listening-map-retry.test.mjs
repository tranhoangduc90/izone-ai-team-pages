import assert from 'node:assert/strict';
import test from 'node:test';
import {verifyListeningMapWithRetry} from '../term-tests/substitute-skill-shared/listening-map-retry-v1.mjs';

test('an older Listening-only route can try a hung map again without restarting initialization', async t => {
  t.mock.timers.enable({apis: ['setTimeout']});
  let click;
  let hung = true;
  const element = {addEventListener(type, listener) { assert.equal(type, 'click'); click = listener; }};
  const notices = [];
  const status = {replaceChildren(...children) { notices.push(children); }};
  globalThis.location = new URL('https://exam.invalid/listening/');
  globalThis.document = {
    baseURI: location.href,
    createElement: () => element,
    createTextNode: value => value
  };
  globalThis.Image = class {
    decode() { return hung ? new Promise(() => {}) : Promise.resolve(); }
    removeAttribute() {}
  };
  t.after(() => {
    delete globalThis.location;
    delete globalThis.document;
    delete globalThis.Image;
  });
  const result = verifyListeningMapWithRetry('/map.png', status);
  t.mock.timers.tick(35000);
  await new Promise(setImmediate);
  assert.equal(typeof click, 'function');
  assert.equal(notices.length, 1);
  assert.match(notices[0][0], /tải quá lâu/);
  assert.equal(element.textContent, 'Thử tải lại ảnh');
  hung = false;
  click();
  await result;
  assert.equal(status.textContent, '');
});
