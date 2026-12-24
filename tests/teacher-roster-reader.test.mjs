import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRosterReader, guardTeacherAction} from '../writing-handouts/js/teacher-roster-reader.mjs';

function setup() {
  const calls=[];
  let selected='101';
  const state={activitySlug:'unit',authenticated:true,loginGeneration:1,api:{}};
  for(const op of ['liveActivity','provisionalStudents','identity']) {
    state.api[op]=(...args)=>{ calls.push([op,...args]);return op; };
  }
  return {state,calls,select:value=>{selected=value;},begin:createRosterReader(state,()=>selected)};
}
for(const identity of [true,false]) test('one class, identity '+identity,async()=>{
  const h=setup(),req=h.begin();
  assert.equal(req.selectedClassRef,'101');
  assert.deepEqual(await req.read(identity),{result:'liveActivity',pendingResult:'provisionalStudents',identityResult:identity?'identity':null});
  assert.deepEqual(h.calls,[['liveActivity','unit','101'],['provisionalStudents','unit','101'],...(identity?[['identity']]:[])]);
});
for(const key of ['class','account','logout','activity','same class again']) test('ignore late '+key,async()=>{
  const h=setup(),old=h.begin(),pending=old.read(true);
  if(key==='class') h.select('102');
  if(key==='account') h.state.loginGeneration++;
  if(key==='logout') h.state.authenticated=false;
  if(key==='activity') h.state.activitySlug='next';
  if(key==='same class again'){h.select('102');h.begin();h.select('101');h.begin();}
  assert.equal(old.active(),false);
  assert.equal(await pending,null);
  assert.equal(h.calls.length,1);
});
for(const op of ['provisionalStudents','identity']) test('stop after '+op,async()=>{
  const h=setup();
  h.state.api[op]=()=>{h.select('102');return 'stale';};
  assert.equal(await h.begin().read(true),null);
  assert.ok(!h.calls.some(([name])=>name==='identity'));
});
test('late failure cannot clear a newer result',async()=>{
  const h=setup(),old=h.begin();
  h.state.api.liveActivity=async()=>{throw Error('late');};
  const pending=old.read(true);
  h.select('102');const fresh=h.begin();
  await assert.rejects(pending,/late/);
  assert.equal(old.active(),false);assert.equal(fresh.active(),true);
});

test('late teacher actions cannot cross logout, login, lesson or class including A-B-A',()=>{
  let selected='A';
  const state={authenticated:true,loginGeneration:4,activitySlug:'lesson',classGeneration:0};
  const current=guardTeacherAction(state,()=>selected);
  assert.equal(current(),true);
  for (const [key,value] of Object.entries({authenticated:false,loginGeneration:5,activitySlug:'other',classGeneration:2})) {
    const old=state[key];
    state[key]=value;
    assert.equal(current(),false,key);
    state[key]=old;
  }
  selected='B';
  assert.equal(current(),false);
  selected='A';
  state.classGeneration+=2;
  assert.equal(current(),false);
  assert.equal(guardTeacherAction(state,()=>selected)(),true);
});
