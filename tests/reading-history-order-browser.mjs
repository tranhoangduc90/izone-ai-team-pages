// Local learner UI only. The fake connection exposes controlled reads, no grading or submission.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdir,writeFile,readFile} from 'node:fs/promises';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {serveDirectory} from './fixtures/static-ui-server.mjs';
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE?pathToFileURL(process.env.PLAYWRIGHT_MODULE).href:'playwright');
const out=process.env.READING_HISTORY_EVIDENCE;
for(const slug of ['green-roofs','the-desolenator'])for(const width of [1366,360]){
 test(slug+' '+width+' · giữ lượt đang xem khi phản hồi cũ đến muộn',async()=>{
  const server=await serveDirectory(fileURLToPath(new URL('../',import.meta.url)));
  const browser=await chromium.launch({channel:'chrome'});
  const page=await browser.newPage({viewport:{width,height:width===360?740:768},serviceWorkers:'block'});
  const errors=[],records=[];
  page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(3500);
  try{
   await page.route('**/*',route=>{
    const u=new URL(route.request().url());
    if(u.origin!==server.origin||route.request().method()!=='GET')return route.abort();
    if(u.pathname.endsWith('/reading-backend.js'))return route.fulfill({contentType:'text/javascript',body:''});
    return route.continue();
   });
   const {content}=JSON.parse(await readFile(new URL('../homework-demo/data/67-reading-'+slug+'.json',import.meta.url),'utf8'));
   await page.addInitScript(content=>{
    window.ReadingNativeUi={loaded:{content}};
    const attempts=[1,2,3].map(number=>({number,id:String(number),receipt:'DEMO-'+number,runNo:1,
      submittedAt:1700000000000,sentAt:1700000000000+number*1000,readyAt:1700000000000,lazy:true,outcome:'failed'}));
    window.pendingReads={};
    window.ReadingBackend={native:true,message:()=> 'Lỗi đọc mẫu',
     open:async()=>({session:{identity:{name:'Demo'}},client:{runNo:2},attempts,
      draft:{values:{},flags:[],annotations:[],note:''},practice:{status:'accepted'},
      readAttempt:(id,n)=>new Promise((resolve,reject)=>{
       window.pendingReads[n]=fail=>{delete window.pendingReads[n];if(fail)reject(new Error('offline'));else resolve({...attempts[n-1],lazy:false})};
      })})};
   },content);
   await page.goto(server.origin+'/reading-skills67/'+slug+'/next/');
   const shot=async label=>{
    await page.waitForTimeout(180);
    const state=await page.evaluate(()=>({dialog:document.querySelector('dialog[open]')?.innerText||'',active:document.activeElement.id,overflow:document.documentElement.scrollWidth-innerWidth}));
    records.push({label,...state});
    if(out){await mkdir(out,{recursive:true});await page.screenshot({path:out+'/'+slug+width+label+'.jpg'});}
    return state.dialog;
   };
   const button=n=>page.getByRole('button',{name:new RegExp('^(Xem|Mở) lượt '+n+'$')});
   const history=async()=>{
    if(width===360){
     await page.getByRole('button',{name:'Thêm công cụ'}).click();
     await page.locator('dialog[open]').getByRole('button',{name:/Lịch sử/}).first().click();
    }else await page.locator('[data-action=history]:visible').first().click();
   };
   await history();await shot('history');
   await button(1).click();assert.match(await shot('pending'),/Đang mở lượt 1/);
   await button(2).click();
   const reply=async(n,fail=false)=>page.evaluate(([n,fail])=>window.pendingReads[n](fail),[n,fail]);
   await reply(2);const selected=await shot('selected');
   assert.match(selected,/Lượt 2|DEMO-2/);
   await reply(1);assert.equal(await shot('late'),selected);
   await page.getByRole('button',{name:'Về lịch sử'}).click();
   await button(3).click();await page.getByRole('button',{name:'Đóng',exact:true}).click();
   await reply(3,true);assert.equal(await shot('closed'),'');
   await history();await button(1).click();await button(2).click();
   await reply(1,true);assert.equal(await shot('staleError'),selected);
   await page.getByRole('button',{name:'Về lịch sử'}).click();
   await button(3).click();await reply(3,true);assert.match(await shot('failed'),/Chưa tải được lượt này/);
   await page.getByRole('button',{name:'Về lịch sử'}).click();
   await button(3).click();await reply(3);assert.match(await shot('retry'),/Lượt 3|DEMO-3/);
   assert.deepEqual(errors,[]);
  }finally{
   if(out){await mkdir(out,{recursive:true});await writeFile(out+'/'+slug+width+'.json',JSON.stringify({records,errors}));}
   await browser.close();await server.close();
  }
 });
}
