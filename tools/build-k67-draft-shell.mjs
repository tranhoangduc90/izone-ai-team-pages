// Build each immutable exam shell separately. Old URLs stay usable.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { posix as path, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root=fileURLToPath(new URL('../term-tests/',import.meta.url));
const hash=text=>createHash('sha256').update(text).digest('hex');
const read=file=>readFile(resolve(root,file),'utf8');
const once=(text,from,to,count=1)=>{
  assert.equal(text.split(from).length-1,count,from);
  return text.replaceAll(from,to);
};

export function protectDraft(source){
  source=once(source,"      field.value = state.drafts?.[skill]?.[String(control.number)] || '';",
    "      field.value = state.drafts?.[skill]?.[String(control.number)] ?? '';");
  source=once(source,"  function applySectionDraft(skill, answers, revision = 0, force = false) {",
    "  function hasDraftFields(skill) {\n    const draft = state.drafts[skill];\n    return testConfig[skill].controls.some(({number}) => {\n      const value = draft?.[number];\n      return typeof value === 'string' || Number.isFinite(value);\n    });\n  }\n\n  function applySectionDraft(skill, answers, revision = 0, force = false) {");
  source=once(source,"    const localRevision = Number(state.draftRevisions[skill]) || 0;\n    const localHasAnswers = Object.values(state.drafts[skill] || {}).some(Boolean);\n    if (!force && localHasAnswers && localRevision > normalizedRevision) return false;",
    "    const localRevision = Number(hasDraftFields(skill)\n      ? state.draftRevisions[skill] : state.draftAckRevisions[skill]) || 0;\n    if (!force && localRevision > normalizedRevision) return false;");
  source=once(source,"      field.value = state.drafts[skill][field.dataset.number] || '';",
    "      field.value = state.drafts[skill][field.dataset.number] ?? '';");
  source=once(source,"      if (!section || state.completed || state[section + 'Submitted']) return;",
    "      if (!section || state.completed || state[section + 'Submitted'] || !hasDraftFields(section)) return;");
  source=once(source,"    if (state.examSessionToken && !state.listeningSubmitted && !miniCbt?.pending('listening') && state.draftRevisions.listening > state.draftAckRevisions.listening) {",
    "    if (state.examSessionToken && hasDraftFields('listening') && !state.listeningSubmitted && !miniCbt?.pending('listening') && state.draftRevisions.listening > state.draftAckRevisions.listening) {");
  source=once(source,"    if (state.attemptToken && !miniCbt?.pending('reading') && state.draftRevisions.reading > state.draftAckRevisions.reading && !state.completed && !state.readingSubmitted) {",
    "    if (state.attemptToken && hasDraftFields('reading') && !miniCbt?.pending('reading') && state.draftRevisions.reading > state.draftAckRevisions.reading && !state.completed && !state.readingSubmitted) {");
  return source;
}

export async function readWritingReceipt(request, owner, current) {
  const {slug, classCode, studentRef, attemptToken, examSessionToken} = owner;
  const status = await request('/api/term-tests/' + slug + '/session/resume-attempt', {
    method: 'POST', headers: {'Content-Type':'application/json'},
    body: JSON.stringify({classCode, studentRef, attemptToken})
  });
  const stamp = value => {
    if (typeof value !== 'string' || !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{3})?Z$/.test(value)) return false;
    const date = new Date(value);
    return Number.isFinite(date.getTime()) && date.toISOString() === (value.includes('.') ? value : value.slice(0,-1)+'.000Z');
  };
  if (!current() || status?.ok !== true || status.attemptToken !== attemptToken
    || (examSessionToken && status.examSessionToken !== examSessionToken)
    || (status.studentRef !== undefined && status.studentRef !== studentRef)
    || (status.classCode !== undefined && status.classCode !== classCode)
    || (status.testSlug !== undefined && status.testSlug !== slug)
    || !stamp(status.completedAt)
    || (status.writingSubmittedAt !== null && !stamp(status.writingSubmittedAt))) {
    throw new Error('Chưa xác nhận được trạng thái nộp Writing.');
  }
  return status.writingSubmittedAt !== null;
}

export function protectReceipt(source){
  source=once(source,'      writingUnconfirmedDraft: state.writingUnconfirmedDraft,',
    '      writingUnconfirmedDraft: state.writingUnconfirmedDraft,\n      writingPendingAttempt: state.writingPendingAttempt,');
  source=once(source,'  async function saveWritingToServer(action,automatic=false) {',
    '  '+readWritingReceipt.toString()+'\n\n  function writingReceiptOwner() {\n    const owner = {slug:testConfig.slug,classCode,studentRef:state.studentRef,attemptToken:state.attemptToken,\n      examSessionToken:state.examSessionToken,epoch:state.historyEpoch,generation:state.generation};\n    const current = () => state.studentRef === owner.studentRef && state.attemptToken === owner.attemptToken\n      && state.examSessionToken === owner.examSessionToken && state.historyEpoch === owner.epoch\n      && state.generation === owner.generation && classCode === owner.classCode && !miniJourney;\n    return {owner,current};\n  }\n\n  async function saveWritingToServer(action,automatic=false) {');
  source=once(source,'    const payload = writingPayload(action);',`    const payload = writingPayload(action);
    const {owner,current} = writingReceiptOwner();`);
  source=once(source,'      let response, writing;',`      if (action === 'submit' && state.writingPendingAttempt === boundAttemptToken) {
        const received = await readWritingReceipt(apiRequest, owner, current);
        if (!current()) throw new Error('Lượt làm đã đổi.');
        // Chỉ xác nhận đã chốt. Nội dung chính thức vẫn do loadResult đối chiếu với bản trên máy.
        if (received) { state.writingPendingAttempt = null; return {writing:{submitted:true},receiptOnly:true}; }
      }
      let response, writing;`);
  source=once(source,"        response = await apiRequest('/api/term-tests/writing', {",`        if (action === 'submit') {
          if (!current()) throw new Error('Lượt làm đã đổi.');
          state.writingPendingAttempt = boundAttemptToken;
          saveSession();
        }
        response = await apiRequest('/api/term-tests/writing', {`);
  source=once(source,'      if (writing.accepted) state.writingUnconfirmedDraft = null;',
    "      if (action === 'submit' && writing.submitted) state.writingPendingAttempt = null;\n      if (writing.accepted) state.writingUnconfirmedDraft = null;");
  source=once(source,`          const resumed = await restoreAttemptFromServer();
          if (writingConfig && state.completed && state.writingSubmitted && !resumed?.writing?.submitted) {
            await saveWritingToServer('submit');
          }`,`          if (!miniJourney && writingConfig && state.completed && state.writingPendingAttempt === state.attemptToken) {
            const {owner,current} = writingReceiptOwner();
            const received = await readWritingReceipt(apiRequest,owner,current);
            if (!current()) return;
            if (received) { state.writingSubmitted = true; state.writingPendingAttempt = null; saveSession(); }
          } else {
            const resumed = await restoreAttemptFromServer();
            if (writingConfig && state.completed && state.writingSubmitted && !resumed?.writing?.submitted) {
              await saveWritingToServer('submit');
            }
          }`);
  return once(source,'          state.writingDirty = false;\n          saveSession();\n          elements.writingView.dispatchEvent',
    '          if (!saved.receiptOnly) state.writingDirty = false;\n          saveSession();\n          elements.writingView.dispatchEvent');
}

export async function readLegacyMiniReceipt(send, pending) {
  const result = await send('status', {section:pending.section,operationId:pending.operationId});
  if (result?.ok !== true || typeof result.persisted !== 'boolean' || result.conflict
    || (!result.persisted && (result.receipt || result.held))) {
    throw new Error('Chưa xác nhận được biên nhận của phần thi.');
  }
  return result;
}

export function protectMiniReceipt(source){
  const point="        const checked=(submissionReadback||paper)?await send('status',{section:pending.section,operationId:pending.operationId}):null;";
  const replacement=point.slice(0,-5)+"\n          slug===miniSlug && scope.classCode!=='CODEXDEMO806' ? await readLegacyMiniReceipt(send,pending) : null;";
  return readLegacyMiniReceipt.toString()+'\n'+once(source,point,replacement);
}

export async function build(key, receipt=false){
  assert(['term1','term2','mini'].includes(key));
  const mini=key==='mini';
  const dir=mini?'mini-test-lesson-5-computer-based':'term-test-'+key.at(-1)+'-computer-based';
  const suffix='preview-recovery-v3-jr1'+(mini?'':'-player1-review24')+(receipt?'-draft1':'');
  const runtime='shared/app-'+key+'-k67-'+suffix.replace('-player1','')+'.js';
  const boot='term-test-2-computer-based/bootstrap-'+key+'-k67-'+suffix+'.js';
  const journey='mini-test-lesson-5-computer-based/journey-'+key+'-k67-'+suffix+'.mjs';
  const worker=dir+'/offline-worker-'+suffix+'.js';
  const manifest=dir+'/offline-assets-'+suffix+'.mjs';
  const entry=dir+'/index-'+suffix+'.html';
  const index=dir+'/index.html';
  const next=f=>f.replace(/(\.[^.]+)$/,receipt?'-receipt1$1':'-draft1$1');
  const out=new Map();
  const raw=await read(manifest);
  const pins=JSON.parse(raw.match(/ASSET_HASHES\s*=\s*({[\s\S]*?})\s*;/)[1]);
  assert.equal(hash(JSON.stringify(pins)),raw.match(/ASSET_BUILD_ID\s*=\s*"([0-9a-f]+)"/)[1]);
  const rel=f=>path.relative(dir,f);
  async function original(f){
    const source=await read(f);
    assert.equal(hash(source),pins[rel(f)],f);
    return source;
  }
  const html=await original(entry);
  const current=await read(index);
  const link=(s,p,n)=>once(s,path.basename(p),path.basename(next(p)),n);
  const landing=link(html,boot);
  const successor=!receipt && current===landing.replace(path.basename(next(boot)),path.basename(next(boot)).replace('.js','-receipt1.js'));
  assert(current===html || current===landing || successor,'Unexpected entry');
  out.set(index,successor?current:landing);
  out.set(next(entry),landing);
  if(!mini || !receipt)out.set(next(runtime),(receipt?protectReceipt:protectDraft)(await original(runtime)));
  const bootstrap=await original(boot);
  out.set(next(boot),link(mini && receipt ? bootstrap : link(bootstrap,runtime),journey,3));
  const linkedJourney=link(await original(journey),worker);
  out.set(next(journey),mini && receipt ? protectMiniReceipt(linkedJourney) : linkedJourney);
  const linkedWorker=link(await original(worker),manifest);
  if(mini){
    const shell=dir+'/shell-worker-'+suffix+'.mjs';
    out.set(next(shell),link(await original(shell),entry));
    out.set(next(worker),link(linkedWorker,shell));
  }else{
    out.set(next(worker),link(linkedWorker,entry));
  }
  for(const [file,body] of out){
    if(file===index)continue;
    assert(!Object.hasOwn(pins,rel(file)));
    pins[rel(file)]=hash(body);
  }
  const sorted=Object.fromEntries(Object.keys(pins).sort().map(k=>[k,pins[k]]));
  out.set(next(manifest),'export const ASSETS='+JSON.stringify(Object.keys(sorted))+';\n'+
    'export const ASSET_HASHES='+JSON.stringify(sorted)+';\n'+
    'export const ASSET_BUILD_ID="'+hash(JSON.stringify(sorted))+'";\n');
  for(const [f,text] of out){
    if(f===index)continue;
    try {assert.equal(await read(f),text,f);}
    catch(e){if(e.code!=='ENOENT')throw e;}
  }
  return out;
}

if(process.argv[1] && resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const [key,target,mode,...extra]=process.argv.slice(2);
  assert(target && !extra.length && (mode===undefined || mode==='--receipt'));
  const out=await build(key,mode==='--receipt');
  await mkdir(target);
  for(const [file,source] of out){
    const dest=resolve(target,'term-tests',file);
    await mkdir(path.dirname(dest),{recursive:true});
    await writeFile(dest,source,{flag:'wx'});
    console.log(hash(source),file);
  }
}
