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

test('Lỗi lặp giãn nhịp, khi có mạng đọc ngay, không đè, thành công trả lại nhịp thường',async()=>{
  const src=await readFile(new URL('../progress-log/read-coordinator.js',import.meta.url),'utf8');
  const win=new EventTarget(),doc=new EventTarget(),tasks=new Map(),calls=[];
  let seq=0;
  const refresh=vm.runInNewContext(src.replaceAll('export ','')+'\nvisibleRefresh',{
    window:win,document:doc,Math:{...Object.fromEntries(['min','ceil','floor'].map(k=>[k,Math[k]])),random:()=>0.5},
    setTimeout:(fn,ms)=>{tasks.set(++seq,{fn,ms});return seq;},clearTimeout:id=>tasks.delete(id)
  });
  const stop=refresh(15000,source=>{calls.push(source);return calls.length>2;});
  const tick=async()=>{
    assert.equal(tasks.size,1);
    const [id,task]=[...tasks][0];tasks.delete(id);task.fn();
    await new Promise(done=>setImmediate(done));
    return [...tasks.values()][0]?.ms;
  };
  assert.equal(await tick(),15000);
  assert.equal(await tick(),30000);
  doc.hidden=true;doc.dispatchEvent(new Event('visibilitychange'));
  win.dispatchEvent(new Event('online'));assert.equal(tasks.size,0);
  doc.hidden=false;win.dispatchEvent(new Event('online'));await new Promise(done=>setImmediate(done));
  assert.deepEqual(calls,['background','background','resume']);assert.equal([...tasks.values()][0].ms,15000);
  stop();win.dispatchEvent(new Event('online'));assert.equal(tasks.size,0);
});
test('Đo trước khi gửi, dùng lại mã thao tác, có thể truy lỗi khi chưa có header, lô tối đa 6 KiB',async()=>{
  const [runtime,screen]=await Promise.all(['release-runtime.js','screen-timings.js'].map(file=>
    readFile(new URL('../progress-log/'+file,import.meta.url),'utf8')));
  const origin='https://tranhoangduc90.github.io',api='https://ducizone.ddns.net/mapping-api';
  const win=new EventTarget(),doc=new EventTarget(),logs=[],sent=[];
  const version='0123456789abcdef',correlation='491d47a9-4f39-405b-b7ff-598898ee681a';
  const loc={origin,pathname:'/progress-log/teacher.html',search:'',hash:''};
  doc.currentScript={src:origin+'/progress-log/releases/'+version+'/progress-log/release-runtime.js'};
  win.PROGRESS_LOG_CONFIG={API_BASE_URL:api};
  let i=0;
  const ctx=vm.createContext({
    window:win,document:doc,location:loc,URL,URLSearchParams,Headers,crypto:globalThis.crypto,setTimeout,clearTimeout,
    history:{replaceState(){}},performance:{now:()=>i++,getEntriesByType:()=>[]},requestAnimationFrame:f=>f(),
    fetch:async(url,options)=>{
      if(url.endsWith('/screen-timings')){logs.push(options);return;}
      sent.push(options);
      if(sent.length===1)throw new TypeError('private-mark');
      return new Response('{"ok":true,"value":"private-mark"}',{headers:{
        'Server-Timing':'progress_log;dur=9, progress_request;desc="'+correlation+'"'+(sent.length<=43?', progress_metrics_v2':'')
      }});
    }
  });
  vm.runInContext(runtime,ctx);
  const begin=vm.runInContext(screen.replaceAll('export function','function')+'\nbeginScreen',ctx);
  const error=begin('teacher','classes','navigation');
  const first=error.request('/private-mark');
  await assert.rejects(first.send(api+'/private-mark'),e=>{error.fail(e);return true;});
  const trace=begin('teacher','statistics','navigation');
  for(let j=0;j<42;j++){
    const call=trace.request('/private-mark');
    const response=await call.send(api+'/private-mark',{headers:{'Content-Type':'application/json'},method:'POST',body:'private-mark'});
    trace.response(response);
    const payload=await call.json(response);assert.ok(payload.ok);
  }
  trace.ready();trace.cancel();win.dispatchEvent(new Event('pagehide'));
  assert.equal(sent.length,43);
  assert.ok(logs.length>=4);
  for(const {body,credentials,referrerPolicy,headers} of logs){
    assert.ok(Buffer.byteLength(body)<6144&&JSON.parse(body).length<=12);
    assert.ok(!body.includes('private-mark')&&!body.includes('http:')&&!body.includes('https:'));
    assert.equal(credentials,'omit');assert.equal(referrerPolicy,'no-referrer');
    assert.equal(headers['Content-Type'],'text/plain');
  }
  const entries=logs.flatMap(log=>JSON.parse(log.body));
  const steps=entries.filter(r=>r.kind==='request'),screens=entries.filter(r=>r.screen);
  assert.equal(steps.length,43);assert.equal(screens.length,2);
  assert.notEqual(screens[0].action,screens[1].action);
  assert.equal(steps[0].stage,'start');assert.equal(steps[0].problem,'failed');
  assert.equal(screens[0].outcome,'failed');assert.equal(screens[1].requests,42);
  assert.equal(new Set(steps.map(x=>x.key)).size,43);
  for(const [index,x] of steps.entries()){
    const accept=sent[index].headers.get('accept');
    assert.equal(accept,'application/json,application/x-pl-'+x.action+'.'+x.sequence+'.'+x.key);
    assert.ok(accept.length<128);assert.ok(x.sentAfterMs>=x.waitMs);
    if(index){
      assert.equal(x.action,screens[1].action);assert.equal(x.sequence,index);
      assert.equal(x.apiMs,9);assert.equal(x.correlation,correlation);
      assert.equal(x.network,'unavailable');assert.ok(!('connectMs' in x));
      assert.equal(sent[index].headers.get('content-type'),'application/json');
      assert.equal(x.stage,'parsed');
    }
  }
  assert.equal(win.PROGRESS_LOG_RELEASE.metricsVersion,2);
  logs.length=0;
  const older=begin('teacher','classes','navigation');
  const read=older.request('/private-mark'),answer=await read.send(api+'/private-mark');
  older.response(answer);await read.json(answer);older.ready();
  begin('student','part_ack','direct').ready();win.dispatchEvent(new Event('pagehide'));
  assert.equal(win.PROGRESS_LOG_RELEASE.metricsVersion,1);
  assert.equal(logs.length,1);
  const legacy=JSON.parse(logs[0].body);assert.equal(legacy.length,1);
  assert.equal(legacy[0].screen,'classes');assert.equal(legacy[0].correlation,correlation);
  assert.ok(!('action' in legacy[0])&&!('paint' in legacy[0]));
});

test('Đọc Hành trình giữ nhịp từng phiên khi nhiều phản hồi cùng về, không chạy bù dồn',async()=>{
  const src=await readFile(new URL('../progress-log/read-coordinator.js',import.meta.url),'utf8');
  const clients=100,slots=Array.from({length:clients},(_,i)=>15000+i*100),pending=[],timers=[],stops=[];
  let now=0;
  for(let i=0;i<clients;i++){
    const doc=new EventTarget(),win=new EventTarget();
    const refresh=vm.runInNewContext(src.replaceAll('export ','')+'\nvisibleRefresh',{
      document:doc,window:win,performance:{now:()=>now},
      Math:Object.assign(Object.create(Math),{random:()=>i/150}),
      setTimeout(fn,delay){timers[i]={fn,due:now+delay};return i+1;},
      clearTimeout(id){if(id!=null)timers[id-1]=undefined;}
    });
    stops.push(refresh(30000,()=>new Promise(done=>pending.push(done))));
  }
  const once=async (round,release)=>{
    for(let i=0;i<clients;i++){
      const t=timers[i];
      assert.ok(Math.abs(t.due-(slots[i]+round*30000))<=1);
      now=t.due;t.fn();
    }
    assert.equal(pending.length,clients);
    now=release;
    for(const done of pending.splice(0))done(true);
    await new Promise(done=>setImmediate(done));
    assert.ok(timers.every(t=>t&&t.due-now>=15000));
  };
  for(let n=0;n<8;n++){
    await once(n,25000+n*30000);
    assert.ok(timers[99].due-timers[0].due>=9899,'các phiên bị dồn vào cùng một nhịp');
  }
  await once(8,300000);
  for(const stop of stops)stop();
  assert.ok(timers.every(t=>!t));
});
