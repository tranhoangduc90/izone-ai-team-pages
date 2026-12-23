import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import test from 'node:test';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {serveDirectory} from './fixtures/static-ui-server.mjs';

const root=fileURLToPath(new URL('../',import.meta.url));
const {chromium}=await import(pathToFileURL(process.env.PLAYWRIGHT_MODULE));
const liveBase=undefined;
let site,browser;
test.before(async()=>{
 site=liveBase?{origin:new URL(liveBase).origin,close:async()=>{}}:await serveDirectory(root);
 browser=await chromium.launch({channel:'chrome',headless:true});
});
test.after(async()=>{await browser?.close();await site?.close();});

function fixture(content,minimum,total,teacher){
 const identity={ownerId:'fixture-owner',courseId:'fixture-class',name:'Học viên thử',className:'LỚP THỬ'};
 const answers=Object.fromEntries(content.targets.map(({id})=>[id,'Câu trả lời thử']));
 const draft={body:{answers,annotations:[],flags:[],notes:''},revision:1,savedAt:'2026-11-23T06:00:00Z'};
 let practiceListener;
 const client=window.ReadingServerClient={identity,access:{config:{demo:true}},initialHistory:{attempts:[]},
  state:{status:'saved',completeness:{filled_cells:total,total_cells:total,minimum_required:minimum}},
  initialize:async()=>({content,identity,draft,teacher,history:[],config:{demo:true}}),
  watchPractice(_attemptId,onChange){practiceListener=onChange;onChange({status:'not_started'});return ()=>{};},
  flush:async()=>{},
  stopPoll(){},poll(id,receive){window.finishGrade=()=>receive({...window.submitted,status:'done',
   result:{feedback:window.extra||Object.fromEntries(content.targets.map(t=>[t.id,{status:'correct',reason:'Test feedback',modelAnswer:'A'}]))}})},
  async submit(){
   window.submitCount=(window.submitCount||0)+1;
   return window.submitted={attemptId:'fixture-1',runNo:1,draftRevision:1,createdAt:new Date().toISOString(),status:'queued',
    snapshot:draft.body,completeness:client.state.completeness};
  },
  schedule(){client.state.status='dirty';window.dispatchEvent(new Event('reading67:server-state'));return true;},
 };
 window.setReadCount=count=>{client.state.status='saved';client.state.completeness.filled_cells=count;window.dispatchEvent(new Event('reading67:server-state'));};
 window.setReadPractice=status=>practiceListener({status});
}

async function open(t,slug,id,minimum,total,width,teacher=false){
 const {content}=JSON.parse(await fs.readFile(path.join(root,'homework-demo','data',`${id}.json`),'utf8'));
 const context=await browser.newContext({viewport:{width,height:800}}),page=await context.newPage();
 t.after(()=>context.close());page.setDefaultTimeout(12000);
 const errors=[],writes=[];page.on('pageerror',error=>errors.push(error.message));
 await context.route('**/*',route=>{
  const req=route.request(),url=new URL(req.url());
  if(req.method()!=='GET'){writes.push(url.pathname);return route.abort();}
  if(url.origin!==site.origin)return route.abort();
  if(url.pathname.endsWith('/api-config.js'))return route.fulfill({body:'',contentType:'text/javascript'});
  if(url.pathname.endsWith('/web-client.js')||url.pathname.endsWith('/learner-client.js'))return route.fulfill({contentType:'text/javascript',body:`(${fixture})(${JSON.stringify(content)},${minimum},${total},${teacher})`});
  return route.continue();
 });
 await page.goto(`${liveBase||site.origin+'/reading-skills67/'}${slug}?server=1`);
 await page.locator('[data-target]').first().waitFor({state:'attached'});
 return {page,label:page.locator('#progress-label'),errors,writes};
}

for(const width of [1366,320])test('Green roofs · '+width, async t=>{
 const {page:p,errors}=await open(t,'green-roofs/','67-reading-green-roofs',12,14,width);
 p.setDefaultTimeout(3500);
 const el=s=>p.locator(s);
 const released=process.env.MCQ_RELEASED_FIXTURE?JSON.parse(await fs.readFile(process.env.MCQ_RELEASED_FIXTURE,'utf8')):
  Object.fromEntries([10,12].map(n=>['l4.mcq.q'+n+'.answer',{status:'correct',choiceDetails:['Test '+n,'<strong> & text']} ]));
 if(width===320)await el('[data-pane=questions]').click();
 for(const i of [10,12]){
 const group=el('#question-'+i), boxes=group.locator('input[type=checkbox]'),next=group.locator('[data-mcq-next]');
 await boxes.nth(0).check();assert(!await next.isVisible());await boxes.nth(1).check();await next.click();
 }
 for(const id of ['A','B','D']){
 const block=el('#paragraph-'+id);
 assert.equal(await p.evaluate(()=>document.activeElement.id),'answer-l4-paragraph-'+id.toLowerCase()+'-level_1');
 const fields=block.locator('textarea');
 await fields.first().fill('a'.repeat(20));await fields.last().fill('a'.repeat(19));assert(!await block.locator('[data-mcq-next]').isVisible());
 await fields.last().fill('x'.repeat(20));await block.locator('[data-mcq-next]').click();
 }
 await el('#modal [data-close-modal]').first().click();
 await el('#grade-button').click();
 await el('dialog[open] .reading-grade-wait').waitFor();
 await p.evaluate(f=>{window.extra=f;window.finishGrade()},released);
 await el('.classic-feedback').waitFor();
 assert.ok(JSON.stringify(await el('.classic-feedback .choice-detail').allTextContents())===JSON.stringify(Object.values(released).flatMap(f=>f.choiceDetails||[])));
 assert.deepEqual(errors,[]);
});
