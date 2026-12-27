import {pathToFileURL} from 'node:url';
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE?pathToFileURL(process.env.PLAYWRIGHT_MODULE).href:'playwright');
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {startFixture,lessons,learners,share} from './fixtures/speaking-draft-server.mjs';

const catalog=[...lessons];
for(let number=11;number<=15;number++){
  const mod=await import('../speaking-homework/lesson-'+number+'-parts.js');
  catalog.push({number,file:'lesson-'+number+'.html',code:mod['lesson'+number+'Code'],
    parts:mod['lesson'+number+'Parts'].map(part=>part.key)});
}
const browser=await chromium.launch(process.env.CHROME_CHANNEL?{channel:process.env.CHROME_CHANNEL}:{});
const fixture=await startFixture(fileURLToPath(new URL('../',import.meta.url)),{catalog,emptyDraftReads:true});
try{
  for(const lesson of catalog){
    const context=await browser.newContext({viewport:{width:390,height:844}});
    try{
      await context.route('**/*',route=>new URL(route.request().url()).origin===fixture.origin?
        route.continue():route.fulfill({contentType:'text/html',body:'<p>Test</p>'}));
      const page=await context.newPage();
      page.setDefaultTimeout(6000);
      page.on('pageerror',e=>console.error(e.message));
      await page.goto(fixture.origin+'/speaking-homework/'+lesson.file);
      await page.selectOption('#class-select','IC2304');
      await page.selectOption('#student-select',learners[1]);
      await page.click('#open-homework');
      await page.locator('#homework-content').waitFor({state:'visible'});
      async function check(card,link){
        await link.waitFor({state:'visible'});
        const url=await link.getAttribute('href');
        assert.match(url,/^https:\/\//);
        await card.locator('.stage-actions button').last().click();
        const field=card.locator('.stage-list input').first();
        await field.waitFor({state:'visible'});
        assert.equal(await field.evaluate(e=>e.previousElementSibling?.href),url);
        assert.match(await link.innerText(),/Mở lại chatbot/);
        const a=await link.boundingBox(),b=await field.boundingBox();
        assert.ok(a.y>=0 && a.y+a.height<=b.y && b.y+b.height<=844,JSON.stringify({a,b}));
        assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
        await field.fill(share(8));
        assert.ok(await field.evaluate(e=>document.activeElement===e));
        const [tab]=await Promise.all([page.waitForEvent('popup'),link.click()]);
        await tab.waitForURL(url);
        await tab.close();
        await page.bringToFront();
        assert.equal(await field.inputValue(),share(8));
      }
      for(const card of await page.locator('.task-card').all()){
        await check(card,card.locator('.practice-button'));
      }
      if(lesson.number===15){
        await page.setViewportSize({width:1366,height:844});
        const select=page.locator('#practice-1-exercise');
        for(const n of [1,2]){
          await select.selectOption('exercise-'+n);
          const link=page.locator('#practice-1-open');
          assert.equal(await link.getAttribute('href'),'https://example.com/exercise-'+n);
          await check(page.locator('.practice-slot').first(),link);
        }
      }
      assert.ok(!fixture.requests.some(r=>r.path.endsWith('/request')||r.path==='/finish'));
      console.log('PASS',lesson.number,lesson.parts.length);
    }finally{await context.close();}
  }
}finally{await browser.close();await fixture.close();}
