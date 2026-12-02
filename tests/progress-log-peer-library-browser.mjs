import assert from 'node:assert/strict';
import {randomInt,randomUUID} from 'node:crypto';
import {once} from 'node:events';
import {readFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import test from 'node:test';
const backend=process.env.PROGRESS_LOG_BACKEND_ROOT||fileURLToPath(new URL('../../classroom-mapping-review/backend/',import.meta.url));
const requireBackend=createRequire(resolve(backend,'package.json'));
const express=requireBackend('express');
const {PGlite}=requireBackend('@electric-sql/pglite');
const load=name=>import(pathToFileURL(resolve(backend,'src',name)).href);
const {createLearningRouter}=await load('learning-routes.js');
const {createPGlitePool,initializeLearningDemoDatabase}=await load('learning-demo.js');
const {previewFormImport}=await load('learning-form-import.js');
const playwright=process.env.PLAYWRIGHT_PACKAGE||'C:/Users/ADMIN/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/package.json';
const {chromium}=createRequire(playwright)('playwright');

test('Kho giảng viên: lọc đúng nguồn, bảo toàn phiên và sao chép một lần khi mất ACK', {timeout:90000}, async()=>{
  const previousAllowlist=process.env.LEARNING_PEER_LIBRARY_EMAILS;
  process.env.LEARNING_PEER_LIBRARY_EMAILS='lead56@example.test,lead67@example.test';
  const db=new PGlite();
  let browser,server;
  try{
    await initializeLearningDemoDatabase(db);
    await db.exec(`ALTER TABLE mapping.reviewer_account ADD COLUMN display_name text;
      INSERT INTO mapping.reviewer_account (email,status,display_name) VALUES
      ('author@example.test','active','Nguyễn Học Liệu'),('lead56@example.test','active','Người xem 56'),
      ('lead67@example.test','active','Người xem 67'),('other@example.test','active','Giảng viên khác');
      GRANT USAGE ON SCHEMA mapping TO learning_api; GRANT SELECT ON ALL TABLES IN SCHEMA mapping TO learning_api`);
    for(const file of ['202610010001_progress_log_form_drafts.sql','202610220002_form_library.sql',
      '202610280001_form_publications.sql','202610300001_worksheet_revisions.sql',
      '202611090002_shared_course_drafts.sql','202611140001_personal_library_drafts.sql',
      '202611200002_progress_log_shared_draft_actions.sql','202612020001_progress_log_peer_library.sql']){
      await db.exec(await readFile(resolve(backend,'ops/learning-migrations',file),'utf8'));
    }
    await db.exec('SET ROLE learning_api');
    const app=express();
    app.use(express.json());
    app.use(createLearningRouter({pool:createPGlitePool(db),authenticate(req,res,next){
      const actor=req.get('x-fixture-actor');
      if(!actor)return res.status(401).json({error:'NO_SESSION'});
      req.reviewer={email:actor+'@example.test',canAccessAllClasses:false};next();
    }}));
    app.use('/progress-log',express.static(fileURLToPath(new URL('../progress-log/',import.meta.url))));
    app.use('/shared',express.static(fileURLToPath(new URL('../shared/',import.meta.url))));
    app.get('/',(_req,res)=>res.type('html').send(`<!doctype html><html lang="vi"><meta charset="utf-8">
      <meta name="viewport" content="width=device-width, initial-scale=1">
      <link rel="stylesheet" href="/progress-log/styles.css"><link rel="stylesheet" href="/progress-log/thuy-live/styles.css">
      <body class="thuy-live thuy-teacher"><main id="mount"></main><p id="draft"></p>
      <script type="module">
        import {createFormLibrary} from '/progress-log/teacher-form-library.js';
        import {readLearningResponse} from '/progress-log/api-response.js';
        let actor=new URLSearchParams(location.search).get('actor')||'lead56';
        const request=(path,options={})=>fetch(path,{method:options.method||'GET',
          headers:{'x-fixture-actor':actor,'content-type':'application/json'},
          ...(options.body?{body:JSON.stringify(options.body)}:{})}).then(readLearningResponse);
        const host=document.querySelector('#mount');
        const library=createFormLibrary({host,request,getClassContext:()=>({courseCode:'67'}),onOpenDraft:async entry=>{
          const {draft}=await request('/teacher/form-drafts/'+entry.id);
          if(draft.scope!=='personal')throw Error('Wrong destination.');
          document.querySelector('#draft').textContent=draft.definition.title;
          return true;
        }});
        window.library=library;
        window.switchAccount=next=>{library.clear();actor=next;return library.refresh()};
        window.ready=library.refresh();
      </script></body></html>`));
    for(let attempt=0;attempt<5;attempt+=1){
      // Windows đôi khi cấp cổng bị trình duyệt và fetch chặn khi dùng port 0.
      const port=process.platform==='win32'?randomInt(49152,65536):0;
      server=app.listen(port,'127.0.0.1');
      try{await once(server,'listening');break;}
      catch(error){if(error.code!=='EADDRINUSE'||attempt===4)throw error;}
    }
    const base='http://127.0.0.1:'+server.address().port;
    async function seedDraft(code,title,author='author'){
      const {payload}=previewFormImport('type,prompt,options,answer,skill\nmcq,"Chọn A","[{""id"":""A"",""label"":""Đúng""},{""id"":""B"",""label"":""Sai""}]",A,listening');
      Object.assign(payload.definition,{courseCode:code,title});
      const response=await fetch(base+'/teacher/form-drafts',{method:'POST',
        headers:{'x-fixture-actor':author,'content-type':'application/json'},
        body:JSON.stringify({...payload,scope:'personal',operationId:randomUUID()})});
      assert.equal(response.status,201,await response.text());
    }
    await seedDraft('67','Nghe hiểu Khóa 67');
    await seedDraft('56','Luyện đọc Khóa 56');
    browser=await chromium.launch({channel:'chrome',headless:true});
    const desktop=await browser.newPage({viewport:{width:1366,height:880}});
    const errors=[];
    desktop.on('pageerror',error=>errors.push(error.message));
    const listUrl=/\/teacher\/peer-library\?/u;
    const listRequests=[];
    desktop.on('request',request=>{if(listUrl.test(request.url()))listRequests.push(request.url());});
    await desktop.goto(base);
    await desktop.waitForFunction(()=>window.ready);
    assert.equal(await desktop.evaluate(()=>window.ready),true);
    assert.equal(listRequests.length,0);
    const peer=desktop.getByRole('tab',{name:/Kho giảng viên/});
    await peer.click();
    await desktop.getByRole('button',{name:'Xem trước Nghe hiểu Khóa 67'}).waitFor();
    assert.ok(await desktop.getByRole('button',{name:/Khóa 67 1/}).getAttribute('aria-pressed')==='true');
    await desktop.getByRole('button',{name:'Xem trước Nghe hiểu Khóa 67'}).click();
    await desktop.getByRole('heading',{name:'Chọn A',exact:true}).waitFor();
    assert.equal(await desktop.getByRole('dialog').getByRole('button',{name:/^Sửa|^Xóa|^Giao bài|^Nộp/}).count(),0);
    await desktop.getByRole('button',{name:'Sao chép vào Kho cá nhân',exact:true}).click();
    await desktop.getByLabel('Tên bản sao').fill('Bản sao của người đang xem');
    const submittedCopies=[];
    const copyUrl=/\/teacher\/peer-library\/[^/]+\/copy$/u;
    await desktop.route(copyUrl,async route=>{
      submittedCopies.push(route.request().postDataJSON());
      if(submittedCopies.length>1)return route.continue();
      const result=await route.fetch();
      assert.equal(result.status(),201);
      await route.abort('failed');
    });
    const create=desktop.getByRole('button',{name:'Tạo bản sao',exact:true});
    await create.click();
    await desktop.waitForFunction(()=>!document.querySelector('form button[type=submit]:disabled'));
    await create.click();
    await desktop.getByRole('button',{name:'Mở Kho cá nhân',exact:true}).click();
    assert.equal(submittedCopies.length,2);
    assert.deepEqual(submittedCopies[1],submittedCopies[0]);
    assert.equal((await db.query('SELECT count(*)::int AS n FROM learning.form_peer_copy')).rows[0].n,1);
    await desktop.locator('#draft').getByText('Bản sao của người đang xem').waitFor();
    await desktop.getByRole('tab',{name:/Kho cá nhân/}).getAttribute('aria-selected').then(value=>assert.equal(value,'true'));
    await peer.click();
    await desktop.getByRole('button',{name:'Xem trước Nghe hiểu Khóa 67'}).waitFor();
    let releaseOldPreview;
    const oldPreviewWaiting=new Promise(resolve=>{releaseOldPreview=resolve;});
    let oldPreviewRequested;
    const oldPreviewStarted=new Promise(resolve=>{oldPreviewRequested=resolve;});
    await desktop.route(/\/teacher\/peer-library\/draft%3A[^/?]+$/iu,async route=>{
      const response=await route.fetch();
      oldPreviewRequested();
      await oldPreviewWaiting;
      await route.fulfill({response}).catch(()=>{});
    });
    await desktop.getByRole('button',{name:'Xem trước Nghe hiểu Khóa 67'}).click();
    await oldPreviewStarted;
    await desktop.evaluate(()=>window.switchAccount('other'));
    releaseOldPreview();
    await peer.waitFor({state:'hidden'});
    assert.equal(await desktop.getByRole('dialog').count(),0);
    assert.deepEqual(errors,[]);
    const mobile=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
    await mobile.goto(base+'/?actor=lead67');
    assert.equal(await mobile.evaluate(()=>window.ready),true);
    await mobile.getByRole('tab',{name:/Kho giảng viên/}).click();
    await mobile.getByRole('button',{name:/Khóa 56 1/}).click();
    await mobile.getByRole('button',{name:'Xem trước Luyện đọc Khóa 56'}).waitFor();
    assert.equal(await mobile.evaluate(()=>document.documentElement.scrollWidth),390);
    await mobile.goto(base+'/?actor=other');
    assert.equal(await mobile.evaluate(()=>window.ready),true);
    assert.equal(await mobile.getByRole('tab',{name:/Kho giảng viên/}).count(),0);
    const keywordSource=previewFormImport('type,prompt\nreflection,Giữ nguyên từ cũ.').payload;
    keywordSource.definition.title='Nhóm từ khóa lịch sử';keywordSource.definition.courseCode='67';
    const [keywordFirst]=keywordSource.definition.blocks[0].items;
    Object.assign(keywordFirst,{interactionType:'multi_choice_group',layoutType:'keyword_selection',displayNumber:'1',
      pedagogicalTypeCode:'keyword_identification',graderType:'none',maxScore:0,
      options:[{id:'w1',label:'từ đầu'},{id:'w2',label:'từ sau'}],interactionConfig:{maxSelections:2}});
    keywordSource.definition.blocks[0].items.push({...structuredClone(keywordFirst),position:2,displayNumber:'1A',
      itemVersionId:randomUUID(),itemFamilyId:randomUUID(),prompt:'Phần A'});
    const bodyHash='a'.repeat(64);
    await db.query("INSERT INTO learning.form_draft(create_operation_id,owner_email,draft_scope,public_definition,private_definition,content_hash) VALUES ($1,'author@example.test','personal',$2,$3,$4)",
      [randomUUID(),JSON.stringify(keywordSource.definition),JSON.stringify(keywordSource.gradingKey),bodyHash]);
    await desktop.reload();
    assert.equal(await desktop.evaluate(()=>window.ready),true);
    await desktop.getByRole('tab',{name:/Kho giảng viên/}).click();
    await desktop.getByRole('button',{name:'Xem trước Nhóm từ khóa lịch sử'}).click();
    await desktop.getByRole('heading',{name:'Câu 1',exact:true}).waitFor();
    assert.equal(await desktop.getByRole('dialog').getByRole('button',{name:'từ đầu',exact:true}).count(),2);
    assert.equal(await desktop.getByRole('button',{name:'Sao chép vào Kho cá nhân',exact:true}).count(),0);
    await desktop.getByRole('dialog').getByRole('button',{name:'Đóng',exact:true}).click();

    for(let index=0;index<31;index+=1)await seedDraft('56',`Nhóm phân trang ${String(index).padStart(2,'0')}`);
    await desktop.getByRole('button',{name:/^Khóa 56/}).click();
    await desktop.getByRole('searchbox').fill('nhom phan trang');
    const rowNames=async()=>desktop.getByRole('button',{name:/^Xem trước Nhóm phân trang/u}).allTextContents();
    const fixtures=desktop.getByRole('button',{name:/^Xem trước Nhóm phân trang/u});
    await fixtures.last().waitFor();
    assert.equal((await rowNames()).length,30);
    const pageOne=await fixtures.evaluateAll(nodes=>nodes.map(node=>node.getAttribute('aria-label')));
    await desktop.getByRole('button',{name:'Trang sau'}).click();
    await fixtures.first().waitFor();
    const pageTwo=await fixtures.evaluateAll(nodes=>nodes.map(node=>node.getAttribute('aria-label')));
    assert.equal(pageTwo.length,1);
    assert.equal(new Set([...pageOne,...pageTwo]).size,31);

    let releaseSlowSearch;
    const waitingForSearchRelease=new Promise(resolve=>{releaseSlowSearch=resolve;});
    let notifySlowSearch;
    const slowSearchStarted=new Promise(resolve=>{notifySlowSearch=resolve;});
    let notifySlowResponse;
    const slowResponseSent=new Promise(resolve=>{notifySlowResponse=resolve;});
    await desktop.route(listUrl,async route=>{
      if(new URL(route.request().url()).searchParams.get('query')!=='Nhóm phân trang 08')return route.continue();
      const response=await route.fetch();
      notifySlowSearch();
      await waitingForSearchRelease;
      await route.fulfill({response});
      notifySlowResponse();
    });
    await desktop.getByRole('searchbox').fill('Nhóm phân trang 08');
    await slowSearchStarted;
    await desktop.getByRole('searchbox').fill('Nhóm phân trang 23');
    const newSearch=desktop.getByRole('button',{name:'Xem trước Nhóm phân trang 23',exact:true});
    await newSearch.waitFor();
    releaseSlowSearch();
    await slowResponseSent;
    await desktop.evaluate(()=>new Promise(requestAnimationFrame));
    assert.equal(await newSearch.count(),1);
    assert.equal(await desktop.getByRole('button',{name:'Xem trước Nhóm phân trang 08',exact:true}).count(),0);
    await desktop.getByRole('searchbox').fill('phieu khong co trong kho');
    await desktop.getByText('Không tìm thấy bài phù hợp.',{exact:true}).waitFor();

    await seedDraft('56','Đề riêng của giảng viên khác','other');
    const allCourses=desktop.getByRole('button',{name:/^Tất cả/});
    await allCourses.click();
    const nameSearch=desktop.getByRole('searchbox');
    await nameSearch.fill('');
    const owner=desktop.getByRole('combobox',{name:'Lọc theo giảng viên'});
    await owner.selectOption({label:'Giảng viên khác'});
    const otherAuthor=desktop.getByRole('button',{name:'Xem trước Đề riêng của giảng viên khác',exact:true});
    await otherAuthor.waitFor();
    assert.equal(await fixtures.count(),0);

    const retryQuery='Đề riêng của giảng viên khác';
    let retryRequests=0;
    await desktop.route(listUrl,route=>{
      if(new URL(route.request().url()).searchParams.get('query')!==retryQuery)return route.fallback();
      if(++retryRequests>1)return route.continue();
      return route.fulfill({status:503,json:{ok:false,message:'Kho mẫu tạm lỗi'}});
    });
    await nameSearch.fill(retryQuery);
    const retry=desktop.getByRole('button',{name:'Thử lại',exact:true});
    await retry.waitFor();
    await retry.click();
    await otherAuthor.waitFor();
    assert.equal(retryRequests,2);
    assert.equal(await owner.locator('option:checked').textContent(),'Giảng viên khác');
    assert.deepEqual(errors,[]);
    console.log(JSON.stringify({passed:true,desktop:1366,mobile:390,cases:['KHO-01','KHO-02','KHO-03'],source:'isolated router and Pages',browserErrors:errors}));
  }finally{
    await browser?.close();
    if(server)await new Promise(resolve=>server.close(resolve));
    await db.close();
    if(previousAllowlist===undefined)delete process.env.LEARNING_PEER_LIBRARY_EMAILS;
    else process.env.LEARNING_PEER_LIBRARY_EMAILS=previousAllowlist;
  }
});
