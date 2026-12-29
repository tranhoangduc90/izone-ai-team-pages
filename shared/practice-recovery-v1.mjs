// A candidate for resuming a Practice attempt, never proof that a save was accepted.
// The server still checks the lease token and content at equal sequence numbers.
// Callers own the storage key, lesson limits, clock and the decision to resume.
// Old primary drafts predate reviewOwner. Keep their existing attempt and lease checks.
export function ownedPracticeDraft(raw,identity) {
  const draft=JSON.parse(raw);
  if(draft&&Object.hasOwn(draft,'reviewOwner')&&!sameOwner(identity,draft.reviewOwner))return null;
  return draft;
}

export function practiceRecovery(attempt, local, opening = null) {
  if (!attempt?.id || local?.attemptId !== attempt.id ||
      !attempt.leaseId || local.lease?.id !== attempt.leaseId) return null;
  const {snapshot, lease} = local;
  if (!Number.isSafeInteger(attempt.sequence) || attempt.sequence < 0 ||
      !Number.isSafeInteger(snapshot?.sequence) || snapshot.sequence < attempt.sequence) return null;
  // A passive open must not install a competing local answer or its lease.
  // Resume will read the original draft again and compare against fresh server state.
  if (opening && !opening.operation && !local.pendingOperation &&
      snapshot.sequence===attempt.sequence) {
    try {
      if (contentKey(attempt)!==contentKey(snapshot,attempt)) return null;
    } catch { return null; }
  }
  return {lease, snapshot};
}

// Restore only the fields the product already accepts for preserving an in-flight edit.
// Old partial snapshots keep server defaults. Never copy a cached identity, route or server draft.
export function restorePracticeView(attempt, recovery, remainingMs, snapshotFrom) {
  const {snapshot} = recovery;
  for (const key of Object.keys(snapshotFrom(attempt))) {
    if (Object.prototype.hasOwnProperty.call(snapshot, key)) attempt[key] = snapshot[key];
  }
  if (Number.isFinite(remainingMs) && remainingMs >= 0)
    attempt.remainingMs = Math.min(attempt.remainingMs, remainingMs);
}

function validId(value) {
  return typeof value==='string' && value.trim().length>0;
}

// A tab remembers the exact value it restored or wrote. Never treat a later
// storage event as permission to overwrite the other tab's checkpoint.
// Only a successful server handoff may replace another attempt or lease.
// This is a synchronous stale-write check, not a cross-process transaction.
export function practiceDraftTarget(previous, observed, next, handoff = false) {
  if (!validId(next?.attemptId) || !validId(next.lease?.id) || !Number.isSafeInteger(next.snapshot?.sequence) || next.snapshot.sequence < 0) return 'separate';
  if (previous !== observed) return 'separate';
  if (previous === null) return 'current';
  let saved;
  try { saved = JSON.parse(previous); } catch { return 'separate'; }
  if (!validId(saved?.attemptId) || !Number.isSafeInteger(saved.snapshot?.sequence) ||
      saved.snapshot.sequence < 0) return 'separate';
  if (Object.hasOwn(saved,'reviewOwner') && !sameOwner(next.reviewOwner,saved.reviewOwner)) return 'separate';
  if (saved.attemptId === next.attemptId && saved.snapshot.sequence > next.snapshot.sequence) return 'separate';
  if (saved.attemptId !== next.attemptId || saved.lease?.id !== next.lease.id)
    return handoff === true ? 'handoff' : 'separate';
  if (saved.snapshot.sequence >= next.snapshot.sequence) return 'separate';
  return 'current';
}

// One synchronous fallback per page instance and attempt. The page generates
// tabId afresh on load (duplicating a tab can copy its sessionStorage).
// A backup is never authority to resume, submit, or replay an operation.
function backupPrefix({product,bindingId,studentRef,attemptId}) {
  const scope=[product,bindingId,studentRef,attemptId];
  if (!scope.every(validId)) throw new TypeError('Missing draft scope');
  return 'practice-backup-v1:'+JSON.stringify(scope)+':';
}

export function practiceBackup(storage,scope,tabId) {
  const prefix=backupPrefix(scope);
  const {attemptId}=scope;
  if (!validId(tabId)) throw new TypeError('Invalid tab');
  const key=prefix+tabId;
  return {
    save(draft) {
      if (draft.attemptId!==attemptId) return false;
      const raw=JSON.stringify(draft);
      const old=storage.getItem(key);
      if (practiceDraftTarget(null,null,draft)!=='current') return false;
      if (old===raw) return true;
      if (old!==null) {
        if (practiceDraftTarget(old,old,draft)!=='current') return false;
        const pending=JSON.parse(old).pendingOperation;
        if (pending && JSON.stringify(pending)!==JSON.stringify(draft.pendingOperation)) return false;
      }
      storage.setItem(key,raw);
      return true;
    },
    // Call only after reconciling this exact snapshot and operation.
    release(confirmed) {
      if (confirmed.attemptId!==attemptId || storage.getItem(key)!==JSON.stringify(confirmed)) return false;
      storage.removeItem(key);
      return true;
    },
    // Discovery only. No other tab may delete or silently replay this data.
    candidates() {
      const candidates=[];
      for (let i=0;i<storage.length;i++) {
        const slot=storage.key(i);
        if (!slot?.startsWith(prefix)) continue;
        const raw=storage.getItem(slot);
        let draft;
        try { draft=JSON.parse(raw); } catch { continue; }
        if (draft?.attemptId===attemptId && practiceDraftTarget(null,null,draft)==='current')
          candidates.push(draft);
      }
      return candidates;
    }
  };
}

// Capture once, before dispatching the request. A later response cannot grant
// permission to replace changes made in another tab while the request ran.
export function observePracticeDraft(storage,key) {
  return {key,raw:storage.getItem(key)};
}

// Only pass a grant following a confirmed begin/resume/reset. Ordinary saves
// must stay on the same lease and advance the existing sequence.
// The primary key stays readable by already open pages.
export function savePracticeDraft(storage,key,draft,scope,tabId,grant,confirmed) {
  // Validate the scope before accessing either the primary or the backup.
  backupPrefix(scope);
  if (scope.attemptId!==draft?.attemptId || !validId(tabId)) throw Error('PRACTICE_DRAFT_SCOPE');
  const previous=storage.getItem(key);
  const handoff=grant!==undefined && grant.key===key && grant.leaseId===draft.lease?.id &&
    grant.attemptId===draft.attemptId;
  const observed=grant===undefined?previous:grant.raw;
  // Only a reviewed choice after a definitive refusal may advance past the
  // displayed draft. Never grant authority over edits made during the request.
  if(handoff && confirmed?.action==='resume' && previous!==null && previous===observed &&
     grant.reviewedRaw===previous && confirmed.payload?.attemptId===draft.attemptId){
    const old=JSON.parse(previous);
    const seq=old?.snapshot?.sequence;
    if(old?.attemptId===draft.attemptId && sameOwner(draft.reviewOwner,old.reviewOwner) &&
       validId(old.lease?.id) && old.lease.id!==draft.lease.id &&
       Number.isSafeInteger(seq) && Number.isSafeInteger(seq+1) &&
       Number.isSafeInteger(draft.snapshot.sequence) && draft.snapshot.sequence>0 && seq>=draft.snapshot.sequence)
      draft.snapshot.sequence=seq+1;
  }
  const raw=JSON.stringify(draft);
  if ((grant===undefined || handoff) &&
      practiceDraftTarget(previous,observed,draft,handoff)!=='separate') {
    const saved=previous===null?null:JSON.parse(previous);
    const pending=saved?.pendingOperation;
    const sameAttempt=saved?.attemptId===draft.attemptId;
    const retained=sameAttempt && JSON.stringify(pending)===JSON.stringify(draft.pendingOperation);
    const resolved=validId(pending?.payload?.operationId) &&
      (sameAttempt || confirmed?.payload?.attemptId===saved.attemptId) &&
      JSON.stringify(pending)===JSON.stringify(confirmed);
    const keepReceipt=pending && !retained && !resolved;
    // An operation ID must never be rebound to different submission bytes.
    // Reject before creating an archive, including writes from another tab.
    if(sameAttempt && pending?.action==='submit' && draft.pendingOperation?.action==='submit' &&
       validId(pending.payload?.operationId) &&
       pending.payload.operationId===draft.pendingOperation.payload?.operationId && !retained)
      throw Error('PRACTICE_RECEIPT_CONFLICT');
    // A confirmed lease transfer does not mean that an older answer was
    // incorporated. Keep the exact bytes, including annotations and flags.
    const keepEdit=handoff && sameAttempt && saved.lease?.id!==draft.lease?.id &&
      ['answers','notes','annotations','flags'].some(k=>JSON.stringify(saved.snapshot[k])!==JSON.stringify(draft.snapshot[k]));
    if(keepReceipt || keepEdit) {
      // Keep the original snapshot
      // for manual review. Backups are never an automatic retry queue.
      const owner={...scope,attemptId:saved.attemptId};
      if(!validId(saved.lease?.id))throw Error('PRACTICE_DRAFT_CONFLICT');
      const suffix=keepReceipt?':receipt:'+pending.payload?.operationId:':edit:'+saved.lease.id+':'+saved.snapshot.sequence;
      const archive=practiceBackup(storage,owner,tabId+suffix);
      if(!archive.save(saved)) throw Error('PRACTICE_RECEIPT_CONFLICT');
      if(storage.getItem(key)!==previous) throw Error('PRACTICE_DRAFT_CHANGED');
    }
    // Old builds can replace the primary even during a denied account switch.
    // Keep the pending submission for manual comparison only. Never restore
    // its command from this slot. Subsequent saves reuse the same slot.
    const op=draft.pendingOperation;
    if(op?.action==='submit' && sameOwner(scope,draft.reviewOwner) &&
       validId(op.payload?.operationId) && op.payload.attemptId===scope.attemptId &&
       validId(draft.lease?.id) && op.payload.lease?.id===draft.lease.id) {
      const copy=practiceBackup(storage,scope,tabId+':pending:'+op.payload.operationId);
      if(!copy.save(draft)) throw Error('PRACTICE_RECEIPT_CONFLICT');
      if(storage.getItem(key)!==previous) throw Error('PRACTICE_DRAFT_CHANGED');
    }
    storage.setItem(key,raw);
    return true;
  }
  // Do not silently replace an unconfirmed edit or its pending receipt.
  if (!practiceBackup(storage,scope,tabId).save(draft)) throw Error('PRACTICE_BACKUP_CONFLICT');
  return false;
}

// A storage failure can outlive the tab's write lease. Retry only the
// captured edit, never a command, and never take over another tab's slot.
export function retryPracticeDraft(storage,failed,scope,tabId,lease) {
  if (backupPrefix(scope)!==backupPrefix(failed.scope)||tabId!==failed.tabId) return false;
  if (scope.classCode!==failed.scope.classCode||scope.assignmentId!==failed.scope.assignmentId) return false;
  const draft=JSON.parse(failed.raw);
  if (!validId(draft?.lease?.id)) return false;
  if (lease?.id===draft.lease?.id) return savePracticeDraft(storage,failed.key,draft,scope,tabId) ? 'current' : 'separate';
  return practiceBackup(storage,scope,tabId).save(draft) ? 'separate' : false;
}

// Read-only comparison for the pause screen. Never expose leases, commands,
// answer keys or passage excerpts from a stored operation.
function studentText(value) {
  if (typeof value==='string') return value;
  if (Array.isArray(value)) return value.filter(item=>typeof item==='string').join(', ');
  return '';
}
function safeLocation(item) {
  const key=item?.rootKey??'';
  const legacy=/^(reading-passage|reading-questions|listening-section)-(\d{1,3})$/.exec(key);
  const numbered=/^(reading-passage|reading-questions|listening-section)-p([1-9]\d{0,2})$/.exec(key);
  const listening=/^listening-(?:part-?|p)([1-9]\d{0,2})-(left|right)$/.exec(key);
  const root=numbered||legacy;
  let place='Vị trí đã lưu';
  if(root)place=(root[1]==='reading-passage'?'Bài đọc ':root[1]==='reading-questions'?'Nhóm câu hỏi ':'Phần nghe ')+(Number(root[2])+(numbered?0:1));
  else if(listening)place='Phần nghe '+Number(listening[1])+' · '+(listening[2]==='left'?'Khung trái':'Khung phải');
  const range=Number.isSafeInteger(item?.start)&&item.start>=0&&Number.isSafeInteger(item.end)&&item.end>item.start?' · ký tự '+item.start+'–'+item.end:'';
  return place+range;
}
function studentDraft(snapshot) {
  const answers=Object.entries(snapshot.answers??{})
    .filter(([number])=>/^[1-9]\d*$/.test(number))
    .map(([number,value])=>[number,studentText(value)]);
  const notes=Array.isArray(snapshot.annotations)?snapshot.annotations.map(item=>{
    const note=studentText(item?.note);
    if(!item?.rootKey&&!Number.isSafeInteger(item?.start))return note;
    return (item.kind==='note'?'Ghi chú':'Highlight')+' · '+safeLocation(item)+(note?' · '+note:'');
  }).filter(Boolean):[];
  const result={answers,notes:studentText(snapshot.notes),annotations:notes};
  if(Array.isArray(snapshot.flags)&&snapshot.flags.length)result.flags=snapshot.flags.filter(n=>Number.isSafeInteger(n)&&n>0&&n<=999);
  if(Array.isArray(snapshot.highlighted)&&snapshot.highlighted.length)result.highlights=snapshot.highlighted.map(id=>{
    const safe=/^(?:paragraph-)?([A-Z])$/.exec(String(id));
    return safe?'Đoạn '+safe[1]:'Đoạn đã đánh dấu';
  });
  return result;
}
function studentLines(snapshot){
 const data=studentDraft(snapshot),lines=data.answers.map(([n,a])=>'Câu '+n+' · '+(a||'Chưa trả lời'));
 if(data.notes)lines.push('Notes · '+data.notes);
 lines.push(...data.annotations);
 if(data.flags?.length)lines.push('Câu đánh dấu · '+data.flags.join(', '));
 if(data.highlights?.length)lines.push('Highlight đoạn · '+data.highlights.join(', '));
 return lines.join('\n')||'Chưa có đáp án hoặc ghi chú';
}

export function practiceComparison(storage,product,identity,attempt) {
  if (!['reading','listening'].includes(product)||!['paused','running'].includes(attempt?.status)||
      !validId(identity?.bindingId)||!validId(identity.studentRef)||!validId(identity.classCode)||!validId(attempt.id)) return null;
  const scope={product,bindingId:identity.bindingId,studentRef:identity.studentRef,attemptId:attempt.id};
  const matches=draft=>draft?.reviewOwner?.bindingId===identity.bindingId&&
    draft.reviewOwner.studentRef===identity.studentRef&&draft.reviewOwner.classCode===identity.classCode&&
    draft.reviewOwner.assignmentId===(identity.assignmentId??null);
  const copies=practiceBackup(storage,scope,'viewer').candidates().filter(matches);
  if (!copies.length) return null;
  const raw=storage.getItem(product+'-practice67-draft:'+identity.bindingId);
  let primary;
  try {primary=JSON.parse(raw);} catch {primary=null;}
  const useStored=matches(primary)&&primary.attemptId===attempt.id&&practiceDraftTarget(null,null,primary)==='current';
  const seen=new Set(useStored?[raw]:[]);
  const distinct=copies.filter(item=>{
    const value=JSON.stringify(item);
    if(seen.has(value))return false;
    seen.add(value);
    return true;
  });
  if(!distinct.length)return null;
  return {
    main:studentDraft(useStored?primary.snapshot:attempt),stored:useStored,
    copies:distinct.map(item=>studentDraft(item.snapshot))
  };
}

// Preserve only the still-authorized, unchanged comparison during a synchronous
// connectivity refresh. The network notice and available actions must refresh.
const comparisonState=new WeakMap();
export function refreshPracticeConnection(root,render) {
  const box=root.querySelector('.practice-draft-comparison');
  const state=comparisonState.get(box);
  if (!state||!box.open||box.hidden||!state.current()) return render();
  const {body}=state;
  const selection=window.getSelection();
  const range=selection&&body.contains(selection.anchorNode)&&body.contains(selection.focusNode)
    ? [selection.anchorNode,selection.anchorOffset,selection.focusNode,selection.focusOffset] : null;
  const focused=box.contains(document.activeElement)?document.activeElement:null;
  const offset=body.getBoundingClientRect().top, scroll=body.scrollTop;
  render();
  const next=root.querySelector('.practice-draft-comparison');
  if (!next||next===box||!comparisonState.has(next)||!state.current()) return;
  next.replaceWith(box);
  body.scrollTop=scroll;
  if (focused) focused.focus({preventScroll:true});
  if (range) selection.setBaseAndExtent(...range);
  window.scrollBy(0,body.getBoundingClientRect().top-offset);
}

export function showPracticeComparison(root,product,context) {
  const anchor=root.querySelector('.resume-card [data-action="resume"],.resume-card [data-action="check-network"]');
  if (!anchor) return;
  const initial=context();
  const {identity,attempt}=initial;
  const sameLesson=lessonGuard(initial.lesson);
  const owner=[identity?.bindingId,identity?.studentRef,identity?.classCode,attempt?.id,identity?.assignmentId];
  function activeContext() {
    const now=context();
    if (!now.visible||!sameLesson(now.lesson)||now.identity?.bindingId!==owner[0]||now.identity?.studentRef!==owner[1]||
        now.identity?.classCode!==owner[2]||now.attempt?.id!==owner[3]||now.identity?.assignmentId!==owner[4]) return null;
    return ['paused','running'].includes(now.attempt.status)?now:null;
  }
  // An online event may replace the entire pause screen during a switch.
  // Restore only a still-mounted screen for the same owner after a denial.
  if (initial.switching) {
    const waitForSwitch=()=>{
      if (!anchor.isConnected) return;
      const now=activeContext();
      if (!now) return;
      if (now.switching) window.requestAnimationFrame(waitForSwitch);
      else showPracticeComparison(root,product,context);
    };
    window.requestAnimationFrame(waitForSwitch);
    return;
  }
  function read() {
    const now=activeContext();
    return now&&!now.switching&&practiceComparison(window.localStorage,product,now.identity,now.attempt);
  }
  const el=(name,text)=>{
    const node=document.createElement(name);
    if (text!==undefined) node.textContent=text;
    return node;
  };
  const unavailable='Chưa đọc được nháp trên thiết bị. Giữ thẻ này mở và kiểm tra quyền lưu của trình duyệt.';
  try {if (!read()) return;} catch {anchor.after(el('p',unavailable));return;}
  const box=el('details'),summary=el('summary','Đối chiếu nháp trên thiết bị'),body=el('div');
  box.className='practice-draft-comparison';
  box.style.cssText='min-width:0;max-width:100%;overflow-wrap:anywhere;margin:4px 0';
  summary.style.cssText='cursor:pointer;font-weight:600;padding:8px 0;line-height:22px';
  body.style.cssText='max-height:45vh;overflow:auto;white-space:pre-wrap;user-select:text;-webkit-user-select:text';
  body.tabIndex=0;
  function appendDraft(label,data){
    body.append(el('strong',label));
    const lines=data.answers.map(([n,value])=>'Câu '+n+' · '+(value||'Chưa nhập'));
    if(data.notes) lines.push('Notes · '+data.notes);
    data.annotations.forEach((note,i)=>lines.push('Ghi chú '+(i+1)+' · '+note));
    if(data.flags?.length)lines.push('Câu đánh dấu · '+data.flags.join(', '));
    if(data.highlights?.length)lines.push('Highlight đoạn · '+data.highlights.join(', '));
    body.append(el('p',lines.join('\n')||'Chưa nhập câu trả lời hoặc ghi chú.'));
  }
  // One observer per mounted comparison. No storage reads or DOM
  // updates on unchanged frames, including while the user selects text.
  function guard() {
    if (!box.isConnected) return;
    let current;
    try {current=activeContext();} catch {current=null;}
    if (!current) {body.replaceChildren();box.remove();return;}
    if (current.switching && !box.hidden) {
      box.hidden=true;
      box.open=false;
      body.replaceChildren();
    } else if (!current.switching && box.hidden) {
      box.hidden=false;
    }
    window.requestAnimationFrame(guard);
  }
  let displayed;
  comparisonState.set(box,{body,current(){
    if (!displayed) return false;
    try {return displayed===JSON.stringify(read());} catch {return false;}
  }});
  box.addEventListener('toggle',()=>{
    displayed=undefined;
    body.replaceChildren();
    if (!box.open||box.hidden||!box.isConnected) return;
    let result;
    try {result=read();} catch {body.append(el('p',unavailable));return;}
    if (!result) {box.remove();return;}
    body.append(el('p','Chỉ xem. Bạn có thể chọn và sao chép phần muốn giữ. Bài vẫn tạm dừng.'));
    appendDraft(result.stored?'Bản chính trên thiết bị':'Bản đang mở',result.main);
    displayed=JSON.stringify(result);
    result.copies.forEach((draft,i)=>appendDraft('Nháp riêng '+(i+1),draft));
    box.scrollIntoView({block:'nearest'});
  });
  box.append(summary,body);
  anchor.after(box);
  guard();
}

// Capture the resume draft only after the preceding pause has settled.
// An intervening account switch or lease transfer cancels a queued click.
export function deferPracticeResume(resume,task,read) {
  const before=read();
  let requested=false;
  const wait=()=>{requested=true;};
  resume.afterPause=wait;
  const finish=()=>{
    if(resume.afterPause!==wait)return;
    delete resume.afterPause;
    if(!requested)return;
    const now=read();
    if(!now.ready||!validId(before.binding)||!validId(before.student)||!validId(before.attempt)||!validId(before.lease))return;
    if(now.binding===before.binding&&now.student===before.student&&now.attempt===before.attempt&&now.lease===before.lease)resume();
  };
  task.then(finish,finish);
}

// A pause acknowledgement must not restore the previous identity before
// a deferred Continue checks it. Compare captured values, not object identity.
function lessonGuard(lesson) {
  const code=lesson?.code,number=lesson?.lesson;
  return current=>current?.code===code&&current?.lesson===number;
}
export function practicePauseGuard(identity,lesson) {
  const sameLesson=lessonGuard(lesson);
  const {bindingId,studentRef,classCode,assignmentId}=identity??{};
  return (current,activeLesson)=>sameLesson(activeLesson)&&validId(bindingId)&&validId(studentRef)&&
    current?.bindingId===bindingId&&current.studentRef===studentRef&&
    current.classCode===classCode&&current.assignmentId===assignmentId;
}

// The response can grant a new lease. Match the original attempt and
// owner before touching either the session receipt or the learner's draft.
export function practiceResultMatches(identity,lesson,attempt,response){
  return sameOwner(identity,response?.identity)&&validId(lesson?.code)&&
    lesson.code===response.lesson?.code&&validId(attempt?.id)&&response.attempt?.id===attempt.id&&
    response.attempt.no===attempt.no&&response.attempt.status==='submitted';
}

export function practiceReplyMatches(identity,lesson,attempt,response,tab){
  const latest=Array.isArray(response?.attempts)&&response.attempts.at(-1);
  if(response?.lease&&(!validId(tab)||response.lease.owner!==tab||
    !validId(response.lease.id)||response.lease.id!==latest?.leaseId))return false;
  return sameOwner(identity,response?.identity)&&validId(attempt?.id)&&latest?.id===attempt.id&&
    validId(lesson?.code)&&response.lesson?.code===lesson.code&&
    (lesson.lesson==null||lesson.lesson===response.lesson?.lesson);
}

// Only compare learner responses. Timer ticks, focus and audio do not change an answer.
function answerKey(snapshot) {
  const answers=snapshot?.answers;
  if (!answers || typeof answers!=='object' || Array.isArray(answers)) throw Error('INVALID_ANSWERS');
  const entries=Object.entries(answers);
  for (const [key,value] of entries) {
    if (!/^[1-9]\d*$/.test(key) || typeof value!=='string') throw Error('INVALID_ANSWER');
  }
  return JSON.stringify(entries.filter(([,v])=>v.length>0));
}

// Learner content only. Omitted legacy fields inherit the known baseline.
function contentKey(snapshot,baseline={}) {
  const read=(key,fallback)=>Object.hasOwn(snapshot??{},key)?snapshot[key]:baseline[key]??fallback;
  return JSON.stringify([answerKey({answers:read('answers',{})}),read('notes',''),
    read('annotations',[]),read('flags',[]),read('highlighted',[])]);
}
function sameContent(baseline,candidate){return contentKey(baseline)===contentKey(candidate,baseline);}
function sameOwner(identity,other) {
  return ['bindingId','studentRef','classCode'].every(key=>validId(identity?.[key])&&identity[key]===other?.[key]) &&
    (identity.assignmentId??null)===(other.assignmentId??null);
}

// Pure decision. Never construct a replacement submit or choose between two drafts here.
export function practiceReviewPlan({identity,attempt,local,operation,state}) {
  const latest=Array.isArray(state?.attempts)&&state.attempts.at(-1);
  if (!sameOwner(identity,state?.identity) || !validId(attempt?.id) || latest?.id!==attempt.id ||
      (local?.reviewOwner && !sameOwner(identity,local.reviewOwner)) ||
      (local && local.attemptId!==attempt.id)) return null;
  if (operation && (operation.action!=='submit' || !validId(operation.payload?.operationId) ||
      operation.payload.attemptId!==attempt.id)) return null;
  if (latest.status==='submitted')
    return Number.isSafeInteger(latest.no)&&latest.no>0?{kind:'result',no:latest.no}:null;
  if (!['paused','running'].includes(latest.status)) return null;
  if (operation) {
    if (!validId(latest.leaseId)||operation.payload.lease?.id!==latest.leaseId) return null;
    const sent=operation.payload.snapshot;
    const key=contentKey(sent);
    const freshMetadata=answerKey(latest)===answerKey(sent)&&!sameContent(sent,latest)?latest:null;
    const seen=new Set([key]);
    const others=[attempt,local?.snapshot,freshMetadata].filter(Boolean).filter(item=>{const value=contentKey(item,sent);if(seen.has(value))return false;seen.add(value);return true;});
    if (!others.length) return {kind:'retry'};
    if (local && !sameOwner(identity,local.reviewOwner)) return null;
    return {kind:'confirm',sent,other:others[0],...(others.length>2?{more:others.slice(2)}:{}),...(others.every(item=>answerKey(item)===answerKey(sent))?{metadata:true}:{}),extra:others.length>1 &&
      !sameContent(others[0],others[1])?others[1]:null};
  }
  const recovery=practiceRecovery(latest,local);
  if (!recovery || local.pendingOperation) return null;
  if (latest.sequence<recovery.snapshot.sequence) return {kind:'recover',recovery};
  if (sameContent(latest,recovery.snapshot)) return {kind:'server'};
  if (!sameOwner(identity,local.reviewOwner)) return null;
  return {kind:'choose',latest,device:recovery.snapshot,...(answerKey(latest)===answerKey({answers:recovery.snapshot.answers??latest.answers})?{content:true}:{})};
}

// Consume a deliberate answer choice only. Keep server notes, audio and timer state.
export function practiceAnswerChoice(plan,choice,local,snapshotFrom) {
  if (plan?.kind!=='choose' || !['device','server'].includes(choice)) throw Error('CHOOSE_DRAFT');
  if (choice==='server') return null;
  if(plan.serverOnly)throw Error('REJECTED_DRAFT');
  const sequence=plan.latest.sequence+1;
  if (!Number.isSafeInteger(sequence)) throw Error('INVALID_SEQUENCE');
  const chosen={answers:plan.device.answers??plan.latest.answers};
  if(plan.content)for(const key of ['notes','annotations','flags','highlighted'])
    if(Object.hasOwn(plan.device,key))chosen[key]=plan.device[key];
  return {lease:local.lease,snapshot:{...snapshotFrom(plan.latest),...chosen,sequence,activeMs:plan.latest.activeMs}};
}

// Reconcile only already sent submissions for this learner and the current lease.
// Backup records never grant permission to send anything without a fresh server read.
// A 409 STALE_DRAFT is a definitive rejection of these bytes, never a receipt.
// Keep the rejected operation out of the queue of selectable submissions.
function rejectedCopies(storage,product,identity,attempt){
  const scope={product,bindingId:identity.bindingId,studentRef:identity.studentRef,attemptId:attempt.id};
  return practiceBackup(storage,scope,'review').candidates().filter(d=>
    d.rejectedOperation?.action==='submit'&&(!d.reviewGate||storage.getItem(d.reviewGate)===null)&&sameOwner(identity,d.reviewOwner)&&
    d.lease.id===attempt.leaseId&&d.rejectedOperation.payload?.lease?.id===attempt.leaseId&&
    d.rejectedOperation.payload.attemptId===attempt.id&&validId(d.rejectedOperation.payload.operationId));
}

export function rejectedPracticeReview(storage,product,identity,attempt,current=null){
  if(current&&current.action!=='submit')return current;
  const op=rejectedCopies(storage,product,identity,attempt).find(d=>{
    if(!current)return true;
    const {rejectedDraft,...sent}=current;
    return JSON.stringify(sent)===JSON.stringify(d.rejectedOperation);
  })?.rejectedOperation;
  return op?{...op,rejectedDraft:true}:current;
}

export function rememberPracticeRejection(storage,product,identity,attempt,operation,reservation){
  const {bindingId,studentRef,classCode,assignmentId=null}=identity;
  const {attemptId,lease,snapshot,operationId}=operation.payload;
  if(attempt?.id!==attemptId||lease?.id!==attempt.leaseId||!validId(operationId))return false;
  const scope={product,bindingId,studentRef,attemptId};
  const prior=practiceBackup(storage,scope,'review').candidates();
  if(prior.some(d=>sameOwner(identity,d.reviewOwner)&&d.lease?.id===lease.id&&
    d.rejectedOperation?.payload?.operationId===operationId&&
    (!d.reviewGate||storage.getItem(d.reviewGate)===null||
     JSON.stringify(d.rejectedOperation)!==JSON.stringify(operation))))return false;
  // Reserve space before retry. Only a definitive rejection removes the
  // gate while retaining the record. Interrupted requests stay unknown.
  if(reservation){
    const reviewGate='practice-review-pending:'+backupPrefix(scope)+reservation;
    const copy=practiceBackup(storage,scope,'reviewing:'+reservation);
    const draft={reviewOwner:{bindingId,studentRef,classCode,assignmentId},attemptId,lease,snapshot,
      rejectedOperation:operation,reviewGate};
    if(storage.getItem(reviewGate)!==null)return false;
    storage.setItem(reviewGate,'1');
    try{
      if(storage.getItem(reviewGate)!=='1'||!copy.save(draft))throw Error('RESERVE_FAILED');
    }catch(e){storage.removeItem(reviewGate);throw e;}
    return rejected=>{
      if(!rejected&&!copy.release(draft))return false;
      storage.removeItem(reviewGate);
      return storage.getItem(reviewGate)===null;
    };
  }
  const slot=practiceBackup(storage,scope,'rejected:'+lease.id+':'+operationId);
  return slot.save({reviewOwner:{bindingId,studentRef,classCode,assignmentId},attemptId,lease,snapshot,
    rejectedOperation:operation});
}

function submittedChoices({storage,product,identity,attempt,operation,local,state,plan}) {
  if(!plan || plan.kind==='result' || operation?.action!=='submit')return plan;
  const leaseId=state.attempts.at(-1).leaseId;
  const scope={product,bindingId:identity.bindingId,studentRef:identity.studentRef,attemptId:attempt.id};
  const entries=practiceBackup(storage,scope,'review').candidates();
  if(local)entries.push(local);
  const {rejectedDraft,...original}=operation;
  const choices=new Map([[operation.payload.operationId,original]]);
  for(const entry of entries){
    const {rejectedDraft:marked,...op}=entry.pendingOperation??{};
    if(marked&&!entries.some(row=>sameOwner(identity,row.reviewOwner)&&row.lease?.id===leaseId&&
      (!row.reviewGate||storage.getItem(row.reviewGate)===null)&&
      JSON.stringify(row.rejectedOperation)===JSON.stringify(op)))return null;
    if(!op||op.action!=='submit'||entry.lease?.id!==leaseId||!sameOwner(identity,entry.reviewOwner))continue;
    if(op.payload?.attemptId!==attempt.id||op.payload.lease?.id!==leaseId||!validId(op.payload.operationId))return null;
    answerKey(op.payload.snapshot);
    const id=op.payload.operationId;
    if(choices.has(id)&&JSON.stringify(choices.get(id))!==JSON.stringify(op))return null;
    choices.set(id,op);
  }
  const denied=new Map();
  for(const entry of entries){
    if(!sameOwner(identity,entry.reviewOwner)||entry.lease?.id!==leaseId)continue;
    const rejected=entry.rejectedOperation;
    if(!rejected||(entry.reviewGate&&storage.getItem(entry.reviewGate)!==null))continue;
    const id=rejected.payload?.operationId;
    if(rejected.action!=='submit'||!validId(id)||rejected.payload.attemptId!==attempt.id||
       rejected.payload.lease?.id!==leaseId)return null;
    denied.set(id,rejected);
  }
  if(operation.rejectedDraft&&!denied.has(operation.payload.operationId))return null;
  for(const [id,rejected] of denied){
    if(choices.has(id)&&JSON.stringify(choices.get(id))!==JSON.stringify(rejected))return null;
    choices.delete(id);
  }
  if(!choices.size){
    const latest=state.attempts.at(-1);
    if(!sameOwner(identity,local?.reviewOwner)||local.lease?.id!==leaseId||
       !validId(leaseId)||attempt.leaseId!==leaseId||!Number.isSafeInteger(latest.sequence)||latest.sequence<0||
       practiceDraftTarget(null,null,local)!=='current')return null;
    answerKey(latest);answerKey(local.snapshot);
    const serverOnly=[...denied.values()].some(op=>sameContent(op.payload.snapshot,local.snapshot));
    return {kind:'choose',content:true,latest,device:local.snapshot,serverOnly,
      rejected:[...denied.values()].map(op=>op.payload.snapshot)};
  }
  if(choices.size===1&&!denied.size)return plan;
  return {kind:'pickSubmit',choices:[...choices.values()],leaseId,sequence:state.attempts.at(-1).sequence};
}

function reviewDialog({modal,openModal,closeModal},plan,accept,current,invalidated) {
  const submit=plan.kind==='confirm';
  const picking=plan.kind==='pickSubmit';
  const retryChoice=submit&&plan.metadata;
  const rows=plan.serverOnly?[['Bản trên máy chủ',plan.latest]]:picking?plan.choices.map((op,index)=>['Bản gửi '+(index+1),op.payload.snapshot]):submit?[['Bài đã gửi trước đó',plan.sent],['Nháp giữ lại',plan.other]]:
    [['Đáp án trên thiết bị',plan.device],['Đáp án trên máy chủ',plan.latest]];
  if (plan.extra) rows.push(['Bản khác để đối chiếu',plan.extra]);
  for(const extra of plan.more??[])rows.push(['Bản nội dung khác',extra]);
  const explanation=plan.serverOnly?'Bản trên thiết bị trùng bài bị từ chối. Bạn có thể xem lại và chọn bản máy chủ để làm tiếp. Không gửi lại bài bị từ chối.':plan.rejected?'Máy chủ chưa ghi nhận bài nộp. Chọn nháp trên thiết bị hoặc bản máy chủ để làm tiếp. Bài bị từ chối chỉ để xem, không gửi lại.':picking?'Máy chủ chưa ghi nhận bài nộp. So sánh các bản bên dưới, chọn một bản rồi xác nhận gửi lại đúng bản đó. Các bản khác được giữ để đối chiếu.':retryChoice?'Đáp án giống nhau nhưng ghi chú hoặc đánh dấu khác nhau. Chọn bài đã gửi để thử lại đúng lệnh cũ. Chọn bản khác để giữ các bản đối chiếu và không gửi.':submit?'Chưa thấy biên nhận. Nếu thử lại, hệ thống chỉ gửi đúng bài đã gửi trước đó. Nháp khác vẫn được giữ trên thiết bị.':
    (plan.content?'Hai bản có ghi chú hoặc đánh dấu khác nhau. Chọn bản nội dung để tiếp tục. Thời gian và vị trí làm bài theo máy chủ.':'Hai bản có đáp án khác nhau. Chọn đáp án để tiếp tục. Ghi chú, thời gian và vị trí làm bài theo máy chủ.')+' Bản trên thiết bị vẫn được giữ để đối chiếu.';
  let choice,lifecycle;
  openModal(plan.rejected?'Chọn bản để làm tiếp':picking?'Chọn bản đã gửi để thử lại':submit?'Kiểm tra trước khi gửi lại':plan.content?'Chọn bản ghi chú và đánh dấu':'Chọn bản đáp án',
    '<style>dialog[data-practice-review][open]{display:flex;flex-direction:column;box-sizing:border-box;max-height:calc(100dvh - 24px);overflow:hidden}dialog[data-practice-review]>h2,dialog[data-practice-review]>.actions{flex:none}dialog[data-practice-review]>.actions{display:flex;flex-wrap:wrap;margin-top:12px}dialog[data-practice-review]>.actions>button{min-width:0;max-width:100%;white-space:normal;overflow-wrap:anywhere}dialog[data-practice-review] [data-review-body]{min-height:0;overflow:auto;overflow-wrap:anywhere}dialog[data-practice-review] [data-drafts]{white-space:pre-wrap;overflow-wrap:anywhere}</style><div data-review-body><p>'+explanation+'</p><div data-drafts></div></div>',
    picking?'Xác nhận gửi lại bản đã chọn':submit?'Gửi lại đúng bài trước':plan.content?'Dùng nội dung đã chọn':'Dùng đáp án đã chọn',()=>{if(submit&&!retryChoice||choice)return lifecycle?lifecycle.accept(choice):accept(choice);});
  const button=modal.querySelector('[data-action="confirm-modal"]');
  button.disabled=!submit||Boolean(retryChoice);
  const box=modal.querySelector('[data-drafts]');
  const doc=box.ownerDocument;
  for (const [i,[title,data]] of rows.entries()) {
    const section=doc.createElement('section');
    const label=doc.createElement('label');
    if (!submit||retryChoice) {
      const radio=doc.createElement('input');
      radio.type='radio';radio.name='practice-answer-choice';
      radio.addEventListener('change',()=>{
        if (radio.checked) {choice=plan.serverOnly?'server':picking?plan.choices[i].payload.operationId:retryChoice?(i===0?'retry':'keep'):i===0?'device':'server';
          if(retryChoice)button.textContent=i===0?'Gửi lại đúng bài trước':'Giữ các bản, không gửi';
          button.disabled=false;
        }
      });
      label.append(radio);
    }
    label.append(plan.serverOnly?title:plan.content?(i===0?'Bản trên thiết bị':'Bản trên máy chủ'):title);
    const content=doc.createElement('p');
    content.textContent=studentLines(data);
    section.append(label,content);box.append(section);
  }
  for(const snapshot of plan.rejected??[]){
    const record=doc.createElement('section'),body=doc.createElement('p');
    body.textContent=studentLines(snapshot);
    record.append('Bài bị từ chối · Chỉ xem',body);box.append(record);
  }
  // This lifetime belongs only to this comparison, including a pending recheck.
  const view=modal.ownerDocument?.defaultView;
  if(!view||!closeModal)return;
  let frame,accepting=false,stopped=false;
  const owns=()=>modal.querySelector('[data-drafts]')===box;
  const cleanup=()=>{
    if(stopped)return;
    stopped=true;view.cancelAnimationFrame(frame);
    doc.removeEventListener('visibilitychange',check);
    view.removeEventListener('storage',check);
    view.removeEventListener('pagehide',dismiss);
    modal.removeEventListener('close',closed);
    if(owns()||!modal.querySelector('[data-drafts]'))modal.removeAttribute('data-practice-review');
  };
  const dismiss=()=>{
    invalidated();
    if(owns()){
      if(modal.open)closeModal();
      box.replaceChildren();
    }
    cleanup();
  };
  const valid=(full=true)=>{try{return !doc.hidden&&current(full);}catch{return false;}};
  const check=(full=true)=>{
    if(stopped)return;
    if(!owns()||!valid(full))return dismiss();
    if(!modal.open&&!accepting)return cleanup();
  };
  const closed=()=>{if(!accepting)cleanup();};
  // Same-tab edits can keep both the lease and sequence. Bound full reads
  // while still checking ownership each frame and before any action.
  let nextFull=0;
  const tick=(now=0)=>{
    const full=now>=nextFull;
    if(full)nextFull=now+1000;
    check(full);
    if(!stopped)frame=view.requestAnimationFrame(tick);
  };
  lifecycle={accept:async value=>{
    if(stopped||!valid()){if(!stopped)dismiss();return;}
    accepting=true;
    try{return await accept(value);}finally{cleanup();}
  }};
  modal.setAttribute('data-practice-review','');
  doc.addEventListener('visibilitychange',check);
  view.addEventListener('storage',check);
  view.addEventListener('pagehide',dismiss);
  modal.addEventListener('close',closed);
  tick();
}

// The previous production app stored the primary draft under the verified binding
// without reviewOwner. Never infer ownership for an arbitrary backup slot.
export function legacyPrimaryForReview({key,product,identity,lesson,attempt,state,local}) {
  if (!local || Object.hasOwn(local,'reviewOwner')) return local;
  if (!['reading','listening'].includes(product) || key!==product+'-practice67-draft:'+identity.bindingId ||
      !sameOwner(identity,state?.identity) || !validId(lesson?.code) || !lessonGuard(lesson)(state.lesson)) return local;
  const live=state.attempts?.at(-1);
  if (!practiceRecovery(attempt,local) || !practiceRecovery(live,local) ||
      !['paused','running'].includes(live.status)) return local;
  const {bindingId,studentRef,classCode,assignmentId}=identity;
  return {...local,reviewOwner:{bindingId,studentRef,classCode,assignmentId:assignmentId??null}};
}

export function showPracticeRecoveryNotice(root,message) {
  const button=root?.querySelector?.('.resume-card [data-action="resume"],.resume-card [data-action="check-network"]');
  if(!button||!message)return false;
  const card=button.closest('.resume-card');
  let notice=card.querySelector('[data-practice-recovery-notice]');
  if(!notice){
    notice=button.ownerDocument.createElement('p');
    notice.setAttribute('data-practice-recovery-notice','');
    notice.className='note warning';
    notice.setAttribute('role','status');
    notice.setAttribute('aria-live','polite');
    notice.style.overflowWrap='anywhere';
    const first=button.previousElementSibling;
    (first?.dataset?.action==='lookup-receipt'?first:button).before(notice);
  }
  notice.textContent=message;
  const prior=root.querySelector('#listening-recovery-notice');
  if(prior&&prior.textContent===message)prior.hidden=true;
  const height=button.ownerDocument.defaultView.innerHeight;
  const rect=notice.getBoundingClientRect(),end=button.getBoundingClientRect();
  if(end.bottom>height&&end.bottom-rect.top<=height)button.scrollIntoView({block:'end'});
  else if(rect.top<0||rect.bottom>height)notice.scrollIntoView({block:'nearest'});
  return true;
}

export function practiceSubmissionHint(operation,attempt) {
  if(operation?.action!=='submit'||!validId(attempt?.id)||operation.payload?.attemptId!==attempt.id||
     !validId(operation.payload.operationId)||!['paused','running'].includes(attempt.status))return '';
  if(operation.rejectedDraft)return 'Lần nộp trước bị từ chối vì bản nháp đã thay đổi. Nhấn Tiếp tục để kiểm tra và đối chiếu các bản.';
  return '“Tiếp tục” sẽ kiểm tra kết quả và có thể thử lại đúng lần nộp trước. Nếu có bản khác, bạn sẽ được hỏi trước khi gửi lại.';
}

export async function reviewPracticeResume(ui) {
  const {read,storage,key,product,tab,notify,snapshotFrom}=ui;
  const {identity,lesson,attempt,operation}=read();
  const owner=practicePauseGuard(identity,lesson);
  const reviewOwner=identity&&{bindingId:identity.bindingId,studentRef:identity.studentRef,classCode:identity.classCode,assignmentId:identity.assignmentId??null};
  const doc=ui.modal?.ownerDocument;
  let abandoned=Boolean(doc?.hidden);
  const leave=()=>{if(doc.hidden)abandoned=true;};
  doc?.addEventListener('visibilitychange',leave);
  const same=(ready=true)=>{
    const now=read();
    return !abandoned&&!doc?.hidden&&owner(now.identity,now.lesson)&&now.attempt===attempt&&now.operation===operation&&(!ready||now.ready);
  };
  const warn=()=>{if(same())notify(ui.receiptOnly
    ?'Chưa xác minh được kết quả. Bài chưa được gửi lại. Giữ thẻ này mở và kiểm tra lại.'
    :'Chưa xác minh được bản hiện tại. Giữ thẻ này mở và bấm Tiếp tục để kiểm tra lại.');};
  try {
    const raw=storage.getItem(key);
    let local;
    const fingerprint=()=>JSON.stringify([attempt.id,attempt.no,attempt.leaseId,contentKey(attempt),attempt.sequence,operation]);
    const before=fingerprint();
    const id=attempt.id,lease=attempt.leaseId,sequence=attempt.sequence;
    const stable=()=>same()&&storage.getItem(key)===raw&&before===fingerprint();
    const inspect=async()=>{
      const state=await ui.state();
      if (!stable()) return {};
      if(!practiceReviewMatches(identity,lesson,attempt,state,tab))return {};
      local=legacyPrimaryForReview({key,product,identity,lesson,attempt,state,local:JSON.parse(raw)});
      const base=practiceReviewPlan({identity,attempt,local,operation,state});
      const plan=submittedChoices({storage,product,identity,attempt,operation,local,state,plan:base});
      return {plan,state};
    };
    const archive=plan=>{
      const scope={product,bindingId:identity.bindingId,studentRef:identity.studentRef,attemptId:attempt.id};
      // The owner is captured before the first server read.
      const save=(tag,draft)=>{
        if(!stable())throw Error('ARCHIVE_FAILED');
        // A legacy tab can replace content without advancing its sequence.
        // Reuse identical archives and keep every different snapshot intact.
        const stem=tab+':review:'+tag+':'+draft.snapshot.sequence;
        const prefix=backupPrefix(scope);
        const raw=JSON.stringify(draft);
        const limit=storage.length??0;
        for(let index=0;index<=limit;index++){
          const slot=index?stem+':'+index:stem;
          const prior=storage.getItem(prefix+slot);
          if(prior===raw)return;
          if(prior!==null)continue;
          if(!stable()||!practiceBackup(storage,scope,slot).save(draft))break;
          return;
        }
        throw Error('ARCHIVE_FAILED');
      };
      if (local) save('local',local);
      // Older tabs can leave the command only in session storage. Keep a
      // read-only copy before retry without adding a new retry candidate.
      if(plan.kind==='confirm'&&!plan.metadata){
        const bytes=JSON.stringify(operation);
        const retained=practiceBackup(storage,scope,'review').candidates().some(draft=>
          sameOwner(identity,draft.reviewOwner)&&
          JSON.stringify(draft.pendingOperation??draft.archivedOperation)===bytes);
        if(!retained)save('sent',{reviewOwner,attemptId:attempt.id,lease:operation.payload.lease,
          snapshot:operation.payload.snapshot,remainingMs:attempt.remainingMs,archivedOperation:operation});
      }
      if(plan.kind==='confirm'&&plan.metadata){
        for(const [index,snapshot] of [plan.sent,plan.other,plan.extra,...(plan.more??[])].filter(Boolean).entries())
          save('content'+index,{reviewOwner,attemptId:attempt.id,lease:operation.payload.lease,snapshot,
            remainingMs:attempt.remainingMs,...(index===0?{pendingOperation:operation}:{})});
      }
      if (plan.kind==='choose') {
        save('server',{reviewOwner,attemptId:attempt.id,lease:local.lease,snapshot:{...snapshotFrom(plan.latest),activeMs:plan.latest.activeMs},remainingMs:plan.latest.remainingMs});
      } else if (operation && (!local || !sameContent(attempt,local.snapshot))) {
        save('tab',{reviewOwner,attemptId:attempt.id,lease:operation.payload.lease,snapshot:snapshotFrom(attempt),remainingMs:attempt.remainingMs});
      }
    };
    const result=({plan,state})=>{
      if(plan?.kind!=='result')return false;
      archive(plan);
      if(stable())ui.result(state,plan.no);
      else warn();
      return true;
    };
    const initial=await inspect();
    if(result(initial))return;
    const {plan}=initial;
    if(!plan)return warn();
    // A learner may ask only for the receipt, even when retry would be safe.
    if(ui.receiptOnly){
      if(!stable())return warn();
      notify('Chưa thấy biên nhận cho lần này. Bài chưa được gửi lại. Bạn có thể kiểm tra lại sau.');
      return;
    }
    if(plan.kind==='retry')return ui.retry(operation);
    if(plan.kind==='recover'||plan.kind==='server')return ui.resume(plan.recovery);
    const signature=p=>p?.kind==='choose'?JSON.stringify([p.kind,p.latest.id,p.latest.leaseId,p.latest.sequence,snapshotFrom(p.latest),p.device,p.rejected,p.serverOnly]):JSON.stringify(p);
    const stamp=signature(plan);
    let confirming=false;
    reviewDialog(ui,plan,async choice=>{
      if(confirming)return;
      confirming=true;
      try {
        if(!stable())return warn();
        const next=await inspect();
        if(result(next))return;
        if(signature(next.plan)!==stamp)return warn();
        archive(next.plan);
        if(!stable())return warn();
        if(plan.kind==='pickSubmit'){
          const chosen=next.plan.choices.find(op=>op.payload.operationId===choice);
          if(!chosen)return warn();
          const scope={product,bindingId:identity.bindingId,studentRef:identity.studentRef,attemptId:attempt.id};
          for(const op of next.plan.choices){
            const {lease,snapshot,operationId}=op.payload;
            if(!stable())return warn();
            const copy={reviewOwner,
              attemptId:attempt.id,lease,snapshot,pendingOperation:op};
            if(!practiceBackup(storage,scope,tab+':selected:'+operationId).save(copy))throw Error('ARCHIVE_FAILED');
          }
          if(!stable())return warn();
          return ui.retry(chosen);
        }
        if(plan.kind==='confirm'){
          if(plan.metadata&&choice!=='retry'){notify('Đã giữ các bản để chép thủ công. Chưa gửi lại bài.');return;}
          return ui.retry(operation);
        }
        return ui.resume(practiceAnswerChoice(next.plan,choice,local,snapshotFrom),next.plan.rejected ? raw : undefined);
      }catch{warn();}
    },full=>same(false)&&attempt.id===id&&attempt.leaseId===lease&&attempt.sequence===sequence&&
      (!full||(storage.getItem(key)===raw&&before===fingerprint())),()=>{abandoned=true;});
  }catch{warn();}
  finally{doc?.removeEventListener('visibilitychange',leave);}
}

// A submitted attempt is terminal. Its sequence may precede the in-flight draft.
// Resolve ambiguous delivery with a read only. Explicit retries remain in reviewPracticeResume.
export async function readPracticeSubmission({identity,lesson,attempt,operation,tab,live,send,read}){
  const payload=operation?.payload;
  if(operation?.action!=='submit'||!validId(payload?.operationId)||!validId(attempt?.id)||
     payload.attemptId!==attempt.id||!Number.isSafeInteger(attempt.no)||attempt.no<1||!live())return;
  const matches=data=>practiceSubmissionReceipt(identity,lesson,attempt,data,tab);
  let failure;
  try{
    const reply=await send();
    if(!live())return;
    if(matches(reply))return reply;
  }catch(error){
    const status=error.status??error.httpStatus;
    if(status>=400&&status<500&&status!==408)throw error;
    failure=error;
  }
  if(!live())return;
  try{
    const state=await read();
    if(live()&&matches(state))return state;
  }catch{}
  if(failure&&live())throw failure;
}

// An earlier autosave can replace objects without changing the learner or attempt.
// Capture scalar values so an in-place update cannot change the original scope.
export function practiceSubmitGuard(operation,read){
  const initial=read();
  const {token,scope}=initial;
  const no=initial.attempt?.no,leaseId=initial.lease?.id;
  return ()=>{
    const now=read();
    return Number.isSafeInteger(no)&&no>0&&!now.changingStudent&&token===now.token&&operation===now.operation&&scope===now.scope&&
      now.attempt?.no===no&&now.attempt.status!=='submitted'&&now.lease?.id===leaseId;
  };
}

// The same receipt is required after submit and on both reads of a paused review.
function practiceReviewMatches(identity,lesson,attempt,state,tab){
  if(!practiceReplyMatches(identity,lesson,attempt,state,tab))return false;
  const last=state.attempts.at(-1);
  return Number.isSafeInteger(attempt.no)&&attempt.no>0&&last.no===attempt.no&&
    (last.status!=='submitted'||validId(last.submissionId));
}

export function practiceSubmissionReceipt(identity,lesson,attempt,state,tab){
  return practiceReviewMatches(identity,lesson,attempt,state,tab)&&state.attempts.at(-1).status==='submitted';
}

// Preserve a separate, read-only copy of newer device edits on the result screen.
export function practiceDraftNotice(storage,key,identity,attempt,escape){
  try{
    if(attempt?.status!=='submitted'||!validId(attempt.id))return '';
    const draft=JSON.parse(storage.getItem(key));
    if(draft?.attemptId!==attempt.id||!sameOwner(identity,draft.reviewOwner))return '';
    const copy=draft.snapshot;
    if(!copy||sameContent(attempt,copy))return '';
    const answers=Object.entries(copy.answers).filter(([,v])=>v.length)
      .map(([n,v])=>'<li>Câu '+escape(n)+' · '+escape(v)+'</li>').join('');
    const notes=(copy.annotations??[]).map(a=>'<li>'+escape(a.quote)+(a.note?' · '+escape(a.note):'')+'</li>').join('');
    const list=(label,items)=>items?.length?'<p>'+label+escape(items.join(', '))+'</p>':'';
    return '<details class="note warning" data-practice-saved-edits style="overflow-wrap:anywhere"><summary>Nháp trên thiết bị khác bài đã nộp · Xem nháp</summary>'+
      '<p>Điểm tính theo bài máy chủ đã nhận. Nháp này được giữ riêng để bạn đối chiếu.</p>'+
      (answers?'<ul>'+answers+'</ul>':'<p>Chưa nhập đáp án.</p>')+
      (copy.notes?'<p>Ghi chú · '+escape(copy.notes)+'</p>':'')+(notes?'<ul>'+notes+'</ul>':'')+
      list('Câu đánh dấu · ',copy.flags)+list('Câu tô sáng · ',copy.highlighted)+'</details>';
  }catch{return '';}
}
