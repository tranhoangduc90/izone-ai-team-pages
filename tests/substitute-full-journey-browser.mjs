// Chỉ dùng hồ sơ giả và biên nhận trong RAM. Không kết nối máy chủ nghiệp vụ.
// node tests/substitute-full-journey-browser.mjs 1-k56 listening-first chrome normal
// QA_PATH trỏ đến thư mục ảnh nếu cần. Ca duration kéo dài khoảng 29 phút.
import {createRequire} from 'node:module';
import {readFile} from 'node:fs/promises';
import {serve} from './helpers/result-details-browser-fixture.mjs';
import {SubstituteStore,TESTS,gradingFromReadback} from './fixtures/substitute-identity-store.mjs';
import assert from 'node:assert/strict';
const {chromium}=createRequire(import.meta.url)('playwright');
const [variant='1-k56',order='listening-first',channel='chrome',scenario='normal']=process.argv.slice(2);
const slug='substitute-test-'+variant,dir='term-tests/'+slug+'-computer-based/';
assert.ok(Object.hasOwn(TESTS,slug));
assert.ok(['listening-first','reading-first'].includes(order));
const scenarios=['normal','identity','link','upgrade','delayed','preview','double-start',
 'timeout','reload-listening','reload-reading','legacy','prior','retry','stalled','interrupt','fallback','resilience','reload','duration'];
assert.ok(scenarios.includes(scenario),'Tên ca thử không hợp lệ');
assert.ok(['chrome','msedge'].includes(channel));
assert.equal(order,scenario==='legacy'?'reading-first':'listening-first');
const audio=await readFile(new URL('../'+dir+'assets/private/listening-'+slug+'.mp3',import.meta.url));
const server=await serve();
const browser=await chromium.launch({headless:true,channel,args:['--disable-gpu','--disk-cache-size=1048576','--disable-background-networking'],proxy:{server:'http://127.0.0.1:1',bypass:'127.0.0.1'}});
// URL chuẩn chỉ để đối chiếu danh mục MP3 và chính sách cùng nguồn trong bài thử.
// Chặn service worker của ca này. Mọi byte của trang do localhost cung cấp.
const fallback=scenario==='fallback';
const entryBase=fallback?'https://tranhoangduc90.github.io/izone-ai-team-pages/':server.base;
const context=await browser.newContext({serviceWorkers:fallback?'block':'allow',viewport:{width:1365,height:703}});
const page=await context.newPage(),store=new SubstituteStore();
if(scenario==='prior')await page.addInitScript(()=>Object.defineProperty(navigator,'serviceWorker',{value:undefined}));
const headers={'access-control-allow-origin':'*','access-control-allow-methods':'POST,OPTIONS,GET','access-control-allow-headers':'*'};
const receipts=new Map();
const resilience=scenario==='resilience';
let prior=['upgrade','legacy'].includes(scenario);
let applicationReady=scenario!=='delayed';
const stalled=scenario==='stalled';
if(stalled)await page.addInitScript(()=>{
 const play=HTMLMediaElement.prototype.play;
 let first=true;
 HTMLMediaElement.prototype.play=function(){
  if(first&&window.TERM_TEST_BOOTSTRAP?.examSessionId){
   first=false;
   return new Promise(()=>{});
  }
  return play.call(this);
 };
});
let lostReceipt=false,partRequests=0;
if(scenario==='retry'){
 await page.addInitScript(()=>{
  const play=HTMLMediaElement.prototype.play;
  let blocked=false;
  HTMLMediaElement.prototype.play=function(){
   if(!blocked&&window.TERM_TEST_BOOTSTRAP?.examSessionId&&(window.TERM_TEST_BOOTSTRAP.examOrder==='listening-first'||window.__qaBlockNext)){
    blocked=true;
    return Promise.reject(new DOMException('Kiểm trình duyệt chặn phát','NotAllowedError'));
   }
   return play.call(this);
  };
 });
}

const errors=[],calls=[],assets=new Set();
const stamp=()=>new Date().toISOString();
const track=(...s)=>console.log(stamp().slice(11,19),...s);
page.setDefaultTimeout(40000);
page.on('console',m=>{if(m.text().startsWith('AUDIO'))track(m.text())});
await page.addInitScript(()=>{for(const t of ['error','playing','pause','waiting','loadedmetadata'])document.addEventListener(t,e=>{const a=e.target;if(t==='playing'&&a.tagName==='AUDIO')window.__qaLastPlaying=a;if(a.tagName==='AUDIO')console.log('AUDIO '+[t,a.currentTime,a.duration,a.readyState,a.error?.message])},true)});
page.on('requestfailed',r=>{if(r.url().includes('.mp3'))track('failed MP3',r.failure()?.errorText)});
page.on('pageerror',e=>{errors.push(e.message);track('ERR',e.message.slice(0,100))});
page.on('dialog',d=>d.accept());
page.on('response',r=>{if(r.url().startsWith(server.base)&&r.status()>=400)track('HTTP',r.status(),r.url().split('/').pop().slice(0,50))});

// Không để yêu cầu nào ra ngoài. Các dịch vụ liên quan bài thi trả dữ liệu giả.
await context.route('**/*',async route=>{
 const req=route.request(),url=req.url(),u=new URL(url);
 if(req.method()==='OPTIONS')return route.fulfill({status:204,headers});
 if(/\.(mp3|wav)(?:\?|$)/i.test(url)){
  assert.ok(u.pathname.includes(slug),'Sai tệp theo đề');
  const range=/^bytes=(\d+)-(\d+)$/.exec(req.headers().range||'');
  if(range){
   const start=Number(range[1]),end=Number(range[2]);
   if(!partRequests++)track('first range',start,end);
   return route.fulfill({status:206,body:audio.subarray(start,end+1),contentType:'audio/mpeg',
    headers:{...headers,'content-range':'bytes '+start+'-'+end+'/'+audio.length,'access-control-expose-headers':'Content-Range'}});
  }
  return route.fulfill({body:audio,contentType:'audio/mpeg',headers});
 }

 if(url.startsWith('blob:'))return route.continue();
 if(prior&&u.pathname==='/'+dir&&req.isNavigationRequest())return route.fulfill({path:dir+'index-preview-recovery-v4.html',contentType:'text/html'});
 if(fallback&&url.startsWith(entryBase)){
  const source=new URL(server.base+url.slice(entryBase.length));
  assert.equal(source.origin,new URL(server.base).origin);
  const result=await fetch(source,{redirect:'error'});
  return route.fulfill({body:Buffer.from(await result.arrayBuffer()),status:result.status,contentType:result.headers.get('content-type')||'application/octet-stream'});
 }
 if(url.startsWith(server.base)){
  if(/bootstrap-|exam-view-/.test(u.pathname))assets.add(u.pathname.split('/').pop());
  return route.continue();
 }
 if(u.pathname.endsWith('/student/entry'))return route.fulfill({json:{managed:false},headers});
 if(!applicationReady&&u.pathname.endsWith('/student/sitting'))return route.abort();
 if(u.pathname.endsWith('/student/sitting'))return route.fulfill({json:{enabled:true,state:'open'},headers});
 let api,payload;
 try{({route:api,payload}=req.postDataJSON()||{})}catch{}
 if(!api?.startsWith('/api/test/')){if(!u.pathname.includes('journal'))track('blocked',u.host,u.pathname.split('/').slice(0,3).join('/'));return route.abort()}
 // Mô phỏng các phản hồi của máy chủ theo từng bước của bài thi.
 const id={...payload,testSlug:slug};
 calls.push(api);track(api);
 let data;
 try{
 if(api==='/api/test/history')data={...store.historyState(id),serverNow:stamp(),examTimingVersion:'substitute-audio-transfer-20261014-v1',classes:[{code:'IC9999',name:'IC9999'}],readingFirstEnabled:true,...(variant==='2-k67'?{writingVersions:{IC9999:'substitute-k67-test2-two-task-20261007-v1'}}:{})};
 else if(api==='/api/test/roster')data={students:[{ref:'fictional-01',name:'Học viên giả'},{ref:'fictional-02',name:'Học viên thử khác'}]};
 else if(api==='/api/test/exam/audio-ended'){
  data={...id,timingVersion:'substitute-audio-transfer-20261014-v1',listeningDeadlineAt:new Date(Date.parse(id.audioEndedAt)+300000).toISOString(),serverNow:stamp()};
  track('EOF',id.heardSeconds,data.listeningDeadlineAt);
 }
 else if(api==='/api/test/exam/session'){
  assert.equal(id.studentRef,'fictional-01');assert.equal(id.examOrder,order);
  data={...store.startExamSession(id),examSessionId:id.clientRunId,examOrder:order};
  if(order==='reading-first')Object.assign(data,{listeningStartedAt:'',readingStartedAt:stamp(),readingDeadlineAt:new Date(Date.now()+3600000).toISOString()});
 }
 else if(api==='/api/test/exam/listening/start')data={...id,examOrder:order,timingVersion:'substitute-audio-transfer-20261014-v1',listeningStartedAt:stamp(),serverNow:stamp()};
 else if(api==='/api/test/writing/session')data=store.startWritingSession(id);
 else if(api==='/api/test/exam/section-status')data=store.readSectionSubmission({...id,skill:payload.examId});
 else if(api==='/api/test/exam/recovery/status')data=receipts.get(id.operationId)||{state:'missing'};
 else if(api==='/api/test/grade'){
  const total=id.examId==='listening'?40:TESTS[slug].readingMax;
  const details=Array.from({length:total},(_,i)=>({number:i+1,studentAnswer:String(id.answers?.[i+1]||''),correctAnswer:'Fixture',result:'blank'}));
  const section={correct:0,total,band:0,typeStats:[],details};
  data=store.saveSectionSubmission({...id,clientRunId:id.examSessionId,skill:id.examId,section});
  track(id.examId,details.filter(x=>x.studentAnswer).length,total);
 }
 else if(api==='/api/test/writing'||api==='/api/test/writing/status'){
  const saved=api.endsWith('status')?store.read(id):store.submit({...id,...(id.examVersion?{tasks:[1,2].map(taskNumber=>({taskNumber,essay:id['task'+taskNumber]}))}:{essay:id['task'+TESTS[slug].taskNumber]})});
  data={accepted:true,grading:gradingFromReadback(saved),portalSync:{status:'not_applicable'}};
 }else throw Error('Fixture missing '+api);
 // Xác nhận việc đọc lại đúng nội dung đã gửi khi mất phản hồi sau khi lưu.
 if(id.recovery&&['/api/test/grade','/api/test/writing'].includes(api)){
  const section=id.examId||'writing',taskNumber=TESTS[slug].taskNumber;
  const body=section!=='writing'?{answers:id.answers,definitionVersion:slug+(variant==='1-k67'?':answer-key-v2':':answer-key-v1')}:{attemptToken:id.attemptToken.toLowerCase(),taskNumber,examVersion:id.examVersion||null,...(id.examVersion?{tasks:[1,2].map(taskNumber=>({taskNumber,essay:id['task'+taskNumber]}))}:{essay:id['task'+taskNumber]})};
  const canonical=x=>Array.isArray(x)?'['+x.map(canonical).join(',')+']':x&&typeof x==='object'?'{'+Object.keys(x).sort().map(k=>JSON.stringify(k)+':'+canonical(x[k])).join(',')+'}':JSON.stringify(x);
  const generation=id.generation||0,clientRunId=id.clientRunId||id.examSessionId;
  const sealed={version:1,testSlug:slug,clientRunId,generation,section,...id.recovery,body};
  const hash=Buffer.from(await crypto.subtle.digest('SHA-256',Buffer.from(canonical(sealed)))).toString('hex');
  data.persisted=true;
  data.submissionReceipt={version:1,receiptId:crypto.randomUUID(),testSlug:slug,clientRunId,generation,section,operationId:id.recovery.operationId,acceptedHash:data.snapshotHash||hash,payloadHash:hash,submittedAt:data.submittedAt||stamp()};
  receipts.set(id.recovery.operationId,{state:'accepted',submissionReceipt:data.submissionReceipt});
 }
 if(resilience&&api==='/api/test/grade'&&id.examId==='listening'&&!lostReceipt){
  lostReceipt=true;track('lost acknowledgement');return route.abort();
 }
 return route.fulfill({headers,json:data});
 }catch(e){track('fixture',e.message.slice(0,120));return route.fulfill({headers,status:500,json:{code:'FIXTURE'}})}
});

const shot=async name=>{if(process.env.QA_PATH)await page.screenshot({path:process.env.QA_PATH+'/'+[variant,order,scenario,name].join('-')+'.png'})};
try{
 const url=entryBase+dir+'?demo=exam&grading=server'+(scenario==='link'||scenario==='duration'?'&class=IC9999&examOrder=reading-first&mode=read_first':'');
 await page.goto(url);
 if(prior&&scenario==='upgrade'){
  const version=()=>page.evaluate(async()=>(await navigator.serviceWorker.ready).active.scriptURL.split('/').pop());
  assert.equal(await version(),'offline-sw-preview-recovery-v4.js');
  track('old cache ready');
  prior=false;
  await page.reload();
  await page.waitForFunction(()=>navigator.serviceWorker.controller?.scriptURL.endsWith('offline-sw-preview-recovery-v5.js'));
  assert.equal(await version(),'offline-sw-preview-recovery-v5.js');
  track('cache upgraded');
 }
 if(!applicationReady){
  await page.getByText('Chưa kiểm tra được trạng thái ca thi').first().waitFor();
  assert.equal(calls.includes('/api/test/exam/session'),false);
  applicationReady=true;
  await page.getByRole('button',{name:'Thử lại',exact:true}).click();
 }

 if(scenario==='link'){
  await page.reload();
  assert.equal(await page.locator('#bootstrapOrder').count(),0);
 }
 await page.waitForFunction(()=>document.querySelector('#bootstrapClass option[value="IC9999"]'));
 if(await page.inputValue('#bootstrapClass')!=='IC9999')await page.selectOption('#bootstrapClass','IC9999');
 if(scenario==='identity'){
  await page.selectOption('#bootstrapStudent','fictional-02');
  await page.click('[data-sl-action=confirm]');
  await page.getByRole('button',{name:'Sửa lớp hoặc họ tên'}).click();
  assert.ok(!calls.includes('/api/test/exam/session'));
  await page.selectOption('#bootstrapClass','IC9999');
 }
 await page.selectOption('#bootstrapStudent','fictional-01');
 if(scenario==='prior')assert.ok(assets.has('bootstrap-prior-preview-recovery-v5.js'));
 assert.equal(await page.locator('dialog[open] #confirmIdentity').count(),0,'Phòng chờ không được xác nhận hai lần');
 await shot('identity');
 await page.click('[data-sl-action=confirm]');
 if(fallback){
  const backup=page.getByRole('button',{name:'Tải bằng nguồn dự phòng',exact:true});
  await backup.or(page.locator('#bootstrapPreview:enabled')).first().waitFor();
  if(await backup.isVisible()){
   assert.equal(calls.includes('/api/test/exam/session'),false);
   await shot('retry-source');
   await backup.click();
  }
 }
 await page.click('#bootstrapPreview:enabled');
 track('preview');
 if(scenario==='preview'){
  const accept=page.locator('[data-sl-action=accept-audio]');
  assert.equal(await accept.isDisabled(),true);
  await page.waitForSelector('[data-sl-action=accept-audio]:enabled');
  await page.getByRole('button',{name:'Tôi chưa nghe rõ'}).click();
  assert.ok(!calls.includes('/api/test/exam/session'));
  await shot('preview-again');
  await page.click('#bootstrapPreview:enabled');
 }
 await page.click('[data-sl-action=accept-audio]:enabled');
 if(scenario==='legacy')await page.selectOption('#bootstrapOrder',order);
 else {
 assert.equal(await page.locator('#bootstrapOrder').count(),0);
 await page.locator('#bootstrapOrderLabel:visible').waitFor();
 assert.match(await page.locator('#bootstrapOrderLabel').innerText(),/01. Listening.*02. Reading.*03. Writing/s);
 assert.equal(await page.locator('[data-sl-action=start]').innerText(),'Bắt đầu thi Listening');
 }
 await shot('ready');
 if(scenario==='double-start')await page.locator('[data-sl-action=start]').evaluate(el=>{el.click();el.click()});
 else await page.click('[data-sl-action=start]');
 track('start',order);
 await page.waitForTimeout(1800);
 await shot('start');
 if(stalled)await page.getByText(/Chưa mở hoặc phát được Listening/).waitFor();
 if((scenario==='retry'||stalled)&&order==='listening-first'){
  const msg=await page.locator('body').innerText();
  assert.match(msg,stalled?/Chưa mở hoặc phát/:/Trình duyệt chưa cho phát/);assert.doesNotMatch(msg,/Reading vẫn được giữ/);
  await page.locator('.cbt-start-listening:enabled').click();
 }
 await page.locator(order==='listening-first'?'#listeningQuestions [data-number]:visible':'#readingQuestions [data-number]:visible').first().waitFor({timeout:5000});
 track('opened');
 if(scenario==='legacy'){
  prior=false;
  await page.reload();
  await page.getByRole('button',{name:'Tiếp tục lượt thi',exact:true}).click();
  await page.locator('#readingQuestions [data-number]:visible').first().waitFor({timeout:10000});
  assert.equal(await page.locator('#bootstrapOrder').count(),0);
  assert.equal(await page.evaluate(()=>window.TERM_TEST_BOOTSTRAP.examOrder),'reading-first');
  track('legacy reading restored');
 }

 // Đi qua cả hai phần thi theo thứ tự của lượt và kiểm tra bản đã lưu.
 for(const skill of order==='listening-first'?['listening','reading']:['reading','listening']){
  const view=page.locator('#'+skill+'View');
  if(skill==='listening'&&order==='reading-first'){
   await page.waitForTimeout(500);
   const begin=page.locator('#startListening:visible');
   if(await begin.count())await begin.click();
   await page.waitForTimeout(650);
   const btn=page.locator('.cbt-start-listening:enabled');
   if(!await btn.isVisible()&&await page.locator('.cbt-audio-preview:visible').count()){
    await page.click('.cbt-audio-preview');
    await page.getByRole('button',{name:'Tôi đã nghe rõ',exact:true}).click({timeout:35000});
   }
   if(scenario==='retry')await page.evaluate(()=>{window.__qaBlockNext=true;});
   await btn.click();
   if(scenario==='retry'){
    await page.getByText(/Trình duyệt chưa cho phát/).first().waitFor();
    assert.doesNotMatch(await page.locator('body').innerText(),/Reading vẫn được giữ/);
    assert.equal(store.sections.size,1);
    await btn.click();
   }
  }
  if(skill==='reading'&&order==='listening-first')await page.click('#startReading');
  await view.waitFor({state:'visible'});
  await view.locator('[data-number]:visible').first().waitFor();
  if(skill==='listening'){
   await page.waitForFunction(()=>{
    const audio=window.__qaLastPlaying;
    return audio && audio.currentTime>1 && !audio.paused && audio.playbackRate===1;
   },null,{timeout:6500});
  }
  const total=skill==='listening'?40:TESTS[slug].readingMax;
  if(resilience&&skill==='listening'){
   await context.setOffline(true);await page.waitForTimeout(900);
   await page.waitForFunction(()=>!navigator.onLine);
   await context.setOffline(false);
   await page.waitForFunction(()=>navigator.onLine);
   track('reconnected');
  }
  if(skill==='listening'&&scenario==='interrupt'){
   const position=await page.evaluate(()=>{const a=window.__qaLastPlaying;a.pause();return a.currentTime;});
   await page.getByRole('button',{name:'Nghe tiếp',exact:true}).click();
   await page.waitForFunction(t=>{const a=window.__qaLastPlaying;return a.currentTime>t+1&&!a.paused;},position);
   track('resume after pause');
  }
  const numbers=await view.evaluate(el=>{
   const fields=[...el.querySelectorAll('input[data-number],select[data-number],textarea[data-number]')];
   for(const field of fields){
    if(['radio','checkbox'].includes(field.type))field.checked=true;
    else field.value=field.tagName==='SELECT'?field.options[1]?.value:'Fixture';
    for(const event of ['input','change'])field.dispatchEvent(new Event(event,{bubbles:true}));
   }
   return new Set(fields.map(f=>f.dataset.number)).size;
  });
  track('fields',skill,numbers,total);
  await shot(skill);
  if(scenario==='reload-'+skill){
   await page.waitForTimeout(1700);
   const resume=page.getByRole('button',{name:'Tiếp tục lượt thi',exact:true});
   await page.reload();
   await resume.or(view).filter({visible:true}).first().waitFor();
   if(await resume.isVisible())await resume.click();
   await view.waitFor({state:'visible'});
   const play=page.getByRole('button',{name:/Nghe tiếp|Tiếp tục audio/}).first();
   if(skill==='listening'){
    if(await play.isVisible())await play.click();
    await page.waitForFunction(()=>window.__qaLastPlaying?.currentTime>1&&!window.__qaLastPlaying.paused,null,{timeout:8000});
   }
   track('restored',skill);
  }
  if(skill==='listening'&&scenario==='duration'){
   const start=Date.now();let ended=false;
   while(Date.now()-start<1900000){
    const playback=await page.evaluate(()=>{const a=window.__qaLastPlaying;return [a.currentTime,a.duration,a.playbackRate,a.ended,a.seeking]});
    track('media',JSON.stringify(playback));
    assert.equal(playback[2],1);
    if(playback[3]){ended=true;break;}
    await page.waitForTimeout(15000);
   }
   assert.ok(ended,'Chưa phát hết mọi tệp');
   await shot('end');
   assert.ok(calls.includes('/api/test/exam/audio-ended'));
   await shot('review');
   assert.match(await page.locator('body').innerText(),/0[45]:[0-5]\d/);
  }
  const btn=skill==='listening'?'#submitListening':'#submitReading';
  if(resilience&&skill==='listening'){
   await view.evaluate(el=>{el.requestSubmit();el.requestSubmit()});
  }else if(scenario==='timeout'&&skill==='reading'){
   // Giả lập hết giờ trong trình duyệt QA, không tác động đồng hồ máy.
   await page.evaluate(()=>{
    const clock=window.IZONE_EXAM_CLOCK;
    const now=()=>clock.now()+2*3600000;
    window.IZONE_EXAM_CLOCK={...clock,now};
    if(window.IZONE_EXAM_CLOCK.now!==now)throw Error('Clock fixture unavailable');
   });
   track('wait for automatic submission');
  }else await page.click(btn);
  await view.waitFor({state:'hidden',timeout:6000});
  const saved=[...store.sections.entries()].find(([k])=>k.endsWith(skill))?.[1];
  assert.equal(saved?.section.details.filter(x=>x.studentAnswer).length,total);
 }

 await page.click('#startWriting');
 const tasks=variant==='2-k67'?[1,2]:[TESTS[slug].taskNumber];
 for(const [index,num] of tasks.entries()){
  const field=page.locator('#writingView textarea[data-writing-task="task'+num+'"]');
  if(!await field.isVisible())await page.locator('#writingTaskTabs button').nth(index).click();
  await field.fill(('Fictional exam task '+num+' for local testing. ').repeat(45));
 }
 await shot('writing');
 if(scenario==='reload'){
  await page.waitForTimeout(1200);
  await page.reload();
  const field=page.locator('#writingView textarea[data-writing-task="task'+tasks[0]+'"]');
  await field.waitFor();
  assert.equal(await field.inputValue(),('Fictional exam task '+tasks[0]+' for local testing. ').repeat(45));
  track('F5 writing retained');
 }
 await page.click('#submitWriting');
 await page.waitForFunction(()=>document.querySelector('#writingView').hidden,null,{timeout:7000});
 await page.locator('#resultView').waitFor({state:'visible'});
 await shot('receipt');
 if(scenario==='reload'){
  await page.reload();
  await page.locator('#resultView').waitFor({state:'visible'});
  assert.equal(calls.filter(x=>x==='/api/test/writing').length,1);
  track('result reopened without another submission');
 }
 if(fallback){track('fallback parts',partRequests);assert.ok(partRequests>1);}
 if(order==='reading-first')assert.equal(calls.filter(x=>x==='/api/test/exam/listening/start').length,1);
 assert.equal(store.sections.size,2);assert.equal(store.attempts.size,1);
 const writing=[...store.attempts.values()][0];
 for(const num of tasks)assert.equal(writing['task'+num],('Fictional exam task '+num+' for local testing. ').repeat(45));
 if(resilience){
  assert.ok(lostReceipt);assert.equal(calls.filter(x=>x==='/api/test/grade').length,2);
  assert.ok(calls.includes('/api/test/exam/section-status'));
 }
 assert.equal(store.exams.size,1);
 if(scenario!=='legacy'&&!scenario.startsWith('reload-'))assert.equal(calls.filter(x=>x==='/api/test/exam/session').length,1);
 assert.deepEqual(errors,[]);
 track('PASS',slug,order,channel,scenario);
}catch(e){console.log('FAILED',e.message.slice(0,280),[...assets],(await page.locator('body').innerText()).slice(0,850));await shot('failure');process.exitCode=1}
finally{await browser.close();void server.close();store.close();process.exit(process.exitCode||0)}
