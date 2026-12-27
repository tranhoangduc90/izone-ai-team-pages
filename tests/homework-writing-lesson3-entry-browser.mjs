// Real Pages modules and navigation. All credentials and API responses are fixture-only.
import test from 'node:test';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {serveDirectory} from './fixtures/static-ui-server.mjs';
import {createState} from '../writing-handouts/lesson5-demo/core.mjs';

const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright');
const assignment='hw-k67-fast-food-intro-101',documentId='fixture-lesson3-document-000001';
const studentRef='00000000-0000-4000-8000-000000000201',ref='00000000-0000-4000-8000-000000000301';
const classRef='IC9999',classId='101',token='A'.repeat(43),handoutToken='B'.repeat(43);
const person={role:'student',id:'fixture-person',classId,label:'Học viên thử'};
const identity={ownerId:studentRef,courseId:classId,erpId:'201',name:person.label,className:classRef};
const lesson={activity:'lesson3',number:3,title:'Fast Food',topic:'Should fast food be banned?',classes:[classRef],
  workflowMode:'whole-chain-v1',handoutMode:'two-bodies-v1',outlineOnly:true,helpTitle:'Gợi ý',helpItems:[],description:'Chốt dàn ý.',ideaHint:'Viết ngắn gọn.'};
const outline={...createState(0,lesson),activity:'lesson3',outlineOnly:true,classRef,studentRef,ref,version:8,commentThreads:[]};
outline.responses.stance='disagree';
outline.responses.body1_topicSentence='Dàn ý đã lưu của đúng học viên';
for(const step of Object.values(outline.steps))Object.assign(step,{status:'passed',direction:'disagree'});
const assigned={id:assignment,experience:'fast-food-introduction-v1',classId,writingPart:'introduction',
  approvedOutlineRequired:true,question:lesson.topic,title:lesson.title,handoutRequired:false};
const base='/student/assignments/'+assignment,editor=base+'/handout-editor';

async function exercise(t,run,fashion=false){
  const assignment=fashion?'hw-k67-writing-lesson9-101':assigned.id;
  const documentId=fashion?'fixture-lesson9-document-000001':'fixture-lesson3-document-000001';
  const sample=fashion?{...assigned,id:assignment,experience:'lesson9-fashion-writing-v1',writingPart:'essay',title:'Fashion'}:assigned;
  const query=new URLSearchParams({mode:'student',assignment,documentId,workspace:'k67'});
  const base='/student/assignments/'+assignment,editor=base+'/handout-editor';
  const server=process.env.LESSON3_SITE_ROOT?null:await serveDirectory(fileURLToPath(new URL('..',import.meta.url)));
  if(server)t.after(()=>server.close());
  const site=process.env.LESSON3_SITE_ROOT||server.origin;
  const siteOrigin=new URL(site).origin;
  const browser=await chromium.launch({channel:'chrome',headless:true});
  const context=await browser.newContext({viewport:{width:390,height:844},serviceWorkers:'block'});
  const page=await context.newPage(),calls=[],errors=[];
  const state={rosterError:0,wrongSession:false,returned:false,outline:structuredClone(outline),saves:[],saveDelay:0,reads:0,displayReports:[],breakTextareaPatch:false};
  page.setDefaultTimeout(4500);
  const writing=site+'/homework-writing/?'+query;
  await context.addInitScript(()=>{
    window.entryVisible=false;
    new MutationObserver(()=>{
      const form=document.getElementById('identity');
      if(form&&!form.hidden&&form.getClientRects().length)window.entryVisible=true;
    }).observe(document,{childList:true,subtree:true,attributes:true,attributeFilter:['hidden']});
  });
  page.on('pageerror',e=>errors.push(e.message));
  try{
    await context.route('**/*',async route=>{
      const req=route.request(),url=new URL(req.url());
      if(url.origin===siteOrigin){
        if(state.breakTextareaPatch&&url.pathname.endsWith('/shared/reading-view.mjs')){
          const original=await route.fetch();
          const code=await original.text();
          const assignment='existing.value!==nextTextareaValue)existing.value=nextTextareaValue';
          assert.ok(code.includes(assignment));
          return route.fulfill({response:original,body:code.replace(assignment,'existing.value!==incoming.value)existing.value=incoming.value')});
        }
        return route.continue();
      }
      const prefix='/homework-writing67-api/api';
      const headers={'access-control-allow-origin':siteOrigin,'access-control-allow-credentials':'true',
        'access-control-allow-headers':'content-type,authorization,x-hw-access,x-hw-csrf,x-hw-student,x-hw-person,x-hw-document,x-hw-assignment,x-hw-handout,if-none-match',
        'access-control-allow-methods':'GET,POST,PUT,OPTIONS'};
      const send=(json,status=200)=>route.fulfill({headers,json,status});
      if(req.method()==='OPTIONS')return route.fulfill({headers,status:204});
      if(url.pathname.startsWith('/mapping-api/')){calls.push('mapping');return send({},503);}
      const standalone='/api/handout67/v1';
      if(url.pathname.startsWith(standalone)){
        const path=url.pathname.slice(standalone.length);
        calls.push('standalone:'+path);
        if(path==='/lessons/lesson3')return send({ok:true,lesson});
        if(path==='/roster')return send({ok:true,classes:[{classRef,className:classRef,students:[{studentRef,displayName:person.label}]}]});
        if(path==='/sessions')return send({ok:true,token:handoutToken,session:state.outline});
        return send({ok:false},404);
      }
      if(!url.pathname.startsWith(prefix))return route.abort();
      const p=url.pathname.slice(prefix.length),h=req.headers();calls.push(p);
      if(p==='/access/handout3/classes')return send({ok:true,classes:[classRef]});
      if(p==='/access/student/handout3'){
        assert.equal(req.postDataJSON().classRef,classRef);
        return send({ok:true,ticket:token,room:{classRef,className:classRef,students:[{studentRef,displayName:person.label}]}});
      }
      if(p.startsWith('/access/handout3/editor/')){
        assert.equal(h.authorization,'Bearer '+token);
        const path=p.slice('/access/handout3/editor'.length);
        if(path==='/lessons/lesson3')return send({ok:true,lesson});
        if(path==='/roster')return send({ok:true,classes:[{classRef,className:classRef,students:[{studentRef,displayName:person.label}]}]});
        if(path==='/sessions'){
          assert.deepEqual(req.postDataJSON(),{activity:'lesson3',classRef,studentRef});
          return send({ok:true,token:handoutToken,session:state.outline});
        }
        if(path==='/sessions/'+ref)return send({ok:true,session:state.outline});
        return send({ok:false},404);
      }
      if(p==='/access/config')return send({version:1,product:'homework-writing-5667-local',mode:'online',teacherConsumer:'homeworkwriting',privateDocsEntry:true,selfMatchAssignment:assignment});
      if(h['x-hw-document']!==documentId||h['x-hw-assignment']!==assignment)return send({message:'Docs không khớp bài.'},403);
      if(p==='/access/student/link')return send({token,person,identity,csrf:'1'});
      if(h.authorization!=='Bearer '+token)return send({message:'Phiên không hợp lệ.'},401);
      if(p==='/session')return send({person,csrf:'1'});
      if(p==='/access/entry')return send({entry:{documentId,assignmentId:assignment,studentRef,classId}});
      if(p==='/access/identity/resolve')return send({ok:true,status:'unique',identity:{authority:'erp-contact',id:'201'},aliases:[{studentRef,classId,classCode:classRef,studentName:person.label}]});
      if(p==='/assignments')return send([sample]);
      if(fashion&&p===base+'/draft'&&req.method()==='PUT')return send({revision:req.postDataJSON().expectedRevision+1});
      if(p===base)return send({assignment:sample,...(fashion?{outlineConfirmation:{version:8,sessionRef:ref}}:{}),submission:state.returned?{id:'fixture-submission',text:'Mở bài đã nộp.'}:null,draft:{text:'',revision:0}});
      if(p===base+'/handout')return send({assignmentId:assignment,sourceVersion:8,...(fashion?{sourceSessionRef:ref}:{}),status:'ready',outlineApproved:true,outlinePreview:true,tables:[
        {id:'body-1',title:'Thân bài 1',outlinePosition:'Nghiêng về phản đối',topicSentence:'Topic sentence one.',outlineIdeas:['Idea one.','Idea two.']},
        {id:'body-2',title:'Thân bài 2',topicSentence:'Topic sentence two.',outlineIdeas:['Idea three.','Idea four.']},
      ]});
      if(p===editor+'/lessons/lesson3')return send({ok:true,lesson});
      if(p===editor+'/roster'){
        if(state.rosterError)return send({ok:false,error:'ROSTER_UNAVAILABLE'},state.rosterError);
        return send({ok:true,classes:[{classRef,className:classRef,students:[{studentRef,displayName:person.label}]}]});
      }
      if(p===editor+'/sessions'){
        assert.deepEqual(req.postDataJSON(),{activity:'lesson3',classRef,studentRef});
        assert.equal(h['x-hw-csrf'],'1');
        return send({ok:true,token:handoutToken,session:{...state.outline,...(state.wrongSession?{studentRef:'another-person'}:{})}});
      }
      if(p===editor+'/sessions/'+ref+'/continue-writing'){
        assert.equal(h['x-hw-handout'],'Bearer '+handoutToken);
        assert.deepEqual(req.postDataJSON(),{baseVersion:8});
        return send({ok:true,url:writing});
      }
      if(p===editor+'/sessions/'+ref+'/responses'&&req.method()==='PUT'){
        assert.equal(h['x-hw-handout'],'Bearer '+handoutToken);
        const {baseVersion,responses,requestId,displayLoss}=req.postDataJSON();
        if(displayLoss){state.displayReports.push(displayLoss);return send({ok:true,recorded:true});}
        assert.equal(baseVersion,state.outline.version);
        state.lastSaveId=requestId;
        state.saves.push({baseVersion,responses});
        await new Promise(resolve=>setTimeout(resolve,state.saveDelay));
        Object.assign(state.outline.responses,responses);
        state.outline.version++;
        return send({ok:true,session:state.outline});
      }
      if(p===editor+'/sessions/'+ref){
        state.reads++;
        return send({ok:true,session:state.outline});
      }
      return send({message:'Unmodeled fixture route'},404);
    });
    async function enter(){
      await page.goto(writing);
      await page.locator('#hw-entry-student').waitFor();
      assert.equal(await page.locator('#hw-entry-class').inputValue(),classId);
      assert.equal(await page.locator('#hw-entry-student').inputValue(),'0');
      assert.equal(await page.locator('#hw-entry-student').isDisabled(),true);
      assert.equal(await page.locator('#online-login').isEnabled(),true);
      await page.locator('#online-login').click();
      await page.waitForURL('**/writing-handouts/lesson3-writing/**');
    }
    await run({page,enter,calls,errors,state,writing,site});
  }catch(error){
    console.error({path:new URL(page.url()).pathname,calls,errors,message:(await page.locator('body').innerText()).slice(0,220)});
    throw error;
  }finally{await browser.close();}
}

test('Docs → Handout → Writing uses one identity confirmation even when Mapping is unavailable',async t=>exercise(t,async({page,enter,calls,errors})=>{
  await enter();
  await page.waitForFunction(()=>window.entryVisible||!document.getElementById('workspace')?.hidden&&!!document.getElementById('workspace'));
  assert.equal(await page.evaluate(()=>window.entryVisible),false,'The standalone Handout login appeared after Writing verified the owner');
  await page.locator('#workspace').waitFor();
  assert.equal(await page.locator('#learner-label').innerText(),person.label);
  assert.match(await page.locator('#workspace').textContent(),/Dàn ý đã lưu của đúng học viên/);
  await page.getByRole('button',{name:'Xác nhận dàn ý và viết Mở bài',exact:true}).click();
  await page.locator('#essay').waitFor();
  await page.locator('#handout-preview .lesson3-outline-body').first().waitFor();
  assert.equal(await page.locator('#handout-preview .lesson3-outline-body').count(),2);
  assert.equal(await page.locator('#handout-preview .handout-summary-table').count(),0);
  assert.equal(calls.filter(p=>p===editor+'/sessions').length,1);
  assert.equal(calls.filter(p=>p==='/access/student/link').length,1);
  assert.equal(calls.includes('mapping'),false);
  assert.deepEqual(errors,[]);
}));

test('Handout retries a temporary roster failure and restores the same learner after reload',async t=>exercise(t,async({page,enter,calls,errors,state})=>{
  state.rosterError=503;
  await enter();
  await page.getByRole('alert').filter({hasText:'Chưa mở được dàn ý'}).waitFor();
  assert.equal(await page.locator('#workspace').isVisible(),false);
  assert.equal(calls.filter(p=>p===editor+'/sessions').length,0);
  state.rosterError=0;
  await page.getByRole('button',{name:'Thử lại',exact:true}).click();
  await page.locator('#workspace').waitFor();
  await page.reload();
  await page.locator('#workspace').waitFor();
  assert.equal(await page.evaluate(()=>window.entryVisible),false);
  assert.equal(await page.locator('#learner-label').innerText(),person.label);
  assert.equal(calls.filter(p=>p==='/access/student/link').length,1);
  assert.equal(calls.includes('mapping'),false);
  assert.deepEqual(errors,[]);
}));

test('Fast Food saves a focused blank outline field, keeps the caret through background reads, and restores both edits',async t=>exercise(t,async({page,enter,state,errors})=>{
  const field='body1_idea1';
  const first='Một ý đang được gõ thử';
  const continued=first+' tiếp tục';
  state.outline.steps.body1_topic.status='draft';
  state.outline.steps.body2_topic.status='pending';
  state.saveDelay=700;
  await enter();
  const input=page.locator('#field-'+field);
  await input.click();
  const original=await input.elementHandle();
  await page.keyboard.insertText(first);
  await page.waitForFunction(()=>document.getElementById('save-state').textContent==='Đã lưu trên máy chủ');
  assert.deepEqual(state.saves,[{baseVersion:8,responses:{[field]:first}}]);
  assert.equal(state.outline.responses[field],first);
  const checkFocusedValue=async()=>assert.deepEqual(await original.evaluate(node=>({
    value:node.value,focused:document.activeElement===node,selection:node.selectionStart,connected:node.isConnected
  })),{value:first,focused:true,selection:first.length,connected:true});
  await checkFocusedValue();

  state.outline.steps.body2_topic.status='passed';
  await page.waitForFunction(()=>document.getElementById('body2').dataset.status==='passed');
  await page.waitForTimeout(8500);
  assert.ok(state.reads>=3,'Wait through at least three background reads');
  await checkFocusedValue();
  assert.equal(await page.locator('#field-body1_topicSentence').inputValue(),'Dàn ý đã lưu của đúng học viên');

  await page.keyboard.insertText(' tiếp tục');
  await page.waitForFunction(()=>document.getElementById('save-state').textContent==='Đã lưu trên máy chủ');
  assert.deepEqual(state.saves.at(-1),{baseVersion:9,responses:{[field]:continued}});
  await page.reload();
  await input.waitFor();
  assert.equal(await input.inputValue(),continued);
  assert.deepEqual(state.displayReports,[]);
  assert.deepEqual(errors,[]);
}));

test('Fast Food reports when the focused field empties after a successful save without resaving it',async t=>exercise(t,async({page,enter,state,errors})=>{
  state.breakTextareaPatch=true;
  state.outline.steps.body1_topic.status='draft';
  state.outline.steps.body2_topic.status='draft';
  const field='body1_idea1',content='Một ý đang được gõ thử';
  await enter();
  const input=page.locator('#field-'+field);
  await input.click();
  const report=page.waitForResponse(response=>response.request().method()==='PUT'&&
    response.url().endsWith('/responses')&&!!response.request().postDataJSON().displayLoss);
  await page.keyboard.insertText(content);
  assert.equal((await report).status(),200);
  assert.equal(await input.inputValue(),'');
  assert.equal(state.outline.responses[field],content);
  assert.deepEqual(state.displayReports,[{operationId:state.lastSaveId,version:9,field,build:'20261113-save-log-v1'}]);
  assert.equal(state.saves.length,1);
  await page.reload();
  assert.equal(await input.inputValue(),content);
  assert.deepEqual(errors,[]);
}));

test('A session for another learner fails closed before revealing a draft',async t=>exercise(t,async({page,enter,state,writing})=>{
  state.wrongSession=true;
  await enter();
  const recover=page.getByRole('link',{name:'Về cửa vào Writing'});
  await recover.waitFor();
  assert.equal(await recover.getAttribute('href'),writing);
  assert.equal(await page.locator('#workspace').isVisible(),false);
  assert.equal(await page.evaluate(()=>window.entryVisible),false);
}));

test('An expired Homework session offers the original Writing entry without exposing the Handout',async t=>exercise(t,async({page,enter,state,calls,writing})=>{
  state.rosterError=401;
  await enter();
  const recover=page.getByRole('link',{name:'Về cửa vào Writing'});
  await recover.waitFor();
  assert.equal(await recover.getAttribute('href'),writing);
  assert.equal(await page.locator('#workspace').isVisible(),false);
  assert.equal(calls.filter(p=>p===editor+'/sessions').length,0);
}));

test('A Docs link for a different owner must be confirmed again, and a wrong Docs is denied',async t=>exercise(t,async({page,enter,calls,writing})=>{
  await page.addInitScript(()=>{
    if(!localStorage.getItem('izone:student-identity:v1'))
      localStorage.setItem('izone:student-identity:v1',JSON.stringify({version:1,revision:'different-owner-001',identity:{authority:'erp-contact',id:'202'}}));
  });
  await enter();
  await page.locator('#workspace').waitFor();
  await page.goto(writing.replace(documentId,'wrong-fixture-docs-0000001'));
  await page.getByRole('alert').filter({hasText:'Docs không khớp bài.'}).waitFor();
  assert.equal(await page.locator('#hw-entry-student').count(),0);
  assert.equal(calls.filter(p=>p===editor+'/sessions').length,1);
}));

test('An already submitted introduction still opens in Writing without starting Handout',async t=>exercise(t,async({page,state,writing,calls})=>{
  state.returned=true;
  await page.setViewportSize({width:1280,height:900});
  await page.goto(writing);
  await page.locator('#hw-entry-student').waitFor();
  assert.equal(await page.locator('#hw-entry-student').inputValue(),'0');
  await page.locator('#online-login').click();
  await page.locator('#essay').waitFor();
  assert.equal(await page.locator('#essay').inputValue(),'Mở bài đã nộp.');
  assert.equal(await page.locator('#essay').isEditable(),false);
  const confirmation=page.locator('.editor-card .notice-panel');
  assert.equal(await confirmation.innerText(),'✓ Bài đã được nhận trên hệ thống');
  assert.equal(await confirmation.locator('strong').innerText(),'✓ Bài đã được nhận trên hệ thống');
  assert.ok((await confirmation.boundingBox()).width<(await page.locator('.editor-card').boundingBox()).width);
  assert.doesNotMatch(await page.locator('#app').innerText(),/biên nhận|fixture-submission/i);
  assert.equal(calls.some(p=>p.startsWith(editor)),false);
}));

test('Standalone Lesson 3 requires class selection and verified identity before opening',async t=>exercise(t,async({page,site,calls,errors})=>{
  await page.goto(site+'/writing-handouts/lesson3/');
  await page.getByRole('combobox',{name:/^Lớp/}).selectOption(classRef);
  assert.ok(!calls.includes('/access/handout3/editor/sessions'));
  await page.getByText('Xác minh để hiện tên',{exact:true}).click();
  await page.getByText('Vào bài →',{exact:true}).waitFor();
  assert.equal(calls.filter(p=>p==='/access/student/handout3').length,1);
  assert.ok(!calls.includes('/access/handout3/editor/sessions'));
  await page.getByText('Vào bài →',{exact:true}).click();
  await page.locator('#workspace').waitFor();
  assert.equal(await page.locator('#learner-label').innerText(),person.label);
  assert.equal(calls.filter(p=>p==='/access/handout3/editor/sessions').length,1);
  assert.ok(!calls.includes('standalone:/sessions'));
  assert.deepEqual(errors,[]);
}));

test('Writing Fashion keeps the active line visible through rotation and keyboard changes',async t=>exercise(t,async({page,writing,calls,errors})=>{
 await page.addInitScript(()=>{window.kb=h=>{Object.defineProperty(visualViewport,'height',{configurable:true,value:h});visualViewport.dispatchEvent(new Event('resize'));}});
 await page.setViewportSize({width:1366,height:800});
 let fails=0;
 await page.goto(writing);
 await page.locator('#online-login').click();
 const fields=page.locator('textarea.writing-area:visible:not([readonly])');await fields.first().waitFor();
 console.log('FIELDS',await fields.evaluateAll(es=>es.map(e=>e.id)));
 assert.equal(await fields.count(),3);
 for(const field of await fields.all()){
 const name=await field.getAttribute('id');
 await field.fill('Test line.\n'.repeat(75)+'End');
 await field.press('Control+End');
 await page.keyboard.type('!');
 const snap=()=>field.evaluate(e=>{
 const r=e.getBoundingClientRect(),bar=e.closest('.editor-card').querySelector('.editor-bottom')?.getBoundingClientRect();
 const bottom=r.top+e.clientTop+e.scrollHeight-e.scrollTop-parseFloat(getComputedStyle(e).paddingBottom);
 const limit=Math.min(visualViewport.height,bar?.height&&bar.top>0?bar.top:Infinity,e.closest('.editor-card').getBoundingClientRect().bottom);
 return {height:r.height,bottom,limit,focus:document.activeElement===e,sel:e.selectionStart,end:e.selectionEnd,len:e.value.length,ok:e.value.endsWith('End!')};
 });
 for(const [w,h,small] of [[1366,800,340],[1001,800,340],[999,800,380],[1000,800,380],[820,1180,470],[1180,820,380],[1366,800,340]]){
 await page.setViewportSize({width:w,height:h});await page.evaluate(h=>kb(h),h);await page.waitForTimeout(260);
 const before=await snap();await page.evaluate(h=>kb(h),small);await page.waitForTimeout(420);
 const now=await snap();
 const ok=now.len===829&&now.focus&&now.ok&&now.sel===now.len&&now.end===now.len&&now.bottom<=now.limit+1&&now.bottom>0&&(w<=1000||now.height===before.height);
 if(!ok)fails++; console.log('RESULT',name,w,ok,Math.round(now.bottom),Math.round(now.limit),before.height,now.height,now.focus,now.sel,now.len);
 await page.evaluate(h=>kb(h),h);await page.waitForTimeout(240);
 }
 }
 console.log('DRAFT',calls.filter(x=>x.endsWith('/draft')).length,errors);assert.deepEqual(errors,[]);assert.equal(calls.filter(p=>p.endsWith('/draft')).length,3);assert.equal(fails,0);
},true));

test('Writing keeps short and selected lines visible in the last field',async t=>exercise(t,async({page,writing,errors})=>{
  await page.addInitScript(()=>{window.kb=h=>{
    Object.defineProperty(visualViewport,'height',{configurable:true,value:h});
    visualViewport.dispatchEvent(new Event('resize'));
  }});
  await page.setViewportSize({width:1366,height:800});
  await page.goto(writing);
  await page.locator('#online-login').click();
  const field=page.locator('#essay-conclusion');
  await field.waitFor();
  const failures=[];
  for(const width of [1366,1001]){
    await page.setViewportSize({width,height:800});
    for(const [label,value,start,end,direction] of [
      ['short','One.\nTwo.',9,9,'none'],
      ['middle','Line.\n'.repeat(60),180,180,'none'],
      ['backwards','Line.\n'.repeat(60),180,193,'backward']
    ]){
      await page.evaluate(()=>kb(800));
      await field.fill(value);
      await field.evaluate((e,[a,b,d])=>{
        e.scrollIntoView({block:'center'});
        e.focus();
        e.setSelectionRange(a,b,d);
        e.scrollTop=Math.max(0,Math.floor(a/6)*parseFloat(getComputedStyle(e).lineHeight)-50);
      },[start,end,direction]);
      await page.waitForTimeout(350);
      const read=()=>field.evaluate(e=>{
        const s=getComputedStyle(e),r=e.getBoundingClientRect(),card=e.closest('.editor-card');
        const bar=card.querySelector('.editor-bottom').getBoundingClientRect(),box=card.getBoundingClientRect();
        const pos=e.selectionDirection==='backward'?e.selectionStart:e.selectionEnd;
        const line=e.value.slice(0,pos).split('\n').length-1;
        const top=r.top+e.clientTop+parseFloat(s.paddingTop)+line*parseFloat(s.lineHeight)-e.scrollTop;
        const low=Math.min(visualViewport.height,bar.top>0?bar.top:Infinity,box.bottom,r.bottom);
        const high=Math.max(0,r.top,box.top);
        return {top,bottom:top+parseFloat(s.lineHeight),low,high,height:r.height,
          active:document.activeElement===e,range:[e.selectionStart,e.selectionEnd,e.selectionDirection]};
      });
      const before=await read();
      await page.evaluate(()=>kb(340));await page.waitForTimeout(450);
      const after=await read();
      console.log('LINE',width,label,JSON.stringify([before,after]));
      if(!after.active||after.top<after.high-1||after.bottom>after.low+1||
        after.height!==before.height||JSON.stringify(before.range)!==JSON.stringify(after.range)||
        await field.inputValue()!==value)failures.push([width,label]);
    }
  }
  assert.deepEqual(errors,[]);
  assert.deepEqual(failures,[]);
},true));
