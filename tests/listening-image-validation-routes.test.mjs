import assert from 'node:assert/strict';
import test from 'node:test';
import {readFile} from 'node:fs/promises';
import {verifyListeningPreparation as k56} from '../term-tests/term-test-2-k56-computer-based/listening-preparation-v2.mjs';
import {verifyListeningPreparation as demo} from '../term-tests/term-test-2-k56-computer-based/demo-journal-v1/listening-preparation-v2.mjs';
import {verifyListeningPreparation as k67} from '../term-tests/k67-shared/listening-preparation-k67-v2.mjs';
import {verifyListeningPreparation as term2k67} from '../term-tests/term-test-2-computer-based/listening-preparation-v2.mjs';
import {verifyListeningPackage as substitute} from '../term-tests/substitute-shared/listening-prepare-v2.mjs';

const packageFixture = (slug, parts, first) => {
  const controls = Array.from({length: parts.length * 10}, (_, index) => ({number: first + index}));
  const content = {
    baseTestSlug: slug,
    listening: {sections: parts.map((part, index) => ({
      label: 'Part ' + part,
      range: 'Synthetic questions',
      html: String(index),
    }))},
  };
  return [content, {slug, listening: {controls, totalQuestions: controls.length}}];
};

function setup(t, first, src) {
  const decoded = [];
  t.mock.timers.enable({apis: ['setTimeout']});
  globalThis.location = new URL('https://tests.invalid/regular/demo/');
  globalThis.document = {
    baseURI: 'https://tests.invalid/regular/',
    createElement() {
      return {
        set innerHTML(part) {
          this.content = {
            textContent: 'Synthetic Listening questions',
            querySelectorAll(selector) {
              if (selector === 'img') {
                return part === '0' && src ? [{alt: 'Synthetic map', getAttribute: () => src}] : [];
              }
              assert.equal(selector, '[data-answer-slot]');
              return Array.from({length: 10}, (_, i) => ({
                dataset: {answerSlot: String(first + Number(part) * 10 + i)},
              }));
            },
          };
        },
      };
    },
  };
  globalThis.Image = class {
    naturalWidth = 100;
    naturalHeight = 100;
    decode() {
      decoded.push(this.src);
      return new Promise(resolve => setTimeout(resolve, 12000));
    }
    removeAttribute() {}
  };
  t.after(() => {
    delete globalThis.document;
    delete globalThis.location;
    delete globalThis.Image;
  });
  return decoded;
}

const cases = [
  ['Term 2 K56', k56, 'term-test-2-k56', [1, 2, 3, 4], 1, 'assets/map.png', 'https://tests.invalid/regular/assets/map.png'],
  ['DEMO Term 2 K56', demo, 'term-test-2-k56', [1, 2, 3, 4], 1, 'assets/map.png', 'https://tests.invalid/regular/assets/map.png'],
  ['Term 1 K67', k67, 'term-test-1', [1, 2, 3, 4], 1, 'data:image/png;base64,TQ==', 'data:image/png;base64,TQ=='],
  ['Term 2 K67', term2k67, 'term-test-2', [1, 2, 3, 4], 1, '/map.png', 'https://tests.invalid/map.png'],
  ['Mini K67', k67, 'mini-test-lesson-5', [2, 3], 11, '/map.png', 'https://tests.invalid/map.png'],
  ['Pretest K67', k67, 'pretest-lesson-16', [3, 4], 21, '/map.png', 'https://tests.invalid/map.png'],
  ['Substitute full', substitute, 'substitute-test-1-k56', [1, 2, 3, 4], 1, '/map.png', 'https://tests.invalid/map.png'],
];

for (const [name, validate, slug, parts, first, src, url] of cases) {
  test(name + ' accepts required images decoded after 12 seconds', async t => {
    const decoded = setup(t, first, src);
    const result = validate(...packageFixture(slug, parts, first));
    t.mock.timers.tick(12000);
    assert.equal((await result).images, 1);
    assert.deepEqual(decoded, [url]);
  });
}

test('the K67 profile rejects missing Parts before attempting to load an image', async t => {
  const decoded = setup(t, 21, '/map.png');
  await assert.rejects(k67(...packageFixture('pretest-lesson-16', [3], 21)), /gói đề/);
  assert.deepEqual(decoded, []);
});

test('the four K67 online entries prepare images before starting the Listening clock', async () => {
  for (const label of ['term1-k67', 'term2-k67', 'mini-k67', 'pretest-k67']) {
    const file = new URL('../term-tests/term-test-2-computer-based/bootstrap-' + label + '-listening-images-v2.js', import.meta.url);
    const source = await readFile(file, 'utf8');
    const prepare = source.indexOf('await prepareOnlineListeningImages(apiRequest');
    const owner = source.indexOf('?.beforeStart()', prepare);
    const start = source.indexOf('/session/start', prepare);
    assert.ok(prepare > 0 && prepare < owner && owner < start, label);
    assert.match(source.slice(start, start + 800), /listeningImageProof: imagePreparation.proof/);
  }
});
