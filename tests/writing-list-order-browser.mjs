// Run the actual page against local assets and synthetic, read-only responses.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {fileURLToPath,pathToFileURL} from 'node:url';
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE?pathToFileURL(process.env.PLAYWRIGHT_MODULE).href:'playwright');
const base='https://tranhoangduc90.github.io/izone-ai-team-pages/';
const assignment={id:'mock-writing',title:'Writing · Luyện tập bài luận',classId:'7001',className:'IC7001',taskType:'task2',lesson:9,question:'Should children learn to work together?',writingPart:'essay',status:'open'};
const person={role:'teacher',id:'test-teacher',name:'Giảng viên thử',label:'Giảng viên thử'};
const rows=Array.from({length:17},(_,i)=>({id:'sub'+i,student_id:'s'+i,label:'Học viên thử '+i,class_id:'7001',assignment_id:assignment.id,title:assignment.title,status:'submitted'}));
for(const width of [1366,360,320]){
 test('Writing '+width+' · mở bài, trả về đúng dòng và bỏ lỗi cũ',{timeout:30000},async()=>{
  const displayRows=rows.map((row,i)=>width===320&&i===16?{...row,label:row.label+' Nguyễn Trần '+'Dài'.repeat(16)}:row);
  const browser=await chromium.launch({channel:'chrome'});
  const page=await browser.newPage({viewport:{width,height:width===360?740:768},serviceWorkers:'block'});
  const errors=[],records=[],out=process.env.WRITING_LIST_EVIDENCE;
  let delayed=false,release,started;
  const waiting=new Promise(resolve=>{release=resolve});
  const sent=new Promise(resolve=>{started=resolve});
  page.setDefaultTimeout(4500);
  page.on('pageerror',e=>errors.push(e.message));
  try{
   if(out)await mkdir(out,{recursive:true});
   await page.addInitScript(()=>{window.IzoneTeacherSso={restore:async()=>true}});
   await page.route('**/*',async r=>{
    const req=r.request(),url=req.url(),path=new URL(url).pathname;
    if(req.method()!=='GET'){errors.push(req.method()+' '+path);return r.abort()}
    if(url.startsWith(base)){
     const rel=path.slice(new URL(base).pathname.length);
     if(!/^(homework-writing|shared)\/[\w./-]+$/.test(rel)||rel.includes('..'))return r.abort();
     return r.fulfill({path:fileURLToPath(new URL('../'+rel,import.meta.url))}).catch(()=>r.abort());
    }
    const reply=(json,status=200)=>r.fulfill({json,status,headers:{'access-control-allow-origin':new URL(base).origin,'access-control-allow-credentials':'true'}});
    if(path.endsWith('/access/config'))return reply({version:1,product:'homework-writing-5667-local',mode:'online',teacherConsumer:'homeworkwriting'});
    if(path.endsWith('/session'))return reply({person,csrf:'mock'});
    if(path.endsWith('/assignments'))return reply([assignment]);
    if(path.endsWith('/teacher/submissions'))return reply(displayRows);
    if(path.endsWith('/teacher/handout-checks'))return reply([]);
    if(path.endsWith('/teacher/submissions/sub15')){
     if(delayed){started();await waiting}
     return reply({code:'TEACHER_NOT_ASSIGNED',message:'Giảng viên chưa có quyền duyệt bài này.'},403);
    }
    if(path.endsWith('/teacher/submissions/sub16'))return reply({assignment,submission:{...rows[16],text:'Sixteen. '+('Working in teams helps children learn. ').repeat(35),created_ms:Date.UTC(2026,11,15)},deliveries:[]});
    return r.abort();
   });
   async function shot(name){
    const rec=await page.evaluate(()=>({title:document.querySelector('#app h1')?.innerText,y:scrollY,focus:document.activeElement.dataset.review||document.activeElement.tagName,query:document.querySelector('#teacher-search')?.value,overflow:document.documentElement.scrollWidth-innerWidth,original:document.querySelector('.student-original')?.innerText.slice(0,8)}));
    records.push({name,...rec});
    if(out)await page.screenshot({path:out+'/'+width+name+'.jpg'});
    return rec;
   }
   await page.goto(base+'homework-writing/index.html?workspace=k67&mode=teacher');
   const search=page.locator('#teacher-search'),open=i=>page.locator('[data-review="sub'+i+'"]').click();
   await search.waitFor();await shot('list');
   await search.fill('Không có tên này');await shot('empty');
   assert.match(await page.locator('#teacher-filter-result').innerText(),/0 \/ 17/);
   await search.press('Tab');assert.equal(await page.evaluate(()=>document.activeElement.id),'teacher-clear');
   await page.keyboard.press('Enter');assert.equal(await page.locator('[data-review]').count(),17);
   await search.fill(rows[16].label);await shot('one');
   assert.equal(await page.locator('#teacher-queue .table-scroll').evaluate(t=>t.scrollWidth-t.clientWidth),0);
   await open(16);await page.waitForTimeout(450);
   const detail=await shot('detail');
   assert.equal(detail.y,0);assert.equal(detail.overflow,0);assert.equal(detail.focus,'H1');
   assert.ok(detail.title.includes(displayRows[16].label));assert.equal(detail.original,'Sixteen.');
   await page.locator('#back-teacher').click();await page.waitForTimeout(400);
   const back=await shot('back');assert.equal(back.query,rows[16].label);assert.equal(back.focus,'sub16');
   await search.fill(rows[15].label);await open(15);await page.waitForTimeout(400);
   const denied=await shot('denied');assert.equal(denied.original,undefined);assert.match(await page.locator('#app').innerText(),/chưa có quyền/);
   await page.locator('#home').click();await search.waitFor();
   await search.fill('Học viên thử 1');delayed=true;
   await open(15);await sent;await open(16);await page.waitForTimeout(450);
   const current=await shot('current');assert.equal(current.original,'Sixteen.');
   const response=page.waitForResponse(r=>r.url().endsWith('/sub15')&&r.status()===403);
   release();await response;await page.waitForTimeout(400);
   assert.deepEqual(await shot('late'),current);assert.deepEqual(errors,[]);
  }finally{
   release();if(out)await writeFile(out+'/'+width+'.json',JSON.stringify({records,errors}));await browser.close();
  }
 });
}
