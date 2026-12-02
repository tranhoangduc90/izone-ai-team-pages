import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const read = path => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const {version,assets} = JSON.parse(read('progress-log/release.json'));
const release = `progress-log/releases/${version}/progress-log`;
const published = '/' + 'izone-ai-team-pages/' + release;

test('trang học viên mẫu dùng cùng giao diện và chỉ được nối đến API demo', () => {
  assert.match(version,/^[a-f0-9]{16}$/);
  for(const entry of ['index.html','thuy.html']){
    assert.ok(assets.some(asset=>asset.path===`${published}/demo/${entry}`));
    const html = read(`${release}/demo/${entry}`);
    assert.match(html, /BẢN THỬ · KHÔNG GHI BÀI THẬT/);
    assert.match(html, /connect-src[^"\n]*https:\/\/ducizone\.ddns\.net\/mapping-api-progress-log-demo\//);
    assert.doesNotMatch(html, /https:\/\/ducizone\.ddns\.net\/mapping-api(?:\s|;|"|\/)/);
    assert.ok(html.includes(`src="${published}/demo/config.js"`));
    assert.match(html, /id="resetDemoButton"/);
    assert.match(html, /id="journeyButton" type="button"/);
    assert.match(html, /id="journeyResultButton" type="button"/);
    assert.doesNotMatch(html, /id="journey(?:Result)?Button" type="button" hidden/);
    assert.doesNotMatch(html, /id="openDemoBlocksButton"/);
    assert.doesNotMatch(html,/teacher-entry\.(?:js|css)|data-teacher-product/);
  }
  const config = read(`${release}/demo/config.js`);
  assert.match(config, /mapping-api-progress-log-demo/);
  assert.match(config, /enabled: false/);
  assert.match(read('progress-log/config.js'), /mapping-api-progress-log-demo/);
});

test('dashboard có nút xem thử; trang thử nhận grant rồi cấp mã lượt riêng', () => {
  const boot = read(`${release}/demo/boot.js`);
  const appPath = `${published}/app.js`;
  assert.ok(assets.some(asset=>asset.path===appPath));
  assert.ok(boot.includes(`import('${appPath}')`),'Demo phải tải app học viên của đúng bản phát');
  assert.ok(read(`${release}/thuy.html`).includes(`src="${appPath}"`));
  assert.match(boot, /location\.hash/);
  assert.match(boot, /grant \? \{ grant \} : \{ runToken \}/);
  assert.match(boot, /history\.replaceState/);
  assert.match(read('progress-log/teacher.html'), /Xem thử như học viên/);
  assert.match(read('progress-log/teacher.js'), /\/teacher\/demo-grants/);
  assert.match(read('progress-log/app.js'), /config\.DEMO_MODE/);
});
