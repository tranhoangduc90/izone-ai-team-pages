// Chromium, dùng giao diện thật với số liệu và tài khoản thử trên máy chủ cách ly.
import assert from 'node:assert/strict';
import test from 'node:test';
import {createServer} from 'node:http';
import {once} from 'node:events';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {resolve,extname,sep} from 'node:path';
import {createRequire} from 'node:module';
import {homedir} from 'node:os';
const playwright=process.env.PLAYWRIGHT_PACKAGE||(process.platform==='win32'
  ? resolve(homedir(),'.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/package.json')
  : import.meta.url);
const {chromium}=createRequire(playwright)('playwright');
const root=resolve(process.env.PROGRESS_LOG_PAGES_ROOT||fileURLToPath(new URL('../',import.meta.url)));
const id=n=>'aaaaaaaa-aaaa-4aaa-8aaa-'+String(n).padStart(12,'0');
async function fixture(t){
  const server=createServer(async(req,res)=>{
    try{
      const url=new URL(req.url,'http://fixture');
      if(url.pathname==='/host'){
        const teacher=await readFile(resolve(root,'progress-log/teacher-thuy.html'),'utf8');
        const style=(teacher.match(/<link[^>]+stylesheet[^>]*>/g)||[]).join('');
        res.setHeader('content-type','text/html;charset=UTF-8');
        res.end('<!doctype html><html lang="vi"><head><base href="/progress-log/">'+style+
          '<meta name="viewport" content="width=device-width,initial-scale=1"></head><body class="thuy-live thuy-teacher"><main id="host"></main></body></html>');return;
      }
      const path=resolve(root,'.'+url.pathname);
      if(!path.startsWith(root+sep))throw Error();
      res.setHeader('content-type',{'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml'}[extname(path)]||'text/plain');
      res.end(await readFile(path));
    }catch{res.writeHead(404);res.end();}
  });
  server.listen(0,'127.0.0.1');await once(server,'listening');
  t.after(()=>server.close());
  const origin='http://127.0.0.1:'+server.address().port;
  const browser=await chromium.launch({channel:'chrome',headless:true});
  t.after(()=>browser.close());
  return {origin,browser};
}

test('Đáp án dài giữ nguyên khi thu phóng, xem trước, nộp và đọc lại',{timeout:90000},async t=>{
 const {browser,origin}=await fixture(t);
 const out=process.env.LAYOUT_EVIDENCE,baseline=process.env.PROGRESS_BEFORE==='1';
 if(out)await mkdir(out,{recursive:true});
 const label='Yếu tố ảnh hưởng tới kết quả học tập và cách giải quyết trong buổi học tiếp theo';
 const word='ĐoạnVănKhôngCóKhoảngTrắng'.repeat(5);
 const item={position:1,displayNumber:'1',itemVersionId:id(1),itemFamilyId:id(1),kind:'exercise',interactionType:'single_choice',layoutType:'matching_heading_dropdown',
  pedagogicalTypeCode:'matching_heading',graderType:'exact_option',prompt:'Đoạn văn A',maxScore:1,required:true,skillCodes:['reading'],interactionConfig:{},
  options:[{id:'i',label},{id:'ii',label:word}]};
 const assignment={assignmentId:id(3),publicToken:id(3),sessionNumber:1,class:{id:'fixture',name:'Lớp mẫu'},roster:[{studentRef:id(4),name:'Học viên thử'}],
  definitionHash:'a'.repeat(64),definition:{title:'Đọc hiểu · Ghép tiêu đề',kind:'mixed',blocks:[{blockId:id(5),checkpoint:1,title:'Chọn tiêu đề',items:[item]}]},
  blockReleases:[{blockId:id(5),status:'open'}]};
 const records=[],errors=[];
 for(const preview of [true,false]){
  let submitted;
  const page=await browser.newPage({viewport:{width:390,height:844}});page.setDefaultTimeout(6000);
  page.on('pageerror',e=>errors.push(e.message));page.on('console',msg=>{if(msg.type()==='error')console.log('browser',msg.text().slice(0,180));});
  await page.route('**/*',async route=>{
    const req=route.request(),url=new URL(req.url()),p=url.pathname,json=data=>route.fulfill({contentType:'application/json',body:JSON.stringify({ok:true,...data})});
    if(p.endsWith('/config.js'))return route.fulfill({contentType:'text/javascript',body:'window.PROGRESS_LOG_CONFIG={DEMO_MODE:true,API_BASE_URL:location.origin,DEMO_AUTO_STUDENT:true};'});
    if(!p.startsWith('/api/'))return url.origin===origin?route.continue():route.abort();
    if(p.endsWith('/demo/runs'))return json({run:{publicToken:id(3),teacherToken:id(9)}});
    if(p.endsWith('/runs/open-blocks'))return json({});
    if(p.endsWith('/assignments/open'))return json({assignment});
    if(p.endsWith('/student/course-journey'))return json({journey:{
      class:{classId:'fixture',name:'Lớp mẫu'},student:assignment.roster[0],summary:{totalSessions:1,attendedSessions:0,submittedComplete:0,availableReports:0},
      sessions:[{sessionNumber:1,sessionDate:'2026-11-30',assignmentId:assignment.assignmentId,assignmentStatus:'published',
        title:assignment.definition.title,firstBlockStatus:'open',publicToken:assignment.publicToken,submissionWindow:{canSubmit:true}}]}});
    if(p.endsWith('/attempts/resume'))return route.fulfill({status:404,contentType:'application/json',body:'{"ok":false,"error":"ATTEMPT_NOT_FOUND"}'});
    if(p.endsWith('/attempts/start'))return json({attempt:{attemptToken:id(6),draft:{},draftRevision:0,identity:{studentRef:id(4),studentName:'Học viên thử',classId:'fixture',className:'Lớp mẫu',sessionNumber:1},checkpointSubmissions:[]}});
    if(p.endsWith('/attempts/draft'))return json({draft:{revision:req.postDataJSON().revision}});
    if(p.endsWith('/attempts/checkpoints/submit'))return json({checkpointSubmission:{blockId:id(5),checkpoint:1}});
    if(p.endsWith('/attempts/submit')){
      submitted=req.postDataJSON().responses[id(1)];
      return json({receipt:{message:'Đã nhận'},result:{answerRelease:'released',items:[{itemVersionId:id(1),rawAnswer:submitted,verdict:'correct',expectedAnswer:'ii',maxScore:1}]}});
    }
    return json({comments:[]});
  });
  if(preview){
    await page.goto(origin+'/host');
    await page.evaluate(async()=>{
      const {createFormLibrary}=await import('/progress-log/teacher-form-library.js');
      const entry={id:'e1',title:'Đọc hiểu · Ghép tiêu đề',itemCount:1,canEditShared:true,contentHash:'a'.repeat(64)};
      const lib=createFormLibrary({host:document.querySelector('#host'),request:async path=>{
        if(path.endsWith('scope=izone'))return {entries:[entry]};
        if(path.endsWith('/e1'))return {entry};
        if(path.endsWith('preview-grant'))return {grant:'test'};
        return {entries:[]};
      }});
      await lib.refresh();
    });
    await page.locator('.thuy-library-name').click();
  }else await page.goto(origin+'/progress-log/thuy.html#assignment='+id(3));
  const root=preview?page.frameLocator('iframe'):page;
  const start=root.getByRole('button',{name:'Bắt đầu làm'}).first();
  await start.click().catch(async e=>{console.log((await root.locator('body').innerText()).slice(-480));throw e;});
  const select=root.locator('.matching-heading-select').first(),summary=root.locator('.heading-choice-preview').first();
  await select.waitFor();assert.equal(await root.getByText(/Chưa tải được danh sách/).count(),0);
  assert.ok(await select.getAttribute('aria-labelledby'));
  async function measure(width,phase){
    await page.setViewportSize({width,height:width<480?844:920});
    await page.evaluate(()=>new Promise(f=>requestAnimationFrame(()=>requestAnimationFrame(f))));
    const x=await root.locator('body').evaluate((body)=>{
      const el=body.querySelector('.matching-heading-select'),box=body.querySelector('.question-content'),text=body.querySelector('.heading-choice-preview')||body.querySelector('.thuy-part-review article');
      return {inner:innerWidth,x:document.documentElement.scrollWidth-innerWidth,choice:el?.offsetWidth,space:box?.offsetWidth,
        titleBottom:box?.querySelector('h3')?.getBoundingClientRect().bottom,top:el?.getBoundingClientRect().top,
        textOverflow:text?text.scrollWidth-text.clientWidth:0};
    });
    const outer=await page.evaluate(()=>({x:document.documentElement.scrollWidth-innerWidth,
      dialog:document.querySelector('dialog')?.scrollWidth-document.querySelector('dialog')?.clientWidth||0,
      extra:document.querySelector('.thuy-management-body')?.scrollHeight-document.querySelector('.thuy-management-body')?.clientHeight||0}));
    const record={preview,width,phase,...x,outer};records.push(record);
    if(out&&[390,1440].includes(width)&&['selected','empty','submitted'].includes(phase)){
      const target=phase==='submitted'?root.locator('.thuy-part-review article'):select;
      await target.first().scrollIntoViewIfNeeded();
      await page.screenshot({path:out+'/'+(preview?'preview':'student')+'-'+width+'-'+phase+'.png'});
    }
  }
  for(const width of [320,360,390,430,768,1440])await measure(width,'empty');
  await select.focus();await select.selectOption('i');
  assert.ok((await summary.innerText()).includes(label));
  for(const width of [1440,768,430,390,360,320]){
    await measure(width,'selected');assert.equal(await select.inputValue(),'i');
  }
  await select.selectOption('ii');
  assert.ok((await summary.textContent()).includes(word));
  for(const width of [320,360,390,430,768,1440,720,195])await measure(width,'unbroken');
  await page.setViewportSize({width:1440,height:900});
  await page.evaluate(()=>{document.documentElement.style.zoom='200%';});
  if(preview)await root.locator('html').evaluate(el=>{el.style.zoom='200%';});
  await measure(1440,'zoom');assert.equal(await select.inputValue(),'ii');
  await page.evaluate(()=>{document.documentElement.style.zoom='';});
  if(preview)await root.locator('html').evaluate(el=>{el.style.zoom='';});
  await page.setViewportSize({width:390,height:440});
  await root.getByRole('button',{name:'Thu gọn'}).click();
  await root.getByRole('button',{name:'Tiếp tục làm'}).click();
  assert.equal(await select.inputValue(),'ii');
  if(preview)assert.equal(await page.getByRole('button',{name:'Đóng',exact:true}).isVisible(),true);
  await root.locator('[data-thuy-submit]').click();
  await root.locator('.thuy-part-review article').first().waitFor();
  assert.equal(submitted,'ii');
  assert.ok((await root.locator('.thuy-part-review').first().innerText()).includes(word));
  for(const width of [320,360,390,430,768,1440,720,195])await measure(width,'submitted');
  if(preview)await page.getByRole('button',{name:'Đóng',exact:true}).click();
  await page.close();
 }
 if(out)await writeFile(out+'/layout.json',JSON.stringify(records,null,2));
 const failed=records.filter(r=>r.x>1||r.outer.x>1||r.outer.dialog>1||r.textOverflow>1||
   (r.space&&r.inner<=430&&(r.choice<r.space-1||r.top<r.titleBottom-1)));
 console.log('samples',records.length,'failures',failed.length,'390px',records.filter(r=>r.phase==='selected'&&r.width===390));
 if(!baseline)assert.deepEqual(failed.slice(0,4),[]);
 assert.deepEqual(errors,[]);
});
