import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';

const file=name=>readFileSync(new URL('../reading-skills67/'+name,import.meta.url),'utf8');
const mount=file('athletes-and-stress/sc3-v2/mount.js');

async function load(data){
 const node=tag=>({tag,children:[],style:{},append(...rows){this.children.push(...rows)},setAttribute(k,v){this[k]=v}});
 const body=node('body'),shell=node('div');body.append(shell);
 const ctx={window:{Reading67Access:{teacherPath:'/teacher/work/7/stu'}},document:{body,createElement:node},process:{env:process.env}};
 vm.runInNewContext(mount,ctx);
 const done=await ctx.window.ReadingNativeUi.mount({content:{sc3:true},...data});
 return {done,shell,body,main:body.children[1]};
}
const report='Đã kiểm 2/8 · <b>demo</b>';
test('An authorized teacher can read the summary above the separate Athletes workspace',async()=>{
 const {done,shell,main,body}=await load({teacher:true,supportReport67:report});
 assert.equal(done,true);assert.ok(shell.hidden&&shell.inert);assert.equal(body.children.length,2);
 assert.equal(main.tag,'div');assert.match(main.style.cssText,/flex-direction:column/);
 const [note,frame]=main.children;
 assert.equal(note.tag,'aside');assert.equal(note.role,'note');assert.equal(note.textContent,'Ôn trước bài · '+report);
 assert.match(note.style.cssText,/overflow:auto/);assert.equal(note.innerHTML,undefined);
 assert.equal(frame.tag,'iframe');assert.equal(frame.src,'./sc3-v2/index.html');assert.match(frame.style.cssText,/min-height:0/);
 assert.doesNotMatch(frame.style.cssText,/fixed/);
});
test('Teachers with no progress get no invented zero or skill classification',async()=>{
 const {main}=await load({teacher:true});
 assert.equal(main.children[0].textContent,'Chưa có dữ liệu ôn trước cho lượt này.');
});
test('Students retain the original full-screen workspace and never see a teacher report',async()=>{
 for(const teacher of [false,undefined]){
  const {main}=await load({teacher,supportReport67:report});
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
 assert.match(src,/teacher:true,supportReport67:w\.supportReport67/);
 assert.match(src,/w\.supportReport67&&!w\.content\.sc3/);
 assert.match(html,/sc3-v2\/mount\.js\?k67=2712t1/);assert.match(html,/web-client\.js\?k67=2712t1/);
});
