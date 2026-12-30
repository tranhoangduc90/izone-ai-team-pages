import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';

const file=name=>readFileSync(new URL('../reading-skills67/'+name,import.meta.url),'utf8');
const mount=file('athletes-and-stress/sc3-v2/mount.js');

async function load(data){
 const node=tag=>({tag,isConnected:!data.detached,children:[],style:{},append(...rows){this.children.push(...rows)},setAttribute(k,v){this[k]=v}});
 const body=node('body'),shell=node('div');body.append(shell);
 const calls=[];
 const request=async path=>{
  calls.push(path);
  if(data.fail)throw Error('list unavailable');
  if(data.missing)return {classes:[{id:'8',classCode:'other'}]};
  return {classes:[{id:'8',classCode:'unrelated'}, {id:'7',classCode:data.unknown?'':'K67 demo'}]};
 };
 const ctx={window:{Reading67Access:{teacherPath:data.path||'/teacher/work/7/stu',request}},document:{body,createElement:node},process:{env:process.env}};
 vm.runInNewContext(mount,ctx);
 const identity={name:'An',ownerId:'stu',courseId:'7',className:'Class Seven'};
 const done=await ctx.window.ReadingNativeUi.mount({content:{sc3:true},identity,readonly:true,...data});
 return {done,shell,body,main:body.children[1],calls};
}
const report='Đã kiểm 2/8 · <b>demo</b>';
test('An authorized teacher can read the summary above the separate Athletes workspace',async()=>{
 const {done,shell,main,body}=await load({teacher:true,supportReport67:report});
 assert.equal(done,true);assert.ok(shell.hidden&&shell.inert);assert.equal(body.children.length,2);
 assert.equal(main.tag,'div');assert.match(main.style.cssText,/flex-direction:column/);
 const [note,frame]=main.children;
 assert.equal(note.tag,'aside');assert.equal(note.role,'note');assert.equal(note.children[1].textContent,'Ôn trước bài · '+report);
 assert.equal(note.children[0].textContent,'An · Lớp Class Seven · Chỉ xem');
 assert.equal(note.children[0].style.display,'block');assert.equal(note.children[1].tag,'span');assert.equal(note.children[1].innerHTML,undefined);
 assert.match(note.style.cssText,/overflow:auto/);assert.equal(note.innerHTML,undefined);
 assert.equal(frame.tag,'iframe');assert.equal(frame.src,'./sc3-v2/index.html?receipt=6');assert.match(frame.style.cssText,/min-height:0/);
 assert.doesNotMatch(frame.style.cssText,/fixed/);
});
test('Teachers with no progress get no invented zero or skill classification',async()=>{
 const {main}=await load({teacher:true});
 assert.equal(main.children[0].children[1].textContent,'Chưa có dữ liệu ôn trước cho lượt này.');
});
test('Students retain the original full-screen workspace and never see a teacher report',async()=>{
 for(const teacher of [false,undefined]){
  const {main}=await load({teacher,supportReport67:report,identity:null,readonly:false});
  assert.equal(main.tag,'iframe');assert.equal(main.children.length,0);assert.match(main.style.cssText,/position:fixed/);
 }
});
test('Other lessons and the old draft hold do not mount a workspace',async()=>{
 const skip=await load({teacher:true,content:{}});assert.equal(skip.done,false);assert.equal(skip.main,undefined);
 for(const input of [{restored:true},{draft:{revision:1}},{history:[{}]}]){
  const hold=await load({teacher:true,...input});assert.equal(hold.main,undefined);assert.match(hold.body.textContent,/bản cũ/);
 }
});
test('The SC3 shell gets the existing teacher report and keeps the other route intact',()=>{
 const src=file('web-client.js'),html=file('athletes-and-stress/index.html');
 assert.match(src,/teacher:true,supportReport67:w\.supportReport67,readonly:w\.readonly/);
 assert.match(src,/w\.supportReport67&&!w\.content\.sc3/);
 assert.match(html,/sc3-v2\/mount\.js\?k67=2712t1&amp;owner=2712b/);assert.match(html,/web-client\.js\?k67=3012a&amp;owner=2712b/);
});

test('SC3 teacher report is bound to the requested course and learner before rendering',async()=>{
 for(const partial of [{ownerId:'other'},{courseId:'8'},{name:' '},{ownerId:''},{courseId:null},{name:undefined},{name:1},{ownerId:{}},{courseId:7},null]){
  const identity=partial&&{name:'An',ownerId:'stu',courseId:'7',...partial};
  const {body,main,calls,done}=await load({teacher:true,identity,supportReport67:report});
  assert.equal(done,true);assert.equal(main,undefined);assert.deepEqual(calls,[]);
  assert.equal(body.textContent,'Chưa xác nhận đúng lớp và học viên. Hãy mở lại bài từ danh sách lớp của giáo viên.');
 }
});
test('SC3 never substitutes the first class or writes a stale code into another screen',async()=>{
 const identity={name:'<b>Student</b>',ownerId:'stu',courseId:'7'};
 for(const options of [{},{fail:true},{detached:true},{noName:true},{named:true},{unknown:true},{missing:true}]){
  const className=options.noName?'':options.named?'Class Seven':'7';
  const {main,calls}=await load({teacher:true,...options,identity:{...identity,className}});
  assert.deepEqual(calls,options.named?[]:['/classes']);
  const label=main.children[0].children[0];
  const code=options.fail||options.detached||options.unknown||options.missing?'7':options.named?'Class Seven':'K67 demo';
  assert.equal(label.tag,'strong');assert.equal(label.innerHTML,undefined);
  assert.equal(label.textContent,'<b>Student</b> · Lớp '+code+' · Chỉ xem');
 }
});

test('An explicit read-only reply is required even when the student and class match',async()=>{
 for(const readonly of [false,undefined,null,'true',1]){
  const {body,main,calls,done}=await load({teacher:true,readonly,supportReport67:report});
  assert.equal(done,true);assert.equal(main,undefined);assert.deepEqual(calls,[]);
  assert.match(body.textContent,/mở lại bài/);
 }
});
test('An encoded blank value cannot authorize the matching empty route',async()=>{
 for(const partial of [{courseId:' '},{ownerId:' '}]){
  const identity={ownerId:'stu',courseId:'7',name:'Student',...partial};
  const path='/teacher/work/'+encodeURIComponent(identity.courseId)+'/'+encodeURIComponent(identity.ownerId);
  const {body,main,calls,done}=await load({teacher:true,path,identity,supportReport67:report});
  assert.equal(done,true);assert.equal(main,undefined);assert.deepEqual(calls,[]);assert.match(body.textContent,/mở lại bài/);
 }
});
