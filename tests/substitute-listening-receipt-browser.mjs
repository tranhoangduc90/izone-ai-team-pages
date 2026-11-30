import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { createServer } from 'node:http';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const slug = 'substitute-test-2-k67';
const skill = 'listening';
const entry = '/term-tests/' + slug + '-computer-based/';
const recovery = '/api/test/exam/recovery/status';
const grade = '/api/test/grade';
const canonical = '/api/test/exam/section-status';
const root = path.resolve(fileURLToPath(new URL('..', import.meta.url)));
const { PLAYWRIGHT_MODULE, SUBSTITUTE_BACKEND_ROOT, SUBSTITUTE_LISTENING_EVIDENCE } = process.env;
assert.ok(PLAYWRIGHT_MODULE && SUBSTITUTE_BACKEND_ROOT && SUBSTITUTE_LISTENING_EVIDENCE,
  'Set PLAYWRIGHT_MODULE, SUBSTITUTE_BACKEND_ROOT (pinned native recovery fixture), and SUBSTITUTE_LISTENING_EVIDENCE.');
const { chromium } = await import(pathToFileURL(path.resolve(PLAYWRIGHT_MODULE)).href);
const { SubstituteStore } = await import(pathToFileURL(path.resolve(SUBSTITUTE_BACKEND_ROOT, 'src/store.mjs')).href);
assert.equal(typeof SubstituteStore.prototype.readSubmissionRecovery, 'function', 'The native fixture must support sealed submission recovery.');
await mkdir(SUBSTITUTE_LISTENING_EVIDENCE, { recursive: true });

const types = { '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css',
  '.html': 'text/html', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };
const server = createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://fixture');
    const pathname = decodeURIComponent(url.pathname);
    const relative = pathname.endsWith('/') ? pathname + 'index.html' : pathname;
    const file = path.resolve(root, '.' + relative);
    if (!file.startsWith(root + path.sep)) return res.writeHead(403).end();
    const bytes = await readFile(file);
    res.writeHead(200, { 'Content-Type': types[path.extname(file)] || 'application/octet-stream' }).end(bytes);
  } catch {
    res.writeHead(404).end();
  }
});
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
const base = 'http://127.0.0.1:' + server.address().port;
const examUrl = base + entry + '?demo=exam&grading=server';
const clock = 8000;
const frames = 16 * clock;
const preview = Buffer.alloc(44 + frames * 2);
for (const [offset, label] of [[0, 'RIFF'], [8, 'WAVEfmt '], [36, 'data']]) preview.write(label, offset);
for (const [offset, number] of [[4, preview.length - 8], [16, 16], [24, clock], [28, clock * 2], [40, frames * 2]]) preview.writeUInt32LE(number, offset);
for (const [offset, number] of [[20, 1], [22, 1], [32, 2], [34, 16]]) preview.writeUInt16LE(number, offset);

async function run(browser, scenario) {
  const loseAck = scenario === 'lost-ack';
  const store = new SubstituteStore({ encryptionKey: randomBytes(32), offlinePilotEnabled: true, offlinePilotTests: [slug],
    submissionRecovery: { scopes: [{ testSlug: slug, classCode: 'DEMO' }], ttlHours: 1, maxEntries: 100, maxBytes: 1048576 } });
  store.configureWritingRelease(slug, 'demo');
  const context = await browser.newContext({ viewport: { width: 1024, height: 900 }, serviceWorkers: 'block' });
  const trace = [];
  const problems = [];
  let submitted, saved;
  const result = { scenario, entry, route: slug, viewport: [1024, 900], browser: 'Edge',
    serviceWorker: 'blocked for fixture routing', audio: 'generated WAV; browser playback only', backend: 'native SubstituteStore with isolated SQLite' };
  try {
    await context.addInitScript(() => {
      window.IZONE_EXAM_DEVICE_CHECKED = true;
      const audio = HTMLMediaElement.prototype;
      const play = audio.play;
      const load = audio.load;
      const isPreview = node => node.hidden && node.parentElement === document.body;
      for (const [name, value] of [['duration', 1800], ['readyState', 4]]) {
        const prop = Object.getOwnPropertyDescriptor(audio, name);
        Object.defineProperty(audio, name, { get() { return isPreview(this) ? prop.get.call(this) : value; }, configurable: true });
      }
      audio.play = function () { return isPreview(this) ? play.call(this) : Promise.resolve(); };
      audio.load = function () {
        if (isPreview(this)) return load.call(this);
        queueMicrotask(() => this.dispatchEvent(new Event('loadedmetadata')));
      };
    });
    await context.route('**/*', async route => {
      const request = route.request();
      const url = request.url();
      if (url.startsWith(base + '/shared/audio/transport.mjs'))
        return route.fulfill({ contentType: 'text/javascript', body: 'export async function downloadSubstitute(){return null;}' });
      if (/\.(mp3|wav|m4a|enc)(?:\?|$)/.test(url))
        return route.fulfill({ contentType: 'audio/wav', body: preview });
      if (url.startsWith(base + '/')) return route.continue();
      if (!url.includes('/webhook/')) return route.abort();

      const { route: endpoint, payload = {} } = request.postDataJSON();
      const input = { ...payload, testSlug: slug };
      const reply = (data, status = 200) => route.fulfill({ status, json: data, headers: { 'access-control-allow-origin': '*' } });
      try {
        switch (endpoint) {
          case '/api/test/history':
            return reply({ ...store.historyState({ testSlug: slug }), classes: [{ code: 'DEMO', name: 'DEMO' }] });
          case '/api/test/roster':
            return reply({ students: [{ ref: 'fictional-01', name: 'Học viên giả' }] });
          case '/api/test/writing/session':
            return reply(store.startWritingSession(input));
          case '/api/test/exam/session':
            return reply(store.startExamSession(input));
          case '/api/test/exam/status':
            return reply(store.readExamStatus(input));
          case recovery: {
            const row = store.readSubmissionRecovery(input);
            trace.push([endpoint, row.state]);
            return reply(row);
          }
          case canonical: {
            const row = store.readSectionSubmission({ ...input, skill: input.examId });
            trace.push([endpoint, row.persisted]);
            return reply(row);
          }
          case grade: {
            assert.equal(submitted, undefined, 'Do not submit again after a durable write.');
            assert.equal(input.examId, skill);
            assert.equal(input.classCode, 'DEMO');
            assert.ok(input.recovery?.operationId);
            const details = Array.from({ length: 40 }, (_, i) => {
              const studentAnswer = String(input.answers[i + 1] || '').trim();
              return { number: i + 1, studentAnswer, correctAnswer: 'Fixture', result: studentAnswer ? 'incorrect' : 'blank' };
            });
            saved = store.saveSectionSubmission({ ...input, skill, recovery: { ...input.recovery, answers: input.answers },
              section: { correct: 0, total: 40, band: 0, typeStats: [], details } });
            submitted = input;
            trace.push([endpoint, loseAck ? 'ack-dropped-after-save' : 'ack-sent']);
            return loseAck ? route.abort('connectionreset') : reply(saved);
          }
          default:
            return route.abort();
        }
      } catch (error) {
        problems.push({ endpoint, code: error.code || error.message });
        return reply({ code: error.code || 'FIXTURE_BACKEND_ERROR' }, error.status || 500);
      }
    });

    const page = await context.newPage();
    page.setDefaultTimeout(20000);
    page.on('dialog', dialog => dialog.accept());
    page.on('pageerror', error => problems.push({ code: error.message }));
    await page.goto(examUrl);
    await page.locator('#bootstrapClass').selectOption('DEMO');
    const option = page.locator('#bootstrapStudent option:not([value=""])').first();
    await option.waitFor({ state: 'attached' });
    await page.locator('#bootstrapStudent').selectOption(await option.getAttribute('value'));
    await page.locator('#confirmIdentity').click();
    await page.locator('#bootstrapPreview:enabled').click();
    const hearing = page.locator('[data-audio-hearing-confirmation]');
    await hearing.waitFor({ state: 'visible' });
    assert.equal(await page.locator('#bootstrapStart').isDisabled(), true);
    await hearing.getByRole('button', { name: 'Tôi đã nghe rõ', exact: true }).click();
    await page.locator('#bootstrapStart:enabled').click();
    await page.locator('#listeningView input[type=text]:visible').first().fill('Answer from lab');
    await page.locator('#submitListening').click();
    await page.locator('#startReading').waitFor({ state: 'visible' });
    assert.deepEqual(problems, []);
    assert.deepEqual(trace, [
      [recovery, 'missing'], [grade, loseAck ? 'ack-dropped-after-save' : 'ack-sent'],
      ...(loseAck ? [[recovery, 'accepted'], [canonical, true]] : [])
    ]);
    assert.equal(store.db.prepare('SELECT COUNT(*) AS count FROM section_submission').get().count, 1);
    const row = store.readSectionSubmission({ ...submitted, skill });
    const receipt = saved.submissionReceipt;
    assert.equal(row.persisted, true);
    assert.equal(row.snapshotHash, receipt.acceptedHash);
    assert.equal(row.submittedAt, receipt.submittedAt);
    assert.equal(row.clientRunId, await page.evaluate(() => window.TERM_TEST_BOOTSTRAP.clientRunId));
    assert.equal(receipt.operationId, submitted.recovery.operationId);
    assert.ok(row.section.details.some(detail => detail.studentAnswer === 'Answer from lab'));
    return { ...result, outcome: 'passed', trace, officialRows: 1, receipt, readingOpened: true };
  } catch (error) {
    return { ...result, outcome: 'failed', trace, problems, error: error.message };
  } finally {
    await context.close();
    store.close();
  }
}

const results = [];
let browser;
try {
  browser = await chromium.launch({ channel: 'msedge', headless: true });
  for (const scenario of ['normal', 'lost-ack']) results.push(await run(browser, scenario));
} finally {
  await browser?.close();
  await new Promise(resolve => server.close(resolve));
}
await writeFile(path.join(SUBSTITUTE_LISTENING_EVIDENCE, 'results.json'), JSON.stringify(results, null, 2) + '\n');
for (const result of results) console.log(result.outcome, result.scenario, result.error || JSON.stringify({ rows: result.officialRows, trace: result.trace }));
if (results.some(result => result.outcome !== 'passed')) process.exitCode = 1;
