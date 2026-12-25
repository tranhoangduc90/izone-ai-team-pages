// Only synthetic inputs; every Chromium request is intercepted before navigation.
import {test,before,after} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
const {chromium}=await import(pathToFileURL(process.env.PLAYWRIGHT_MODULE).href);
const base='http://127.0.0.1';
const files=new Map();
for(const file of ['reading-skills67/practice-chain.js','reading-skills67/share-practice.js']){
 files.set('/'+file,await readFile(new URL('../'+file,import.meta.url),'utf8'));
}
const html='<!doctype html><meta charset="utf-8"><body><section class="share-practice"><a class="practice-open" href="#">Open</a>'+
 '<div><input id="practice-share"><button id="practice-check">Check</button></div><p id="practice-status"></p></section>'+
 '<script src="/reading-skills67/practice-chain.js"></script><script src="/reading-skills67/share-practice.js"></script></body>';
let browser;
before(async()=>{browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE});});
after(async()=>{await browser?.close();});
const link=n=>'https://chatgpt.com/share/11111111-2222-4333-8444-'+String(n).padStart(12,'0');
async function setup(t,slow=false){
 const page=await browser.newPage({serviceWorkers:'block'});
 const errors=[];
 t.after(async()=>{await page.close();assert.deepEqual(errors,[]);});
 page.setDefaultTimeout(3000);
 page.on('pageerror',err=>errors.push(err.message));
 await page.route('**/*',r=>{
  const {origin,pathname}=new URL(r.request().url());
  if(origin!==base||r.request().method()!=='GET')return r.abort();
  if(pathname==='/')return r.fulfill({body:html,contentType:'text/html'});
  if(files.has(pathname))return r.fulfill({body:files.get(pathname),contentType:'text/javascript'});
  return r.abort();
 });
 await page.goto(base);
 await page.evaluate(slow=>{
  window.calls=[];
  const drafts=new Map();window.setRemote=d=>drafts.set('first',d);
  window.bindAs=ownerId=>window.ReadingSharePractice.bind({
   content:{code:'qa',version:'qa',practice:true},
   client:{identity:{ownerId,courseId:'qa'},watchPractice:()=>()=>{},
    async savePractice(data){
     let draft=drafts.get(ownerId)??{links:[],saved:0,version:0};
     const action=data.draftAction||'check';
     calls.push({action,ownerId,data});
     if(action==='read'&&slow&&calls.length===1)return new Promise(resolve=>{window.release=value=>{drafts.set(ownerId,value);resolve({draft:value});};});
     if(action==='read')return {draft};
     if(action==='save')draft={links:data.links,saved:data.saved,version:draft.version+1};
     if(action==='resume'){
      draft={...draft,saved:draft.links.length,version:draft.version+1};
      drafts.set(ownerId,draft);
      if(window.deferResume)await new Promise(resolve=>{window.finishResume=resolve;});throw Error('lost receipt');
     }
     if(action==='check'&&window.pauseCheck)return new Promise(resolve=>{window.finish=()=>resolve({status:'accepted',url:data.url});});
     if(action==='save')drafts.set(ownerId,draft);
     return {draft};
    }}
  });
  bindAs('first');
 },slow);
 return page;
}
const intents=p=>p.evaluate(()=>calls.map(c=>c.action));
const press=p=>p.locator('#practice-check').evaluate(el=>el.click());
const release=p=>p.evaluate(url=>window.release({links:[url],saved:0,version:4}),link(1));
test('no check before draft status is known',async t=>{
 const p=await setup(t,true);
 await p.locator('#practice-share').evaluate((el,url)=>{if(!el.readOnly&&!el.disabled){el.value=url;el.dispatchEvent(new Event('input'));}},link(2));
 await press(p);
 assert.deepEqual(await intents(p),['read']);
});
test('a late initial read cannot replace an edit already accepted by the input',async t=>{
 const p=await setup(t,true);
 const field=p.locator('#practice-share');
 const editable=await field.isEditable();
 if(editable)await field.fill(link(2));
 await release(p);
 await p.waitForSelector('.chat-steps',{state:'attached'});
 if(editable)assert.equal(await field.inputValue(),link(2));
 assert.deepEqual(await intents(p),['read']);
});
test('lost resume response cannot authorize check or a second resume',async t=>{
 const p=await setup(t);
 await p.locator('.chat-steps .choices button').first().click();
 await p.locator('.chat-steps .rows input').fill(link(1));
 const create=p.getByRole('button',{name:'Tạo tin để luyện tiếp'});
 await create.click();
 await p.getByRole('button',{name:'Đọc lại bản đã lưu'}).waitFor();
 await press(p);
 await create.evaluate(el=>el.click());
 assert.deepEqual(await intents(p),['read','save','resume']);
});
test('new owner of the same DOM does not inherit a pending check',async t=>{
 const p=await setup(t);
 await p.locator('.chat-steps .choices button').last().click();
 await p.locator('.chat-steps .rows input').fill(link(1));
 await p.evaluate(()=>{window.pauseCheck=true;});
 await press(p);
 assert.deepEqual(await intents(p),['read','save','check']);
 await p.evaluate(()=>{bindAs('second');finish();});
 await p.locator('.chat-steps .choices button').last().click();
 await p.locator('.chat-steps .rows input').fill(link(2));
 assert.ok(await p.locator('#practice-check').isEnabled());
 assert.equal(await p.locator('#practice-share').inputValue(),link(2));
 assert.deepEqual(await intents(p),['read','save','check','read','save']);
});

for(const keep of [true,false])test('late read asks before choosing '+(keep?'pasted':'server')+' link',async t=>{
 const p=await setup(t,true);
 const field=p.locator('#practice-share');
 await field.fill(link(2));
 await release(p);
 const choose=p.getByRole('button',{name:keep?'Giữ bản đang nhập':'Dùng bản máy chủ'});
 await choose.waitFor({timeout:3000});
 await press(p);
 assert.deepEqual(await intents(p),['read']);
 assert.equal(await field.inputValue(),link(2));
 await choose.click();
 assert.equal(await field.inputValue(),link(keep?2:1));
 assert.deepEqual(await intents(p),keep?['read','save']:['read']);
 await press(p);
 assert.deepEqual(await intents(p),keep?['read','save','check']:['read','check']);
 assert.equal(await p.evaluate(()=>calls.at(-1).data.url),link(keep?2:1));
});
test('read back continuation receipt without creating another or checking old segment',async t=>{
 const p=await setup(t);
 await p.locator('.chat-steps .choices button').first().click();
 await p.locator('.chat-steps .rows input').fill(link(1));
 await p.getByRole('button',{name:'Tạo tin để luyện tiếp'}).click();
 await p.getByRole('button',{name:'Đọc lại bản đã lưu'}).click({timeout:3000});
 await press(p);
 assert.deepEqual(await intents(p),['read','save','resume','read']);
 const next=p.locator('.chat-steps .rows input');
 assert.equal(await next.inputValue(),'');
 await next.fill(link(2));
 await press(p);
 assert.deepEqual(await intents(p),['read','save','resume','read','save','check']);
 assert.deepEqual(await p.evaluate(()=>calls.at(-1).data.links),[link(1),link(2)]);
});

test('if readback differs, preserve local link until deliberate comparison',async t=>{
 const p=await setup(t);
 await p.locator('.chat-steps .choices button').first().click();
 await p.locator('.chat-steps .rows input').fill(link(1));
 await p.getByRole('button',{name:'Tạo tin để luyện tiếp'}).click();
 assert.match(await p.locator('.chat-steps [role=status]').innerText(),/Chưa xác nhận tạo tin/);
 await p.evaluate(url=>setRemote({version:3,links:[url],saved:0}),link(3));
 await p.getByRole('button',{name:'Đọc lại bản đã lưu'}).click();
 await press(p);
 assert.equal(await p.locator('#practice-share').inputValue(),link(1));
 assert.deepEqual(await intents(p),['read','save','resume','read']);
 await p.getByRole('button',{name:'Dùng bản máy chủ'}).click();
 assert.equal(await p.locator('#practice-share').inputValue(),link(3));
 assert.deepEqual(await intents(p),['read','save','resume','read']);
});
test('two segments read back as one ordered draft without prompting again',async t=>{
 const p=await setup(t,true);
 await p.evaluate(links=>window.release({version:1,links,saved:0}),[link(1),link(2)]);
 await p.locator('.chat-steps .choices button').first().click();
 await p.getByRole('button',{name:'Tạo tin để luyện tiếp'}).click();
 await p.getByRole('button',{name:'Đọc lại bản đã lưu'}).click();
 assert.equal(await p.getByRole('button',{name:'Dùng bản máy chủ'}).count(),0);
 assert.deepEqual(await intents(p),['read','resume','read']);
});
test('late error must not update obsolete continuation panel',async t=>{
 const p=await setup(t);
 await p.locator('.chat-steps .choices button').first().click();
 await p.locator('.chat-steps .rows input').fill(link(1));
 await p.evaluate(()=>{window.deferResume=true;window.previousPanel=document.querySelector('.chat-steps');});
 await p.getByRole('button',{name:'Tạo tin để luyện tiếp'}).click();
 await p.evaluate(()=>{bindAs('second');finishResume();});
 assert.equal(await p.evaluate(()=>previousPanel.textContent.includes('Chưa xác nhận tạo tin')),false);
 assert.equal(await p.locator('#practice-share').inputValue(),'');
 assert.deepEqual(await intents(p),['read','save','resume','read']);
});
