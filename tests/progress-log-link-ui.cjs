const assert = require('node:assert/strict');
const { createServer } = require('node:http');
const { readFile } = require('node:fs/promises');
const { createRequire } = require('node:module');
const { resolve, sep } = require('node:path');
const test = require('node:test');

const { chromium } = createRequire(
  process.env.PLAYWRIGHT_PACKAGE
    || 'C:/Users/ADMIN/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/package.json'
)('playwright');
const root = resolve(__dirname, '..');

test('URL chung mở cổng chọn lớp của học viên và chưa tạo lượt làm bài', async () => {
  const server = createServer(async (request, response) => {
    try {
      const pathname = new URL(request.url, 'http://localhost').pathname;
      const file = resolve(root, `.${pathname === '/progress-log/' ? '/progress-log/index.html' : pathname}`);
      if (!file.startsWith(`${root}${sep}`)) throw Error('INVALID_PATH');
      const body = await readFile(file);
      const contentType = file.endsWith('.js') ? 'text/javascript' : file.endsWith('.css') ? 'text/css' : 'text/html';
      response.writeHead(200, { 'Content-Type': `${contentType}; charset=utf-8` });
      response.end(body);
    } catch {
      response.writeHead(404);
      response.end();
    }
  });
  await new Promise(resolveListen => server.listen(0, '127.0.0.1', resolveListen));
  const origin = `http://127.0.0.1:${server.address().port}`;
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  try {
    for (const width of [390, 1440]) {
      const page = await browser.newPage({ viewport: { width, height: 844 } });
      const errors = [];
      const apiCalls = [];
      page.on('pageerror', error => errors.push(error.message));
      await page.route('**/*', route => {
        const request = route.request();
        const url = new URL(request.url());
        if (url.pathname.includes('/api/learning/')) {
          const path = url.pathname.slice(url.pathname.indexOf('/api/learning/'));
          apiCalls.push(`${request.method()} ${path}`);
          if (path === '/api/learning/student/portal-classes') {
            return route.fulfill({ json: { ok: true, classes: [{ classId: '1294', name: 'Lớp mẫu' }] } });
          }
          return route.abort();
        }
        return url.origin === origin ? route.continue() : route.abort();
      });
      await page.goto(origin + '/progress-log/');
      await page.waitForURL(origin + '/progress-log/student.html');
      await page.locator('#portalIdentity:not([hidden]) #portalClass:not([disabled])').waitFor();
      assert.equal(await page.locator('#portalClass option[value="1294"]').textContent(), 'Lớp mẫu');
      assert.equal(await page.locator('#portalStudent').isDisabled(), true);
      assert.deepEqual(apiCalls, ['GET /api/learning/student/portal-classes']);
      assert.equal(errors.length, 0);
      await page.close();
    }
  } finally {
    await browser.close();
    await new Promise(resolveClose => server.close(resolveClose));
  }
});
