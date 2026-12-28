import {protectAudioStore} from '../shared/preview-recovery-v3.mjs';
import {drainListeningClock,queueListeningClock} from '../k67-shared/listening-clock-sync-v1-end80.mjs';
import {prepareProtectedContinuityAudio,mountProtectedContinuityListeningPlayer} from '../k67-shared/continuity-player-preview-recovery-v3-jr1-end80-tail28.mjs';
import {recordListeningPreparationCommand} from '../shared/listening-player-lifecycle-v2.mjs';
import {attachListeningReportChoices as attachProtectedReportChoices} from '../k67-shared/listening-report-choices-v3.mjs';
import {createK67VerifiedExamDeparture} from '../k67-shared/exam-departure-verified-v1.mjs';
import { createOfflineRuntime } from '../k56-offline-shared/runtime-pretest-listening-first-frame-v1-recovery-records-v1.mjs?v=20261107-mini-v3';
import { downloadTermAudio } from '../k56-offline-shared/whole-audio-terms-cbt-audio-status-v2.mjs';
import { mountOfflineListeningPlayer, prepareContinuityAudio, mountContinuityListeningPlayer } from '../k67-shared/offline-journey-ui-term2-report-v1.mjs';
import {createListeningReportOutbox,sendListeningReport} from '../k67-shared/listening-report-k67-v1.mjs';
import {mountContinuityListeningPlayer as mountPlayerWithReportChoices} from '../k67-shared/continuity-player-term1-report-v1.mjs';
import {attachListeningReportChoices} from '../k67-shared/listening-report-choices-v2.mjs';
import {listeningProfiles} from '../k67-shared/listening-profiles-v1.mjs';

const miniSlug='mini-test-lesson-5';
const term1Slug='term-test-1';
const term2Slug='term-test-2';
const pretestSlug='pretest-lesson-16';
const journeyProfiles=new Map([
  [pretestSlug,{version:'pretest-lesson-16-k67-cbt-v1',dbName:'izone-pretest-lesson-16-k67-v1',
    build:'pretest-lesson-16-k67-cbt-v1',title:'Pretest Buổi 16',receiptStatus:true}],
  [pretestSlug+'-paper',{version:'pretest-lesson-16-k67-paper-v1',dbName:'izone-pretest-lesson-16-k67-paper-v1',
    build:'pretest-lesson-16-k67-paper-v1',title:'Pretest Buổi 16 · Phiếu giấy',paper:true,slug:pretestSlug}],
  [miniSlug,{version:'mini-k67-cbt-journey-v1',dbName:'izone-mini-k67-journey-v1',build:'mini-k67-cbt-shell-v1',title:'Mini K67'}],
  [term1Slug,{version:'term1-k67-cbt-journey-v1',dbName:'izone-term1-k67-journey-v1',build:'term1-k67-cbt-shell-v1',title:'Term 1 K67',writing:true}],
  [term2Slug,{version:'term2-k67-cbt-journey-v1',dbName:'izone-term2-k67-journey-v1',build:'term2-k67-cbt-shell-v1',title:'Term 2 K67',writing:true}],
  [term1Slug+'-paper',{version:'term1-k67-paper-journey-v1',dbName:'izone-term1-k67-paper-v1',build:'term1-k67-paper-shell-v1',title:'Term 1 K67 · Phiếu giấy',paper:true,slug:term1Slug}],
  [term2Slug+'-paper',{version:'term2-k67-paper-journey-v1',dbName:'izone-term2-k67-paper-v1',build:'term2-k67-paper-shell-v1',title:'Term 2 K67 · Phiếu giấy',paper:true,slug:term2Slug}]
].map(([slug,profile])=>[slug,{...profile,endpoint:`/api/term-tests/${profile.slug||slug}/${profile.paper?'paper':'cbt'}-journey/`,
  ...createOfflineRuntime({...profile,localPrefix:profile.version+':'})}]));
const keyOf = ({classCode,studentRef,examSessionToken,generation}) => [classCode,studentRef,examSessionToken,generation].join(':');
const hex = value => [...new Uint8Array(value)].map(byte=>byte.toString(16).padStart(2,'0')).join('');
const hash = async value => hex(await crypto.subtle.digest('SHA-256', value));
const text = new TextEncoder();
const ordered = answers => Object.fromEntries(Object.entries(answers).sort(([a],[b])=>a.localeCompare(b)));
const id = value => typeof value === 'string' && /^[a-f0-9-]{36}$/i.test(value);
const nameKey = value => String(value||'').normalize('NFC').trim().replace(/\s+/gu,' ').toLocaleLowerCase('vi');

function demoResetSignal(classCode,studentRef,slug){
  if(classCode!=='CODEXDEMO806'||slug.endsWith('-paper'))return '';
  try{return localStorage.getItem(`izone-demo-reset:student:${classCode}:${studentRef}:${slug}`)||'';}
  catch{return '';}
}

function currentDemoRecord(record,classCode,slug,studentRef=record.package?.studentRef){
  return (record.demoResetSignal||'')===demoResetSignal(classCode,studentRef,slug);
}

async function cacheShell(OfflineRuntime,slug) {
  const runtime=new OfflineRuntime({});
  if(slug==='pretest-lesson-16')runtime.workerPath='./offline-worker-preview-recovery-v3-jr1-end80-tail28.js';
  return runtime.prepareCache();
}

export async function miniJourneyRecovery(classCode,mode,slug=miniSlug){
  if(!navigator.locks||!crypto.subtle)return null;
  const {ExamStore,version}=journeyProfiles.get(slug);
  const store=await protectAudioStore(new ExamStore()).open();
  const candidates=[];
  for(const key of await store.keys(classCode+':')){
    if(key.endsWith(':audio'))continue;
    const record=await store.get(key).catch(()=>null);
    const bundle=record?.package;
    if(!record?.ready||!currentDemoRecord(record,classCode,slug)||!record.activatedAt||bundle?.version!==version||!id(bundle.studentRef)||!id(bundle.examSessionToken)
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

export async function findMiniJourney(scope,slug=miniSlug) {
  if (!navigator.locks || !crypto.subtle || !id(scope.examSessionToken) || !id(scope.studentRef)) return null;
  const {ExamStore,version}=journeyProfiles.get(slug);
  const store = await protectAudioStore(new ExamStore()).open();
  const key = keyOf(scope);
  const record = await store.get(key);
  if (!record?.ready || !currentDemoRecord(record,scope.classCode,slug) || record.package?.version !== version || record.package.examSessionToken !== scope.examSessionToken
      || record.package.studentRef !== scope.studentRef || record.package.generation !== scope.generation) return null;
  return { store,key,record };
}

export async function openTermPaperJourney({slug,classCode,studentRef,mode,request,prepare=false}) {
  if(!navigator.locks||!navigator.serviceWorker||!globalThis.indexedDB||!crypto.subtle||!classCode||!id(studentRef))return null;
  const profile=slug+'-paper';
  const {ExamStore,OfflineRuntime,version,endpoint}=journeyProfiles.get(profile);
  const store=await protectAudioStore(new ExamStore()).open();
  const key=`paper-owner:${classCode}:${studentRef}`;
  const scope=await navigator.locks.request(version+':'+key,async()=>{
    let owner=await store.get(key);
    if(owner?.scope?.classCode===classCode&&owner.scope.studentRef===studentRef){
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
      try{await cacheShell(OfflineRuntime,slug);}catch{return null;}
      owner={deviceProof:hex(crypto.getRandomValues(new Uint8Array(32)))};
      await store.put(key,owner);
    }
    let bundle;
    try{
      bundle=await request(endpoint+'prepare',{method:'POST',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({classCode,studentRef,deviceProof:owner.deviceProof,examMode:mode,identityConfirmed:true})});
    }catch(error){if(error.status===404||error.code==='OFFLINE_NEW_DISABLED')return null;throw error;}
    if(bundle.version!==version||bundle.studentRef!==studentRef||!id(bundle.attemptToken)||!id(bundle.examSessionToken)
        ||!Number.isSafeInteger(bundle.generation)||!Number.isSafeInteger(bundle.activatedAt)||!Number.isSafeInteger(bundle.serverNow)
        ||!Number.isFinite(bundle.timing?.readingDurationMinutes)||!['read_first','lis_first'].includes(bundle.examMode)
        ||!(/^[a-f0-9]{64}$/.test(bundle.permit)))throw new Error('Quyền lưu phiếu chưa khớp lượt.');
    const scope={classCode,studentRef,examSessionToken:bundle.examSessionToken,generation:bundle.generation};
    if(!await store.get(keyOf(scope)))await store.put(keyOf(scope),{deviceProof:owner.deviceProof,package:bundle,ready:true,
      activatedAt:bundle.activatedAt,clock:{epoch:bundle.serverNow,wall:Date.now()},sections:{},drafts:{},revisions:{},pending:[],receipts:{}});
    await store.put(key,{...owner,scope});
    return scope;
  });
  if(!scope)return null;
  return openMiniJourney({scope,request,slug:profile,existing:{store}});
}

export async function openMiniJourney({scope,request,apiBase,existing,prepare=false,slug=miniSlug,pagesOnly=false,onProgress,onPhase}) {
  if (!navigator.locks || !crypto.subtle || !id(scope.examSessionToken) || !id(scope.studentRef)) return null;
  const {ExamStore,OfflineRuntime,version,endpoint,title,writing,paper,receiptStatus}=journeyProfiles.get(slug);
  const store = existing?.store || await protectAudioStore(new ExamStore()).open();
  const key = keyOf(scope);
  const release = await new Promise((resolve,reject)=>{
    navigator.locks.request(version+':'+key,{ifAvailable:true},lock=>{
      if(!lock){resolve(null);return;}
      return new Promise(done=>resolve(done));
    }).catch(reject);
  });
  if(!release) throw new Error('Bài đang mở ở tab khác. Hãy trở lại tab đang giữ bài.');
  let record;
  const changed = new EventTarget();
  let busy=false, retryAt=0, message='', stopped=false, timer;
  let playing=null, preparedPlayer=null, preparingPlayer=null, verifiedBlob=null, savingOperation=false;
  let journal, listeningStartIntent;
  const diagnostics=[];
  const continuity=()=>!paper&&record.package.listeningContinuityVersion===1;
  const protectedListening=()=>slug===pretestSlug&&!paper&&!pagesOnly&&record?.package?.listeningRecoveryVersion===1;
  function drainPlayerDiagnostics(saveChanges=true){
    if(navigator.onLine===false||!journal?.recordPretestCheckpoint||!record?.listeningDiagnostics?.length)return;
    let moved=false;
    if(record.listeningDiagnosticsLost&&journal.recordPretestCheckpoint(owner,{
      action:'listening_journal_gap',lostCount:record.listeningDiagnosticsLost
    })){
      delete record.listeningDiagnosticsLost;
      moved=true;
    }
    while(record.listeningDiagnostics.length&&journal.recordPretestCheckpoint(owner,record.listeningDiagnostics[0])){
      record.listeningDiagnostics.shift();moved=true;
    }
    if(moved&&saveChanges)void persist().catch(()=>{});
  }
  function drainDiagnostics() {
    while(journal?.recorder&&diagnostics.length){
      try{
        if(!journal.recorder.record('state_observed',{cause:'k67_offline_journey',checkpointState:diagnostics[0]}))return;
        diagnostics.shift();
      }catch{return;}
    }
  }
  function observe(action,details={}){
    if(action==='audio_playing'&&listeningStartIntent!==undefined){
      details={...details,elapsedMs:performance.now()-listeningStartIntent};
    }
    if(diagnostics.length>=32)diagnostics.shift();
    diagnostics.push({offlineVersion:1,action,observedAt:new Date().toISOString(),...details});
    drainDiagnostics();
  }
  function observeReport(phase,fields={}){
    if(paper||slug!=='pretest-lesson-16')return;
    observe('k67_listening_reporting',{
      productSlug:slug,section:'listening',reportVersion:1,phase,mode:'journey',...fields
    });
  }
  function setJournal(value){journal=value;drainDiagnostics();drainPlayerDiagnostics();}
  const journalEnabled = () => (slug === pretestSlug || slug === pretestSlug+'-paper')
    && globalThis.TERM_TEST_APP_CONFIG?.EXAM_JOURNAL_ENABLED === true;
  function observeDecision(phase, details={}) {
    if (!journalEnabled()) return;
    observe('pretest_journey_decision',{phase,delivery:paper?'paper':'computer',...details});
  }
  function markListeningStart(){
    listeningStartIntent=performance.now();
    observeDecision('start_requested',{section:'listening',examMode:record.package.examMode});
  }
  function onOnline(){retryAt=0;void flush();if(protectedListening())drainListeningClock(clockRuntime);}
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
  const send = (path,body,permit=record?.package?.permit)=>request(endpoint+path,{method:'POST',
    headers:{'Content-Type':'application/json',...(permit?{'x-term2-permit':permit}:{})},
    body:JSON.stringify({...owner,deviceProof:record.deviceProof,...body})});
  let reportOutbox,releaseListeningPreview;
  async function close(){
    if(stopped)return;
    releaseListeningPreview?.();
    reportOutbox?.close();
    stopped=true;clearInterval(timer);window.removeEventListener('online',onOnline);
    if(playing?.checkpoint)await playing.checkpoint().catch(()=>{});
    playing?.stop();
    preparedPlayer?.release();
    release();
  }

  try {
    record=await store.get(key);
    if(record&&!currentDemoRecord(record,scope.classCode,slug,scope.studentRef)){await close();return null;}
    if(record?.ready && scope.continuationSection && record.package.continuationSection!==scope.continuationSection){
      const retained=record;
      const renewed=await send('prepare',{classCode:scope.classCode,studentRef:scope.studentRef},null);
      if(renewed.version!==version||renewed.examSessionToken!==scope.examSessionToken||renewed.studentRef!==scope.studentRef
          ||renewed.generation!==scope.generation||renewed.pretestParallelEntry!==true
          ||renewed.continuationSection!==scope.continuationSection||renewed.audioManifest?.sha256!==retained.package.audioManifest.sha256
          ||renewed.activatedAt!==(retained.activatedAt||null))throw new Error('Kỹ năng tiếp tục chưa khớp phiên đã lưu.');
      for(const pending of retained.pending)await store.put(key+':previous:'+pending.operationId,pending);
      const {audioDownload,...bundle}=renewed;
      const section=scope.continuationSection;
      const prior=retained.sections[section];
      const allowed=prior?Object.fromEntries(Object.entries(prior).filter(([name])=>
        ['startedAt','deadline','position','playbackConfirmed','eofAt'].includes(name))):null;
      record={...retained,package:bundle,sections:allowed?{[section]:allowed}:{},pending:[],receipts:{},review:false,officialConflict:false};
      await save();
    }
    if (!record?.ready) {
      if(!prepare || navigator.onLine===false){await close();return null;}
      record ||= {deviceProof:hex(crypto.getRandomValues(new Uint8Array(32))),sections:{},drafts:{},revisions:{},pending:[],receipts:{},
        ...(scope.classCode==='CODEXDEMO806'?{demoResetSignal:demoResetSignal(scope.classCode,scope.studentRef,slug)}:{})};
      await save();
      let value;
      try {value=await send('prepare',{classCode:scope.classCode,studentRef:scope.studentRef,
        ...(slug===pretestSlug&&!paper&&!pagesOnly?{listeningRecoveryClientVersion:1}:{})},null);}
      catch(error){if(error.status===404||error.code==='OFFLINE_NEW_DISABLED'){await close();return null;}throw error;}
      if(value.version!==version||value.examSessionToken!==scope.examSessionToken||value.studentRef!==scope.studentRef
          ||value.generation!==scope.generation||!id(value.attemptToken)||value.activatedAt!==null)throw new Error('Bản đề chưa khớp lượt được cấp.');
      const {audioDownload,...bundle}=value;
      const manifest=bundle.audioManifest;
      const privateSource = manifest.private === true && slug === pretestSlug;
      if (scope.continuationSection && bundle.continuationSection!==scope.continuationSection)throw new Error('Không đúng kỹ năng còn lại.');
      if(bundle.continuationSection!=='reading'){
      const refresh=(writing||privateSource)&&!pagesOnly?async()=>{
        let renewed;
        try{renewed=await send('prepare',{classCode:scope.classCode,studentRef:scope.studentRef},null);}
        catch(error){if(!error.status||error.status>=500)error.audioRefreshUnavailable=true;throw error;}
        if(renewed.version!==version||renewed.examSessionToken!==scope.examSessionToken||renewed.generation!==scope.generation
            ||renewed.studentRef!==scope.studentRef||renewed.audioManifest?.sha256!==manifest.sha256){
          throw Object.assign(new Error('Quyền tải audio đã thay đổi.'),{status:403});
        }
        return {manifest:renewed.audioManifest,download:renewed.audioDownload};
      }:undefined;
      const privatePath = endpoint + 'audio';
      const audioUrl = privateSource ? privatePath : manifest.url;
      if (!audioUrl || (manifest.private && (!privateSource || (manifest.url && manifest.url!==privatePath)))) {
        throw new Error('Chưa có nguồn audio đã xác minh.');
      }
      const fetchPrivate = privateSource ? (url, options) => {
        if (url!==privatePath) return fetch(url, options);
        const headers=new Headers(options?.headers);
        headers.set('Content-Type','application/json');
        headers.set('x-term2-permit',value.permit);
        return fetch(apiBase+privatePath,{
          ...options, method:'POST', headers,
          body:JSON.stringify({...owner,deviceProof:record.deviceProof})
        });
      } : undefined;
      if (!paper) observeDecision('audio_access_verified',{section:'listening',audioAssetHash:manifest.sha256,
        source:audioDownload&&!pagesOnly?'cloudflare':privateSource?'legacy-vps':'pages'});
      const blob=await downloadTermAudio(slug,{pagesUrl:audioUrl,sha256:manifest.sha256,bytes:manifest.byteLength,private:privateSource},
        {audioDownload:pagesOnly?undefined:audioDownload,refresh,onProgress,onPhase,fetchImpl:fetchPrivate,
          onMilestone:!paper&&journalEnabled()? milestone=>{
            if (!['first_byte','source_switch_started'].includes(milestone.phase)) return;
            observeDecision(milestone.phase,{section:'listening',source:milestone.source,audioAssetHash:manifest.sha256});
          }:undefined});
      onPhase?.('Đang kiểm tra bản audio đã lưu trên thiết bị…');
      await store.put(key+':audio',{blob});
      const stored=await store.get(key+':audio');
      if (!(stored?.blob instanceof Blob) || stored.blob.size!==manifest.byteLength || await hash(await stored.blob.arrayBuffer())!==manifest.sha256) {
        throw new Error('Không đọc lại được audio trên thiết bị.');
      }
      verifiedBlob=stored.blob;
      if(!paper&&bundle.listeningContinuityVersion===1){
        observe('audio_download_verified',{byteLength:stored.blob.size});
        onPhase?.('Đang chuẩn bị trình phát…');
        if(!bundle.listeningRecoveryVersion)preparedPlayer=prepareContinuityAudio(stored.blob,observe);
      }
      }
      onPhase?.('Đang kiểm tra khả năng làm bài khi mất mạng…');
      await cacheShell(OfflineRuntime,slug);
      if(!currentDemoRecord(record,scope.classCode,slug,scope.studentRef)){
        throw new Error('Lượt demo vừa được đặt lại. Hãy mở lại bài từ danh sách.');
      }
      record.package=bundle;record.ready=true;
      await save();
    }else if(slug===pretestSlug&&navigator.onLine!==false
        &&!navigator.serviceWorker?.controller?.scriptURL.includes('/offline-worker-preview-recovery-v3.js?')){
      // Install the repaired shell in the background. A ready attempt can
      // continue immediately with its verified draft, audio and clock.
      void cacheShell(OfflineRuntime,slug).catch(()=>{});
    }else if(pagesOnly&&navigator.onLine!==false&&!navigator.serviceWorker?.controller){
      // A native attempt already prepared from the primary link can also enter from the rescue link.
      // Keep the verified attempt accessible even if this route's secondary shell cannot be installed now.
      await cacheShell(OfflineRuntime,slug).catch(()=>{});
    }
    window.addEventListener('online',onOnline);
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

  const clockRuntime={
    get record(){return record;},get owned(){return !stopped;},get listeningRecoveryEnabled(){return protectedListening();},
    scope:{attemptToken:scope.examSessionToken,generation:scope.generation},persist,now,observe:observePlayer,
    async post(_path,body){
      const {attemptToken,...operation}=body;
      const receipt=await send('listening-clock',{...operation,startedAt:record.sections.listening.startedAt});
      if(receipt.examSessionToken!==attemptToken||receipt.generation!==scope.generation)
        throw Object.assign(new Error('Biên nhận đồng hồ chưa khớp lượt.'),{code:'LISTENING_CLOCK_ACK_MISMATCH'});
      return {...receipt,attemptToken};
    }
  };
  if(protectedListening())drainListeningClock(clockRuntime);
  function observePlayer(action,data){
    if(!record)return;
    const queue=record.listeningDiagnostics||=[];
    if(queue.length>=64){queue.shift();record.listeningDiagnosticsLost=(record.listeningDiagnosticsLost||0)+1;}
    const {action:learnerAction,...details}=data||{};
    queue.push(JSON.parse(JSON.stringify({action,...details,...learnerAction&&{learnerAction},observationId:crypto.randomUUID(),observedAt:new Date().toISOString()})));
    drainPlayerDiagnostics(false);void persist().catch(()=>{});
  }
  function logListeningPreview(audio,command,reason,run){
    return recordListeningPreparationCommand(audio,command,reason,run,{
      skill:()=> 'listening',role:'listening_preview',emit:observePlayer
    });
  }
  function saveListeningCheckpoint(checkpoint,transition,remainingMs,playerId,interruptionId){
    const listening=record.sections.listening;
    if(stopped||listening.operationId)return;
    listening.position=checkpoint.positionMs/1000;
    if(remainingMs>0)listening.listeningCheckpoint=checkpoint;
    if(transition==='paused'||transition==='running'){
      queueListeningClock(clockRuntime,record,checkpoint,transition,remainingMs,playerId,interruptionId);
    }
    void persist().catch(()=>observePlayer('listening_checkpoint_save_failed',{section:'listening',playerId}));
  }

  function view(){
    const p=record.package;
    const l=record.sections.listening,r=record.sections.reading,w=record.sections.writing;
    return {ok:true,studentName:p.studentName,...(paper?{className:p.className,examDelivery:'answer_sheet'}:{}),
      examSessionToken:p.examSessionToken,attemptToken:p.attemptToken,generation:p.generation,
      examMode:p.continuationSection==='reading'?'read_first':p.continuationSection==='listening'?'lis_first':p.examMode,
      ...(p.continuationSection?{continuationSection:p.continuationSection}:{}),
      nextSection:next(),listeningSubmitted:Boolean(l?.operationId&&!l.interrupted||p.continuationSection==='reading'),
      listeningInterrupted:Boolean(l?.interrupted),needsListeningAcknowledgment:Boolean(l?.interrupted&&!l.acknowledged),
      readingSubmitted:Boolean(r?.operationId||p.continuationSection==='listening'),
      completed:p.continuationSection?next()==='result':Boolean(l?.operationId&&r?.operationId),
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
    if(!record.activatedAt||next()!==section||view().needsListeningAcknowledgment)throw new Error('Hãy hoàn thành phần trước.');
    if(!record.sections[section]){
      record.sections[section]={startedAt:at,...(section==='listening'?{position:0,playbackConfirmed:false}:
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
    if(s?.interrupted||view().needsListeningAcknowledgment)throw new Error('Hãy xác nhận Listening đã gián đoạn.');
    if(s?.operationId)return view();
    if(savingOperation)throw new Error('Đang lưu kết quả của lượt.');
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
    if(section==='listening'&&continuity()&&!automatic){
      observe('listening_early_submit_confirmed',{operationId:payload.operationId});
      playing?.pauseForSubmit?.();
    }
    await storeOperation(s,payload);
    if(section==='listening'){
      if(continuity())observe('listening_local_collected',{operationId:payload.operationId});
      playing?.stop(s.eofAt?'listening_collected':'early_submit_confirmed');playing=null;
    }
    notify('Đã lưu trên máy · Chờ đồng bộ');void flush();return view();
  }

  async function storeOperation(section,payload,reportId){
    const {section:skill}=payload;
    const previousDraft=record.drafts[skill], previousRevision=record.revisions[skill];
    const interrupted=payload.outcome==='interrupted';
    savingOperation=true;
    section.operationId=payload.operationId;
    if(reportId)section.reportId=reportId;
    if(interrupted)section.interrupted=true;
    record.pending.push(payload);
    if(!interrupted){
      record.drafts[skill]=payload.answers;
      record.revisions[skill]=payload.revision;
    }
    try{
      await persist();
      observeDecision('submission_device_saved',{section:skill,operationId:payload.operationId});
    }
    catch(error){
      observeDecision('submission_device_save_failed',{section:skill,operationId:payload.operationId});
      record.pending.splice(record.pending.indexOf(payload),1);
      delete section.operationId;
      if(reportId)delete section.reportId;
      if(interrupted)delete section.interrupted;
      else {
        if(previousDraft===undefined)delete record.drafts[skill];else record.drafts[skill]=previousDraft;
        if(previousRevision===undefined)delete record.revisions[skill];else record.revisions[skill]=previousRevision;
      }
      throw error;
    }finally{savingOperation=false;}
  }

  async function interrupt(reason,report){
    const section=record.sections.listening;
    if(section?.interrupted)return view();
    if(!continuity()||savingOperation||!section?.startedAt||section.operationId||section.eofAt||next()!=='listening')
      throw new Error('Listening đã có kết quả.');
    const preceding=order()[order().indexOf('listening')-1];
    const reportId=reason==='learner_report'?report?.reportId:undefined;
    const payload={...owner,operationId:reportId??crypto.randomUUID(),section:'listening',
      previousOperationId:preceding?record.sections[preceding].operationId:null,
      startedAt:section.startedAt,capturedAt:now(),revision:record.revisions.listening||0,
      automatic:false,eofAt:null,heardSeconds:0,answers:{},outcome:'interrupted'};
    await storeOperation(section,payload,reportId);
    observe('listening_interrupted',{operationId:payload.operationId,reason});
    if(reportId){
      observeReport('report_interruption_device_saved',{reportVersion:2,reportId,operationId:payload.operationId});
      if(report.evidence)void reportOutbox?.add(payload.operationId,report.evidence);
    }
    playing?.stop('confirmed_interruption');playing=null;
    preparedPlayer?.release();preparedPlayer=null;
    notify('Listening gián đoạn đã lưu trên máy · Chờ đồng bộ');
    void flush();
    return view();
  }

  async function acknowledgeInterruption(){
    const section=record.sections.listening;
    if(!section?.interrupted)throw new Error('Chưa lưu được trạng thái gián đoạn.');
    section.acknowledged=true;
    try{await persist();}
    catch(error){delete section.acknowledged;throw error;}
    return view();
  }

  async function flush(){
    drainPlayerDiagnostics();
    if(stopped||busy||savingOperation||navigator.onLine===false||performance.now()<retryAt||record.review||!record.pending.length)return;
    busy=true;
    try{
      while(!stopped&&!savingOperation&&record.pending.length){
        const pending=record.pending[0];
        const receiptFields={section:pending.section,operationId:pending.operationId};
        let checked;
        try { checked=(writing||paper||receiptStatus)?await send('status',receiptFields):null; }
        catch (error) {
          observeDecision('receipt_lookup_failed',{...receiptFields,status:error?.status});
          throw error;
        }
        const result=checked?.persisted?checked:await send(pending.outcome==='interrupted'?'interrupt':'seal',pending);
        const receipt=result.receipt;
        if(stopped)return;
        if(receipt?.version!==version||receipt.examSessionToken!==scope.examSessionToken||receipt.generation!==scope.generation
            ||receipt.section!==pending.section||receipt.operationId!==pending.operationId||receipt.outcome!==pending.outcome||!id(receipt.attemptToken)
            ||receipt.payloadHash!==await hash(text.encode(JSON.stringify(pending))))throw new Error('Biên nhận không khớp bản đã lưu.');
        record.receipts[pending.section]=receipt;record.pending.shift();
        try{await persist();}catch(error){record.pending.unshift(pending);delete record.receipts[pending.section];throw error;}
        observeDecision('submission_receipt_verified',{...receiptFields,via:checked?.persisted?'readback':'send'});
        if(continuity()&&pending.section==='listening')
          observe('listening_server_received',{operationId:pending.operationId,outcome:pending.outcome||'submitted'});
        if(pending.outcome==='interrupted'&&record.sections.listening?.reportId===pending.operationId)
          observeReport('report_interruption_server_received',{reportVersion:2,reportId:pending.operationId,
            operationId:pending.operationId,payloadHash:receipt.payloadHash,
            ...(receipt.receiptId?{receiptId:receipt.receiptId}:{})});
      }
      if(!record.pending.length)notify('Máy chủ đã xác nhận nhận bài');
    }catch(error){
      retryAt=performance.now()+10_000;
      if([400,401,403,409,422].includes(error.status)){record.review=true;await persist().catch(()=>{});}
      if(error.code==='EXAM_FIRST_SUBMISSION_ACCEPTED' && record.package.pretestParallelEntry===true){
        record.officialConflict=true;
        await persist().catch(()=>{});
        notify('Máy chủ đã nhận phần thi từ hồ sơ khác. Bản trên máy được giữ.');
        changed.dispatchEvent(new Event('change'));
      }else notify(record.review?'Bài vẫn lưu trên máy · Cần đối soát':'Đã lưu trên máy · Chờ đồng bộ');
    }finally{busy=false;}
  }

  async function verifiedAudio(){
    if(verifiedBlob)return verifiedBlob;
    const stored=await store.get(key+':audio');
    const manifest=record.package.audioManifest;
    if (!(stored?.blob instanceof Blob)||stored.blob.size!==manifest.byteLength||await hash(await stored.blob.arrayBuffer())!==manifest.sha256) {
      throw new Error('Audio trên máy chưa khớp. Bài vẫn được giữ.');
    }
    verifiedBlob=stored.blob;
    if(continuity())observe('audio_download_verified',{byteLength:verifiedBlob.size});
    return verifiedBlob;
  }

  async function preparePlayer(){
    if(preparedPlayer)return preparedPlayer;
    if(!preparingPlayer)preparingPlayer=verifiedAudio().then(blob=>{
      if(stopped)throw new Error('Đã đóng lượt Listening.');
      if(stopped)throw new Error('Đã đóng lượt Listening.');
      preparedPlayer=protectedListening()?prepareProtectedContinuityAudio(blob,observePlayer):prepareContinuityAudio(blob,observe);
      const candidate=preparedPlayer;
      void candidate.ready.catch(()=>{
        if(stopped||preparedPlayer!==candidate)return;
        preparedPlayer=null;
        candidate.release();
      });
      return preparedPlayer;
    }).finally(()=>{preparingPlayer=null;});
    return preparingPlayer;
  }

  async function mountPlayer({autoplay=false,...options}){
    const section=record.sections.listening;
    if(playing||next()!=='listening'||!section)return;
    const timing=record.package.timing;
    const protectedLane=protectedListening();
    const mountContinuity=protectedLane?mountProtectedContinuityListeningPlayer
      :reportOutbox?mountPlayerWithReportChoices:mountContinuityListeningPlayer;
    const player=continuity()
      ? mountContinuity({...options,
          ...(protectedLane?{saveCheckpoint:saveListeningCheckpoint,isCurrent:()=>!stopped&&next()==='listening',nextSkill:next}:{}),
          attachReport:protectedLane||reportOutbox?options=>(protectedLane?attachProtectedReportChoices:attachListeningReportChoices)({
          ...options,profile:listeningProfiles[slug].audio,assetHash:record.package.audioManifest?.sha256,
          observe:observeReport}):undefined,section,timing,now,persist,observe:protectedLane?observePlayer:observe,
          observeDecision:(phase,details) => observeDecision(phase,{section:'listening',...details}),
          onPlaying:() => {
            if (section.playbackConfirmed !== true) {
              section.playbackConfirmed=true;
              void persist().catch(() => observe('audio_diagnostic',{event:'playback_marker_save_failed'}));
            }
            options.onPlaying?.();
          },
          entry:section.eofAt?null:await preparePlayer()})
      : await mountOfflineListeningPlayer({...options,section,timing,verifiedAudio,now,persist});
    if(!player)return;
    playing=player;
    if(autoplay)playing.playFromStart();
  }

  function download(liveDraft=null){
    const escape=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
    const body=order().map(section=>{
      const progress=record.sections[section];
      const status=progress?.interrupted
        ? (record.receipts[section]?'Listening gián đoạn · Máy chủ đã nhận':'Listening gián đoạn · Chờ đồng bộ')
        : record.receipts[section]?'Máy chủ đã nhận':progress?.operationId?'Đã lưu trên máy · Chờ đồng bộ':
        progress?'Đang làm':'Chưa bắt đầu';
      const started=progress?.startedAt?` · Bắt đầu ${new Date(progress.startedAt).toISOString()}`:'';
      const answers=paper&&liveDraft&&next()===section?liveDraft:record.drafts[section]||{};
      return `<h2>${section}</h2><dl>`+Object.entries(answers).map(([k,v])=>`<dt>${escape(k)}</dt><dd>${escape(v)}</dd>`).join('')+
        `</dl><p>${status}${started}</p>`;
    }).join('');
    const html='<!doctype html><html lang="vi"><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'"><title>Bài làm '+title+'</title><h1>Bài làm '+title+'</h1>'+body+'</html>';
    const url=URL.createObjectURL(new Blob([html],{type:'text/html;charset=utf-8'}));
    const link=document.createElement('a');link.href=url;link.download=title.replaceAll(' ','-')+'.html';link.click();setTimeout(()=>URL.revokeObjectURL(url),30_000);
  }
  const departure = createK67VerifiedExamDeparture({changed,observe:observePlayer,saveDraft:persist,
    state:()=>{
      const nextSkill=next(),section=record.sections[nextSkill];
      const skill=!stopped&&section?.startedAt&&!section.operationId&&!view().needsListeningAcknowledgment?nextSkill:null;
      const departed=record.departure?.section,operationId=departed&&record.sections[departed]?.operationId;
      return {skill,finalSkill:skill===order().at(-1),saving:savingOperation,departed:operationId?departed:null,
        received:Boolean(operationId&&record.receipts[departed]?.operationId===operationId),review:Boolean(record.review)};
    },
    lock:async (section,action)=>{
      if(stopped||savingOperation||next()!==section||!record.sections[section]?.startedAt)return false;
      const before=record.departure;
      record.departure={section,action,at:now()};
      observePlayer('exam_departure_confirmed',{section,action});
      try{
        await seal(section,record.drafts[section],record.revisions[section],false);
        observePlayer('exam_departure_locked_on_device',{section,action,operationId:record.sections[section].operationId});
        return true;
      }catch(error){
        record.departure=before;
        observePlayer('exam_departure_lock_failed',{section,action,errorCode:error.code||'LOCAL_PERSIST_FAILED'});
        throw error;
      }
    }
  });
  const resultToken=()=>record.receipts[order().at(-1)]?.attemptToken||null;
  const hasReceipt = paper ? Boolean(resultToken()) : Object.keys(record.receipts).length > 0;
  if (record.review) notify('Bài vẫn lưu trên máy · Cần đối soát');
  else if (record.pending.length) notify('Đã lưu trên máy · Chờ đồng bộ');
  else if (hasReceipt) notify('Máy chủ đã xác nhận nhận bài');
  else if (paper) notify('Tự lưu trên thiết bị');
  void flush();
  if(slug==='pretest-lesson-16'&&!paper)reportOutbox=createListeningReportOutbox({slug,mode:'journey',
    sessionId:scope.examSessionToken,generation:scope.generation,observe:observeReport,
    send:input=>sendListeningReport({apiBase:globalThis.TERM_TEST_APP_CONFIG.API_BASE_URL,slug,
      body:{...input,deviceProof:record.deviceProof},permit:record.package.permit})});
  return {content:record.package.content,paper,departure,view,start,begin,observeReport,saveDrafts,seal,mountPlayer,verifiedAudio,download,resultToken,now,
    activated:()=>Boolean(record.activatedAt),drafts:()=>structuredClone(record.drafts),revisions:()=>({...record.revisions}),close,changed,
    message:()=>message,officialConflict:()=>record.officialConflict===true,reviewComplete:()=>playing?.reviewComplete()===true,
    continuity,preparePlayer,interrupt,acknowledgeInterruption,setJournal,markListeningStart,
    listeningRecoveryEnabled:protectedListening,logListeningPreview,
    logPreviewState:data=>observePlayer('audio_diagnostic',{section:'listening',...data}),
    ownListeningPreview:release=>{releaseListeningPreview?.();releaseListeningPreview=release;},
    listeningPlaybackConfirmed:()=>record.sections.listening?.playbackConfirmed!==false,
    listeningReviewStarted:()=>Boolean(record.sections.listening?.eofAt)};
}
