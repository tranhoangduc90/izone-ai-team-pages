// Share in-flight reads only. Cancellation belongs to each caller; no stale result cache.
export function createReadCoordinator(){
 const pending=new Map();
 return function read(key,load,{signal}={}){
  if(signal?.aborted)return Promise.reject(signal.reason||new DOMException('Aborted','AbortError'));
  let task=pending.get(key);
  if(!task){const controller=new AbortController();task={controller,users:0};pending.set(key,task);
   task.promise=Promise.resolve().then(()=>load(controller.signal)).finally(()=>{if(pending.get(key)===task)pending.delete(key);});}
  task.users++;
  return new Promise((resolve,reject)=>{let done=false;
   const finish=(fn,value)=>{if(done)return;done=true;signal?.removeEventListener('abort',abort);task.users--;if(!task.users&&pending.get(key)===task){pending.delete(key);task.controller.abort();}fn(value);};
   const abort=()=>finish(reject,signal.reason||new DOMException('Aborted','AbortError'));
   signal?.addEventListener('abort',abort,{once:true});task.promise.then(value=>finish(resolve,value),error=>finish(reject,error));
  });
 };
}

// Only a missing endpoint selects the legacy path. Denied and expired reads stay denied.
export function unsupportedRead(error){
  return [404,405].includes(error?.status)&&['USE_FULL_READ','REQUEST_FAILED','NOT_FOUND',undefined].includes(error.code);
}
export async function assignmentStatus(request,{publicToken,studentRef,verifyPortalSchedule=false},signal){
  const body={publicToken,...(verifyPortalSchedule?{verifyPortalSchedule:true}:{})};
  try{
    return await request('/assignments/status',{body:{...body,...(studentRef?{studentRef}:{})},signal});
  }catch(error){
    if(!unsupportedRead(error))throw error;
    return request('/assignments/open',{body,signal});
  }
}

// Schedule successful reads from their own start. A slow shared response must not
// synchronize a whole class. Leave a quiet half-period even after a long stall.
function nextReadDelay(period,elapsed){
  return Math.ceil(Math.max(period/2,period-Math.max(0,elapsed)));
}

// One active read per surface. A hidden tab never pauses a draft save.
export function visibleRefresh(period,read,{visible=()=>true}={}){
  const clock=()=>globalThis.performance?.now?.()??Date.now();
  let timer,running=false,again=false,stopped=false,failures=0;
  function arm(delay){
    clearTimeout(timer);
    if(!stopped&&!document.hidden)timer=setTimeout(()=>void tick('background'),delay);
  }
  async function tick(source){
    clearTimeout(timer);
    if(stopped||document.hidden)return;
    if(running){again=true;return;}
    running=true;
    const started=clock();
    try{
      if(visible())failures=await read(source)===false?Math.min(failures+1,3):0;
    }catch{failures=Math.min(failures+1,3);}
    finally{
      running=false;
      const catchUp=again;
      again=false;
      if(catchUp&&!stopped&&!document.hidden)void tick('resume');
      else{
        // Keep the first retry on its normal cadence. A visible/online event always bypasses this timer.
        if(failures>=2){
          const backoff=Math.min(60000,period*2**(failures-1));
          arm(Math.ceil(Math.min(60000,backoff*(.9+Math.random()*.2))));
        }else if(failures===1)arm(period);
        else if(source==='resume')arm(Math.ceil(period*(.9+Math.random()*.2)));
        else arm(nextReadDelay(period,clock()-started));
      }
    }
  }
  const resume=()=>{if(document.hidden)clearTimeout(timer);else void tick('resume');};
  document.addEventListener('visibilitychange',resume);
  window.addEventListener('online',resume);
  arm(Math.floor(period*(0.5+0.5*Math.random())));
  return ()=>{stopped=true;clearTimeout(timer);document.removeEventListener('visibilitychange',resume);window.removeEventListener('online',resume);};
}

// An opaque version is useful only alongside the verified snapshot it describes.
// No data is retained here. The caller owns and invalidates its class/person binding.
export async function readJourney(request,body,previous,signal){
  const full=async()=> (await request('/student/course-journey',{body,signal})).journey;
  if(!previous?.version||previous.skillStatus||previous.commentsStatus||
    body.studentRef&&body.studentRef!==previous.student?.studentRef||
    body.includeSkills&&!Array.isArray(previous.skillForms))return full();
  const {version,skillsVersion,dataVersion,commentsVersion}=previous;
  let next;
  try{
    next=await request('/student/course-status',{body:{...body,version,skillsVersion:skillsVersion||undefined,
      dataVersion,commentsVersion},signal});
  }catch(error){if(unsupportedRead(error))return full();throw error;}
  if(next.unchanged&&next.version===version)return previous;
  if(next.comments&&next.version&&next.commentsVersion){
    if(next.studentRef!==previous.student.studentRef||String(next.classId)!==String(previous.class.classId))
      throw Error('Nhận xét không khớp lớp hoặc học viên.');
    const notes=new Map(next.comments.map(note=>[note.sessionNumber,note]));
    return {...previous,version:next.version,commentsVersion:next.commentsVersion,
      sessions:previous.sessions.map(session=>({...session,sessionComment:notes.get(session.sessionNumber)||null}))};
  }
  const journey=next.journey;
  if(!journey?.version)return full();
  if(journey.student?.studentRef!==previous.student.studentRef||String(journey.class?.classId)!==String(previous.class.classId))
    throw Error('Hành trình không khớp lớp hoặc học viên.');
  if(!journey.skillForms&&skillsVersion&&journey.skillsVersion===skillsVersion)
    return {...journey,skillForms:previous.skillForms};
  return journey;
}
