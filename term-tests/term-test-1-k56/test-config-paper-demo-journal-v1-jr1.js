(function () {
  'use strict';

  function range(start, end, control) {
    return Array.from({ length: end - start + 1 }, (_, index) => ({
      number: start + index,
      ...control
    }));
  }

  function letters(first, last) {
    const values = [];
    for (let code = first.charCodeAt(0); code <= last.charCodeAt(0); code += 1) {
      values.push(String.fromCharCode(code));
    }
    return values;
  }

  window.TERM_TEST_CONFIG = Object.freeze({
    slug: 'term-test-1-k56',
    title: 'Term Test 1 · Khóa 56',
    intro: 'Làm bài trực tiếp trên nội dung đề. Mỗi kỹ năng được lưu và nộp độc lập.',
    listening: {
      title: 'Listening · 40 câu',
      durationSeconds: 1848,
      totalQuestions: 40,
      description: [
        'Bài nghe gồm 4 phần và 40 câu.',
        'Audio chỉ phát sau khi đã tải đủ và học viên hoàn thành bước nghe thử.',
        'Câu 32 có hai ô; chỉ được 1 điểm khi cả hai ô đều đúng.'
      ],
      controls: [
        ...range(1, 17, { kind: 'text' }),
        ...range(18, 20, { kind: 'select', options: letters('A', 'E') }),
        ...range(21, 31, { kind: 'text' }),
        { number: 32, kind: 'pair', keys: ['32a', '32b'] },
        { number: 33, kind: 'text' },
        ...range(34, 36, { kind: 'select', options: letters('A', 'C') }),
        ...range(37, 40, { kind: 'select', options: letters('A', 'I') })
      ]
    },
    reading: {
      title: 'Reading · 2 passages · 26 câu',
      durationMinutes: 40,
      totalQuestions: 26,
      description: [
        'Bài Reading gồm 2 passages và 26 câu.',
        'Bạn có 40 phút; đồng hồ tiếp tục chạy nếu tải lại trang.',
        'Kiểm tra đúng giới hạn từ trước khi nộp.'
      ],
      controls: [
        ...range(1, 6, { kind: 'select', options: ['TRUE', 'FALSE', 'NOT GIVEN'] }),
        ...range(7, 13, { kind: 'text' }),
        ...range(14, 17, { kind: 'select', options: ['i', 'ii', 'iii', 'iv', 'v', 'vi', 'vii'] }),
        ...range(18, 20, { kind: 'text' }),
        ...range(21, 26, { kind: 'select', options: ['YES', 'NO', 'NOT GIVEN'] })
      ]
    },
    writing: {
      durationMinutes: 55,
      planningMinutes: 15,
      totalQuestions: 1
    }
  });
}());
// Set the DEMO ingress before startup opens the journal connection.
(function () {
  const query = new URLSearchParams(location.search);
  if ((query.get('class') || '').trim().toUpperCase() !== 'CODEXDEMO56') return;
  const localPreview = ['127.0.0.1', 'localhost'].includes(location.hostname) && query.get('demo');
  if (localPreview || !location.pathname.split('/').includes('term-test-1-k56')
      || !document.body || document.body.classList.contains('cbt-mode')) return;
  document.querySelector('meta[name="izone-term1-k56-paper-journal-ingress"]')
    ?.setAttribute('content','https://izone-journal-prod-261116-k56-term1-paper-demo-ingress.tranhoangduc90.workers.dev/k67/pilot/journal-events');
}());
// BEGIN GENERATED EXAM JOURNAL STARTUP v1
// Install synchronously before the app. Observation only; no identity or exam writes.
(function () {
  'use strict';
  try {
  if(typeof window==='undefined'||typeof document==='undefined')return;
  const win=window,doc=document,cfg=win.TERM_TEST_APP_CONFIG,slug=win.TERM_TEST_CONFIG?.slug;
  if(cfg?.EXAM_JOURNAL_ENABLED!==true||typeof slug!=='string'||win.EXAM_JOURNAL_STARTUP)return;
  const script=doc.currentScript,standalone=new URL(script.src).pathname.endsWith('/exam-journal/lobby-capture.js');
  const bridgeUrl=new URL((standalone?'./':'../shared/exam-journal/')+'bridge-term1-k56-paper-browser-cloud-v1-jr1.mjs',script.src).href;
  const endpoint=cfg.EXAM_JOURNAL_BASE_URL||(slug.startsWith('substitute-')
    ?new URL(cfg.API_BASE_URL,win.location.href).origin+'/substitute-journal-api/'+slug
    :cfg.API_BASE_URL+'/api/term-tests/'+slug);
  const controls=['bootstrapStudent','studentSelect','studentName','classCode','bootstrapClass'];
  const changes=new Set(['bootstrap-change-remembered-student','change-remembered-student','termTestChangeStudent','bootstrapChangeStudent','miniPaperChange','changeStudent','changeStudentButton']);
  const lobbyActions=new Set(['confirmIdentity','bootstrapConfirm','bootstrapConfirmPrefilled','bootstrapStart','bootstrapPreview','bootstrapRetry','bootstrapContinue','miniPaperEnter']);
  const queue=[],last=new Map(),listeners=[];
  let openIdentityDialog=null,dialogClass='',dialogSignature='',dialogCheckedAt=0;
  let bridge=null,loading=false,busy=false,stopped=false,bytes=0,lost=0,ordinal=0,nextTry=0;
  const classCode=()=>{
    const value=doc.getElementById('classCode')?.value||doc.getElementById('bootstrapClass')?.value
      ||new URL(win.location.href).searchParams.get('class')||'';
    const code=String(value).trim().toUpperCase();return /^[A-Z0-9_-]{1,60}$/.test(code)?code:'';
  };
  function enqueue(type,data,capturedClass=classCode()){
    try{
      if(stopped)return;
      const row={type,data:{...data,stage:'initialization',checkpointState:{...data.checkpointState,
        observedAt:new Date().toISOString(),captureOrdinal:++ordinal,attribution:'unconfirmed',classCodeAtObservation:capturedClass,
        captureVersion:'20261024-startup-v2'}},classCode:capturedClass};
      const size=JSON.stringify(row).length*2;
      // Includes the in-flight batch. An unavailable journal cannot grow this queue.
      if(queue.length>=128||bytes+size>64*1024){lost++;return;}
      queue.push({row,size});bytes+=size;void drain();
    }catch{}
  }
  function selection(element){
    return {value:String(element.value||'').slice(0,160),
      label:element.tagName==='SELECT'?String(element.selectedOptions?.[0]?.textContent||'').trim().slice(0,160):''};
  }
  function scanIdentityDialog(){
    const dialog=doc.querySelector('#identityConfirm[open],.cbt-identity-confirmation-dialog[open]');
    const same=dialog===openIdentityDialog;
    if(!same&&openIdentityDialog){
      enqueue('dialog_observed',{action:'identity_confirmation',outcome:'closed',identityConfirmed:false,
        checkpointState:{presentation:'html_dialog'}},dialogClass);
      openIdentityDialog=null;dialogSignature='';
    }
    if(!dialog)return;
    const now=performance.now();
    // Reuse the existing one-second scan. Coalesce layout storms before reading geometry.
    if(same&&now-dialogCheckedAt<1000)return;
    if(!same){openIdentityDialog=dialog;dialogClass=classCode();}
    dialogCheckedAt=now;
    const rect=dialog.getBoundingClientRect(),visual=win.visualViewport;
    const viewport={width:win.innerWidth,height:win.innerHeight,dpr:win.devicePixelRatio};
    const left=visual?.offsetLeft||0,top=visual?.offsetTop||0;
    const width=visual?.width??viewport.width,height=visual?.height??viewport.height;
    if(visual)Object.assign(viewport,{visualWidth:Math.round(width),visualHeight:Math.round(height),
      visualScale:Math.round(visual.scale*100)/100,visualLeft:Math.round(left),visualTop:Math.round(top)});
    const style=win.getComputedStyle(dialog);
    let visibility='inside_viewport';
    if(!rect.width||!rect.height||dialog.checkVisibility?.({opacityProperty:true,visibilityProperty:true})===false||style.visibility==='hidden'||style.visibility==='collapse'||Number(style.opacity)===0)visibility='hidden';
    else if(rect.right<=left||rect.bottom<=top||rect.left>=left+width||rect.top>=top+height)visibility='outside_viewport';
    else if(rect.left<left-1||rect.top<top-1||rect.right>left+width+1||rect.bottom>top+height+1)visibility='partly_outside';
    const checkpointState={presentation:'html_dialog',visibility,rect:{x:Math.round(rect.x),y:Math.round(rect.y),
      width:Math.round(rect.width),height:Math.round(rect.height)}};
    const signature=JSON.stringify({viewport,checkpointState});
    if(signature===dialogSignature)return;
    const outcome=dialogSignature?'updated':'opened';dialogSignature=signature;
    enqueue('dialog_observed',{action:'identity_confirmation',outcome,identityConfirmed:false,viewport,checkpointState},dialogClass);
  }
  function scan(cause,event){
    try{
      try{scanIdentityDialog();}catch{}
      for(const id of controls){
        const el=doc.getElementById(id);if(!el||!el.matches('input,select,textarea')||el.type==='password')continue;
        const selected=selection(el),state={...selected,disabled:!!el.disabled,count:el.options?.length||0},old=last.get(id);
        if(old&&JSON.stringify(old)===JSON.stringify(state))continue;
        last.set(id,state);
        const selectedChanged=old&&old.value!==state.value;
        enqueue('identity_observed',{fieldId:'identity:'+id,action:selectedChanged?'selection_changed':'selection_observed',
          identityConfirmed:false,trusted:event?.isTrusted===true,disabled:state.disabled,cause,
          checkpointState:{source:event?(event.isTrusted?'user_event':'synthetic_event'):'programmatic_or_initial',
            selected,previous:old?{value:old.value,label:old.label}:null,optionCount:state.count}});
      }
    }catch{}
  }
  async function drain(){
    if(stopped||busy||Date.now()<nextTry||!queue.length)return;
    const code=queue[0].row.classCode||classCode();
    if(!code)return; // Wait for a class hint; do not send an invalid/imagined class proof.
    if(!bridge){
      if(loading)return;loading=true;
      try{
        const {connectExamJournal}=await import(bridgeUrl);
        if(stopped)return;
        bridge=connectExamJournal({enabled:true,endpoint,testSlug:slug,build:cfg.EXAM_JOURNAL_BUILD||'unknown',adoptExistingState:false,
          getState:()=>({stage:'initialization',classCode:classCode(),generation:0,drafts:{}})});
      }catch{nextTry=Date.now()+5000;}finally{loading=false;}
      if(!bridge||stopped)return;
    }
    // Class is captured at observation time. Never move old rows onto a later student/class.
    const batch=queue.filter(item=>!item.row.classCode||item.row.classCode===code).slice(0,32),lostAtStart=lost;
    const rows=batch.map(({row})=>row.classCode?row:{...row,data:{...row.data,
      checkpointState:{...row.data.checkpointState,scopeClassSource:'later_page_hint'}}});
    try{
      // With a warm ticket this path is synchronous, including in pagehide. No
      // await/IndexedDB operation may get between an observation and the exit send.
      if(bridge.recordInitializationNow(rows,{classCode:code,lostCount:lostAtStart})){
        for(const item of batch){const index=queue.indexOf(item);if(index>=0){queue.splice(index,1);bytes-=item.size;}}
        lost-=lostAtStart;
        if(queue.length)queueMicrotask(()=>void drain());
        return;
      }
      busy=true;await bridge.prepareInitialization({classCode:code});
    }catch{nextTry=Date.now()+5000;}finally{busy=false;}
    if(Date.now()>=nextTry)void drain();
  }
  function listen(target,type,fn){const safe=event=>{try{fn(event);}catch{}};target.addEventListener(type,safe,true);listeners.push(()=>target.removeEventListener(type,safe,true));}
  const lifecycle=event=>{scan(event.type);enqueue('state_observed',{action:event.type,checkpointState:{readyState:doc.readyState}});};
  for(const type of ['DOMContentLoaded','load','pageshow'])listen(type==='DOMContentLoaded'?doc:win,type,lifecycle);
  for(const type of ['focusin','focusout','click'])listen(doc,type,event=>{
    const el=event.target;if(!controls.includes(el?.id))return;
    scan(type,event);enqueue(type==='click'?'field_clicked':type==='focusin'?'field_focused':'field_blurred',
      {fieldId:'identity:'+el.id,action:type,trusted:event.isTrusted===true,identityConfirmed:false,checkpointState:{selected:selection(el)}});
  });
  listen(doc,'change',event=>{if(controls.includes(event.target?.id))scan('change',event);});
  listen(doc,'click',event=>{
    const el=event.target?.closest?.('button');if(!el||(!changes.has(el.id)&&!lobbyActions.has(el.id)))return;
    scan('before_lobby_action',event);enqueue('button_clicked',{action:changes.has(el.id)?'change_learner_requested':el.id,label:String(el.textContent||'').trim().slice(0,160),
      disabled:!!el.disabled,trusted:event.isTrusted===true,identityConfirmed:false,checkpointState:{controlId:el.id}});
  });
  function departure(type,event){
    scan(type);
    enqueue(type==='pagehide'?'page_hidden':'page_visibility',{
      ...(type==='pagehide'?{persisted:!!event.persisted}:{visibility:doc.visibilityState}),
      checkpointState:{readyState:doc.readyState,visibilityState:doc.visibilityState,cause:type}});
    // A visibility hint is distinct from a proven pagehide (including BFCache).
    // Both are best effort; no navigation is blocked or delayed to wait for ACK.
    if(type==='pagehide'||doc.visibilityState==='hidden')void bridge?.recorder.flush({force:true,keepalive:true});
  }
  listen(win,'pagehide',event=>departure('pagehide',event));
  listen(doc,'visibilitychange',event=>departure('visibilitychange',event));
  const mutation=new MutationObserver(()=>scan('dom_updated'));
  mutation.observe(doc.body||doc.documentElement,{childList:true,subtree:true,attributes:true,attributeFilter:['disabled','selected','open']});
  // A programmatic .value restore need not emit a DOM mutation or change event.
  const timer=win.setInterval(()=>{scan('periodic_snapshot');void drain();},1000);
  win.EXAM_JOURNAL_STARTUP={
    snapshot:scan,
    startRequest(route,options={}){
      try{
        const url=new URL(route,win.location.href),safe=url.pathname.replace(/[0-9a-f]{8}-[0-9a-f-]{27,}/gi,':id').slice(0,240);
        const requestId=crypto.randomUUID(),began=performance.now(),capturedClass=classCode();
        enqueue('request_started',{requestId,route:safe,method:String(options.method||'GET').slice(0,12)},capturedClass);
        let done=false;return {done(result,error,status){if(done)return;done=true;
          enqueue(error?'request_failed':'request_finished',{requestId,route:safe,durationMs:performance.now()-began,
            ...(Number.isInteger(status)?{status}:{}),operationStatus:error?'client_handler_failed':'client_handler_returned',
            errorCode:error?String(error.name||'Error').slice(0,80):''},capturedClass);scan('request_finished');}};
      }catch{return null;}
    },
    status:()=>({queued:queue.length,bytes,lostCount:lost}),
    stop(){stopped=true;clearInterval(timer);mutation.disconnect();for(const remove of listeners)remove();queue.length=0;bytes=0;}
  };
  enqueue('state_observed',{action:'capture_started',checkpointState:{readyState:doc.readyState}});scan('capture_started');
  } catch {} // An observer initialization failure must not escape into the host script.
}());
// END GENERATED EXAM JOURNAL STARTUP v1
