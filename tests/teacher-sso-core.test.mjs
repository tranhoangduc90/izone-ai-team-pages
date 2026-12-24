// Kỳ vọng độc lập: chỉ phiên giảng viên, chỉ phát lại GET 401, không đọc credential.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const code=fs.readFileSync(process.env.SSO_SCRIPT||new URL('../shared/teacher-single-sign-on.js',import.meta.url),'utf8');
const origin='https://ducizone.ddns.net';
function setup(handler,entryProduct,entryUrl='https://tranhoangduc90.github.io/izone-ai-team-pages/'){
 const calls=[],listeners=new Map();
 const box={URL,Headers,Request,Response,AbortSignal,location:{href:entryUrl},localStorage:{setItem(){}},addEventListener(name,fn){listeners.set(name,fn);},fetch:async(input,options)=>{calls.push({url:String(input),options});return handler(String(input),options);}};
 if(entryProduct)box.document={currentScript:{dataset:{izoneTeacherProduct:entryProduct}}};
 box.window=box;vm.createContext(box);vm.runInContext(code,box);return {box,calls,listeners};
}
const response=status=>({status,ok:status>=200&&status<300,json:async()=>({ok:status===200})});

test('Lesson 12 restores the shared teacher account; student requests keep their own session',async()=>{
 const {box,calls}=setup(()=>response(200));
 const prefix=origin+'/reading67-materials/api/reading-skills67/lesson12';
 await box.fetch(prefix+'/classes');assert.equal(calls.length,1);
 await box.fetch(prefix+'/teacher/classes');
 assert.deepEqual(calls.slice(1).map(c=>c.url),[origin+'/teacher-session-api/v1/restore/materials',prefix+'/teacher/classes']);
});

test('Green roofs restores the Materials teacher source and leaves learner writes untouched',async()=>{
 const {box,calls}=setup(()=>response(200));
 const prefix=origin+'/reading67-materials/api/reading-skills67/green-roofs';
 await box.fetch(prefix+'/draft',{method:'PUT',body:'synthetic-learner-draft'});
 assert.equal(calls.length,1);
 await box.fetch(prefix+'/teacher/classes');
 assert.deepEqual(calls.slice(1).map(c=>c.url),[origin+'/teacher-session-api/v1/restore/materials',prefix+'/teacher/classes']);
 await box.fetch(prefix+'/teacher/logout',{method:'POST'});
 assert.ok(calls.some(c=>c.url===origin+'/teacher-session-api/v1/logout'));
});

test('Listening Homework restores its own source without changing discovery on other product entries',async()=>{
 const {box,calls}=setup(()=>response(200),'listeninghomework','https://tranhoangduc90.github.io/izone-ai-team-pages/listening-homework/lesson-2.html?teacher=1');
 assert.equal(await box.IzoneTeacherSso.restore('listeninghomework'),true);
 const url=origin+'/listening-homework67/api/listening-homework67/teacher/classes';
 assert.equal((await box.fetch(url)).status,200);
 assert.deepEqual(calls.map(c=>c.url),[origin+'/teacher-session-api/v1/restore/listeninghomework',url]);
 const before=calls.length;await box.fetch(origin+'/listening-homework67/api/listening-homework67/draft',{method:'PUT',body:'fixture-student'});
 assert.equal(calls.length,before+1);
 const other=setup(()=>response(200));await assert.rejects(other.box.IzoneTeacherSso.restore('listeninghomework'));
});

test('CTA restores the shared session only on its own operator page and never replays a submit',async()=>{
 const page='https://tranhoangduc90.github.io/izone-ai-team-pages/cta-link-67/';
 const {box,calls}=setup(url=>response(url.endsWith('/submit')?401:200),'k67-cta',page);
 assert.equal(await box.IzoneTeacherSso.restore('k67-cta'),true);
 const url=origin+'/operator/cta/submit';
 assert.equal((await box.fetch(url,{method:'POST',credentials:'include'})).status,401);
 assert.deepEqual(calls.map(c=>c.url),[origin+'/teacher-session-api/v1/restore/k67-cta',url]);
 const other=setup(()=>response(200));await assert.rejects(other.box.IzoneTeacherSso.restore('k67-cta'));
 assert.equal(other.calls.length,0);
});

test('Shops native session shares the common startup result and retains its own adapter',async()=>{
 const {box,calls}=setup(()=>response(200),'shops');
 assert.equal(await box.IzoneTeacherSso.restore('shops'),true);
 const url=origin+'/shops-writing-api/api/v1/auth/session';
 assert.equal((await box.fetch(url)).status,200);
 assert.deepEqual(calls.map(c=>c.url),[origin+'/teacher-session-api/v1/restore/shops',url]);
 await box.fetch(url,{method:'POST',body:JSON.stringify({credential:'fixture-only-google'})});
 assert.equal(calls.at(-1).url,origin+'/shops-writing-api/api/v1/auth/session/shared-session');
 assert.ok(!calls.at(-1).options.body.includes('fixture-only-google'));
});

test('Both deployed Shops/SW consumers use the current shared-session runtime',()=>{
 const canonical=fs.readFileSync(new URL('../shared/teacher-single-sign-on.js',import.meta.url),'utf8').replaceAll('\r\n','\n');
 for(const file of ['shops-writing','sw-task2-writing'])assert.equal(fs.readFileSync(new URL('../'+file+'/shared/teacher-single-sign-on.js',import.meta.url),'utf8').replaceAll('\r\n','\n'),canonical);
});

// Bảo vệ lượt mở thật: khôi phục trực tiếp và đọc quyền phải dùng cùng phiên;
// kiểm qua request ở biên mạng, không phụ thuộc tên hàm hoặc biến bên trong.
test('Explicit restore followed by first teacher read uses one restore request',async()=>{
 const {box,calls}=setup(()=>response(200));
 assert.equal(await box.IzoneTeacherSso.restore('substitute'),true);
 assert.equal((await box.fetch(origin+'/substitute-teacher-api/teacher/scopes')).status,200);
 assert.equal(calls.filter(c=>c.url.includes('/restore/')).length,1);
});

test('Teacher entry starts restoration before app loads and reuses its completed result',async()=>{
 const {box,calls}=setup(()=>response(200),'term67');
 assert.equal(calls.length,1,'Khôi phục phải bắt đầu ngay khi script đầu trang chạy');
 await new Promise(r=>setImmediate(r));
 assert.equal(await box.IzoneTeacherSso.restore('term67'),true);
 assert.equal((await box.fetch('https://ducizone.ddns.net:18869/term-mini-k67-api/api/auth/session')).status,200);
 assert.equal(calls.filter(c=>c.url.includes('/restore/')).length,1);
});

test('Eager signed-out result is consumed once; a later login can be discovered',async()=>{
 let signedIn=false;
 const {box,calls}=setup(()=>response(signedIn?200:401),'reading');
 await new Promise(r=>setImmediate(r));
 assert.equal((await box.fetch(origin+'/reading-practice-api/api/teacher/classes')).status,401);
 assert.equal(calls.filter(c=>c.url.includes('/restore/')).length,1);
 signedIn=true;
 assert.equal((await box.fetch(origin+'/reading-practice-api/api/teacher/classes')).status,200);
 assert.equal(calls.filter(c=>c.url.includes('/restore/')).length,2);
});

test('Eager outage reaches the consumer and retry can recover',async()=>{
 let offline=true;
 const {box,calls}=setup(()=>response(offline?503:200),'substitute');
 await new Promise(r=>setImmediate(r));
 await assert.rejects(box.IzoneTeacherSso.restore('substitute'),/Chưa khôi phục/);
 offline=false;
 assert.equal(await box.IzoneTeacherSso.restore('substitute'),true);
 assert.equal((await box.fetch(origin+'/substitute-teacher-api/teacher/scopes')).status,200);
 assert.equal(calls.filter(c=>c.url.includes('/restore/')).length,2);
});
test('First teacher read confirms shared identity; student requests and writes are untouched',async()=>{
 const {box,calls}=setup(()=>response(200));
 for(const [path,method] of [['/reading-practice-api/api/teacher/result/id','GET'],['/reading67-materials/api/reading-skills67/draft','GET'],['/reading67-materials/api/reading-skills67/submit','POST']])await box.fetch(origin+path,{method});
 assert.equal(calls.length,4);assert.equal(calls.filter(c=>c.url.includes('/shared-session')).length,0);
});
test('GET 401 restores exactly once; existing shared session skips source discovery',async()=>{
 let ready=false;const {box,calls}=setup(url=>{if(url.includes('teacher-session-api'))ready=true;return response(ready?200:401);});
 assert.equal((await box.fetch(origin+'/reading67-materials/api/reading-skills67/teacher/classes')).status,200);
 assert.equal(calls.length,2);assert.ok(calls[0].url.endsWith('/restore/materials'));assert.equal(calls[0].options.credentials,'include');
});
test('Missing shared cookie adopts existing Reading cookie without sending a token in JS',async()=>{
 let restored=false,adopted=false;
 const {box,calls}=setup(url=>{
  if(url.endsWith('/teacher/shared-session')){if(url.includes('reading-practice-api'))adopted=true;return response(adopted?200:401);}
  if(url.includes('/restore/')){restored=adopted;return response(restored?200:401);}
  return response(restored?200:401);
 });
 await box.fetch(origin+'/reading67-materials/api/reading-skills67/teacher/classes');
 assert.ok(adopted);assert.equal(calls.filter(c=>c.url.includes('/shared-session')).length,2);
 assert.ok(calls.filter(c=>c.url.includes('/shared-session')).every(c=>c.options.body==='{}'));
});
test('Native forbidden does not bypass permission; teacher mutations are never replayed',async()=>{
 const {box,calls}=setup(url=>response(url.includes('teacher-session-api')?200:403));await box.fetch(origin+'/reading-practice-api/api/teacher/result/id');assert.equal(calls.length,2);
 const other=setup(()=>response(401));await other.box.fetch(origin+'/reading-practice-api/api/teacher/update',{method:'POST',body:'private-change'});assert.equal(other.calls.length,1);
});
test('Google login success shares native cookie without forwarding Google credential',async()=>{
 const {box,calls}=setup(()=>response(200));await box.fetch(origin+'/reading-practice-api/api/teacher/login',{method:'POST',body:'private-google-credential'});
 assert.equal(calls.length,2);assert.equal(calls[1].options.body,'{"replace":true}');assert.ok(calls[1].url.endsWith('/teacher/shared-session'));
});
test('Logout revokes shared session after native response and cannot be retried as login',async()=>{
 const {box,calls}=setup(()=>response(200));await box.fetch(origin+'/writing-api/api/v1/auth/session',{method:'DELETE'});
 assert.equal(calls.length,2);assert.ok(calls[1].url.endsWith('/v1/logout'));assert.equal(calls[1].options.headers['X-Izone-Csrf'],'1');
});
test('Broker/source outage is visible; it cannot silently become an authenticated response',async()=>{
 const {box}=setup(url=>response(url.includes('/restore/')?503:401));await assert.rejects(box.fetch(origin+'/reading-practice-api/api/teacher/result/id'),/Chưa khôi phục/);
});
test('Stale native account cannot bypass a different shared account or a shared denial',async()=>{
 let identity='old-account';const {box}=setup(url=>{if(url.includes('/restore/'))identity='shared-account';return {...response(200),json:async()=>({identity})};});
 const result=await box.fetch(origin+'/reading67-materials/api/reading-skills67/teacher/classes');assert.equal((await result.json()).identity,'shared-account');
 const denied=setup(url=>response(url.includes('/restore/')?403:200));await assert.rejects(denied.box.fetch(origin+'/reading67-materials/api/reading-skills67/teacher/classes'),/chưa có quyền/);assert.equal(denied.calls.length,1);
});

test('Mapping, Term67, K56 và demo nối đúng sản phẩm; Handout dùng endpoint phiên riêng',async()=>{
 for(const [path,id] of [['/mapping-api/api/auth/session','mapping'],['/term-mini-k67-api/api/auth/session','term67'],['/mapping-api-k56/api/auth/session','k56'],['/mapping-api-demo/api/auth/session','k56demo'],['/api/handout67/v1/teacher/session','handout67'],['/substitute-teacher-api/teacher/scopes','substitute']]){
  const {box,calls}=setup(()=>response(200));await box.fetch(origin+path,{credentials:'include'});
  assert.ok(calls[0].url.endsWith('/restore/'+id),path);assert.equal(calls.length,2);
 }
});
test('Handout login đổi Google lấy phiên chung, rồi đọc quyền gốc; không tạo cookie riêng 12 giờ',async()=>{
 const {box,calls}=setup(()=>response(200));
 await box.fetch(origin+'/api/handout67/v1/teacher/session',{method:'POST',body:JSON.stringify({credential:'fixture-google',remember:false})});
 assert.ok(calls[0].url.endsWith('/login/handout67'));assert.equal(calls[0].options.body,'{"credential":"fixture-google","remember":false}');
 assert.equal(calls[1].options.method,'GET');assert.equal(calls[1].options.body,undefined);
});

test('Term67 dùng HTTPS 18869 thật: khôi phục, nối Google và đăng xuất cùng phiên; cổng lạ không bị can thiệp',async()=>{
 const api='https://ducizone.ddns.net:18869/term-mini-k67-api/api';
 const {box,calls}=setup(()=>response(200));
 await box.fetch(api+'/auth/session',{credentials:'include'});
 assert.equal(calls[0].url,origin+'/teacher-session-api/v1/restore/term67');
 assert.equal(calls[1].url,api+'/auth/session');
 await box.fetch(api+'/auth/session',{method:'POST',body:'fixture-google'});
 assert.equal(calls[3].url,origin+'/term-mini-k67-api/api/auth/session/shared-session');
 await box.fetch(api+'/auth/session',{method:'DELETE'});
 assert.equal(calls[5].url,origin+'/teacher-session-api/v1/logout');
 for(const url of [api+'/student/session','https://ducizone.ddns.net:19999/term-mini-k67-api/api/auth/session','https://ducizone.ddns.net:18869/mapping-api/api/auth/session']){
  const before=calls.length;await box.fetch(url);assert.equal(calls.length,before+1);assert.equal(calls.at(-1).url,url);
 }
});

test('Signed-out GET scans each legacy source once; the next request can discover a new login',async()=>{
 let signedIn=false;
 const {box,calls}=setup(url=>response(signedIn?200:401));
 const url=origin+'/reading-practice-api/api/teacher/classes';
 assert.equal((await box.fetch(url)).status,401);
 assert.equal(calls.filter(c=>c.url.includes('/restore/')).length,1);
 assert.equal(calls.filter(c=>c.url.includes('/shared-session')).length,10);
 signedIn=true;assert.equal((await box.fetch(url)).status,200);
 assert.equal(calls.filter(c=>c.url.includes('/restore/')).length,2);
});

test('Concurrent teacher reads coalesce restore; a native 401 after success can still retry',async()=>{
 let release;const ready=new Promise(r=>release=r);let native=0;
 const {box,calls}=setup(async url=>{
  if(url.includes('/restore/')){await ready;return response(200);}
  return response(++native===1?401:200);
 });
 const first=box.fetch(origin+'/reading-practice-api/api/teacher/classes');
 const second=box.fetch(origin+'/reading-practice-api/api/teacher/result/id');
 release();assert.equal((await first).status,200);assert.equal((await second).status,200);
 assert.equal(calls.filter(c=>c.url.includes('/restore/')).length,2);
 assert.equal(native,3);
});

test('Cross-tab account change starts fresh work and rejects an older in-flight read',async()=>{
 let release,restores=0;
 const old=new Promise(r=>release=r);
 const {box,listeners}=setup(async url=>{
  if(url.includes('/restore/')&&++restores===1)await old;
  return response(200);
 });
 const url=origin+'/reading67-materials/api/reading-skills67/teacher/classes';
 const first=box.fetch(url);const rejected=assert.rejects(first,/Phiên giảng viên vừa thay đổi/);
 listeners.get('storage')({key:'izone:teacher-sso-login'});
 const second=box.fetch(url);
 // Resolve the old request only after the new generation has started its own restore.
 await new Promise(r=>setImmediate(r));const count=restores;
 const result=second.catch(e=>e);release();await rejected;
 assert.equal(count,2);assert.equal((await result).status,200);
});

test('A source outage is retried on the next request, never retained as signed out',async()=>{
 let offline=true;
 const {box}=setup(url=>response(url.includes('/restore/')?401:offline?503:401));
 const url=origin+'/reading-practice-api/api/teacher/classes';
 await assert.rejects(box.fetch(url),/Chưa xác minh/);
 offline=false;assert.equal((await box.fetch(url)).status,401);
});

test('A late old 401 cannot discard source discovery already running for the new account',async()=>{
 let releaseOld,releaseSource,scans=0;
 const old=new Promise(r=>releaseOld=r),sources=new Promise(r=>releaseSource=r);
 const {box,listeners}=setup(async url=>{
  if(url.endsWith('/restore/reading'))await old;
  if(url.endsWith('/shared-session')){scans++;await sources;}
  return response(401);
 });
 const first=box.fetch(origin+'/reading-practice-api/api/teacher/classes');
 const rejected=assert.rejects(first,/Phiên giảng viên vừa thay đổi/);
 listeners.get('storage')({key:'izone:teacher-sso-login'});
 const second=box.fetch(origin+'/listening-practice-api/api/teacher/classes');
 await new Promise(r=>setImmediate(r));assert.equal(scans,1);
 releaseOld();await rejected;
 const third=box.fetch(origin+'/reading67-materials/api/reading-skills67/teacher/classes');
 await new Promise(r=>setImmediate(r));const parallelScans=scans;
 releaseSource();await Promise.all([second,third]);assert.equal(parallelScans,1);
});

test('An old native 401 after an account change is rejected without borrowing the new account',async()=>{
 let native=0,release;
 const wait=new Promise(r=>release=r);
 const {box,calls,listeners}=setup(async url=>{
  if(url.includes('/restore/'))return response(200);
  if(++native===2){await wait;return response(401);}
  return response(200);
 });
 const url=origin+'/reading-practice-api/api/teacher/classes';
 await box.fetch(url);
 const old=box.fetch(url),rejected=assert.rejects(old,/Phiên giảng viên vừa thay đổi/);
 listeners.get('storage')({key:'izone:teacher-sso-login'});release();await rejected;
 assert.equal(calls.filter(c=>c.url.includes('/restore/')).length,1);
 assert.equal(native,2);
});

test('Only designated teacher pages add their own identity source',async()=>{
 const root='https://tranhoangduc90.github.io/izone-ai-team-pages/';
 for(const [path,id,prefix] of [
  ['homework-writing/teacher.html','homeworkwriting','/homework-writing-api/api'],
  ['writing-handouts/lesson5/teacher.html','homeworkwriting','/homework-writing67-api/api'],
  ['cta-link-67/index.html','k67-cta','/operator/cta']
 ]){
  const {box,calls}=setup(()=>response(200),null,root+path+'?lesson=1');
  const url=origin+prefix+'/teacher/session';
  await box.fetch(url,{method:'POST',body:JSON.stringify({credential:'fixture',remember:false})});
  assert.deepEqual(calls.map(c=>c.url),[origin+'/teacher-session-api/v1/login/'+id,url]);
  assert.equal(calls[1].options.method,'GET');
  assert.equal(calls[1].options.body,undefined);
  for(const other of ['shops-writing/teacher.html','sw-task2-writing/teacher.html','writing-handouts/lesson5/teacher.html.bak']){
   const x=setup(()=>response(200),null,root+other);
   await assert.rejects(x.box.IzoneTeacherSso.restore(id));
   assert.equal(x.calls.length,0);
  }
 }
 const foreign=setup(()=>response(200),'shops','https://example.invalid/shops-writing/teacher.html');
 assert.equal(foreign.box.IzoneTeacherSso,undefined);
 assert.equal(foreign.calls.length,0);
});

test('Shops discovery cannot accept an obsolete or denied second restore',async()=>{
 for(const status of [401,403,503,200]){
  let attempts=0;
  const {box,calls,listeners}=setup(url=>{
   if(!url.includes('/restore/'))return response(200);
   if(++attempts===1)return response(401);
   if(status===200)listeners.get('storage')({key:'izone:teacher-sso-logout'});
   return response(status);
  });
  const work=box.IzoneTeacherSso.restore('shops');
  if(status===403)await assert.rejects(work,{status:403});
  else if(status===503)await assert.rejects(work,/Chưa khôi phục/);
  else assert.equal(await work,false);
  assert.equal(calls.length,3);
 }
});

test('Changing teacher during initial restore, request or final retry never returns stale data',async()=>{
 const url=origin+'/shops-writing-api/api/v1/auth/session';
 for(const changedAt of [1,2,4]){
  const {box,calls,listeners}=setup(()=>{
   if(calls.length===changedAt)listeners.get('storage')({key:'izone:teacher-sso-login'});
   return response(calls.length===2?401:200);
  });
  await assert.rejects(box.fetch(url),/Phiên giảng viên vừa thay đổi/);
  assert.equal(calls.length,changedAt);
 }
 const {box,calls,listeners}=setup(()=>{
  listeners.get('storage')({key:'izone:teacher-sso-login'});
  return response(401);
 });
 assert.equal((await box.fetch(origin+'/shops-writing-api/api/teacher/comment',{method:'PATCH'})).status,401);
 assert.equal(calls.length,1);
});

test('Pending direct restore reports false if another tab changes the account',async()=>{
 let finish;
 const {box,listeners,calls}=setup(()=>new Promise(resolve=>{finish=resolve;}));
 const restoring=box.IzoneTeacherSso.restore('shops');
 listeners.get('storage')({key:'izone:teacher-sso-login'});
 finish(response(200));
 assert.equal(await restoring,false);
 assert.equal(calls.length,1);
});

for(const product of ['reading','listening']){
 for(const [action,status,hold] of [['logout',200,1],['logout',401,1],['login',200,1],['logout',200,2],['login',200,2]]){
  test(product+' stale '+action+' '+status+' step '+hold+' cannot change shared identity',async()=>{
   const events=[];
   const {box,calls,listeners}=setup(()=>{
    if(calls.length===hold)listeners.get('storage')({key:'izone:teacher-sso-login'});
    return response(calls.length===1?status:200);
   });
   box.localStorage.setItem=key=>events.push(key);
   await assert.rejects(box.fetch(origin+'/'+product+'-practice-api/api/teacher/'+action,{method:'POST'}),/Phiên giảng viên/);
   assert.equal(calls.length,hold);
   assert.deepEqual(events,[]);
  });
 }
}
for(const action of ['login','logout']){
 test('shared '+action+' never announces an expired response',async()=>{
  const events=[];
  const {box,calls,listeners}=setup(()=>{
   listeners.get('storage')({key:'izone:teacher-sso-logout'});
   return response(200);
  });
  box.localStorage.setItem=key=>events.push(key);
  await assert.rejects(box.IzoneTeacherSso[action]('handout67','fake'),/Phiên giảng viên/);
  assert.equal(calls.length,1);
  assert.deepEqual(events,[]);
 });
}

for(const key of ['izone:teacher-sso-login','izone:teacher-sso-logout']){
 test('identity permission read ignores delayed response after '+key,async()=>{
  const {box,calls,listeners}=setup((url,options)=>{
   if(options.method==='GET')listeners.get('storage')({key});
   return response(200);
  });
  await assert.rejects(box.fetch(origin+'/api/handout67/v1/teacher/session',{method:'POST',body:'{}'}),/Phiên giảng viên/);
  assert.deepEqual(calls.map(c=>c.options.method),['POST','GET']);
 });
}
for(const action of ['login','logout']){
 for(const status of [200,401,500]){
  test('only approved '+action+' status '+status+' triggers shared notification',async()=>{
   const {box,calls}=setup(()=>response(calls.length===1?status:200));
   const events=[];
   box.localStorage.setItem=k=>events.push(k);
   const path=origin+'/reading-practice-api/api/teacher/'+action;
   assert.equal((await box.fetch(path,{method:'POST'})).status,status);
   const accepted=status===200||(status===401&&action==='logout');
   assert.deepEqual(calls.map(c=>c.url),accepted?[path,origin+(action==='login'?'/reading-practice-api/api/teacher/shared-session':'/teacher-session-api/v1/logout')]:[path]);
   assert.deepEqual(events,accepted?['izone:teacher-sso-'+action]:[]);
  });
 }
 test('failed shared '+action+' is never announced or retried',async()=>{
  const {box,calls}=setup(()=>response(calls.length===1?200:500));
  box.localStorage.setItem=()=>assert.fail('broadcast');
  await assert.rejects(box.fetch(origin+'/reading-practice-api/api/teacher/'+action,{method:'POST'}),action==='login'?/chưa lưu được phiên/:/Chưa đăng xuất hết/);
  assert.equal(calls.length,2);
 });
}
test('direct shared logout failure stays unconfirmed',async()=>{
 const {box,calls}=setup(()=>response(500));
 await assert.rejects(box.IzoneTeacherSso.logout(),/Chưa đăng xuất hết/);
 assert.deepEqual(calls.map(c=>c.url),[origin+'/teacher-session-api/v1/logout']);
});

for(const action of ['login','logout']){
 test('new '+action+' cannot make an earlier login current again',async()=>{
  let release;
  const {box,calls,listeners}=setup(()=>calls.length===1?new Promise(resolve=>{release=resolve;}):response(200));
  const base=origin+'/reading-practice-api/api/teacher/';
  const old=box.fetch(base+'login',{method:'POST'});
  listeners.get('storage')({key:'izone:teacher-sso-login'});
  await box.fetch(base+action,{method:'POST'});
  release(response(200));
  await assert.rejects(old,/Phiên giảng viên/);
  assert.equal(calls.length,3);
 });
 test('after '+action+' restore before reading classes again',async()=>{
  const {box,calls}=setup(()=>response(200));
  const base=origin+'/reading-practice-api/api/teacher/';
  await box.IzoneTeacherSso.restore('reading');
  await box.fetch(base+action,{method:'POST'});
  await box.fetch(base+'classes');
  assert.deepEqual(calls.slice(3).map(c=>c.url),[origin+'/teacher-session-api/v1/restore/reading',base+'classes']);
 });
}
test('session change between login and permission check prevents GET',async()=>{
 const {box,calls,listeners}=setup(()=>response(200));
 box.localStorage.setItem=()=>queueMicrotask(()=>listeners.get('storage')({key:'izone:teacher-sso-login'}));
 await assert.rejects(box.fetch(origin+'/api/handout67/v1/teacher/session',{method:'POST',body:'{}'}),/Phiên giảng viên/);
 assert.equal(calls.length,1);
});
test('current permission GET carries cookies and no credential body',async()=>{
 const {box,calls}=setup(()=>response(200));
 await box.fetch(origin+'/api/handout67/v1/teacher/session',{method:'POST',body:'{}'});
 assert.equal(calls.length,2);
 assert.equal(calls[1].options.method,'GET');
 assert.equal(calls[1].options.credentials,'include');
 assert.equal(calls[1].options.body,undefined);
});
test('current direct logout is acknowledged after handout restore',async()=>{
 const {box,calls}=setup(()=>response(200));
 await box.IzoneTeacherSso.login('handout67','fixture',false);
 assert.equal(await box.IzoneTeacherSso.restore('handout67'),true);
 await box.IzoneTeacherSso.logout();
 assert.equal(calls.length,3);
 assert.equal(calls[2].url,origin+'/teacher-session-api/v1/logout');
});
