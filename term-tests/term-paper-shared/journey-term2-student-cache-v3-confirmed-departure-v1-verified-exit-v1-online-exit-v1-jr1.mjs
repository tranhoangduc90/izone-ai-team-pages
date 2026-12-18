import {createK67VerifiedExamDeparture} from '../k67-shared/exam-departure-verified-v1.mjs';
import { createOfflineRuntime } from '../k56-offline-shared/runtime-k67-paper-student-cache-v2.mjs';
import { downloadTermAudio } from '../k56-offline-shared/whole-audio.mjs?v=20261107-mini-v1';
import { createListeningEofGate } from '../k67-shared/listening-eof.mjs?v=20261107-v1';

const term1Slug='term-test-1';
const term2Slug='term-test-2';
const journeyProfiles=new Map([
  [term1Slug+'-paper',{version:'term1-k67-paper-journey-v1',dbName:'izone-term1-k67-paper-v1',build:'term1-k67-paper-shell-v1',title:'Term 1 K67 · Phiếu giấy',paper:true,slug:term1Slug}],
  [term2Slug+'-paper',{version:'term2-k67-paper-journey-v1',dbName:'izone-term2-k67-paper-v1',build:'term2-k67-paper-shell-v1',title:'Term 2 K67 · Phiếu giấy',paper:true,slug:term2Slug}]
].map(([slug,profile])=>[slug,{...profile,endpoint:`/api/term-tests/${profile.slug||slug}/${profile.paper?'paper':'cbt'}-journey/`,
  ...createOfflineRuntime({...profile,localPrefix:profile.version+':'})}]));
const primaryWorker='./offline-worker-student-cache-v3-confirmed-departure-v1-verified-exit-v1-online-exit-v1-jr1.js';

function prepareStudentShell(OfflineRuntime,pagesOnly=false) {
  const shell=new OfflineRuntime({});
  if(!pagesOnly) shell.workerPath=primaryWorker;
  return shell.prepareCache();
}

const keyOf = ({classCode,studentRef,examSessionToken,generation}) => [classCode,studentRef,examSessionToken,generation].join(':');
const hex = value => [...new Uint8Array(value)].map(byte=>byte.toString(16).padStart(2,'0')).join('');
const hash = async value => hex(await crypto.subtle.digest('SHA-256', value));
const text = new TextEncoder();
const ordered = answers => Object.fromEntries(Object.entries(answers).sort(([a],[b])=>a.localeCompare(b)));
const id = value => typeof value === 'string' && /^[a-f0-9-]{36}$/i.test(value);
const nameKey = value => String(value||'').normalize('NFC').trim().replace(/\s+/gu,' ').toLocaleLowerCase('vi');

async function miniJourneyRecovery(classCode,mode,slug){
  if(!navigator.locks||!crypto.subtle)return null;
  const {ExamStore,version}=journeyProfiles.get(slug);
  const store=await new ExamStore().open();
  const candidates=[];
  for(const key of await store.keys(classCode+':')){
    if(key.endsWith(':audio'))continue;
    const record=await store.get(key).catch(()=>null);
    const bundle=record?.package;
    if(!record?.ready||!record.activatedAt||bundle?.version!==version||!id(bundle.studentRef)||!id(bundle.examSessionToken)
        ||(mode&&bundle.examMode!==mode)||keyOf({...bundle,classCode})!==key)continue;
    candidates.push({bundle,activatedAt:record.activatedAt});
  }
  if(!candidates.length)return null;
  return studentName=>{
    const matches=candidates.filter(({bundle})=>nameKey(bundle.studentName)===nameKey(studentName));
    if(new Set(matches.map(({bundle})=>bundle.studentRef)).size!==1)return null;
    return matches.sort((a,b)=>b.activatedAt-a.activatedAt)[0].bundle;
  };
}

export function termPaperRecovery(classCode,slug) {return miniJourneyRecovery(classCode,null,slug+'-paper');}

async function findMiniJourney(scope,slug) {
  if (!navigator.locks || !crypto.subtle || !id(scope.examSessionToken) || !id(scope.studentRef)) return null;
  const {ExamStore,version}=journeyProfiles.get(slug);
  const store = await new ExamStore().open();
  const key = keyOf(scope);
  const record = await store.get(key);
  if (!record?.ready || record.package?.version !== version || record.package.examSessionToken !== scope.examSessionToken
      || record.package.studentRef !== scope.studentRef || record.package.generation !== scope.generation) return null;
  return { store,key,record };
}

export async function openTermPaperJourney({slug,classCode,studentRef,mode,request,prepare=false,refreshProgress=false,tabForked=false,expectedSession}) {
  if(!navigator.locks||!navigator.serviceWorker||!globalThis.indexedDB||!crypto.subtle||!classCode||!id(studentRef))return null;
  const profile=slug+'-paper';
  const {ExamStore,OfflineRuntime,version,endpoint}=journeyProfiles.get(profile);
  const store=await new ExamStore().open();
  // The launcher only signals a DEMO reset after the server confirms it.
  let resetMarker='';
  if(classCode==='CODEXDEMO806'){
    try{
      const marker=localStorage.getItem(`izone-demo-reset:student:${classCode}:${studentRef}:${slug}`);
      if(id(marker))resetMarker=':reset:'+marker;
    }catch{}
  }
  const ownerKey=`paper-owner:${classCode}:${studentRef}`+resetMarker;
  const tabKey=version+':tab:'+ownerKey;
  let tabStorage,tabOwner;
  try{tabStorage=window.sessionStorage;tabOwner=tabStorage.getItem(tabKey);}
  catch{tabStorage=null;}
  const key=id(tabOwner)?ownerKey+':'+tabOwner:ownerKey;
  const scope=await navigator.locks.request(version+':'+key,async()=>{
    let owner=await store.get(key);
    if(expectedSession&&owner?.scope?.examSessionToken!==expectedSession)return null;
    if(!refreshProgress&&owner?.result?.studentRef===studentRef)return {officialResult:owner.result};
    if(!refreshProgress&&owner?.scope?.classCode===classCode&&owner.scope.studentRef===studentRef){
      const saved=await store.get(keyOf(owner.scope));
      const bundle=saved?.package;
      if(saved?.ready&&bundle?.version===version&&bundle.studentRef===studentRef
          &&bundle.examSessionToken===owner.scope.examSessionToken&&bundle.generation===owner.scope.generation)return owner.scope;
    }
    if(!prepare||navigator.onLine===false)return null;
    if(!owner){
      let offer;
      try{offer=await request(endpoint+'availability');}catch{return null;}
      if(!offer.enabled)return null;
      try{await prepareStudentShell(OfflineRuntime);}catch{return null;}
      owner={deviceProof:hex(crypto.getRandomValues(new Uint8Array(32)))};
      await store.put(key,owner);
    }
    let bundle;
    try{
      bundle=await request(endpoint+'prepare',{method:'POST',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({classCode,studentRef,deviceProof:owner.deviceProof,examMode:mode,identityConfirmed:true,
          ...(slug===term2Slug?{term2PaperParallelVersion:1}:{})})});
    }catch(error){if(error.status===404||error.code==='OFFLINE_NEW_DISABLED')return null;throw error;}
    if(bundle.resultAttemptToken){
      if(slug!==term2Slug||bundle.version!==version||bundle.studentRef!==studentRef||bundle.examDelivery!=='answer_sheet'
          ||!id(bundle.resultAttemptToken)||!['read_first','lis_first'].includes(bundle.examMode))throw new Error('Kết quả chưa khớp lượt phiếu.');
      await store.put(key,{...owner,result:bundle});
      return {officialResult:bundle};
    }
    if(bundle.version!==version||bundle.studentRef!==studentRef||!id(bundle.attemptToken)||!id(bundle.examSessionToken)
        ||!Number.isSafeInteger(bundle.generation)||!Number.isSafeInteger(bundle.activatedAt)||!Number.isSafeInteger(bundle.serverNow)
        ||!Number.isFinite(bundle.timing?.readingDurationMinutes)||!['read_first','lis_first'].includes(bundle.examMode)
        ||!(/^[a-f0-9]{64}$/.test(bundle.permit))
        ||(bundle.continuationSection&&!['listening','reading'].includes(bundle.continuationSection)))throw new Error('Quyền lưu phiếu chưa khớp lượt.');
    const scope={classCode,studentRef,examSessionToken:bundle.examSessionToken,generation:bundle.generation};
    const saved=await store.get(keyOf(scope));
    if(!saved){
      await store.put(keyOf(scope),{deviceProof:owner.deviceProof,package:bundle,ready:true,
        activatedAt:bundle.activatedAt,clock:{epoch:bundle.serverNow,wall:Date.now()},sections:{},drafts:{},revisions:{},pending:[],receipts:{}});
    }else if(bundle.continuationSection&&saved.package.continuationSection!==bundle.continuationSection){
      if(saved.activatedAt!==bundle.activatedAt||saved.deviceProof!==owner.deviceProof||Object.keys(saved.receipts).length
          ||saved.pending.some(item=>item.section!==bundle.continuationSection||item.previousOperationId!==null)){
        throw new Error('Tiến độ mới chưa khớp phần đã lưu trên máy. Hãy tải bản bài làm để đối soát.');
      }
      saved.package=bundle;
      delete saved.review;
      delete saved.officialConflict;
      await store.put(keyOf(scope),saved);
    }
    await store.put(key,{deviceProof:owner.deviceProof,scope});
    return scope;
  });
  if(!scope)return null;
  if(refreshProgress)return {prepared:true};
  if(scope.officialResult)return scope;
  try{
    return await openMiniJourney({scope,request,slug:profile,existing:{store}});
  }catch(error){
    if(error.code!=='PAPER_TAB_SCOPE_BUSY'||slug!==term2Slug||!tabStorage||tabForked||navigator.onLine===false)throw error;
    const availability=await request(endpoint+'availability').catch(()=>null);
    if(availability?.parallelEntryAvailable!==true)throw error;
    tabStorage.setItem(tabKey,crypto.randomUUID());
    try{
      const opened=await openTermPaperJourney({slug,classCode,studentRef,mode,request,prepare:true,tabForked:true});
      if(opened)return opened;
      throw error;
    }catch(error){
      if(tabOwner)tabStorage.setItem(tabKey,tabOwner);else tabStorage.removeItem(tabKey);
      throw error;
    }
  }
}

async function openMiniJourney({scope,request,existing,prepare=false,slug,pagesOnly=false}) {
  if (!navigator.locks || !crypto.subtle || !id(scope.examSessionToken) || !id(scope.studentRef)) return null;
  const {ExamStore,OfflineRuntime,version,endpoint,title,writing,paper}=journeyProfiles.get(slug);
  const store = existing?.store || await new ExamStore().open();
  const key = keyOf(scope);
  const release = await new Promise((resolve,reject)=>{
    navigator.locks.request(version+':'+key,{ifAvailable:true},lock=>{
      if(!lock){resolve(null);return;}
      return new Promise(done=>resolve(done));
    }).catch(reject);
  });
  if(!release)throw Object.assign(new Error('Phiếu đang mở ở tab khác. Hãy thử mở lại khi có mạng.'),{code:'PAPER_TAB_SCOPE_BUSY'});
  let record;
  const changed = new EventTarget();
  let busy=false, retryAt=0, message='', stopped=false, timer;
  let playing=null,journal,savingOperation=false;
  const owner = {examSessionToken:scope.examSessionToken,generation:scope.generation};
  const save = () => store.put(key,record);
  const notify = value=>{if(value!==message){message=value;changed.dispatchEvent(new Event('change'));}};
  const order = () => {
    if(record.package.continuationSection)return [record.package.continuationSection];
    const sections=record.package.examMode==='read_first'?['reading','listening']:['listening','reading'];
    if(writing)sections.push('writing');
    return sections;
  };
  const next = () => order().find(section=>!record.sections[section]?.operationId)||'result';
  const observePaperSubmission=()=>record.package?.submissionRecoveryVersion===1||record.package?.term2ParallelEntry===true;
  function drainDiagnostics(){
    if(!journal?.recordK67Submission||!record.submissionDiagnostics?.length)return;
    try{
      let changed=false;
      if(record.submissionDiagnosticsLost&&journal.recordK67Submission(owner,'sequence_gap',{
        cause:'submission_diagnostic_budget',lostCount:record.submissionDiagnosticsLost
      })){
        delete record.submissionDiagnosticsLost;
        changed=true;
      }
      while(record.submissionDiagnostics.length){
        const {type,data}=record.submissionDiagnostics[0];
        if(!journal.recordK67Submission(owner,type,data))break;
        record.submissionDiagnostics.shift();changed=true;
      }
      if(changed)void persist().catch(()=>{});
    }catch{}
  }
  function diagnostic(type,data){
    try{
      if(!observePaperSubmission())return;
      const queue=record.submissionDiagnostics||=[];
      if(queue.length>=64){queue.shift();record.submissionDiagnosticsLost=(record.submissionDiagnosticsLost||0)+1;}
      queue.push(JSON.parse(JSON.stringify({type,data})));
      void persist().catch(()=>{});
      drainDiagnostics();
    }catch{}
  }
  function observeSubmission(action,payload,via,receipt){
    diagnostic('state_observed',{cause:'k67_offline_journey',checkpointState:{
      action,submissionObservationVersion:1,section:payload.section,operationId:payload.operationId,
      revision:payload.revision,startedAtMs:payload.startedAt,capturedAtMs:payload.capturedAt,
      deadlineAtMs:record.sections[payload.section]?.deadline,automatic:payload.automatic,delivery:'paper',
      answeredCount:Object.values(payload.answers).filter(Boolean).length,via,
      ...(receipt?{payloadHash:receipt.payloadHash,...(receipt.receiptId?{receiptId:receipt.receiptId}:{})}:{})
    }});
  }
  async function send(path,body,permit=record?.package?.permit){
    const options={method:'POST',headers:{'Content-Type':'application/json',...(permit?{'x-term2-permit':permit}:{})},
      body:JSON.stringify({...owner,deviceProof:record.deviceProof,...body})};
    let trace,began;
    if(observePaperSubmission()&&body.operationId){
      try{
        const requestId=crypto.randomUUID();
        options.headers['x-exam-journal-request-id']=requestId;
        began=performance.now();
        trace={requestId,route:endpoint+path,method:options.method,
          checkpointState:{operationId:body.operationId,phase:path==='status'?'readback':'send'}};
        diagnostic('request_started',trace);
      }catch{}
    }
    try{
      const result=await request(endpoint+path,options);
      if(trace)diagnostic('request_finished',{...trace,status:200,durationMs:performance.now()-began});
      return result;
    }catch(error){
      if(trace)diagnostic('request_failed',{...trace,durationMs:performance.now()-began,
        ...Number.isInteger(error?.status)&&{status:error.status},
        .../^[A-Z0-9_]{1,80}$/.test(error?.code||'')&&{errorCode:error.code}});
      throw error;
    }
  }
  async function close(){
    if(stopped)return;
    stopped=true;clearInterval(timer);window.removeEventListener('online',flush);
    if(playing)await playing.checkpoint().catch(()=>{});
    playing?.stop();release();
  }

  try {
    record=await store.get(key);
    if (!record?.ready) {
      if(!prepare || navigator.onLine===false){await close();return null;}
      record ||= {deviceProof:hex(crypto.getRandomValues(new Uint8Array(32))),sections:{},drafts:{},revisions:{},pending:[],receipts:{}};
      await save();
      let value;
      try {value=await send('prepare',{classCode:scope.classCode,studentRef:scope.studentRef},null);}
      catch(error){if(error.status===404||error.code==='OFFLINE_NEW_DISABLED'){await close();return null;}throw error;}
      if(value.version!==version||value.examSessionToken!==scope.examSessionToken||value.studentRef!==scope.studentRef
          ||value.generation!==scope.generation||!id(value.attemptToken)||value.activatedAt!==null)throw new Error('Bản đề chưa khớp lượt được cấp.');
      const {audioDownload,...bundle}=value;
      const manifest=bundle.audioManifest;
      const refresh=writing&&!pagesOnly?async()=>{
        let renewed;
        try{renewed=await send('prepare',{classCode:scope.classCode,studentRef:scope.studentRef},null);}
        catch(error){if(!error.status||error.status>=500)error.audioRefreshUnavailable=true;throw error;}
        if(renewed.version!==version||renewed.examSessionToken!==scope.examSessionToken||renewed.generation!==scope.generation
            ||renewed.studentRef!==scope.studentRef||renewed.audioManifest?.sha256!==manifest.sha256){
          throw Object.assign(new Error('Quyền tải audio đã thay đổi.'),{status:403});
        }
        return {manifest:renewed.audioManifest,download:renewed.audioDownload};
      }:undefined;
      const blob=await downloadTermAudio(slug,{pagesUrl:manifest.url,sha256:manifest.sha256,bytes:manifest.byteLength},
        {audioDownload:pagesOnly?undefined:audioDownload,refresh});
      await store.put(key+':audio',{blob});
      const stored=await store.get(key+':audio');
      if (!(stored?.blob instanceof Blob) || stored.blob.size!==manifest.byteLength || await hash(await stored.blob.arrayBuffer())!==manifest.sha256) {
        throw new Error('Không đọc lại được audio trên thiết bị.');
      }
      await prepareStudentShell(OfflineRuntime,pagesOnly);
      record.package=bundle;record.ready=true;
      await save();
    }else if(!pagesOnly&&navigator.onLine!==false
        &&!navigator.serviceWorker?.controller?.scriptURL.includes('/offline-worker-student-cache-v2.js?')){
      // A verified paper attempt can continue while the new cache installs.
      void prepareStudentShell(OfflineRuntime).catch(()=>{});
    }else if(pagesOnly&&navigator.onLine!==false&&!navigator.serviceWorker?.controller){
      // A native attempt already prepared from the primary link can also enter from the rescue link.
      // Keep the verified attempt accessible even if this route's secondary shell cannot be installed now.
      await prepareStudentShell(OfflineRuntime,pagesOnly).catch(()=>{});
    }
    window.addEventListener('online',flush);
    timer=setInterval(flush,5_000);
  } catch(error){await close();throw error;}

  let mono=performance.now();
  let epoch=record.clock?.epoch??record.package.serverNow;
  if(record.clock){
    const passed=Date.now()-record.clock.wall;
    if(passed<0||passed>72*60*60*1_000)record.clockInvalid=true;
    else epoch+=passed;
  }
  const now = () => Math.floor(epoch+Math.max(0,performance.now()-mono));
  const persist = () => {record.clock={epoch:now(),wall:Date.now()};return save();};

  function view(){
    const p=record.package;
    const l=record.sections.listening,r=record.sections.reading,w=record.sections.writing;
    const listeningSubmitted=Boolean(l?.operationId||p.continuationSection==='reading');
    const readingSubmitted=Boolean(r?.operationId||p.continuationSection==='listening');
    return {ok:true,studentName:p.studentName,...(paper?{className:p.className,examDelivery:'answer_sheet'}:{}),
      examSessionToken:p.examSessionToken,attemptToken:p.attemptToken,generation:p.generation,
      examMode:p.examMode,nextSection:next(),listeningSubmitted,readingSubmitted,completed:listeningSubmitted&&readingSubmitted,
      ...(writing?{writingStarted:Boolean(w?.startedAt),writingSubmitted:Boolean(w?.operationId),
        writingDeadlineAt:w?.deadline?new Date(w.deadline).toISOString():null}:{}),
      readingStartedAt:r?.startedAt?new Date(r.startedAt).toISOString():null,readingDeadlineAt:r?.deadline?new Date(r.deadline).toISOString():null,
      listeningStartedAt:l?.startedAt?new Date(l.startedAt).toISOString():null,listeningDeadlineAt:l?.deadline?new Date(l.deadline).toISOString():null,
      readingDraft:record.drafts.reading||{},readingDraftRevision:record.revisions.reading||0,
      serverNow:new Date(now()).toISOString(),portalSyncStatus:'not_applicable',localOnly:Boolean(record.pending.length)};
  }

  async function begin(){
    if(record.activatedAt)return view();
    const result=await send('begin',{});
    if(result.version!==version||result.examSessionToken!==scope.examSessionToken||result.generation!==scope.generation
        ||!Number.isSafeInteger(result.activatedAt))throw new Error('Chưa xác nhận được mốc mở bài.');
    record.activatedAt=result.activatedAt;epoch=Math.max(result.activatedAt,result.serverNow||0);mono=performance.now();
    // The first skill's clock starts at the server activation, even after a lost reply.
    await start(order()[0],record.activatedAt);
    return view();
  }

  async function start(section,at=now()){
    if(!record.activatedAt||next()!==section)throw new Error('Hãy hoàn thành phần trước.');
    if(!record.sections[section]){
      record.sections[section]={startedAt:at,...(section==='listening'?{position:0}:
        {deadline:at+record.package.timing[section+'DurationMinutes']*60_000})};
      await persist();
      changed.dispatchEvent(new Event('change'));
    }
    return view();
  }

  async function saveDrafts(drafts,revisions){
    if(stopped)return;
    const section=next();
    if(section==='result'||!record.sections[section])return;
    const draft=drafts[section]||{};
    const revision=Number(revisions[section])||0;
    if(revision < (record.revisions[section]||0) || (revision===(record.revisions[section]||0)&&JSON.stringify(draft)===JSON.stringify(record.drafts[section]||{})))return;
    const prior=record.drafts[section],priorRevision=record.revisions[section];
    const saved=structuredClone(draft);
    record.drafts[section]=saved;record.revisions[section]=revision;
    try{await persist();}catch(error){
      if(record.drafts[section]===saved){
        if(prior===undefined)delete record.drafts[section];else record.drafts[section]=prior;
        if(priorRevision===undefined)delete record.revisions[section];else record.revisions[section]=priorRevision;
      }
      throw error;
    }
    if(paper&&!record.pending.length)notify('Đã lưu nháp trên máy');
    return true;
  }

  async function seal(section,answers,revision,automatic){
    const s=record.sections[section];
    if(s?.operationId)return view();
    if(stopped||next()!==section||!s?.startedAt)throw new Error('Chưa bắt đầu phần này.');
    if(record.clockInvalid)throw new Error('Chưa xác nhận được giờ thi. Nháp vẫn được giữ trên máy.');
    const captured=now();
    if(automatic && (!s.deadline||captured<s.deadline||(section==='listening'&&(!s.eofAt||!playing?.reviewComplete())))) {
      throw new Error('Chưa đủ điều kiện tự nộp bài.');
    }
    const preceding=order()[order().indexOf(section)-1];
    const payload={...owner,operationId:crypto.randomUUID(),section,previousOperationId:preceding?record.sections[preceding].operationId:null,
      startedAt:s.startedAt,capturedAt:automatic?s.deadline:captured,revision:Number(revision)||0,automatic,
      eofAt:section==='listening'?s.eofAt||null:null,heardSeconds:section==='listening'?s.position||0:0,answers:ordered(answers||{})};
    savingOperation=true;
    s.operationId=payload.operationId;record.pending.push(payload);
    record.drafts[section]=payload.answers;record.revisions[section]=payload.revision;
    try{await persist();}catch(error){
      record.pending.pop();delete s.operationId;
      observeSubmission('submission_device_save_failed',payload);
      throw error;
    }finally{savingOperation=false;}
    observeSubmission('submission_device_saved',payload);
    if(section==='listening'){playing?.stop();playing=null;}
    notify('Đã lưu trên máy · Chờ đồng bộ');void flush();return view();
  }

  const recoveryEnabled=record.package.submissionRecoveryVersion===1;
  function hasHold(pending){
    const held=record.held;
    return recoveryEnabled&&pending&&held?.operationId===pending.operationId&&held.expiresAt>now();
  }
  function pendingMessage(){
    const pending=record.pending[0];
    if(record.officialConflict)return 'Bài trên máy đã lưu. Mở lại để theo tiến độ chính thức.';
    const reference=record.review&&recoveryEnabled&&pending?` · Mã đối soát ${pending.operationId}`:'';
    if(hasHold(pending))return 'Máy chủ đã giữ bản để đối soát'+reference;
    return record.review?'Bài vẫn lưu trên máy · Cần đối soát'+reference:'Đã lưu trên máy · Chờ đồng bộ';
  }
  async function rememberHold(pending,held,payloadHash){
    if(!recoveryEnabled||held?.payloadHash!==payloadHash||!Number.isSafeInteger(held.heldAt)
        ||!Number.isSafeInteger(held.expiresAt)||held.expiresAt<=held.heldAt)return false;
    record.held={...held,operationId:pending.operationId};
    await persist().catch(()=>{});
    notify(pendingMessage());
    return true;
  }

  async function flush(){
    drainDiagnostics();
    if(stopped||busy||navigator.onLine===false||performance.now()<retryAt||!record.pending.length
        ||(record.review&&!recoveryEnabled))return;
    busy=true;
    try{
      while(!stopped&&record.pending.length){
        const pending=record.pending[0];
        const payloadHash=await hash(text.encode(JSON.stringify(pending)));
        const checked=(writing||paper)?await send('status',{section:pending.section,operationId:pending.operationId}):null;
        if(checked?.held)await rememberHold(pending,checked.held,payloadHash);
        if(record.review&&!checked?.persisted){
          retryAt=performance.now()+60_000;
          notify(pendingMessage());
          return;
        }
        let result;
        try{result=checked?.persisted?checked:await send('seal',pending);}
        catch(error){
          if(error.held)await rememberHold(pending,error.held,payloadHash);
          const retries=record.retry?.operationId===pending.operationId?record.retry.count:0;
          if(recoveryEnabled&&error.status===409&&error.reasonCode==='SERVER_BEFORE_DEADLINE'&&Number.isSafeInteger(error.retryAfterMs)
              &&error.retryAfterMs>0&&error.retryAfterMs<=3_000&&retries<3){
            record.retry={operationId:pending.operationId,count:retries+1};
            await persist().catch(()=>{});
            retryAt=performance.now()+error.retryAfterMs;
            return;
          }
          throw error;
        }
        const receipt=result.receipt;
        if(stopped)return;
        if(receipt?.version!==version||receipt.examSessionToken!==scope.examSessionToken||receipt.generation!==scope.generation
            ||receipt.section!==pending.section||receipt.operationId!==pending.operationId||!id(receipt.attemptToken)
            ||receipt.payloadHash!==payloadHash)throw new Error('Biên nhận không khớp bản đã lưu.');
        record.receipts[pending.section]=receipt;record.pending.shift();
        const wasReview=record.review;
        if(wasReview)delete record.review;
        try{await persist();}catch(error){
          record.pending.unshift(pending);delete record.receipts[pending.section];
          if(wasReview)record.review=wasReview;
          throw error;
        }
        observeSubmission('submission_receipt_verified',pending,checked?.persisted?'readback':'send',receipt);
        if(record.pending.length)notify(pendingMessage());
      }
      notify('Máy chủ đã xác nhận nhận bài');
    }catch(error){
      retryAt=performance.now()+(record.review?60_000:10_000);
      if([400,401,403,409,422].includes(error.status)){
        record.review=true;
        if(error.code==='EXAM_FIRST_SUBMISSION_ACCEPTED'&&record.pending[0])record.officialConflict=record.pending[0].operationId;
        await persist().catch(()=>{});
      }
      notify(pendingMessage());
    }finally{busy=false;}
  }

  async function verifiedAudio(){
    const stored=await store.get(key+':audio');
    const manifest=record.package.audioManifest;
    if (!(stored?.blob instanceof Blob)||stored.blob.size!==manifest.byteLength||await hash(await stored.blob.arrayBuffer())!==manifest.sha256) {
      throw new Error('Audio trên máy chưa khớp. Bài vẫn được giữ.');
    }
    return stored.blob;
  }

  async function mountPlayer({host,onReview,onAuto,volume}){
    if(playing||next()!=='listening'||!record.sections.listening)return;
    const audio=document.createElement('audio');
    audio.hidden=true;audio.id='miniJourneyAudio';
    if(Number.isFinite(volume))audio.volume=Math.max(0,Math.min(1,volume));
    const button=document.createElement('button');button.type='button';button.className='button button-secondary';button.textContent='Nghe tiếp';
    const status=document.createElement('p');status.setAttribute('role','status');
    host.append(audio,button,status);
    const s=record.sections.listening;
    let blob;
    try{blob=await verifiedAudio();}catch(error){button.disabled=true;status.textContent=error.message;return;}
    const url=URL.createObjectURL(blob);
    audio.src=url;audio.preload='metadata';
    const anchor=s.position||0;
    const gate=createListeningEofGate({audio,anchorSeconds:anchor,reviewSeconds:record.package.timing.listeningReviewSeconds});
    let last=anchor, stoppedPlayer=false, reviewing=false, lastAuto=-Infinity;
    let reviewEnd=null;
    function covered(){
      let value=anchor;
      for(let i=0;i<audio.played.length;i+=1){
        if(audio.played.start(i)>value+.25)break;
        value=Math.max(value,audio.played.end(i));
      }
      return Math.min(value,audio.currentTime||0);
    }
    async function checkpoint(){
      if(stoppedPlayer||s.operationId)return;
      if(!s.eofAt)s.position=Math.max(s.position||0,covered());
      else if(reviewEnd!==null)s.reviewRemaining=Math.max(0,Math.ceil(reviewEnd-performance.now()));
      await persist();
    }
    function startReview(){
      reviewing=true;button.disabled=true;
      reviewEnd=performance.now()+(s.reviewRemaining??record.package.timing.listeningReviewSeconds*1_000);
      onReview(s.deadline);
    }
    if(s.eofAt) startReview();
    audio.addEventListener('loadedmetadata',()=>{
      if(!s.eofAt&&anchor>0)audio.currentTime=Math.min(anchor,Math.max(0,audio.duration-.02));
    });
    audio.addEventListener('ratechange',gate.recordRate);
    audio.addEventListener('pause',()=>{void checkpoint().catch(()=>{});});
    audio.addEventListener('error',()=>{status.textContent='Chưa phát được audio. Nháp vẫn được giữ.';});
    audio.addEventListener('timeupdate',()=>{
      if(audio.currentTime>=last+1){last=audio.currentTime;void checkpoint().catch(()=>{});}
    });
    audio.addEventListener('ended',event=>{
      if(!gate.confirmEnd(event))return;
      s.position=audio.duration;s.eofAt=now();s.reviewRemaining=record.package.timing.listeningReviewSeconds*1_000;
      s.deadline=s.eofAt+s.reviewRemaining;
      void persist().then(startReview).catch(()=>{status.textContent='Chưa lưu được mốc nghe. Bài sẽ chưa tự nộp.';});
    });
    button.addEventListener('click',async()=>{
      try{await audio.play();button.disabled=true;}
      catch{status.textContent='Chưa phát được audio. Hãy thử nghe tiếp.';}
    });
    audio.addEventListener('pause',()=>{if(!reviewing&&!stoppedPlayer)button.disabled=false;});
    const reviewComplete=()=>reviewEnd!==null&&performance.now()>=reviewEnd&&now()>=s.deadline;
    const tick=setInterval(()=>{
      if(reviewing){
        const seconds=Math.max(0,Math.ceil((reviewEnd-performance.now())/1000));
        status.textContent=`Đã nghe hết · Còn ${seconds} giây rà bài`;
        void checkpoint().catch(()=>{});
        if(reviewComplete()&&!s.operationId&&performance.now()-lastAuto>=10_000){lastAuto=performance.now();onAuto();}
      }else status.textContent=audio.paused?'Bấm Nghe tiếp để phát từ mốc đã lưu.':`Đang nghe · ${Math.floor(audio.currentTime)} giây`;
    },1000);
    playing={checkpoint,reviewComplete,stop(){stoppedPlayer=true;clearInterval(tick);audio.pause();URL.revokeObjectURL(url);host.hidden=true;}};
  }

  async function download(liveDraft=null){
    const escape=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
    const hashes=recoveryEnabled?new Map(await Promise.all(record.pending.map(async pending=>[
      pending.operationId,await hash(text.encode(JSON.stringify(pending))).catch(()=>null)
    ]))):null;
    const body=order().map(section=>{
      const progress=record.sections[section];
      const pending=record.pending.find(item=>item.section===section);
      const receipt=record.receipts[section];
      const status=receipt?'Máy chủ đã nhận':hasHold(pending)?'Máy chủ đã giữ bản để đối soát':
        pending&&record.review&&pending===record.pending[0]?'Đã lưu trên máy · Cần đối soát':progress?.operationId?'Đã lưu trên máy · Chờ đồng bộ':
        progress?'Đang làm':'Chưa bắt đầu';
      const started=progress?.startedAt?` · Bắt đầu ${new Date(progress.startedAt).toISOString()}`:'';
      const operation=pending||receipt;
      const reference=recoveryEnabled&&operation?` · Mã đối soát ${escape(operation.operationId)} · Giờ chốt ${new Date(operation.capturedAt).toISOString()}`:'';
      const digest=recoveryEnabled&&(receipt?.payloadHash||hashes.get(pending?.operationId));
      const answers=paper&&liveDraft&&next()===section?liveDraft:record.drafts[section]||{};
      return `<h2>${section}</h2><dl>`+Object.entries(answers).map(([k,v])=>`<dt>${escape(k)}</dt><dd>${escape(v)}</dd>`).join('')+
        `</dl><p>${status}${started}${reference}${digest?' · SHA-256 '+escape(digest):''}</p>`;
    }).join('');
    const html='<!doctype html><html lang="vi"><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'"><title>Bài làm '+title+'</title><h1>Bài làm '+title+'</h1>'+body+'</html>';
    const url=URL.createObjectURL(new Blob([html],{type:'text/html;charset=utf-8'}));
    const link=document.createElement('a');link.href=url;link.download=title.replaceAll(' ','-')+'.html';link.click();setTimeout(()=>URL.revokeObjectURL(url),30_000);
  }
  const observeDeparture=(action,details)=>diagnostic('state_observed',
    {cause:'k67_offline_journey',checkpointState:{action,delivery:'paper',...details}});
  const departure=createK67VerifiedExamDeparture({changed,observe:observeDeparture,saveDraft:persist,
    state:()=>{
      const nextSkill=next(),section=record.sections[nextSkill];
      const skill=!stopped&&section?.startedAt&&!section.operationId?nextSkill:null;
      const departed=record.departure?.section,operationId=departed&&record.sections[departed]?.operationId;
      return {skill,finalSkill:skill===order().at(-1),saving:savingOperation,departed:operationId?departed:null,
        received:Boolean(operationId&&record.receipts[departed]?.operationId===operationId),
        review:Boolean(record.review||record.officialConflict)};
    },
    lock:async (section,action)=>{
      if(stopped||savingOperation||next()!==section||!record.sections[section]?.startedAt)return false;
      const before=record.departure;
      observeDeparture('exam_departure_confirmed',{section,action});
      record.departure={section,action,at:now()};
      try{
        await seal(section,record.drafts[section],record.revisions[section],false);
        observeDeparture('exam_departure_locked_on_device',{section,action,operationId:record.sections[section].operationId});
        return true;
      }catch(error){
        record.departure=before;
        observeDeparture('exam_departure_lock_failed',{section,action,errorCode:error.code||'LOCAL_PERSIST_FAILED'});
        throw error;
      }
    }
  });
  const resultToken=()=>record.receipts[order().at(-1)]?.attemptToken||null;
  if(paper)notify(record.review||record.pending.length?pendingMessage():
    resultToken()?'Máy chủ đã xác nhận nhận bài':'Tự lưu trên thiết bị');
  void flush();
  return {content:record.package.content,paper,departure,view,start,begin,saveDrafts,seal,mountPlayer,verifiedAudio,download,resultToken,now,
    activated:()=>Boolean(record.activatedAt),drafts:()=>structuredClone(record.drafts),revisions:()=>({...record.revisions}),close,changed,
    message:()=>message,officialConflict:()=>Boolean(record.officialConflict),reviewComplete:()=>playing?.reviewComplete()===true,
    setJournal:value=>{journal=value;drainDiagnostics();}};
}
