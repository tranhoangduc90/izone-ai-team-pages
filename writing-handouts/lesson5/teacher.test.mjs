import {installTeacherAuthFixture} from '../../tests/fixtures/teacher-auth-vm.mjs';
import {workflowFor,isWhole,isMulti,isPrepared,isOpinion,isBodyOutline,planFields,solutionsFor,AGREEMENT_LEVELS,requiredFields,preparationError,PLAN_FIELDS,SOLUTIONS,bodyView,bodyKey,bodyIndexOf,localKey} from '../shared/workflow.mjs';
import * as dashboard from './teacher-dashboard.mjs';
import {classQuery,resolveClassRef} from '../js/class-selection.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {ORDER,FIELDS,createState} from '../lesson5-demo/core.mjs';
// Source giảng viên thật, dữ liệu giả: không để retry hoặc read muộn vượt ranh giới đăng nhập.
function fixture(fetcher){
 const elements=new Map();
 const get=id=>{if(!elements.has(id))elements.set(id,{handlers:{},addEventListener(k,f){this.handlers[k]=f;},hidden:false,textContent:'',innerHTML:'',value:'',dataset:{}});return elements.get(id);};
 const context=vm.createContext({process:{env:{__STRYKER_ACTIVE_MUTANT__:process.env.__STRYKER_ACTIVE_MUTANT__}},...dashboard,workflowFor,isWhole,isMulti,isPrepared,isOpinion,isBodyOutline,planFields,solutionsFor,AGREEMENT_LEVELS,requiredFields,preparationError,PLAN_FIELDS,SOLUTIONS,bodyView,bodyKey,bodyIndexOf,localKey,classQuery,resolveClassRef,location:{search:''},ORDER,FIELDS,installStyles(){},savedContent:()=>'',approvalLabel:()=>'',threadsView:()=>'',fetch:fetcher,document:{body:{dataset:{}},getElementById:get,querySelectorAll:()=>[],addEventListener(){}},AbortSignal,JSON,String,Object,Number,Date,crypto,Error,Promise,setTimeout,clearTimeout,clearInterval,setInterval,window:{}});
 installTeacherAuthFixture(context);
 const source=fs.readFileSync(new URL('./teacher.js',import.meta.url),'utf8').replace(/^import .*\r?\n/gm,'').replace('void boot();','');vm.runInContext(source,context);
 return {run:code=>vm.runInContext(code,context),context,get};
}

test('Lối GV chọn lớp từ CTA sau đối chiếu danh sách được quyền, không lấy lớp đầu',async()=>{
 const h=fixture(async()=>({ok:true,status:200,json:async()=>({ok:true,classes:[{classRef:'IC2304',className:'Lớp A'},{classRef:'IC2305',className:'Lớp B'}]})}));
 h.context.location.search='?class=ic2305';h.run('refresh=async()=>{};schedule=()=>{};');
 await h.run('enter()');assert.equal(h.get('class-select').value,'IC2305');assert.equal(h.get('dashboard').hidden,false);
});

test('CTA sai quyền không đọc lớp khác thay thế',async()=>{
 const h=fixture(async()=>({ok:true,status:200,json:async()=>({ok:true,classes:[{classRef:'IC2304',className:'Lớp A'}]})}));
 h.context.location.search='?class=PRIVATE';h.get('dashboard').hidden=true;h.run('refresh=async()=>{throw new Error("Không được đọc lớp khác")};');
 await assert.rejects(h.run('enter()'),e=>e.status===403);assert.equal(h.get('dashboard').hidden,true);
});
function replyForm(body='GV trả lời'){
 const button={disabled:false},status={textContent:'',dataset:{}};
 const form={dataset:{threadReply:'thread-one'},elements:{body:{value:body,disabled:false}},querySelector:s=>s==='button[type="submit"]'?button:status};
 return {form,button,status,event:{target:{closest:()=>form},preventDefault(){}}};
}
test('T-TEACHER-UI-REPLY-LOCK · không cho sửa lời trả lời khi đang gửi',async()=>{
 let resolve;const ack=new Promise(r=>resolve=r),h=fixture(async()=>({ok:true,status:200,json:()=>ack})),r=replyForm();
 h.run("selected={ref:'same-session'};renderDetail=()=>{};readActivity=async()=>{};");
 const pending=h.get('detail-content').handlers.submit(r.event);
 assert.equal(r.form.elements.body.disabled,true);resolve({ok:true,session:createState()});await pending;
});
test('T-TEACHER-UI-CREATE-LOCK · gửi comment bám đoạn khóa composer và lỗi giữ nháp',async()=>{
 let reject;const ack=new Promise((_r,e)=>reject=e),h=fixture(async()=>({ok:true,status:200,json:()=>ack})),r=replyForm('Nháp góp ý theo đoạn');
 r.form.dataset.commentCreate='1';h.context.formUnderTest=r.form;
 h.run("selected={ref:'same-session'};composer={ref:'same-session',epoch:0,field:'a1',fieldHash:'hash',range:{start:0,end:2},form:formUnderTest};");
 const pending=h.get('detail-content').handlers.submit(r.event);
 assert.equal(r.form.elements.body.disabled,true);reject(new TypeError('Lost ACK'));await pending;
 assert.equal(r.form.elements.body.value,'Nháp góp ý theo đoạn');assert.equal(r.form.elements.body.disabled,false);assert.equal(h.run('composer.form===formUnderTest'),true);
});
test('T-TEACHER-UI-STATUS-CAS · gửi đúng phiên bản trao đổi đang xem',async()=>{
 let body;const h=fixture(async(_url,options)=>{body=JSON.parse(options.body);return {ok:true,status:200,json:async()=>({ok:true,session:createState()})};});
 h.run("selected={ref:'same-session'};detailSession={commentVersion:7};renderDetail=()=>{};");
 h.context.statusButton={dataset:{threadStatus:'thread-one',status:'addressed'},disabled:false};await h.run('sendStatus(statusButton)');
 assert.equal(body.expectedCommentVersion,7);
});
test('T-TEACHER-UI-STATUS-CONFLICT · đọc trạng thái mới, không tự ghi lại và giữ nháp reply',async()=>{
 const calls=[],next=createState();next.commentVersion=9;
 const h=fixture(async(_url,options)=>{calls.push(options.method);return options.method==='POST'?{ok:false,status:409,json:async()=>({ok:false,error:'COMMENT_VERSION_CONFLICT'})}:{ok:true,status:200,json:async()=>({ok:true,session:next})};}),r=replyForm('Nháp cần giữ');
 r.form.dataset.requestId='stable-id';r.form.dataset.requestBody=r.form.elements.body.value;
 h.context.document.querySelectorAll=()=>[r.form];
 h.run("selected={ref:'same-session'};detailSession={commentVersion:7};renderDetail=s=>{detailSession=s;};");
 h.context.statusButton={dataset:{threadStatus:'thread-one',status:'addressed'},disabled:false};await h.run('sendStatus(statusButton)');
 assert.deepEqual(calls,['POST','GET']);assert.equal(h.run('detailSession.commentVersion'),9);assert.equal(r.form.elements.body.value,'Nháp cần giữ');assert.equal(r.form.dataset.requestId,'stable-id');
});
// Kiểm giữ form/requestId khi cập nhật DOM đã chuyển sang browser-dashboard.js trên DOM thật.
test('T-TEACHER-UI-COMPOSER · góp ý cũ và reply khác không xóa comment đang soạn',async()=>{
 let calls=0;const h=fixture(async()=>{calls++;return {ok:true,status:200,json:async()=>({ok:true,session:createState()})};}),r=replyForm();
 h.run("selected={ref:'same-session'};detailVersion=1;composer={field:'a1',form:{draft:'Nháp comment cần giữ'}};renderDetail=()=>{composer=null;};readActivity=async()=>{};refresh=async()=>{};");
 h.get('comment-text').value='Góp ý legacy';h.get('comment-section').value='b1';
 await h.get('comment-form').handlers.submit({preventDefault(){}});
 assert.equal(h.run('composer.form.draft'),'Nháp comment cần giữ');
 await h.get('detail-content').handlers.submit(r.event);
 assert.equal(h.run('composer.form.draft'),'Nháp comment cần giữ');assert.equal(calls,0);
});
test('T-TEACHER-UI-COMPOSER-HASH · chuẩn bị hộp góp ý chậm không mở giữa lượt reply đang gửi',async()=>{
 let hashResolve,ackResolve;const hash=new Promise(r=>hashResolve=r),ack=new Promise(r=>ackResolve=r);
 const h=fixture(async()=>({ok:true,status:200,json:()=>ack})),r=replyForm(),opening=replyForm('');
 opening.form.className='';opening.form.elements.body.focus=()=>{};opening.form.querySelector=()=>({addEventListener(){}});
 h.context.document.createElement=()=>opening.form;h.context.fieldHash=()=>hash;
 h.context.fieldRoot={dataset:{selectField:'a1'},isConnected:true,closest:()=>({append(){}}),focus(){}};
 h.run("selected={ref:'same-session'};detailSession={responses:{a1:'Điểm A'}};renderDetail=()=>{composer=null;};readActivity=async()=>{};");
 const openingTask=h.run('startComposer(fieldRoot)');const replyTask=h.get('detail-content').handlers.submit(r.event);
 hashResolve('field-hash');await openingTask;
 assert.equal(h.run('composer'),null);
 ackResolve({ok:true,session:createState()});await replyTask;
});
test('T-TEACHER-UI-IDENTITY · ACK mất rồi đổi giảng viên không POST retry sang người mới',async()=>{
 let calls=0,h;
 h=fixture(async()=>{calls++;return {ok:true,status:200,json:async()=>{h.run('epoch++;');throw new TypeError('Lost ACK body after commit');}};});
 await assert.rejects(h.run("request('/sessions/fixture/comments','POST',{requestId:'same',feedback:'A wrote this'})"),e=>e.message==='IDENTITY_CHANGED');
 assert.equal(calls,1);
});
test('T-TEACHER-UI-LATE · read detail cũ sau ACK góp ý không ghi đè nhận xét mới',async()=>{
 let resolve;const pending=new Promise(r=>resolve=r);const h=fixture(async()=>({ok:true,status:200,json:()=>pending}));
 h.run("selected={ref:'same-session'};renderDetail=s=>{detailVersion=s.version;};");
 const read=h.run("readDetail('same-session')");
 h.run('detailSequence++;detailVersion=2;');resolve({ok:true,session:{version:1}});await read;
 assert.equal(h.run('detailVersion'),2);
});

import {commentOwnerKey} from '../js/teacher-comment-recovery.mjs';
import {isTeacherSessionChange} from '../../shared/teacher-comment-session.mjs';
for(const eventKey of ['izone:teacher-sso-login','izone:teacher-sso-logout']){
 test('Bảo toàn góp ý đúng người sau '+eventKey,async()=>{
  let calls=0;
  const h=fixture(()=>{calls++;throw Error('unexpected request');});
  const {run,get,context}=h;
  Object.assign(context,{commentOwnerKey,isTeacherSessionChange,eventKey});
  get('detail').close=()=>{get('detail').open=false;};
  run("boot=()=>{};actorEmail='a';activeClass='c';rows=[{studentRef:'s',sessionRef:'r'}];selected={studentRef:'s',ref:'r'};recoverComments({ref:'r'});");
  get('comment-section').value='a1';
  get('comment-text').value='Bản nháp';
  run("sessionChanged({key:'other'})");
  assert.equal(get('comment-text').value,'Bản nháp');
  run("selected=null;sessionChanged({key:eventKey})");
  assert.equal(get('comment-text').value,'');
  assert.equal(get('dashboard').hidden,true);
  assert.equal(get('detail').hidden,true);
  run("actorEmail='b';activeClass='c';rows=[{studentRef:'s',sessionRef:'r'}];selected={studentRef:'s',ref:'r'};recoverComments({ref:'r'});");
  assert.equal(get('comment-text').value,'');
  run("actorEmail='a'");
  for(const bad of [{ref:'z'},{studentRef:'x'},{classRef:'d'},{activitySlug:'lesson9'}]){
   context.bad=bad;
   run("recoverComments({ref:'r',...bad})");
   assert.equal(get('comment-text').value,'');
  }
  run("recoverComments({ref:'r',studentRef:'s',classRef:'c',activitySlug:'lesson5'})");
  assert.equal(get('comment-text').value,'Bản nháp');
  assert.equal(get('comment-section').value,'a1');
  assert.equal(run('pendingComments.size'),0);
  assert.equal(calls,0);
 });
}
for(const status of [401,403]){
 test('Ẩn đúng bài khi quyền đọc bị thu hồi '+status,async()=>{
  const h=fixture(async()=>({ok:false,status,json:async()=>({ok:false})}));
  h.context.handout67ApiBase='http://127.0.0.1:3199/mock';
  h.get('detail').close=()=>{};
  h.run("actorEmail='a';openedKey='k';selected={studentRef:'s',ref:'r'}");
  h.get('comment-text').value='giữ';
  await assert.rejects(h.run("request('/sessions/r')"),e=>e.status===status);
  assert.equal(h.get('dashboard').hidden,true);
  assert.equal(h.get('detail').hidden,true);
  assert.equal(h.get('comment-text').value,'');
  assert.equal(h.run("pendingComments.get('k').text"),'giữ');
  assert.equal(h.run('actorEmail'),'');
 });
}
test('Chỉ nhận đúng cặp học viên và lượt đã chọn',()=>{
 const h=fixture(()=>{throw Error('unexpected');});
 h.context.commentOwnerKey=commentOwnerKey;
 h.run("actorEmail='a';activeClass='c';rows=[{studentRef:'s',sessionRef:'r'}];");
 for(const pick of [null,{studentRef:'s',ref:'other'},{studentRef:'other',ref:'r'}]){
  h.context.pick=pick;
  h.run("selected=pick;recoverComments({ref:'r'})");
  assert.equal(h.run('openedKey'),null);
 }
 h.run("selected={studentRef:'s',ref:'other'};recoverComments({ref:'other'})");
 assert.equal(h.run('openedKey'),null);
});
test('Phân biệt mất quyền lớp với lỗi phụ trợ',async()=>{
 let status=200;
 const h=fixture(async()=>({status,ok:status===200,json:async()=>({ok:status===200})}));
 h.get('detail').close=()=>{};
 h.run("actorEmail='a'");
 await h.run("request('/sessions/r')");
 status=403;
 await assert.rejects(h.run("request('/config')"));
 assert.equal(h.run("actorEmail"),'a');
 status=500;
 await assert.rejects(h.run("request('/sessions/r')"));
 assert.equal(h.run("actorEmail"),'a');
 status=403;
 await assert.rejects(h.run("request('/students?class=c')"),{message:'TEACHER_ACCESS_CHANGED'});
 assert.equal(h.run("actorEmail"),'');
 await assert.rejects(h.run("request('/students?class=c')"),{message:'TECHNICAL_FAILURE'});
});
