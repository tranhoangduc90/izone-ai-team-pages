import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';

const code=await readFile(new URL('../listening-homework/app.mjs',import.meta.url),'utf8');
const start=code.indexOf('async function flush()');
const end=code.indexOf('async function loadStudent(',start);
assert.ok(start>=0 && end>start);
function editor(){
 const saved=[],calls=[];
 const state={readonly:false,accessRevoked:false,identityGeneration:1,saving:null,dirty:true,
  pendingSave:null,config:{},draft:{revision:2},journalBinding:null,
  current:{notes:'x'.repeat(15999)+'😀',answers:{a:'one',b:'two'},annotations:[],flags:[]},
  body:()=>structuredClone(state.current),crypto:{randomUUID:()=>String(calls.length+1)},
  text(){},$:()=>({classList:{remove(){}}}),
  backup:()=>saved.push(structuredClone({body:state.current,pendingSave:state.pendingSave,dirty:state.dirty})),
  request:async(path,{body})=>{calls.push(body);return state.reply(body);}
 };
 vm.runInNewContext(code.slice(start,end),state);
 return {state,saved,calls};
}
const reject=()=>{throw Object.assign(Error('invalid'),{status:400,code:'WEB_INVALID_INPUT'});};
test('a refused long note can be shortened without losing either answer',async()=>{
 const {state,calls,saved}=editor();
 state.reply=reject;
 await assert.rejects(state.flush(),{status:400});
 assert.equal(calls.length,1);
 assert.equal(saved.at(-1).pendingSave,null);
 assert.equal(saved.at(-1).body.notes.length,16001);
 assert.ok(saved.at(-1).dirty);
 state.current.notes='x'.repeat(16000);
 state.reply=()=>({revision:3});
 await state.flush();
 assert.equal(calls.length,2);
 assert.notEqual(calls[1].mutationId,calls[0].mutationId);
 assert.equal(calls[1].body.notes.length,16000);
 assert.deepEqual(calls[1].body.answers,{a:'one',b:'two'});
 assert.equal(state.dirty,false);
});
test('reloaded shortened draft waits for explicit refusal of the pending operation',async()=>{
 const {state,calls}=editor();
 state.pendingSave={baseRevision:2,mutationId:'previous',body:state.body()};
 state.current.notes='short';
 state.reply=body=>body.mutationId==='previous'?reject():{revision:3};
 await state.flush();
 assert.equal(calls.length,2);
 assert.equal(calls[1].body.notes,'short');
 assert.equal(calls[1].baseRevision,2);
});
test('ambiguous replies, conflicts and changed scope never release an operation',async()=>{
 for(const mode of ['timeout','code','status','identity','revoked','revision','within']){
  const {state,calls}=editor();
  if(mode==='within')state.current.notes='x'.repeat(16000);
  state.reply=()=>{
   if(mode==='timeout')throw Error('timeout');
   if(mode==='code')throw Object.assign(Error(),{code:'OTHER',status:400});
   if(mode==='status')throw Object.assign(Error(),{code:'WEB_INVALID_INPUT',status:409});
   if(mode==='identity')state.identityGeneration++;
   if(mode==='revoked')state.accessRevoked=true;
   if(mode==='revision')state.draft.revision++;
   reject();
  };
  await assert.rejects(state.flush());
  assert.equal(calls.length,1,mode);
  assert.equal(state.pendingSave,calls[0],mode);
 }
});
