import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const src=readFileSync(new URL('../progress-log/teacher.js',import.meta.url),'utf8');
const clear=src.slice(src.indexOf('function clearTeacherLogin('),src.indexOf('\n}',src.indexOf('function clearTeacherLogin('))+2);
function run(email,...args){
  const removed=[];
  const widget=new Proxy(Object.assign(()=>{},{open:false}),{get:(o,k)=>o[k]??(()=>{})});
  const elements=new Proxy({},{get:()=>widget});
  const state={reviewer:email?{email}:null,authenticated:true,authGeneration:3,dashboardGeneration:2,
    journeyPlanDrafts:new Map(),liveByStudent:new Map(),pendingAttendance:new Map()};
  const env=new Proxy({elements,state,clearCommentDrafts:key=>removed.push(key),document:{querySelectorAll:()=>[]},
    Map,thuyLayout:null,formEditor:null,assignmentManagement:null,journeyAnalytics:null},
    {has:(_,key)=>typeof key==='string',get:(o,k)=>k in o?o[k]:typeof k==='symbol'?undefined:widget});
  const reset=Function('env','with(env){'+clear+';return clearTeacherLogin}')(env);
  reset(...args);
  assert.equal(state.authenticated,false);
  assert.equal(state.reviewer,null);
  assert.equal(state.authGeneration,4);
  return removed;
}
test('Session loss keeps drafts and ends the current view',()=>{
  assert.deepEqual(run('A'),[]);
  assert.deepEqual(run('B',{explicitLogout:false}),[]);
});
test('Explicit logout removes drafts only for the active teacher',()=>{
  assert.deepEqual(run('A',{explicitLogout:true}),['A']);
  assert.deepEqual(run(null,{explicitLogout:true}),[]);
});
test('Both logout entry points are explicit and account changes are not logout',()=>{
  assert.match(src,/teacherLogoutButton\.addEventListener[^]*?clearTeacherLogin\(\{explicitLogout:true\}\);\s*const generation/);
  assert.ok(src.includes("clearTeacherLogin({explicitLogout:event.key==='izone:teacher-sso-logout'});"));
  assert.equal(src.split('clearTeacherLogin({explicitLogout:').length,3);
});

const editor=readFileSync(new URL('../progress-log/teacher-session-comments.js',import.meta.url),'utf8');
const recovery=editor.slice(editor.indexOf('  function showRecovery(){'),editor.indexOf("  const input=node('textarea')"));
test('Never expose unbound or mismatched legacy comments in the recovery notice',()=>{
  const run=Function('unbound','candidate','local','node','input',recovery+';showRecovery();');
  const draft={noteText:'private-legacy-text'};
  for(const [unbound,candidate,local,expected] of [[true,null,null,1],[false,draft,null,1],[false,draft,draft,0],[false,null,null,0]]){
    const nodes=[];
    run(unbound,candidate,local,(tag,text)=>({tag,text}),{before:n=>nodes.push(n)});
    assert.equal(nodes.length,expected);
    if(expected){
      assert.match(nodes[0].text,/chưa xác minh được đúng buổi/);
      assert.doesNotMatch(nodes[0].text,/private-legacy-text/);
    }
  }
});
