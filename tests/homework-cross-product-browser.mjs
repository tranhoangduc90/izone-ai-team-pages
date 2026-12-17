// Isolated browser on the same origin. Never reaches a live login or lesson endpoint.
import assert from 'node:assert/strict';
import {pathToFileURL,fileURLToPath} from 'node:url';
import {serveDirectory} from './fixtures/static-ui-server.mjs';
const {chromium}=await import(pathToFileURL(process.env.PLAYWRIGHT_MODULE).href);
const live=process.env.CHECK_PUBLIC==='1';
const site=await serveDirectory(fileURLToPath(new URL('../',import.meta.url)));
const base=live?'https://tranhoangduc90.github.io/izone-ai-team-pages/':site.origin+'/';
const browser=await chromium.launch({channel:'chrome',headless:true});
const ctx=await browser.newContext({serviceWorkers:'block'});
const p=await ctx.newPage();
p.setDefaultTimeout(13000);
const key='izone:student-identity:v1',doc='synthetic-doc-123456789012345',studentRef='11111111-1111-4111-8111-111111111111',classId='1293',classCode='IC2304',erpId='900001';
const profile={classId,classCode,studentRef,name:'Synthetic A'};
const contact={authority:'erp-contact',id:erpId};
const alias={...profile,studentName:profile.name};
const sharedListeningLesson = { authored: true, code: '7', lesson: 10, title: 'Inclusive design',
  questionIds: [31,32,33,34,35,36,37,38,39,40], totalMs: 606322, audioMs: 486322, reviewMs: 120000,
  groups: [{ id: 'notes', kind: 'completion', label: 'Note Completion', start: 31, end: 40 }] };
let flag='',assignment='',calls=[],errors=[];
p.on('pageerror',e=>errors.push(e.message));
const fixtures=async route=>{
 const req=route.request(),u=new URL(req.url()),path=u.pathname;
 const send=(json,status=200)=>route.fulfill({json,status,headers:{'Access-Control-Allow-Origin':new URL(base).origin,'Access-Control-Allow-Credentials':'true','Access-Control-Allow-Headers':'*'}});
 if(req.method()==='OPTIONS')return send({});
 if(req.url().startsWith(base)&&!path.startsWith('/api/')&&req.method()==='GET'){
   if(path.endsWith('/cross-check.html'))return route.fulfill({contentType:'text/html',body:'<!doctype html><html lang="vi"><body><main id="app"></main></body></html>'});
   return route.continue();
 }
 calls.push(path);
 const body=req.postDataJSON()||{};
 if(path.endsWith('/identity/resolve')||path.endsWith('/student-identity/resolve')){
   if(flag==='offline')return send({},503);
   return send({ok:true,status:'unique',identity:contact,aliases:[alias]});
 }
 if(path.endsWith('/access/config'))return send({version:1,product:'homework-writing-5667-local',mode:'online',teacherConsumer:'homeworkwriting',privateDocsEntry:true,practice01NamePicker:true,classroomIdeasNamePicker:true});
 if(path.endsWith('/access/student/link')){
   if(!body.classId)return send({choiceRequired:true,choices:[{...profile,...(assignment.includes('lesson')?{erpId}:{}),...(flag==='wrong'?{studentRef:'22222222-2222-4222-8222-222222222222'}:{})}]});
   if(flag==='denied')return send({message:'Denied'},403);
   if(flag==='race')await p.evaluate(key=>localStorage.removeItem(key),key);
   return send({token:'x'.repeat(43),person:{role:'student',id:'1',classId},identity:{erpId:flag==='bad'?'900002':erpId,ownerId:studentRef,courseId:classId,name:profile.name,className:classCode}});
 }
 if(path.endsWith('/access/entry'))return send({entry:{documentId:doc,assignmentId:assignment,studentRef,classId}});
 if(path.endsWith('/config'))return send({code:'fixture',title:'A',ownerEntry:{classes:[{classId,classCode}]}});
 if(path.endsWith('/classes'))return send({classes:[{id:classId,classCode}]});
 if(path.endsWith('/student/login'))return send({token:'test',identity:{ownerId:studentRef,courseId:classId,name:profile.name,className:classCode}});
 if(path.endsWith('/library/7'))return send({...(p.url().includes('listening-practice')?{lesson:sharedListeningLesson}:{}),classes:[{id:classId,classCode}]});
 if(path.endsWith('/classes/1293'))return send({students:[{id:studentRef,name:profile.name}]});
 if(path.endsWith('/shared-login'))return send({...(p.url().includes('listening-practice')?{lesson:sharedListeningLesson}:{}),token:'test',identity:{studentRef,name:profile.name,classCode,bindingId:'test',entryMode:'shared'},attempts:[],events:[],firstCompleted:null});
 return route.abort();
};
await p.route('**/*',fixtures);
const record=()=>p.evaluate(k=>JSON.parse(localStorage.getItem(k)),key);
async function openWriting(kind,mode=''){
 flag=mode;
 assignment='hw-classroom-writing-'+kind+'-100-200';calls=[];
 await p.goto(base+'cross-check.html?mode=student&assignment='+assignment+'&documentId='+doc+(mode==='fresh'?'&fresh=1':''));
 await p.evaluate(async()=>{
  const {createOnlineAccess}=await import('./homework-writing/online-access.js?cross=20261217');
  const access=createOnlineAccess({apiBase:location.origin+'/api',mode:'online'});
  window.result='';
  void access.open(document.querySelector('#app')).then(s=>window.result=s.identity.ownerId).catch(e=>window.result='ERROR '+e.message);
 });
 await p.waitForFunction(()=>window.result||document.querySelector('#hw-entry-student'));
 if(mode){
  assert.equal(await p.evaluate(()=>window.result),'');
  assert.equal(await p.locator('#hw-entry-student').isVisible(),true);
 }else assert.equal(await p.evaluate(()=>window.result),studentRef);
 }
try{
 await openWriting('lesson4','manual');
 await p.locator('#online-login').click();
 await p.waitForFunction(()=>window.result);assert.deepEqual((await record()).identity,contact);
 for(const kind of ['practice01','practice02','lesson11'])await openWriting(kind);
 console.log('PASS Writing Homework → Writing Practice 01, 02, Homework');
 flag='';
 await p.goto(base+'cross-check.html?mode=student');
 await p.addScriptTag({url:base+'reading-skills67/access.js?cross=20261217'});
 await p.evaluate(async()=>{await window.Reading67Access.open()});
 assert.equal(await p.evaluate(()=>window.Reading67Access.person.ownerId),studentRef);
 console.log('PASS Writing → Reading Homework');
 for(const kind of ['reading','listening']){
  calls=[];await p.goto(base+kind+'-practice/index.html?lesson=7');
  await p.locator('[data-action="begin"]').first().waitFor();
  assert(calls.some(x=>x.endsWith('/shared-login')));
  assert(!calls.some(x=>/\/(activate|begin|submit|audio)$/.test(x)));
  console.log('PASS Writing → '+kind+' Practice');
 }
 const valid=await record();
 for(const mode of ['wrong','fresh','denied','bad','offline','race']){
  await openWriting('practice02',mode);
  assert(!calls.some(x=>x.endsWith('/access/entry')));
  assert.deepEqual(await record(),mode==='race'?null:valid);
  console.log('PASS picker',mode);
 }
 assert.deepEqual(errors,[]);
}finally{await browser.close();await site.close()}
