import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {fileURLToPath, pathToFileURL} from 'node:url';
const {chromium} = await import(process.env.PLAYWRIGHT_MODULE ?
  pathToFileURL(process.env.PLAYWRIGHT_MODULE).href : 'playwright');
const file = name => fileURLToPath(new URL('../' + name, import.meta.url));
const source = file('shared/writing/paste-guard.js');
const entries = ["homework-writing/index.html","homework-writing/practice01-worksheet/index.html","homework-writing/practice02-exam/index.html","writing-handouts/index.html","writing-handouts/lesson.html"];
for (const path of entries) {
  const links = [...readFileSync(file(path),'utf8').matchAll(/src="([^"]*paste-guard\.js[^"]*)"/g)];
  assert.equal(links.length, 1);
  assert.equal(fileURLToPath(new URL(links[0][1],pathToFileURL(file(path)))),source);
}
const browser = await chromium.launch(process.env.CHROMIUM_PATH ?
  {executablePath:process.env.CHROMIUM_PATH} : {headless:true});
try {
  for (const [width,height] of [[390,410],[820,850],[1366,768]]) {
    const page = await browser.newPage({viewport:{width,height}});
    await page.setContent('<main class="practice-field" style="padding-top:60px"></main>');
    await page.addScriptTag({path:source});
    const count = await page.evaluate(() => {
      const root = document.querySelector('main');
      let inputs = 0, count = 0;
      root.addEventListener('input', () => inputs++);
      for (const id of ['essay','essay-body1','essay-body2','essay-conclusion','private-essay',
        'course-text','w-essay','worksheet','draft','private-plan','w-outline','locked','disabled']) {
        const field = document.createElement('textarea');
        field.id = id;
        field.style.cssText = 'display:block;width:90%;height:160px';
        if (id === 'worksheet') field.dataset.q51 = 'draft';
        if (id === 'draft') field.name = 'draft1';
        if (id === 'locked') { field.name = 'draft1'; field.readOnly = true; }
        if (id === 'disabled') { field.name = 'draft1'; field.disabled = true; }
        field.value = 'one two three';
        root.replaceChildren(field);
        field.focus();
        field.setSelectionRange(4,7,'backward');
        const protectedField = !['private-plan','w-outline','locked','disabled'].includes(id);
        for (const plain of [null,' ','one\ttwo\nthree']) {
          const clipboardData = new DataTransfer();
          clipboardData.setData('text/html','<b>demo</b>');
          if (plain !== null) clipboardData.setData('text/plain',plain);
          const event = new ClipboardEvent('paste',{clipboardData,bubbles:true,cancelable:true});
          field.dispatchEvent(event);
          const blocked = protectedField && plain === null;
          const warning = document.querySelector('[role=alert]');
          if (event.defaultPrevented !== blocked || Boolean(warning) !== blocked ||
              inputs || field.value !== 'one two three' || field.selectionStart !== 4 ||
              field.selectionEnd !== 7 || field.selectionDirection !== 'backward') throw Error(id);
          if (blocked) {
            const box = warning.getBoundingClientRect();
            if (box.top < 0 || box.bottom > innerHeight || box.left < 0 || box.right > innerWidth ||
                !warning.textContent.includes('sao chép lại dưới dạng văn bản')) throw Error(id + ' notice');
            field.blur();
            if (warning.isConnected) throw Error(id + ' blur');
            field.focus();
          }
          count++;
        }
      }
      return count;
    });
    assert.equal(count,39);
    console.log(width,count);
    await page.close();
  }
} finally { await browser.close(); }
