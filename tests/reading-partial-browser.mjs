// Local learner UI only. The fake connection exposes controlled reads, no grading or submission.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdir,writeFile,readFile} from 'node:fs/promises';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {serveDirectory} from './fixtures/static-ui-server.mjs';
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE?pathToFileURL(process.env.PLAYWRIGHT_MODULE).href:'playwright');
const out=process.env.READING_HISTORY_EVIDENCE;
for(const slug of ['green-roofs','the-desolenator'])for(const width of [1366,360]){
 test(slug+' '+width+' · chỉ dẫn tới lỗi đã xác minh khi còn phần chờ kiểm',async()=>{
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
   await page.addInitScript(({slug,content})=>{
    window.ReadingNativeUi={loaded:{content}};
    window.ReadingBackend={native:true,message:e=>e.message,open:async()=>{
     const green=slug==='green-roofs',feedback={},values={};
     const sample='Phần đã viết trong dữ liệu minh họa, không dùng để chấm.';
     const draft=green?window.GreenRoofsState.initialRecord('01').draft:{values,flags:[],annotations:[],note:''};
     for(const letter of green?'ABCDE':'CDEFG'){
      if(green)draft.notes[letter]=[sample,sample];
      for(const level of [1,2]){
       const id=letter+'.'+(green?'':'l')+level;
       values[id]=sample;
       feedback[id]={status:level===1&&letter==='C'?'needs_review':level===1&&letter==='D'?'incorrect':'correct',reason:'Phản hồi thử '+id};
      }
      if(!green){
       values[letter+'.heading']='i';
       feedback[letter+'.heading']={status:'correct',reason:'Tiêu đề hợp lệ'};
      }
     }
     if(green)for(const group of window.GreenRoofsLesson.groups){
      draft.picks[group.paragraph]=['A','B'];
      group.numbers.forEach((n,i)=>feedback['q'+n]={status:'correct',modelAnswer:i?'B':'A'});
     }
     const total=green?14:15;
     const item={id:'demo',number:1,readyAt:1,runNo:1,sentAt:1,submittedAt:1,receipt:'DEMO',outcome:'needs_review',
      partial:{checked:total-1,total,pending:1,review:1,canSubmit:false,final:false},answers:structuredClone(green?draft:values),feedback};
     const variant=location.hash.slice(1);
     if(variant){
      for(const f of Object.values(feedback))f.status='correct';
      const d=green?'D.1':'D.l1';
      if(variant==='onlyWaiting')feedback[d].status='needs_review';
      else{
       delete item.partial;
       item.outcome=variant==='closed'?'needs_review':'result';
       if(variant==='partlyRight')feedback[d].status='partial';
      }
     }
     return {session:{identity:{name:'Demo'}},client:{runNo:1},attempts:[item],draft,practice:{status:'accepted'}};
    }};
   },{slug,content});
   await page.goto(server.origin+'/reading-skills67/'+slug+'/next/');
   await page.waitForTimeout(380);
   const shot=async label=>{
    const rec=await page.evaluate(()=>({text:(document.querySelector('dialog[open]')||document.body).innerText.slice(0,600),
      card:document.querySelector('.demo-result-card[aria-hidden=false]')?.dataset.resultFor||document.querySelector('#feedback-heading')?.innerText,
      active:[...document.querySelectorAll('dialog[open] textarea')].filter(t=>!t.closest('[inert]')).map(t=>t.dataset.paragraph||t.dataset.repairId)}));
    records.push(rec);
    if(out){await mkdir(out,{recursive:true});await page.screenshot({path:out+'/'+slug+width+label+'.jpg'});}
    return rec;
   };
   await shot('entry');
   await page.getByRole('button',{name:'Xem phần cần sửa',exact:true}).click();
   await page.waitForTimeout(440);
   const result=await shot('repair');
   assert.ok(result.active.some(id=>id?.startsWith('D')),JSON.stringify(result));
   assert.equal(await page.getByRole('button',{name:'Nộp bản sửa',exact:true}).isDisabled(),true);
   assert.equal(await page.locator('[data-repair-id="C.l1"],[data-paragraph="C"][data-repair-note="0"]').count(),0);
   for(const variant of ['closed','correct','onlyWaiting','partlyRight']){
    await page.goto('about:blank');
    await page.goto(server.origin+'/reading-skills67/'+slug+'/next/#'+variant);
    await page.waitForTimeout(280);
    await shot(variant+'Entry');
    const button=page.getByRole('button',{name:/Xem phần cần sửa|Xem kết quả/});
    if(variant==='closed'){
     assert.equal(await button.count(),0);
     assert.equal(await page.locator('dialog[open] textarea').count(),0);
     continue;
    }
    assert.equal((await button.innerText()).trim(),variant==='partlyRight'?'Xem phần cần sửa':'Xem kết quả');
    await button.click();await page.waitForTimeout(450);
    const view=await shot(variant);
    if(variant==='partlyRight')assert.ok(view.active.some(id=>id?.startsWith('D')));
    else assert.equal(view.active.length,0);
    if(variant==='onlyWaiting')assert.match(view.card,/\bD\b/);
    if(variant==='correct')assert.match(view.text,/Tất cả các mục đều đúng/);
    assert.doesNotMatch(view.text,/Nén mẫu/);
   }
   assert.deepEqual(errors,[]);
  }finally{
   if(out){await mkdir(out,{recursive:true});await writeFile(out+'/'+slug+width+'.json',JSON.stringify({records,errors}));}
   await browser.close();await server.close();
  }
 });
}
