import {test} from 'node:test';
import assert from 'node:assert/strict';
import {fileURLToPath, pathToFileURL} from 'node:url';
const {chromium} = await import(process.env.PLAYWRIGHT_MODULE ?
  pathToFileURL(process.env.PLAYWRIGHT_MODULE).href : 'playwright');
const file = name => fileURLToPath(new URL('../' + name, import.meta.url));

test('Writing Homework · chỉ thu ô đang sửa khi thiếu chiều cao', async () => {
  const browser = await chromium.launch(process.env.CHROMIUM_PATH ?
    {executablePath: process.env.CHROMIUM_PATH} : {channel:'chrome'});
  try {
    const page = await browser.newPage();
    await page.route('**/*', route => route.abort());
    const paint = () => page.evaluate(() => new Promise(resolve =>
      requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(() => resolve(true))))));
    for (const width of [800,801,820,999,1000,1001]) {
      for (const mode of ['draft','lesson3','locked']) {
        const size = height => page.setViewportSize({width,height});
        await size(740);
        await page.goto('about:blank');
        await page.setContent(`<div class="student-layout ${mode==='lesson3'?'lesson3-student-layout':''}">
          <section class="editor-card"><textarea class="writing-area" ${mode==='locked'?'readonly':''}></textarea>
          <div class="editor-bottom" style="height:65px">Submit</div></section></div>`);
        for (const name of ['workspace.css','upgrade0211.css','fast-food-demo.css'])
          await page.addStyleTag({path:file('homework-writing/'+name)});
        for (const name of ['homework-writing/tablet-editor.js','shared/learner-field-view.js'])
          await page.addScriptTag({path:file(name)});
        const input = page.locator('textarea');
        await input.evaluate(e => {
          e.value = 'text\n'.repeat(64);
          e.focus();
          e.setSelectionRange(9,23,'backward');
        });
        const snapshot = async () => {
          await paint();
          return input.evaluate(e => [e.hasAttribute('data-writing-reduced'),
            getComputedStyle(e.nextElementSibling).position,e.offsetHeight,
            e.selectionStart,e.selectionEnd,e.selectionDirection,e.value.length]);
        };
        const original = await snapshot();
        assert.equal(original[0],false);
        await size(340);
        const reduced = await snapshot();
        const expected = width>800 && width<=1000 && mode==='draft';
        assert.equal(reduced[0],expected,width+' '+mode);
        assert.deepEqual(reduced.slice(3),[9,23,'backward',320]);
        if (expected) {
          assert.equal(reduced[1],'static');
          assert.ok(reduced[2] <= 225);
          await input.press('Control+End');
          await page.keyboard.insertText('x');
          await paint();
          // The browser can leave padding below the caret. Hit-test the
          // actual line centre, not distance from the end of the scroll box.
          const visible = () => input.evaluate(e => {
            const at = e.selectionDirection==='backward' ? e.selectionStart : e.selectionEnd;
            const line = e.value.slice(0,at).split('\n').length-1;
            const css = getComputedStyle(e), r = e.getBoundingClientRect();
            const y = r.top + e.clientTop + parseFloat(css.paddingTop)
              + (line + 0.5)*parseFloat(css.lineHeight) - e.scrollTop;
            return document.elementFromPoint(r.left + r.width/2,y) === e;
          });
          assert.ok(await visible(), 'last line '+width);
          await input.blur();
          await paint();
          await input.evaluate(e => { e.setSelectionRange(155,173,'backward'); e.focus(); });
          await paint();
          assert.ok(await visible(), 'refocused selection '+width);
          assert.deepEqual((await snapshot()).slice(3),[155,173,'backward',321]);
          await input.evaluate(e => { e.value=e.value.slice(0,-1); e.setSelectionRange(9,23,'backward'); });
        }
        await size(740);
        assert.deepEqual(await snapshot(),original);
        await size(340);
        await paint();
        await input.blur();
        assert.equal((await snapshot())[0],false);
      }
    }
  } finally { await browser.close(); }
});
