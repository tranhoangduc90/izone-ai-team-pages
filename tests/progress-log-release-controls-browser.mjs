// Chrome thao tác thật trên các mô-đun mới; API giả có trạng thái, mọi mạng ngoài bị chặn.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve,extname,sep} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createRequire} from 'node:module';
const {chromium}=createRequire('C:/Users/ADMIN/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/package.json')('playwright');
const root=fileURLToPath(new URL('../',import.meta.url));
test('Gia hạn giữ chữ khi lỗi/đóng; kho cả hàng, sửa ở đầu; bộ soạn đủ dạng và chữa bài theo quyền',{timeout:60000},async()=>{
 const server=createServer(async(req,res)=>{try{
  const path=new URL(req.url,'http://local').pathname;
  if(path==='/check'){res.setHeader('content-type','text/html');return res.end('<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><link rel="stylesheet" href="/progress-log/styles.css"><link rel="stylesheet" href="/progress-log/thuy-live/styles.css"><link rel="stylesheet" href="/progress-log/thuy-live/revisions.css"><body class="thuy-live thuy-teacher"><main><section id="manage"></section><section id="bank"></section><section id="editor"></section><section id="feedback"></section></main>');}
  const file=resolve(root,'.'+path);if(!file.startsWith(resolve(root)+sep))throw Error('Denied');res.setHeader('content-type',extname(file)==='.css'?'text/css':'text/javascript');res.end(await readFile(file));
 }catch{res.writeHead(404);res.end();}});await new Promise(done=>server.listen(0,'127.0.0.1',done));
 const browser=await chromium.launch({channel:'chrome',headless:true}),page=await browser.newPage({viewport:{width:1440,height:1000}});page.setDefaultTimeout(5000);const errors=[];
 page.on('pageerror',error=>errors.push(error.message));page.on('dialog',dialog=>dialog.accept());
 try{await page.goto(`http://127.0.0.1:${server.address().port}/check`);
 await page.evaluate(async()=>{
  const {mountAssignmentManagement}=await import('/progress-log/thuy-live/assignment-management.js');window.requests=[];window.failWrite=true;window.changed=[];
  mountAssignmentManagement({host:document.querySelector('#manage'),getContext:()=>({assignmentId:'assignment-a',classId:'1294',className:'Lớp thử',sessionNumber:11,title:'Phiếu thử'}),
   request:async(path,options={})=>{window.requests.push({path,...options});if(options.method==='POST'){if(window.failWrite)throw Error('Lỗi mạng kiểm thử');return {management:{revision:1}};}return {management:{revision:0,status:'published'},assignments:[]};},onChanged:async(context,action)=>window.changed.push(action)});
 });
 await page.getByRole('button',{name:'Gia hạn',exact:true}).click();await page.getByLabel('Hạn mới (giờ Việt Nam)',{exact:true}).fill('2026-10-24T12:00');await page.getByLabel('Lý do',{exact:true}).fill('Lớp gặp sự cố mạng');
 await page.getByRole('button',{name:'Gia hạn cho cả lớp',exact:true}).click();await page.getByRole('status').filter({hasText:'Lỗi mạng kiểm thử'}).waitFor();
 await page.keyboard.press('Escape');await page.getByRole('button',{name:'Gia hạn',exact:true}).click();assert.equal(await page.getByLabel('Lý do',{exact:true}).inputValue(),'Lớp gặp sự cố mạng');
 await page.evaluate(()=>window.failWrite=false);await page.getByRole('button',{name:'Gia hạn cho cả lớp',exact:true}).click();await page.waitForFunction(()=>window.changed.length===1);
 const writes=await page.evaluate(()=>window.requests.filter(r=>r.method==='POST'));assert.equal(writes[0].body.operationId,writes[1].body.operationId);assert.equal(writes[1].body.closesAt,'2026-10-24T05:00:00.000Z');
 await page.evaluate(async()=>{const {createFormLibrary}=await import('/progress-log/teacher-form-library.js');window.copied=[];window.canDeleteShared=true;
  const entry={id:'entry-a',title:'Phiếu thư viện thử',itemCount:2,skills:['reading'],createdAt:'2026-10-22T00:00:00Z',sourceRevision:1,contentHash:'a'.repeat(64)};
  window.bank=createFormLibrary({host:document.querySelector('#bank'),request:async path=>path.includes('?')?{entries:[entry],canManageShared:window.canDeleteShared}:{entry:{...entry,definition:{blocks:[{title:'Phần thử',items:[{prompt:'Câu nguồn',options:[]}]}]}}},onCopy:async entry=>window.copied.push(entry.id)});await window.bank.refresh();
 });
 for(const width of [320,390,768,1440]){
  await page.setViewportSize({width,height:900});
  const dashboardRow=page.locator('#bank tbody tr[data-entry-id="entry-a"]');
  const boxes=await dashboardRow.locator('.thuy-library-actions .button').evaluateAll(buttons=>
   buttons.map(button=>{const box=button.getBoundingClientRect();return {top:box.top,height:box.height};}));
  assert.equal(boxes.length,3);
  assert.ok(boxes.every(box=>box.height>=(width<=650?44:36)));
  if(width===1440)assert.equal(new Set(boxes.map(box=>box.top)).size,1);
  const dimensions=await page.locator('#bank .thuy-library-scroll').evaluate(element=>[element.scrollWidth,element.clientWidth]);
  assert.ok(dimensions[0]<=dimensions[1]+1,`Kho chung phải vừa viewport ${width}`);
 }
 const addFromRow=page.locator('#bank').getByRole('button',{name:'Thêm vào kho cá nhân',exact:true});
 await addFromRow.focus();await page.keyboard.press('Enter');await page.getByRole('dialog',{name:'Thêm vào kho cá nhân'}).waitFor();
 await page.keyboard.press('Escape');await page.getByRole('dialog',{name:'Thêm vào kho cá nhân'}).waitFor({state:'hidden'});
 assert.equal(await addFromRow.evaluate(node=>node===document.activeElement),true);
 assert.deepEqual(await page.evaluate(()=>window.copied),[]);
 await page.evaluate(async()=>{window.canDeleteShared=false;await window.bank.refresh();});
 assert.equal(await page.locator('#bank').getByRole('button',{name:'Xóa bài',exact:true}).count(),0);
 await page.locator('#bank tbody tr[data-entry-id="entry-a"]').click({position:{x:4,y:4}});await page.getByRole('dialog').getByRole('button',{name:'Thêm vào kho cá nhân',exact:true}).click();
 await page.getByRole('button',{name:'Tạo bản sao và mở để sửa',exact:true}).click();assert.deepEqual(await page.evaluate(()=>window.copied),['entry-a']);
 await page.evaluate(async()=>{
  const {createFormLibrary}=await import('/progress-log/teacher-form-library.js');
  const host=document.createElement('section');host.id='draft-bank';document.body.append(host);
  const d={id:'draft-x',scope:'izone',revision:3,status:'draft',canUseSharedDraftActions:true,contentHash:'b'.repeat(64),
   definition:{title:'Tên trùng',courseCode:'56',blocks:[]}};
  const existing={id:'old-entry',title:d.definition.title,sourceRevision:1,contentHash:'c'.repeat(64),courseCode:'56',canArchive:true};
  const next={...existing,id:'new-entry',sourceDraftId:d.id,sourceRevision:d.revision,contentHash:d.contentHash,definition:d.definition};
  window.draftLand={d,requests:[],opened:[],assigned:[],clones:[],archived:false,published:false,allowConfirm:false};
  const qa=window.draftLand;
  window.confirm=()=>qa.allowConfirm;
  qa.library=createFormLibrary({host,request:async(path,options={})=>{
   qa.requests.push({path,...options});
   if(path==='/teacher/form-library?scope=izone')return {entries:[qa.published?next:existing],shared:{createCourses:['56'],reviewCourses:['56']}};
   if(path==='/teacher/form-library?scope=personal')return {entries:[]};
   if(path==='/teacher/form-drafts?scope=personal')return {drafts:[]};
   if(path==='/teacher/form-drafts?scope=izone')return {drafts:qa.archived||qa.published?[]:[d]};
   if(path.includes('review-queue'))return {drafts:[{...d,id:'other-draft',canUseSharedDraftActions:false}]};
   if(path==='/teacher/form-drafts/'+d.id)return {draft:d};
   if(path.endsWith('/archive')){qa.archived=true;return {archived:true,id:d.id};}
   if(path.endsWith('/publish-library')){qa.published=true;return {publication:{id:'pub-new',libraryEntryId:next.id,contentHash:d.contentHash}};}
   if(path==='/teacher/form-library/'+next.id)return {entry:next};
   throw Error('Tuyến ngoài fixture: '+path);
  },onCopy:async(entry,opts)=>qa.clones.push({entry:entry.id,...opts}),onOpenDraft:async entry=>qa.opened.push(entry.id),
    onAssign:async entry=>qa.assigned.push({id:entry.id,publication:entry.publication.id,draft:Boolean(entry.draft)})});
  await qa.library.refresh();
 });
 const draftRow=page.locator('#draft-bank tr[data-entry-id="draft-x"]');
 const publicRow=page.locator('#draft-bank tr[data-entry-id="old-entry"]');
 assert.deepEqual(await draftRow.locator('.thuy-library-actions button').allTextContents(),['Giao bài','Thêm vào kho cá nhân','Xóa bài']);
 assert.equal(await publicRow.getByRole('button',{name:'Xóa bài',exact:true}).count(),1);
 assert.equal(await page.locator('#draft-bank tr[data-entry-id="other-draft"] .thuy-library-actions button').count(),0);
 await draftRow.getByRole('button',{name:'Giao bài',exact:true}).click();
 await page.waitForFunction(()=>window.draftLand.opened.length===1);
 assert.equal(await page.evaluate(()=>window.draftLand.requests.filter(r=>r.method==='POST').length),0);
 await draftRow.getByRole('button',{name:'Thêm vào kho cá nhân'}).click();
 await page.getByRole('button',{name:'Tạo bản sao và mở để sửa',exact:true}).click();
 assert.equal(await page.evaluate(()=>window.draftLand.clones[0].entry),'draft-x');
 await page.evaluate(async()=>{const x=window.draftLand;x.library.restoreNavigation({scope:'izone',search:'Tên trùng'});});
 await draftRow.getByRole('button',{name:'Xóa bản nháp Tên trùng'}).click();
 assert.equal(await page.evaluate(()=>window.draftLand.requests.some(r=>r.path.endsWith('/archive'))),false);
 await page.evaluate(()=>window.draftLand.allowConfirm=true);
 await draftRow.getByRole('button',{name:'Xóa bản nháp Tên trùng'}).click();
 await draftRow.waitFor({state:'detached'});
 assert.equal(await publicRow.count(),1);
 assert.equal(await page.evaluate(()=>window.draftLand.requests.find(r=>r.path.endsWith('/archive')).path),'/teacher/form-drafts/draft-x/archive');
 await page.evaluate(async()=>{const x=window.draftLand;x.archived=false;x.d.status='approved';await x.library.refresh();});
 await draftRow.getByRole('button',{name:'Giao bài',exact:true}).click();
 await page.waitForFunction(()=>window.draftLand.assigned.length===1);
 assert.deepEqual(await page.evaluate(()=>window.draftLand.assigned),[{id:'new-entry',publication:'pub-new',draft:false}]);
 await page.evaluate(async()=>{const m=await import('/progress-log/teacher-form-editor.js'),v=m.newEditorPayload('Bộ đủ dạng');window.editor=m.createFormDraftEditor({host:document.querySelector('#editor'),apiRequest:async()=>({drafts:[]})});
  v.definition.blocks[0].items=['mcq','multi','matching','short_answer','reflection'].map((type,index)=>m.newEditorItem(type,index+1));
  v.definition.blocks[0].items[4].interactionConfig.hintText='Gợi ý có sẵn';
  window.editor.openDraft({...v,id:crypto.randomUUID(),classId:'1294',sessionNumber:11,revision:1,status:'draft'});
  const {partFeedback}=await import('/progress-log/thuy-live/part-feedback.js');const b=v.definition.blocks[0],i=b.items[1];window.fb={b,result:{answerRelease:'released',items:[{itemVersionId:i.itemVersionId,maxScore:1,verdict:'correct',rawAnswer:['A','B'],expectedAnswer:['A','B'],explanation:'Lời giải nguồn'}]}};
  document.querySelector('#feedback').append(partFeedback(b,window.fb.result));window.hiddenFeedback=partFeedback(b,{...window.fb.result,answerRelease:'hidden'});
 });
 assert.equal(await page.getByLabel('Đáp án đúng · A · Phương án A',{exact:true}).getAttribute('type'),'checkbox');
 await page.getByLabel('Đáp án đúng · A · Phương án A',{exact:true}).check();assert.equal((await page.evaluate(()=>window.editor.getPayload())).gradingKey.items[(await page.evaluate(()=>window.editor.getPayload())).definition.blocks[0].items[1].itemVersionId].expectedOptionIds[0],'A');
 assert.equal(await page.evaluate(()=>window.hiddenFeedback),null);assert.match(await page.locator('#feedback').innerText(),/Lời giải nguồn/);
 const cleanup=await page.evaluate(async()=>{
  const {createFormLibrary}=await import('/progress-log/teacher-form-library.js'),{createAssignmentDialog}=await import('/progress-log/teacher-assignment-dialog.js');
  const host=document.createElement('section');document.body.append(host);const entry={id:'private-entry',title:'Nội dung phiên GV cũ',sourceDraftId:'draft-a',sourceRevision:1};
  let release,requested;const reached=new Promise(done=>{requested=done;}),hold=new Promise(done=>{release=done;});
  const library=createFormLibrary({host,request:async path=>{if(path.includes('?scope='))return {entries:path.endsWith('izone')?[entry]:[]};if(path.endsWith('/preview-grant')){requested();return hold;}return {entry:{...entry,definition:{blocks:[]}}};},onCopy:()=>{}});
  await library.refresh();host.querySelector('.thuy-library-name').click();await reached;library.clear();release({grant:'late-private-grant'});await new Promise(done=>setTimeout(done,0));
  const libraryGone=!document.querySelector('.thuy-library-detail'),noFrame=!document.querySelector('.thuy-library-preview');
  let releasePlan;const plan=new Promise(done=>{releasePlan=done;});const assign=createAssignmentDialog({request:()=>plan,getClasses:()=>[{class_id:'1294',class_name:'Lớp riêng'}],getPreferredClass:()=>1294});
  assign.open({title:entry.title,definition:{blocks:[]},publication:{id:'pub-a'}});assign.clear();releasePlan({plan:{classId:'1294',totalSessions:1,sessionDates:[]}});await new Promise(done=>setTimeout(done,0));
  return {libraryGone,noFrame,assignmentGone:!document.querySelector('.thuy-assignment-dialog')};
 });assert.deepEqual(cleanup,{libraryGone:true,noFrame:true,assignmentGone:true});
 await page.evaluate(async()=>{
  const {createFormDraftEditor}=await import('/progress-log/teacher-form-editor.js');
  const host=document.createElement('section');host.id='all-deliveries';document.body.append(host);
  window.allDeliveries=createFormDraftEditor({host,libraryEnabled:true,apiRequest:async()=>({entries:[],drafts:[],publications:[]})});
  window.allDeliveries.setWorkspace({classes:[{class_id:'1294',class_name:'Lớp A chưa giao'},{class_id:'1295',class_name:'Lớp B đã giao'}],classId:'1294',assignments:[{assignment_id:'delivery-b',class_id:'1295',class_name:'Lớp B đã giao',session_number:4,title:'Phiếu ngoài lớp đang chọn'}]});
 });
 await page.locator('#all-deliveries').getByRole('tab',{name:'Phiếu đã giao 1',exact:true}).click();
 assert.match(await page.locator('#all-deliveries tbody').innerText(),/Lớp B đã giao · Buổi 4/);
 await page.evaluate(()=>{window.allDeliveries.setContext({classId:'1295'});window.allDeliveries.setContext({classId:'1294'});});
 assert.equal(await page.locator('#all-deliveries tbody tr').count(),1);
 assert.deepEqual(errors,[]);
 }finally{await browser.close();await new Promise(done=>server.close(done));}
});
