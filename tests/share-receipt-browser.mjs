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
  const drafts=new Map();
  window.bindAs=ownerId=>window.ReadingSharePractice.bind({
   content:{code:'qa',version:'qa',practice:true},
   client:{identity:{ownerId,courseId:'qa'},watchPractice:()=>()=>{},
    async savePractice(data){
     let draft=drafts.get(ownerId)??{links:[],saved:0,version:0};
     const action=data.draftAction||'check';
     calls.push({action,ownerId,data});
     if(action==='read'&&slow&&calls.length===1)return new Promise(resolve=>{window.release=value=>resolve({draft:value});});
     if(action==='read')return {draft};
     if(action==='save')draft={links:data.links,saved:data.saved,version:draft.version+1};
     if(action==='resume'){
      draft={...draft,saved:draft.links.length,version:draft.version+1};
      drafts.set(ownerId,draft);
      throw Error('lost receipt');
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
