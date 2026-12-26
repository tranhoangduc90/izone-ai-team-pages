// Input: actual annotation script/styles; two synthetic learner/attempt scopes.
// Checks: focus, keyboard tools, note text/ranges, deletion and scope isolation.
// Output: per-case JSON and a nonzero exit on failure; no real API or learner data.
import fs from 'node:fs/promises';import assert from 'node:assert/strict';
import {fileURLToPath,pathToFileURL} from 'node:url';import {resolve} from 'node:path';
import {serveDirectory} from './fixtures/static-ui-server.mjs';
const {chromium}=await import(pathToFileURL(process.env.PLAYWRIGHT_MODULE).href);
const root=process.env.SOURCE_ROOT||resolve(fileURLToPath(new URL('../',import.meta.url))),out=process.env.NOTES_EVIDENCE_DIR||resolve(root,'output/playwright/practice-notes');await fs.mkdir(out,{recursive:true});
const site=await serveDirectory(root),browser=await chromium.launch({channel:process.env.PLAYWRIGHT_CHANNEL||'chrome',headless:true}),records=[];
const configs=[{name:'reading',script:'shared/annotations/reading.js',product:'practice'},{name:'listening',script:'listening-practice/annotations.js',product:'practice'},{name:'materials',script:'shared/annotations/reading.js',product:'materials'}];
try{for(const config of configs)for(const width of[1440,390,320]){
 const ctx=await browser.newContext({viewport:{width,height:900}}),page=await ctx.newPage();page.setDefaultTimeout(8000);const errors=[];page.on('pageerror',e=>errors.push(e.message));
 const html=`<!doctype html><html data-izone-theme="master170" lang="vi"><head><meta charset="utf-8"><link rel="stylesheet" href="/reading-practice/styles.css"><link rel="stylesheet" href="/reading-practice/term-style/computer-based.css">${config.product==='practice'?'<link rel="stylesheet" href="/reading-practice/term-style/skin.css">':'<link rel="stylesheet" href="/reading-skills67/prototype.css">'}<link rel="stylesheet" href="/shared/master170/theme.css"><link rel="stylesheet" href="/shared/master170/${config.product==='practice'?'practice':'materials'}.css"><style>#app{margin:80px 16px;padding:16px;max-width:900px}.cbt-reading-passage,.cbt-reading-questions{padding:16px;min-height:80px}#context-target{margin:8px}</style></head><body class="${config.product==='practice'?'design67':'reading-skills'}" data-m170-product="${config.product}"><button id="context-target">Màn hiện tại</button><main id="app"><button data-action="notes">Notes</button><article class="cbt-reading-passage" data-annotation-root-key="fixture-passage" data-question-numbers="26"><p>The original passage has Vietnamese words: ghi chú rõ nghĩa, with unchanged punctuation and offsets.</p></article><article class="cbt-reading-questions" data-annotation-root-key="fixture-question" data-question-number="26"><p>Question26 asks about the original source and its unchanged meaning.</p></article><aside id="notes-panel" hidden><div class="homework-notes"></div></aside></main><script>window.fixtureOwner='A';window.fixtureWritable=true;window.fixtureAttempts={A:{id:'attempt-A',annotations:[]},B:{id:'attempt-B',annotations:[]}};window.fixtureSaves=[];window.ReadingInteractionBridge={current:()=>fixtureAttempts[fixtureOwner],scope:()=>fixtureOwner+':'+fixtureAttempts[fixtureOwner].id,writable:()=>fixtureWritable,save:()=>{fixtureSaves.push(structuredClone({owner:fixtureOwner,attempt:fixtureAttempts[fixtureOwner]}));return window.fixtureSaveOk!==false;},showPane:()=>{},closeGeneralNotes:()=>{document.querySelector('#notes-panel').hidden=true;}};</script><script defer src="/${config.script}"></script></body></html>`;
 await ctx.route('**/*',async r=>{const u=new URL(r.request().url());if(u.origin!==site.origin)return r.abort();if(u.pathname==='/notes-component')return r.fulfill({contentType:'text/html',body:html});const rel=u.pathname==='/shared/annotations/reading.js'?'reading-practice/annotations.js':u.pathname.slice(1);if(process.env.NOTES_BEFORE_DIR&&['reading-practice/annotations.js','listening-practice/annotations.js','shared/master170/practice.css','shared/master170/materials.css'].includes(rel))return r.fulfill({contentType:rel.endsWith('.js')?'text/javascript':'text/css',body:await fs.readFile(resolve(process.env.NOTES_BEFORE_DIR,rel))});return r.continue();});
 await page.goto(site.origin+'/notes-component');await page.waitForFunction(()=>window.ReadingAnnotations);
 const check=async(name,fn)=>{try{const detail=await fn();records.push({product:config.name,width,case:name,outcome:'passed',detail});}catch(e){records.push({product:config.name,width,case:name,outcome:'failed',error:e.message});}};
 const select=async()=>{await page.locator('.cbt-reading-passage p').evaluate(e=>{const t=e.firstChild,r=document.createRange();r.setStart(t,4);r.setEnd(t,24);getSelection().removeAllRanges();getSelection().addRange(r);document.dispatchEvent(new Event('selectionchange'));});await page.locator('.cbt-annotation-toolbar').waitFor({state:'visible'});};
 const openNote=async()=>{const mark=page.locator('mark.is-note').first();await mark.focus();await page.keyboard.press('Enter');await page.locator('.cbt-annotation-toolbar').getByRole('button',{name:'Open Note',exact:true}).click();await page.locator('.cbt-note-editor').waitFor({state:'visible'});};
 await select();await page.locator('.cbt-annotation-toolbar').getByRole('button',{name:'Note',exact:true}).click();await page.locator('.cbt-note-editor').fill('Ghi chú riêng A · không gắn sang học viên B.');
 const initial=await page.evaluate(()=>structuredClone(fixtureAttempts.A.annotations[0]));
 await check('note-content-range-and-namespace',async()=>{assert.equal(initial.start,4);assert.equal(initial.end,24);assert.equal(initial.quote,'original passage has');assert.equal(initial.skill,'reading');assert.match(initial.note,/Ghi chú riêng A/);return initial;});
 await check('master-note-styles',async()=>{const styles=await page.evaluate(()=>{const selectors=['.cbt-note-editor','.cbt-note-back','.cbt-note-delete','.cbt-linked-note-panel footer span'];return Object.fromEntries(selectors.map(sel=>{const e=document.querySelector(sel),s=getComputedStyle(e);return[sel,{font:s.fontFamily,size:s.fontSize,color:s.color,bg:s.backgroundColor}];}));});assert.equal(styles['.cbt-note-editor'].size,'18px');assert.equal(styles['.cbt-note-back'].size,'16px');assert.equal(styles['.cbt-linked-note-panel footer span'].size,'14px');return styles;});
 await check('oversize-note-retains-text-and-previous-save',async()=>{
   const editor=page.locator('.cbt-note-editor'),status=page.locator('#linked-notes-panel footer span');
   const writes=await page.evaluate(()=>fixtureSaves.length);
   const value='x'.repeat(3999)+'XY';
   await editor.fill(value);
   await page.evaluate(()=>{
     for(const status of ['saving','error','saved']){
       window.ReadingServerClient={state:{status}};
       window.dispatchEvent(new Event('reading67:server-state'));
     }
     delete window.ReadingServerClient;
   });
   assert.equal(await editor.inputValue(),value);
   assert.equal(await editor.evaluate(el=>el===document.activeElement&&el.selectionStart===4001),true);
   assert.match(await status.innerText(),/Chưa lưu.*4\.000/);
   assert.equal(await page.evaluate(()=>fixtureSaves.length),writes);
   assert.deepEqual(await page.evaluate(()=>fixtureAttempts.A.annotations[0]),initial);
   await page.keyboard.press('Escape');await openNote();
   assert.equal(await editor.inputValue(),value);
   await editor.fill(value.slice(0,-1));
   assert.equal(await editor.getAttribute('aria-invalid'),null);
   assert.equal(await page.evaluate(()=>fixtureAttempts.A.annotations[0].note),value.slice(0,-1));
   assert.equal(await page.evaluate(()=>fixtureSaves.length),writes+1);
   await editor.fill(initial.note);
 });
 await page.evaluate(()=>fixtureSaveOk=false);await page.locator('.cbt-note-editor').fill('Nháp đang giữ khi lưu thất bại.');
 await check('failed-local-save-is-not-labelled-saved',async()=>{const status=page.locator('#linked-notes-panel footer span');assert.equal(await status.getAttribute('data-state'),'error');assert.doesNotMatch(await status.innerText(),/Đã tự lưu/);assert.equal(await page.locator('.cbt-note-editor').inputValue(),'Nháp đang giữ khi lưu thất bại.');});
 await page.evaluate(()=>fixtureSaveOk=true);await page.locator('.cbt-note-editor').fill(initial.note);
 await page.keyboard.press('Escape');
 await check('escape-restores-note-context',async()=>{assert.equal(await page.locator('#linked-notes-panel').isVisible(),false);assert.equal(await page.locator('mark.is-note').first().evaluate(e=>e===document.activeElement),true);});
 const mark=page.locator('mark.is-note').first();await mark.focus();await page.keyboard.press('Enter');
 await check('keyboard-opens-and-focuses-toolbar',async()=>{assert.equal(await page.locator('.cbt-annotation-toolbar').evaluate(e=>e.contains(document.activeElement)),true);assert.equal(await mark.getAttribute('role'),'button');});
 await page.locator('.cbt-annotation-toolbar').getByRole('button',{name:'Open Note',exact:true}).click();
 await page.locator('.cbt-note-back').click();
 await check('back-to-list-keeps-keyboard-focus',async()=>{assert.equal(await page.locator('#linked-notes-panel .cbt-note-list-item').first().evaluate(e=>e===document.activeElement),true);});
 await page.locator('#linked-notes-panel .cbt-note-list-item').first().click();assert.equal(await page.locator('.cbt-note-editor').inputValue(),initial.note);
 await page.locator('#linked-notes-panel .cbt-note-close').click();
 await check('x-restores-note-context',async()=>{assert.equal(await page.locator('mark.is-note').first().evaluate(e=>e===document.activeElement),true);assert.deepEqual(await page.evaluate(()=>fixtureAttempts.A.annotations[0]),initial);});
 await openNote();await page.locator('.cbt-note-delete').click();
 await check('delete-keeps-logical-focus-and-empty-state',async()=>{assert.equal(await page.locator('mark.is-note').count(),0);assert.equal(await page.evaluate(()=>fixtureAttempts.A.annotations.length),0);assert.equal(await page.evaluate(()=>document.activeElement===document.body),false);});
 await select();await page.locator('.cbt-annotation-toolbar').getByRole('button',{name:'Note',exact:true}).click();await page.locator('.cbt-note-editor').fill('Nội dung A trước đổi phạm vi.');
 const savedA=await page.evaluate(()=>structuredClone(fixtureAttempts.A));
 await page.locator('#context-target').focus();await page.evaluate(()=>{fixtureOwner='B';ReadingAnnotations.install();});
 await check('scope-switch-closes-without-stealing-focus-or-data',async()=>{assert.equal(await page.locator('#linked-notes-panel').isVisible(),false);assert.deepEqual(await page.evaluate(()=>fixtureAttempts.A),savedA);assert.equal(await page.evaluate(()=>fixtureAttempts.B.annotations.length),0);assert.equal(await page.locator('#context-target').evaluate(e=>e===document.activeElement),true);assert.equal(await page.evaluate(()=>fixtureSaves.some(s=>s.owner==='B')),false);});
 await select();await page.locator('.cbt-annotation-toolbar').getByRole('button',{name:'Note',exact:true}).click();await page.locator('.cbt-note-editor').fill('Ghi chú B đúng lượt riêng.');const savedB=await page.evaluate(()=>structuredClone(fixtureAttempts.B));
 await page.locator('#context-target').focus();await page.evaluate(()=>{fixtureWritable=false;ReadingAnnotations.install();});
 await check('readonly-closes-without-mutating-data-or-focus',async()=>{assert.equal(await page.locator('#linked-notes-panel').isVisible(),false);assert.deepEqual(await page.evaluate(()=>fixtureAttempts.B),savedB);assert.deepEqual(await page.evaluate(()=>fixtureAttempts.A),savedA);assert.equal(await page.locator('#context-target').evaluate(e=>e===document.activeElement),true);});
 if(config.name==='materials')await check('queued-materials-note-opens-and-tracks-server-ack',async()=>{
   await page.evaluate(()=>{fixtureAttempts.C={id:'attempt-C',annotations:[]};fixtureOwner='C';fixtureWritable=true;fixtureSaveOk=false;window.ReadingServerClient={state:{status:'dirty'}};ReadingAnnotations.install();});
   await select();await page.locator('.cbt-annotation-toolbar').getByRole('button',{name:'Note',exact:true}).click();
   assert.equal(await page.locator('#linked-notes-panel').isVisible(),true);await page.locator('.cbt-note-editor').fill('Nháp C đang đợi xác nhận máy chủ.');
   const status=page.locator('#linked-notes-panel [role=status]');assert.equal(await status.getAttribute('data-state'),'pending');
   await page.evaluate(()=>{ReadingServerClient.state.status='error';dispatchEvent(new CustomEvent('reading67:server-state'));});assert.equal(await status.getAttribute('data-state'),'error');assert.equal(await page.locator('.cbt-note-editor').inputValue(),'Nháp C đang đợi xác nhận máy chủ.');
   await page.evaluate(()=>{ReadingServerClient.state.status='saved';dispatchEvent(new CustomEvent('reading67:server-state'));});assert.equal(await status.getAttribute('data-state'),'neutral');assert.match(await status.innerText(),/Đã lưu ghi chú trên máy chủ/);
   assert.deepEqual(await page.evaluate(()=>fixtureAttempts.A),savedA);assert.deepEqual(await page.evaluate(()=>fixtureAttempts.B),savedB);
 });
 assert.deepEqual(errors,[]);await ctx.unrouteAll({behavior:'wait'});await ctx.close();
}}
finally{await browser.close();await site.close();await fs.writeFile(out+'/results.json',JSON.stringify({outcome:records.some(r=>r.outcome==='failed')?'failed':'passed',records,externalWrites:0,scope:'Actual annotation scripts/styles in isolated two-scope scaffold; real app/API/SQL readback is a separate integration check.'},null,2));}
console.log(JSON.stringify({cases:records.length,passed:records.filter(r=>r.outcome==='passed').length,failed:records.filter(r=>r.outcome==='failed').length}));if(records.some(r=>r.outcome==='failed'))process.exitCode=1;
