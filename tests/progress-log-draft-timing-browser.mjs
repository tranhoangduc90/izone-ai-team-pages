import assert from 'node:assert/strict';
import { once } from 'node:events';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import test from 'node:test';

const playwright = process.env.PLAYWRIGHT_PACKAGE || 'C:/Users/ADMIN/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/package.json';
const { chromium } = createRequire(playwright)('playwright');

test('Đo nháp: chỉ gửi mẫu của phiên đang dùng, phân biệt màn cũ và giữ luồng khi gửi lỗi', { timeout: 25000 }, async () => {
  const source = await readFile(new URL('../progress-log/teacher-draft-display-timings.js', import.meta.url));
  const server = createServer((request, response) => {
    if (request.url === '/timings.js') {
      response.writeHead(200, { 'Content-Type': 'text/javascript' }).end(source);
      return;
    }
    response.writeHead(200, { 'Content-Type': 'text/html' }).end('<!doctype html><main>Phiên giảng viên thử</main>');
  }).listen(0, '127.0.0.1');
  await once(server, 'listening');
  const origin = `http://127.0.0.1:${server.address().port}`;
  let browser;
  try {
    browser = await chromium.launch({ channel: 'chrome', headless: true });
    const context = await browser.newContext({ serviceWorkers: 'block' });
    await context.route('**/*', route => new URL(route.request().url()).origin === origin ? route.continue() : route.abort());
    const page = await context.newPage();
    const uncaught = [];
    page.on('pageerror', error => uncaught.push(error.message));
    await page.goto(origin);
    const frame = await page.evaluate(async () => {
      const { createDraftDisplayTimings } = await import('/timings.js');
      const allowFrames = () => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(resolve))));
      let enabled = true;
      let session = 1;
      let samePanel = true;
      const sent = [];
      window.sentTimingBatches = sent;
      const reporter = createDraftDisplayTimings({
        active: () => enabled,
        generation: () => session,
        async send(batch) {
          sent.push(batch);
          if (batch.assignmentId === 'overview') throw new Error('Fixture timing transport rejected the sample');
        },
      });
      const packet = readId => {
        const now = Math.floor(performance.timeOrigin + performance.now());
        return {readId, revision: '3', requestAtMs: now - 2, responseAtMs: now - 1, clientRequestAtMs: now - 5, clientReceivedAtMs: now};
      };
      const observe = (assignmentId, readId, current = () => true) => reporter.observe({
        assignmentId, timing: packet(readId), outcome: 'rendered', current,
      });
      const withoutTiming = await reporter.read(async () => ({ summary: { count: 2 } }), packet => packet.summary);
      enabled = false;
      observe('disabled', 'not-sent');
      enabled = true;
      observe('old-session', 'not-sent');
      await allowFrames();
      session += 1;
      observe('overview', 'moved-to-question', () => samePanel);
      samePanel = false;
      observe('question', 'same-question');
      return withoutTiming;
    });
    assert.deepEqual(frame, { count: 2 });
    await page.waitForFunction(() => window.sentTimingBatches.length === 2, undefined, { timeout: 10000 });
    const batches = await page.evaluate(() => window.sentTimingBatches);
    assert.deepEqual(batches.map(({assignmentId, samples}) => ({ assignmentId, sample: samples.map(({readId, outcome}) => ({readId, outcome})) })), [
      { assignmentId: 'overview', sample: [{ readId: 'moved-to-question', outcome: 'superseded' }] },
      { assignmentId: 'question', sample: [{ readId: 'same-question', outcome: 'rendered' }] },
    ]);
    assert.ok(batches.every(({samples}) => samples.every(sample => sample.visibleByMs >= sample.visibleFromMs)));
    assert.deepEqual(uncaught, []);
  } finally {
    await browser?.close();
    await new Promise(resolve => server.close(resolve));
  }
});
