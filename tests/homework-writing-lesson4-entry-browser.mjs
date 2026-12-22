import assert from 'node:assert/strict';
import test from 'node:test';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { createState } from '../writing-handouts/lesson5-demo/core.mjs';
import { lessonEntryClass } from '../writing-handouts/shared/test-class-entry.mjs';
import { serveDirectory } from './fixtures/static-ui-server.mjs';

const { chromium } = createRequire(resolve(process.env.USERPROFILE,
  '.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/package.json'))('playwright');
const assignment = 'hw-k67-writing-lesson4-101';
const documentId = 'fixture-lesson4-docs-000001';
const studentRef = 'fixture-student';
const legacyClassRef = 'IC9999';
const title = 'Chuẩn bị ý tưởng · Mua sắm không cần thiết';
const lesson = {
  activity: 'lesson4', number: 4, title, topic: 'Synthetic topic for browser testing.', classes: [legacyClassRef],
  workflowMode: 'whole-chain-v1', handoutMode: 'two-bodies-v1', outlineOnly: true, ideaHint: 'Chốt dàn ý.',
};

const editor = '/student/assignments/' + assignment + '/handout-editor';
const token = 'A'.repeat(43);
const challenge = 'M'.repeat(43);
const csrf = '1';

test('Lesson 5 shows the course roster on its plain link and retains exact class links', () => {
  const expanded = {activity:'lesson5',classes:['IC2304','IC2363'],defaultClass:'IC2304'};
  assert.equal(lessonEntryClass(expanded),'');
  assert.equal(lessonEntryClass(expanded,'?class=ic2363'),'IC2363');
  assert.throws(()=>lessonEntryClass(expanded,'?class=IC9999'),/CLASS_NOT_OPEN/);
  assert.equal(lessonEntryClass({...expanded,classes:['IC2304']}),'IC2304');
});

async function exercise(t, options, verify) {
  const activity=options.lesson6?'lesson6':'lesson4';
  const assignmentId=options.classroom ? 'hw-classroom-writing-'+activity+'-101-202' :
    options.lesson6?'hw-k67-writing-lesson6-101':assignment;
  const classRef = options.classroom ? 'classroom-101' : legacyClassRef;
  const person = {role:'student',id:'fixture-person',classId:options.classroom?classRef:'101',label:'Học viên thử'};
  const identity = {ownerId:studentRef,courseId:person.classId,erpId:options.classroom?null:'201',
    name:person.label,className:classRef};
  const editorPath='/student/assignments/'+assignmentId+'/handout-editor';
  const fixtureLesson=options.lesson6?{...lesson,activity,number:6,title:'Chuẩn bị ý tưởng · Truy cập và trao đổi thông tin',
    topic:'Modern technology now allows rapid and uncontrolled access to and exchange of information. Far from being beneficial, this is a danger to our societies. To what extent do you agree or disagree?',
    description:'Hoàn thành Writing Lesson 6, chọn quan điểm và chốt ý cho hai thân bài.',
    helpTitle:'Chọn idea như thế nào?',
    helpItems:[
      'Đọc ngược từ câu hỏi cuối lên. Tìm cụm đứng ngay trước từ “this” để xác định đề đang đánh giá việc gì.',
      'Hỏi thông tin gì dễ lấy hoặc dễ lan truyền, ai chịu tác động và tác động ra sao. Nhắc tên Internet, TV hoặc nền tảng học trực tuyến để nói rõ nguồn thông tin.',
      'Hai thân cần nhất quán với quan điểm và bao quát việc truy cập, trao đổi, tốc độ và tình trạng thiếu kiểm soát.',
    ]} : {...lesson,classes:options.classroom?undefined:[classRef]};
  const server = process.env.LESSON4_ENTRY_SITE ? null : await serveDirectory(resolve(import.meta.dirname, '..'));
  const site = process.env.LESSON4_ENTRY_SITE || server.origin;
  const origin = new URL(site).origin;
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  t.after(async () => { await browser.close(); await server?.close(); });
  const viewport=options.lesson6?(options.mobile?{width:390,height:844}:{width:1359,height:686}):{width:options.mobile?390:1360,height:850};
  const context=await browser.newContext({hasTouch:!!options.mobile,viewport});
  const page=await context.newPage();
  page.setDefaultTimeout(6000);
  const calls = [];
  const confirmed = [];
  let rosterFailures = options.retry ? 1 : 0;
  await page.addInitScript(() => {
    const nodes = new WeakSet();
    window.openingMessages = [];
    new MutationObserver(() => {
      for (const host of document.querySelectorAll('#lesson-access p[role=status], #verified-handout-opening:not([hidden]) p')) {
        if (!nodes.has(host) && /^(Đang kiểm tra quyền|Đang mở)/.test(host.textContent)) {
          nodes.add(host);
          window.openingMessages.push(host.textContent);
        }
      }
    }).observe(document, { subtree: true, childList: true, attributes: true });
  });
  const extraClass='IC9998';
  const targetLesson={activity:'lesson5',number:5,body:2,title:'Luyện thử Lesson 5',topic:'Synthetic topic.',classes:[classRef,extraClass],defaultClass:classRef,ideaHint:'Chọn tác hại.'};
  const target={...createState(0,targetLesson),ref:'lesson5-fixture-session',activity:'lesson5',classRef,studentRef,vocabulary:{},teacherComments:[]};
  const teacherData={extraRows:[],sent:[],initialActivity:null,writingStatus:'awaiting_teacher'};
  let lastSaved=null;
  let ideasSession;
  let practice={status:'not_started'};
  let draft={links:[],saved:0,version:0};
  await page.context().route('**/*', async route => {
    const request = route.request();
    const url = new URL(request.url());
    if (url.origin === origin) return route.continue();
    const headers = {
      'access-control-allow-origin': origin, 'access-control-allow-credentials': 'true',
      'access-control-allow-headers': 'content-type,authorization,x-hw-access,x-hw-csrf,x-hw-student,x-hw-document,x-hw-assignment,x-hw-handout,x-handout67-csrf,if-none-match',
      'access-control-allow-methods': 'GET,POST,PUT,OPTIONS',
    };
    if (request.method() === 'OPTIONS') return route.fulfill({ status: 204, headers });
    const send = (json, status = 200) => route.fulfill({ json, status, headers });
    if (options.transfer && url.pathname === '/teacher-session-api/v1/restore/handout67') {
      return send({ ok: true });
    }
    if(options.transfer&&url.pathname.startsWith('/api/handout67/v1')){
      const path=url.pathname.slice('/api/handout67/v1'.length);
      const students=[{studentRef,displayName:person.label}];
      const classes=[{classRef,className:classRef,students},{classRef:extraClass,className:extraClass,students:[]}];
      if(path==='/lessons/lesson5')return send({ok:true,lesson:targetLesson});
      if(path==='/roster')return send({ok:true,classes});
      if(path==='/sessions'){
        const input=request.postDataJSON();
        if(input.lesson5IdeaTicket){
          assert.equal(input.studentRef,studentRef);
          assert.equal(input.lesson5IdeaTicket,'verified-lesson4-fixture-ticket');
          Object.assign(target.responses,{idea1:'Tiền sinh hoạt thiếu hụt',idea2:'Tăng rác điện tử'});
          target.lesson5IdeaSource={fields:['idea1','idea2'],status:'draft',sourceVersion:4};
          lastSaved=new Date().toISOString();
        }
        if(target.lesson5IdeaSource&&!input.lesson5IdeaTicket&&request.headers().authorization!=='Bearer writing5-fixture')
          return send({ok:false,error:'LESSON5_HOMEWORK_AUTH_REQUIRED'},403);
        return send({ok:true,session:target,token:target.lesson5IdeaSource?'writing5-fixture':'manual-fixture'});
      }
      if(path==='/sessions/'+target.ref+'/responses'){
        Object.assign(target.responses,request.postDataJSON().responses);
        target.version++;lastSaved=new Date().toISOString();
        return send({ok:true,session:target});
      }
      if(path==='/sessions/'+target.ref+'/checks'){
        assert.equal(request.postDataJSON().section,'topic');
        target.submittedSections=['topic'];
        target.steps.topic={status:'passed',history:[],approval:{source:'ai'}};
        return send({ok:true,session:target},202);
      }
      if(path==='/sessions/'+target.ref||path==='/teacher/sessions/'+target.ref)return send({ok:true,session:target});
      if(path==='/teacher/session')return send({ok:true,reviewer:{email:'teacher@example.test'}});
      if(path==='/teacher/classes')return send({ok:true,classes});
      if(path==='/teacher/students')return send({ok:true,students:[{...students[0],sessionRef:target.ref,updatedAt:lastSaved,passed:0},...teacherData.extraRows]});
      if(path==='/teacher/sessions/'+target.ref+'/activity'){
        const pending=teacherData.initialActivity;
        teacherData.initialActivity=null;
        if(pending)await pending;
        return send({ok:true,events:[]});
      }
      if(path==='/teacher/sessions/'+target.ref+'/comments'&&request.method()==='POST'){
        const input=request.postDataJSON();
        assert.equal(input.expectedVersion,target.version);
        teacherData.sent.push(input);
        target.teacherComments.push({...input,authorName:'Giảng viên thử',snapshot:{...target.responses}});
        return send({ok:true,session:target});
      }
      return send({ok:false},404);
    }
    const prefix = '/homework-writing67-api/api';
    if (!url.pathname.startsWith(prefix)) return route.abort();
    const path = url.pathname.slice(prefix.length);
    calls.push(path);
    if(path==='/teacher/lesson5-progress'){
      assert.equal(url.searchParams.get('class'),classRef);
      return send({classRef,students:[{studentRef,status:teacherData.writingStatus,submissionId:'fixture-body2'}]});
    }
    if (options.slow) await new Promise(resolve => setTimeout(resolve, 160));
    if (path === '/access/config') return send({ version: 1, product: 'homework-writing-5667-local', mode: 'online',
      teacherConsumer: 'homeworkwriting', privateDocsEntry: !options.classroom });
    if (options.classroom && path === '/access/student/restore') {
      const input = request.postDataJSON();
      if (!input.studentRef) return send({choiceRequired:true,classroomConfirmation:true,
        choices:[{studentRef,classId:person.classId,classCode:classRef,name:person.label}]});
      assert.deepEqual(input,{studentRef,classId:classRef});
      confirmed.push(input);
      return send({token,person,identity,csrf});
    }
    if (path === '/access/student/link') {
      const input = request.postDataJSON();
      if (!input.selfMatchToken) return send({ choiceRequired: true, selfMatch: { token: challenge, account: 'fixture@example.test' },
        choices: [{ studentRef, classId: person.classId, classCode: classRef, name: person.label }] });
      confirmed.push(input);
      return send({ token, person, identity, csrf });
    }
    if (path === '/session') return send({ person, csrf });
    if (path === '/access/entry') return send({ entry: { documentId, assignmentId, studentRef, classId: person.classId } });
    if (path === '/access/identity/resolve') return send({ ok: true, status: 'unique', identity: { authority: 'erp-contact', id: '201' },
      aliases: [{ studentRef, classId: person.classId, classCode: classRef, studentName: person.label }] });
    assert.equal(request.headers().authorization, 'Bearer ' + token);
    if (path === editorPath + '/lessons/'+activity) return send({ ok: true, lesson:fixtureLesson });
    if (path === editorPath + '/roster') {
      if (rosterFailures > 0) { rosterFailures--; return send({ ok: false, error: 'ROSTER_UNAVAILABLE' }, 503); }
      return send({ ok: true, classes: [{ classRef, className: classRef, students: [
        { studentRef: options.wrong ? 'another-student' : studentRef, displayName: person.label },
      ] }] });
    }
    if (path === editorPath + '/sessions') {
      assert.deepEqual(request.postDataJSON(), { activity, classRef, studentRef });
      assert.equal(request.headers()['x-hw-csrf'], csrf);
      const s={...createState(0,fixtureLesson),activity,outlineOnly:true,classRef,studentRef,ref:'fixture-session'};
      if(options.transfer){
        s.lesson5IdeaAvailable=true;
        Object.assign(s.responses,{body1_idea1:'Bị quảng cáo hấp dẫn',body2_idea1:'Tiền sinh hoạt thiếu hụt',body2_idea2:'Tăng rác điện tử'});
      }
      if(options.lesson6||options.transfer)ideasSession??=s;
      return send({ok:true,token:'B'.repeat(43),session:ideasSession||s});
    }
    if(path===editor+'/sessions/fixture-session'&&options.transfer)return send({ok:true,
      lesson5IdeaTicket:'verified-lesson4-fixture-ticket',session:ideasSession});
    if (path === editorPath + '/sessions/fixture-session/practice') {
      if(options.chain&&request.method()==='POST'){
        const data=request.postDataJSON();
        if(data.draftAction){
          options.actions?.push(data.draftAction);
          if(data.draftAction!=='read'){
            assert.equal(data.version,draft.version);
            draft={links:data.links||draft.links,saved:data.saved??draft.links.length,version:draft.version+1};
          }
          return send({ok:true,practice:{draft,message:'IZONE – Tin thử',recap:'Đã chọn hai nguyên nhân.'}});
        }
        options.received.push(data);
        practice={status:'accepted',url:data.url||data.links.join(' '),message:'Đã xác nhận bài luyện.'};
      }
      if(options.lesson6&&!options.chain&&request.method()==='POST')practice={status:'accepted',url:request.postDataJSON().url};
      return send({ok:true,practice:options.transfer?{status:'accepted'}:practice});
    }
    if(options.lesson6&&path===editorPath+'/sessions/fixture-session/responses'){
      Object.assign(ideasSession.responses,request.postDataJSON().responses);
      ideasSession.version++;
      return send({ok:true,session:ideasSession});
    }
    if(options.lesson6&&path===editorPath+'/sessions/fixture-session/checks'){
      assert.equal(ideasSession.responses.body1_idea2,'');
      ideasSession.steps.body1_topic.status='pending';
      return send({ok:true,session:ideasSession},202);
    }
    if(options.lesson6&&path===editorPath+'/sessions/fixture-session')return send({ok:true,session:ideasSession});
    return send({ ok: false }, 404);
  });

  const query = new URLSearchParams({ mode: 'student', assignment:assignmentId, documentId, workspace: 'k67' });
  await page.goto(site + '/writing-handouts/'+activity+'/?' + query);
  if (options.classroom) {
    await page.locator('#hw-entry-student, #online-profile').selectOption('0');
  } else {
    await page.locator('#hw-entry-student').selectOption('0');
  }
  await verify({page,calls,confirmed,site,target,teacherData,editorPath});
}

test('a Classroom-only Lesson 4 Docs confirmation opens its outline', async t=>{
  await exercise(t,{classroom:true},async({page,editorPath,calls,confirmed})=>{
    await page.getByRole('button',{name:'Xác nhận và vào bài'}).click();
    await page.locator('#lesson-access').waitFor({state:'hidden'});
    await page.locator('.share-practice').waitFor();
    assert.deepEqual(confirmed,[{studentRef,classId:'classroom-101'}]);
    assert.equal(calls.filter(path=>path===editorPath+'/sessions').length,1);
    assert.equal(calls.includes('/access/identity/resolve'),false);
  });
});

for(const mobile of [true,false])test('Lesson 6 reuses the verified '+(mobile?'mobile':'desktop')+' CTA and submits Check with one idea', async t=>{
  await exercise(t,{lesson6:true,mobile},async({page,editorPath,calls})=>{
    await page.getByRole('button',{name:'Xác nhận và vào bài'}).click();
    await page.locator('#practice-share').waitFor();
    assert.equal(await page.locator('.practice-open').getAttribute('href'),'https://ducizone.short.gy/writing_lesson_6');
    assert.equal(await page.locator('.reading-practice-content').evaluate(element=>element.inert),true);
    const artifacts=process.env.LESSON6_QA_SCREENSHOTS_DIR;
    const size=mobile?'mobile':'desktop';
    if(artifacts)await page.screenshot({path:resolve(artifacts,'lesson6-'+size+'-locked.png')});
    await page.locator('#practice-share').fill('https://chatgpt.com/share/00000000-0000-4000-8000-000000000006');
    await page.locator('#practice-check').click();
    await page.locator('#field-stance').selectOption('agree');
    await page.locator('#field-body1_topicSentence').fill('Nguồn tin sẵn có giúp gia đình chủ động hơn.');
    await page.locator('#field-body1_idea1').fill('Nhận kịp thông tin cảnh báo lũ.');
    assert.match(await page.locator('label').filter({has:page.locator('#field-body1_idea2')}).innerText(),/Idea 2\s*·\s*không bắt buộc/iu);
    if(artifacts)await page.screenshot({path:resolve(artifacts,'lesson6-'+size+'-outline.png'),fullPage:true});
    await Promise.all([
      page.waitForResponse(response=>response.url().includes(editorPath+'/sessions/fixture-session/checks')&&response.status()===202),
      page.locator('[data-check=body1_topic]').click(),
    ]);
    assert.equal(calls.filter(path=>path.endsWith('/checks')).length,1);
  });
});

test('Lesson 4 asks for name confirmation once, then restores without remounting the waiting card', async t => {
  await exercise(t, { slow: true, mobile: true }, async ({ page, calls, confirmed }) => {
    const host = await page.locator('#lesson-access').elementHandle();
    assert.equal(await page.locator('#lesson-access h1').innerText(), title);
    await page.getByRole('button', { name: 'Xác nhận và vào bài' }).click();
    await page.locator('.share-practice').waitFor();
    assert.equal(await page.locator('#hw-entry-confirm[open]').count(), 0);
    assert.deepEqual(confirmed, [{ classId: '101', studentRef, selfMatchToken: challenge }]);
    assert.equal(calls.filter(path => path === editor + '/sessions').length, 1);
    await page.locator('#lesson-access').waitFor({state:'hidden'});
    assert.equal(await host.evaluate(el => el.isConnected && el.hidden), true);
    assert.deepEqual(await page.evaluate(() => window.openingMessages), ['Đang mở bài của bạn…']);
    calls.length = 0;
    await page.reload();
    await page.locator('.share-practice').waitFor();
    assert.deepEqual(await page.evaluate(() => window.openingMessages), ['Đang mở bài của bạn…']);
    assert.equal(calls.includes('/access/student/link'), false);
    assert.equal(await page.locator('#identity').isVisible(), false);
    assert.equal(await page.locator('#confirm').isVisible(), false);
  });
});

test('Lesson 5 keeps the reading position, teacher comments and verified Homework transfer',async t=>{
  await exercise(t,{transfer:true,mobile:true},async({page,site,target,teacherData})=>{
    await page.getByRole('button',{name:'Xác nhận và vào bài'}).click();
    const manual=await page.context().newPage();
    await manual.goto(site+'/writing-handouts/lesson5/');
    await manual.locator('#student-select option[value="'+studentRef+'"]').waitFor({state:'attached'});
    assert.equal(await manual.locator('#class-select option').count(),2);
    if(await manual.locator('#identity').isVisible()){
      await manual.locator('#student-select').selectOption(studentRef);
      await manual.locator('#login-form button[type=submit]').click();
      await manual.locator('#confirm-button').click();
    }
    await manual.locator('#field-idea1').waitFor();
    assert.equal(await manual.locator('#field-idea1').inputValue(),'');
    await manual.close();
    const classLink=await page.context().newPage();
    await classLink.goto(site+'/writing-handouts/lesson5/?class=ic9998');
    await classLink.locator('#class-select option[value="IC9998"]').waitFor({state:'attached'});
    assert.deepEqual(await classLink.locator('#class-select option').evaluateAll(options=>options.map(option=>option.value)),['IC9998']);
    await classLink.close();
    await page.getByRole('button',{name:'Đưa ý sang Lesson 5 →',exact:true}).click();
    await page.waitForURL('**/writing-handouts/lesson5/');
    await page.locator('#field-idea1').waitFor();
    assert.equal(await page.locator('#field-idea1').inputValue(),'Tiền sinh hoạt thiếu hụt');
    assert.equal(await page.locator('#field-idea2').inputValue(),'Tăng rác điện tử');
    assert.equal(await page.locator('#field-topicSentence').inputValue(),'');
    assert.match(await page.locator('#homework-ideas-transfer').innerText(),/nháp Homework Lesson 4/);
    await page.locator('#field-idea1').fill('Nháp mới của học viên');
    await page.locator('#field-topicSentence').fill('Chi tiêu thừa gây hại cho tài chính và môi trường.');
    await page.waitForFunction(()=>document.getElementById('save-state')?.textContent==='Đã lưu trên máy chủ');
    assert.equal(target.responses.idea1,'Nháp mới của học viên');
    assert.equal(target.steps.topic.status,'draft');
    const teacher=await page.context().newPage();
    await teacher.addInitScript(()=>{globalThis.IzoneTeacherSso={};});
    teacherData.extraRows=Array.from({length:12},(_,index)=>({studentRef:'student-'+index,displayName:'Học viên '+index}));
    await teacher.goto(site+'/writing-handouts/lesson5/teacher.html');
    const studentCard=teacher.locator('[data-student="'+studentRef+'"]');
    await studentCard.waitFor();
    const writingStatus=studentCard.locator('[data-writing-progress]');
    await writingStatus.getByText('Chờ GV duyệt',{exact:false}).waitFor();
    const refresh=teacher.getByRole('button',{name:'Cập nhật',exact:true});
    for(const width of [390,1440]){
      await teacher.setViewportSize({width,height:560});
      await teacher.evaluate(()=>scrollTo({top:0,behavior:'instant'}));
      const before=await refresh.boundingBox();
      assert.ok(before.width<=145&&before.height>=44&&before.height<=54);
      await teacher.evaluate(()=>scrollTo({top:document.documentElement.scrollHeight,behavior:'instant'}));
      assert.ok(await teacher.evaluate(()=>scrollY>0));
      assert.deepEqual(await refresh.boundingBox(),before);
      const card=await studentCard.elementHandle();
      await Promise.all([
        teacher.waitForResponse(response=>response.url().includes('/teacher/students?')&&response.ok()),
        width===390?refresh.tap():refresh.click(),
      ]);
      assert.equal(await card.evaluate(element=>element.isConnected),true);
      assert.deepEqual(await refresh.boundingBox(),before);
    }
    await teacher.setViewportSize({width:390,height:660});
    await studentCard.evaluate(card=>scrollBy({top:card.getBoundingClientRect().top-100,behavior:'instant'}));
    const beforeChange=(await studentCard.boundingBox()).y;
    teacherData.extraRows.unshift({studentRef:'new-priority',displayName:'Vừa cần hỗ trợ',sessionRef:'another-session',dashboard:{priority:0,state:'support',activity:{},stepStates:{}}});
    teacherData.writingStatus='returned';
    await refresh.tap();
    await teacher.locator('[data-student=new-priority]').waitFor({state:'attached'});
    await writingStatus.getByText('GV đã trả bài',{exact:false}).waitFor();
    assert.ok(Math.abs((await studentCard.boundingBox()).y-beforeChange)<=2);
    const dialog=teacher.locator('#detail');
    const initialLog=Promise.withResolvers();
    teacherData.initialActivity=initialLog.promise;
    try {
      await studentCard.click();
      await teacher.locator('#lesson5-outline-source').waitFor();
      const whileLogLoads=await dialog.evaluate(node=>{node.scrollTop=node.scrollHeight;return node.scrollTop;});
      assert.ok(whileLogLoads>0);
      initialLog.resolve();
      await teacher.waitForFunction(()=>document.querySelector('#activity-state')?.textContent.startsWith('Nhật ký của đúng phiên'));
      assert.equal(await dialog.evaluate(node=>node.scrollTop),whileLogLoads,'the initial journal must not reset the reading position');
    } finally {
      initialLog.resolve();
    }
    await teacher.setViewportSize({width:1440,height:560});
    assert.match(await teacher.locator('#lesson5-outline-source').innerText(),/Homework Lesson 4.*Cập nhật/);
    assert.match(await teacher.locator('[data-field-read=idea1]').innerText(),/Nháp mới của học viên/);
    assert.equal(await teacher.locator('#comment-form').isVisible(),true);
    const reviewLink=teacher.getByRole('link',{name:'Xem bài viết ↗',exact:true});
    assert.equal(await reviewLink.getAttribute('target'),'_blank');
    assert.equal(new URL(await reviewLink.getAttribute('href')).searchParams.get('submission'),'fixture-body2');
    const notes=teacher.locator('#comment-text');
    const note='Em giải thích thêm hậu quả của ý thứ nhất nhé.';
    await notes.fill(note);
    await notes.evaluate(input=>input.setSelectionRange(4,12));
    const reads=[];
    teacher.on('request',request=>{if(request.url().includes('/teacher/'))reads.push(new URL(request.url()).pathname);});
    const detailButton=teacher.locator('#detail-refresh');
    for(const width of [1440,390]){
      await teacher.setViewportSize({width,height:620});
      await dialog.evaluate(node=>node.scrollTop=node.scrollHeight);
      assert.equal(await detailButton.evaluate(button=>{
        const {x,y,width,height}=button.getBoundingClientRect();
        return button.contains(document.elementFromPoint(x+width/2,y+height/2));
      }),true);
      const detailBefore=await dialog.evaluate(node=>node.scrollTop);
      try {
        await Promise.all([
          teacher.waitForResponse(response=>response.url().includes('/activity?')&&response.ok(),{timeout:10000}),
          width===390?detailButton.tap():detailButton.click(),
        ]);
      } catch(error) {
        const screen=await teacher.evaluate(()=>({hidden:document.hidden,open:document.querySelector('#detail').open,
          error:document.querySelector('#error').hidden?'':document.querySelector('#error').textContent}));
        throw Error(JSON.stringify({reads,screen}),{cause:error});
      }
      assert.equal(await dialog.evaluate(node=>node.scrollTop),detailBefore);
      assert.equal(await notes.inputValue(),note);
      assert.deepEqual(await notes.evaluate(input=>[input.selectionStart,input.selectionEnd]),[4,12]);
    }
    const content=await teacher.locator('[data-field-read=idea1]').elementHandle();
    for(let i=0;i<3;i++)await teacher.waitForResponse(response=>response.url().includes('/teacher/sessions/'+target.ref)&&response.ok(),{timeout:8000});
    assert.equal(await content.evaluate(el=>el.isConnected),true);
    await teacher.locator('#comment-submit').click();
    await teacher.waitForFunction(()=>document.querySelector('#comment-status').textContent.includes('Đã lưu góp ý'));
    assert.deepEqual(teacherData.sent.map(input=>[input.section,input.feedback]),[['topic',note]]);
    await teacher.close();
    await page.getByRole('button',{name:'Check chất lượng Topic Sentence'}).click();
    await page.locator('#field-b1').waitFor();
    await page.reload();
    await page.locator('#field-b1').waitFor();
    assert.equal(target.steps.topic.status,'passed');
  });
});

test('Lesson 4 retries transient roster errors inside the same card', async t => {
  await exercise(t, { retry: true, slow: true }, async ({ page, calls }) => {
    await page.getByRole('button', { name: 'Xác nhận và vào bài' }).click();
    await page.locator('#lesson-access').getByRole('button', { name: 'Thử lại' }).click();
    await page.locator('.share-practice').waitFor();
    assert.equal(calls.filter(path => path === '/access/config').length, 1);
    assert.equal(calls.filter(path => path === editor + '/roster').length, 2);
    assert.equal(calls.filter(path => path === editor + '/sessions').length, 1);
  });
});

test('Lesson 4 denies a mismatched Docs owner before opening a Handout session', async t => {
  await exercise(t, { wrong: true }, async ({ page, calls }) => {
    await page.getByRole('button', { name: 'Xác nhận và vào bài' }).click();
    const error = page.locator('#lesson-access').getByRole('alert');
    await error.waitFor();
    assert.match(await error.innerText(), /Docs cá nhân/);
    assert.equal(calls.includes(editor + '/sessions'), false);
    assert.equal(await page.locator('#workspace').isVisible(), false);
    assert.equal(await page.getByRole('button', { name: 'Thử lại' }).count(), 0);
  });
});

for(const width of [390,1870])test('Lesson 4 guides one step at a time and resolves a repeated link at '+width, async t=>{
 const received=[],actions=[];
 await exercise(t,{classroom:true,mobile:width===390,chain:true,received,actions},async({page})=>{
  await page.setViewportSize({width,height:width===390?844:788});
  const url=n=>'https://chatgpt.com/share/00000000-0000-4000-8000-00000000000'+n;
  const button=name=>page.getByRole('button',{name});
  const field=n=>page.locator('#practice-share-part-'+n);
  const check=page.locator('#practice-check');
  const shot=async name=>{if(process.env.L4_SHOTS)await page.screenshot({path:process.env.L4_SHOTS+'/'+name+width+'.jpg'})};
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await button('Xác nhận và vào bài').click();
  await page.locator('.l4-flow').waitFor();
  await shot('start');
  const inView=async el=>el.evaluate(x=>x.getBoundingClientRect().top>=0&&x.getBoundingClientRect().bottom<=innerHeight);
  assert.ok(await inView(page.locator('.practice-open')));
  await button(/Chat bị đầy/).click();
  await field(0).fill(url(1));
  await page.getByText(/Đã lưu nháp/).first().waitFor();
  await button('Tạo tin để luyện tiếp').click();
  await button(/Sao chép và mở/).waitFor();
  await shot('resume');
  const restored=button('Lấy lại tin nối để luyện tiếp');
  const guideLink=button(/Xem cách dán/);
  const recover=async(part)=>{
   const i=actions.length;
   await page.reload();
   await restored.waitFor();
   assert.deepEqual(actions.slice(i),['read']);
   assert.ok(await inView(restored));
   assert.ok(await inView(guideLink));
   assert.ok(await field(part-1).isHidden());
   assert.ok(await check.isHidden());
   assert.ok(await button(/Cách lấy link bằng/).isHidden());
   assert.ok(await page.getByText('Luyện tiếp ở đoạn chat '+part).isVisible());
   assert.equal(await page.locator('.share-practice button.primary:visible').count(),1);
   await shot('recover'+part);
   await guideLink.click();
   await page.getByRole('dialog').locator('img').evaluate(img=>img.decode());
   await button(/^Quay lại$/).click();
   assert.ok(await restored.evaluate(x=>document.activeElement===x));
   await restored.click();
   await button(/Sao chép và mở/).waitFor();
   assert.ok(await inView(button(/Sao chép và mở/)));
   assert.deepEqual(actions.slice(i),['read','resume']);
   assert.equal(received.length,0);
  };
  await page.reload();
  await restored.waitFor();
  await button(/Tôi đã luyện xong/).click();
  await field(1).waitFor();
  assert.equal(actions.filter(a=>a==='resume').length,1);
  await recover(2);
  await page.evaluate(fail=>{
   Object.defineProperty(navigator,'clipboard',{value:{writeText:async text=>{
    if(fail)throw new Error('Clipboard denied');
    window.testCopy=text;
   }}});
   window.open=url=>{window.testPopup=url;return null;};
  },width===390);
  await button(/Sao chép và mở/).click();
  await page.getByRole('link',{name:/Mở chat trống/}).waitFor();
  if(width===390){
   const message=page.getByRole('textbox',{name:'Tin để luyện tiếp'});
   assert.ok(await message.evaluate(x=>document.activeElement===x&&x.selectionStart===0&&x.selectionEnd===x.value.length&&x.value.length>0));
   await shot('manual');
  }else{
   assert.deepEqual(await page.evaluate(()=>[window.testCopy,window.testPopup]),['IZONE – Tin thử','https://chatgpt.com/']);
  }
  await button(/Xem cách dán/).click();
  await page.getByRole('dialog').locator('img').evaluate(img=>img.decode());
  await page.keyboard.press('Escape');
  await button(/Tôi đã luyện xong/).click();
  await field(1).waitFor();
  await page.evaluate(()=>document.fonts.ready);
  const measure=()=>field(1).evaluate(x=>x.getBoundingClientRect().top-x.closest('.l4-flow').getBoundingClientRect().top);
  const y=await measure();
  await button(/Cách lấy link bằng/).click();
  const dialog=page.getByRole('dialog');
  assert.equal(await dialog.locator('img').count(),1);
  await dialog.locator('img').evaluate(img=>img.decode());
  await shot('guide');
  for(const [device,total] of [['iPhone',4],['Android',3]]){
   await dialog.locator('select').selectOption({label:device});
   for(let step=1;step<=total;step++){
    await dialog.locator('img').evaluate(img=>img.decode());
    assert.ok(await inView(dialog.locator('footer')));
    if(step<total)await button(/Tiếp →/).click();
   }
  }
  await page.keyboard.press('Escape');
  assert.ok(await dialog.isHidden());
  await button(/Cách lấy link bằng/).click();
  await dialog.locator('select').selectOption({label:'Máy tính'});
  await button(/Tiếp →/).click();
  await button(/Quay lại dán/).click();
  assert.ok(await field(1).evaluate(x=>x===document.activeElement));
  assert.equal(await measure(),y);
  assert.ok(await inView(field(1)));
  await shot('paste');
  await field(1).fill('https://chatgpt.com/c/private');
  await page.getByText(/Link này chưa đúng/).waitFor();
  await field(1).fill('');
  await check.evaluate(x=>x.click());
  await page.getByText(/Dán link chia sẻ của đoạn 2/).waitFor();
  await field(1).fill(url(1)+'?source=copy');
  await page.getByText(/trùng đoạn 1/).waitFor();
  await check.evaluate(x=>x.click());
  assert.equal(received.length,0);
  await page.getByText(/trùng đoạn 1/).waitFor();
  await shot('duplicate');
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  if(width===390){
    await button(/Tôi chỉ dùng/).click();
    await page.getByText(/Đã lưu nháp/).first().waitFor();
    assert.equal(await field(0).inputValue(),url(1));
    assert.equal(await field(1).count(),0);
  }else{
    await field(1).fill(url(2));
    await page.getByText(/Đã lưu nháp/).first().waitFor();
    await page.reload();
    await field(1).waitFor();
    assert.equal(await field(1).inputValue(),url(2));
    assert.ok(await check.isVisible());
  }
  await shot('valid');
  if(width===1870){
   await button(/Chat bị đầy/).click();
   await button('Tạo tin để luyện tiếp').click();
   await button(/Sao chép và mở/).waitFor();
   await recover(3);
   await button(/Tôi đã luyện xong/).click();
   await button('Tôi vẫn dùng chat cũ').click();
   await page.getByText(/Đã lưu nháp/).first().waitFor();
  }
  await check.click();
  await page.locator('.l4-complete').waitFor();
  assert.equal(received.length,1);
  assert.deepEqual(received[0].links||[received[0].url],width===390?[url(1)]:[url(1),url(2)]);
  assert.equal(await page.locator('.reading-practice-content').evaluate(x=>x.inert),false);
  await shot('accepted');
  assert.deepEqual(errors,[]);
 });
});

for(const mobile of [true,false])test('Lesson 6 prioritises resume before the second URL on '+(mobile?'mobile':'desktop'),async t=>{
 const received=[];
 await exercise(t,{lesson6:true,mobile,chain:true,received},async({page})=>{
  const button=name=>page.getByRole('button',{name});
  const url=n=>'https://chatgpt.com/share/00000000-0000-4000-8000-00000000000'+n;
  await button('Xác nhận và vào bài').click();
  await button(/Chat bị đầy/).click();
  await page.locator('#practice-share-part-0').fill(url(1));
  await page.getByText(/Đã lưu nháp/).waitFor();
  await button(/Tạo tin/).click();
  await button(/Sao chép và mở/).waitFor();
  await page.reload();
  const recover=button(/Lấy lại tin/);
  await recover.waitFor({timeout:8000});
  assert.equal(await page.locator('#practice-share-part-1').isVisible(),false);
  assert.ok(await recover.evaluate(el=>el.getBoundingClientRect().bottom<=innerHeight));
  await recover.click();
  await button(/Sao chép và mở/).waitFor();
  await button(/Không dán được/).click();
  assert.ok(await page.locator('.chat-steps textarea').evaluate(x=>document.activeElement===x && x.value.length>0 && x.selectionStart===0 && x.selectionEnd===x.value.length));
  await button(/Tôi đã luyện xong/).click();
  await page.locator('#practice-share-part-1').fill(url(2));
  await page.getByText(/Đã lưu nháp/).waitFor();
  await page.locator('#practice-check').click();
  await page.locator('#field-stance').waitFor();
  assert.deepEqual(received.map(item=>item.links),[[url(1),url(2)]]);
 });
});
