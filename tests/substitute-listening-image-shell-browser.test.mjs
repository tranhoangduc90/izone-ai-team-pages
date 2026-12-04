import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {resolve} from 'node:path';
import test from 'node:test';
import {serve} from './helpers/result-details-browser-fixture.mjs';

const modules = process.env.CODEX_NODE_MODULES || resolve(
  process.env.USERPROFILE, '.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules'
);
const {chromium} = createRequire(resolve(modules, 'playwright/package.json'))('playwright');
const slugs = ['substitute-test-1-k56', 'substitute-test-2-k56', 'substitute-test-1-k67', 'substitute-test-2-k67'];

test('Substitute cold shells cache the bounded Listening image validator', {timeout: 90000}, async t => {
  const server = await serve();
  t.after(() => server.close());
  const browser = await chromium.launch({channel: process.env.TERM2_BROWSER_CHANNEL || 'msedge', headless: true});
  t.after(() => browser.close());
  for (const slug of slugs) {
    await t.test(slug, async sub => {
      const context = await browser.newContext();
      sub.after(() => context.close());
      await context.route('**/*', route => route.request().url().startsWith(server.base) ? route.continue() : route.abort());
      const page = await context.newPage();
      await page.goto(server.base + 'term-tests/' + slug + '-computer-based/?demo=exam&grading=server');
      await page.waitForFunction(() =>
        [...document.scripts].some(script => script.src.includes('bootstrap-listening-images-v2.js')), null, {timeout: 15000}
      );
      const files = await page.evaluate(async () => {
        const registration = await navigator.serviceWorker.ready;
        const helper = new URL('../shared/listening-required-images-v1.mjs', location.href);
        const validator = new URL('../substitute-shared/listening-prepare-v2.mjs', location.href);
        return {
          worker: new URL(registration.active.scriptURL).pathname.split('/').at(-1),
          helper: Boolean(await caches.match(helper)),
          validator: Boolean(await caches.match(validator))
        };
      });
      assert.deepEqual(files, {worker: 'offline-sw-listening-images-v2.js', helper: true, validator: true});
    });
  }
});
