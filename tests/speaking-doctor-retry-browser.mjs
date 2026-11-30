import assert from 'node:assert/strict';
import test from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { learners, startFixture } from './fixtures/speaking-draft-server.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const { chromium } = await import(pathToFileURL(process.env.PLAYWRIGHT_MODULE).href);
const scenarios = [
  { lesson: 7, width: 390, mode: 'independent' },
  { lesson: 7, width: 1440, mode: 'independent' },
  { lesson: 4, width: 1440, mode: 'legacy' },
];

for (const { lesson, width, mode } of scenarios) {
  test(`Lesson ${lesson} ${mode} ${width}px recovers the Doctor catalog`, async t => {
    const fixture = await startFixture(root);
    t.after(() => fixture.close());
    const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROME_EXECUTABLE });
    t.after(() => browser.close());
    const page = await browser.newPage({ viewport: { width, height: 900 } });
    page.setDefaultTimeout(5000);
    const errors = [];
    let catalogRequests = 0;
    page.on('pageerror', error => errors.push(error.message));
    if (mode === 'legacy') {
      await page.route('**/__api/session/start-selected', async route => {
        const response = await route.fetch();
        const body = await response.json();
        body.session.intakeMode = 'legacy';
        await route.fulfill({ response, json: body });
      });
    }
    await page.route('**/__api/doctor/list', async route => {
      catalogRequests += 1;
      if (catalogRequests <= 2 || catalogRequests === 4) {
        await route.fulfill({ status: 503, json: { ok: false, message: 'Danh mục tạm gián đoạn' } });
        return;
      }
      await route.continue();
    });
    await page.goto(`${fixture.origin}/speaking-homework/lesson-${lesson}.html?class=IC2304`);
    const openAs = async ref => {
      await page.locator('#class-select').selectOption('IC2304');
      await page.locator('#student-select').selectOption(ref);
      await page.locator('#open-homework').click();
    };
    await openAs(learners[0]);
    const retry = page.getByRole('button', { name: 'Tải lại danh sách bài bổ trợ' });
    await retry.waitFor();
    assert.equal(await page.locator('#doctor-sync').textContent(), 'Chưa tải được danh sách bài bổ trợ.');
    for (const slot of [1, 2]) {
      assert.equal(await page.locator(`#practice-${slot}-exercise option`).first().textContent(), 'Chưa tải được danh sách');
    }
    const draft = page.locator('#practice-2-link');
    const text = 'https://chatgpt.com/share/00000000-0000-4000-8000-000000000045';
    await draft.fill(text);
    const failed = page.waitForResponse(r => r.url().endsWith('/doctor/list') && r.status() === 503);
    await retry.click();
    await failed;
    await retry.waitFor();
    await retry.click();
    await retry.waitFor({ state: 'hidden' });
    for (const slot of [1, 2]) {
      assert.equal(await page.locator(`#practice-${slot}-exercise option`).count(), 3);
    }
    assert.equal(await draft.inputValue(), text);
    assert.equal(catalogRequests, 3);
    await page.locator('#change-student').click();
    await openAs(learners[1]);
    await retry.waitFor();
    assert.equal(await page.locator('#practice-1-exercise option').count(), 1);
    assert.equal(await page.locator('#practice-2-exercise option').count(), 1);
    assert.equal(await draft.inputValue(), '');
    assert.equal(catalogRequests, 4);
    assert.deepEqual(errors, []);
    assert.equal(fixture.requests.filter(({ path }) => /request$|finish$/.test(path)).length, 0);
  });
}
