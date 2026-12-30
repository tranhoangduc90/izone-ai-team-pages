// Phiên giáo viên và bài làm giả kiểm bảng, khung cạnh danh sách và công bố nhận xét.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,mkdir} from 'node:fs/promises';
import {resolve,extname,sep} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createRequire} from 'node:module';
const {chromium}=(process.env.QA_PLAYWRIGHT_PATH ? createRequire(import.meta.url)(process.env.QA_PLAYWRIGHT_PATH)
 : createRequire('C:/Users/ADMIN/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/package.json')('playwright'));
const root=fileURLToPath(new URL('../',import.meta.url)),uid=n=>`b0000000-0000-4000-8000-${String(n).padStart(12,'0')}`;

test('Thủy GV: bảng một cột điểm danh, đổi người giữ nháp, công bố, X/Esc/ngoài khung và không nhầm popup mới',{timeout:180000},async()=>{
 const server=createServer(async(req,res)=>{try{const file=resolve(root,'.'+new URL(req.url,'http://local').pathname);if(!file.startsWith(resolve(root)+sep))throw Error('Denied');res.setHeader('content-type',{'.html':'text/html; charset=utf-8','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.woff2':'font/woff2'}[extname(file)]||'application/octet-stream');res.end(await readFile(file));}catch{res.writeHead(404);res.end();}});
 await new Promise(done=>server.listen(0,'127.0.0.1',done));const origin=`http://127.0.0.1:${server.address().port}`;
 const browser=await chromium.launch({...(process.env.QA_CHROMIUM_PATH ?
   {executablePath:process.env.QA_CHROMIUM_PATH,args:['--disable-dev-shm-usage','--no-zygote']} : {channel:'chrome'}),headless:true}),ctx=await browser.newContext({serviceWorkers:'block',viewport:{width:1440,height:1000}}),page=await ctx.newPage(),errors=[],writes=[],unexpected=[];
 page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(8000);
 await page.addInitScript(()=>Object.defineProperty(navigator,'clipboard',{value:{writeText:async value=>{window.copiedAssignment=value;}}}));
 const A=uid(1),B=uid(2),id=uid(3),block=uid(4),item=uid(5),comments=new Map();
 const actionCalls=[];
 let savedDraft=null,openedAnswers=false,answerCalls=0;
 const definition={title:'Phiếu từ khóa thử',blocks:[{blockId:block,checkpoint:1,title:'Từ khóa',items:[{itemVersionId:item,maxScore:1,graderType:'exact_option_set',position:1,prompt:'Câu 1 · Câu hỏi',displayNumber:'1',skillCodes:['reflection'],interactionType:'multi_choice_group',layoutType:'keyword_selection',options:[{id:'w1',label:'go'},{id:'w2',label:'go'},{id:'w3',label:'home?'}],interactionConfig:{maxSelections:3}}]}]};
 definition.blocks[0].items.push(...['Scanning','Skimming'].map((prompt,i)=>({itemVersionId:uid(50+i),position:2+i,displayNumber:'2',prompt,interactionType:'short_text_array',layoutType:'numbered_short_texts',groupId:'comparison-reading',interactionConfig:{responseCount:1,sentenceLines:[{title:'Mục đích',parts:['Tìm ','.']}]}})));
 const one=uid(53),many=uid(54),open=uid(55),missingOption=uid(59);
 const options=[{id:uid(56),label:'Nhận ra cách diễn đạt lại'},{id:uid(57),label:'Theo kịp khi đổi chủ đề'}];
 definition.blocks[0].items.push(
  {itemVersionId:one,position:4,prompt:'Tự nhận xét · chọn một',interactionType:'single_choice',options},
  {itemVersionId:many,position:5,prompt:'Tự nhận xét · chọn nhiều',interactionType:'multi_choice_group',options},
  {itemVersionId:open,position:6,prompt:'Ghi chú tự do',interactionType:'long_text'});
 const students=()=>[{studentRef:A,name:'Học viên A',checkpoints:[{blockId:block}],attendanceStatus:'self_confirmed',sessionComment:comments.get(A)||null,portalSync:{status:'complete',readbackAt:new Date().toISOString(),portalStatus:'synced'}},
 {studentRef:B,name:'Học viên B',checkpoints:[],attendanceStatus:null,sessionComment:comments.get(B)||null,portalSync:null}];
 await ctx.route('**/*',async route=>{
  const req=route.request(),u=new URL(req.url());let body;try{body=req.postDataJSON();}catch{}
  const send=value=>route.fulfill({contentType:'application/json',body:JSON.stringify(value)});
  if(u.pathname==='/progress-log/config.js')return route.fulfill({contentType:'text/javascript',body:`window.PROGRESS_LOG_CONFIG={API_BASE_URL:${JSON.stringify(origin)},THUY_PILOT_CLASS_IDS:['1294']};`});
  if(u.origin!==origin)return route.abort();
  if(u.pathname==='/api/auth/session')return send({ok:true,reviewer:{email:'teacher@example.invalid'}});
  if(!u.pathname.startsWith('/api/learning/'))return route.continue();
  const path=u.pathname.slice('/api/learning'.length);
  // Khớp schema router thật: dashboard/live nhận assignment, không nhận assignmentId.
  if(['/teacher/dashboard','/teacher/live-drafts'].includes(path)&&u.searchParams.get('assignment')!==id)
    return route.fulfill({status:400,contentType:'application/json',body:JSON.stringify({ok:false,message:'Dữ liệu gửi lên không hợp lệ.'})});
  if(req.method()!=='GET')writes.push({path,body});
  if(path==='/teacher/options')return send({ok:true,reviewer:{name:'Giảng viên mẫu',email:'teacher@example.invalid'},classes:[{class_id:'1294',class_name:'IC2305'}],assignments:[{assignment_id:id,public_token:id,class_id:'1294',class_name:'IC2305',session_number:11,title:definition.title,status:'published',draft_analytics_enabled:true,live_updates_enabled:true}]});
  if(path==='/teacher/question-library')return send({ok:true,items:[]});
  if(path==='/teacher/form-drafts'&&req.method()==='POST'){savedDraft={...body,id:uid(90),revision:1,status:'draft'};return send({ok:true,draft:savedDraft});}
  if(path==='/teacher/form-drafts/'+uid(90)){if(req.method()==='PUT')savedDraft={...savedDraft,...body,revision:savedDraft.revision+1};return send({ok:true,draft:savedDraft});}
  if(path==='/teacher/form-drafts'||path==='/teacher/form-drafts/review-queue')return send({ok:true,drafts:path.endsWith('review-queue')||!savedDraft?[]:[savedDraft]});
  if(path==='/teacher/blocks/answers'){
   answerCalls++;assert.deepEqual(body,{assignmentId:id,blockId:block});openedAnswers=true;
   return send({ok:true,release:{...body,answersReleased:true}});
  }
  if(path==='/teacher/dashboard')return send({ok:true,dashboard:{assignmentId:id,publicToken:id,title:definition.title,classId:'1294',className:'IC2305',sessionNumber:11,definition,journeyCommentsEnabled:true,
   students:students(),blockReleases:[{blockId:block,checkpoint:1,status:'open',partScores:true,answersReleased:openedAnswers}],classInsights:[]}});
  if(path==='/teacher/live-drafts')return send({ok:true,live:{assignmentId:id,generatedAt:new Date().toISOString(),students:[{studentRef:A,attemptId:uid(8),draftRevision:1,draftResponses:{[item]:['w2'],[one]:[options[0].id],[many]:[options[1].id,missingOption],[open]:missingOption},sessionComment:comments.get(A)||null}]}});
  if(path==='/teacher/journey-plan')return send({ok:true,plan:{classId:'1294',className:'IC2305',totalSessions:11,highestKnownSession:11,revision:1,testSessionNumbers:[],testSources:[],sessionDates:[{sessionNumber:11,date:'2026-10-22',erpSessionId:'35822'}]}});
  if(path==='/teacher/classes/1294/overview')return send({ok:true,overview:{classId:'1294',className:'IC2305',totalSessions:11,counts:{currentStudents:2,complete:0},sessions:[{sessionNumber:11,sessionDate:'2026-10-22'}],students:students().map(student=>({...student,cells:[{sessionNumber:11,status:'not_submitted',sessionComment:student.sessionComment}]}))}});
  if(path.startsWith('/teacher/classes/1294/sessions/11/students/')){
   const student=students().find(person=>person.studentRef===path.split('/').at(-1));
   assert.ok(student,'Chi tiết chỉ đọc đúng học viên đã chọn');
   return send({ok:true,detail:{classId:'1294',sessionNumber:11,sessionDate:'2026-10-22',student,
    status:'not_submitted',assignmentId:id,definition:null,responses:{},gradingItems:[],
    sessionComment:student.sessionComment}});
  }
  if(path.endsWith('/question-analytics'))return send({ok:true,analytics:{assignmentId:id,submittedCount:1,rosterCount:2,items:[{itemVersionId:item,maxScore:1,graderType:'exact_option_set',position:1,prompt:'Câu hỏi gạch chân',objective:false,counts:{roster:2,submitted:1,visible:1,hidden:0,unanswered:0,answered:1,graded:0,correct:0,incorrect:0},choices:[{label:'go',count:1}],students:[{studentRef:A,name:'Học viên A',verdict:'ungraded'}]}]}});
  if(path==='/teacher/session-comments/history'){
   actionCalls.push({action:'history',...Object.fromEntries(u.searchParams)});
   const comment=comments.get(u.searchParams.get('studentRef'));
   return send({ok:true,history:comment?[{...comment,action:'publish',authorDisplayName:'Giảng viên mẫu'}]:[]});
  }
  if(path==='/teacher/student-progress-links/resolve'){
   actionCalls.push({action:'resolve',classId:body.classId,studentRef:body.studentRef});
   return send({ok:true,link:{classId:body.classId,studentRef:body.studentRef,accessId:uid(48),status:'active',accessToken:'fixture-journey-link'}});
  }
  if(path==='/teacher/session-comments/editor')return send({ok:true,classId:u.searchParams.get('classId'),studentRef:u.searchParams.get('studentRef'),sessionNumber:Number(u.searchParams.get('sessionNumber')),comment:comments.get(u.searchParams.get('studentRef'))||null,draft:null});
  if(path==='/teacher/session-comments/send'&&req.method()==='POST'){
   assert.equal(req.headers()['x-izone-csrf'],'1');const note={...body,revision:body.expectedRevision+1,draftRevision:0,visibility:'visible',teacherName:'Giảng viên mẫu',updatedAt:new Date().toISOString()};comments.set(body.studentRef,note);return send({ok:true,comment:note});
  }
  if(path==='/teacher/form-library')return send({ok:true,entries:[]});
  if(path==='/teacher/form-publications')return send({ok:true,publications:[]});
  if(path==='/teacher/demo-grants')return send({ok:true,grant:'fixture-preview-grant'});
  unexpected.push(path);return send({ok:false,message:'Ngoài fixture'});
 });
 try{
  await page.goto(origin+'/progress-log/teacher.html#assignment='+id);await page.locator('.thuy-roster tbody tr').first().waitFor();
  assert.ok(page.url().includes('/teacher.html#assignment='+id),'Cổng chung giữ deep link và không chuyển sang trang theo tên giảng viên');
  assert.equal(await page.locator('.thuy-roster th').filter({hasText:'Điểm danh'}).count(),1);
  assert.equal(await page.locator('.thuy-roster th').filter({hasText:'Portal'}).count(),0);
  assert.equal(await page.locator('#journeyPlanSection').isVisible(),false);
  assert.equal(await page.locator('#dashboardPanel .thuy-extra-tools,#dashboardPanel #dashboardSummary').count(),0);
  await page.locator('.thuy-roster').getByText('Đã điểm danh',{exact:true}).waitFor();
  const copyLink=page.getByRole('button',{name:'Sao chép link cho học viên',exact:true});
  const copyEvidence=process.env.PROGRESS_COPY_LINK_EVIDENCE;
  if(copyEvidence){
    await mkdir(copyEvidence,{recursive:true});
    await page.screenshot({path:resolve(copyEvidence,'quan-ly-lop.png'),clip:{x:0,y:0,width:1440,height:640}});
  }
  const releaseAnswers=page.getByRole('button',{name:'Mở đáp án',exact:true});
  page.once('dialog',async d=>{assert.match(d.message(),/IC2305.*11.*Từ khóa/);assert.match(d.message(),/1\/2/);await d.dismiss();});
  await releaseAnswers.click({timeout:5000});assert.equal(answerCalls,0);
  page.once('dialog',d=>d.accept());await releaseAnswers.click();
  await page.getByText(/Đã mở đáp án/).first().waitFor({timeout:5000});assert.equal(answerCalls,1);
  assert.deepEqual(writes.map(w=>w.path),['/teacher/blocks/answers']);
  writes.splice(0,1);
  await copyLink.click();
  assert.equal(await page.evaluate(()=>window.copiedAssignment),origin+'/progress-log/thuy.html#assignment='+id);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
  const modes=await page.locator('[data-thuy-mode]').evaluateAll(nodes=>nodes.map(node=>({width:node.getBoundingClientRect().width,height:node.getBoundingClientRect().height,font:parseFloat(getComputedStyle(node).fontSize)})));
  assert.equal(modes.length,2);assert.ok(Math.abs(modes[0].width-modes[1].width)<1);assert.ok(modes.every(m=>m.height===44&&m.font>=16));
  await page.locator('[data-thuy-mode=results]').click();
  assert.deepEqual(await page.locator('.thuy-result-jumps>[role=tab]').allTextContents(),['Tổng quan lớp','Nhận xét cá nhân']);
  assert.equal(await page.getByRole('button',{name:'Xem phân bố và học viên',exact:true}).count(),0);
  await page.locator('.thuy-question-card').getByText('1/1 đã trả lời · Không chấm đúng/sai',{exact:true}).waitFor();
  if(process.env.THUY_EVIDENCE_DIR){await mkdir(process.env.THUY_EVIDENCE_DIR,{recursive:true});for(const width of [1440,390]){await page.setViewportSize({width,height:1000});assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);await page.screenshot({path:resolve(process.env.THUY_EVIDENCE_DIR,'teacher-results-'+width+'.png'),fullPage:true});}await page.setViewportSize({width:1440,height:1000});}
  await page.locator('[data-thuy-mode=progress]').click();
  await page.locator(`[data-student="${A}"]`).click();assert.equal(await page.locator('#draftDialog').isVisible(),false);
  await page.locator('[data-thuy-mode=results]').click();await page.getByRole('tab',{name:'Nhận xét cá nhân',exact:true}).click();
  await page.locator(`[data-student="${A}"]`).click();await page.locator('#draftDialog').waitFor();
  assert.equal(await page.locator('#draftDialog [data-keyword=w2]').getAttribute('aria-pressed'),'true');
  const answers=page.locator('#draftAnswers [data-live-answers] article');
  assert.equal(await answers.filter({hasText:'Tự nhận xét · chọn một'}).locator('p').innerText(),'Nhận ra cách diễn đạt lại');
  const multiText=await answers.filter({hasText:'Tự nhận xét · chọn nhiều'}).locator('p').innerText();
  assert.match(multiText,/Theo kịp khi đổi chủ đề/);
  assert.match(multiText,/Không đối chiếu được lựa chọn/);
  assert.ok(!multiText.includes(missingOption));
  assert.equal(await answers.filter({hasText:'Ghi chú tự do'}).locator('p').innerText(),missingOption);
  const panelTop=await page.locator('#draftDialog').evaluate(e=>e.getBoundingClientRect().top);
  assert.ok(panelTop>=68,'Khung chi tiết phải nằm dưới thanh đầu trang');
  const draft=page.locator('#draftDialog .session-comment-editor textarea');await draft.fill('Nháp riêng của A');
  await page.evaluate(()=>{window.commentReadingNode=document.querySelector('#draftDialog .session-comment-editor textarea');});
  await page.locator('#createTab').click();assert.equal(await page.locator('#draftDialog').isVisible(),false);
  await page.locator('.thuy-side').getByRole('button',{name:'Quản lý lớp',exact:true}).click();await page.locator('#draftDialog').waitFor();
  assert.equal(await draft.inputValue(),'Nháp riêng của A');assert.equal(await page.locator('#assignmentSelect').inputValue(),id);
  assert.equal(await page.evaluate(()=>window.commentReadingNode===document.querySelector('#draftDialog .session-comment-editor textarea')),true);
  assert.equal(await page.locator('body').evaluate(e=>e.classList.contains('has-thuy-detail')),false,'Trở về từ kho không được co cả trang theo panel cũ');
  const detail=page.locator('#draftDialog');
  const manage=detail.getByRole('button',{name:'Quản lý link Hành trình',exact:true});
  assert.equal(await manage.isVisible(),true,'R01: Thủy phải có nút quản lý link cạnh tên học viên');
  const menu=detail.getByRole('button',{name:'Tùy chọn nhận xét',exact:true});
  await menu.click();
  assert.deepEqual(actionCalls,[]);
  await detail.getByRole('button',{name:'Xem lịch sử nhận xét',exact:true}).click();
  const history=page.getByRole('dialog',{name:'Lịch sử nhận xét',exact:true});
  await history.getByText('Chưa có nhận xét đã gửi trong buổi này.',{exact:true}).waitFor();
  assert.deepEqual(actionCalls,[{action:'history',classId:'1294',studentRef:A,sessionNumber:'11'}]);
  await page.keyboard.press('Escape');
  await history.waitFor({state:'hidden'});
  assert.equal(await detail.isVisible(),true);
  assert.equal(await draft.inputValue(),'Nháp riêng của A');
  assert.equal(await menu.evaluate(element=>element===document.activeElement),true);
  await manage.click();
  const link=page.getByRole('dialog',{name:/Hành trình riêng/});
  await link.getByText(/Link không hết hạn/).waitFor();
  assert.deepEqual(actionCalls[1],{action:'resolve',classId:'1294',studentRef:A});
  await link.getByRole('button',{name:'Đóng',exact:true}).click();
  assert.equal(await detail.isVisible(),true);
  writes.splice(writes.findIndex(write=>write.path==='/teacher/student-progress-links/resolve'),1);
  await page.locator('#thuyNextStudent').click();assert.match(await page.locator('#draftStudentName').innerText(),/Học viên B/);assert.equal(await draft.inputValue(),'');
  await page.locator('#thuyPreviousStudent').click();assert.equal(await draft.inputValue(),'Nháp riêng của A');assert.equal(writes.length,0);
  await page.locator(`[data-student="${B}"]`).click();assert.equal(await page.locator('#draftDialog').isVisible(),true);assert.match(await page.locator('#draftStudentName').innerText(),/Học viên B/);
  await page.locator(`[data-student="${A}"]`).click();await page.locator('#draftDialog .session-comment-editor').getByRole('button',{name:'Gửi cho học viên',exact:true}).click();
  await page.getByText('Đã gửi. Học viên đọc được khi mở hoặc làm mới Progress log.',{exact:true}).waitFor();assert.equal(comments.get(A).noteText,'Nháp riêng của A');assert.equal(writes.length,1);
  await page.getByRole('button',{name:'Tùy chọn nhận xét',exact:true}).click();await page.getByRole('button',{name:'Chỉnh sửa',exact:true}).click();await draft.fill('Sửa chưa công bố');await page.keyboard.press('Escape');assert.equal(await page.locator('#draftDialog').isVisible(),false);assert.equal(comments.get(A).noteText,'Nháp riêng của A');
  await page.locator(`[data-student="${A}"]`).click();assert.equal(await draft.inputValue(),'Sửa chưa công bố');
  await page.locator('#dashboardTitle').click();assert.equal(await page.locator('#draftDialog').isVisible(),false);
  await page.locator(`[data-student="${A}"]`).click();await page.locator('#draftDialog button[aria-label="Đóng chi tiết"]').click();assert.equal(await page.locator('#draftDialog').isVisible(),false);
  await page.reload();await page.locator('.thuy-roster tbody tr').first().waitFor();await page.locator('[data-thuy-mode=results]').click();await page.getByRole('tab',{name:'Nhận xét cá nhân',exact:true}).click();await page.locator(`[data-student="${A}"]`).click();assert.equal(await draft.inputValue(),'Sửa chưa công bố');
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
  if(process.env.THUY_EVIDENCE_DIR){await mkdir(process.env.THUY_EVIDENCE_DIR,{recursive:true});await page.evaluate(()=>scrollTo(0,0));await page.screenshot({path:resolve(process.env.THUY_EVIDENCE_DIR,'teacher-panel.png'),fullPage:true});}
  await page.keyboard.press('Escape');await page.locator('#overviewTab').click();await page.locator('#courseOverview .thuy-skill-tabs').waitFor();
  assert.equal(await page.locator('#overviewPlanHost #journeyPlanSection').isVisible(),true);
  await page.locator('#courseOverview .thuy-skill-tabs').getByRole('button',{name:'Writing',exact:true}).click();
  assert.equal(await page.locator('#courseOverview tbody tr').count(),2);
  await page.locator('#courseOverview tbody tr').first().getByRole('button',{name:'Học viên A',exact:true}).click();
  assert.equal(await page.locator('#journeyDetailDialog .thuy-four-skills>.card').count(),4);
  const journeyDetail=page.locator('#journeyDetailDialog[open]');
  const slotStats=page.locator('#overviewPanel').getByText('Thống kê câu hỏi theo buổi',{exact:true});
  await slotStats.waitFor();
  const regressions=[];
  for(const width of [1440,390]){
   await page.setViewportSize({width,height:1000});
   const layout=await page.evaluate(()=>{
    const course=document.querySelector('#courseOverview');
    const detail=document.querySelector('#journeyDetailDialog');
    const a=course.getBoundingClientRect(),b=detail.getBoundingClientRect();
    return {items:[...course.parentElement.children].filter(e=>e.getClientRects().length).map(e=>e.id),
     sameRow:Math.abs(a.top-b.top)<=1&&b.left>=a.right,stacked:b.top>=a.bottom,
     overflow:document.documentElement.scrollWidth>innerWidth+2};
   });
   if(layout.items.join(',')!=='courseOverview,journeyDetailDialog')regressions.push('Mục thống kê đang chiếm ô ở '+width+' px');
   if(width===1440?!layout.sameRow:!layout.stacked)regressions.push('Bảng và chi tiết nằm sai hàng ở '+width+' px');
   if(layout.overflow)regressions.push('Trang bị tràn ngang ở '+width+' px');
   await journeyDetail.getByRole('button',{name:/^Buổi 11 ·/}).click();
   await journeyDetail.getByText('Chi tiết buổi học',{exact:true}).waitFor();
   await journeyDetail.locator('.session-comment-editor textarea').waitFor();
   await journeyDetail.getByRole('button',{name:'← Tổng quan học viên',exact:true}).click();
   if(await journeyDetail.locator('.thuy-four-skills>.card').count()!==4
      ||await journeyDetail.getByRole('button',{name:/^Buổi 11 ·/}).count()!==1){
     regressions.push('Nút quay lại chưa khôi phục Tổng quan ở '+width+' px');
     break;
   }
  }
  assert.deepEqual(regressions,[]);
  await page.setViewportSize({width:1440,height:1000});
  if(process.env.THUY_EVIDENCE_DIR){await page.evaluate(()=>scrollTo(0,0));await page.screenshot({path:resolve(process.env.THUY_EVIDENCE_DIR,'teacher-course.png'),fullPage:true});}
  await page.keyboard.press('Escape');await page.locator('#createTab').click();
  assert.equal(await page.locator('.thuy-side .active').count(),1,'Chỉ một mục quản lý được chọn');
  await page.getByRole('heading',{name:'Quản lý bài tập',exact:true}).waitFor();
  await page.locator('.thuy-side').getByRole('button',{name:'Quản lý lớp',exact:true}).click();
  assert.equal(await page.locator('#overviewPanel').isVisible(),true);assert.equal(await page.locator('#courseOverview .thuy-skill-tabs').getByRole('button',{name:'Writing',exact:true}).getAttribute('aria-pressed'),'true');
  await page.locator('#createTab').click();
  assert.equal(await page.getByRole('button',{name:'+ Tạo bài tập',exact:true}).isVisible(),false);
  assert.equal(await page.getByRole('heading',{name:'Soạn và duyệt phiếu học tập',exact:true}).isVisible(),false,'Bộ soạn không trộn vào màn danh sách');
  assert.equal(await page.getByRole('searchbox',{name:'Tìm bài tập',exact:true}).isVisible(),true);
  const geometry=await page.evaluate(()=>({side:document.querySelector('.thuy-side').getBoundingClientRect().width,header:document.querySelector('.teacher-header').getBoundingClientRect().height,search:document.querySelector('.thuy-library-tools input').getBoundingClientRect().width}));
  assert.equal(geometry.side,200);assert.equal(geometry.header,52);assert.equal(geometry.search,380);
  assert.equal(await page.locator('.thuy-side').getByRole('button',{name:'Quản lý lớp',exact:true}).isVisible(),true);
  if(process.env.THUY_EVIDENCE_DIR){await page.evaluate(()=>scrollTo(0,0));await page.screenshot({path:resolve(process.env.THUY_EVIDENCE_DIR,'teacher-library.png'),fullPage:true});}
  await page.getByRole('tab',{name:/Phiếu đã giao/}).click();await page.getByRole('button',{name:'Phiếu từ khóa thử',exact:true}).click();
  const libraryPreview=page.locator('.thuy-library-detail');
  assert.equal(await libraryPreview.getByRole('button',{name:'Sửa bài',exact:true}).count(),1);assert.equal(await libraryPreview.getByRole('button',{name:'Giao bài',exact:true}).count(),0);
  await libraryPreview.locator('iframe.thuy-library-preview').waitFor();
  await libraryPreview.getByRole('button',{name:'Đóng',exact:true}).click();
  await page.getByRole('tab',{name:/Kho cá nhân/}).click();
  await page.getByRole('button',{name:'+ Tạo bài tập',exact:true}).click();
  await page.getByLabel('Tên bài tập',{exact:true}).waitFor();
  assert.equal(await page.locator('.thuy-editor-info').isVisible(),true);
  await page.getByRole('button',{name:'+ Trắc nghiệm',exact:true}).click();
  await page.getByLabel('Đáp án đúng A câu 1',{exact:true}).check();
  assert.equal(await page.getByLabel('Đáp án đúng A câu 1',{exact:true}).getAttribute('type'),'radio');
  await page.getByRole('button',{name:'+ Chọn nhiều đáp án',exact:true}).click();
  await page.getByLabel('Đáp án đúng A câu 2',{exact:true}).check();await page.getByLabel('Đáp án đúng B câu 2',{exact:true}).check();
  assert.equal(await page.getByLabel('Đáp án đúng A câu 2',{exact:true}).getAttribute('type'),'checkbox');
  await page.getByRole('button',{name:'Chia phần',exact:true}).click();
  assert.equal(await page.locator('.thuy-editor-section').count(),2);
  assert.equal(await page.getByLabel('Phần câu 2',{exact:true}).count(),0);
  await page.locator('.thuy-editor-section').nth(1).getByRole('button',{name:'+ Trả lời mở',exact:true}).click();
  await page.getByRole('button',{name:'Không chia phần',exact:true}).click();await page.getByText('Chuyển các câu về phần đầu trước khi bỏ các phần còn lại.',{exact:true}).waitFor();
  assert.equal(await page.locator('.thuy-editor-section').count(),2);
  if(process.env.THUY_EVIDENCE_DIR){await page.evaluate(()=>scrollTo(0,0));await page.screenshot({path:resolve(process.env.THUY_EVIDENCE_DIR,'teacher-editor.png'),fullPage:true});}
  assert.deepEqual(errors,[]);assert.deepEqual(unexpected,[]);
 }finally{await ctx.close();await browser.close();await new Promise(done=>server.close(done));}
});
