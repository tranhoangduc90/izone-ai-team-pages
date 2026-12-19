// No real app or API. Count explicit lines independently of the caret measurement.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {pathToFileURL,fileURLToPath} from 'node:url';
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE?pathToFileURL(process.env.PLAYWRIGHT_MODULE).href:'playwright');

test('Writing · giữ dòng nhập khi bàn phím thu vùng nhìn',async()=>{
 const browser=await chromium.launch({channel:'chrome'});
 try{
  const page=await browser.newPage({viewport:{width:360,height:740}});
  await page.route('**/*',r=>r.abort());
  await page.setContent('<style>body{margin:0}textarea{font:16px/30px Arial;box-sizing:border-box;padding:10px;border:0;width:320px;height:var(--writing-window,480px)}</style><textarea class="writing-area"></textarea>');
  await page.addScriptTag({path:fileURLToPath(new URL('../shared/learner-field-view.js',import.meta.url))});
  const input=page.locator('textarea');
  const text=Array.from({length:35},(_,i)=>'Line '+String(i+1).padStart(2,'0')).join('\n');
  await input.fill(text);
  const waitForPaint=()=>page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve(true))))));
  await waitForPaint();
  await input.evaluate(e=>{window.edits=0;e.addEventListener('input',()=>window.edits++);});
  for(const [start,end,direction,index,initial] of [
    [110,110,'forward',13,0],[96,114,'forward',14,0],
    [40,72,'backward',5,280],[0,0,'forward',0,0],
    [text.length,text.length,'forward',34,590],[111,111,'forward',13,0]
  ]){
   await page.setViewportSize({width:360,height:740});
   await waitForPaint();
   await input.evaluate((e,[s,t,d,scroll])=>{e.setSelectionRange(s,t,d);e.scrollTop=scroll;},[start,end,direction,initial]);
   await waitForPaint();
   const state=()=>input.evaluate(e=>[e.selectionStart,e.selectionEnd,e.selectionDirection,e.value,e===document.activeElement,window.edits]);
   const initialState=await state();
   for(const height of [410,740]){
    await page.setViewportSize({width:360,height});
    await waitForPaint();
    const [scroll,h]=await input.evaluate(e=>[e.scrollTop,e.clientHeight]);
    const top=10+index*30-scroll;
    assert.ok(top>=0&&top+30<=h,JSON.stringify({start,end,index,height,top,h}));
    assert.deepEqual(await state(),initialState);
   }
  }
  assert.equal(await page.locator('body > div').count(),0);
 }finally{await browser.close();}
});
