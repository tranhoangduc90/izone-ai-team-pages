import assert from 'node:assert/strict';
import test from 'node:test';
import {readFile} from 'node:fs/promises';

process.env.K56_FIXTURE_IMPORT_ONLY = '1';
const {fixture, wait} = await import('./term2-offline-browser.mjs');
const state = () => {
  const runtime = window.K56_TERM2_OFFLINE;
  const {sections, prepared} = runtime.record;
  return {
    attempt: prepared.attemptToken,
    reading: sections.reading,
    listeningStartedAt: sections.listening?.startedAt ?? null,
    position: runtime.player?.currentTime,
  };
};

for (const demo of [false, true]) {
  test('Term 2 K56 retains the Reading receipt through image retry' + (demo ? ' in DEMO' : ''),
    {timeout: 135_000}, async t => {
      const exam = await fixture('read_first', {demo});
      t.after(() => exam.close());
      exam.controls.r2Audio = true;
      exam.controls.preparedOverride = {term2ParallelEntry: true};
      const {page} = exam;
      await page.addInitScript(() => {
        const decode = HTMLImageElement.prototype.decode;
        HTMLImageElement.prototype.decode = function () {
          if (this.src.endsWith('/resource-centre.png') && window.testMapHangs) return new Promise(() => {});
          return decode.call(this);
        };
        const setTimeoutNormally = window.setTimeout;
        window.setTimeout = function (callback, interval, ...args) {
          return setTimeoutNormally.call(window, callback, interval === 35000 && window.testMapHangs ? 300 : interval, ...args);
        };
      });
      await page.goto(exam.url);
      await page.locator('#bootstrapStudent option[value="' + exam.student + '"]').waitFor({state: 'attached'});
      await page.selectOption('#bootstrapStudent', exam.student);
      await page.click('#confirmIdentity');
      await wait(page, () => window.K56_TERM2_OFFLINE?.active, 'Exam prepared');
      await page.getByRole('button', {name: 'Bắt đầu Reading', exact: true}).click();
      const question = page.locator('#readingQuestions input[data-number]').first();
      await question.fill('Reading checkpoint');
      await page.click('#submitReading');
      await wait(page, () => window.K56_TERM2_OFFLINE?.record?.sections?.reading?.sealed, 'Reading sealed');
      const before = await page.evaluate(state);
      assert.ok(before.attempt);
      assert.ok(before.reading.sealed);
      assert.equal(before.listeningStartedAt, null);
      await page.evaluate(() => { window.testMapHangs = true; });
      await page.click('#bootstrapPreview');
      await page.click('#bootstrapStart', {timeout: 45_000});
      const retry = page.getByRole('button', {name: 'Thử tải lại ảnh', exact: true});
      await retry.waitFor();
      assert.match(await page.locator('#bootstrapNotice').innerText(), /Ảnh đề Listening tải quá lâu/);
      const failed = await page.evaluate(state);
      assert.equal(failed.attempt, before.attempt);
      assert.deepEqual(failed.reading, before.reading);
      assert.equal(failed.listeningStartedAt, null);
      await page.evaluate(() => { window.testMapHangs = false; });
      await retry.click();
      await wait(page, () => window.K56_TERM2_OFFLINE.player?.currentTime > 0.6, 'First Listening playback');
      const finished = await page.evaluate(state);
      assert.equal(finished.attempt, before.attempt);
      assert.deepEqual(finished.reading, before.reading);
      assert.ok(finished.listeningStartedAt);
      assert.ok(finished.position > 0);
    });
}

test('a Reading tab opened before release keeps its attempt and draft after the entry changes', {timeout: 85_000}, async t => {
  const exam = await fixture('read_first');
  t.after(() => exam.close());
  exam.controls.r2Audio = true;
  exam.controls.preparedOverride = {term2ParallelEntry: true};
  const {page} = exam;
  const pathname = new URL(exam.url).pathname;
  const previousIndex = '../term-tests/term-test-2-k56-computer-based/index-student-cache-v2-preview-verified-v1-confirmed-departure-v2-verified-exit-v1.html';
  exam.controls.assetOverrides.set(pathname, await readFile(new URL(previousIndex, import.meta.url)));
  await page.goto(exam.url);
  await page.locator('#bootstrapStudent option[value="' + exam.student + '"]').waitFor({state: 'attached'});
  await page.selectOption('#bootstrapStudent', exam.student);
  await page.click('#confirmIdentity');
  await wait(page, () => window.K56_TERM2_OFFLINE?.active, 'Previous release prepared');
  await page.getByRole('button', {name: 'Bắt đầu Reading', exact: true}).click();
  const answer = page.locator('#readingQuestions input[data-number]').first();
  await answer.fill('Draft before the image patch');
  const previous = await page.evaluate(state);
  assert.ok(previous.attempt);
  assert.ok(previous.reading.startedAt);
  exam.controls.assetOverrides.delete(pathname);
  const second = await exam.context.newPage();
  await second.goto(exam.url);
  await second.waitForFunction(() => [...document.scripts].some(s => s.src.includes('bootstrap-term2-listening-images-v2.js')));
  await second.close();
  assert.equal(await answer.inputValue(), 'Draft before the image patch');
  const current = await page.evaluate(state);
  assert.equal(current.attempt, previous.attempt);
  assert.equal(current.reading.startedAt, previous.reading.startedAt);
  assert.equal(current.reading.deadlineAt, previous.reading.deadlineAt);
  await page.click('#submitReading');
  await wait(page, () => window.K56_TERM2_OFFLINE?.record?.sections?.reading?.sealed, 'Reading seal after release');
  const sealed = await page.evaluate(state);
  assert.equal(sealed.attempt, previous.attempt);
  assert.ok(sealed.reading.sealed);
});
