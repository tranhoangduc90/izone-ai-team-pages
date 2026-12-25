// Runs before application scripts in immutable release pages.
const script=document.currentScript;
const match=new URL(script.src||script.dataset.releaseSource,location.origin).pathname.match(/^(.*\/progress-log)\/releases\/([a-f0-9]{16})\/progress-log\//);
if(match){
 const canonical=match[1]+'/'+location.pathname.split('/').at(-1);
 window.PROGRESS_LOG_RELEASE={version:match[2],root:match[1]+'/',entry:location.pathname.split('/').at(-1)};
 const worksheet=['index.html','thuy.html'].includes(window.PROGRESS_LOG_RELEASE.entry);
 if(worksheet){
  const appPath=new URL('/izone-ai-team-pages/progress-log/releases/145e7ced06610ba8/progress-log/app.js',new URL(script.src||script.dataset.releaseSource,location.origin)).pathname;
  function reportStartupFailure(event){
   const target=event.target;
   if(target?.tagName!=='SCRIPT'||target.type!=='module'||new URL(target.src).pathname!==appPath)return;
   window.removeEventListener('error',reportStartupFailure,true);
   const showRetry=()=>{
    const notice=document.getElementById('notice');
    if(!notice||!document.body.classList.contains('progress-starting'))return;
    const retry=document.createElement('a');
    retry.textContent='Tải lại Phiếu';
    retry.href=canonical+location.search+location.hash;
    retry.addEventListener('click',event=>{
     if(retry.href!==location.href)return;
     event.preventDefault();
     location.reload();
    });
    notice.textContent='Chưa tải được giao diện Phiếu. Kiểm tra kết nối rồi thử lại.';
    notice.after(retry);
   };
   if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',showRetry,{once:true});
   else showRetry();
  }
  window.addEventListener('error',reportStartupFailure,true);
 }
 const params=new URLSearchParams(location.hash.slice(1));
 const publicToken=params.get('assignment');
 const api=window.PROGRESS_LOG_CONFIG?.API_BASE_URL;
 if(location.origin==='https://tranhoangduc90.github.io'&&!window.PROGRESS_LOG_CONFIG?.DEMO_MODE&&
    api==='https://ducizone.ddns.net/mapping-api')window.PROGRESS_LOG_RELEASE.measure=createProgressMeasurement;
 function beginOpening(screen){
  const meter=window.PROGRESS_LOG_RELEASE.measure?.(0);
  if(!meter)return null;
  window.PROGRESS_LOG_RELEASE.opening={meter,screen};
  return meter.begin();
 }
 // POST responses carry Cache-Control: no-store. Default fetch mode reuses the browser preflight only.
 if(api&&window.PROGRESS_LOG_RELEASE.entry==='journey.html'){
  const accessToken=params.get('access');
  if(/^[A-Za-z0-9_-]{32,200}$/.test(accessToken||'')){
   const call=beginOpening('journey');
   const request=(call?.send??fetch)(api+'/api/learning/student/course-journey',{
    method:'POST',headers:{'Content-Type':'application/json'},
    body:JSON.stringify({accessToken,includeSkills:true}),
    cache:'default',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(15000)
   }).then(async response=>({ok:response.ok,status:response.status,headers:response.headers,payload:await (call?call.json(response):response.json())}))
    .catch(()=>null);
   window.progressLogJourneyRead=token=>token===accessToken?request:null;
  }
 }
 if(api&&worksheet&&
    /^[0-9a-f]{8}-[0-9a-f-]{27}$/i.test(publicToken||'')){
  const call=beginOpening('picker');
  const request=(call?.send??fetch)(api+'/api/learning/assignments/open',{
   method:'POST',headers:{'Content-Type':'application/json'},
   body:JSON.stringify({publicToken}),cache:'default',referrerPolicy:'no-referrer',
   signal:AbortSignal.timeout(5000)
  }).then(async response=>({status:response.status,ok:response.ok,headers:response.headers,payload:await (call?call.json(response):response.json())})).catch(()=>null);
  window.progressLogOpeningRead={publicToken,request};
 }
 try{history.replaceState(history.state,'',canonical+location.search+location.hash);}catch{/* History failure must not stop the lesson. */}
}

// Start before the first speculative POST. Only random, per-action keys leave this page.
// A timing read never replays an application request, even on an older browser.
function createProgressMeasurement(started) {
 const token=()=>Array.from(crypto.getRandomValues(new Uint8Array(12)),b=>b.toString(16).padStart(2,'0')).join('');
 let action;
 try{action=token();}catch{return null;}
 const clamp=ms=>Math.max(0,Math.min(86400000,Math.round(ms)));
 const at=()=>clamp(performance.now()-started);
 const steps=[];
 function begin(){
  let key;
  try{key=token();}catch{return null;}
  const sequence=steps.length+1;
  if(sequence>999)return null;
  const step={kind:'request',action,sequence,key,waitMs:at(),stage:'start',network:'unavailable',hidden:!!document.hidden};
  steps.push(step);
  let sent,headers,signal;
  function failure(error){
   step.problem=signal?.reason?.name==='TimeoutError'||error?.name==='TimeoutError'?'timeout':
     signal?.aborted||error?.name==='AbortError'?'abort':globalThis.navigator?.onLine===false?'offline':
     error?.name==='SyntaxError'?'invalid':'failed';
   step.endMs=at();
  }
  async function send(input,options){
   let init=options;
   try{
    signal=options?.signal;
    const headers=new Headers(options?.headers);
    // Safelisted media range, under 128 bytes. No extra header or URL parameter.
    headers.set('Accept','application/json,application/x-pl-'+action+'.'+sequence+'.'+key);
    init={...options,headers};
   }catch{/* Keep the unmodified transport if header creation is unavailable. */}
   sent=performance.now();
   try{
    const response=await fetch(input,init);
    headers=performance.now();
    step.status=response.status;
    step.headerMs=clamp(headers-sent);
    step.stage='headers';
    try{
     const value=response.headers?.get('server-timing')||'';
     const id=/progress_request;desc="([a-f0-9-]{36})"/iu.exec(value)?.[1];
     if(id){
      step.correlation=id;
      window.PROGRESS_LOG_RELEASE.metricsVersion=value.includes('progress_metrics_v2')?2:1;
     }
     const duration=/progress_log;dur=(\d+)/u.exec(value)?.[1];
     if(duration)step.apiMs=clamp(Number(duration));
    }catch{/* Opaque responses have no visible timing. */}
    return response;
   }catch(error){failure(error);throw error;}
  }
  async function json(response){
   try{
    const text=await response.text();
    const received=performance.now();
    step.bodyMs=clamp(received-headers);
    step.stage='body';
    const data=JSON.parse(text);
    step.parseMs=clamp(performance.now()-received);
    step.stage='parsed';
    step.endMs=at();
    return data;
   }catch(error){failure(error);throw error;}
   finally{
    // Match by the opaque server identifier, never by pathname or another tab's wall time.
    if(step.correlation)try{
     const resource=performance.getEntriesByType('resource').find(item=>
      item.serverTiming?.some(t=>t.name==='progress_request'&&t.description===step.correlation));
     if(resource?.requestStart>0&&resource.responseStart>0){
      step.network='observed';
      step.preRequestMs=clamp(resource.requestStart-resource.startTime);
      step.dnsMs=clamp(resource.domainLookupEnd-resource.domainLookupStart);
      step.connectMs=clamp(resource.connectEnd-resource.connectStart);
      step.ttfbMs=clamp(resource.responseStart-resource.requestStart);
      step.downloadMs=clamp(resource.responseEnd-resource.responseStart);
     }
    }catch{/* A zero duration must not stand for missing cross-origin timing. */}
   }
  }
  return {send,json};
 }
 return {action,steps,begin,at};
}
