// Numeric durations, coarse categories and random keys only. No URLs or form content.
const endpoint='https://ducizone.ddns.net/mapping-api';
const queue=[],active=new Set();
let timer,installed=false,urgent=false;
const age=start=>Math.max(0,Math.min(86400000,Math.round(performance.now()-start)));
// A rollback can leave this page running against a server accepting only the first schema.
function legacyRow({role,screen,source,version,requests,bytes,retries,status,correlation,elapsedMs,outcome}){
  if(!screen||screen.endsWith('_ack'))return null;
  return {role,screen,source,version,requests,bytes,retries,status,correlation,elapsedMs,outcome};
}
function flush(){
  clearTimeout(timer);
  timer=undefined;
  urgent=false;
  while(queue.length){
    const batch=[];
    // ASCII keys and enums only. Stay under the existing 6 KiB and 12 event limits.
    let bytes=2;
    while(queue.length&&batch.length<12){
      const {event,when}=queue[0];
      const row=window.PROGRESS_LOG_RELEASE?.metricsVersion===1?legacyRow(event):
        event.action?{...event,sentAfterMs:age(when)}:event;
      if(!row){queue.shift();continue;}
      const size=JSON.stringify(row).length+1;
      if(batch.length&&bytes+size>6000)break;
      bytes+=size;batch.push(row);queue.shift();
    }
    if(!batch.length)continue;
    try{
      void fetch(endpoint+'/api/learning/screen-timings',{
        method:'POST',credentials:'omit',cache:'no-store',referrerPolicy:'no-referrer',
        headers:{'Content-Type':'text/plain'},body:JSON.stringify(batch),keepalive:true
      }).catch(()=>{});
    }catch{/* Diagnostics cannot interrupt the page. */}
  }
}
function enqueue(event,steps,when){
  for(const row of steps||[])queue.push({event:{...row},when});
  queue.push({event,when});
  if(queue.length>=10||document.hidden)flush();
  else if(!timer||!urgent&&event.source!=='background'){
    clearTimeout(timer);
    urgent=event.source!=='background';
    timer=setTimeout(flush,urgent?3000:30000);
  }
}
// A preloaded API response can precede the view code. Do not count that gap as rendering.
function captureStartup(event,meter,version){
  event.controllerMs=meter.at();
  try{
    const navigation=performance.getEntriesByType('navigation')?.[0];
    if(navigation?.responseEnd>0)event.documentMs=Math.min(86400000,Math.round(navigation.responseEnd));
    const resources=performance.getEntriesByType('resource').filter(item=>item.name.includes('/progress-log/releases/'+version+'/'));
    if(resources.length){
      event.assets=Math.min(10000,resources.length);
      event.transferred=Math.min(1000000000,resources.reduce((sum,item)=>sum+(item.transferSize||0),0));
      event.cached=Math.min(10000,resources.filter(item=>item.transferSize===0&&item.decodedBodySize>0).length);
    }
  }catch{/* Do not infer a cache hit or zero network time from a missing entry. */}
}
export function entrySource(){
  if(new URLSearchParams(location.hash.slice(1)).has('student'))return 'journey';
  return performance.getEntriesByType?.('navigation')?.[0]?.type==='reload'?'reload':'direct';
}
export function beginScreen(role,screen,source,fromNavigation=false){
  const release=window.PROGRESS_LOG_RELEASE,version=release?.version,config=window.PROGRESS_LOG_CONFIG;
  if(location.origin!=='https://tranhoangduc90.github.io'||!/^([a-f0-9]{16})$/u.test(version||'')||
     config?.DEMO_MODE||config?.API_BASE_URL!==endpoint)return null;
  if(!installed){
    installed=true;
    window.addEventListener('pagehide',()=>{for(const end of active)end();flush();});
    document.addEventListener('visibilitychange',()=>{if(document.hidden)flush();});
  }
  const started=fromNavigation?0:performance.now();
  const meter=fromNavigation&&release.opening?.screen===screen?release.opening.meter:release.measure?.(started);
  if(fromNavigation)delete release.opening;
  const event={role,screen,source,version,requests:0,bytes:0,retries:0};
  if(meter){
    event.action=meter.action;
    event.entry=role==='student'?entrySource():'teacher';
    event.hiddenStart=!!document.hidden;
    if(fromNavigation)captureStartup(event,meter,version);
  }
  let closed=false,sent=false,frameTimer;
  function send(outcome,paint){
    if(sent)return;
    sent=true;
    active.delete(leave);
    clearTimeout(frameTimer);
    const elapsedMs=age(started);
    if(meter){
      event.paint=paint;
      event.hiddenEnd=!!document.hidden;
      if(event.interactiveMs!==undefined)event.frameMs=Math.max(0,elapsedMs-event.interactiveMs);
    }
    enqueue({...event,elapsedMs,outcome},meter?.steps,started);
  }
  function leave(){
    if(closed)return send('ready','unavailable');
    closed=true;
    if(meter)event.reason='pagehide';
    send('cancelled','unavailable');
  }
  active.add(leave);
  function finish(outcome,reason){
    if(closed)return;
    closed=true;
    if(meter){
      if(reason)event.reason=reason;
      if(outcome==='ready'){
        event.interactiveMs=meter.at();
        const last=meter.steps.at(-1);
        if(last?.endMs!==undefined)event.applyMs=Math.max(0,event.interactiveMs-Math.max(last.endMs,event.controllerMs||0));
      }
    }
    if(outcome==='ready'&&screen!=='status'&&!screen.endsWith('_ack')&&!document.hidden&&typeof requestAnimationFrame==='function'){
      frameTimer=setTimeout(()=>send(outcome,'unavailable'),250);
      // Bracket a rendering opportunity. A timeout or a hidden page is not a measured paint.
      requestAnimationFrame(()=>requestAnimationFrame(()=>send(outcome,document.hidden?'unavailable':'frame')));
    }else send(outcome,'unavailable');
  }
  return {
    request(path){if(!closed){event.requests++;if(path)return meter?.begin();}},
    response(response){
      if(closed)return;
      event.status=response.status;
      event.bytes+=Number(response.headers?.get('content-length'))||0;
      const id=/progress_request;desc="([a-f0-9-]{36})"/iu.exec(response.headers?.get('server-timing')||'')?.[1];
      if(id)event.correlation=id;
    },
    sessionWait(start){if(meter&&!closed)event.sessionWaitMs=age(start);},
    board(mode,revision){
      if(!meter||closed)return;
      event.mode=mode;
      if(/^\d{1,18}$/u.test(String(revision)))event.revision=String(revision);
    },
    retry(){if(!closed)event.retries++;},
    ready(){finish('ready');},
    cancel(reason='superseded'){finish('cancelled',reason);},
    fail(error,timeout=false){
      const timedOut=timeout||error?.name==='TimeoutError'||error?.code==='READ_TIMEOUT';
      const cancelled=error?.name==='AbortError'||error?.code==='READ_ABORTED';
      const cause=globalThis.navigator?.onLine===false?'offline':document.hidden?'hidden':
        error?.status?'http':'failure';
      finish(timedOut?'timeout':cancelled?'cancelled':'failed',timedOut?'deadline':cancelled?'abort':cause);
    }
  };
}
