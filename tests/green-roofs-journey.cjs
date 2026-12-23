const {chromium}=require('playwright'),assert=require('node:assert/strict');
const {content}=require('../homework-demo/data/67-reading-green-roofs.json');
const feedback=process.env.MCQ_RELEASED_FIXTURE ? require(process.env.MCQ_RELEASED_FIXTURE) :
 Object.fromEntries([10,11,12,13].map((n,i)=>['l4.mcq.q'+n+'.answer',{
 status:'incorrect', modelAnswer:i%2?'B':'A',
 ...(i%2?{}:{choiceDetails:Array.from({length:n===10?20:22},(_,j)=>'Test '+n+' '+j+' <b> & '+ 'abc '.repeat(24))})
 }]));
function fixture(content){
 window.ReadingNativeUi={loaded:{content}};
 window.writes=0;
 window.mockBackend={native:true,message:String,open:async()=>({
 session:{identity:{name:'Test'}},attempts:[],practice:{status:'accepted'},
 draft:{values:{},flags:[],annotations:[],note:'',notes:Object.fromEntries([...'ABCDE'].map(id=>[id,['','']])),picks:{C:[],E:[]}},
 save(){},flush(){},submit:async function(){
 window.writes++;
 const feedback=Object.fromEntries(Object.entries(window.ReadingBackendConfig.mappings).map(([k,v])=>[k,window.released[v]||{status:'correct'}]));
 return {id:'1',receipt:'1',number:1,sentAt:Date.now(),readyAt:Date.now(),outcome:'result',answers:this.draft,feedback};
 }})};
}
(async()=>{
 const {serveDirectory}=await import('./fixtures/static-ui-server.mjs');
 const site=await serveDirectory(process.cwd()),b=await chromium.launch({channel:'msedge'});
 try{for(const width of [1366,390,320]){
 const p=await b.newPage({viewport:{width,height:width===320?568:width===390?844:768},hasTouch:width<900});p.setDefaultTimeout(3500);
 const errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.addInitScript(fixture,content);
 await p.route('**/*',r=>!r.request().url().startsWith(site.origin+'/')?r.abort():r.request().url().includes('/reading-backend.js')?r.fulfill({contentType:'text/javascript',body:'window.ReadingBackend=window.mockBackend'}):r.continue());
 const el=s=>p.locator(s),click=name=>p.getByRole('button',{name,exact:true}).click();
 try{
 await p.goto(site.origin+'/reading-skills67/green-roofs/next/');
 if(width<900)await el('[data-action=pane][data-value=work]').click();
 const fill=async()=>{await el('#level-1').fill('a'.repeat(20));await el('#level-2').fill('b'.repeat(20))};
 for(const id of ['C','E']){
 await el('.step-tab[data-value='+id+'][aria-pressed=true]').waitFor();
 await fill();await el('[data-action=show-options]').click();
 const next=el('#next-actions button');
 assert(!await next.isVisible());
 await el('[data-option=A]').click();assert(!await next.isVisible());
 await el('[data-option=B]').click();await next.waitFor();
 await el('[data-option=B]').click();assert(!await next.isVisible());
 await el('[data-option=D]').press('Space');
 await el('[data-option=E]').click();assert(!await el('[data-option=E]').isChecked());
 assert.equal(await el('[data-option]:checked').count(),2);
 assert.equal(await next.innerText(),id==='C'?'Sang câu 12–13':'Câu tiếp theo →');
 assert.notEqual(await next.evaluate(n=>getComputedStyle(n).backgroundColor),'rgb(255, 255, 255)');
 await next.press("Enter");
 }
 for(const id of ['A','B','D']){
 await el('.step-tab[data-value='+id+'][aria-pressed=true]').waitFor();
 const next=el('.work-card [data-action=advance]');
 assert(!await next.isVisible());
 const pos=await el('#active-heading').boundingBox();assert(pos.y>=0 && pos.y<450);
 await el('#level-1').fill('a'.repeat(20));
 if(id==='B')assert(await el('#submit').isDisabled());
 await el('#level-2').fill('b'.repeat(19));assert(!await next.isVisible());
 if(id==='B')assert(!await el('#submit').isDisabled());
 await fill();await next.waitFor();
 await el('#level-2').fill('b'.repeat(21));await el('#level-1').fill('a'.repeat(21));assert(await next.isVisible());
 await el('#level-1').fill('a'.repeat(19)+'  ');assert(!await next.isVisible());
 await el('#level-1').fill('a'.repeat(20));
 assert.equal(await next.innerText(),id==='D'?'Rà soát bài':'Câu tiếp theo →');
 if(id==='D')assert(!await el('#submit').isDisabled());
 await next.click();
 }
 await el('dialog[open]').waitFor();assert.equal(await p.evaluate(()=>window.writes),0);
 await click('Đóng');assert.equal(await el('.choice-detail').count(),0);
 await el('#submit').click();await p.evaluate(f=>window.released=f,feedback);await click('Xác nhận nộp');
 const check=async i=>{
 const details=el('dialog[open] .choice-detail');
 await details.first().waitFor();
 assert.ok(JSON.stringify(await details.allTextContents())===JSON.stringify(feedback['l4.mcq.q'+i+'.answer'].choiceDetails),'verbatim match');
 await details.last().scrollIntoViewIfNeeded();
 assert(await details.evaluateAll(nodes=>nodes.every(n=>n.scrollWidth<=n.clientWidth+1)));
 };
 await check(10);await el('[data-action=feedback-step][data-value="1"]').click();await check(12);for(let i=0;i<3;i++)await el('[data-action=feedback-step][data-value="1"]').click();
 await click('Đóng');await click('Xem lại kết quả');await check(10);
 assert.equal(await p.evaluate(()=>window.writes),1);assert.deepEqual(errors,[]);
 console.log(width,'PASS');
 }catch(e){console.log(width, errors);throw e}finally{await p.close()}
 }}finally{await b.close();await site.close()}
})();
