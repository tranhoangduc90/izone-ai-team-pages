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

export async function build(key){
  assert(['term1','term2','mini'].includes(key));
  const mini=key==='mini';
  const dir=mini?'mini-test-lesson-5-computer-based':'term-test-'+key.at(-1)+'-computer-based';
  const suffix='preview-recovery-v3-jr1'+(mini?'':'-player1-review24');
  const runtime='shared/app-'+key+'-k67-'+suffix.replace('-player1','')+'.js';
  const boot='term-test-2-computer-based/bootstrap-'+key+'-k67-'+suffix+'.js';
  const journey='mini-test-lesson-5-computer-based/journey-'+key+'-k67-'+suffix+'.mjs';
  const worker=dir+'/offline-worker-'+suffix+'.js';
  const manifest=dir+'/offline-assets-'+suffix+'.mjs';
  const entry=dir+'/index-'+suffix+'.html';
  const index=dir+'/index.html';
  const next=f=>f.replace(/(\.[^.]+)$/,'-draft1$1');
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
  assert(current===html || current===landing,'Unexpected entry');
  out.set(index,landing);
  out.set(next(entry),landing);
  out.set(next(runtime),protectDraft(await original(runtime)));
  out.set(next(boot),link(link(await original(boot),runtime),journey,3));
  out.set(next(journey),link(await original(journey),worker));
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
  const [key,target,...extra]=process.argv.slice(2);
  assert(target && !extra.length);
  const out=await build(key);
  await mkdir(target);
  for(const [file,source] of out){
    const dest=resolve(target,'term-tests',file);
    await mkdir(path.dirname(dest),{recursive:true});
    await writeFile(dest,source,{flag:'wx'});
    console.log(hash(source),file);
  }
}
