import {missingCheckFields} from '../../shared/writing-check-feedback.mjs';
// Các ca VM giữ DOM tối thiểu; popup/viền/focus được kiểm bằng trình duyệt thật ở handout67-check-feedback-browser.mjs.
const createCheckFeedback=()=>({sync(){},missing(){},error(){}});
import {optional,progressSummary,supplementalField} from '../shared/idea-progress.mjs';
import {wholeSections} from '../shared/whole-chain-ui.mjs';
import {workflowFor,isWhole,isMulti,isPrepared,isOpinion,isDiscussion,isBodyOutline,validOutlineDirection,planFields,solutionsFor,AGREEMENT_LEVELS,requiredFields,preparationError,PLAN_FIELDS,SOLUTIONS,bodyView,bodyKey,bodyIndexOf,localKey} from '../shared/workflow.mjs';
import {validOutlineStance} from '../shared/workflow.mjs';
import {createCourseStudentIdentity} from '../../shared/course-student-identity.js';
// Ca kiểm riêng của reviewer: dữ liệu giả, VM chạy source UI thật với DOM/API tối thiểu.
// Không gọi mạng/VPS/AI; kết quả kiểm cho biết phản hồi muộn có làm mất hoặc trộn bài không.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {pathToFileURL,fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('../',import.meta.url));
const core=await import(pathToFileURL(root+'/lesson5-demo/core.mjs'));
const {createClient}=await import(pathToFileURL(root+'/lesson5-thu/client.mjs'));
function deferred(){let resolve,reject;const promise=new Promise((r,j)=>{resolve=r;reject=j;});return {promise,resolve,reject};}
function fixture(api={},lesson,handoff){
 const elements=new Map(),storage=new Map(),textarea={dataset:{field:'idea1'},value:'',disabled:false};
 const el=id=>{if(!elements.has(id))elements.set(id,{hidden:false,disabled:false,dataset:{},textContent:'',innerHTML:'',value:'',handlers:{},addEventListener(k,f){this.handlers[k]=f;},append(){},querySelector(){return null;},scrollIntoView(){},focus(){}});return elements.get(id);};
 const context=vm.createContext({optional,progressSummary,supplementalField,createCheckFeedback,missingCheckFields,workflowFor,isWhole,isMulti,isPrepared,isOpinion,isDiscussion,isBodyOutline,validOutlineDirection,planFields,solutionsFor,AGREEMENT_LEVELS,requiredFields,preparationError,PLAN_FIELDS,SOLUTIONS,bodyView,bodyKey,bodyIndexOf,localKey,wholeSections,createCourseStudentIdentity,requestMappingStudentIdentity:async()=>{throw new Error('Bộ thử phản hồi muộn không được gọi mạng');},...core,installStyles(){},createClient:()=>({setToken(){},...api}),document:{createElement:()=>({addEventListener(){}}),getElementById:el,querySelector:()=>null,querySelectorAll:s=>s==='textarea[data-field]'?[textarea]:[]},window:{addEventListener(){},scrollTo(){}},localStorage:{setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k),getItem:k=>storage.get(k)||null},crypto:{randomUUID:()=> 'fixture-request'},setTimeout:()=>0,clearTimeout(){},Promise,JSON,Date,Number,String,Object,structuredClone});
 context.handout67Lesson=lesson;
 context.handout67WritingHandoff=handoff;
 context.validOutlineStance=validOutlineStance;
 const source=fs.readFileSync(root+'/lesson5-thu/app.js','utf8').replace(/^import .*\r?\n/gm,'').replace('void bootstrap();','');
 vm.runInContext(source,context);
 const run=code=>vm.runInContext(code,context);
 context.document.getElementById=id=>id==='writing-check-dialog'?null:el(id);
 run("render=()=>{};state.ref='a-ref';state.responses.idea1='Old draft';student='A';");
 return {run,el,textarea,storage,context};
}

test('Lesson 9 Docs shows the verified Classroom name after the correct session opens',async()=>{
 const label={textContent:'Lesson 9'},opened=[],errors=[];
 const roster=async()=>({classes:[{classRef:'classroom-123',className:'QA Writing',students:[{studentRef:'qa-owner',displayName:'QA Learner'}]}]});
 const open=async binding=>{
  opened.push({...binding});
  assert.equal(label.textContent,'Lesson 9');
  return {token:'owner-token',session:{...binding,ref:'session-ref'}};
 };
 const handoff={verifiedDocsStudent:'qa-owner',openingHost:{querySelector:()=>null},
  showOpeningError:(host,error)=>errors.push(error.message),finishOpening(){}};
 const h=fixture({roster,open},{activity:'lesson9',number:9},handoff);
 h.context.document.querySelector=selector=>selector==='[data-lesson-text="classLesson"]'?label:null;
 h.run('displayHandout=()=>{}');
 await h.run('openVerifiedHandout()');
 assert.deepEqual(errors,[]);
 assert.deepEqual(opened,[{activity:'lesson9',classRef:'classroom-123',studentRef:'qa-owner'}]);
 assert.equal(label.textContent,'QA Writing · Lesson 9');
});

test('Outline Check skips the stance only for Lesson 4 and validates each body independently',async()=>{
 for(const activity of ['lesson4','lesson3']){
  const sent=[],missing=[];
  const h=fixture({check:async(ref,payload)=>{
   sent.push(payload.section);
   return {session:h.run('structuredClone(state)')};
  }},{activity,outlineOnly:true,handoutMode:'two-bodies-v1'});
  h.context.checkMissing=fields=>missing.push(...fields);
  h.run("checkFeedback.missing=checkMissing;for(const field of FIELDS.body2_topic)state.responses[field]='Sample outline';");
  const click=section=>h.el('workspace').handlers.click({target:{closest:selector=>selector==='button'?{
   hasAttribute:()=>false,dataset:{check:section}
  }:null}});
  await click('body2_topic');
  if(activity==='lesson4'){
   assert.deepEqual({sent,missing},{sent:['body2_topic'],missing:[]});
   await click('body1_topic');
   assert.deepEqual(sent,['body2_topic']);
   assert.deepEqual(missing,['body1_idea1','body1_idea2','body1_topicSentence']);
  }else{
   assert.deepEqual({sent,missing},{sent:[],missing:['stance']});
  }
 }
});

function replyForm(body='Lời trả lời'){
 const button={disabled:false},status={textContent:'',dataset:{}};
 const form={dataset:{threadReply:'thread-one'},elements:{body:{value:body,disabled:false}},querySelector:s=>s==='button'?button:status};
 return {form,button,status,event:{target:{closest:()=>form},preventDefault(){}}};
}
test('R-UI-REPLY-LOCK · giữ ô trả lời trong lúc gửi, không mất chữ nhập thêm',async()=>{
 const ack=deferred(),h=fixture({thread:()=>ack.promise}),r=replyForm();
 const pending=h.el('workspace').handlers.submit(r.event);await Promise.resolve();await Promise.resolve();
 assert.equal(r.form.elements.body.disabled,true);
 ack.resolve({session:h.run('structuredClone(state)')});await pending;
});
test('R-UI-REPLY-SAVE · lưu nháp trước khi gửi trao đổi, ACK không hạ bản đã lưu',async()=>{
 const sent=[],h=fixture({save:async()=>({session:{version:2}}),thread:async()=>{sent.push(h.run('state.version'));return {session:h.run('structuredClone(state)')};}}),r=replyForm();
 h.run("dirty={idea1:'Bài vừa nhập'};state.responses.idea1='Bài vừa nhập';");
 await h.el('workspace').handlers.submit(r.event);
 assert.deepEqual(sent,[2]);assert.equal(h.run('state.version'),2);assert.equal(h.run('Object.keys(dirty).length'),0);
});
test('R-UI-REPLY-ORDER · đang lưu thì chưa gửi reply, khóa input và giữ phiên bản mới',async()=>{
 const save=deferred(),ack=deferred();let replies=0;const h=fixture({save:()=>save.promise,thread:()=>{replies++;return ack.promise;}}),r=replyForm();
 h.run("dirty={idea1:'Nháp cần lưu'};state.responses.idea1='Nháp cần lưu';");
 const pending=h.el('workspace').handlers.submit(r.event);await Promise.resolve();await Promise.resolve();
 assert.equal(replies,0);assert.equal(h.textarea.disabled,true);
 h.textarea.value='Nhập lúc đang chờ';h.el('workspace').handlers.input({target:h.textarea});assert.equal(h.run('state.responses.idea1'),'Nháp cần lưu');
 save.resolve({session:{version:2}});await h.run('serial');await Promise.resolve();assert.equal(replies,1);
 assert.equal(h.run('busy'),true);assert.equal(h.run('editingLocked'),true);
 ack.resolve({session:h.run('structuredClone(state)')});await pending;
 assert.equal(h.run('state.version'),2);assert.equal(h.run('state.responses.idea1'),'Nháp cần lưu');assert.equal(h.run('editingLocked'),false);
});
test('R-UI-REPLY-SAVE-FAIL · lưu bài thất bại giữ nháp reply và chưa gửi trao đổi',async()=>{
 let replies=0;const h=fixture({save:async()=>{throw new Error('Offline');},thread:async()=>{replies++;}}),r=replyForm();
 h.run("dirty={idea1:'Nháp chưa lưu'};");await h.el('workspace').handlers.submit(r.event);
 assert.equal(replies,0);assert.equal(r.form.elements.body.value,'Lời trả lời');assert.equal(r.form.elements.body.disabled,false);assert.equal(h.run('dirty.idea1'),'Nháp chưa lưu');
});
test('R-UI-REPLY-RENDER · mất ACK rồi dựng lại trang vẫn giữ requestId để thử lại',async()=>{
 const h=fixture(),old=replyForm(),fresh=replyForm('');old.form.dataset.replyId='stable-id';old.form.dataset.replyBody=old.form.elements.body.value;
 let calls=0;h.context.document.querySelectorAll=s=>s==='[data-thread-reply]'?(calls++===0?[old.form]:[fresh.form]):[];
 h.context.savedContent=()=>'';h.context.approvalLabel=()=>'';h.context.threadsView=()=>'';h.context.renderJourney=()=>'';h.context.renderProcessing=()=>'';
 const source=fs.readFileSync(root+'/lesson5-thu/app.js','utf8');const start=source.indexOf('function render(){'),end=source.indexOf('function renderLesson4Progress()',start);
 vm.runInContext(source.slice(start,end),h.context);h.run('render()');
 assert.equal(fresh.form.dataset.replyId,'stable-id');assert.equal(fresh.form.dataset.replyBody,old.form.dataset.replyBody);assert.equal(fresh.form.elements.body.value,old.form.elements.body.value);
});
test('R-UI-IDENTITY · read-latest cũ không áp bài A vào phiên B',async()=>{
 const read=deferred(),h=fixture({read:()=>read.promise});
 const pending=h.el('read-latest').handlers.click();
 h.run("generation++;state=createState();state.ref='b-ref';state.responses.idea1='B draft';student='B';");
 const old=core.createState();old.ref='a-ref';old.responses.idea1='A private draft';read.resolve({session:old});await pending;
 assert.equal(h.run('state.ref'),'b-ref');assert.equal(h.run('state.responses.idea1'),'B draft');
});
test('R-UI-POLL · poll trước save không hạ version sau ACK',async()=>{
 const read=deferred(),h=fixture({read:()=>read.promise,save:async()=>({session:{version:2}})});
 const old=h.run('structuredClone(state)');const pending=h.run('poll()');
 h.run("dirty={idea1:'New draft'};state.responses.idea1='New draft';");await h.run('flush()');
 read.resolve({session:old,etag:'stale-tag'});await pending;
 assert.equal(h.run('state.version'),2);assert.equal(h.run('state.responses.idea1'),'New draft');
 assert.equal(h.run('pollEtag'),undefined);
});
test('R-UI-CONDITIONAL · 304 không thay bài, rollback API đọc lại bình thường',async()=>{
 const seen=[];
 const api=createClient('https://fixture.invalid',async(_url,options)=>{
  seen.push(options.headers['If-None-Match']);
  if(seen.length===2)return new Response(null,{status:304});
  if(seen.length===3)throw new TypeError('Old API preflight');
  return new Response(JSON.stringify({ok:true,session:{ref:'a-ref'}}),{headers:seen.length===1?{ETag:'W/"fixture"'}:{}});
 });
 const initial=await api.read('a-ref');
 const h=fixture({read:(ref,etag)=>api.read(ref,etag)});
 h.run(`pollEtag=${JSON.stringify(initial.etag)};`);
 const original=h.run('state');await h.run('poll()');
 assert.equal(h.run('state'),original);
 const afterRollback=await api.read('a-ref',initial.etag);
 assert.equal(afterRollback.session.ref,'a-ref');
 assert.deepEqual(seen,[undefined,initial.etag,initial.etag,undefined]);
});
test('R-UI-TYPING · input trong autosave được giữ trong state và nháp',async()=>{
 const save=deferred(),h=fixture({save:()=>save.promise});h.run("dirty={idea1:'Old draft'};");const pending=h.run('flush()');await Promise.resolve();
 h.textarea.value='Old draft + new words';h.el('workspace').handlers.input({target:h.textarea});save.resolve({session:{version:2}});await pending;
 assert.equal(h.run('state.responses.idea1'),'Old draft + new words');assert.equal(h.run('dirty.idea1'),'Old draft + new words');assert.ok(h.storage.size>0);
});
test('R-UI-CHECK · khóa nhập ngay trước đợi flush',async()=>{
 const save=deferred(),h=fixture({save:()=>save.promise,check:async()=>({session:h.run('structuredClone(state)')})});
 h.run("dirty={idea1:'Old draft'};state.responses.idea2='Idea two';state.responses.topicSentence='Topic sentence';");
 const button={dataset:{check:'topic'},disabled:false};const pending=h.el('workspace').handlers.click({target:{closest:s=>s==='button'?button:null}});
 assert.equal(h.textarea.disabled,true);assert.equal(h.run('editingLocked'),true);save.resolve({session:{version:2}});await pending;
});
test('R-UI-CHECK-AUTOSAVE · bấm Check khi autosave chờ ACK vẫn gửi đúng một lượt sau bản lưu mới',async()=>{
 const save=deferred(),sent=[];let h;
 h=fixture({save:()=>save.promise,check:async(_ref,input)=>{sent.push(input);return {session:h.run('structuredClone(state)')};}});
 h.run("dirty={idea1:'Old draft'};state.responses.idea2='Idea two';state.responses.topicSentence='Topic sentence';");
 const autosave=h.run('flush()');await Promise.resolve();await Promise.resolve();
 const button={dataset:{check:'topic'},disabled:false},event={target:{closest:s=>s==='button'?button:null}};
 const check=h.el('workspace').handlers.click(event);const duplicate=h.el('workspace').handlers.click(event);
 save.resolve({session:{version:2}});await Promise.all([autosave,check,duplicate]);
 assert.equal(sent.length,1);assert.equal(sent[0].baseVersion,2);assert.equal(sent[0].section,'topic');
});
test('R-UI-READ-SINGLE · doubleclick read-latest chỉ tạo một read',async()=>{
 const read=deferred();let calls=0;const h=fixture({read:()=>{calls++;return read.promise;}});
 const first=h.el('read-latest').handlers.click(),second=h.el('read-latest').handlers.click();
 const next=h.run('structuredClone(state)');read.resolve({session:next});await Promise.all([first,second]);assert.equal(calls,1);
});
test('R-UI-ACK · retry body gián đoạn dùng nguyên requestId',async()=>{
 let calls=0;const bodies=[];const api=createClient('https://fixture.invalid',async(_url,options)=>{calls++;bodies.push(options.body);return {ok:true,status:200,json:async()=>{if(calls===1)throw new TypeError('Body interrupted after ACK headers');return {ok:true,session:{version:2}};}};});
 const result=await api.save('a-ref',{baseVersion:1,requestId:'stable-request',responses:{idea1:'Draft'}});assert.equal(calls,2);assert.equal(bodies[0],bodies[1]);assert.equal(result.session.version,2);
});
test('R-UI-409 · HTTP conflict không retry mutation',async()=>{
 let calls=0;const api=createClient('https://fixture.invalid',async()=>{calls++;return {ok:false,status:409,json:async()=>({ok:false,error:'VERSION_CONFLICT'})};});
 await assert.rejects(api.save('a-ref',{baseVersion:1,requestId:'stable-request',responses:{idea1:'Draft'}}),error=>error.status===409);assert.equal(calls,1);
});
test('R-UI-CONFLICT-INPUT · khóa ô sau xung đột, giữ nháp và đường đọc bản máy chủ',async()=>{
 const h=fixture({save:async()=>{throw Object.assign(new Error('VERSION_CONFLICT'),{status:409});}});
 h.textarea.value='Nháp cần khôi phục';h.el('workspace').handlers.input({target:h.textarea});
 await h.run('flush()');
 assert.equal(h.textarea.disabled,true);
 assert.equal(h.el('read-latest').hidden,false);
 assert.match(h.el('connection-note').textContent,/Bài đã thay đổi/);
 assert.equal(JSON.parse(h.storage.get('izone-handout67:draft:a-ref')).changes.idea1,'Nháp cần khôi phục');
});
test('R-UI-DRAFT · khôi phục chỉ phần chưa lưu, giữ trường máy chủ mới',async()=>{
 const h=fixture({save:async()=>({session:{version:2}})});h.run("state.responses.idea2='New server idea two';");
 h.storage.set('izone-handout67:draft:a-ref',JSON.stringify({ref:'a-ref',changes:{idea1:'Unsaved idea one'},responses:{idea1:'Unsaved idea one',idea2:'Old server idea two'}}));
 h.el('restore-draft').handlers.click();await h.run('serial');assert.equal(h.run('state.responses.idea1'),'Unsaved idea one');assert.equal(h.run('state.responses.idea2'),'New server idea two');
});

test('R-UI-CLASS · trang lớp thật chỉ nạp tên trong đúng lớp của route',async()=>{
 const h=fixture({roster:async()=>({classes:[{classRef:'handout67-thu',className:'Lớp giả',students:[{studentRef:'fake',displayName:'Tên giả'}]},{classRef:'IC2304',className:'IC2304',students:[{studentRef:'actual-fixture',displayName:'Tên kiểm lớp'}]}]})});
 h.run("document.body={dataset:{classRef:'IC2304'}};");await h.run('bootstrap()');
 assert.equal(h.run('classes.length'),1);assert.equal(h.run('classes[0].classRef'),'IC2304');
 assert.equal(h.run('names.fake'),undefined);assert.equal(h.run("names['actual-fixture']"),'Tên kiểm lớp');
 assert.ok(!h.el('class-select').innerHTML.includes('handout67-thu'));
});

test('R-UI-CLASS-CLOSED · không fallback lớp khác khi lớp route chưa mở',async()=>{
 const h=fixture({roster:async()=>({classes:[{classRef:'handout67-thu',className:'Lớp giả',students:[]}]})});
 h.run("document.body={dataset:{classRef:'IC2304'}};");await h.run('bootstrap()');
 assert.equal(h.run('classes.length'),0);assert.equal(h.run('Object.keys(names).length'),0);
});

for(const code of ['LESSON9_ROSTER_REMOVED','LESSON9_ROSTER_PENDING']){
 test('Lesson 9 Check preserves unopened local draft and stays disabled: '+code,async()=>{
  const draft9=await import('../shared/lesson9-draft.mjs');
  let calls=0;
  const h=fixture({check:async()=>{calls++;throw new Error(code);}},
    {activity:'lesson9',number:9},{verifiedDocsStudent:'owner',openingHost:{},draft9});
  h.run("Object.assign(state,{activity:'lesson9',classRef:'class',studentRef:'owner',version:2});Object.assign(state.responses,{idea2:'Idea two',topicSentence:'Topic sentence'});");
  const key=h.run('draftKey()');
  const original=JSON.stringify({ref:'a-ref',owner:h.run('scope9()'),version:2,changes:{idea1:'Prior unsaved'}});
  h.storage.set(key,original);
  const button={dataset:{check:'topic'},disabled:false};
  const click=()=>h.el('workspace').handlers.click({target:{closest:s=>s==='button'?button:null}});
  await click();await click();
  assert.equal(calls,1);
  assert.equal(h.storage.get(key),original);
  assert.equal(button.disabled,true);
  assert.match(h.el('connection-note').textContent,/Nháp được giữ/);
 });
}

test('Lesson 9 stale entry cannot replace or erase a verified draft',async()=>{
 const draft9=await import('../shared/lesson9-draft.mjs');
 let current=true;
 const save=deferred();
 const h=fixture({save:()=>save.promise},{activity:'lesson9',number:9},
   {verifiedDocsStudent:'owner',openingHost:{},draft9,isCurrent:()=>current});
 h.run("Object.assign(state,{activity:'lesson9',classRef:'class',studentRef:'owner',version:2});dirty={idea1:'Unsent'}");
 assert.equal(h.run('keepDraft()'),true);
 const key=h.run('draftKey()'),original=h.storage.get(key);
 const data=JSON.parse(original);
 assert.equal(data.version,2);
 assert.equal(data.owner,JSON.stringify(['class','owner','a-ref']));
 assert.deepEqual(data.changes,{idea1:'Unsent'});
 const pending=h.run('flush()');
 await Promise.resolve();
 current=false;
 assert.equal(h.run('readDraft()'),null);
 assert.equal(h.run('keepDraft()'),false);
 save.resolve({session:{version:3}});
 await pending;
 assert.equal(h.storage.get(key),original);
 assert.equal(h.run('keepDraft()'),false);
});

test('Lesson 9 writing before restore keeps the earlier draft for comparison only',async()=>{
 const draft9=await import('../shared/lesson9-draft.mjs');
 let posted;
 const h=fixture({save:async(ref,input)=>{posted=input;return {session:{version:3}};}},
   {activity:'lesson9',number:9},{verifiedDocsStudent:'owner',openingHost:{},draft9});
 h.run("Object.assign(state,{activity:'lesson9',classRef:'class',studentRef:'owner',version:2})");
 const earlier={ref:'a-ref',owner:h.run('scope9()'),changes:{idea1:'Prior unsaved'},version:2};
 const key=h.run('draftKey()');
 h.storage.set(key,JSON.stringify(earlier));
 const nodes=new Map();
 const attach=node=>nodes.set(node.id,node);
 h.el('restore-draft').after=attach;
 h.context.document.getElementById=id=>id==='compare-earlier9'||id==='earlier9-preview'?nodes.get(id):h.el(id);
 h.context.document.createElement=()=>({style:{},children:[],after:attach,append(node){this.children.push(node);},addEventListener(event,fn){this[event]=fn;}});
 h.run("dirty={idea2:'New'};keepDraft();dirty.idea2='Updated';keepDraft()");
 assert.equal(h.el('restore-draft').hidden,true);
 assert.deepEqual(JSON.parse(h.storage.get(key)).changes,{idea2:'Updated'});
 nodes.get('compare-earlier9').click();
 assert.match(nodes.get('earlier9-preview').children[0].textContent,/Prior unsaved/);
 assert.equal(h.run('dirty.idea2'),'Updated');
 const old=()=>draft9.earlierDrafts(h.context.localStorage,key,h.run('state'),'owner');
 assert.deepEqual(old(),[earlier]);
 await h.run('flush()');
 assert.deepEqual({...posted.responses},{idea2:'Updated'});
 assert.equal(h.storage.has(key),false);
 assert.deepEqual(old(),[earlier]);
});

test('Lesson 9 ignores late Check after owner change and removes earlier comparison',async()=>{
 const draft9=await import('../shared/lesson9-draft.mjs');
 let current=true;
 const check=deferred(),started=deferred();
 const h=fixture({check:()=>{started.resolve();return check.promise;}},{activity:'lesson9',number:9},
    {verifiedDocsStudent:'owner',openingHost:{},draft9,isCurrent:()=>current});
 h.run("Object.assign(state,{activity:'lesson9',classRef:'class',studentRef:'owner',version:2});Object.assign(state.responses,{idea2:'Second',topicSentence:'Topic'});");
 const removed=[];
 for(const id of ['earlier9-preview','compare-earlier9'])h.el(id).remove=()=>removed.push(id);
 const button={dataset:{check:'topic'},disabled:false};
 const pending=h.el('workspace').handlers.click({target:{closest:s=>s==='button'?button:null}});
 await started.promise;
 current=false;
 check.resolve({session:{...h.run('structuredClone(state)'),version:99}});
 await pending;
 assert.equal(h.run('state.version'),2);
 assert.deepEqual(removed,['earlier9-preview','compare-earlier9']);
 assert.equal(h.el('restore-draft').hidden,true);
 assert.equal(h.run('active9()'),false);
});

for(const mode of ['save','poll']){
 test('Lesson 9 invalidated owner wins over late '+mode+' failure',async()=>{
  const draft9=await import('../shared/lesson9-draft.mjs');
  const started=deferred(),reply=deferred();
  let current=true;
  const request=()=>{started.resolve();return reply.promise;};
  const h=fixture({save:request,read:request},{activity:'lesson9',number:9},
    {verifiedDocsStudent:'owner',openingHost:{},draft9,isCurrent:()=>current});
  h.run("Object.assign(state,{activity:'lesson9',classRef:'class',studentRef:'owner',version:2})");
  if(mode==='save')h.run("dirty={idea1:'Draft'};keepDraft()");
  const removed=[];
  for(const id of ['earlier9-preview','compare-earlier9'])h.el(id).remove=()=>removed.push(id);
  const pending=h.run(mode==='save'?'flush()':'poll()');
  await started.promise;
  current=false;
  reply.reject(Object.assign(new Error(mode==='save'?'LESSON9_ROSTER_REMOVED':'NETWORK'),{status:mode==='save'?403:503}));
  await pending;
  assert.deepEqual(removed,['earlier9-preview','compare-earlier9']);
  assert.match(h.el('connection-note').textContent,/Phiên không còn quyền/);
  assert.equal(h.run('rosterBlock'),null);
  if(mode==='save')assert.equal(JSON.parse(h.storage.get(h.run('draftKey()'))).changes.idea1,'Draft');
 });
}

test('Lesson 9 keeps an exact local copy or reports a failed write',async()=>{
 const draft9=await import('../shared/lesson9-draft.mjs');
 const h=fixture({},{activity:'lesson9',number:9},{verifiedDocsStudent:'owner',openingHost:{},draft9});
 h.run("Object.assign(state,{activity:'lesson9',classRef:'class',studentRef:'owner',version:2});dirty={idea1:'New'}");
 assert.equal(h.run('keepDraft()'),true);
 const key=h.run('draftKey()'),raw=h.storage.get(key);
 assert.equal(JSON.parse(raw).responses.idea1,'Old draft');
 assert.equal(h.el('restore-draft').hidden,true);
 h.context.localStorage.setItem=()=>{throw Error('quota');};
 assert.equal(h.run('keepDraft()'),false);
 assert.equal(h.storage.get(key),raw);
 assert.match(h.el('toast').textContent,/sao chép/);
});
test('Lesson 9 rejected Check after leaving the editor cannot lock a newer session',async()=>{
 const draft9=await import('../shared/lesson9-draft.mjs');
 const started=deferred(),reply=deferred();
 const h=fixture({check:()=>{started.resolve();return reply.promise;}},{activity:'lesson9',number:9},{verifiedDocsStudent:'owner',openingHost:{},draft9});
 h.run("Object.assign(state,{activity:'lesson9',classRef:'class',studentRef:'owner',version:2});Object.assign(state.responses,{idea2:'Second',topicSentence:'Topic'});");
 const button={dataset:{check:'topic'},disabled:false};
 const pending=h.el('workspace').handlers.click({target:{closest:s=>s==='button'?button:null}});
 await started.promise;
 h.run('generation++');
 reply.reject(Error('LESSON9_ROSTER_PENDING'));
 await pending;
 assert.equal(h.run('rosterBlock'),null);
});
for(const [code,expected] of [['IDEAS_REPEATED','Ý 2 cần khác Ý 1. Em hãy nêu một đóng góp khác.'],['EMPTY_RESPONSE','Em cần bổ sung nội dung còn thiếu.'],['NETWORK','Chưa gửi được yêu cầu Check. Em hãy kiểm tra trạng thái đã lưu trước khi thử lại.'],['vocab',null]]){
 test('Check error keeps the relevant feedback: '+code,async()=>{
  const fail=async()=>{throw Error(code);};
  const h=fixture({check:fail,vocabulary:fail});
  h.run("state.responses.idea2='Second';state.responses.topicSentence='Topic';globalThis.alerts=[];checkFeedback.error=info=>alerts.push(info.message)");
  const button={dataset:code==='vocab'?{vocabRetry:'all'}:{check:'topic'},disabled:false};
  await h.el('workspace').handlers.click({target:{closest:s=>s==='button'?button:null}});
  assert.equal(button.disabled,false);
  assert.deepEqual([...h.run('alerts')],expected?[expected]:[]);
 });
}

test('Lesson 4 keeps the original restore control after editing',()=>{
 const h=fixture({},{activity:'lesson4'});
 h.el('restore-draft').hidden=false;
 assert.equal(h.run("dirty={idea1:'x'};keepDraft()"),true);
 assert.equal(h.el('restore-draft').hidden,false);
});
for(const [code,status,block] of [['LESSON9_ROSTER_REMOVED',403,'removed'],['LESSON9_ROSTER_PENDING',503,'pending']]){
 test('Lesson 9 background roster status differs from an expired identity '+status,async()=>{
  const draft9=await import('../shared/lesson9-draft.mjs');
  const h=fixture({read:async()=>{throw Object.assign(Error(code),{status});}},
   {activity:'lesson9',number:9},{verifiedDocsStudent:'owner',openingHost:{},draft9});
  h.run("Object.assign(state,{activity:'lesson9',classRef:'class',studentRef:'owner',version:2})");
  await h.run('poll()');
  assert.equal(h.run('rosterBlock'),block);
  assert.equal(h.run('entryRevoked9'),false);
 });
}
