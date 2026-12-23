// Synthetic only. Serve the checked-out static files from loopback.
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
const {chromium}=await import(pathToFileURL(process.env.PLAYWRIGHT_MODULE).href);
const base=new URL(process.env.TEST_ORIGIN);
assert.equal(base.hostname,'127.0.0.1');
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
try {
 for (const subject of [false,true]) for(const width of [390,768,1440]){
  const page=await browser.newPage({viewport:{width,height:1000},serviceWorkers:'block'});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',route=>new URL(route.request().url()).origin===base.origin && route.request().method()==='GET'?route.continue():route.abort());
  await page.goto(new URL('homework-writing/practice02-exam/index.html',base).href);
  await page.evaluate(subject=>{
    const duration=subject?1800000:2700000;
    const state={attemptId:'demo',question:'Fixture. What are the reasons? Do you agree?',minimumWords:150,
      table:Array.from({length:6},()=>Array(5).fill('x')),answers:[],
      section:{status:'in_progress',remainingMs:duration,startedAt:new Date(0).toISOString(),deadlineAt:new Date(duration).toISOString()}};
    window.actions=[];
    window.openWritingTask({name:'Demo',subject,resume:true,finish(){throw Error('unexpected finish')},
      async request(action,body){
        window.actions.push(action);
        if(action==='save')return {savedAnswers:body.answers.map(a=>({partId:a.partId,version:a.baseVersion+1}))};
        if(action==='resume'||action==='read')return state;
        throw Error('unexpected request');
      }});
  },subject);
  const essay=page.locator('#w-essay');
  await essay.waitFor({state:'visible',timeout:5000});
  const min=subject?150:250;
  for(const n of [min-1,min,min+1]){
    const value='well-being\t'.repeat(n-1)+'last';
    await essay.fill(value);
    assert.equal(await page.locator('#words').textContent(),n+' từ');
    await page.locator('#submitWriting').click({timeout:5000});
    const count=await page.locator('#count').textContent();
    assert.equal(count,'Em đã viết '+n+' từ.'+(n<min?' Đề yêu cầu tối thiểu '+min+' từ.':''));
    await page.locator('#cancel').click();
    assert.equal(await essay.inputValue(),value);
  }
  await essay.focus();
  await essay.evaluate(e=>e.setSelectionRange(2,5));
  await page.waitForFunction(()=>window.actions.includes('save')&&document.getElementById('save').textContent==='Đã lưu',null,{timeout:5000});
  assert.deepEqual(await essay.evaluate(e=>[document.activeElement===e,e.selectionStart,e.selectionEnd]),[true,2,5]);
  assert.equal(await page.evaluate(()=>window.actions.includes('submit')),false);
  assert.deepEqual(errors,[]);
  console.log({subject,width,passed:true});
  await page.close();
 }
} finally {await browser.close();}
