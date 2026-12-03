import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { pathToFileURL } from 'node:url';
import { after, before, test } from 'node:test';

const moduleSource = await readFile(new URL('../term-tests/substitute-shared/lobby-steps-v2.mjs', import.meta.url));
const style = await readFile(new URL('../term-tests/substitute-shared/lobby-steps-v2.css', import.meta.url));
const playwright = process.env.PLAYWRIGHT_MODULE ? pathToFileURL(process.env.PLAYWRIGHT_MODULE) : 'playwright';
const { chromium } = await import(playwright);
const profileNames = ['reading', 'writing', 'listening', 'full'];

function fixture(profile) {
  return `<!doctype html><html lang="vi"><head><meta charset="utf-8"><link rel="stylesheet" href="/lobby.css"></head>
<body data-substitute-lobby="${profile}" data-substitute-lobby-test="1" data-substitute-lobby-course="56">
<p data-substitute-sitting="fixture" data-sitting-state="open" hidden></p>
<div id="app"><header class="topbar">Exam header</header><main>
<section id="lobby" class="cbt-bootstrap-card"><header class="cbt-lobby-header"><p>2 passages · 26 câu · 40 phút.</p></header>
<div id="identity" class="cbt-bootstrap-identity"><select id="class"><option value="a">Lớp A</option><option value="b">Lớp B</option></select><select id="student"><option value="a1">Tên thử</option></select><button id="prepare">Chuẩn bị</button></div>
<div id="preparation"><div class="cbt-lobby-steps">
<section id="download-step"><p id="prepare-status">Chờ xác nhận</p></section>
<section id="preview-step"><h3>Nghe thử</h3><div class="cbt-lobby-preview-controls"><button id="preview" disabled>Nghe thử</button></div></section>
<section id="start-step"><button id="start" disabled>Bắt đầu</button></section>
</div></div></section><section id="exam" hidden>Đề thi gốc</section></main></div>
<script>
let prepared = 0, starts = 0;
const start = document.getElementById('start'), preview = document.getElementById('preview');
document.getElementById('prepare').onclick = () => {
  prepared++;
  if (['listening','full'].includes(document.body.dataset.substituteLobby)) preview.disabled = false;
  else start.disabled = false;
};
preview.onclick = () => { start.disabled = true; };
start.onclick = () => { starts++; lobby.hidden = true; document.getElementById('exam').hidden = false; };
</script><script type="module" src="/lobby.mjs"></script></body></html>`;
}

let base;
let browser;
const server = createServer((request, response) => {
  const pathname = new URL(request.url, 'http://127.0.0.1').pathname;
  if (pathname === '/lobby.mjs') return response.writeHead(200, { 'Content-Type': 'text/javascript' }).end(moduleSource);
  if (pathname === '/lobby.css') return response.writeHead(200, { 'Content-Type': 'text/css' }).end(style);
  const profile = pathname.slice(1);
  if (!profileNames.includes(profile)) return response.writeHead(404).end();
  response.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }).end(fixture(profile));
});

before(async () => {
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  base = `http://127.0.0.1:${server.address().port}`;
  browser = await chromium.launch({ channel: 'msedge', headless: true });
});
after(async () => {
  await browser?.close();
  await new Promise(resolve => server.close(resolve));
});

async function open(profile) {
  const page = await browser.newPage({ viewport: { width: 1040, height: 820 } });
  await page.route('**/*', route => new URL(route.request().url()).origin === base ? route.continue() : route.abort());
  await page.goto(`${base}/${profile}`);
  await page.locator('#lobby[data-sl-mounted]').waitFor();
  return page;
}

for (const profile of ['reading', 'writing']) {
  test(`${profile} chỉ hiện hai bước và gọi đúng Start đang có`, async t => {
    const page = await open(profile);
    t.after(() => page.close());
    assert.equal(await page.locator('.sl-steps li').count(), 2);
    await page.locator('[data-sl-action=confirm]').click();
    await page.locator('[data-sl-action=start]:enabled').waitFor();
    assert.match(await page.locator('.sl-candidate').textContent(), /Tên thử/);
    assert.equal(await page.evaluate(() => starts), 0);
    await page.locator('[data-sl-action=start]').click();
    await page.locator('#exam').waitFor();
    assert.equal(await page.evaluate(() => starts), 1);
  });
}

for (const profile of ['listening', 'full']) {
  test(`${profile} yêu cầu nghe thử đạt và xác nhận trước khi mở đề`, async t => {
    const page = await open(profile);
    t.after(() => page.close());
    assert.equal(await page.locator('.sl-steps li').count(), 3);
    await page.locator('[data-sl-action=confirm]').click();
    await page.locator('[data-sl-screen=audio]').waitFor();
    assert(await page.locator('[data-sl-action=accept-audio]').isDisabled());
    await page.locator('#preview').click();
    assert(await page.locator('[data-sl-action=accept-audio]').isDisabled());
    await page.evaluate(() => { start.disabled = false; });
    await page.locator('[data-sl-action=accept-audio]:enabled').click();
    assert.equal(await page.evaluate(() => starts), 0);
    await page.locator('[data-sl-action=start]').click();
    await page.locator('#exam').waitFor();
    assert.equal(await page.evaluate(() => starts), 1);
  });
}

test('ca đóng giữa lúc chuẩn bị khóa lượt mới và giữ quyền thao tác của lượt đã vào đề', async t => {
  const page = await open('reading');
  t.after(() => page.close());
  await page.locator('[data-sl-action=confirm]').click();
  await page.locator('[data-sl-action=start]').waitFor();
  await page.evaluate(() => { document.querySelector('[data-substitute-sitting]').dataset.sittingState = 'closed'; });
  await page.getByText('Ca thi đã đóng', { exact: true }).waitFor();
  assert.equal(await page.getByRole('button',{name:'Tiếp tục lượt đang làm'}).count(),0);
  assert(await page.locator('[data-sl-action=start]').isHidden());
  assert.equal(await page.evaluate(() => starts), 0);
  await page.evaluate(() => {
    document.getElementById('lobby').hidden = true;
    document.getElementById('exam').hidden = false;
  });
  await page.locator('#exam').waitFor();
  assert(await page.getByText('Ca thi đã đóng', { exact: true }).isHidden());
  assert.equal(await page.locator('#app').evaluate(app=>app.inert),false);
});

test('Toàn bài mở lại lượt đã nhận diện qua nút gốc khi ca đã đóng', async t=>{
  const page=await open('full');
  t.after(()=>page.close());
  await page.evaluate(()=>{
    document.querySelector('[data-substitute-sitting]').dataset.sittingState='closed';
  });
  await page.getByText('Ca thi đã đóng',{exact:true}).waitFor();
  await page.evaluate(()=>{
    start.toggleAttribute('data-sl-resume',true);
    start.textContent='Mở lại bài thi';
  });
  const resume=page.getByRole('button',{name:'Mở lại bài thi',exact:true});
  await resume.waitFor();
  assert(await resume.isDisabled());
  await page.evaluate(()=>{start.disabled=false;});
  await resume.click();
  await page.locator('#exam').waitFor();
  assert.equal(await page.evaluate(()=>starts),1);
});

test('Toàn bài dùng xác nhận nghe rõ của trình phát gốc', async t => {
  const page = await open('full');
  t.after(() => page.close());
  await page.locator('[data-sl-action=confirm]').click();
  await page.locator('[data-sl-screen=audio]').waitFor();
  await page.locator('#preview').click();
  await page.evaluate(() => {
    window.confirmations = 0;
    const choice = document.createElement('div');
    choice.dataset.audioHearingConfirmation = '';
    const yes = document.createElement('button');
    yes.textContent = 'Tôi đã nghe rõ';
    yes.type = 'button';
    yes.onclick = () => { window.confirmations++; choice.remove(); start.disabled = false; };
    choice.append(yes);
    start.before(choice);
  });
  assert(await page.locator('#start').isDisabled());
  await page.locator('[data-sl-action=accept-audio]:enabled').click();
  assert.equal(await page.evaluate(() => window.confirmations), 1);
  assert.equal(await page.evaluate(() => starts), 0);
  await page.locator('[data-sl-action=start]').click();
  await page.locator('#exam').waitFor();
});

test('nút chuẩn bị cũ tự chạy đúng một lần và ba thao tác nghe thử cùng hàng',async t=>{
  const page=await open('listening');
  t.after(()=>page.close());
  await page.setViewportSize({width:560,height:820});
  await page.evaluate(()=>{
    window.preparationCalls=0;
    const slot=document.createElement('div');
    slot.className='assignment-entry';
    const action=document.createElement('button');
    action.textContent='Chuẩn bị bài';
    action.disabled=true;
    action.onclick=()=>{window.preparationCalls++; action.disabled=true; document.getElementById('preview').disabled=false;};
    slot.append(action);
    document.getElementById('student').closest('.cbt-bootstrap-identity').append(slot);
    window.confirmationCalls=0;
    document.getElementById('prepare').onclick=()=>{window.confirmationCalls++;action.disabled=false;};
  });
  await page.locator('[data-sl-action=confirm]').evaluate(button=>{
    button.click();
    button.click();
  });
  await page.locator('[data-sl-screen=audio]').waitFor();
  assert.equal(await page.evaluate(()=>window.confirmationCalls),1);
  assert.equal(await page.evaluate(()=>window.preparationCalls),1);
  assert(await page.locator('.assignment-entry button').isHidden());
  const buttons=await page.locator('.sl-audio-actions > button').evaluateAll(els=>els.map(el=>el.offsetTop));
  assert.equal(buttons.length,3);
  assert.equal(new Set(buttons).size,1);
});
