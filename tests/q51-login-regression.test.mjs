import test from 'node:test';
import assert from 'node:assert/strict';
import {createOnlineAccess} from '../homework-writing/online-access.js';

const assignment='hw-classroom-writing-practice01-123-456';
const doc='qa-q51-doc-12345678901234';
function fixture({mode='student'}={}){
 const route=new URL('https://pages.example.test/homework-writing/?'+new URLSearchParams({mode,assignment,documentId:doc,q51View:'result',...(mode==='teacher'?{fresh:'1'}:{})}));
 globalThis.location=route;
 globalThis.history={state:{},replaceState(state,_,uri){this.state=state;if(uri){route.search=new URL(uri,route).search;}}};
 const storage=new Map();
 const getStorage=()=>({getItem:key=>storage.get(key)??null,setItem:(key,value)=>storage.set(key,value),removeItem:key=>storage.delete(key)});
 globalThis.localStorage=getStorage();
 globalThis.sessionStorage=getStorage();
 globalThis.addEventListener=()=>{};
 const requests=[],rendered=[];
 let restores=0;
 const elements=new Map();
 const root={innerHTML:'',querySelector(key){if(!elements.has(key))elements.set(key,{});return elements.get(key);}};
 globalThis.window={
   addEventListener:()=>{},
   removeEventListener:()=>{},
   google:{accounts:{id:{initialize:()=>{},renderButton:element=>rendered.push(element)}}},
   IzoneTeacherSso:{restore:async()=>{restores++;return true;}},
 };
 globalThis.fetch=async(url)=>{
   requests.push(new URL(url).pathname);
   if(url.endsWith('/access/config'))return {ok:true,json:async()=>({
     version:1,product:'homework-writing-5667-local',mode:'online',teacherConsumer:'homeworkwriting',
     googleClientId:'123-abc.apps.googleusercontent.com',privateDocsEntry:true
   })};
   if(url.endsWith('/access/student/challenge'))return {ok:true,json:async()=>({nonce:'fixture'})};
   throw Error('unexpected '+url);
 };
 const cfg={mode:'online',apiBase:'https://api.example.test/homework/api',ssoScript:'https://pages.example.test/shared/sso.js'};
 storage.set('homework-writing:session:v1:'+cfg.apiBase,JSON.stringify({token:'x'.repeat(43),entry:{documentId:doc,assignmentId:assignment}}));
 const access=createOnlineAccess(cfg);
 return {access,requests,rendered,root,restores:()=>restores};
}
const turn=()=>new Promise(resolve=>setImmediate(resolve));

test('Q51 shows the name picker before Google sign-in even when the same Docs has a cached Homework session',async()=>{
 const f=fixture();
 void f.access.open(f.root).catch(()=>{});
 await turn();
  assert.match(f.root.innerHTML,/<h1>Chọn tên của bạn<\/h1>/);
  assert.match(f.root.innerHTML,/<select disabled>/);
  assert.equal(f.rendered.length,0);
  assert.deepEqual(f.requests,['/homework/api/access/config']);
  f.root.querySelector('#verify-student').onclick();
  await turn();
 assert.equal(f.rendered.length,1);
 assert.deepEqual(f.requests,['/homework/api/access/config','/homework/api/access/student/challenge']);
});
test('Q51 fresh teacher sign-in keeps assignment, Docs and result intent before any restore',async()=>{
 const f=fixture({mode:'teacher'});
 void f.access.open(f.root).catch(()=>{});
 await turn();
 assert.match(f.root.innerHTML,/Vai trò/);
 assert.match(f.root.innerHTML,/<option value="teacher">Giảng viên/);
 assert.equal(f.restores(),0);
 assert.equal(f.rendered.length,1);
 assert.equal(f.access.routeUrl().searchParams.get('documentId'),doc);
 assert.equal(f.access.routeUrl().searchParams.get('assignment'),assignment);
 assert.equal(f.access.routeUrl().searchParams.get('q51View'),'result');
});
// Google and the network are simulated. A failure must retire that callback.
for(const status of [401,403,503])test('Homework renews Google verification in place after '+status,async()=>{
 const f=fixture();
 const verify=f.root.querySelector('#verify-student'),host=f.root.querySelector('#google-login');
 let focus=0,clear=0,issued=0,callback;
 const attempts=[];
 verify.focus=()=>focus++;
 host.replaceChildren=()=>clear++;
 window.google.accounts.id.initialize=options=>{callback=options.callback;};
 const base=globalThis.fetch;
 globalThis.fetch=async(url,options)=>{
  if(url.endsWith('/student/challenge')){
   const body=JSON.parse(options.body);
   assert.deepEqual(body,{challengeMode:'tab-v1',purpose:'login'});
   return {ok:true,json:async()=>({nonce:'test',challengeProof:'sample'+(++issued),supportRef:issued===1?'0123456789abcdef':'invalid'})};
  }
  if(url.endsWith('/student/login')){
   attempts.push(JSON.parse(options.body).challengeProof);
   return {ok:false,status,json:async()=>({message:'Hãy xác minh lại.'})};
  }
  return base(url,options);
 };
 void f.access.open(f.root).catch(()=>{});
 await turn();
 verify.onclick();await turn();
 const old=callback;
 const first=old({credential:'demo'});
 await old({credential:'demo'});await first;
 assert.deepEqual(attempts,['sample1']);
 assert.equal(verify.hidden,false);
 assert.equal(verify.textContent,'Xác minh lại');
 assert.equal(clear,1);
 assert.equal(focus,1);
 assert.match(f.root.querySelector('#online-error').textContent,/0123456789abcdef/);
 verify.onclick();await turn();
 await old({credential:'demo'});
 assert.deepEqual(attempts,['sample1']);
 await callback({credential:'demo'});
 assert.deepEqual(attempts,['sample1','sample2']);
 assert.equal(f.root.querySelector('#online-error').textContent,'Hãy xác minh lại.');
 verify.onclick();await turn();
 f.access.invalidate();
 await callback({credential:'demo'});
 assert.deepEqual(attempts,['sample1','sample2']);
});

test('Homework ignores a hidden prompt, malformed support references and a late response',async()=>{
 const f=fixture();
 const verify=f.root.querySelector('#verify-student'),area=f.root.querySelector('#verify-profile');
 const error=f.root.querySelector('#online-error');
 let callback,issued=0,attempts=0,focus=0;
 verify.focus=()=>focus++;
 f.root.querySelector('#google-login').replaceChildren=()=>{};
 window.google.accounts.id.initialize=options=>{callback=options.callback;};
 const base=globalThis.fetch;
 const refs=['X0123456789abcdef','0123456789abcdefX',undefined,'0123456789abcdef'];
 globalThis.fetch=async(url,options)=>{
  if(url.endsWith('/student/challenge'))return {ok:true,json:async()=>({nonce:'demo',challengeProof:'sample',supportRef:refs[issued++]})};
  if(url.endsWith('/student/login')){
   attempts++;
   return {ok:false,status:401,json:async()=>({message:'Phiên cũ.'})};
  }
  return base(url,options);
 };
 void f.access.open(f.root).catch(()=>{});
 await turn();
 for(const ref of refs){
  verify.onclick();await turn();
  area.hidden=true;
  const before=attempts;
  await callback({credential:'demo'});
  assert.equal(attempts,before);
  area.hidden=false;
  await callback(undefined);
  assert.equal(error.textContent,'Phiên cũ.'+(ref==='0123456789abcdef'?' Mã hỗ trợ 0123456789abcdef.':''));
 }
 verify.onclick();await turn();
 error.textContent='Không đổi';
 const pending=callback({credential:'demo'});
 f.access.invalidate();
 // A new dialog may already own an error message before the old callback resumes.
 error.textContent='New dialog';
 await pending;
 assert.equal(error.textContent,'New dialog');
 assert.equal(focus,4);
});

test('Showing a verified choice must not reopen the login prompt',async()=>{
 const f=fixture();
 let callback;
 const verify=f.root.querySelector('#verify-student');
 const profiles=f.root.querySelector('#owned-profiles');
 profiles.querySelector=()=>({});
 window.google.accounts.id.initialize=o=>{callback=o.callback;};
 const base=globalThis.fetch;
 globalThis.fetch=async(url,options)=>url.endsWith('/student/login')?
  {ok:true,json:async()=>({choiceRequired:true,choices:[{name:'Demo',classCode:'Demo'}]})}:base(url,options);
 void f.access.open(f.root).catch(()=>{});
 await turn();
 verify.onclick();await turn();
 await callback({credential:'demo'});
 assert.equal(verify.hidden,true);
 assert.equal(f.root.querySelector('#verify-profile').hidden,true);
 assert.match(profiles.innerHTML,/Demo/);
});

test('One automatic renewal only, then wait for the learner',async()=>{
 const f=fixture(),verify=f.root.querySelector('#verify-student'),error=f.root.querySelector('#online-error');
 let issued=0,callback;
 const proofs=[];
 const buttons=[];
 window.google.accounts.id.renderButton=(host,options)=>buttons.push({host,options});
 verify.hidden=false;verify.click=()=>{assert.equal(verify.hidden,false);verify.onclick();};verify.focus=()=>{};
 f.root.querySelector('#google-login').replaceChildren=()=>{};
 window.google.accounts.id.initialize=options=>{callback=options.callback;};
 const base=globalThis.fetch;
 globalThis.fetch=async(url,options)=>{
  if(url.endsWith('/student/challenge'))return {ok:true,json:async()=>({nonce:'demo',challengeProof:'proof'+(++issued)})};
  if(url.endsWith('/student/login')){
   proofs.push(JSON.parse(options.body).challengeProof);
   return {ok:false,status:401,json:async()=>({code:'GOOGLE_CHALLENGE_INVALID',message:'Hết hạn.'})};
  }
  return base(url,options);
 };
 void f.access.open(f.root).catch(()=>{});
 await turn();
 verify.click();await turn();
 assert.deepEqual(buttons,[{host:f.root.querySelector('#google-login'),options:{theme:'outline',size:'large',text:'signin_with'}}]);
 assert.equal(error.textContent,'');
 const first=callback;
 await first({credential:'demo'});await turn();
 assert.equal(issued,2);
 assert.equal(verify.hidden,true);
 assert.equal(buttons.length,2);
 assert.deepEqual(proofs,['proof1']);
 assert.equal(verify.hidden,true);
 assert.equal(error.textContent,'Đã tạo phiên mới. Bấm nút đăng nhập Google để tiếp tục.');
 await first({credential:'demo'});
 await callback({credential:'demo'});await turn();
 assert.equal(issued,2);
 assert.deepEqual(proofs,['proof1','proof2']);
 assert.equal(verify.hidden,false);
 assert.equal(error.textContent,'Hết hạn.');
});
