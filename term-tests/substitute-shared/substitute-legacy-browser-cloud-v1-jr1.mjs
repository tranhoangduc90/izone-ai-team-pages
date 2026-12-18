import { canonical } from '../shared/exam-journal/sealed-batch-log-renewal-v1.mjs';

const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const hex=/^[a-f0-9]{64}$/;
const utf8=new TextEncoder();
async function digest(value){
  const raw=await crypto.subtle.digest('SHA-256',utf8.encode(canonical(value)));
  return [...new Uint8Array(raw)].map(byte=>byte.toString(16).padStart(2,'0')).join('');
}

function project(row,section,generation){
  if(!uuid.test(row.eventId)||!uuid.test(row.pageInstanceId)||!/^[a-z0-9_]{1,64}$/.test(row.eventName)||
      !Number.isSafeInteger(row.sequence)||row.sequence<1||!Number.isFinite(Date.parse(row.occurredAt)))return null;
  const state={legacyRetakeObservationVersion:1,generation};
  for(const field of ['operationId','receiptId','requestId'])if(uuid.test(row[field]||''))state[field]=row[field];
  const revision=row.revisionReceived??row.revisionSent;
  if(Number.isSafeInteger(revision)&&revision>=0)state.revision=revision;
  return {schemaVersion:1,eventVersion:1,id:row.eventId,pageVisitId:row.pageInstanceId,sequence:row.sequence,
    type:'state_observed',source:'client',occurredAt:new Date(row.occurredAt).toISOString(),
    elapsedMs:Math.max(0,Math.floor(row.clientMonoMs||0)),build:String(row.buildVersion||'retake').slice(0,80),
    data:{cause:'substitute_legacy_retake',section,action:'legacy_'+row.eventName,checkpointState:state}};
}

const grantBody=grant=>({ticket:grant.ticket,ticketId:grant.ticketId,issuedAt:grant.issuedAt,expiresAt:grant.expiresAt});
async function context(api,permit,data){
  const response=await fetch(api+'/journal-pilot-context',{method:'POST',credentials:'omit',cache:'no-store',
    headers:{'content-type':'application/json',authorization:'Bearer '+permit},body:JSON.stringify(data),
    signal:AbortSignal.timeout(4500)});
  if(!response.ok)throw Object.assign(Error('RETAKE_JOURNAL_CONTEXT_UNAVAILABLE'),{response});
  return await response.json();
}

export async function flushLegacyCloud({api,rows,storageKey,generation,permit,section}){
  const value=document.querySelector('meta[name="izone-substitute-legacy-journal-ingress"]')?.content;
  if(!value)return null;
  const ingress=new URL(value);
  if(ingress.protocol!=='https:'||ingress.search||ingress.hash||ingress.username||ingress.password||
    !/^izone-journal-prod-261116-k(?:56|67)-substitute1-(?:reading|listening)-ingress\.tranhoangduc90\.workers\.dev$/.test(ingress.hostname)||
    ingress.pathname!=='/substitute-skill/journal-events')throw Error('RETAKE_JOURNAL_CONFIG');
  let pinned=JSON.parse(localStorage.getItem(storageKey)??'null');
  let grant;
  if(pinned){
    grant=await context(api,permit,{sealed:pinned.sealed,previousTicket:pinned.ticket.ticket,previousIssuedAt:pinned.ticket.issuedAt});
  }else{
    grant=await context(api,permit,{});
    if(grant.destination==='collector-v1')return null;
    if(!Number.isSafeInteger(generation)||!hex.test(grant.bindingId)||!/^[a-z0-9-]{1,40}$/.test(grant.pilotId))
      throw Error('RETAKE_JOURNAL_SCOPE_INVALID');
    const events=[];
    for(const row of rows){
      const projected=project(row,section,generation);
      if(!projected)break;
      events.push(projected);
      if(utf8.encode(JSON.stringify(events)).length>48_000){events.pop();break;}
    }
    if(!events.length)return null;
    const sealed={destination:'pubsub-v1',pilotId:grant.pilotId,scopeId:grant.bindingId,
      batchId:await digest([grant.bindingId,events.map(event=>event.id).sort()]),eventPayloadSha256:await digest(events)};
    pinned={sealed,events,ticket:grantBody(grant)};
    localStorage.setItem(storageKey,JSON.stringify(pinned));
  }
  const {sealed,events}=pinned;
  if(grant.destination!=='pubsub-v1'||grant.bindingId!==sealed.scopeId||grant.pilotId!==sealed.pilotId||
    !grant.ticket||!grant.ticketId)throw Error('RETAKE_JOURNAL_SCOPE_INVALID');
  const response=await fetch(ingress,{method:'POST',credentials:'omit',cache:'no-store',headers:{'content-type':'application/json'},
    body:JSON.stringify({schemaVersion:1,bindingId:sealed.scopeId,events,auth:grantBody(grant),
      batchId:sealed.batchId,eventPayloadSha256:sealed.eventPayloadSha256}),signal:AbortSignal.timeout(8000)});
  if(response.status!==202)throw Object.assign(Error('RETAKE_JOURNAL_CLOUD_UNAVAILABLE'),{response});
  const ack=await response.json(),ids=events.map(event=>event.id).sort();
  if(!ack.persisted||ack.storage!=='pubsub'||ack.scopeId!==sealed.scopeId||ack.batchId!==sealed.batchId||
    ack.eventPayloadSha256!==sealed.eventPayloadSha256||
    ack.acknowledgedIds?.slice().sort().join(',')!==ids.join(','))throw Error('RETAKE_JOURNAL_CLOUD_ACK_INVALID');
  return {ids,complete:()=>localStorage.removeItem(storageKey)};
}
