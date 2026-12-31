/* Kết nối máy chủ thử: lưu tuần tự theo revision và mutation ID bền qua retry.
   Nháp dự phòng ở thiết bị không được báo là đã lưu máy chủ. Phản hồi chỉ đọc
   đúng attempt của phiên hiện hành; đổi người hủy kết quả đang chờ ở màn cũ. */
(function(){
  'use strict';
  if(new URLSearchParams(location.search).get('server')!=='1'&&!window.READING67_API_BASE)return;
  const prefix=window.READING67_API_BASE||new URL('../api/reading-skills67',location.href).pathname;
  const observerModule=new URL('../shared/test-state-observer.mjs?v=20261101-state1',document.currentScript?.src||new URL('web-client.js',location.href)).href;
  const journalModule=new URL('journal.mjs?v=20261117-rh-route-r1',document.currentScript?.src||new URL('web-client.js',location.href)).href;
  let revision=0,identity=null,content=null,pending=null,processing=null,timer=null,pollTimer=null,generation=0,backupKey='',submitKey='',access=null,runNo=1,initialHistory=null;
  const state={status:'loading',savedAt:null,error:null,conflict:false,completeness:null,homework:null};
  let homeworkTimer=null,homeworkRead=0;
  let observer=null,observerTimer=null,observerStarting=false,observerCleanup=null,observationGeneration=0,unsupported=false,blocked=null,watchedId=null,watchedUpdate=null,lastAttempt=null,lastVisible=null;
  const visibleAttempt=value=>JSON.stringify([value.attemptId,value.status,value.errorCode,value.snapshot,value.result,value.validationProgress,value.recovery]);
  let practiceWatch=null,practiceFrame=null;
  let journal=null,journalBinding=null,journalEpoch=0;
  function bindJournal(context){
    const epoch=++journalEpoch;journalBinding=null;
    if(!context||context.ownerId!==identity?.ownerId||context.courseId!==identity?.courseId||context.runNo!==runNo){
      journal?.stop();journal=null;return;
    }
    if(journal){journalBinding=journal.bind(context);return;}
    void import(journalModule).then(module=>{
      if(epoch!==journalEpoch)return;
      journal=module.startReadingHomeworkJournal(prefix+'/journal-events');journalBinding=journal.bind(context);
    }).catch(()=>{});
  }
  function deliverPractice(frame,id){
    practiceFrame={frame,id};const watch=practiceWatch;if(!watch)return;
    const value=watch.attemptId?(watch.attemptId===id?frame.attemptPractice:null):frame.practice;if(!value)return;
    const signature=JSON.stringify(value);if(signature===watch.last)return;watch.last=signature;watch.update(value);
  }
  function practiceFallback(){practiceFrame=null;practiceWatch?.fallback?.();}
  const usesObservation=()=>!unsupported&&!blocked&&access?.config?.capabilities?.stateStream===true;
  function closeObservation(){observationGeneration++;practiceFrame=null;clearTimeout(observerTimer);observerTimer=null;observerStarting=false;observerCleanup?.();observerCleanup=null;observer?.close();observer=null;}
  function revoke(value){if(blocked)return;blocked=value;closeObservation();generation++;homeworkRead++;clearTimeout(timer);clearTimeout(pollTimer);clearTimeout(homeworkTimer);state.accessRevoked=value;state.error=value.code;state.status='error';emit();window.dispatchEvent(new CustomEvent('reading67:access-revoked',{detail:value}));}
  function reportAttemptConnectionError(callback,error){lastVisible=null;callback?.({status:'connection_error',errorCode:error.code});}
  function deliverAttempt(value){const next=visibleAttempt(value);if(lastVisible===next)return;lastVisible=next;watchedUpdate?.(value);}
  function restartObservation(){
    if(!usesObservation())return false;
    closeObservation();observerStarting=true;const version=observationGeneration,scope=generation,id=watchedId,callback=watchedUpdate;
    observerTimer=setTimeout(async()=>{
      observerTimer=null;
      try{
        const {createTestStateObserver}=await import(observerModule);if(version!==observationGeneration||blocked)return;
        const active=()=>version===observationGeneration&&scope===generation&&!blocked;
        const path=prefix+(access?.teacher?window.Reading67Access.teacherPath:''),query=id?'?attemptId='+encodeURIComponent(id):'';
        let desired=null,applied=null,loading=false,retryTimer=null,detailEpoch=0,acceptedAttempt=null;const attemptController=new AbortController();
        observerCleanup=()=>{clearTimeout(retryTimer);attemptController.abort();};
        async function loadAttempt(){
          if(loading||!id)return;loading=true;let readEpoch=detailEpoch;
          try{while(active()&&desired!==applied){const target=desired;readEpoch=detailEpoch;const value=await getAttempt(id,{signal:attemptController.signal});if(!active())return;if(target===desired&&readEpoch===detailEpoch){applied=target;acceptedAttempt=value;deliverAttempt(value);}}}
          catch(error){if(active()&&readEpoch===detailEpoch){if([401,403,423].includes(error.status)){revoke({code:error.code,status:error.status});return;}reportAttemptConnectionError(callback,error);clearTimeout(retryTimer);retryTimer=setTimeout(()=>{if(active())void loadAttempt();},Math.max(4000,error.retryAfterMs||0));}}
          finally{loading=false;}
        }
        // Khi cần REST dự phòng cho bài đang chờ, đọc hai nguồn độc lập cùng lúc.
        // Vẫn trả nguyên snapshot đầy đủ; bài kết thúc chỉ còn đọc trạng thái gọn.
        async function pollState({signal}){
          const statusRead=request(path+'/status'+query,{signal},false);
          const knownAttempt=acceptedAttempt||lastAttempt;
          if(!id||knownAttempt?.attemptId===id&&!['queued','processing'].includes(knownAttempt.status))return statusRead;
          const [value,attempt]=await Promise.all([statusRead,getAttempt(id,{signal})]);
          if(attempt.attemptId!==id)throw Object.assign(Error('ATTEMPT_IDENTITY_MISMATCH'),{code:'ATTEMPT_IDENTITY_MISMATCH',status:409});
          return {...value,status:attempt.status,errorCode:attempt.errorCode,revision:JSON.stringify([value.revision,visibleAttempt(attempt)]),polledAttempt:attempt};
        }
        observer=createTestStateObserver({url:path+'/events'+query,headers:{...window.Reading67Access?.headers},poll:pollState,
          onState(value){
            if(!active())return;state.trackingError=null;
            deliverPractice(value,id);
            if(access?.config?.homeworkEnabled&&!access.teacher){const jobs=value.jobs||[],last=jobs.filter(j=>j.kind==='status').at(-1),cta=jobs.find(j=>j.kind==='cta');const next={status:last?.status||'not_started',cta:cta?.status||'pending',jobs,hasTarget:value.hasDocumentTarget};if(JSON.stringify(next)!==JSON.stringify(state.homework)){state.homework=next;emit();}}
            if(id&&value.attemptId===id){desired=JSON.stringify([id,value.status,value.errorCode,value.resultRevision,value.validationRevision,value.recoveryRevision]);if(value.polledAttempt?.attemptId===id){detailEpoch++;acceptedAttempt=value.polledAttempt;
              // Hai GET song song không cùng snapshot: không gắn revision metadata vào chi tiết.
              desired=applied=JSON.stringify(['polled',visibleAttempt(value.polledAttempt)]);deliverAttempt(value.polledAttempt);
            }else if(desired===applied&&acceptedAttempt)deliverAttempt(acceptedAttempt);else void loadAttempt();}
          },
          onUnavailable(value){if(active()){state.trackingError=value.code;if(practiceWatch){practiceWatch.last=null;practiceWatch.update({status:'unavailable',message:'Chưa đọc được trạng thái link; bài đang viết vẫn được giữ.'});}reportAttemptConnectionError(callback,value);}},
          onRevoked(value){if(active())revoke(value);},
          onUnsupported(){if(!active())return;unsupported=true;closeObservation();practiceFallback();refreshHomework();if(watchedId&&watchedUpdate)legacyPoll(watchedId,watchedUpdate,generation);}
        });
        observerStarting=false;
      }catch{if(version!==observationGeneration)return;observerStarting=false;unsupported=true;practiceFallback();refreshHomework();if(watchedId&&watchedUpdate)legacyPoll(watchedId,watchedUpdate,generation);}
    },0);
    return true;
  }
  function emit(){window.dispatchEvent(new CustomEvent('reading67:server-state',{detail:{...state,revision}}));}
  async function request(url,options={},repeat=true,observation){
    let response;
    if(blocked)throw Object.assign(new Error(blocked.code),{code:blocked.code,status:blocked.status});
    let observe;try{observe=observation?.binding?.begin(observation);}catch{}
    const report=(...args)=>{try{observe?.(...args);}catch{}};
    try{response=await fetch(url,{credentials:'include',...options,headers:{'Content-Type':'application/json',...window.Reading67Access?.headers,...options.headers},signal:options.signal?AbortSignal.any([options.signal,AbortSignal.timeout(30000)]):AbortSignal.timeout(30000)});}
    catch(error){report('unknown');if(options.signal?.aborted)throw error;if(repeat)return request(url,options,false,observation);throw Object.assign(new Error('Mất kết nối máy chủ. Bản đang viết được giữ trên thiết bị.'),{code:'NETWORK_ERROR'});}
    let value;try{value=await response.json();}catch(error){report('unknown',response.status);throw error;}
    report(response.ok?'confirmed':'rejected',response.status,value?.revision??value?.draftRevision);
    if(!response.ok){const error=Object.assign(new Error(value.error),{code:value.error,details:value.details,status:response.status});const retry=response.headers.get('Retry-After');if(retry)error.retryAfterMs=/^\d+$/.test(retry)?Number(retry)*1000:Math.max(0,Date.parse(retry)-Date.now());throw error;}return value;
  }
  const json=(method,body)=>({method,body:JSON.stringify(body)});
  // Chỉ đọc trạng thái SQL; Google xử lý riêng. Không đổi ACK lưu bài khi Docs lỗi.
  async function refreshHomework(){
    if(blocked)return;
    if(usesObservation()){if(!observer&&!observerStarting)restartObservation();return;}
    if(!access?.config?.homeworkEnabled||access.teacher)return;
    const current=++homeworkRead;
    clearTimeout(homeworkTimer);
    try{const value=await request(prefix+'/homework',{},false);if(current!==homeworkRead)return;state.homework=value;}catch{if(current!==homeworkRead)return;state.homework={status:'unavailable'};}
    emit();const h=state.homework;
    if(h.status!=='not_started'&&h.status!=='blocked'&&!h.jobs?.some(j=>j.status==='blocked')&&!(h.status==='verified'&&h.cta==='verified'))homeworkTimer=setTimeout(refreshHomework,4000);
  }
  function bodyOf(source){return {answers:structuredClone(source.answers||{}),annotations:structuredClone(source.annotations||[]),notes:source.notes||'',flags:[...(source.flags||[])]};}
  const draftByteLength=operation=>new TextEncoder().encode(JSON.stringify(operation)).length;
  const draftByteLimit=250*1024;
  const largeDraftMessage='Nháp vượt dung lượng máy chủ. Rút ngắn hoặc xóa bớt Highlight/Note rồi thử lưu lại.';
  function annotationFits(source,candidate,replacedId){
    const body=bodyOf(source),items=body.annotations;
    const operation={body,baseRevision:revision,mutationId:'00000000-0000-0000-0000-000000000000'};
    body.annotations=replacedId?items.map(item=>item.id===replacedId?candidate:item):[...items,candidate];
    const size=draftByteLength(operation);
    if(size<=draftByteLimit-4096)return true;
    body.annotations=items;
    return Boolean(replacedId&&size<draftByteLength(operation));
  }
  // The draft for each open page has a different key. Saved operations keep
  // their original wire format. Only this page's slot is replaced on input.
  let backupWriter;
  let oldCopies=[],restoring=[],copyScope,ackScope;
  const backupScope=()=>encodeURIComponent(receiptScope());
  const writerPrefix=()=>backupKey+':writer:';
  const backupSlot=()=>writerPrefix()+(backupWriter??=crypto.randomUUID())+':'+backupScope();
  function saveBackup(){
    try{
      if(materialsTabs()){
        const key=backupSlot(),raw=JSON.stringify(pending);
        localStorage.setItem(key,raw);
        return {key,raw};
      }
      localStorage.setItem(backupKey,JSON.stringify(pending));
    }catch{state.error='Không lưu được bản dự phòng trên thiết bị.';}
  }
  function acknowledgeBackup(slot,op,scope){
    if(blocked||access?.teacher||scope!==receiptScope())return;
    const done=ackScope===scope&&restoring.some(x=>x.value.mutationId===op.mutationId);
    const rows=done?restoring.slice():[];
    if(done){restoring=[];ackScope=null;}
    if(slot)rows.push(slot);
    for(const row of rows){
      try{if(localStorage.getItem(row.key)===row.raw)localStorage.removeItem(row.key);}catch{}
    }
  }
  function draftCopies(){
    if(!oldCopies.length||access?.teacher||blocked||copyScope!==receiptScope())return [];
    return oldCopies.map(value=>structuredClone(value));
  }
  function loadBackups(draft,lesson){
    oldCopies=[];restoring=[];ackScope=null;copyScope=receiptScope();
    const source=JSON.stringify(bodyOf(draft.body||{})),prefix=writerPrefix(),suffix=':'+backupScope(),groups=new Map();
    const legacy=['tfng','green-roofs','matching_people','sentence_completion'].includes(content.type);
    const read=(key,old)=>{
      const raw=localStorage.getItem(key);
      let value;
      try{value=JSON.parse(raw);}catch{return;}
      if(!value?.body?.answers||typeof value.body.answers!=='object'||Array.isArray(value.body.answers)||
         typeof value.mutationId!=='string'||!value.mutationId||!Number.isSafeInteger(value.baseRevision)||value.baseRevision<0||
         value.runNo!==runNo||!Array.isArray(value.body.flags??[])||!Array.isArray(value.body.annotations??[]))return;
      if(value.contentVersion!=null&&value.contentVersion!==content.version)return;
      if(old&&value.contentVersion==null&&(contentRevisions.size>1||lesson.storageVersion&&lesson.storageVersion!==content.version))return;
      const body=JSON.stringify(bodyOf(value.body));
      if(body===source)return;
      if(!groups.has(body))groups.set(body,[]);
      groups.get(body).push({key,raw,value});
    };
    try{
      const keys=[];
      for(let i=0;i<localStorage.length;i++){
        const key=localStorage.key(i);
        if(key?.startsWith(prefix)&&key.endsWith(suffix)&&key.length>prefix.length+suffix.length)keys.push(key);
      }
      for(const key of keys)read(key,false);
      if(legacy){read(backupKey,true);read(backupKey+':conflict',true);}
      const rows=[...groups.values()];
      if(!rows.length)return false;
      const same=rows[0];
      if(rows.length===1&&same.every(x=>x.value.baseRevision===revision&&x.key!==backupKey+':conflict')&&!pendingSubmission()){
        const {body,mutationId}=same[0].value;
        pending={body,mutationId,baseRevision:revision,runNo,...(contentRevisions.size>1?{contentVersion:content.version}:{})};
        restoring=same;ackScope=copyScope;draft.body=body;state.status='dirty';return true;
      }
      oldCopies=rows.map(entries=>entries[0].value.body);
      state.error='Có bản chưa lưu trên thiết bị cần đối chiếu.';
    }catch{state.error='Chưa đọc được bản dự phòng. Giữ thẻ đang làm để đối chiếu.';}
    return false;
  }
  function schedule(source){
    if(access?.teacher||blocked)return false;
    pending={body:bodyOf(source),mutationId:crypto.randomUUID(),baseRevision:revision,runNo,
      ...(contentRevisions.size>1?{contentVersion:content.version}:{})};state.status='dirty';state.error=null;saveBackup();
    emit();clearTimeout(timer);timer=setTimeout(()=>flush().catch(()=>{}),500);return false;
  }
  async function flush(){
    if(blocked)throw Object.assign(new Error(blocked.code),{code:blocked.code,status:blocked.status});
    clearTimeout(timer);if(processing){await processing;return pending?flush():null;}
    if(state.conflict||(pending&&draftNotice()==='older'))throw Object.assign(new Error('Bản máy chủ đã thay đổi. Giữ bản đang viết và đối chiếu trước khi ghi tiếp.'),{code:'DRAFT_REVISION_CONFLICT'});
    if(!pending)return;
    const operation=pending,draftScope=materialsTabs()?receiptScope():null,draftGeneration=generation;operation.baseRevision=revision;const written=saveBackup();
    const wire={body:operation.body,mutationId:operation.mutationId,baseRevision:operation.baseRevision,
      ...(operation.contentVersion?{contentVersion:operation.contentVersion}:{})};
    if(draftByteLength(wire)>draftByteLimit){
      state.status='error';state.error=largeDraftMessage;emit();
      throw Object.assign(new Error(largeDraftMessage),{code:'DRAFT_TOO_LARGE'});
    }
    const captured=journalBinding;
    try{captured?.queued(operation.mutationId,operation.baseRevision);}catch{}
    state.status='saving';emit();
    processing=(async()=>{
      try{
        const url=prefix+'/draft'+(access?.config?.capabilities?.compactDraftAck?'?ack=compact-v1':'');
        const observation={binding:captured,kind:'draft.exchange',traceId:operation.mutationId,baseRevision:operation.baseRevision};
        const send=()=>request(url,json('PUT',wire),false,observation);
        let value;
        try{value=await send();}
        catch(error){
          if(error.code!=='NETWORK_ERROR')throw error;
          const latest=await request(prefix+'/draft',{},false);
          if((latest.runNo||1)!==runNo||latest.revision<wire.baseRevision)
            throw Object.assign(new Error('Bản nháp trên máy chủ đã đổi. Cần đối chiếu trước khi lưu.'),{code:'DRAFT_REVISION_CONFLICT'});
          // Replay the identical mutation. The server returns the prior receipt or enforces CAS.
          value=await send();
        }
        revision=value.revision;runNo=value.runNo||runNo;state.savedAt=value.savedAt;state.completeness=value.completeness;
        if(draftScope)acknowledgeBackup(written,operation,draftScope);
        if(pending===operation){pending=null;if(!draftScope)localStorage.removeItem(backupKey);state.status='saved';}
        else{pending.baseRevision=revision;saveBackup();state.status='dirty';}
        state.error=null;emit();refreshHomework();return value;
      }catch(error){
        if(materialsTabs()&&error.status===409&&error.code==='DRAFT_REVISION_CONFLICT'&&
           Number.isSafeInteger(error.details?.serverRevision)&&error.details.serverRevision>operation.baseRevision&&
           operation.runNo===runNo&&draftScope===receiptScope()&&draftGeneration===generation&&!blocked){
          markOlder(error.details.serverRevision);
        }
        state.status='error';state.error=error.code||error.message;state.conflict=['DRAFT_REVISION_CONFLICT','LESSON_VERSION_CHANGED'].includes(error.code);emit();throw error;}
    })();
    try{await processing;}finally{processing=null;}
    if(pending)return flush();
  }
  const contentRevisions=new Map();
  function cacheContents(lesson){
    contentRevisions.clear();
    for(const entry of [lesson.content,lesson.alternateContent]){
      if(entry?.code===lesson.content.code&&entry.version)contentRevisions.set(entry.version,entry);
    }
  }
  function contentFor(version){
    if(!version)return content;
    const view=contentRevisions.get(version);
    if(!view)throw new Error('Chưa tải được phiên bản của lượt này. Hãy tải lại trang.');
    return view;
  }
  const module67=new URL('./k67.mjs?v=2712a&hint=cb6a442d8806',document.currentScript?.src||location.href).href;
  async function initialize(){
    access=await window.Reading67Access?.open();
    if(access?.teacher){const w=access.work;identity=w.identity;
    if(w.content.mn2||w.content.mi2){
      // Trang khôi phục có thể giữ cả iframe và kết luận của phiên trước.
      window.addEventListener('pagehide',event=>{
        if(!event.persisted)return;
        document.body.replaceChildren();
        document.body.inert=true;
        document.body.hidden=true;
      },{once:true});
      window.addEventListener('pageshow',event=>{
        if(event.persisted)location.reload();
      });
    }
    if(w.supportReport67&&!w.content.sc3){
     const note=document.createElement('aside');note.textContent=w.supportReport67;note.setAttribute('role','note');document.body.prepend(note);
    }
    cacheContents(w);content=w.content;revision=w.draft.revision;runNo=w.draft.runNo||1;state.savedAt=w.draft.savedAt;state.status='saved';initialHistory=w;refreshHomework();return {content,identity,draft:w.draft,history:w.attempts,teacher:true,supportReport67:w.supportReport67,readonly:w.readonly,config:access.config};}
    let lesson;
    try{lesson=await request(prefix+'/lesson',{},false);}catch(error){if(error.status!==401||!access?.legacy)throw error;await request('/_preview/session',json('POST',{person:'A'}));lesson=await request(prefix+'/lesson');}
    if(lesson.prepare67){
      const owner=lesson.identity;
      await (await import(module67)).prepare67(data=>request(prefix+'/support67',json('POST',{...data,run67:lesson.run67}),false));
      lesson=await request(prefix+'/lesson',{},false);
      if(lesson.prepare67||lesson.identity.ownerId!==owner.ownerId||lesson.identity.courseId!==owner.courseId)throw Error('Lượt đã thay đổi. Hãy mở lại bài từ lớp.');
    }
    if(lesson.butterflies){
      if(!window.ButterfliesUI)throw Error('Trang đã có bản mới. Hãy tải lại để tiếp tục bài Butterflies.');
      lesson=await window.ButterfliesUI.load(lesson,
        input=>request(prefix+'/butterflies/progress',json('POST',input)),
        ()=>request(prefix+'/lesson'));
    }
    identity=lesson.identity;cacheContents(lesson);content=lesson.content;
    if(lesson.transfer67){
      const owner=identity;
      void (await import(module67)).prepare67(data=>request(prefix+'/support67',json('POST',{...data,run67:lesson.run67}),false),()=>identity===owner&&!blocked).catch(()=>{});
    }
    if(lesson.gloss67?.length){
      const owner=identity;
      const live=()=>identity===owner&&!blocked;
      (await import(module67)).bindGloss(lesson.gloss67,live,index=>{
       if(live())void request(prefix+'/support67',json('POST',{action:'signal',event:'lookup',index,run67:lesson.run67}),false).catch(()=>{});
      });
    }
    backupKey='reading67-web-backup:'+identity.ownerId+':'+(['tfng','green-roofs','matching_people','sentence_completion'].includes(content.type)?identity.courseId+':':'')+content.code+':'+(lesson.storageVersion||content.version);
    submitKey=backupKey+':submit';
    // Bản cũ có thể chưa ghi được lên máy chủ lần nào. Xét đúng người, lớp và lượt.
    const informationState=content.mi2?await information():null;
    const openInformation=()=>({content,identity,learningSupport:lesson.learningSupport,
      draft:{body:{},revision:informationState.revision},history:informationState.state.history});
    if(informationState){
      let candidate=false;
      try{for(let i=0;i<localStorage.length;i++)if(localStorage.key(i)?.startsWith(writerPrefix())){candidate=true;break}}
      catch{throw Error('Chưa đọc được nháp trên thiết bị. Giữ thẻ đang làm và cho phép lưu trữ để tiếp tục.')}
      if(!candidate)return openInformation();
    }
    const [draftReceipt,history]=await Promise.all([request(prefix+'/draft'),request(prefix+'/attempts')]);
    const {readingJournal,...draft}=draftReceipt;
    content=contentFor(draft.contentVersion);
    revision=draft.revision;runNo=draft.runNo||1;initialHistory=history;state.savedAt=draft.savedAt;state.completeness=draft.completeness;state.status='saved';
    bindJournal(readingJournal);
    let restored=false;
    if(materialsTabs())restored=loadBackups(draft,lesson);
    else try{const backup=JSON.parse(localStorage.getItem(backupKey)||'null');
      if(backup?.body&&backup.baseRevision===revision&&(backup.runNo===undefined||backup.runNo===runNo)){pending=contentRevisions.size>1?{...backup,contentVersion:content.version}:backup;draft.body=backup.body;state.status='dirty';restored=true;}
      else if(backup?.body&&JSON.stringify(backup.body)!==JSON.stringify(draft.body)){
        // Preserve the unsent revision if an edit starts a new local draft.
        localStorage.setItem(backupKey+':conflict',JSON.stringify(backup));
        state.error='Có bản chưa lưu trên thiết bị cần đối chiếu.';
      }
    }catch{}
    if((lesson.content.mn2||informationState)&&(restored||oldCopies.length)){
      const started=informationState?informationState.revision:(await request(prefix+'/mn2/state',{cache:'no-store'},false)).draft.revision;
      if(started){
        pending=null;restoring=[];restored=false;state.status='saved';
        window.alert('Có nháp cũ chưa gửi trên thiết bị. Bài mới đã có dữ liệu. Nháp cũ vẫn được giữ riêng để giáo viên hỗ trợ đối chiếu.');
      }else{
        content={...content,mn2:false,mi2:false};
        contentRevisions.set(content.version,content);
      }
    }
    if(informationState&&content.mi2!==false)return openInformation();
    emit();refreshHomework();return {content,identity,draft,history:history.attempts,restored,config:access?.config,learningSupport:lesson.learningSupport&&lesson.gloss67?.length?
      {...lesson.learningSupport,assignedGloss:true,glossary:{spans:{}}}:lesson.learningSupport,
      butterflies:lesson.butterflies&&lesson.gloss67?.length?
      {...lesson.butterflies,assignedGloss:true,glossary:null}:lesson.butterflies};
  }
  const receiptScope=()=>JSON.stringify([identity.ownerId,identity.courseId,content.code,content.version,runNo]);
  const receiptPrefix=()=> 'reading67-submit-pending:'+receiptScope()+':';
  // All tabs share a single command name for this student, class, lesson,
  // content version and run. A page-private draft is never a command key.
  const commandKey=()=>materialsTabs()?'reading67-web-command:'+receiptScope()+':submit':submitKey;
  // Another tab can remove its marker before this tab receives the event.
  // Keep the operation, never the answers. Removal alone is not a receipt.
  let peer;
  const refusedOperations=new Set(),confirmedOperations=new Set(),supersededOperations=new Set();
  const operationKey=op=>JSON.stringify([receiptScope(),op.requestId,op.revision,op.runNo,op.instance??null]);
  const terminalRefusal=op=>op?.status==='refused'&&op.httpStatus===409&&op.errorCode==='DRAFT_REVISION_CONFLICT'&&op.scope===receiptScope();
  const materialsTabs=()=>typeof document!=='undefined'&&document.body?.hasAttribute?.('data-receipt-tabs')===true;
  let outdated;
  function draftNotice(){
    if(!materialsTabs()||!identity||!content||access?.teacher||blocked)return '';
    if(outdated?.scope===receiptScope()&&revision<outdated.serverRevision)return 'older';
    return activePeer()?.rejected?'review':'';
  }
  function acknowledgeDraft(){
    if(draftNotice()==='review')peer=null;
  }
  // The server explicitly rejected this exact submit. A missing marker or a GET
  // without a receipt is never evidence of rejection.
  function markOlder(serverRevision){
    outdated={scope:receiptScope(),serverRevision};
    if(pending)saveBackup();
    emit();
  }
  // Compare the entire outstanding operation. A delayed reply can share its
  // storage key with a different attempt or revision. Never clear that entry.
  function matchesOutstanding(submitted,accepted=false){
    const {scope,key,op,owner,epoch}=submitted;
    if(!materialsTabs()||blocked||identity!==owner||access?.teacher||scope!==receiptScope()){
      throw Object.assign(waitingReceipt(),{staleSubmitGate:true});
    }
    if(epoch!==generation||supersededOperations.has(operationKey(op)))throw waitingReceipt();
    try{
      if(localStorage.getItem(commandKey())!==JSON.stringify({revision:op.revision,requestId:op.requestId}))throw waitingReceipt();
      const stored=localStorage.getItem(key);
      if(accepted&&stored===null){
        const other=activePeer();
        if(other&&other.op.requestId===op.requestId&&operationKey(other.op)!==operationKey(op))throw waitingReceipt();
        return false; // A peer may have verified this receipt before the response.
      }
      if(stored!==JSON.stringify(op))throw waitingReceipt();
    }catch{throw waitingReceipt();}
    return true;
  }
  function declineObsolete(error,submitted){
    const {key,op}=submitted;
    const newer=error.details?.serverRevision;
    if(error.code!=='DRAFT_REVISION_CONFLICT'||!Number.isSafeInteger(newer)||newer<=op.revision||
       revision!==op.revision||pending||state.status!=='saved')throw waitingReceipt();
    matchesOutstanding(submitted);
    try{
      // Carry only version metadata on the removal event, never a draft.
      const terminal={...op,scope:submitted.scope,status:'refused',httpStatus:409,errorCode:error.code,serverRevision:newer};
      const terminalRaw=JSON.stringify(terminal);
      localStorage.setItem(key,terminalRaw);
      refusedOperations.add(operationKey(op));
      if(localStorage.getItem(key)===terminalRaw)localStorage.removeItem(key);
    }catch{throw waitingReceipt();}
    markOlder(newer);
  }
  function activePeer(){
    return peer&&!blocked&&!access?.teacher&&peer.scope===receiptScope()?peer:null;
  }
  function observeSubmission(event){
    if(!identity||!content||blocked||access?.teacher||!event.key?.startsWith(receiptPrefix()))return false;
    let op;
    try{op=JSON.parse(event.newValue??event.oldValue);}catch{return false;}
    if(!op?.requestId||event.key!==receiptPrefix()+op.requestId||op.runNo!==runNo||
       !Number.isSafeInteger(op.revision)||op.revision<1||(op.instance!==undefined&&(typeof op.instance!=='string'||!op.instance)))return false;
    const previous=activePeer(),signature=operationKey(op);
    let raw=null;
    if(materialsTabs()){
      try{raw=localStorage.getItem(event.key);}catch{return false;}
    }
    if(raw!==null){
      let stored;try{stored=JSON.parse(raw);}catch{return false;}
      if(!stored||operationKey(stored)!==signature)return false;
      if(previous&&previous.op.requestId===op.requestId&&previous.op.revision===op.revision
        &&operationKey(previous.op)!==signature)supersededOperations.add(operationKey(previous.op));
    }else if(previous&&previous.op.requestId===op.requestId&&previous.op.revision===op.revision
      &&operationKey(previous.op)!==signature)return false;
    if(supersededOperations.has(signature))return false;
    if(terminalRefusal(op)){
      // A delayed event must describe the same local delivery. An event for
      // another class, an older page, or a bare deletion is not a refusal.
      if(!materialsTabs()||!op.instance||!Number.isSafeInteger(op.serverRevision)||op.serverRevision<=op.revision||
         refusedOperations.has(signature)||confirmedOperations.has(signature))return false;
      if(raw!==null?raw!==JSON.stringify(op):event.newValue!==null)return false;
      if(previous){
        if(previous.epoch!==generation)return false;
        if(operationKey(previous.op)!==signature&&!supersededOperations.has(operationKey(previous.op)))return false;
      }
      refusedOperations.add(signature);
      peer={scope:receiptScope(),op,confirmed:false,rejected:true,epoch:generation};
      if(revision<op.serverRevision)markOlder(op.serverRevision);
      return true;
    }
    if(op.status==='refused'||op.declined||refusedOperations.has(signature)||confirmedOperations.has(signature))return false;
    if(previous?.op.requestId===op.requestId&&previous.op.revision>op.revision)return false;
    if(previous&&operationKey(previous.op)===signature)return !previous.confirmed&&!previous.rejected;
    peer={scope:receiptScope(),op,confirmed:false,epoch:generation};
    return true;
  }
  const peerReceived=()=>!!activePeer()?.confirmed;
  function pendingSubmission(){
    if(!identity||!content||access?.teacher)return null;
    const prefix=receiptPrefix();
    for(let i=0;i<localStorage.length;i++){
      const key=localStorage.key(i);
      if(!key?.startsWith(prefix))continue;
      const data=JSON.parse(localStorage.getItem(key));
      if(!data?.requestId||key!==prefix+data.requestId||data.runNo!==runNo||!Number.isSafeInteger(data.revision)||data.revision<1)
        throw Error('Không đọc được thông tin lần nộp đang chờ.');
      if(terminalRefusal(data))observeSubmission({key,newValue:JSON.stringify(data)});
      if(refusedOperations.has(operationKey(data))||supersededOperations.has(operationKey(data)))continue;
      return data;
    }
    const other=activePeer();
    return other&&!other.confirmed&&!other.rejected&&!supersededOperations.has(operationKey(other.op))?other.op:null;
  }
  function waitingReceipt(){
    return Object.assign(Error('Chưa xác nhận được máy chủ đã nhận bài.'),{code:'SUBMIT_UNKNOWN'});
  }
  async function checkSubmission(){
    const op=pendingSubmission();
    if(!op)return null;
    const scope=receiptScope(),key=receiptPrefix()+op.requestId;
    const other=activePeer();
    const matches=other&&operationKey(other.op)===operationKey(op);
    const current=()=>{
      if(blocked||scope!==receiptScope()||refusedOperations.has(operationKey(op))||supersededOperations.has(operationKey(op)))return false;
      const raw=localStorage.getItem(key);
      return raw===null?matches&&activePeer()===other:raw===JSON.stringify(op);
    };
    if(!current())return null;
    const query=new URLSearchParams({requestId:op.requestId,revision:op.revision,runNo:op.runNo});
    const answer=await request(prefix+'/submit-receipt?'+query,{cache:'no-store'},false);
    const r=answer?.receipt;
    if(!current()||answer?.ok!==true||!r||r.requestId!==op.requestId||r.revision!==op.revision||
       r.runNo!==op.runNo||!r.attemptId||!Number.isSafeInteger(r.draftRevision)||r.draftRevision<1)return null;
    if(materialsTabs()&&r.draftRevision!==op.revision)return null;
    const attempt=await request(prefix+'/attempts/'+encodeURIComponent(r.attemptId),{cache:'no-store'},false);
    if(!current()||attempt?.attemptId!==r.attemptId||attempt.runNo!==op.runNo||
       attempt.draftRevision!==r.draftRevision||!attempt.status)return null;
    const fromPeer=matches&&activePeer()===other;
    if(fromPeer)other.confirmed=true;
    confirmedOperations.add(operationKey(op));
    localStorage.removeItem(key);
    return {attempt,fromPeer:!!fromPeer,unchanged:!pending&&state.status==='saved'&&revision===op.revision&&revision===r.draftRevision};
  }
  const readSubmitted=id=>request(prefix+'/attempts/'+encodeURIComponent(id),{cache:'no-store'},false);
  async function submitReviewed(valid,verify){
    if(typeof valid!=='function'||!valid())throw Object.assign(Error('Nháp đã thay đổi. Hãy kiểm tra lại.'),{code:'REVIEW_CHANGED'});
    return submit(valid,verify);
  }
  async function submit(valid,verify){
    if(pendingSubmission())throw waitingReceipt();
    if(draftNotice())throw Object.assign(Error('Cần xem lại bản nháp.'),{code:'CHECK_DRAFT'});
    await flush();
    if(pendingSubmission()||draftNotice())throw waitingReceipt();
    if(verify){
      const changed=()=>Object.assign(Error('Nháp đã thay đổi. Hãy kiểm tra lại.'),{code:'REVIEW_CHANGED'});
      const headers=()=>JSON.stringify(window.Reading67Access?.headers||{});
      const auth=headers(),epoch=generation;
      const current=()=>epoch===generation&&auth===headers()&&valid()&&!pending&&!processing;
      try{
        if(!current())throw changed();
        const lesson=await request(prefix+'/lesson',{cache:'no-store'},false);
        if(!current())throw changed();
        const draft=await request(prefix+'/draft',{cache:'no-store'},false);
        if(!current()||!verify(lesson,draft))throw changed();
      }catch{throw changed();}
      if(pendingSubmission()||draftNotice())throw waitingReceipt();
    }
    if(valid&&(!valid()||pending||processing))throw Object.assign(Error('Nháp đã thay đổi. Hãy kiểm tra lại.'),{code:'REVIEW_CHANGED'});
    const command=commandKey();
    let remembered;
    try{remembered=JSON.parse(localStorage.getItem(command)||'null');}catch{}
    const requestId=remembered?.revision===revision&&typeof remembered.requestId==='string'&&remembered.requestId?
      remembered.requestId:crypto.randomUUID();
    localStorage.setItem(command,JSON.stringify({revision,requestId}));
    const submittedRevision=revision, submittedRun=runNo, submittedGeneration=generation;
    const key=receiptPrefix()+requestId,scope=receiptScope();
    const op={revision,requestId,runNo,...(materialsTabs()?{instance:crypto.randomUUID()}:{})};
    const tab=materialsTabs()?{scope,key,op,owner:identity,epoch:generation}:null;
    localStorage.setItem(key,JSON.stringify(op));
    try{
      const value=await request(prefix+'/submit',json('POST',{revision:submittedRevision,requestId}),false,
        {binding:journalBinding,kind:'submit.exchange',traceId:requestId,revision:submittedRevision});
      if(!value?.attemptId||!value.status||(value.runNo!=null&&value.runNo!==submittedRun))throw waitingReceipt();
      if(tab){
        if(value.runNo!==tab.op.runNo||value.draftRevision!==tab.op.revision)throw waitingReceipt();
        if(matchesOutstanding(tab,true))localStorage.removeItem(key);
        confirmedOperations.add(operationKey(op));
      }else{
        if(blocked||scope!==receiptScope())throw waitingReceipt();
        localStorage.removeItem(key);
      }
      lastAttempt=value;refreshHomework();return value;
    }catch(error){
      if(error.staleSubmitGate)throw error;
      if(tab&&error.status===409){declineObsolete(error,tab);throw error;}
      if(![400,401,403,409,422,423].includes(error.status)||!error.code||error.code==='REQUEST_ID_REUSED')throw waitingReceipt();
      if(tab)matchesOutstanding(tab);
      localStorage.removeItem(key);
      if(error.status===422&&error.code==='BELOW_COMPLETION_THRESHOLD'){
        const currentDraft=submittedGeneration===generation&&submittedRevision===revision
          &&submittedRun===runNo&&!pending&&state.status==='saved';
        if(!currentDraft){
          error.staleSubmitGate=true;
          throw error;
        }
        const details=error.details;
        const {filled_cells:filled,total_cells:total,minimum_required:minimum}=details||{};
        if(Number.isSafeInteger(filled)&&filled>=0&&filled<minimum
          &&Number.isSafeInteger(minimum)&&minimum===content?.minimumRequired
          &&total===content?.targets?.length&&minimum<=total&&details.eligible_for_grading===false){
          state.completeness=details;
          error.reviewCurrentDraft=true;
          emit();
        }
      }
      throw error;
    }
  }
  async function getAttempt(id,options={}){const scope=generation,value=await request(prefix+(access?.teacher?window.Reading67Access.teacherPath:'')+'/attempts/'+encodeURIComponent(id),options);if(scope===generation)lastAttempt=value;return value;}
  function stopPoll(){generation++;clearTimeout(pollTimer);watchedId=null;watchedUpdate=null;lastVisible=null;if(usesObservation())restartObservation();}
  function legacyPoll(id,onUpdate,scope){
    const work=async()=>{try{const value=await getAttempt(id);if(scope!==generation||blocked)return;deliverAttempt(value);refreshHomework();if(['queued','processing'].includes(value.status))pollTimer=setTimeout(work,1500);}catch(error){if(scope!==generation||blocked)return;reportAttemptConnectionError(onUpdate,error);pollTimer=setTimeout(work,4000);}};work();
  }
  function poll(id,onUpdate){
    stopPoll();const scope=generation;
    watchedId=id;watchedUpdate=onUpdate;lastVisible=lastAttempt?.attemptId===id?visibleAttempt(lastAttempt):null;
    if(!restartObservation())legacyPoll(id,onUpdate,scope);
  }
  async function changePerson(person){await flush();stopPoll();closeObservation();bindJournal(null);await request('/_preview/session',json('POST',{person}));location.href=location.pathname+'?server=1';}
  async function getDraft(){
    let receipt;
    if(access?.teacher){
      const work=await request(prefix+window.Reading67Access.teacherPath);
      cacheContents(work);
      content=work.content;
      receipt=work.draft;
    }else receipt=await request(prefix+'/draft');
    const {readingJournal,...value}=receipt;
    content=contentFor(value.contentVersion);
    revision=value.revision;runNo=value.runNo||runNo;state.savedAt=value.savedAt;state.completeness=value.completeness;
    if(!access?.teacher)bindJournal(readingJournal);return value;
  }
  async function getHistory(){const value=await historyDetail();initialHistory=value;return value.attempts;}
  async function historyDetail(){return access?.teacher?await request(prefix+window.Reading67Access.teacherPath):await request(prefix+'/attempts');}
  async function changeIdentity(){await flush();stopPoll();closeObservation();bindJournal(null);await window.Reading67Access.change();}
  async function reset(){if(access?.teacher)throw Error('Giảng viên chỉ xem.');await flush();const {readingJournal,...receipt}=await request(prefix+'/reset',json('POST',{baseRevision:revision,mutationId:crypto.randomUUID()}));stopPoll();revision=receipt.revision;runNo=receipt.runNo;state.savedAt=receipt.savedAt;state.completeness=receipt.completeness;bindJournal(readingJournal);refreshHomework();return receipt;}
  async function practice(attemptId){const path=access?.teacher?'/teacher/work/'+encodeURIComponent(identity.courseId)+'/'+encodeURIComponent(identity.ownerId)+'/practice':'/practice';return request(prefix+path+(attemptId?'?attemptId='+encodeURIComponent(attemptId):''),{},false);}
  async function savePractice(body){return request(prefix+'/practice',json('POST',body));}
  function watchPractice(attemptId,update,fallback){
    if(!usesObservation()||!access?.config?.capabilities?.practiceState)return null;
    const watch={attemptId,update,fallback,last:null};practiceWatch=watch;
    if(practiceFrame)deliverPractice(practiceFrame.frame,practiceFrame.id);
    if(!observer&&!observerStarting)restartObservation();
    return ()=>{if(practiceWatch===watch)practiceWatch=null;};
  }
  function information(action){
    if(content?.mi2!==true||!identity||access?.teacher&&action)throw Error('MI2_READ_ONLY');
    const path=access?.teacher?'/teacher/work/'+encodeURIComponent(identity.courseId)+'/'+encodeURIComponent(identity.ownerId):'';
    return request(prefix+path+'/mi2',action?json('POST',{...action,owner:identity.ownerId,course:identity.courseId}):{cache:'no-store'},false);
  }
  const reviewModule=new URL('./matching-review.mjs?review=1',document.currentScript?.src||location.href).href;
  async function compressionPanel(root){
    if(!access?.teacher||!identity||(!content?.mn2&&!content?.mi2))return;
    const path=prefix+'/teacher/reviews/'+encodeURIComponent(identity.courseId)+'/'+encodeURIComponent(identity.ownerId)+'/compressions/current';
    const active=identity;
    const load=action=>{
      if(active!==identity||!access?.teacher)throw Object.assign(Error('REVIEW_DENIED'),{status:403});
      return request(path,action?{...json('POST',action),headers:{'X-Izone-Csrf':'1'}}:{cache:'no-store'},false);
    };
    try{await (await import(reviewModule)).showReview(root,load)}
    catch{const notice=root.ownerDocument.createElement('p');notice.textContent='Chưa tải được chức năng phân xử. Hãy tải lại trang.';root.prepend(notice)}
  }
  window.ReadingServerClient={initialize,compressionPanel,information,schedule,flush,submit,readSubmitted,submitReviewed,pendingSubmission,checkSubmission,observeSubmission,peerReceived,draftNotice,acknowledgeDraft,draftCopies,getAttempt,getDraft,getHistory,historyDetail,poll,stopPoll,changePerson,changeIdentity,reset,practice,savePractice,watchPractice,annotationFits,contentFor,state,get identity(){return identity;},get revision(){return revision;},get runNo(){return runNo;},get initialHistory(){return initialHistory;},get access(){return access;}};
}());
