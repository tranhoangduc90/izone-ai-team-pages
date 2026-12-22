// Entry/CSS thật; mọi ghi và dữ liệu đều cách ly, không gọi lớp hay AI production.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,mkdir} from 'node:fs/promises';
import {resolve,extname,sep} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createRequire} from 'node:module';
const {chromium}=createRequire('C:/Users/ADMIN/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/package.json')('playwright');
const root=process.env.PROGRESS_LOG_TEST_ROOT||fileURLToPath(new URL('../',import.meta.url));
const evidence=process.env.PROGRESS_LOG_QA_DIR;
async function fixture(t){
 const server=createServer(async(req,res)=>{try{
  let path=new URL(req.url,'http://fixture').pathname;
  const releasePrefix=process.env.PROGRESS_LOG_RELEASE_PREFIX;
  if(releasePrefix&&path.startsWith(releasePrefix))path='/'+path.slice(releasePrefix.length);
  if(path==='/progress-log/fixture.html'){
   const html=(await readFile(resolve(root,'progress-log/teacher.html'),'utf8')).replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,'');
   res.setHeader('content-type','text/html; charset=utf-8');return res.end(html);
  }
  const file=resolve(root,'.'+path);if(!file.startsWith(resolve(root)+sep))throw Error('Denied');
  res.setHeader('content-type',{'.js':'text/javascript','.css':'text/css','.woff2':'font/woff2','.html':'text/html'}[extname(file)]||'text/plain');res.end(await readFile(file));
 }catch{res.writeHead(404);res.end();}});
 await new Promise(done=>server.listen(0,'127.0.0.1',done));
 const origin='http://127.0.0.1:'+server.address().port,browser=await chromium.launch({channel:'chrome',headless:true});
 const context=await browser.newContext({viewport:{width:1440,height:950},serviceWorkers:'block'}),page=await context.newPage(),errors=[];
 page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(6000);
 await context.route('**/*',route=>new URL(route.request().url()).origin===origin?route.continue():route.abort());
 await page.clock.setFixedTime(new Date('2026-11-04T03:00:00Z'));
 await page.goto(origin+'/progress-log/fixture.html');
 await page.evaluate(()=>{document.body.className='thuy-live thuy-teacher';});
 t.after(async()=>{await browser.close();await new Promise(done=>server.close(done));assert.deepEqual(errors,[]);});
 return {page,context,origin};
}
async function shot(page,name){if(evidence){await mkdir(evidence,{recursive:true});await page.screenshot({path:resolve(evidence,name+'.png'),fullPage:true});}}
async function readable(locator){const box=await locator.boundingBox();assert.ok(box&&box.width>200&&box.height>=16,'Thông báo phải đủ vùng để đọc: '+JSON.stringify(box));assert.equal(await locator.evaluate(e=>getComputedStyle(e).clipPath),'none','Thông báo không được bị CSS cắt giấu');assert.ok(await locator.evaluate(e=>parseFloat(getComputedStyle(e).fontSize)>=12));}

test('T19 giao xong rồi thêm lớp mới mở lại nút và ghép biên nhận theo định danh',{timeout:45000},async t=>{
 const {page}=await fixture(t);
 await page.evaluate(async()=>{
  const {createAssignmentDialog}=await import('/progress-log/teacher-assignment-dialog.js');
  window.deliveryCalls=[];
  const request=async(path,options={})=>{
   if(path.startsWith('/teacher/form-ai-review?'))return {hash:'h4',required:false};if(path.startsWith('/teacher/assignment-sessions'))return {availability:{classId:new URLSearchParams(path.split('?')[1]).get('classId'),rosterStatus:'verified',scheduleStatus:'ready',sessions:Array.from({length:12},(_,i)=>({sessionNumber:i+1,status:'available',portalTarget:{id:String(8000+i+1),startsAt:'2026-11-04 18:30:00'}}))}};
   window.deliveryCalls.push(structuredClone(options.body));
   return {delivery:{results:options.body.targets.map(target=>({...target,ok:true,delivery:{...target,
     publicToken:crypto.randomUUID(),formVersionId:'version-fixture',rosterCount:target.classId==='a'?17:9}})).reverse()}};
  };
  window.assignment=createAssignmentDialog({request,getClasses:()=>[{class_id:'a',class_name:'Lớp mẫu A'},{class_id:'b',class_name:'Lớp mẫu B'},{class_id:'c',class_name:'Lớp mẫu C'}],getPreferredClass:()=> 'a'});
  window.assignment.open({title:'Phiếu mẫu cách ly',sessionNumber:7,publication:{id:'pub-fixture',contentHash:'h4',formVersionId:'version-fixture'}});
 });
 const dialog=page.locator('.thuy-assignment-dialog');
 await dialog.getByRole('button',{name:'Giao bài',exact:true}).click();
 await dialog.locator('.thuy-delivery-row').getByText('Đã giao · 17 học viên',{exact:true}).waitFor();
 await dialog.getByRole('button',{name:'+ Thêm lớp nhận bài tập',exact:true}).click();
 await dialog.getByLabel('Chọn lớp nhận bài 2',{exact:true}).selectOption('b');
 await dialog.getByLabel('Chọn buổi học 2',{exact:true}).selectOption('8');
 assert.equal(await dialog.getByRole('button',{name:'Giao bài',exact:true}).isEnabled(),true,'Đích mới phải mở lại nút');
 await dialog.getByRole('button',{name:'+ Thêm lớp nhận bài tập',exact:true}).click();
 await dialog.getByLabel('Chọn lớp nhận bài 3',{exact:true}).selectOption('c');
 await dialog.getByLabel('Chọn buổi học 3',{exact:true}).selectOption('9');
 await dialog.getByRole('button',{name:'Giao bài',exact:true}).click();
 await dialog.locator('.thuy-delivery-row').getByText('Đã giao · 9 học viên',{exact:true}).first().waitFor();
 const target=(classId,sessionNumber)=>({classId,sessionNumber,portalTarget:{id:String(8000+sessionNumber),startsAt:'2026-11-04 18:30:00'}});
 assert.deepEqual(await page.evaluate(()=>window.deliveryCalls.map(c=>c.targets)),[[target('a',7)],[target('b',8),target('c',9)]]);
 const status=dialog.locator('footer > [role=status]');
 assert.equal(await status.evaluate(e=>e.classList.contains('success')),true);
 assert.equal(await dialog.locator('.thuy-delivery-row').count(),3);
 await readable(status);
 await shot(page,'assignment-success');
});

test('T17 Phiếu đã giao bỏ nút giao ở cả hàng và chi tiết',{timeout:30000},async t=>{
 const {page}=await fixture(t);
 await page.evaluate(async()=>{
  const {createFormLibrary}=await import('/progress-log/teacher-form-library.js');
  const host=document.querySelector('#formDraftEditor');for(let parent=host;parent;parent=parent.parentElement)parent.hidden=false;window.libraryHost=host;
  window.library=createFormLibrary({host,request:async path=>{
   if(path.startsWith('/teacher/dashboard'))return {dashboard:{assignmentId:'used-fixture',definition:{blocks:[]}}};
   if(path==='/teacher/demo-grants')return {grant:'fixture'};
   return {entries:[]};
  }});
  window.library.setUsed([{assignment_id:'used-fixture',title:'Phiếu đã dùng mẫu',class_id:'a',class_name:'Lớp mẫu',session_number:7}]);
  await window.library.refresh();window.library.setDrafts([{id:'personal-fixture',revision:1,status:'draft',sessionNumber:7,definition:{title:'Nháp cá nhân mẫu',blocks:[]}}]);
 });
 await page.getByRole('tab',{name:/Kho cá nhân/}).click();
 assert.equal(await page.getByRole('button',{name:'Duyệt và quản lý kho',exact:true}).count(),0);
 assert.equal(await page.getByRole('button',{name:'Nháp cá nhân mẫu',exact:true}).count(),1);
 await page.getByRole('tab',{name:/Phiếu đã giao/}).click();
 assert.equal(await page.locator('.thuy-library-scroll').getByRole('button',{name:'Giao bài',exact:true}).count(),0);
 await page.getByRole('button',{name:'Phiếu đã dùng mẫu',exact:true}).click();
 assert.equal(await page.locator('.thuy-library-detail').getByRole('button',{name:'Giao bài',exact:true}).count(),0);
});

async function editorFixture(t){
 const f=await fixture(t);await f.page.evaluate(async()=>{
  const elements=Object.fromEntries([...document.querySelectorAll('[id]')].map(n=>[n.id,n]));
  const {mountThuyTeacherLayout}=await import('/progress-log/thuy-live/teacher-view.js');
  mountThuyTeacherLayout(elements,{onMode(){},onClass(){},onHome(){}}).setPanel('create');
  elements.teacherWorkspace.hidden=false;elements.createPanel.hidden=false;elements.dashboardPanel.hidden=true;
  const {createFormDraftEditor,newEditorPayload,newEditorItem}=await import('/progress-log/teacher-form-editor.js');
  window.calls=[];window.publications=[];window.saved=null;
  const request=async(path,options={})=>{
   const body=structuredClone(options.body);window.calls.push({path,body,timeoutMs:options.timeoutMs});
   if(path.startsWith('/teacher/form-library?'))return {entries:[]};
   if(path==='/teacher/form-library'&&options.method==='POST')return {entry:{sourceDraftId:body.draftId,sourceRevision:body.expectedRevision,contentHash:body.expectedHash}};
   if(path==='/teacher/form-publications')return {publications:window.publications};
   if(path.startsWith('/teacher/form-drafts/review-queue'))return {drafts:[]};
   if(path.startsWith('/teacher/form-drafts?'))return {drafts:window.testDrafts?structuredClone(window.testDrafts):window.saved?[structuredClone(window.saved)]:[]};
   if(window.testDrafts&&/^\/teacher\/form-drafts\/[^/]+(?:\/edit)?$/.test(path)){
    const id=path.split('/')[3],draft=window.testDrafts.find(row=>row.id===id);
    if(!draft)throw Error('Nháp ngoài fixture '+id);
    return {draft:structuredClone(draft)};
   }
   if(path==='/teacher/form-drafts'&&options.method==='POST'){window.saved={...body,id:'draft-fixture',revision:1,status:'draft',contentHash:'h1'};return {draft:structuredClone(window.saved)};}
   if(path.endsWith('/ai-import-preview')){
    if(window.holdAi)await new Promise((done,reject)=>{window.releaseAi=done;options.signal?.addEventListener('abort',()=>reject(new DOMException('Aborted','AbortError')),{once:true});});
    if(window.aiNetworkFailure)throw new TypeError('Failed to fetch');
    if(window.aiFailure)throw Error(window.aiFailure);
    const payload={definition:structuredClone(window.saved.definition),gradingKey:structuredClone(window.saved.gradingKey)};
    // JSONB có thể trả thứ tự khóa object khác dù nội dung/ID của câu cũ không đổi.
    payload.definition.blocks[0].items[0]=Object.fromEntries(Object.entries(payload.definition.blocks[0].items[0]).reverse());
    const added=[newEditorItem('mcq',2),newEditorItem('reflection',3)];added[0].prompt='Question alpha';added[0].skillCodes=['reading'];added[0].kind='exercise';added[1].prompt='Question beta';added[1].skillCodes=['speaking'];added[1].kind='survey';
    if(window.invalidAiKinds)delete added[1].kind;
    payload.definition.blocks[0].items.push(...added);payload.gradingKey.items[added[0].itemVersionId]={graderType:'exact_option',expectedOptionId:'B'};
    window.failedAiSave=Boolean(window.failAiSave);return {preview:{baseRevision:window.saved.revision,payload,rows:[],errors:[],warnings:[],unmappedText:''}};
   }
   if(path==='/teacher/form-drafts/draft-fixture'){
    if(options.method==='PUT'){if(window.failedAiSave){window.failedAiSave=false;throw Error('Mất kết nối khi lưu câu AI');}window.saved={...window.saved,...body,revision:window.saved.revision+1,contentHash:'updated'};}
    return {draft:structuredClone(window.saved)};
   }
   if(path.endsWith('/preview-grant')){if(window.failGrant){window.failGrant=false;throw Error('Tạm thời chưa cấp được quyền demo');}return {grant:'fixture'};}
   if(path.endsWith('/approve')){window.saved.status='approved';return {draft:structuredClone(window.saved)};}
   if(path.endsWith('/publish-library')){window.saved.status='published';const publication={id:'publication',draftId:window.saved.id,revision:window.saved.revision};window.publications.push(publication);return {publication};}
   throw Error('Ngoài fixture '+path);
  };
  window.editor=createFormDraftEditor({host:elements.formDraftEditor,apiRequest:request,libraryEnabled:true});
  window.editor.setWorkspace({classes:[{class_id:'a',class_name:'Lớp mẫu'}],assignments:[],classId:'a',sessionNumber:7});
  const payload=newEditorPayload('Phiếu đang soạn mẫu');payload.definition.blocks[0].items[0].skillCodes=['general'];
  payload.definition.courseCode='56';payload.definition.blocks[0].items[0].prompt='Câu gốc trong bản nháp';
  window.saved={...payload,scope:'personal',id:'draft-fixture',classId:'a',sessionNumber:7,revision:1,status:'draft',contentHash:'h1'};window.editor.openDraft(window.saved);
 });return f;
}

test('Kho cá nhân: chỉ giao sau khi xác nhận lớp và buổi, thử lại cùng bản nháp khi mất phản hồi',{timeout:40000},async t=>{
 const {page}=await fixture(t);await page.evaluate(async()=>{
  const {createFormLibrary}=await import('/progress-log/teacher-form-library.js');const {createAssignmentDialog}=await import('/progress-log/teacher-assignment-dialog.js');
  const host=document.querySelector('#formDraftEditor');for(let p=host;p;p=p.parentElement)p.hidden=false;
  window.requests=[];window.assignAttempts=0;window.d={id:'private',scope:'personal',revision:4,contentHash:'h4',status:'draft',sessionNumber:7,definition:{formVersionId:'v',courseCode:'56',title:'Nháp riêng',blocks:[{items:[]}]},gradingKey:{items:{}}};
  const request=async(path,options={})=>{window.requests.push({path,body:options.body});
   if(path==='/teacher/form-drafts/private')return {draft:structuredClone(window.d)};
   if(path.startsWith('/teacher/form-ai-review?'))return {hash:'h4',required:false};if(path.startsWith('/teacher/assignment-sessions'))return {availability:{classId:'a',rosterStatus:'verified',scheduleStatus:'ready',sessions:[{sessionNumber:7,status:'available',portalTarget:{id:'8007',startsAt:'2026-11-04 18:30:00'}}]}};
   if(path.endsWith('/assign-to-classes')){
    if(++window.assignAttempts===1)throw Error('Mất kết nối khi chốt phiên bản');
    return {sourceRevision:4,sourceHash:'h4',delivery:{results:options.body.targets.map(target=>({...target,ok:true,
      delivery:{...target,publicToken:crypto.randomUUID(),formVersionId:'v',rosterCount:2}}))}};
   }
   if(path==='/teacher/form-publications')return {publications:[]};return {entries:[]};
  };
  const dialog=createAssignmentDialog({request,getClasses:()=>[{class_id:'a',class_name:'Lớp giả'}],getPreferredClass:()=> 'a'});
  window.lib=createFormLibrary({host,request,onAssign:e=>dialog.open(e)});await window.lib.refresh();window.lib.setDrafts([window.d]);
 });
 await page.getByRole('tab',{name:/Kho cá nhân/}).click();await page.getByRole('button',{name:'Giao bài',exact:true}).click();const dialog=page.locator('.thuy-assignment-dialog');await dialog.waitFor();
 assert.equal(await page.evaluate(()=>window.requests.some(r=>r.path.endsWith('/assign-to-classes'))),false);
 await dialog.getByRole('button',{name:'Đóng',exact:true}).click();await page.getByRole('button',{name:'Giao bài',exact:true}).click();await dialog.getByLabel('Chọn buổi học 1').selectOption('7');
 await dialog.getByRole('button',{name:'Giao bài',exact:true}).click();await dialog.getByRole('status').filter({hasText:'Mất kết nối khi chốt phiên bản'}).waitFor();assert.equal(await dialog.locator('.thuy-delivery-row').count(),0);
 const locked=dialog.getByRole('button',{name:'Chờ đối soát',exact:true});assert.equal(await locked.isDisabled(),true);
 const calls=await page.evaluate(()=>window.requests);
 const assignments=calls.filter(r=>r.path.endsWith('/assign-to-classes'));
 assert.equal(assignments.length,1);
 assert.equal(assignments[0].body.expectedRevision,4);assert.equal(assignments[0].body.expectedHash,'h4');
 assert.equal(assignments[0].body.confirmedAnswers,true);
 assert.equal(calls.some(r=>/\/(?:approve|publish-library|assign|from-source)$/.test(r.path)||r.path.includes('form-library/')),false);
});

test('Kho cá nhân: cảnh báo key chưa xử lý chỉ rõ câu; xác nhận đúng nội dung mới mở giao',{timeout:30000},async t=>{
 const {page}=await fixture(t);await page.evaluate(async()=>{
  const {createFormLibrary}=await import('/progress-log/teacher-form-library.js'),{reviewContent}=await import('/progress-log/docs-import-review.js');const host=document.querySelector('#formDraftEditor');for(let p=host;p;p=p.parentElement)p.hidden=false;
  const item={itemVersionId:'q',prompt:'Câu thiếu key',graderType:'exact_option'};window.d={id:'private',revision:1,definition:{title:'Thiếu key',blocks:[{items:[item]}]},gradingKey:{items:{},importReviews:{q:{keyStatus:'missing'}}}};window.opened=0;
  window.resolveReview=()=>{window.d.gradingKey.importReviews.q.reviewedContent=reviewContent(item,window.d.gradingKey);};
  const lib=createFormLibrary({host,request:async()=>({draft:structuredClone(window.d)}),onAssign:()=>window.opened++});await lib.refresh();lib.setDrafts([window.d]);
 });await page.getByRole('tab',{name:/Kho cá nhân/}).click();await page.getByRole('button',{name:'Giao bài',exact:true}).click();await page.getByRole('status').filter({hasText:'Chưa giao vì còn 1 câu cần xác nhận đáp án'}).waitFor();assert.equal(await page.evaluate(()=>window.opened),0);await page.evaluate(()=>window.resolveReview());await page.getByRole('button',{name:'Giao bài',exact:true}).click();await page.waitForFunction(()=>window.opened===1);
});

test('Kho cá nhân: thiếu key câu 24 sau cuộn có một đường sửa ngay cạnh Giao bài',{timeout:45000},async t=>{
 const {page}=await editorFixture(t);
 await page.evaluate(async()=>{
  const {newEditorItem,newEditorPayload}=await import('/progress-log/teacher-form-editor.js');
  const payload=newEditorPayload('Nháp mục tiêu 30 câu');
  payload.definition.courseCode='56';
  payload.definition.blocks[0].items=Array.from({length:30},(_,index)=>{
   const item=newEditorItem(index===23?'mcq':'reflection',index+1);
   item.itemVersionId='q'+(index+1);item.prompt='Nội dung câu '+(index+1);item.skillCodes=['general'];
   return item;
  });
  payload.gradingKey.importReviews={q24:{keyStatus:'missing',sourceLabel:'Nguồn giả câu 24',messages:['Chưa có đáp án xác nhận.']}};
  const target={...payload,id:'private',scope:'personal',revision:4,contentHash:'h4',status:'draft',classId:'a',sessionNumber:7};
  window.testDrafts=Array.from({length:32},(_,index)=>({id:'filler-'+index,scope:'personal',revision:1,contentHash:'f'+index,status:'draft',
   definition:{title:'Phiếu giả '+String(index).padStart(2,'0'),blocks:[{items:[]}]},gradingKey:{items:{}}}));
  window.testDrafts.push(target);window.targetDraft=target;
  window.editor.clear();window.editor.setWorkspace({classes:[{class_id:'a',class_name:'Lớp mẫu'}],assignments:[],classId:'a',sessionNumber:7});
 });
 await page.getByRole('tab',{name:/Kho cá nhân/}).click();
 const list=page.locator('.thuy-library-scroll'),row=list.locator('[data-entry-id="private"]');
 assert.ok(await list.locator('tbody tr').count()>=33,'Kho phải đủ dài để cuộn');
 const assign=row.getByRole('button',{name:'Giao bài',exact:true});
 await assign.scrollIntoViewIfNeeded();
 const initial=await assign.boundingBox(),height=await page.evaluate(()=>innerHeight);
 assert.ok(initial&&initial.y>=0&&initial.y+initial.height<=height,'Nút Giao bài phải nằm thật trong viewport sau cuộn');
 assert.equal(await page.evaluate(()=>window.scrollY>0||document.querySelector('.thuy-library-scroll')?.scrollTop>0),true,'Phải có cuộn thật');
 await assign.click();
 const notice=row.getByRole('status').filter({hasText:'Chưa giao vì còn 1 câu cần xác nhận đáp án'});
 await notice.waitFor();
 const repair=notice.getByRole('button',{name:/Đến câu 24/});
 assert.equal(await notice.getByRole('button').count(),1,'Chỉ một đường sửa cho lỗi đang chặn');
 const actionBox=await assign.boundingBox(),noticeBox=await notice.boundingBox(),repairBox=await repair.boundingBox();
 assert.ok(actionBox&&noticeBox&&repairBox,'Lý do và nút sửa phải hiển thị');
 // Viền hộp thông báo có thể làm tròn lệch dưới 1 CSS px; hai nút vẫn phải nằm trọn viewport.
 assert.ok([actionBox,repairBox].every(box=>box.y>=0&&box.y+box.height<=height)&&noticeBox.y>=0&&noticeBox.y+noticeBox.height<=height+1,'Cả thao tác, lý do và đường sửa phải cùng viewport: '+JSON.stringify({actionBox,noticeBox,repairBox,height}));
 console.log('PC001_VIEWPORT '+JSON.stringify({actionBox,noticeBox,repairBox,height}));
 await shot(page,'pc001-key-warning');
 assert.ok(noticeBox.y-actionBox.y<180,'Lý do phải ở cạnh thao tác giao');
 assert.equal(await page.locator('.thuy-assignment-dialog').count(),0,'Chưa được mở giao bài');
 await repair.click();
 const question=page.locator('.thuy-editor-question[data-question="q24"]');
 await question.waitFor();
 assert.equal(await page.evaluate(()=>document.activeElement?.closest('[data-question]')?.dataset.question),'q24','Đường sửa phải đưa focus tới đúng câu');
 assert.equal(await page.evaluate(()=>window.editor.getPayload().definition.blocks[0].items.length),30,'Nháp phải giữ đủ 30 câu');
 assert.equal(await page.evaluate(()=>window.targetDraft.definition.blocks[0].items.length),30,'Nguồn nháp không bị thay đổi');
});

test('Kho cá nhân: chọn key câu 24 bật xác nhận ngay và sửa lại làm mất hiệu lực',{timeout:45000},async t=>{
 const {page}=await editorFixture(t);
 await page.evaluate(async()=>{
  const {newEditorItem,newEditorPayload}=await import('/progress-log/teacher-form-editor.js');
  const payload=newEditorPayload('Nháp kiểm key 30 câu');
  payload.definition.courseCode='56';
  payload.definition.blocks[0].items=Array.from({length:30},(_,index)=>{
   const item=newEditorItem(index===23?'mcq':'reflection',index+1);
   item.itemVersionId='q'+(index+1);item.prompt='Nội dung câu '+(index+1);item.skillCodes=['general'];
   return item;
  });
  payload.gradingKey.importReviews={q24:{keyStatus:'missing',sourceLabel:'Nguồn giả câu 24',messages:['Chưa có đáp án xác nhận.']}};
  window.saved={...payload,id:'draft-fixture',scope:'personal',classId:'a',sessionNumber:7,revision:1,status:'draft',contentHash:'h1'};
  window.editor.openDraft(window.saved);
  window.calls=[];
  // Giữ timer autosave lại để chỉ đo phản hồi đồng bộ của thao tác chọn đáp án.
  window.nativeSetTimeout=window.setTimeout;window.heldAutosaves=[];
  window.setTimeout=(callback,delay,...args)=>delay===1800?(window.heldAutosaves.push(()=>callback(...args)),-window.heldAutosaves.length):window.nativeSetTimeout(callback,delay,...args);
 });
 const question=page.locator('.thuy-editor-question[data-question="q24"]');
 const confirm=question.getByRole('button',{name:'Tôi đã xử lý và xác nhận key / chế độ không chấm'});
 assert.equal(await confirm.isDisabled(),true,'Chưa chọn key thì không được xác nhận');
 await question.getByRole('radio',{name:'Đáp án đúng A câu 24'}).check();
 assert.equal(await confirm.isEnabled(),true,'Chọn key phải bật xác nhận ngay, trước autosave hoặc mở lại');
 assert.equal(await page.evaluate(()=>window.calls.some(call=>call.path==='/teacher/form-drafts/draft-fixture'&&call.body)),false,'Chưa dựa vào autosave');
 await confirm.click();
 let state=await page.evaluate(()=>({payload:window.editor.getPayload(),saved:window.saved}));
 assert.equal(state.payload.gradingKey.items.q24.expectedOptionId,'A');
 assert.ok(state.payload.gradingKey.importReviews.q24.reviewedContent,'Xác nhận đúng nội dung hiện tại');
 assert.equal(state.payload.definition.blocks[0].items.length,30);
 assert.equal(state.payload.definition.blocks[0].items[0].prompt,'Nội dung câu 1');
 await question.getByRole('radio',{name:'Đáp án đúng B câu 24'}).check();
 assert.equal(await question.locator('[data-key-review]').getAttribute('role'),'alert','Đổi key phải làm xác nhận cũ mất hiệu lực');
 assert.equal(await confirm.isEnabled(),true,'Cần xác nhận lại key mới');
 await confirm.click();
 assert.equal(await question.locator('[data-key-review]').getAttribute('role'),'status');
 await question.getByRole('textbox',{name:'Nội dung câu hỏi'}).fill('Nội dung câu 24 đã sửa');
 assert.equal(await question.locator('[data-key-review]').getAttribute('role'),'alert','Đổi nội dung cũng làm xác nhận mất hiệu lực');
 state=await page.evaluate(()=>window.editor.getPayload());
 assert.equal(state.definition.blocks[0].items.length,30);
 assert.equal(state.definition.blocks[0].items[0].prompt,'Nội dung câu 1');
 assert.equal(state.gradingKey.items.q24.expectedOptionId,'B');
});

test('Kho cá nhân: phiên bản đổi hoặc máy chủ từ chối duyệt không được giao',{timeout:30000},async t=>{
 const {page}=await fixture(t);await page.evaluate(async()=>{
  const {createAssignmentDialog}=await import('/progress-log/teacher-assignment-dialog.js');window.calls=[];window.scenario='stale';
  window.d={id:'d',revision:4,contentHash:'h4',status:'draft',definition:{formVersionId:'v',blocks:[]}};
  window.dialog=createAssignmentDialog({getClasses:()=>[{class_id:'a',class_name:'Lớp giả'}],getPreferredClass:()=> 'a',request:async path=>{window.calls.push(path);if(path.startsWith('/teacher/form-ai-review?'))return {hash:'h4',required:false};if(path.startsWith('/teacher/assignment-sessions'))return {availability:{classId:'a',rosterStatus:'verified',scheduleStatus:'ready',sessions:[{sessionNumber:7,status:'available',portalTarget:{id:'8007',startsAt:'2026-11-04 18:30:00'}}]}};
   if(path.endsWith('/assign-to-classes'))throw Error(window.scenario==='stale'?'Phiếu đã được chỉnh sửa':'Không có quyền duyệt hoặc còn thiếu đáp án');
   throw Error('Tuyến ngoài fixture');}});
  window.open=()=>window.dialog.open({id:window.d.id,source:'personal',title:'Nháp riêng',draft:window.d,detail:structuredClone(window.d),definition:window.d.definition,sessionNumber:7});window.open();
 });const dialog=page.locator('.thuy-assignment-dialog');await dialog.getByLabel('Chọn buổi học 1').selectOption('7');await dialog.getByRole('button',{name:'Giao bài',exact:true}).click();await dialog.getByRole('status').filter({hasText:'Phiếu đã được chỉnh sửa'}).waitFor();assert.equal(await page.evaluate(()=>window.calls.some(p=>p.endsWith('/approve'))),false);
 await dialog.getByRole('button',{name:'Đóng',exact:true}).click();await dialog.waitFor({state:'detached'});await page.evaluate(()=>window.open());
 assert.equal(await dialog.getByRole('button',{name:'Chờ đối soát'}).isDisabled(),true);
 assert.equal(await page.evaluate(()=>window.calls.filter(p=>p.endsWith('/assign-to-classes')).length),1);
 await dialog.getByRole('button',{name:'Đóng',exact:true}).click();await dialog.waitFor({state:'detached'});
 await page.evaluate(()=>{window.scenario='denied';window.d.id='other';window.open();});
 await dialog.getByLabel('Chọn buổi học 1').selectOption('7');await dialog.getByRole('button',{name:'Giao bài',exact:true}).click();await dialog.getByRole('status').filter({hasText:'Không có quyền duyệt hoặc còn thiếu đáp án'}).waitFor();assert.equal(await page.evaluate(()=>window.calls.some(p=>p.endsWith('/publish-library')||p.endsWith('/assign'))),false);assert.equal(await dialog.locator('.thuy-delivery-row').count(),0);
});

test('T18 Tạo bài thêm một lần vào nháp giữ câu cũ; lưu lỗi thử lại không gọi AI lần hai',{timeout:45000},async t=>{
 const {page}=await editorFixture(t);
 const before=await page.evaluate(()=>window.editor.getPayload().definition.blocks[0].items[0].itemVersionId);
 await page.evaluate(()=>{window.failAiSave=true;});
 await page.getByRole('button',{name:'Nhập đề có sẵn bằng AI',exact:true}).click();
 const ai=page.locator('.thuy-editor-ai');assert.equal(await ai.locator('input[type=file],input[type=url]').count(),0);
 await ai.getByLabel('Nội dung câu hỏi có sẵn',{exact:true}).fill('Question alpha\nAnswer: B\nQuestion beta');
 await ai.getByRole('button',{name:'Nhập đề',exact:true}).click();
 await ai.getByRole('button',{name:'Thử lưu nháp',exact:true}).waitFor();
 assert.equal(await page.evaluate(()=>window.editor.getPayload().definition.blocks[0].items.length),3);
 await ai.getByRole('button',{name:'Thử lưu nháp',exact:true}).click();await ai.getByText('Đã lưu các câu vừa tạo. Bạn có thể đóng để kiểm nội dung.',{exact:true}).waitFor();
 await readable(ai.getByRole('status'));
 assert.equal(await page.evaluate(()=>window.calls.filter(c=>c.path.endsWith('/ai-import-preview')).length),1);
 assert.equal(await page.evaluate(()=>window.saved.definition.blocks[0].items[0].itemVersionId),before);
 assert.equal(await page.evaluate(()=>window.saved.definition.blocks.length),1);
 await shot(page,'ai-recovered');await ai.getByRole('button',{name:'Đóng AI',exact:true}).click();
 await page.getByRole('button',{name:'Lưu vào Kho cá nhân',exact:true}).click();
 await page.getByText(/Đã lưu vào Kho cá nhân/).first().waitFor();
 assert.equal(await page.locator('.thuy-authoring').isVisible(),true);await shot(page,'publish-personal-library');
});

test('AI lỗi cuối giữ nguồn/câu cũ, mở lại và thử lại thêm đúng một lần',{timeout:45000},async t=>{
 const {page}=await editorFixture(t),source='Nội dung nguồn giữ nguyên khi AI đã thử hai lần';
 const before=await page.evaluate(()=>window.editor.getPayload());
 await page.evaluate(()=>{window.aiFailure='AI trả cấu trúc chưa hợp lệ. Đã thử 2 lần. Nội dung nguồn và bản nháp được giữ nguyên.';});
 await page.getByRole('button',{name:'Nhập đề có sẵn bằng AI',exact:true}).click();let ai=page.locator('.thuy-editor-ai');
 await ai.getByLabel('Nội dung câu hỏi có sẵn').fill(source);await ai.getByRole('button',{name:'Nhập đề',exact:true}).click();
 await ai.getByRole('status').getByText(/Đã thử 2 lần/).waitFor();
 assert.deepEqual(await page.evaluate(()=>window.editor.getPayload()),before);assert.equal(await ai.getByLabel('Nội dung câu hỏi có sẵn').inputValue(),source);
 await ai.getByRole('button',{name:'Đóng AI',exact:true}).click();await page.getByRole('button',{name:'Nhập đề có sẵn bằng AI',exact:true}).click();ai=page.locator('.thuy-editor-ai');
 assert.equal(await ai.getByLabel('Nội dung câu hỏi có sẵn').inputValue(),source);
 await page.evaluate(()=>{window.aiFailure='';});await ai.getByRole('button',{name:'Nhập đề',exact:true}).click();await ai.waitFor({state:'detached'});
 assert.equal(await page.evaluate(()=>window.saved.definition.blocks[0].items.length),3);assert.deepEqual(await page.evaluate(()=>window.saved.definition.blocks[0].items.slice(1).map(i=>i.kind)),['exercise','survey']);
});

test('mất kết nối AI báo tiếng Việt, giữ nguồn và câu cũ để thử lại',{timeout:45000},async t=>{
 const {page}=await editorFixture(t);const before=await page.evaluate(()=>window.editor.getPayload());
 await page.evaluate(()=>{window.aiNetworkFailure=true;});await page.getByRole('button',{name:'Nhập đề có sẵn bằng AI',exact:true}).click();const ai=page.locator('.thuy-editor-ai');
 await ai.getByLabel('Nội dung câu hỏi có sẵn').fill('Nguồn giữ lại khi mất mạng');await ai.getByRole('button',{name:'Nhập đề',exact:true}).click();
 await ai.getByRole('status').getByText(/Không kết nối được máy chủ/).waitFor();
 assert.doesNotMatch(await ai.getByRole('status').innerText(),/Failed to fetch/);assert.match(await ai.getByRole('status').innerText(),/giữ nguyên/);
 assert.equal(await ai.getByLabel('Nội dung câu hỏi có sẵn').inputValue(),'Nguồn giữ lại khi mất mạng');assert.deepEqual(await page.evaluate(()=>window.editor.getPayload()),before);assert.equal(await ai.getByRole('button',{name:'Nhập đề',exact:true}).isEnabled(),true);
});

test('nguồn dài qua giới hạn cũ dùng đủ thời gian, quá 60000 bị chặn trước API',{timeout:45000},async t=>{
 const {page}=await editorFixture(t);await page.clock.install();await page.getByRole('button',{name:'Nhập đề có sẵn bằng AI',exact:true}).click();const ai=page.locator('.thuy-editor-ai');
 await ai.getByLabel('Nội dung câu hỏi có sẵn').fill('x'.repeat(60001));await ai.getByRole('button',{name:'Nhập đề',exact:true}).click();
 await ai.getByRole('status').getByText(/60.000 ký tự/).waitFor();assert.equal(await page.evaluate(()=>window.calls.filter(c=>c.path.endsWith('/ai-import-preview')).length),0);
 await page.evaluate(()=>{window.holdAi=true;});await ai.getByLabel('Nội dung câu hỏi có sẵn').fill('x'.repeat(20001));await ai.getByRole('button',{name:'Nhập đề',exact:true}).click();
 await page.waitForFunction(()=>Boolean(window.releaseAi));assert.match(await ai.getByRole('status').innerText(),/4–5 phút/);
 await page.clock.runFor(140000);assert.equal(await ai.getByRole('button',{name:'Nhập đề',exact:true}).isDisabled(),true);assert.doesNotMatch(await ai.getByRole('status').innerText(),/hết thời gian|Chưa nhập được/);
 await ai.getByRole('button',{name:'Đóng AI',exact:true}).click();await page.evaluate(()=>window.releaseAi());
});

test('kết quả chưa phân mode từng câu bị chặn nguyên lô',{timeout:45000},async t=>{
 const {page}=await editorFixture(t);await page.evaluate(()=>{window.invalidAiKinds=true;});
 const before=await page.evaluate(()=>window.editor.getPayload());
 await page.getByRole('button',{name:'Nhập đề có sẵn bằng AI',exact:true}).click();const ai=page.locator('.thuy-editor-ai');
 await ai.getByLabel('Nội dung câu hỏi có sẵn').fill('Câu nguồn');await ai.getByRole('button',{name:'Nhập đề',exact:true}).click();
 await ai.getByRole('status').getByText(/Chưa xác định được cách chấm của từng câu/).waitFor();assert.deepEqual(await page.evaluate(()=>window.editor.getPayload()),before);
});

test('xem trước cho phép ô đáp án trống, xuất bản vẫn yêu cầu xử lý',{timeout:45000},async t=>{
 const {page}=await editorFixture(t);
 await page.evaluate(async()=>{const {newEditorItem}=await import('/progress-log/teacher-form-editor.js');const gap=newEditorItem('gapfill',2),ids=[crypto.randomUUID(),crypto.randomUUID()];gap.kind='exercise';gap.skillCodes=['general'];gap.graderType='accepted_text_sequence';gap.maxScore=2;gap.prompt='Điền vào hai chỗ trống';gap.interactionConfig.blankIds=ids;window.saved.definition.blocks[0].items.push(gap);window.saved.gradingKey.authoringState={[gap.itemVersionId]:{answerRows:Object.fromEntries(ids.map(id=>[id,[{id:crypto.randomUUID(),value:''}]]))}};window.editor.openDraft(window.saved);});
 await page.getByRole('button',{name:'Xem trước',exact:true}).click();await page.locator('.thuy-worksheet-preview iframe').waitFor();
 assert.equal(await page.evaluate(()=>window.calls.filter(c=>c.path.endsWith('/preview-grant')).length),1);
 await page.keyboard.press('Escape');await page.getByRole('button',{name:'Lưu vào Kho cá nhân',exact:true}).click();await page.locator('[data-answer-row][aria-invalid="true"]').first().waitFor();
 assert.equal(await page.evaluate(()=>window.calls.filter(c=>c.path.endsWith('/approve')||c.path.endsWith('/publish-library')).length),0);
});

test('T19 Xem trước tại chỗ lỗi grant thử lại và Escape trả focus không mở tab mới',{timeout:30000},async t=>{
 const {page,context}=await editorFixture(t);await page.evaluate(()=>{window.failGrant=true;});
 await page.getByRole('button',{name:'Xem trước',exact:true}).click();
 const preview=page.locator('.thuy-worksheet-preview');await preview.getByRole('button',{name:'Thử mở lại',exact:true}).waitFor();
 await preview.getByRole('button',{name:'Thử mở lại',exact:true}).click();
 await preview.locator('iframe').waitFor();assert.match(await preview.locator('iframe').getAttribute('src'),/view=worksheet#grant=fixture/);
 assert.equal(context.pages().length,1);await page.keyboard.press('Escape');
 assert.equal(await page.getByRole('button',{name:'Xem trước',exact:true}).evaluate(e=>e===document.activeElement),true);
});

test('T19 lỗi dịch vụ demo hiện trong iframe và thử lại tại chỗ không gọi lớp thật',{timeout:45000},async t=>{
 const {page,context,origin}=await editorFixture(t);let calls=0;
 await context.route('**/progress-log/demo/config.js*',route=>route.fulfill({contentType:'text/javascript',body:'window.PROGRESS_LOG_CONFIG={API_BASE_URL:'+JSON.stringify(origin) +',DEMO_MODE:true};'}));
 await context.route('**/api/demo/runs',route=>{calls++;return route.fulfill({status:503,contentType:'application/json',body:JSON.stringify({ok:false,message:'Dịch vụ demo mẫu tạm lỗi'})});});
 await page.getByRole('button',{name:'Xem trước',exact:true}).click();const frame=page.frameLocator('.thuy-worksheet-preview iframe');
 const retry=frame.getByRole('button',{name:'Thử mở lại phiếu',exact:true});await retry.waitFor();await readable(frame.locator('#notice'));
 await retry.click();await retry.waitFor();assert.equal(calls,2);assert.equal(context.pages().length,1);
});

test('T18 đóng AI khi đang chờ không áp phản hồi muộn vào phiếu',{timeout:30000},async t=>{
 const {page}=await editorFixture(t);await page.evaluate(()=>{window.holdAi=true;});
 await page.getByRole('button',{name:'Nhập đề có sẵn bằng AI',exact:true}).click();const ai=page.locator('.thuy-editor-ai');
 await ai.getByLabel('Nội dung câu hỏi có sẵn').fill('Nội dung giữ khi đóng');await ai.getByRole('button',{name:'Nhập đề',exact:true}).click();
 await page.waitForFunction(()=>Boolean(window.releaseAi));await ai.getByRole('button',{name:'Đóng AI',exact:true}).click();await page.evaluate(()=>window.releaseAi());
 await page.waitForFunction(()=>!document.querySelector('.editor-actions').getAttribute('aria-busy')||document.querySelector('.editor-actions').getAttribute('aria-busy')==='false');
 assert.equal(await page.evaluate(()=>window.editor.getPayload().definition.blocks[0].items.length),1);
});

test('T17 tab loại trừ panel trong vùng kết quả; ba cập nhật giữ node và vị trí; tiến độ không mở người',{timeout:30000},async t=>{
 const {page}=await fixture(t);
 await page.evaluate(async()=>{
  const e=Object.fromEntries([...document.querySelectorAll('[id]')].map(n=>[n.id,n]));
  const {mountThuyTeacherLayout,renderThuyRoster,showThuyDetail}=await import('/progress-log/thuy-live/teacher-view.js');
  window.layout=mountThuyTeacherLayout(e,{onMode:mode=>{window.layout.setMode(mode);window.render(mode);},onClass(){},onHome(){}});
  e.teacherWorkspace.hidden=e.dashboardPanel.hidden=false;window.layout.setPanel('dashboard');
  e.dashboardTitle.textContent='Buổi 7 Phiếu mẫu';e.blockControls.textContent='Phần 1 mở · Phần 2 mở';
  window.people=Array.from({length:20},(_,i)=>({studentRef:'s'+i,name:'Học viên '+i,checkpoints:[]}));
  window.render=mode=>renderThuyRoster(e.studentList,{dashboard:{assignmentId:'sample',students:window.people,definition:{blocks:[]}},liveByStudent:new Map(),mode,onQuery(){},onFilter(){},onOpen:s=>{e.draftStudentName.textContent=s.name;e.draftAnswers.innerHTML='<textarea aria-label="Nhận xét mẫu"></textarea>';showThuyDetail(e.draftDialog);}});
  window.render('progress');
 });
 await page.locator('[data-student=s0]').click();assert.equal(await page.locator('#draftDialog').isVisible(),false);
 await page.getByRole('button',{name:'Kết quả',exact:true}).click();
 assert.equal(await page.locator('#classInsightSection').isVisible(),true);assert.equal(await page.locator('#studentList').isVisible(),false);
 await page.getByRole('tab',{name:'Nhận xét cá nhân',exact:true}).click();
 assert.equal(await page.locator('#classInsightSection').isVisible(),false);
 const hero=await page.locator('.thuy-session-header').boundingBox();await page.locator('[data-student=s0]').click();
 const list=await page.locator('#studentList').boundingBox(),panel=await page.locator('#draftDialog').boundingBox(),after=await page.locator('.thuy-session-header').boundingBox();
 assert.deepEqual(after,hero);assert.ok(panel.x>list.x);assert.ok(Math.abs(panel.y-list.y)<3);assert.ok(Math.abs(panel.width-list.width)<3);
 await page.getByLabel('Nhận xét mẫu').fill('Giữ đúng nháp và vùng đọc');
 await page.evaluate(()=>{window.stable=document.querySelector('[data-student=s0]');});
 for(let i=0;i<3;i++)await page.evaluate(()=>window.render('results'));
 assert.equal(await page.evaluate(()=>window.stable===document.querySelector('[data-student=s0]')),true);
 assert.equal(await page.getByLabel('Nhận xét mẫu').inputValue(),'Giữ đúng nháp và vùng đọc');
 await shot(page,'results-split-desktop');
 await page.setViewportSize({width:390,height:844});assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);await shot(page,'results-split-mobile');
});

test('T17 thống kê câu trái tỷ lệ phải và cấu trúc câu dùng chung bản học viên',{timeout:30000},async t=>{
 const {page}=await fixture(t);
 await page.evaluate(async()=>{
  const e=Object.fromEntries([...document.querySelectorAll('[id]')].map(n=>[n.id,n]));
  const {mountThuyTeacherLayout}=await import('/progress-log/thuy-live/teacher-view.js');
  const layout=mountThuyTeacherLayout(e,{onMode(){},onClass(){},onHome(){}});layout.setPanel('dashboard');layout.setMode('results');
  const host=document.querySelector('#questionAnalytics');for(let p=host;p;p=p.parentElement)p.hidden=false;
  const {renderThuyAnalytics}=await import('/progress-log/thuy-live/question-analytics.js');
  const {newEditorItem}=await import('/progress-log/teacher-form-editor.js');
  const types=['mcq','multi','matching','dropdown','gapfill','numbered_short_texts','reflection','self_reported_score'];
  const items=types.map((type,index)=>{const i=newEditorItem(type,index+1);i.skillCodes=['reading'];i.prompt='Đề nguyên văn dạng '+type;return i;});
  window.analyticsDefinition={blocks:[{title:'Phần bài tập',items}]};
  window.analyticsData={submittedCount:14,rosterCount:18,items:items.map(i=>({...i,objective:i.graderType!=='none',correctOptionIds:['B'],correctAnswer:['Phương án B'],counts:{incorrect:9,graded:14,answered:14,visible:18,pending:0,manual:0,ungraded:0,hidden:0}}))};
  window.renderStats=()=>renderThuyAnalytics(host,window.analyticsData,{definition:window.analyticsDefinition});window.renderStats();
 });
 assert.equal(await page.getByText('Thống kê theo câu hỏi · 4',{exact:true}).count(),1);
 const first=page.locator('.thuy-question-select').first();const left=await first.locator('.thuy-question-copy').boundingBox(),right=await first.locator('.thuy-question-stats').boundingBox();assert.ok(right.x>left.x+left.width);
 assert.match(await first.locator('.thuy-question-stats').innerText(),/9\/14 sai/);assert.match(await first.locator('.thuy-question-stats').innerText(),/64,3% sai/);
 assert.deepEqual(await page.locator('.thuy-question-detail .choice-key').allTextContents(),['A','B']);
 assert.equal(await page.locator('.thuy-question-detail .feedback-correct .choice-feedback').innerText(),'Đáp án đúng');
 await page.evaluate(()=>{window.statsNode=document.querySelector('.thuy-question-card');});for(let i=0;i<3;i++)await page.evaluate(()=>window.renderStats());
 assert.equal(await page.evaluate(()=>window.statsNode===document.querySelector('.thuy-question-card')),true);
 for(const row of await page.locator('.thuy-question-select').all())await row.click();
 await shot(page,'question-statistics');
});
