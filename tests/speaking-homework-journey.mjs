import { lessons } from './fixtures/speaking-journey-lessons.mjs';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
const {chromium}=await import(pathToFileURL(process.env.PLAYWRIGHT_MODULE).href);

// Trang và handler thật với API giả. Kiểm thứ tự, hướng dẫn, giữ nháp, receipt
// và hai cách tiếp nhận; không đọc hội thoại hoặc ghi hệ thống bên ngoài.
const root=fileURLToPath(new URL('../',import.meta.url));
const out=process.env.SPEAKING_EVIDENCE_DIR;assert.ok(out);await mkdir(out,{recursive:true});
const ref='70000000-0000-4000-8000-000000000001';
const exercises=[1,2,3].map(n=>({exercise_id:`exercise-${n}`,title:'Bài mẫu '+n,exercise_url:'https://example.invalid/'+n,recommendation_count:4-n,practice_count:n}));
const server=createServer(async(req,res)=>{try{
  const url=new URL(req.url,'http://localhost');const path=resolve(root,'.'+url.pathname);
  if(!path.startsWith(root))throw Error('Outside root');
  const content=await readFile(path);
  res.writeHead(200,{'Content-Type':({'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.woff2':'font/woff2','.png':'image/png'})[extname(path)]||'application/octet-stream'});res.end(content);
}catch{res.writeHead(404);res.end();}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const origin='http://127.0.0.1:'+server.address().port;
const browser=await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROME_EXECUTABLE||'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',headless:true});
const results=[];const share=n=>'https://chatgpt.com/share/'+String(n).padStart(32,'0');
try{
for(const lesson of lessons.filter(l=>!process.env.SPEAKING_LESSON_FILTER||process.env.SPEAKING_LESSON_FILTER.split(',').includes(String(l.n))))for(const width of [390,768,1440]){
  const context=await browser.newContext({viewport:{width,height:1000}}),page=await context.newPage();
  page.setDefaultTimeout(15000);
  console.log(`Speaking journey: Lesson ${lesson.n}, ${width}px`);
  async function checkIdentity(){
    await page.waitForFunction(()=>document.activeElement?.matches('#identity-confirmed'));
    const identity=await page.locator('#identity-confirmed').innerText();
    assert.match(identity,/Học viên mẫu/);assert.match(identity,/LOPMAU/);
  }
  const errors=[],requests=[],drafts=new Map();page.on('console',m=>{if(m.type()==='error')console.error(m.text());});let links=[],practice=[],submitted=false;
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('https://ducizone.ddns.net/mapping-api/api/student-identity/resolve', route => route.fulfill({json:{ok:true,status:'unique',identity:{authority:'erp-contact',id:'12345'},aliases:[{classId:'111',classCode:'LOPMAU',studentRef:ref,studentName:'Học viên mẫu'}]}}));
  await page.route('https://ducizone.ddns.net/mapping-api/api/speaking-homework*/**',async route=>{
    const url=new URL(route.request().url()),path=url.pathname.split(/speaking-homework(?:-independent)?/)[1];
    const body=route.request().postDataJSON()||{};requests.push({path,body,url:url.pathname});
    const assignment={assignmentCode:lesson.code,classCode:'LOPMAU',assignmentStatus:'open',title:'Bài mẫu',parts:lesson.parts.map((p,i)=>({part_key:p,min_questions:lesson.mins[i]})),requiredPracticeCount:lesson.practice,doctorEnabled:lesson.n!==3,students:[{student_ref:ref,name:'Học viên mẫu'}]};
    let data;
    if(path==='/classes')data={classes:[{classCode:'LOPMAU',ready:true,assignmentStatus:'open'}]};
    else if(path==='/assignment/roster')data={assignment};
    else if(path==='/identity/resolve')data={status:'unique',classCode:'LOPMAU'};
    else if(path==='/session/start-selected')data={session:{accessToken:'fixture-token-'.padEnd(48,'x'),studentRef:ref,classCode:'LOPMAU',workUnitId:'fixture-'+lesson.n,documentId:''}};
    else if(path==='/drafts'){
      assert.ok(body.slot);
      data=drafts.get(body.slot) ?? {version:0,links:[],saved:0};
      if('links' in body){
        assert.equal(body.version,data.version);
        data={version:data.version+1,links:body.links,saved:body.saved};
        drafts.set(body.slot,data);
      }
    }
    else if(path==='/open')data={links,practiceLinks:practice,status:submitted?'submitted':'open',receipt:submitted?{id:'BIEN-NHAN-MAU-'+lesson.n}:null};
    else if(path==='/doctor/list')data={needed:exercises,allNeeded:exercises,neededCount:3,personalCount:3,sharedCatalog:[],practiced:[],requiredPracticeCount:lesson.practice};
    else if(path==='/checks/request'){links=links.filter(l=>l.part!==body.part).concat({part:body.part,share_url:body.url,check_status:'accepted',question_count:lesson.mins[lesson.parts.indexOf(body.part)],analysis_status:'done'});data={check:{}};}
    else if(path==='/doctor/practice/request'){practice=practice.filter(p=>p.slot!==body.slot).concat({slot:body.slot,exercise_id:body.exerciseId,share_url:body.url,status:'accepted',analysis_status:'done'});data={check:{}};}
    else if(path==='/finish'){assert.equal(links.length,lesson.parts.length);assert.equal(practice.length,lesson.practice);submitted=true;data={receipt:{id:'BIEN-NHAN-MAU-'+lesson.n}};}
    else throw Error('Unexpected '+path);
    await route.fulfill({json:{ok:true,...data}});
  });
  await page.goto(origin+'/speaking-homework/'+lesson.file+'?class=LOPMAU');
  await page.locator('#class-select').selectOption('LOPMAU');await page.waitForFunction(()=>!document.getElementById('student-select').disabled||!document.getElementById('reload-roster').hidden);assert.equal(await page.locator('#student-select').isDisabled(),false,JSON.stringify({message:await page.locator('#identity-message').innerText(),errors,requests}));await page.locator('#student-select').selectOption(ref);await page.locator('#open-homework').click();
  await checkIdentity();
  await page.evaluate(()=>document.fonts.ready);
  assert.match(await page.locator('body').evaluate(el=>getComputedStyle(el).fontFamily),/Source Sans 3/);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true);
  if(lesson.n===2){
    assert.match(await page.locator('#speaking-card .instruction-lead').innerText(),/đủ 2 câu/);
    assert.equal(await page.locator('#doctor-section').isVisible(),false);
    assert.equal(await page.locator('.lesson-nav a[href="#doctor-section"]').count(),0);
  }
  if(width!==768)await page.screenshot({path:`${out}/lesson-${lesson.n}-${width}-start.png`,fullPage:true});
  async function startEntry(key,card){
    const input=page.locator('#'+key+'-segment-1');
    await input.waitFor({state:'attached'});
    if(!await input.isVisible()) await card.getByRole('button',{name:/Tôi đã luyện xong/}).click();
    await input.waitFor({state:'visible'});
    const help=card.getByRole('button',{name:'Cách lấy link Share'});
    assert.equal(await help.evaluate((el,id)=>Boolean(el.compareDocumentPosition(document.getElementById(id))&Node.DOCUMENT_POSITION_FOLLOWING),key+'-segment-1'),true);
    return {input,help};
  }
  async function confirm(key,input,value){
    await input.fill(value);
    const review=page.locator('#'+key+'-card').getByRole('button',{name:'Xem lại hoặc thay đổi link',exact:true});
    if(await review.isVisible())await review.click();
    await page.locator('#'+key+'-confirm[aria-disabled="false"]').click();
  }
  for(const [i,part] of lesson.parts.entries()){
    const card=page.locator('#'+part+'-card');
    const {input,help}=await startEntry(part,card);
    await input.fill('nhap');await help.click();await page.getByRole('dialog',{name:'Hướng dẫn bằng ảnh',exact:true}).waitFor({state:'visible'});await page.keyboard.press('Escape');
    assert.equal(await page.evaluate(()=>document.activeElement?.textContent),'Cách lấy link Share');assert.equal(await input.inputValue(),'nhap');
    const before=requests.filter(r=>r.path==='/checks/request').length;
    await input.fill('https://chatgpt.com/c/private');
    assert.equal(await input.getAttribute('aria-invalid'),'true');
    assert.equal(await page.locator('#'+part+'-confirm').getAttribute('aria-disabled'),'true');
    await card.getByText(/Chọn Chia sẻ ở đầu chat/).waitFor();
    assert.equal(requests.filter(r=>r.path==='/checks/request').length,before);
    await confirm(part,input,share(i+1));await card.getByText('Đã xác nhận hội thoại',{exact:true}).waitFor();
    if(i===0&&lesson.parts.length+lesson.practice>1){
      await card.getByRole('button',{name:'Xem lại hoặc thay đổi link'}).click();
      const saved=page.waitForResponse(r=>r.url().endsWith('/drafts')&&r.request().postDataJSON().slot===part&&r.request().postDataJSON().links?.length===0);
      await input.fill('');assert.equal((await saved).ok(),true);
      assert.equal(await input.inputValue(),'');assert.equal(await page.locator('#completion-card').isVisible(),false);
      await page.reload();await checkIdentity();
      await startEntry(part,card);assert.equal(await input.inputValue(),'');
      await confirm(part,input,share(i+1));await card.getByText('Đã xác nhận hội thoại',{exact:true}).waitFor();
    }
  }
  for(let slot=1;slot<=lesson.practice;slot++){
    const key='practice-'+slot,select=page.locator('#'+key+'-exercise');
    await select.selectOption('exercise-'+slot);
    const {input}=await startEntry(key,select.locator('xpath=ancestor::*[contains(@class,"practice-slot")][1]'));
    await confirm(key,input,share(lesson.parts.length+slot));
    await page.locator('#'+key+'-result').getByText('Đã nhận bài bổ trợ',{exact:true}).waitFor();
  }
  await page.locator('#completion-card').waitFor({state:'visible'});assert.equal(requests.filter(r=>r.path==='/finish').length,1);
  if(lesson.n===2){
    assert.equal(await page.locator('#doctor-section').isVisible(),false);
    assert.equal(await page.locator('#extra-practice').isVisible(),false);
    assert.equal(requests.some(r=>r.path==='/doctor/list'),false);
  }
  assert.equal(await page.locator('#return-homework').isVisible(),false);assert.doesNotMatch(await page.locator('#completion-message').innerText(),/quay lại file Homework/);
  if(width!==768)await page.screenshot({path:`${out}/lesson-${lesson.n}-${width}-submitted.png`,fullPage:true});
  await page.reload();await page.waitForFunction(()=>document.activeElement?.matches('#completion-card h2'));
  assert.equal(requests.filter(r=>r.path==='/finish').length,1);assert.deepEqual(errors,[]);
  results.push({lesson:lesson.n,width,outcome:'passed'});await context.close();
}
}catch(e){results.push({outcome:'failed',error:e.message});throw e;}
finally{await writeFile(out+'/journey-results.json',JSON.stringify(results,null,2));await browser.close();await new Promise(r=>server.close(r));}
console.log('Speaking journey: '+results.length+' PASS');
