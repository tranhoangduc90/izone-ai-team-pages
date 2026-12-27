// Public lesson views with a synthetic draft service. No student account or remote requests.
import {readFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
const {chromium}=await import(pathToFileURL(process.env.PLAYWRIGHT_MODULE).href);
const base='http://127.0.0.1:18298';
const entries={
 reading:'/reading-skills67/the-desolenator/',
 ...Object.fromEntries([4,6,8].map(n=>['lesson'+n,'/writing-handouts/lesson'+n+'/'])),
 practice01:'/homework-writing/practice01-worksheet/',
 practice02:'/homework-writing/practice01-worksheet/'
};
async function mount(name){
 const worksheet=name.startsWith('practice');
 const reading=name==='reading';
 let draft={version:0,links:[],saved:0};
 window.calls=[];
 async function savePractice(data){
  calls.push(data.draftAction);
  if(data.draftAction==='save')draft={version:draft.version+1,links:data.links,saved:data.saved};
  if(data.draftAction==='resume')draft={...draft,saved:draft.links.length,version:draft.version+1};
  return {draft,message:'test',recap:'test'};
 }
 const client={identity:{ownerId:'demo',courseId:'demo'},ref:'demo',practice:async()=>({status:'not_started'}),savePractice};
 if(worksheet){
  await window.mountQ51Worksheet({stage:'ideas',initial:{roundOne:{attemptId:'demo'},session:{
   activity:name+'-ideas',ref:'demo',steps:{},responses:{},practice:{status:'not_started',url:''}}},
   request:async(path,data)=>path==='ideas/share'?savePractice(data):{}});
 }else if(reading){
  const content={code:'demo',version:'1',title:'The Desolenator',practice:{title:'Matching Headings',url:'https://example.org/demo'},questions:[],paragraphs:[],headings:[],examples:{}};
  document.body.innerHTML=window.ReadingHeadingsRenderer.shell(content,{state:{status:'draft'},writable:true,mobilePane:'passage'});
  window.ReadingSharePractice.bind({content,client});
 }else{
  const {mountLesson4Practice}=await import('/writing-handouts/shared/lesson4-practice.mjs');
  mountLesson4Practice(document.querySelector('#workspace'),client,name);
 }
}
async function respond(url){
 const {pathname,searchParams}=new URL(url);
 if(pathname.endsWith('/')){
  const source=await readFile(new URL('..'+pathname+'index.html',import.meta.url),'utf8');
  const scripts=Array.from(source.matchAll(/<script[^>]+src="([^"]+)"/g),m=>m[1])
   .filter(s=>/(steps|practice-chain|share-practice|headings-renderer|worksheet)\.js\?/.test(s));
  assert.ok(scripts.some(s=>s.includes('steps.js?reopen=1')));
  const styles=source.match(/<link[^>]+stylesheet[^>]+>/gi)||[];
  const body=source.match(/<body[^>]*>/i)[0];
  const name=searchParams.get('demo');
  assert.equal(entries[name],pathname);
  return {contentType:'text/html',body:'<!doctype html><meta charset="utf-8">'+styles.join('')+body+
   '<main id="app"></main><p id="status"></p><main id="workspace"><div class="layout"><h1 class="page-title">Writing</h1></div></main>'+
   scripts.map(src=>'<script src="'+src+'"></script>').join('')+
   '<script type="module">await ('+mount.toString()+')('+JSON.stringify(name)+')</script>'};
 }
 const contentType=pathname.endsWith('.css')?'text/css':'text/javascript';
 if(!/^\/(shared|homework-writing|reading-skills67|writing-handouts)\/[\w./-]+\.(css|m?js)$/.test(pathname))return {status:404};
 return {contentType,body:await readFile(new URL('..'+pathname,import.meta.url),'utf8')};
}
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE});
try{
 for(const [name,path] of Object.entries(entries)){
  for(const [width,height] of [[390,844],[1366,768]]){
   const ctx=await browser.newContext({viewport:{width,height},serviceWorkers:'block'});
   try{
    await ctx.route('**/*',async r=>{
     const url=r.request().url();
     if(new URL(url).origin!==base)return r.fulfill({body:'demo'});
     await r.fulfill(await respond(url).catch(()=>({status:404})));
    });
    const page=await ctx.newPage();
    page.setDefaultTimeout(5000);
    const errors=[];
    page.on('pageerror',e=>{errors.push(e.message);console.error(e.message);});
    await page.goto(base+path+'?demo='+name);
    const open=page.locator('.practice-open');
    await open.waitFor();
    const href=await open.getAttribute('href');
    assert.ok(href.startsWith('https://'));
    const done=page.locator('.choices button').last();
    await done.click();
    const field=page.locator('.rows input').first();
    await field.waitFor();
    assert.equal(await field.evaluate(e=>e.previousElementSibling.href),href);
    assert.match(await open.innerText(),/Mở lại bài luyện/);
    const a=await open.boundingBox(),b=await field.boundingBox();
    assert.ok(a.y>=0&&a.y+a.height<=b.y+1&&b.y+b.height<=height,JSON.stringify({name,a,b}));
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    if(process.env.SHOTS)await page.screenshot({path:name+'-'+width+'.png'});
    const link='https://chatgpt.com/share/00000000-0000-4000-8000-000000000123';
    await field.fill(link);
    assert.ok(await field.evaluate(e=>e===document.activeElement));
    const [tab]=await Promise.all([page.waitForEvent('popup'),open.click()]);
    await tab.waitForURL(href);
    await tab.close();await page.bringToFront();
    assert.equal(await field.inputValue(),link);
    await page.locator('.choices button').first().click();
    await page.getByText('Tạo tin để luyện tiếp',{exact:true}).click();
    await done.click();
    await field.waitFor();
    assert.equal(await field.evaluate(e=>e.previousElementSibling.href),href);
    assert.equal(await page.locator('.rows .l4-saved a').first().getAttribute('href'),link);
    assert.deepEqual(await page.evaluate(()=>window.calls),['read','save','resume']);
    assert.deepEqual(errors,[]);
    console.log('PASS',name,width);
   }finally{await ctx.close();}
  }
 }
}finally{await browser.close();}
