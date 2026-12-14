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
async function fixtureSite(t){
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
      res.setHeader('content-type',{'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.svg':'image/svg+xml'}[extname(path)]||'text/plain');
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
const pairs=[[2,100],[3,99],[4,98],[5,97],[8,95],[9,94],[10,93],[11,92],[13,91],[26,90],[31,89]];
function fixture(){
 const rows=[...Array.from({length:31},(_,i)=>i+1),96,...pairs.map(pair=>pair[1])];
 const sessions=rows.map(sessionNumber=>{
   const master=pairs.find(pair=>pair[1]===sessionNumber)?.[0]||sessionNumber;
   const n=master===7?6:master===96?7:master;
   const assigned=master===sessionNumber&&[2,3,4,5,6,8,9,10,11].includes(master);
   return {sessionNumber,erpSessionId:String(4000+n),sessionDate:n===7?'2026-10-08':'2026-10-05',
      scheduleStatus:'connected',portalSessionNumber:n,assignmentId:assigned?'form-'+master:null};
 });
 const links=sessions.map(s=>({storageSessionNumber:s.sessionNumber,id:s.erpSessionId,
   ...(s.sessionNumber===6?{historyConflict:true}:{}),...(s.sessionNumber>=89?{commentSlot:'preview'}:{})}));
 const entries=[...new Map(sessions.map(s=>[s.erpSessionId,{id:s.erpSessionId,sessionNumber:s.portalSessionNumber,status:'active',date:s.sessionDate}])).values()];
 return {classId:'c1',student:{studentRef:'p'},sessions,portalSchedule:{links,entries,stale:false,version:'v1'}};
}

test('Mở đúng phiếu, giữ riêng hai nháp và lọc nhận xét của từng người qua ba nhịp',async t=>{
 const {browser,origin}=await fixtureSite(t);
 const page=await browser.newPage({viewport:{width:1440,height:940}});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(6500);
 await page.goto(origin+'/host');
 const sample=fixture();
 const result=await page.evaluate(async view=>{
  const [{historyCards,arrangeHistory},{renderCourseOverview,updateCourseOverviewSchedule},{paintJourneyComments},
   {commentEditor},{renderPersonSkills,buildSkillCourse,renderTeacherSkills,teacherSkillPeople}]=await Promise.all([
    import('/progress-log/session-history.js'),import('/progress-log/teacher-course-overview.js'),
    import('/progress-log/session-comments.js'),import('/progress-log/teacher-session-comments.js'),
    import('/progress-log/thuy-live/course-skills.js')]);
  const host=document.querySelector('#host');
  const box=()=>host.appendChild(document.createElement('div')),regular=box(),skills=box(),student=box(),editor=box();
  const calls=[],open=[],opened=[];
  const note={studentRef:'p',sessionNumber:100,noteText:'Ghi chú thứ hai',visibility:'visible'};
  const person={studentRef:'p',name:'Người mẫu',current:true,cells:view.sessions.map(s=>({
    sessionNumber:s.sessionNumber,assignmentId:s.assignmentId,status:s.assignmentId?'complete':'no_assignment',
    ...(s.sessionNumber===100?{sessionComment:note}:{}),...(s.sessionNumber===99?{hasOwnDraft:true}:{})}))};
  const overview={...view,students:[person],totalSessions:31,
    sessions:view.sessions.map(s=>({...s,assignments:s.assignmentId?[{assignmentId:s.assignmentId,title:'Bài '+s.sessionNumber}]:[]}))};
  window.ledger={calls,open,opened};
  renderCourseOverview(regular,overview,{onOpen:(p,c)=>open.push(c.sessionNumber),onComment:(p,c)=>calls.push(c.sessionNumber)});
  const details=regular.querySelector('details');details.open=true;
  const scroll=regular.querySelector('.overview-table-scroll');scroll.scrollLeft=200;
  const before=scroll.scrollLeft;
  updateCourseOverviewSchedule(regular,{...overview,portalSchedule:{...overview.portalSchedule,version:'moved'}});
  const preserved=regular.querySelector('details').open&&regular.querySelector('.overview-table-scroll').scrollLeft===before;
  const table=regular.querySelector('table'),columns=table.querySelectorAll('thead th').length-1;
  const second=table.querySelectorAll('tbody td')[1];
  second.querySelectorAll('.overview-cell').forEach(el=>el.click());
  second.querySelectorAll('button.mini-action').forEach(el=>el.click());
  const course=buildSkillCourse(overview,[]);
  const roster=box();renderTeacherSkills(roster,course,{onSummary:()=>{}});
  const search=roster.querySelector('input[type=search]');
  search.focus();search.value='Người m';search.setSelectionRange(2,4);
  search.dispatchEvent(new InputEvent('input',{bubbles:true,isComposing:true}));
  const cursor=()=>[document.activeElement===search,search.isConnected,search.selectionStart,search.selectionEnd,teacherSkillPeople(roster).length];
  const typed=cursor();
  for(let i=0;i<3;i++)renderTeacherSkills(roster,{...course,generatedAt:i},{onSummary:()=>{}});
  const refreshed=cursor();
  search.value='Không khớp';search.dispatchEvent(new Event('input'));
  const none=teacherSkillPeople(roster).length;
  search.value='';search.dispatchEvent(new Event('input'));
  const back=teacherSkillPeople(roster).length;
  const render=()=>renderPersonSkills(skills,course,person,{onOpen:(student,n)=>opened.push(n),studentView:true,teacherView:true});
  render();
  const selected=skills.querySelector('[data-history-slot="2"]');selected.focus();
  for(let i=0;i<3;i++){course.overview.portalSchedule.checkedAt=String(i);render();}
  const kept=document.activeElement===selected;
  for(const n of [2,100,3,99,96])skills.querySelector('[data-history-slot="'+n+'"]').click();
  const list=student.appendChild(document.createElement('div')),rows=view.sessions.map(s=>s.sessionNumber===100?{...s,sessionComment:note}:s);
  const model=historyCards(view,rows),cards=new Map(model.items.map(s=>{
    const card=document.createElement('article');card.dataset.sessionNumber=s.sessionNumber;return [s.sessionNumber,card];
  }));
  arrangeHistory(list,model.groups,cards);
  paintJourneyComments(student,list,model.items,()=>{},{showLatest:false});
  const filter=student.querySelector('select');filter.value='comments';filter.dispatchEvent(new Event('change'));
  const visible=[...list.children].filter(node=>!node.hidden).length;
  const right=cards.get(2).hidden&&!cards.get(100).hidden;
  const writes=[];let active;
  async function edit(n,value){
    const target={classId:'c1',studentRef:'p',sessionNumber:n,portalSessionId:'4002'};
    active=n;
    const draft=commentEditor({target,studentName:'Người mẫu',reviewerKey:'teacher@example.invalid',current:()=>active===n,
      onSaved:()=>{},request:async(path,opt)=>{
        if(opt.method){writes.push(opt.body.sessionNumber);return {draft:{...opt.body,revision:1}};}
        return {...target,draft:null,comment:null};
      }});
    active=n;editor.replaceChildren(draft.element);
    await new Promise(resolve=>setTimeout(resolve,25));
    const textarea=editor.querySelector('textarea');
    const initial=textarea.value;
    if(value){textarea.value=value;textarea.dispatchEvent(new Event('input'));}
    return initial;
  }
  const a=await edit(2,'lịch sử 2'),b=await edit(100,'lịch sử 100');
  const c=await edit(2);[...editor.querySelectorAll('button')].find(x=>x.textContent==='Lưu nháp').click();await new Promise(resolve=>setTimeout(resolve,40));
  const d=await edit(100);
  return {typed,refreshed,none,back,columns,open,calls,opened,preserved,kept,visible,right,a,b,c,d,writes};
 },sample);
 assert.deepEqual(result.typed,[true,true,2,4,1]);assert.deepEqual(result.refreshed,result.typed);
 assert.equal(result.none,0);assert.equal(result.back,1);
 assert.equal(result.columns,32);assert.equal(result.preserved,true);assert.equal(result.kept,true);
 assert.deepEqual(result.open,[2,100]);assert.deepEqual(result.calls,[2,100]);assert.deepEqual(result.opened,[2,100,3,99,96]);
 assert.equal(result.visible,1);assert.equal(result.right,true);assert.equal(result.a,'');assert.equal(result.b,'');
 assert.equal(result.c,'lịch sử 2');assert.equal(result.d,'lịch sử 100');assert.deepEqual(result.writes,[2]);assert.deepEqual(errors,[]);
});
