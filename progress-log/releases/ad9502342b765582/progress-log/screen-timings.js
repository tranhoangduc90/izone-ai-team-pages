// Keep just numeric measurements and an opaque server request ID. Never record
// a URL, a request body, a user identifier or an arbitrary exception string.
const endpoint='https://ducizone.ddns.net/mapping-api';
const queue=[];
let timer,installed=false;
function flush(){
  clearTimeout(timer);
  timer=undefined;
  if(!queue.length)return;
  const body=JSON.stringify(queue.splice(0,12));
  try{
    void fetch(endpoint+'/api/learning/screen-timings',{
      method:'POST',credentials:'omit',cache:'no-store',referrerPolicy:'no-referrer',
      headers:{'Content-Type':'text/plain'},body,keepalive:true
    }).catch(()=>{});
  }catch{/* Diagnostics cannot interrupt the page. */}
}
function enqueue(event){
  queue.push(event);
  if(queue.length>=10||document.hidden)flush();
  else timer??=setTimeout(flush,event.source==='background'?30000:3000);
}
export function entrySource(){
  if(new URLSearchParams(location.hash.slice(1)).has('student'))return 'journey';
  return performance.getEntriesByType?.('navigation')?.[0]?.type==='reload'?'reload':'direct';
}
export function beginScreen(role,screen,source,fromNavigation=false){
  const version=window.PROGRESS_LOG_RELEASE?.version,config=window.PROGRESS_LOG_CONFIG;
  if(location.origin!=='https://tranhoangduc90.github.io'||!/^([a-f0-9]{16})$/u.test(version||'')||
     config?.DEMO_MODE||config?.API_BASE_URL!==endpoint)return null;
  if(!installed){
    installed=true;
    window.addEventListener('pagehide',flush);
    document.addEventListener('visibilitychange',()=>{if(document.hidden)flush();});
  }
  const started=fromNavigation?0:performance.now();
  const event={role,screen,source,version,requests:0,bytes:0,retries:0};
  let closed=false;
  function finish(outcome){
    if(closed)return;
    closed=true;
    let sent=false;
    function send(){
      if(sent)return;
      sent=true;
      const elapsedMs=Math.min(86400000,Math.round(performance.now()-started));
      enqueue({...event,elapsedMs,outcome});
    }
    if(outcome==='ready'&&screen!=='status'&&!document.hidden&&typeof requestAnimationFrame==='function'){
      const timeout=setTimeout(send,250);
      requestAnimationFrame(()=>{clearTimeout(timeout);send();});
    }else send();
  }
  return {
    request(){if(!closed)event.requests++;},
    response(response){
      if(closed)return;
      event.status=response.status;
      event.bytes+=Number(response.headers?.get('content-length'))||0;
      const id=/progress_request;desc="([a-f0-9-]{36})"/iu.exec(response.headers?.get('server-timing')||'')?.[1];
      if(id)event.correlation=id;
    },
    retry(){if(!closed)event.retries++;},
    ready(){finish('ready');},
    cancel(){finish('cancelled');},
    fail(error,timeout=false){
      finish(timeout||error?.name==='TimeoutError'?'timeout':error?.name==='AbortError'?'cancelled':'failed');
    }
  };
}
