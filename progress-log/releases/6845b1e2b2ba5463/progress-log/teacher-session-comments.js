import {speakingForm} from '/izone-ai-team-pages/progress-log/releases/6845b1e2b2ba5463/progress-log/teacher-speaking.js';
import {node,commentPanel,bindDialogDismiss} from '/izone-ai-team-pages/progress-log/releases/6845b1e2b2ba5463/progress-log/session-comments.js';
const prefix='progress-log-comment-draft-v1:';
const draftStorage=()=>globalThis.location?.pathname?.endsWith('/teacher-thuy.html')?localStorage:sessionStorage;
function stored(key) {try{return JSON.parse(draftStorage().getItem(key)||'null');}catch{return null;}}
function store(key,value) {try{const storage=draftStorage();value?storage.setItem(key,JSON.stringify(value)):storage.removeItem(key);return true;}catch{return false;}}
export function clearCommentDrafts(teacherEmail) {
  const storage=draftStorage();for(let i=storage.length-1;i>=0;i--){const key=storage.key(i);if(key.startsWith(prefix+teacherEmail+':'))storage.removeItem(key);}
}
function scopedDraftKeys(target,reviewerKey){
  const scope=prefix+reviewerKey+':'+target.classId+':'+target.studentRef+':';
  const oldKey=scope+target.sessionNumber;
  const previous=target.portalSessionId?scope+'portal:'+target.portalSessionId:null;
  return {oldKey,previous,key:previous?previous+':storage:'+target.sessionNumber:oldKey};
}
function matchesPending(draft,target){
  const body=draft?.pending?.body;
  return !body||(String(body.classId)===String(target.classId)&&body.studentRef===target.studentRef
    &&Number(body.sessionNumber)===Number(target.sessionNumber)
    &&String(body.portalSessionId??'')===String(target.portalSessionId??'')
    &&String(body.assignmentId??'')===String(target.assignmentId??''));
}
export function hasLocalCommentDraft(target,reviewerKey){
  const {key,oldKey,previous}=scopedDraftKeys(target,reviewerKey);
  return Boolean(stored(key)||stored(oldKey)||previous&&stored(previous));
}
// Nháp máy chủ theo tài khoản/lớp/người/buổi; bộ đệm trình duyệt giữ chữ khi lỗi mạng.
export function commentEditor({target,studentName,comment,displaySessionNumber=target.sessionNumber,reviewerKey,request,historyRequest=request,current,onSaved,onConfirmed,compact=false,host,className,allowSpeaking=true}) {
  const {key,oldKey,previous}=scopedDraftKeys(target,reviewerKey);
  const currentDraft=stored(key),prior=previous?stored(previous):null;
  const unbound=prior&&!prior.pending?.body;
  const priorKey=prior&&!unbound&&matchesPending(prior,target)?previous:target.assignmentId&&oldKey!==key?oldKey:null;
  const legacyDraft=!currentDraft&&priorKey?stored(priorKey):null;
  const candidate=currentDraft||legacyDraft;
  const local=matchesPending(candidate,target)?candidate:null;

  let form,revoked=false,dismissHistory;
  let saved=comment,revision=Number(comment?.revision||0),draftRevision=0,ready=false,busy=false;
  let pending=local?.pending||null,editing=Boolean(local),focusWhenReady=false;
  const section=node('section','','session-comment-editor');
  section.append(node('h3','Nhận xét dành cho học viên'),node('p',`${studentName} · Buổi ${displaySessionNumber} · Tùy chọn`,'muted'));
  function showRecovery(){
    if(!(unbound||candidate&&!local))return;
    const recover=node('details','','notice');
    recover.append(node('summary','Có nháp cũ trên thiết bị. Kiểm tra đúng buổi trước khi chép lại.'),
      node('p',(unbound?prior:candidate).noteText||'Chưa rõ trạng thái gửi. Hãy đối chiếu lịch sử nhận xét.'));
    input.before(recover);
  }
  const input=node('textarea');input.disabled=true;
  input.rows=5;input.setAttribute('aria-label','Nhận xét dành cho '+studentName);input.placeholder='Viết nhận xét cho buổi học này…';
  const count=node('small'),status=node('p','','notice');status.setAttribute('role','status');
  const hint=node('p','','comment-published-hint');
  const actions=node('div','','comment-actions'),save=node('button','Lưu nháp','button'),send=node('button','Gửi cho học viên','button primary');
  const more=node('button','⋮','mini-action comment-more');more.title=compact?'Tùy chọn nhận xét':'Lựa chọn khác';more.setAttribute('aria-label',more.title);more.setAttribute('aria-expanded','false');
  const menu=node('div','','comment-menu');menu.hidden=true;menu.setAttribute('role','group');menu.setAttribute('aria-label',compact?'Tùy chọn nhận xét':'Tùy chọn nhận xét đã gửi');
  const edit=node('button','Chỉnh sửa','mini-action'),remove=node('button','Xóa','mini-action comment-delete');menu.append(edit,remove);
  const history=node('button',compact?'Xem lịch sử nhận xét':'Xem lịch sử','mini-action'),historyBox=node('div');
  for(const button of [save,send,more,edit,remove,history])button.type='button';
  const visible=()=>saved?.visibility==='visible';
  const active=()=>!revoked&&current()&&section.isConnected;
  function revokeAccess(error){
    if(error.status!==403||!active())return;
    revoked=true;ready=false;editing=false;
    dismissHistory?.();
    input.value='';
    status.textContent=error.message;
    section.replaceChildren(status);
  }
  async function editorRequest(path,options){
    try{return await request(path,{...options,keepSessionOnClassDenied:true});}
    catch(error){revokeAccess(error);throw error;}
  }
  const persist=()=>{const ok=store(key,{noteText:input.value,...(form?{speaking:form.payload(false),unclassified:form.unclassified()}:{}),expectedRevision:revision,expectedDraftRevision:draftRevision,pending});if(!ok)status.textContent='Chưa giữ được bộ đệm trên trình duyệt. Giữ trang đang mở hoặc sao chép nội dung trước khi chuyển người.';return ok;};
  const recount=()=>{const n=[...input.value.trim()].length;count.textContent=n>1000?'Cần rút gọn '+(n-1000)+' ký tự':n+' / 1.000 ký tự';};recount();
  if(compact&&onConfirmed)input.addEventListener('focus',()=>{
    if(form||!active()||innerWidth<1000)return;
    const rect=section.getBoundingClientRect();
    if(rect.height<=innerHeight-60&&actions.getBoundingClientRect().bottom>innerHeight-12){
      section.scrollIntoView({block:'center',behavior:'instant'});
    }
  });
  const focusInput=()=>form?form.focus():input.focus();
  function buttons(){
    save.disabled=send.disabled=!ready||busy||!editing||comparison;resolve.disabled=busy;more.disabled=!compact&&(!ready||busy);more.hidden=!compact&&!visible();
    if(compact)edit.hidden=remove.hidden=!visible();
    edit.disabled=remove.disabled=!ready||busy||comparison;input.readOnly=!editing;
    hint.textContent=visible()?(editing?'Học viên vẫn đang thấy nhận xét đã gửi trước đó cho đến khi bạn gửi lại.':compact?'Nhận xét này đã gửi cho học viên. Chọn Chỉnh sửa trong menu ⋮ để sửa.':'Nhận xét này đã gửi cho học viên. Chọn Chỉnh sửa trong Lựa chọn khác để sửa.'):'Nháp chỉ có giảng viên đang soạn đọc được.';
    if(form){
      remove.textContent='Ẩn nhận xét';
      if(visible()&&editing)hint.textContent='Học viên vẫn thấy bản cũ đến khi bạn lưu nhận xét mới.';
      recount();form.controlsState(ready,busy,editing,comparison);
      if(verifyOperations&&pending&&!pending.notRecorded)save.disabled=send.disabled=true;
    }
  }
  const closeMenu=()=>{menu.hidden=true;more.setAttribute('aria-expanded','false');};
  more.addEventListener('click',()=>{menu.hidden=!menu.hidden;more.setAttribute('aria-expanded',String(!menu.hidden));if(!menu.hidden)(compact?history:edit).focus({preventScroll:compact});});
  section.addEventListener('keydown',event=>{if(event.key==='Escape'&&!menu.hidden){event.stopPropagation();closeMenu();more.focus();}});
  section.addEventListener('focusout',event=>{if(!section.contains(event.relatedTarget))closeMenu();});
  const outside=event=>{if(!section.isConnected){document.removeEventListener('pointerdown',outside);return;}if(!actions.contains(event.target)&&!menu.contains(event.target)&&!more.contains(event.target))closeMenu();};
  document.addEventListener('pointerdown',outside);
  edit.addEventListener('click',()=>{closeMenu();editing=true;buttons();focusInput();});
  let verifyOperations=false,checking=false,comparison=false;
  const review=node('div','','comment-comparison');
  review.hidden=true;
  const resolve=node('button','Kiểm tra lần trước','mini-action');
  resolve.type='button';resolve.hidden=true;
  const changedSince=operation=>operation.action!=='delete'&&(input.value.trim()!==operation.body.noteText||
    (!!form&&JSON.stringify(form.payload())!==JSON.stringify(operation.body.speaking)));
  const sameNote=note=>!note || (note.studentRef===target.studentRef && note.sessionNumber===target.sessionNumber
    && Number.isSafeInteger(note.revision) && note.revision>0);
  function showComparison(data) {
    comparison=true;
    const mine=node('button','Giữ nội dung tôi đang soạn','button');
    const latest=node('button','Dùng bản hiện hành','button');
    mine.type=latest.type='button';
    const choose=takeLatest=>{
      if(!active() || busy)return;
      saved=data.comment;
      revision=Number(saved?.revision||0);
      draftRevision=Number(data.draft?.revision||0);
      if(takeLatest){
        input.value=data.draft?.noteText ?? (visible()?saved.noteText:'');
        if(form)form.restore(lastEditor,data.draft?.noteText!=null?data.draft:visible()?saved:null);
        if(data.draft?.noteText!=null) revision=Number(data.draft.baseCommentRevision);
        recount();
      }
      pending=null;comparison=false;editing=true;review.hidden=true;review.replaceChildren();
      resolve.hidden=true;
      if(persist())status.textContent='Đã chọn bản để tiếp tục soạn. Chưa gửi thay đổi cho học viên.';
      buttons();focusInput();
    };
    mine.addEventListener('click',()=>choose(false));
    latest.addEventListener('click',()=>choose(true));
    review.replaceChildren(node('strong','Đã có thay đổi ở nơi khác'),
      node('p','Bản học viên thấy · '+(data.comment?.visibility==='visible'?data.comment.noteText:'Chưa có')),
      node('p','Nháp trong tài khoản · '+(data.draft?.noteText??'Chưa có nháp')),mine,latest);
    review.hidden=false;resolve.hidden=true;
    status.textContent='Nội dung đang gõ vẫn ở trên. Chọn bản cần giữ trước khi tiếp tục.';
    buttons();
  }
  function needCheck() {
    resolve.hidden=false;
    status.textContent='Chưa rõ kết quả lần trước. Nội dung vẫn ở ô soạn. Bấm “Kiểm tra lần trước” để đối chiếu.';
  }
  async function checkPending(operation,signal) {
    checking=true;
    resolve.hidden=true;
    status.textContent='Đang kiểm tra lần trước…';
    try {
      const data=await editorRequest('/teacher/session-comments/operation-status',{method:'POST',signal,
        body:{...operation.body,action:operation.action}});
      if(!active()||operation!==pending)return;
      if(!matchesPending({pending:{body:data}},target) || !sameNote(data.draft) || !sameNote(data.comment)
         || data.operationId!==operation.body.operationId || !['accepted','not_recorded'].includes(data.operationStatus)) {
        throw Error('Chưa đối chiếu được đúng lượt nhận xét.');
      }
      const isDraft=operation.action==='draft',isDelete=operation.action==='delete';
      const previous=operation.body;
      const beforeNote=previous.expectedRevision;
      const beforeDraft=previous.expectedDraftRevision;
      const noteRev=Number(data.comment?.revision||0);
      const draftRev=Number(data.draft?.revision||0);
      if(data.operationStatus==='not_recorded'){
        if(noteRev!==beforeNote || !isDelete && draftRev!==beforeDraft){showComparison(data);return;}
        operation.notRecorded=true;
        persist();
        status.textContent='Máy chủ chưa ghi nhận lần trước. Kiểm tra nội dung rồi bấm lại nút bạn muốn.';
        return;
      }
      const wanted=(isDraft?beforeDraft:beforeNote)+1;
      const received=isDraft?data.draft:data.comment;
      if(data.operationRevision!==wanted)throw Error('Chưa khớp phiên bản.');
      if(received?.revision!==wanted || (isDraft && noteRev!==beforeNote)
        || (!isDraft && !isDelete && draftRev!==(beforeDraft?beforeDraft+1:0))
        || (isDelete?received.visibility!=='hidden':received.noteText!==previous.noteText)
        || (operation.action==='send' && received.visibility!=='visible')){
        showComparison(data);return;
      }
      const changed=changedSince(operation);
      saved=data.comment;
      revision=noteRev;draftRevision=draftRev;
      pending=null;
      editing=isDraft || isDelete || changed;
      if(changed || isDelete)persist();else store(key,null);
      if(saved&&!isDraft)onSaved(saved);
      status.textContent=(isDraft?'Đã xác nhận nháp trong tài khoản.':isDelete?'Đã xác nhận xóa nhận xét.':'Đã xác nhận gửi cho học viên.')
        +(changed?' Phần vừa sửa vẫn trong ô soạn, chưa gửi.':'');
    }catch(error){
      if(active()&&pending===operation) {
        needCheck();
        if(error.status===409)status.textContent='Lượt này chưa khớp. Xem lịch sử để đối chiếu trước khi gửi.';
      }
    }finally{checking=false;}
  }
  async function resolvePending() {
    if(busy||checking||!active()||!pending||!verifyOperations)return;
    const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),15000);
    busy=true;buttons();
    try{await checkPending(pending,controller.signal);}
    finally{clearTimeout(timeout);busy=false;buttons();}
  }
  resolve.addEventListener('click',()=>void resolvePending());
  input.addEventListener('input',()=>{
    editing=true;
    if(!persist())return;
    recount();buttons();
    if(pending && !pending.notRecorded && verifyOperations)needCheck();
    else status.textContent='Chưa lưu thay đổi này vào tài khoản.';
  });
  let lastEditor;
  async function load({preserve=false}={}){
    if(busy||!active())return;busy=true;buttons();status.textContent='Đang đọc nhận xét và nháp riêng…';
    const before=input.value,controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),25000);
    try{
      const data=await editorRequest('/teacher/session-comments/editor?'+new URLSearchParams(target),{signal:controller.signal});
      if(!active())return;
      if(String(data.classId)!==String(target.classId)||data.studentRef!==target.studentRef||data.sessionNumber!==target.sessionNumber
        ||data.draft&&(data.draft.studentRef!==target.studentRef||data.draft.sessionNumber!==target.sessionNumber))throw Error('Nháp trả về không khớp học viên/buổi.');
      verifyOperations=data.checkCommentOperations===true && globalThis.PROGRESS_LOG_CONFIG?.COMMENT_RECOVERY!==false;
      if(!sameNote(data.draft)||!sameNote(data.comment))throw Error('Bản đọc chưa đúng người, buổi hoặc phiên bản.');
      saved=data.comment;draftRevision=Number(data.draft?.revision||0);revision=Number(saved?.revision||0);
      if(!preserve&&legacyDraft&&local&&store(key,legacyDraft))store(priorKey,null);
      if(!preserve)showRecovery();
      if(!preserve&&local){
        input.value=local.noteText??'';
        revision=Number(local.expectedRevision??data.draft?.baseCommentRevision??revision);
        draftRevision=Number(local.expectedDraftRevision??draftRevision);editing=true;
        status.textContent='Đã khôi phục nội dung trên thiết bị này. Chọn Lưu nháp để giữ riêng trong tài khoản.';
      }else if(preserve){input.value=before;pending=null;editing=true;persist();status.textContent='Đã đọc bản hiện hành, giữ nội dung đang gõ. Kiểm tra trước khi lưu hoặc gửi.';}
      else{
        const hasDraft=data.draft?.noteText!=null;input.value=hasDraft?data.draft.noteText:visible()?saved.noteText:'';editing=hasDraft||!visible();
        if(hasDraft)revision=Number(data.draft.baseCommentRevision);
        status.textContent=hasDraft?'Đã mở nháp riêng trong tài khoản. Học viên chưa thấy bản này.':visible()?'Đã đọc nhận xét đã gửi.':'Chưa có nhận xét.';
      }
      lastEditor=data;
      if(allowSpeaking&&data.speakingEnabled){
        if(compact)section.querySelector('h3').textContent='Nhận xét Speaking';
        form??=speakingForm({section,input,studentName,displaySessionNumber,target,request:editorRequest,active,
          actions,save,send,more,menu,count,hint,status,resolve,comparison:review,historyBox});
        if(!preserve)form.restore(data,local||(data.draft?.noteText!=null?data.draft:visible()?saved:null));
        if(!local&&!data.draft?.noteText&&!visible())status.textContent='';
      }else if((local?.speaking||data.draft?.speaking||saved?.speaking)&&!pending){
        status.textContent='Nhận xét này có hai phần. Bạn vẫn có thể đọc, hãy mở giao diện mới để sửa.';
        ready=false;return;
      }
      ready=true;input.disabled=false;recount();
      if(verifyOperations && pending)await checkPending(pending,controller.signal);
      else if(verifyOperations && local && !preserve && (Number(data.comment?.revision||0)!==revision
        ||Number(data.draft?.revision||0)!==draftRevision))showComparison(data);
      if(focusWhenReady&&editing)focusInput();
    }catch(error){if(active()){
      ready=false;status.textContent=controller.signal.aborted?'Chưa đọc được nháp trong thời gian chờ. Nội dung trên thiết bị vẫn được giữ.':error.message;
      const retry=node('button','Thử đọc lại nháp','mini-action');retry.type='button';retry.addEventListener('click',()=>void load({preserve}));status.append(' ',retry);
    }}finally{clearTimeout(timeout);busy=false;buttons();}
  }
  async function mutate(action) {
    if(busy||!ready||!active()||comparison)return;
    if(verifyOperations && pending && !pending.notRecorded){await resolvePending();return;}
    const text=input.value.trim();
    if(form&&action!=='delete'&&send.disabled)return;
    if(action!=='delete'&&(!text||[...text].length>1000)){status.textContent='Nhận xét cần từ 1 đến 1.000 ký tự. Để trống không xóa nhận xét đã gửi.';return;}
    if(action==='delete'&&!window.confirm(form?
      `Ẩn nhận xét của ${studentName} · Buổi ${displaySessionNumber}? Học viên sẽ không còn thấy bản này. Lịch sử vẫn được giữ.`:
      `Xóa nhận xét đã gửi cho ${studentName} · Buổi ${displaySessionNumber}? Học viên sẽ không còn thấy bản này; lịch sử vẫn được giữ.`))return;
    closeMenu();
    // Xóa bản đã gửi đang đọc; revision của nháp có thể vẫn dựa trên một bản gửi cũ.
    const expectedRevision=action==='delete'?Number(saved?.revision||0):revision;
    const speaking=action!=='delete'&&form?form.payload():null;
    const fingerprint=JSON.stringify([action,text,expectedRevision,draftRevision,...(speaking?[speaking]:[])]);
    if(pending?.fingerprint!==fingerprint)pending={fingerprint,action,body:{...target,expectedRevision,operationId:crypto.randomUUID(),
      ...(action!=='delete'?{noteText:text,expectedDraftRevision:draftRevision,...(speaking?{speaking}:{})}:{})}};
    const operation=pending;
    delete operation.notRecorded;
    resolve.hidden=true;
    persist();busy=true;buttons();status.textContent=action==='draft'?'Đang lưu nháp vào tài khoản…':action==='send'?'Đang gửi cho học viên…':'Đang xóa nhận xét đã gửi…';
    const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),25000);
    try{
      const data=await editorRequest('/teacher/session-comments/'+action,{method:action==='draft'?'PUT':'POST',signal:controller.signal,body:operation.body});
      if(!active())return;
      if(verifyOperations && (data.operationId!==operation.body.operationId || !matchesPending({pending:{body:data}},target))) {
        throw Error('Chưa kiểm được đúng lớp, buổi và lượt gửi.');
      }
      const note=action==='draft'?data.draft:data.comment;
      if(!note||note.studentRef!==target.studentRef||note.sessionNumber!==target.sessionNumber
        ||note.revision!==(action==='draft'?operation.body.expectedDraftRevision:operation.body.expectedRevision)+1
        ||action!=='delete'&&note.noteText!==text||action==='delete'&&note.visibility!=='hidden')throw Error('Nhận xét trả về không khớp học viên/buổi/nội dung.');
      if(note.replayed && verifyOperations){await checkPending(operation,controller.signal);return;}
      if(note.replayed){
        const latest=await editorRequest('/teacher/session-comments/editor?'+new URLSearchParams(target),{signal:controller.signal});
        if(!active())return;
        if(String(latest.classId)!==String(target.classId)||latest.studentRef!==target.studentRef||latest.sessionNumber!==target.sessionNumber)throw Error('Bản hiện hành không khớp học viên/buổi.');
        if(action==='draft'?latest.draft?.revision!==note.revision:
          latest.comment?.revision!==note.revision||action==='send'&&Number(latest.draft?.revision||0)!==note.draftRevision){
          saved=latest.comment;revision=Number(saved?.revision||0);draftRevision=Number(latest.draft?.revision||0);
          pending=null;editing=true;persist();if(saved)onSaved(saved);
          status.textContent='Thao tác trước đã thành công, nhưng bản hiện hành đã thay đổi sau đó. Nội dung đang gõ được giữ; kiểm tra trước khi lưu hoặc gửi lại.';
          return;
        }
      }
      if(action==='draft')draftRevision=note.revision;
      else{saved=note;revision=note.revision;if(action==='send')draftRevision=note.draftRevision;onSaved(note);}
      const unchanged=action==='delete'?input.value.trim()===text:!changedSince(operation);
      pending=null;
      resolve.hidden=true;
      if(unchanged){store(key,null);if(action==='send')editing=false;}
      else{editing=true;persist();}
      status.textContent=action==='draft'?'Đã lưu nháp vào tài khoản. Có thể mở trên thiết bị khác; học viên chưa thấy bản này.':
        action==='send'?'Đã gửi. Học viên đọc được khi mở hoặc làm mới Progress log.':'Đã xóa nhận xét đã gửi. Lịch sử và các bản nháp riêng được giữ.';
      if(form&&action!=='draft')status.textContent=action==='send'?
        'Đã lưu. Học viên có thể xem nhận xét trên Hành trình.':'Đã ẩn nhận xét trên Hành trình. Lịch sử và nháp riêng vẫn được giữ.';
      if(unchanged&&!form&&onConfirmed&&(action==='draft'||action==='send')){
        const offer=onConfirmed(action);
        if(offer){
          status.replaceChildren(node('span',status.textContent),node('br'),' ',offer.message);
          if(offer.open){
            const go=node('button',offer.label,'mini-action');go.type='button';
            go.addEventListener('click',()=>{
              if(!active()||busy||changedSince(operation))return;
              if(!offer.open())status.textContent='Danh sách đã đổi. Quay lại bảng để chọn học viên.';
            });
            status.append(' ',go);
          }
          status.scrollIntoView({block:'nearest',behavior:'instant'});
        }
      }
      if(!unchanged)status.textContent+=' Phần vừa gõ thêm chưa được lưu.';
      if(action==='delete'&&unchanged){editing=true;persist();}
    }catch(error){if(active()){
      if(form&&error.code==='COMMENT_REVIEW_STALE'){
        pending=null;resolve.hidden=true;persist();form.requireReview();status.textContent=error.message;return;
      }
      if(verifyOperations && pending===operation && (!error.status || error.status>=500 || [408,409,429].includes(error.status))){
        const read=new AbortController(),timer=setTimeout(()=>read.abort(),12000);
        try{await checkPending(operation,read.signal);}finally{clearTimeout(timer);}
        return;
      }
      if(error.status>=400&&error.status<500 && error.status!==408 && error.status!==429){
        pending=null;resolve.hidden=true;persist();
      }
      status.textContent=controller.signal.aborted?'Chưa xác định được kết quả. Nội dung được giữ. Bấm lại cùng nút để kiểm tra thao tác.':error.message;
      if(error.status===409){const reload=node('button','Tải bản hiện hành, giữ nội dung đang gõ','mini-action');reload.type='button';reload.addEventListener('click',()=>void load({preserve:true}));status.append(' ',reload);}
    }}finally{clearTimeout(timeout);busy=false;buttons();}
  }
  save.addEventListener('click',()=>{closeMenu();void mutate('draft');});send.addEventListener('click',()=>void mutate('send'));remove.addEventListener('click',()=>void mutate('delete'));
  if(compact){
    menu.prepend(history);
    history.addEventListener('click',()=>{
      if(!active())return;
      closeMenu();more.focus({preventScroll:true});
      dismissHistory=openCommentHistory({request:historyRequest,target,studentName,className,displaySessionNumber,host,opener:more,current:()=>active()&&!host.hidden,onForbidden:revokeAccess});
    });
  }else{
    history.addEventListener('click',async()=>{
      if(!active())return;
      try{
        const data=await editorRequest('/teacher/session-comments/history?'+new URLSearchParams(target));
        if(active())historyBox.replaceChildren(...historyEntries(data.history));
      }catch(error){if(active())status.textContent=error.message;}
    });
    actions.append(history);
  }
  actions.prepend(save,send,more,menu);section.append(hint,input,count,actions,status,resolve,review,historyBox);buttons();
  queueMicrotask(()=>void load());
  return {element:section,focus(){focusWhenReady=true;if(ready&&editing)focusInput();(form?section:input).scrollIntoView({block:'nearest',behavior:'smooth'});}};
}
function historyEntries(notes,compact=false) {
  const labels=compact?{publish:'Đã gửi',edit:'Đã sửa',hide:'Đã ẩn'}:{hide:'Đã ẩn'};
  return notes.map(note=>{
    const box=commentPanel({...note,visibility:'visible'});
    if(box&&note.review?.fixed)box.append(node('small','Đã khắc phục góp ý buổi '+String(note.review.displaySessionNumber).padStart(2,'0')+' · '+note.review.quote));
    if(box)box.prepend(node('small',`Bản ${note.revision} · ${labels[note.action]||'Đã lưu'}`));
    return box;
  }).filter(Boolean);
}

function showCommentDialog(dialog,{title,host,opener,current,onClose}) {
  dialog.setAttribute('aria-label',title);
  if(host){
    dialog.classList.add('thuy-comment-action-dialog');
    // Backdrop clicks affect the child. Thủy's document listener owns only the outer detail.
    for(const type of ['pointerdown','click'])dialog.addEventListener(type,event=>event.stopPropagation());
  }
  (host||document.body).append(dialog);
  bindDialogDismiss(dialog);
  dialog.addEventListener('close',()=>{
    onClose();
    dialog.remove();
    if(opener?.isConnected&&current())opener.focus({preventScroll:true});
  },{once:true});
  dialog.showModal();
}

function openCommentHistory({request,target,studentName,className,displaySessionNumber,host,opener,current,onForbidden}) {
  const title='Lịch sử nhận xét';
  const dialog=node('dialog','','draft-dialog comment-history-dialog');
  const close=node('button','Đóng','mini-action'),retry=node('button','Thử lại','mini-action');
  close.type=retry.type='button';retry.hidden=true;
  const status=node('p','','comment-action-status'),list=node('div');
  status.setAttribute('role','status');
  close.addEventListener('click',()=>dialog.close());
  retry.addEventListener('click',()=>void load());
  dialog.append(close,node('h2',title),
    node('p',`${studentName} · ${className} · Buổi ${displaySessionNumber}`,'muted'),status,retry,list);
  let controller;
  const active=()=>dialog.open&&current();
  async function load(){
    if(controller||!active())return;
    controller=new AbortController();
    const {signal}=controller,timeout=setTimeout(()=>controller.abort(),25000);
    status.textContent='Đang tải lịch sử nhận xét…';retry.hidden=true;list.replaceChildren();
    try{
      const data=await request('/teacher/session-comments/history?'+new URLSearchParams(target),{signal});
      if(!active())return;
      if(!Array.isArray(data.history)||data.history.some(note=>
        note.studentRef!==target.studentRef||Number(note.sessionNumber)!==Number(target.sessionNumber)))
        throw Error('Lịch sử không khớp học viên hoặc buổi học.');
      list.replaceChildren(...historyEntries(data.history,true));
      status.textContent=list.children.length?'':'Chưa có nhận xét đã gửi trong buổi này.';
    }catch(error){
      if(active()){
        if(error.status===403)onForbidden(error);
        else{status.textContent=signal.aborted?'Chưa đọc được lịch sử trong thời gian chờ.':error.message;retry.hidden=false;}
      }
    }finally{clearTimeout(timeout);controller=null;}
  }
  showCommentDialog(dialog,{title,host,opener,current,onClose:()=>controller?.abort()});
  void load();
  return ()=>{controller?.abort();dialog.replaceChildren();dialog.close();};
}

export function journeyLinkManager({request,target,studentName,current,host,opener,className}) {
  const title='Hành trình riêng · '+studentName;
  const dialog=node('dialog','','draft-dialog journey-link-dialog'),close=node('button','Đóng','mini-action');
  close.type='button';close.addEventListener('click',()=>dialog.close());
  dialog.append(close,node('h2',title));
  if(className)dialog.append(node('p',className,'muted'));
  const status=node('p','','comment-action-status'),input=node('input');
  status.setAttribute('role','status');input.readOnly=true;input.setAttribute('aria-label','Link Hành trình riêng');
  const actions=node('div','','comment-actions');
  const copy=node('button','Sao chép link','mini-action'),open=node('button','Mở hành trình ↗','mini-action');
  const rotate=node('button','Thay link','mini-action'),revoke=node('button','Thu hồi link','mini-action');
  const retry=node('button','Thử lại','mini-action');
  for(const button of [copy,open,rotate,revoke,retry])button.type='button';
  let link,operation,controller;
  const active=()=>dialog.open&&current();
  function paint(){
    const ready=Boolean(link&&!operation);
    copy.disabled=open.disabled=!ready||!input.value;
    rotate.disabled=!ready;revoke.disabled=!ready||link.status==='revoked';
  }
  async function resolve(action='resolve'){
    if(controller||!active())return;
    if(!operation||operation.action!==action){
      operation={action,body:{...target,operationId:crypto.randomUUID(),
        ...(action==='resolve'?{}:{expectedAccessId:link?.accessId||null})}};
    }
    controller=new AbortController();
    const {signal}=controller,timeout=setTimeout(()=>controller.abort(),25000);
    input.value='';retry.hidden=true;status.textContent='Đang lấy trạng thái link…';paint();
    try{
      const data=await request('/teacher/student-progress-links/'+action,{method:'POST',body:operation.body,signal});
      if(!active())return;
      if(data.link.studentRef!==target.studentRef||String(data.link.classId)!==String(target.classId))
        throw Error('Link không khớp học viên.');
      link=data.link;
      if(link.status==='active'&&link.accessToken){
        const address=new URL('journey.html',location.href);
        address.hash=new URLSearchParams({access:link.accessToken});input.value=address.href;
      }
      status.textContent=link.status==='legacy'?'Link cũ vẫn hoạt động. Server không giữ bản gốc để sao chép; dùng link đã gửi hoặc chủ động thay link rồi gửi lại.':
        link.status==='revoked'?'Link đã thu hồi. Chỉ tạo lại khi bạn chủ động chọn Thay link.':
        link.status==='expired'?'Link cũ đã hết hạn; chủ động Thay link để tạo link không hết hạn.':
        'Link không hết hạn, chỉ mất hiệu lực khi được thay hoặc thu hồi.';
      operation=null;
    }catch(error){
      if(!active())return;
      if(error.status===409){
        link=operation=null;
        status.textContent=error.message+' Bấm Thử lại để đọc trạng thái hiện hành, rồi chọn thao tác.';
      }else status.textContent=signal.aborted?'Chưa xác định kết quả. Bấm Thử lại để kiểm tra cùng thao tác.':error.message;
      retry.hidden=false;
    }finally{clearTimeout(timeout);controller=null;if(active())paint();}
  }
  copy.addEventListener('click',async()=>{
    const address=input.value;
    if(!active()||!address)return;
    try{
      await navigator.clipboard.writeText(address);
      if(active()&&input.value===address)status.textContent='Đã sao chép link. Gửi đúng học viên này.';
    }catch{
      if(active()&&input.value===address){input.select();status.textContent='Chọn link rồi sao chép bằng Ctrl+C.';}
    }
  });
  open.addEventListener('click',()=>{if(active()&&input.value)window.open(input.value,'_blank','noopener,noreferrer');});
  rotate.addEventListener('click',()=>{if(window.confirm('Thay link của '+studentName+'? Link đã gửi sẽ mất hiệu lực; cần gửi lại link mới.'))void resolve('rotate');});
  revoke.addEventListener('click',()=>{if(window.confirm('Thu hồi link của '+studentName+'? Học viên sẽ không mở được bằng link cũ.'))void resolve('revoke');});
  retry.addEventListener('click',()=>void resolve(operation?.action||'resolve'));
  const manage=node('details'),changes=node('div','','comment-actions');
  changes.append(rotate,revoke);
  manage.append(node('summary','Thay hoặc thu hồi link'),changes);
  actions.append(copy,open,retry);
  dialog.append(status,input,actions,manage);
  showCommentDialog(dialog,{title,host,opener,current,onClose:()=>{controller?.abort();input.value='';link=null;}});
  void resolve();
}
// Mở tab ngay trong thao tác bấm để trình duyệt cho phép; server lấy lại đúng link đang dùng.
export async function openStudentJourney({request,target,studentName,current}) {
  const waiting=window.open('about:blank','_blank');
  if(!waiting){journeyLinkManager({request,target,studentName,current});return;}
  waiting.opener=null;waiting.document.title='Đang mở hành trình';waiting.document.body.textContent='Đang mở hành trình của '+studentName+'…';
  const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),25000);
  try{
    const data=await request('/teacher/student-progress-links/resolve',{method:'POST',body:{...target,operationId:crypto.randomUUID()},signal:controller.signal});
    if(!current()){waiting.close();return;}
    if(data.link.studentRef!==target.studentRef||String(data.link.classId)!==String(target.classId))throw Error('Link không khớp học viên.');
    if(data.link.status==='active'&&data.link.accessToken){
      const url=new URL('journey.html',location.href);url.hash=new URLSearchParams({access:data.link.accessToken});if(!waiting.closed)waiting.location.replace(url.href);
    }else {waiting.close();journeyLinkManager({request,target,studentName,current});}
  }catch{waiting.close();if(current())journeyLinkManager({request,target,studentName,current});}
  finally{clearTimeout(timeout);}
}
