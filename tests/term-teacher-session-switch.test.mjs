import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {setImmediate as tick} from 'node:timers/promises';

const source=readFileSync(new URL('../term-tests/teacher/app.js',import.meta.url),'utf8');
function block(from,to){
  const start=source.indexOf(from),end=source.indexOf(to,start+1);
  assert.ok(start>=0&&end>start,from);
  return source.slice(start,end);
}
function dashboard(){
  const argsLog=[],calls=[],state={},events={},sessionClient={};
  let pending,callback;
  const record=name=>(...args)=>{calls.push(name);argsLog.push([name,...args]);if(pending?.name===name)return pending.promise;return true;};
  for(const name of ['login','logout','restore'])sessionClient[name]=record(name);
  const env={
    state,sessionClient,loadOptions:record('options'),loadResults:record('results'),
    elements:{logoutButton:{addEventListener:(_,f)=>events.leave=f},rememberTeacherLogin:{}},
    window:{addEventListener:(name,f)=>{if(name==='storage')events.storage=f;},google:{accounts:{id:{
      initialize:o=>callback=o.callback,renderButton(){},disableAutoSelect:record('disable')
    }}}},
    authView:{needsLogin:true,...Object.fromEntries(['ready','checking','failed','signedOut'].map(n=>[n,record(n)]))},
    loginPreference:{read:()=>false,set:record('pref')},appConfig:{GOOGLE_CLIENT_ID:'test'},
    document:{createElement:()=>({}),head:{append:s=>s.onload()}},showNotice:record('notice'),
    clear:record('clear')
  };
  const run=Function(...Object.keys(env),[
    source.slice(0,source.indexOf('import {')),
    'let loginGeneration=0,googleSignInLoading=false,googleSignInReady=false;',
    'function resetLoginAfterError(){loginGeneration++;state.authenticated=false;clear();}',
    block('async function connectAuthenticatedSession','function resetLoginAfterError'),
    block('async function restoreLogin','function setupGoogleSignIn'),
    block('function setupGoogleSignIn','\n}').concat('\n}'),
    block("elements.logoutButton.addEventListener","\n});").concat('\n});'),
    source.slice(source.lastIndexOf('window.addEventListener('),source.lastIndexOf('void restoreLogin().finally(setupGoogleSignIn);')),
    'setupGoogleSignIn();return restoreLogin;'
  ].join('\n'));
  const restore=run(...Object.values(env));
  return {calls,state,argsLog,env,restore,login:(credential='test')=>callback({credential}),logout:()=>events.leave(),
    change:key=>events.storage({key:'izone:teacher-sso-'+key}),
    hold(name){let resolve,reject;const promise=new Promise((a,b)=>{resolve=a;reject=b;});pending={name,promise};return {resolve,reject};}};
}
test('only shared teacher events invalidate the view',async()=>{
  const d=dashboard();
  d.change('other');assert.deepEqual(d.calls,[]);
  d.change('login');assert.equal(d.calls[0],'clear');
  await tick();assert.equal(d.state.authenticated,true);
  assert.deepEqual(d.calls.slice(-3),['options','results','ready']);
  d.calls.length=0;d.change('logout');await tick();
  assert.equal(d.state.authenticated,false);
  assert.deepEqual(d.calls,['clear','disable','signedOut','notice']);
});
for(const step of ['restore','login','options','results','logout']){
  for(const fail of [false,true])test(step+' late, reject='+fail,async()=>{
    const d=dashboard(),finish=d.hold(step);
    const wait=step==='login'?d.login():step==='logout'?d.logout():d.restore();
    await tick();assert.ok(d.calls.includes(step));
    if(step==='logout')assert.equal(d.calls[0],'clear');
    d.change('logout');await tick();d.calls.length=0;
    if(fail)finish.reject(Error('stale'));else finish.resolve(true);
    await wait;assert.deepEqual(d.calls,[]);assert.equal(d.state.authenticated,false);
  });
}
for(const step of ['restore','login'])test(step+' current failure',async()=>{
  const d=dashboard(),finish=d.hold(step),wait=d[step]();
  finish.reject(Error('offline'));await wait;
  assert.equal(d.calls.at(-1),'failed');assert.equal(d.state.authenticated,false);
});
test('current sign in and logout',async()=>{
  const d=dashboard();await d.login();assert.equal(d.calls.at(-1),'ready');
  await d.logout();assert.deepEqual(d.calls.slice(-4),['disable','signedOut','pref','notice']);
});

test('empty session and delayed empty session',async()=>{
  for(const stale of [false,true]){
    const d=dashboard(),finish=d.hold('restore'),wait=d.restore();
    assert.ok(d.argsLog.some(a=>a[1]==='Đang khôi phục phiên đăng nhập...'));
    if(stale)d.change('logout');
    d.calls.length=0;finish.resolve(null);await wait;
    assert.deepEqual(d.calls,stale?[]:['signedOut','notice']);
    assert.equal(d.argsLog.at(-1)[1],'Đăng nhập Google để xem kết quả lớp.');
  }
});
test('restore failure reason and next step',async()=>{
  const d=dashboard(),finish=d.hold('restore'),wait=d.restore();
  finish.reject(Error('offline'));await wait;
  assert.deepEqual(d.argsLog.at(-2),['notice','Không thể khôi phục phiên: offline Bạn có thể tải lại trang hoặc đăng nhập lại.','error']);
});
for(const credential of ['test',null])test('login callback '+credential,async()=>{
  const d=dashboard();await d.login(credential);
  assert.deepEqual(d.argsLog.find(a=>a[0]==='login'),['login',credential??'']);
});
for(const google of [undefined,{}, {accounts:{}}])test('logout without initialized Google '+JSON.stringify(google),async()=>{
  const d=dashboard();d.env.window.google=google;
  d.change('logout');assert.equal(d.argsLog.at(-1)[1],'Đăng nhập Google để xem kết quả lớp.');
  await d.logout();assert.ok(d.calls.includes('pref'));
});
