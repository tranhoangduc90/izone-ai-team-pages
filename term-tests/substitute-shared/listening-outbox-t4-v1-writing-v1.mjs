export function createListeningOutbox({database,transactionDone,requestResult,normalizeScope,key,uuid}){
 async function writeDecision(fn){
  const db=await database(),transaction=db.transaction('outbox','readwrite');
  const complete=transactionDone(transaction),items=transaction.objectStore('outbox');
  try{
   const value=await fn(items);
   await complete;
   return value;
  }catch(error){try{transaction.abort();}catch{}await complete.catch(()=>{});throw error;}
 }
 const interruptionKey=scope=>key(scope,'listening:interruption');
 const eofKey=scope=>key(scope,'listening:eof');
 async function queueSection(identity,skill,answers,recovery){
  const scope=normalizeScope(identity);
  if(!['reading','listening'].includes(skill))throw Error('OFFLINE_SKILL_INVALID');
  const payload=JSON.parse(JSON.stringify(answers));
  return writeDecision(async items=>{
   const itemKey=key(scope,'section:'+skill),old=await requestResult(items.get(itemKey));
   if(old){if(JSON.stringify(old.answers)!==JSON.stringify(payload))throw Error('OFFLINE_SUBMISSION_CONFLICT');return old;}
   if(skill==='listening'&&await requestResult(items.get(interruptionKey(scope))))throw Error('OFFLINE_LISTENING_INTERRUPTED');
   const row={key:itemKey,scope,skill,answers:payload,status:'pending',queuedAt:Date.now(),
    ...(recovery?{recovery}: {})};
   items.add(row);return row;
  });
 }
 async function rememberHold(identity,skill,hold,code){
  const scope=normalizeScope(identity);
  return writeDecision(async items=>{
   const row=await requestResult(items.get(key(scope,skill==='writing'?'writing':'section:'+skill)));
   if(!row||row.status!=='pending'||!row.recovery||row.recovery.operationId!==hold?.operationId)return;
   items.put({...row,hold,holdCode:code});
  });
 }
 async function confirmSectionElsewhere(identity,skill,operationId,official){
  const scope=normalizeScope(identity);
  if(!['reading','listening'].includes(skill)||official?.submittedInAnotherRun!==true||official.persisted!==true||
   official.submissionReceipt||official.testSlug!==scope.testSlug||official.classCode!==scope.classCode||
   official.studentRef!==scope.studentRef||official.clientRunId!==scope.clientRunId||
   official.historyEpoch!==scope.historyEpoch||official.skill!==skill||
   !/^[a-f0-9]{64}$/.test(official.snapshotHash||'')||!Number.isFinite(Date.parse(official.submittedAt)))
   throw Error('OFFLINE_OFFICIAL_SECTION_INVALID');
  return writeDecision(async items=>{
   const row=await requestResult(items.get(key(scope,'section:'+skill)));
   if(!row||row.recovery?.operationId!==operationId||!['pending','superseded'].includes(row.status))
    throw Error('OFFLINE_SUBMISSION_CONFLICT');
   if(row.status==='superseded'&&row.official?.snapshotHash!==official.snapshotHash)
    throw Error('OFFLINE_OFFICIAL_SECTION_CHANGED');
   if(row.status==='superseded')return row;
   const updated={...row,status:'superseded',official};
   items.put(updated);return updated;
  });
 }
 async function queueWriting(identity,payload,recovery){
  const scope=normalizeScope(identity),itemKey=key(scope,'writing');
  return writeDecision(async items=>{
   const old=await requestResult(items.get(itemKey));
   if(old)return old;
   const row={key:itemKey,scope,skill:'writing',payload:structuredClone(payload),status:'pending',
    queuedAt:Date.now(),...(recovery?{recovery}:{})};
   items.add(row);return row;
  });
 }
 async function writingDelivery(identity,operationId,action,detail={}){
  const scope=normalizeScope(identity),itemKey=key(scope,'writing');
  return writeDecision(async items=>{
   const row=await requestResult(items.get(itemKey));
   if(!operationId||row?.status!=='pending'||row.recovery?.operationId!==operationId)return false;
   const now=Date.now(),tries=row.sendCount||0;
   if(action==='claim'){
    if(row.sendStopped||tries>=4||row.sendAfter>now)return false;
    items.put({...row,sendCount:tries+1,sendAfter:now+90000});
    return tries+1;
   }
   if(!tries||tries!==detail.tryNumber)return false;
   if(action==='release'&&tries===1&&!row.recovery.automatic&&!row.holdCode&&detail.canEdit()){
    items.add({...row,status:'rejected',key:key(scope,'rejected:'+operationId)});
    items.delete(itemKey);return true;
   }
   const delay=Math.max([2000,5000,15000][tries-1]||0,detail.retryMs||0);
   const stopped=action!=='retry'||tries>=4;
   items.put({...row,sendStopped:stopped,sendAfter:now+delay});
   return stopped?false:delay;
  });
 }
 async function claimWritingDispatch(identity,operationId){
  const scope=normalizeScope(identity);
  return writeDecision(async items=>{
   const row=await requestResult(items.get(key(scope,'writing')));
   const now=Date.now();
   if(row?.recovery?.operationId!==operationId||(row.dispatchTries||0)>=2||(row.dispatchAfter||0)>now)return false;
   items.put({...row,dispatchTries:(row.dispatchTries||0)+1,dispatchAfter:now+15000});
   return true;
  });
 }
 async function acknowledgeWriting(identity,receipt){
  const scope=normalizeScope(identity);
  return writeDecision(async items=>{
   const row=await requestResult(items.get(key(scope,'writing')));
   if(!row||row.status==='superseded'||receipt?.accepted!==true||typeof receipt.grading?.status!=='string'||
     (row.recovery&&receipt.submissionReceipt?.operationId!==row.recovery.operationId))throw Error('OFFLINE_WRITING_RECEIPT_INVALID');
   const next={...row,status:'acknowledged',receipt:{status:receipt.grading.status,ready:receipt.grading.ready===true,
    ...(receipt.submissionReceipt?{submissionReceipt:receipt.submissionReceipt}:{})},acknowledgedAt:Date.now()};
   items.put(next);return next;
  });
 }
 async function confirmWritingElsewhere(identity,operationId,progress){
  const scope=normalizeScope(identity);
  if(progress?.testSlug!==scope.testSlug||progress.classCode!==scope.classCode||
   progress.studentRef!==scope.studentRef||progress.clientRunId!==scope.clientRunId||
   progress.historyEpoch!==scope.historyEpoch||
   progress.officialWriting?.submittedInAnotherRun!==true||
   !['queued','processing','ready','failed'].includes(progress.officialWriting.status)||
   !Number.isFinite(Date.parse(progress.officialWriting.submittedAt)))throw Error('OFFLINE_OFFICIAL_WRITING_INVALID');
  return writeDecision(async items=>{
   const row=await requestResult(items.get(key(scope,'writing')));
   if(!row||row.recovery?.operationId!==operationId||!['pending','superseded'].includes(row.status))
    throw Error('OFFLINE_SUBMISSION_CONFLICT');
   if(row.status==='superseded'&&row.official?.submittedAt!==progress.officialWriting.submittedAt)
    throw Error('OFFLINE_OFFICIAL_WRITING_CHANGED');
   const official={status:progress.officialWriting.status,submittedAt:progress.officialWriting.submittedAt};
   const updated={...row,status:'superseded',official};
   items.put(updated);return updated;
  });
 }
 async function listeningOutcome(identity){
  const scope=normalizeScope(identity),db=await database(),transaction=db.transaction('outbox','readonly');
  const complete=transactionDone(transaction),items=transaction.objectStore('outbox');
  const [interruption,submission,eof]=await Promise.all([
   requestResult(items.get(interruptionKey(scope))),requestResult(items.get(key(scope,'section:listening'))),
   requestResult(items.get(eofKey(scope)))]);
  await complete;
  return {interruption:interruption??null,submission:submission??null,eof:eof??null};
 }
 async function recordListeningEof(identity,value){
  const scope=normalizeScope(identity),itemKey=eofKey(scope);
  return writeDecision(async items=>{
   const previous=await requestResult(items.get(itemKey));
   if(previous)return previous;
   if(await requestResult(items.get(interruptionKey(scope)))||await requestResult(items.get(key(scope,'section:listening'))))return null;
   const row={key:itemKey,scope,audioEndedAt:value.audioEndedAt,listeningDeadlineAt:value.listeningDeadlineAt,
    heardSeconds:value.heardSeconds,status:'pending'};
   items.add(row);return row;
  });
 }
 async function acknowledgeListeningEof(identity,receipt){
  const scope=normalizeScope(identity),itemKey=eofKey(scope);
  return writeDecision(async items=>{
   const row=await requestResult(items.get(itemKey));
   if(!row||!receipt||receipt.testSlug!==scope.testSlug||receipt.classCode!==scope.classCode
    ||receipt.studentRef!==scope.studentRef||receipt.clientRunId!==scope.clientRunId||receipt.historyEpoch!==scope.historyEpoch
    ||receipt.offlineDeviceId!==scope.deviceId||receipt.offlineGeneration!==scope.generation
    ||receipt.audioEndedAt!==row.audioEndedAt||receipt.listeningDeadlineAt!==row.listeningDeadlineAt)
    throw Error('OFFLINE_EOF_RECEIPT_INVALID');
   const acknowledged={...row,status:'acknowledged'};
   items.put(acknowledged);return acknowledged;
  });
 }
 async function queueListeningInterruption(identity,value){
  const scope=normalizeScope(identity),itemKey=interruptionKey(scope);
  if(!uuid.test(value?.operationId)||!['learner_report','reload'].includes(value?.reason)
   ||!Number.isFinite(Date.parse(value?.capturedAt)))throw Error('OFFLINE_INTERRUPTION_INVALID');
  return writeDecision(async items=>{
   const previous=await requestResult(items.get(itemKey));
   if(previous)return previous;
   if(await requestResult(items.get(key(scope,'section:listening')))||await requestResult(items.get(eofKey(scope))))
    throw Error('OFFLINE_LISTENING_COMPLETED');
   const row={key:itemKey,scope,operationId:value.operationId,reason:value.reason,capturedAt:value.capturedAt,status:'pending'};
   items.add(row);return row;
  });
 }
 async function acknowledgeListeningInterruption(identity,receipt){
  const scope=normalizeScope(identity),itemKey=interruptionKey(scope);
  return writeDecision(async items=>{
   const row=await requestResult(items.get(itemKey)),outcome=receipt?.listeningInterruption;
   if(!row||!receipt||receipt.testSlug!==scope.testSlug||receipt.classCode!==scope.classCode||receipt.studentRef!==scope.studentRef
    ||receipt.clientRunId!==scope.clientRunId||receipt.historyEpoch!==scope.historyEpoch
    ||receipt.offlineDeviceId!==scope.deviceId||receipt.offlineGeneration!==scope.generation
    ||outcome?.operationId!==row.operationId||outcome.reason!==row.reason||outcome.capturedAt!==row.capturedAt
    ||!Number.isFinite(Date.parse(outcome.recordedAt)))throw Error('OFFLINE_INTERRUPTION_RECEIPT_INVALID');
   const result={...row,status:'acknowledged',recordedAt:outcome.recordedAt};
   items.put(result);return result;
  });
 }
 return {queueSection,listeningOutcome,recordListeningEof,acknowledgeListeningEof,queueListeningInterruption,acknowledgeListeningInterruption,rememberSectionHold:rememberHold,
  confirmSectionElsewhere,queueWriting,acknowledgeWriting,confirmWritingElsewhere,claimWritingDispatch,writingDelivery};
}
