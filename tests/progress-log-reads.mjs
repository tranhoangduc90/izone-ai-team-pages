import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFile} from 'node:fs/promises';
import {createReadCoordinator,assignmentStatus,readJourney,visibleRefresh} from '../progress-log/read-coordinator.js';

test('Chỉ gộp lượt đang chạy. Hủy một tab không hủy tab khác, hủy hết thì ngừng đọc.', async()=>{
  const read=createReadCoordinator(),a=new AbortController(),b=new AbortController();
  let calls=0,resolve;
  const load=signal=>new Promise((done,reject)=>{
    calls++;resolve=done;signal.addEventListener('abort',()=>reject(signal.reason));
  });
  const x=read('k',load,{signal:a.signal}),y=read('k',load,{signal:b.signal});
  a.abort();await assert.rejects(x,{name:'AbortError'});resolve(2);assert.equal(await y,2);
  assert.equal(calls,1);assert.equal(await read('k',()=>3),3);
  const z=read('k',load,{signal:b.signal});await Promise.resolve();b.abort();
  await assert.rejects(z,{name:'AbortError'});assert.equal(calls,2);
});

test('Đường cũ xác minh lịch lại. Từ chối người hoặc buổi không được chuyển sang đường khác.',async()=>{
  const calls=[];
  const api=async(path,o)=>{
    calls.push([path,o.body]);
    if(path.endsWith('status'))throw Object.assign(Error(),{status:404,code:'USE_FULL_READ'});
    return {assignment:{assignmentId:'f'}};
  };
  await assignmentStatus(api,{publicToken:'test',studentRef:'student',verifyPortalSchedule:true});
  assert.deepEqual(calls,[['/assignments/status',{publicToken:'test',studentRef:'student',verifyPortalSchedule:true}],
    ['/assignments/open',{publicToken:'test',verifyPortalSchedule:true}]]);
  for(const [status,code] of [[403,'FORBIDDEN'],[404,'ASSIGNMENT_NOT_FOUND'],[503,'LATER']]){
    let count=0;
    await assert.rejects(assignmentStatus(()=>{count++;throw Object.assign(Error(),{status,code});},{publicToken:'test'}),{code});
    assert.equal(count,1);
  }
});

test('Hành trình chỉ ghép nhận xét đúng người và lớp. Xóa và đổi phiên bản kỹ năng không để lại giá trị cũ.',async()=>{
  const previous={class:{classId:'99'},student:{studentRef:'x'},sessions:[{sessionNumber:1,sessionComment:{noteText:'cũ'}}],
    dataVersion:'a',skillsVersion:'b',version:'c',commentsVersion:'d',skillForms:[{id:1}]};
  const body={studentRef:'x',includeSkills:true};
  assert.equal(await readJourney(async()=>({unchanged:true,version:'c'}),body,previous),previous);
  const delta={studentRef:'x',classId:'99',version:'e',commentsVersion:'f',comments:[]};
  const current=await readJourney(async()=>delta,body,previous);
  assert.equal(current.sessions[0].sessionComment,null);
  assert.equal(current.skillForms,previous.skillForms);
  for(const change of [{studentRef:'y'},{classId:'77'}])
    await assert.rejects(readJourney(async()=>({...delta,...change}),body,previous),/khớp/);
  let path;
  await readJourney(async p=>{path=p;return {journey:{}};},{...body,studentRef:'y'},previous);
  assert.equal(path,'/student/course-journey');
  const updated=await readJourney(async()=>({journey:{...previous,version:'g',skillsVersion:'u',skillForms:[]}}),body,previous);
  assert.deepEqual(updated.skillForms,[]);
});

test('Ẩn tab dừng đọc phụ. Hiện lại và có mạng chỉ bù một lượt khi đang đọc.',async()=>{
  const win=globalThis.window=new EventTarget(),doc=globalThis.document=new EventTarget();
  const calls=[];let release;
  const stop=visibleRefresh(60000,source=>new Promise(done=>{calls.push(source);release=done;}));
  try{
    doc.hidden=true;doc.dispatchEvent(new Event('visibilitychange'));win.dispatchEvent(new Event('online'));
    assert.equal(calls.length,0);
    doc.hidden=false;doc.dispatchEvent(new Event('visibilitychange'));win.dispatchEvent(new Event('online'));win.dispatchEvent(new Event('online'));
    assert.deepEqual(calls,['resume']);release();await Promise.resolve();assert.deepEqual(calls,['resume','resume']);release();
  }finally{stop();delete globalThis.window;delete globalThis.document;}
});

test('Đo màn gửi lô theo bản, không có đáp án, mã mở phiếu hoặc tên và không gửi từ demo.',async()=>{
  const src=await readFile(new URL('../progress-log/screen-timings.js',import.meta.url),'utf8');
  const config={API_BASE_URL:'https://ducizone.ddns.net/mapping-api'},out=[];
  const loc={origin:'https://tranhoangduc90.github.io',hash:'#assignment=SECRET&student=SECRET'};
  const win=new EventTarget(),doc=new EventTarget();
  win.PROGRESS_LOG_CONFIG=config;win.PROGRESS_LOG_RELEASE={version:'0123456789abcdef'};
  const {beginScreen,entrySource}=vm.runInNewContext(src.replaceAll('export function','function')+'\n({beginScreen,entrySource})',{
    location:loc,window:win,document:doc,performance,URLSearchParams,setTimeout,clearTimeout,
    fetch:async(...args)=>{out.push(args);throw Error('NO_NETWORK');},requestAnimationFrame:f=>f()
  });
  assert.equal(entrySource(),'journey');
  config.DEMO_MODE=true;assert.equal(beginScreen('student','picker','direct'),null);
  config.DEMO_MODE=false;loc.origin='https://example.test';assert.equal(beginScreen('student','picker','direct'),null);
  loc.origin='https://tranhoangduc90.github.io';
  const id='5703671d-f7d3-42ad-bf71-bd56e170cc20';
  const trace=beginScreen('student','picker','journey',true);
  trace.request();trace.response({status:200,headers:new Headers({'Server-Timing':'progress_request;desc="'+id+'"','Content-Length':'123'})});
  trace.ready();trace.cancel();
  const retry=beginScreen('teacher','dashboard','retry');
  retry.retry();retry.request();retry.fail(new Error('SECRET'),true);
  win.dispatchEvent(new Event('pagehide'));assert.equal(out.length,1);
  const [url,opt]=out[0];assert.equal(url,config.API_BASE_URL+'/api/learning/screen-timings');
  assert.equal(opt.credentials,'omit');assert.equal(opt.referrerPolicy,'no-referrer');
  assert.ok(!opt.body.includes('SECRET'));const events=JSON.parse(opt.body);
  assert.equal(events.length,2);assert.equal(events[0].correlation,id);assert.equal(events[0].bytes,123);
  assert.equal(events[0].outcome,'ready');assert.equal(events[1].outcome,'timeout');assert.equal(events[1].retries,1);
});
