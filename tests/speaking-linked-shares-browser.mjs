import {pathToFileURL,fileURLToPath} from 'node:url';
import {resolve} from 'node:path';
const {chromium}=await import(pathToFileURL(process.env.PLAYWRIGHT_MODULE).href);
const root=resolve(fileURLToPath(new URL('../',import.meta.url)));
import assert from 'node:assert/strict';
import {startFixture,lessons,learners,share} from './fixtures/speaking-draft-server.mjs';
for(let number=11;number<=15;number++){
 const mod=await import('../speaking-homework/lesson-'+number+'-parts.js');
 lessons.push({number,file:'lesson-'+number+'.html',code:mod['lesson'+number+'Code'],parts:mod['lesson'+number+'Parts'].map(p=>p.key)});
}
const browser=await chromium.launch({channel:'chrome',headless:true});
try{
for(const lesson of lessons){
 const fixture=await startFixture(root,{status:'pending',seedAll:false});
 const context=await browser.newContext({viewport:{width:390,height:844}});
 const p=await context.newPage();p.setDefaultTimeout(5500);
 p.on('pageerror',e=>console.log('pageerror',e.message));
 await context.route('**/*',r=>new URL(r.request().url()).origin===fixture.origin?r.continue():r.abort());
 try{
 await p.goto(fixture.origin+'/speaking-homework/'+lesson.file);
 await p.selectOption('#class-select','IC2304');
 await p.selectOption('#student-select',learners[0]);
 await p.click('#open-homework');await p.locator('#homework-content').waitFor({state:'visible'});
 const id=lesson.parts[0]+'-link',main=p.locator('#'+id),more=p.locator('[aria-controls="'+id+'-continuation"]');
 const guide=p.locator('a[href="./noi-hoi-thoai.html"]');
 assert.equal(await guide.count(),await p.locator('#homework-content input[type="url"]').count());
 assert.ok(await guide.first().isVisible());
 await main.fill(share(1));
 if(lesson.number===2){
  const [tab]=await Promise.all([p.waitForEvent('popup'),guide.first().click()]);
  await tab.waitForURL('**/noi-hoi-thoai.html');
  assert.ok(await tab.locator('article').count()>=10);
  for(const image of await tab.locator('figure img').all()){
   await image.scrollIntoViewIfNeeded();
   await image.evaluate(e=>e.decode());
  }
  assert.ok(await tab.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await tab.close();
  assert.equal(await main.inputValue(),share(1));
 }
 await more.click();
 if(lesson.number===6){
  const hint=await p.locator('#benefit_harm-link-continuation p').first().innerText();
  assert.match(hint,/không yêu cầu số câu tối thiểu/);
  assert.match(hint,/Tạo tin nối chat/);
 }
 console.log('guide passed',lesson.number);
 const box=p.locator('#'+id+'-links');
 assert.equal((await box.inputValue()).trim(),share(1));
 const area=p.locator('#'+id+'-continuation .resume-area');
 if(lesson.number===2){
  assert.ok(await p.locator('#paraphrase-card .resume-note + a').first().isVisible());
  await p.route('**/__api/resume',r=>r.fulfill({json:{ok:true,message:'Tin nối đầy đủ',recap:'Câu 2'}}));
  await area.locator('button').first().click();
  await area.locator('summary').waitFor();
  await p.evaluate(()=>Object.defineProperty(navigator,'clipboard',{value:{writeText:async()=>{throw Error('blocked')}}}));
  await area.locator('button').last().click();
  assert.ok(await area.locator('a').isVisible());
  assert.equal(await area.locator('textarea').evaluate(t=>t.value.slice(t.selectionStart,t.selectionEnd)),'Tin nối đầy đủ');
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 }
 await box.fill(share(1)+'\n'+share(2));
 assert.equal(await area.locator('textarea').inputValue(),'');
 assert.equal(await main.inputValue(),share(1)+' '+share(2));
 assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 await p.setViewportSize({width:1366,height:920});
 await p.click('#'+lesson.parts[0]+'-confirm');
 await p.waitForTimeout(160);
 assert.equal(fixture.requests.find(x=>x.path==='/checks/request')?.body.url,share(1)+' '+share(2));
 if(lesson.number===11){
  await p.selectOption('#practice-1-exercise','exercise-1');
  await p.click('[aria-controls="practice-1-link-continuation"]');
  await p.fill('#practice-1-link-links',share(3)+'\n'+share(4));await p.click('#practice-1-confirm');
  await p.waitForTimeout(200);
  assert.equal(fixture.requests.find(x=>x.path==='/doctor/practice/request')?.body.url,share(3)+' '+share(4));
 }
 if(lesson.number!==11 && lesson.number!==12)continue;
 await p.reload();
 await box.waitFor({state:'visible'});
 assert.equal(await box.inputValue(),share(1)+'\n'+share(2));
 console.log('restored',lesson.number);
 const doc={links:{story_detail:{url:share(1)+' '+share(2)}},practice_links:[{slot:1,url:share(3)+' '+share(4)}]};
 await context.route('**/api/auth/session',r=>r.fulfill({json:{ok:true}}));
 await context.route('**/teacher/receipts/*',r=>r.fulfill({json:{ok:true,receipt:doc}}));
 await p.goto(fixture.origin+'/speaking-homework/teacher.html?receipt=20000000-0000-4000-8000-000000000001'+(lesson.number===11?'&system=independent':''));
 await p.locator('#receipt-panel').waitFor({state:'visible'});
 assert.deepEqual(await p.locator('#parts a').evaluateAll(rows=>rows.map(a=>a.href)),[1,2,3,4].map(share));
 console.log('teacher passed',lesson.number);
 }catch(e){console.log('failed',lesson.number,e.message.slice(0,320),fixture.requests.map(r=>r.path).slice(-6), (await p.locator('body').innerText().catch(()=>'')).slice(0,240));throw e;}
 finally{await context.close();await fixture.close();}
}
}finally{await browser.close()}
