// Đọc frontend nguyên bản local/online; API và phiên đã hoàn tất là fixture giả.
// Chỉ cho tài nguyên trong base đi qua; API bị mock trước khi gửi, không nộp/reset bài thật.
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve,extname,sep} from 'node:path';
import {fileURLToPath} from 'node:url';
export const routes=['term-test-1-k56','term-test-1-k56-computer-based','term-test-2-k56','term-test-2-k56-computer-based','mini-test-k56','mini-test-k56-computer-based',...['1-k56','2-k56','1-k67','2-k67'].map(s=>'substitute-test-'+s+'-computer-based')];
const uuid='11111111-1111-4111-8111-111111111111',token='22222222-2222-4222-8222-222222222222',epoch='33333333-3333-4333-8333-333333333333',run='44444444-4444-4444-8444-444444444444';
export async function serve(root=new URL('../../',import.meta.url)){
 const sourceRoot=typeof root==='string'?resolve(root):fileURLToPath(root);
 const server=createServer(async(req,res)=>{
  const u=new URL(req.url,'http://localhost'),p=resolve(sourceRoot,'.'+decodeURIComponent(u.pathname)+(u.pathname.endsWith('/')?'index.html':''));
  if(!p.startsWith(sourceRoot.replace(/[\\/]$/,'')+sep))return res.writeHead(403).end();
  try{const body=await readFile(p);res.setHeader('Content-Type',({'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.png':'image/png','.svg':'image/svg+xml','.ttf':'font/ttf'})[extname(p)]||'application/octet-stream');res.end(body);}catch{res.writeHead(404).end();}
 });
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 return {base:`http://127.0.0.1:${server.address().port}/`,close:()=>new Promise(r=>server.close(r))};
}
export async function completedPage(browser,base,routeName,{simulateOnline=false,writingResult=null,examMode='lis_first',waitTimeout=60000,sectionTotals={listening:40,reading:40}}={}){
 const substitute=routeName.startsWith('substitute'),slug=routeName.replace('-computer-based',''),cbt=routeName.endsWith('-computer-based'),paperMini=slug==='mini-test-k56'&&!cbt;
 const id=substitute?'900001':uuid;
 const parts=slug==='mini-test-lesson-5'?[2,3]:slug==='mini-test-k56'?[1]:[1,2,3,4];
 const sections=parts.map(n=>({label:'Part '+n,range:'Questions '+(10*n-9)+'–'+10*n,
  html:'<h3>Fixture</h3>'+Array.from({length:10},(_,i)=>10*n-9+i).flatMap(q=>slug==='term-test-1-k56'&&q===32?['32a','32b']:[q]).map(q=>`<span data-answer-slot="${q}"></span>`).join('')}));
 const classCode='IC9999',now=new Date().toISOString(),row={number:1,studentAnswer:'OLD-RUN',correctAnswer:'A',result:'incorrect'};
 const section=(total=40)=>({correct:0,total,details:Array.from({length:total},(_,i)=>({...row,number:i+1})),typeStats:[]});
 const writing={submitted:true,started:true,revision:1,outline:'',task1:writingResult?'':'Bài giả Task 1',task2:writingResult?'':'Bài giả Task 2',grading:writingResult||{ready:false,status:'processing',tasks:[]}};
 const payload={studentRef:id,studentName:'Học viên giả A',className:classCode,attemptToken:token,examSessionToken:epoch,completed:true,portalSyncStatus:'not_applicable',exam:{serverNow:now},writing,result:{listening:section(sectionTotals.listening),reading:section(sectionTotals.reading),typeStats:[],performance:{best:[],needsImprovement:[],other:[]}}};
 if(paperMini)delete payload.writing;
 const session={classCode,className:classCode,studentRef:id,studentName:payload.studentName,attemptToken:token,clientRunId:run,examMode,identityConfirmed:true,listeningStartedAt:now,completed:true,writingStarted:!paperMini,writingSubmitted:!paperMini,writingDirty:false,drafts:{listening:{},reading:{},writing:{task1:writing.task1,task2:writing.task2,outline:''}},testGrades:{listening:section(sectionTotals.listening),reading:section(sectionTotals.reading),writing:{grading:writing.grading}}};
 if(substitute)session._substitute={version:2,testSlug:slug,historyEpoch:epoch,classCode,studentRef:id,clientRunId:run,attemptToken:token};
 const keys=substitute?[`izone-test:${slug}:RETAKE-LOBBY:server-grade:state-v2:${epoch}:lobby`,`izone-test:${slug}:${classCode}:server-grade:state-v2:${epoch}:${id}:${run}`]:[`izone-test:${slug}:${classCode}`,`izone-test:${slug}:${classCode}:cbt`];
 const context=await browser.newContext({serviceWorkers:'block',viewport:{width:1440,height:900}}),errors=[],requests=[];
 let polls=0,phase='pending';
 await context.addInitScript(({keys,session,simulateOnline})=>{
  if(simulateOnline&&!navigator.onLine)Object.defineProperty(navigator,'onLine',{get:()=>true});
  if(sessionStorage.getItem('result-details-seeded'))return;sessionStorage.setItem('result-details-seeded','1');localStorage.setItem('izone:student-identity:v1',JSON.stringify({version:1,identity:{authority:'erp-contact',id:'900001'},revision:'result_fixture_12345678',updatedAt:new Date().toISOString()}));if(session._substitute)history.replaceState({izoneSubstituteIdentityV1:session._substitute},'');for(const key of keys){sessionStorage.setItem(key,JSON.stringify(session));localStorage.setItem(key,JSON.stringify(session));}},{keys,session,simulateOnline});
 await context.route('**/*',async r=>{
  const req=r.request(),u=new URL(req.url());let route=u.pathname,body;try{body=JSON.parse(req.postData()||'{}');}catch{}
  if(body?.route)route=body.route;else if(route.includes('/api/'))route=route.slice(route.indexOf('/api/'));
  if(route.startsWith('/api/')){
   const headers={'access-control-allow-origin':'*','access-control-allow-headers':'Content-Type','access-control-allow-methods':'POST,GET,OPTIONS'};
   if(req.method()==='OPTIONS')return r.fulfill({status:204,headers,body:''});
   if(route.endsWith('/journal-context'))return r.fulfill({status:503,headers,contentType:'application/json',body:'{"ok":false}'});
   requests.push(route);let data,status=200;
   if(route==='/api/test/history')data={testSlug:slug,stateVersion:2,historyEpoch:epoch,classes:[{code:'DEMO',name:'Lớp giả DEMO'},{code:'IC9999',name:'Lớp giả A'},{code:'IC9998',name:'Lớp giả B'}]};
   else if(route===`/api/term-tests/${slug}/clock`)data={serverNow:new Date().toISOString()};
   else if(route.endsWith('/student-identity'))data={ok:true,status:'unique',identity:{authority:'erp-contact',id:'900001'},aliases:[{classId:payload.className.slice(2),classCode:payload.className,studentRef:payload.studentRef,studentName:payload.studentName}]};
   else if(route.includes('roster'))data={class:{name:payload.className,code:payload.className},students:[{ref:payload.studentRef,name:payload.studentName}]};
   // K56 xác minh lượt đã lưu trước khi chuẩn bị; dữ liệu giả trả đúng hai token hiện hành.
   else if(route.endsWith('/attempt/active'))data={found:true,attemptToken:payload.attemptToken,examSessionToken:epoch,studentName:payload.studentName};
   else if(route.endsWith('/attempt/prepare')||route.endsWith('/session/prepare')||route.endsWith('/session/resume-attempt'))data={...payload,attemptMode:paperMini?'answer_sheet':'cbt',generation:1,policy:{timed:cbt,autoSubmit:cbt},nextSection:'complete',examMode:body?.mode||'lis_first',listeningSubmitted:true,readingSubmitted:true,writingStartedAt:paperMini?'':now,writingSubmittedAt:paperMini?'':now,serverNow:now,content:{baseTestSlug:slug,variant:'semantic-html',timing:{},listening:{instructions:[],sections},reading:{instructions:[],sections:[],passages:[]},writing:{tasks:[{id:slug==='term-test-2-k56'?'task1':'task2',label:'Writing giả',prompt:'Đề giả',minimumWords:0}]}}};
   else if(route==='/api/term-tests/result/explanations')data={ok:true,available:false};
   else if(route==='/api/term-tests/result/stream'){status=404;data={};}
   else if(route==='/api/term-tests/result'){polls++;data=structuredClone(payload);if(data.writing)data.writing.grading=writingResult||(phase==='ready'?{ready:true,status:'ready',writingScore:7,tasks:[]}:payload.writing.grading);}
   // Biên nhận accepted là contract hiện hành của Substitute; thiếu nó UI phải giữ trạng thái chưa xác nhận.
   else if(route==='/api/test/writing/status'){polls++;data={accepted:true,grading:phase==='ready'?{ready:true,status:'ready',writingScore:7,tasks:[]}:writing.grading};}
   else {errors.push('API ngoài fixture: '+route);status=400;data={};}
   if(writingResult&&data?.content?.writing)data.content.writing.tasks=writingResult.tasks.map(t=>({id:`task${t.taskNumber}`,label:`Writing Task ${t.taskNumber}`,prompt:'Đề giả',minimumWords:0}));
   if(writingResult&&data?.examMode)data.examMode=examMode;
   return r.fulfill({status,headers,contentType:'application/json',body:JSON.stringify(data)}).catch(()=>{});
  }
  if(req.resourceType()==='media'||/\.(mp3|wav|ogg|enc|m4a|mp4)$/i.test(u.pathname))return r.fulfill({body:Buffer.alloc(64),contentType:'audio/mpeg'});
  if(u.href.startsWith(base))return r.continue();
  return r.abort();
 });
 const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));page.on('dialog',d=>d.accept());
 const url=base+'term-tests/'+routeName+'/?class='+classCode+(substitute?'&demo=exam&grading=server':'')+'&mode='+examMode;
 async function waitForDetails(){
  // Đợi DOM kết quả hoặc nút sẵn sàng; không click nút đang tải rồi bị ẩn.
  await page.waitForFunction(()=>{
   const detail=document.querySelector('#questionDetails > details');
   const button=document.querySelector('#viewResult');
   return Boolean(detail?.getClientRects().length || (button?.getClientRects().length && !button.disabled));
  },null,{timeout:waitTimeout});
  const details=page.locator('#questionDetails > details');
  if(!(await details.first().isVisible()))await page.evaluate(()=>{
   const button=document.querySelector('#viewResult');
   if(button?.getClientRects().length && !button.disabled)button.click();
  });
  await details.first().waitFor({state:'visible',timeout:waitTimeout});return details;
 }
 async function confirmMiniIfNeeded(){
  // Lượt đã xác minh có thể tự mở kết quả; chỉ bấm xác nhận khi trang thực sự yêu cầu.
  await page.waitForFunction(()=>{
   const buttons=[...document.querySelectorAll('#confirmIdentity,#miniPaperEnter')],detail=document.querySelector('#questionDetails > details'),result=document.querySelector('#viewResult');
   return Boolean(buttons.some(button=>button.getClientRects().length)||detail?.getClientRects().length||(result?.getClientRects().length&&!result.disabled));
  },null,{timeout:waitTimeout});
  for(const button of await page.locator('#confirmIdentity,#miniPaperEnter').all())if(await button.isVisible()){
    if(paperMini&&await page.locator('#studentSelect').isVisible()&&await page.locator('#studentSelect').isEnabled())await page.locator('#studentSelect').selectOption(payload.studentRef);
    await button.click();
  }
 }
 async function enter(){
  await page.goto(url,{waitUntil:'domcontentloaded'});
  if(paperMini)await confirmMiniIfNeeded();
  else if(slug==='mini-test-k56'&&cbt)await confirmMiniIfNeeded();
  const details=await waitForDetails();
  await page.evaluate(()=>document.fonts.ready);return details;
 }
 let details;
 try { details=await enter(); }
 catch(error) {
  const visible=await page.evaluate(()=>({notice:document.querySelector('#notice')?.textContent,bootstrap:document.querySelector('#bootstrapNotice')?.textContent,text:document.body.innerText.slice(-1400)}));
  await context.close();throw new Error(JSON.stringify({routeName,errors,visible,requests:requests.slice(-14),cause:error.message}));
 }
 async function switchSession({student=true,group=true,attempt=true,marker='NEW-RUN'}={}){
  const nextId=student?substitute?'900002':'55555555-5555-4555-8555-555555555555':payload.studentRef,nextToken=attempt?'66666666-6666-4666-8666-666666666666':payload.attemptToken,nextRun=attempt?'77777777-7777-4777-8777-777777777777':session.clientRunId,nextClass=group?'IC9998':payload.className;
  payload.studentRef=nextId;payload.studentName=student?'Học viên giả B':payload.studentName;payload.attemptToken=nextToken;payload.className=nextClass;
  payload.result.listening.details=payload.result.listening.details.map(d=>({...d,studentAnswer:marker}));payload.result.reading.details=payload.result.reading.details.map(d=>({...d,studentAnswer:marker}));
  const next={...session,classCode:nextClass,className:nextClass,studentRef:nextId,studentName:payload.studentName,attemptToken:nextToken,clientRunId:nextRun,testGrades:{listening:structuredClone(payload.result.listening),reading:structuredClone(payload.result.reading),writing:{grading:{ready:true,status:'ready',tasks:[]}}}};
  if(substitute)next._substitute={...session._substitute,classCode:nextClass,studentRef:nextId,attemptToken:nextToken,clientRunId:nextRun};
  const nextKeys=substitute?[keys[0],`izone-test:${slug}:${nextClass}:server-grade:state-v2:${epoch}:${nextId}:${nextRun}`]:[`izone-test:${slug}:${nextClass}`,`izone-test:${slug}:${nextClass}:cbt`];
  if(paperMini&&attempt)nextKeys.push(nextKeys[0]+':paper:login');
  // Chuẩn bị một phiên server giả khác, giữ nguyên các namespace cũ để phát hiện trộn.
  await context.addInitScript(({nextKeys,next,slug})=>{
   if(!next._substitute){
    const owner={product:slug,classCode:next.classCode,studentRef:next.studentRef,legacyScope:false};
    history.replaceState({...history.state,izoneStudentProductStateV1:owner},'');
    nextKeys=nextKeys.flatMap(key=>[key,key+':student:'+next.studentRef]);
   }
   if(next._substitute)history.replaceState({izoneSubstituteIdentityV1:next._substitute},'');for(const k of nextKeys){sessionStorage.setItem(k,JSON.stringify(next));localStorage.setItem(k,JSON.stringify(next));}},{nextKeys,next,slug});
  phase='ready';
  await page.goto(url.replace('class='+classCode,'class='+nextClass),{waitUntil:'domcontentloaded'});
  if(paperMini)await confirmMiniIfNeeded();
  else if(slug==='mini-test-k56'&&cbt)await confirmMiniIfNeeded();
  await waitForDetails();
 }
 return {context,page,details,paperMini,payload,errors,requests,polls:()=>polls,ready:()=>{phase='ready';},switchSession,close:()=>context.close()};
}
