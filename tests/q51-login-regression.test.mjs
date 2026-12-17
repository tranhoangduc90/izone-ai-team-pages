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