import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

// Exercise the shipped picker. Only Google, browser storage, the API and the
// surrounding DOM are doubles. All identity/session values below are synthetic.
const source=readFileSync(new URL('../reading-skills67/access.js',import.meta.url),'utf8');
const turn=()=>new Promise(resolve=>setImmediate(resolve));
const finished=async p=>{
  const stillPending=Symbol('waiting');
  const v=await Promise.race([p,turn().then(()=>stillPending)]);
  assert.notEqual(v,stillPending,'another interaction was required');
  return v;
};
const A={classId:'c1',classCode:'CLASS1',studentRef:'one',name:'An'};
const seats=[A,{...A,studentRef:'two',name:'Binh'}];
async function setup({mode='shared',account=true,hold='',automatic=false}={}){
  const locked=mode!=='shared';
  const query='?'+[!automatic&&'fresh=1',locked&&'documentId=mine',mode==='classroom'&&'classroomHomework=1'].filter(Boolean).join('&');
  const location=new URL('http://127.0.0.1/reading-skills67/demo/'+query);
  const document={currentScript:null,createElement:()=>({setAttribute(){}})};
  const element=(disabled=false)=>({disabled,value:'',textContent:'',isConnected:true,before(){}});
  const controls={'#entry-class':element(),'#entry-student':element(true),'#entry-open':element(true),'#entry-error':element()};
  const app={querySelector:key=>controls[key]};
  document.querySelector=s=>s==='#app'?app:null;
  const field=controls['#entry-student'],room=controls['#entry-class'],go=controls['#entry-open'];
  field.options=seats.map(s=>({value:s.studentRef,remove(){this.removed=true}}));
  const state={field,room,go,err:controls['#entry-error'],writes:[],calls:[],notices:[],pins:[],commits:[],ticket:true,current:true};
  const memory=new Map();
  const sessionStorage={getItem:key=>memory.get(key)??null,setItem(k,v){state.writes.push(k);memory.set(k,v)}};
  let release,paused;
  const barrier=new Promise(res=>release=res);
  const pass=async step=>{if(step===hold&&!paused){paused=state.paused=step;await barrier}};
  state.release=release;
  const course={
    subscribe(){},prepare:(ref,code)=>({ref,code}),automaticContext:x=>({ref:x.alias.studentRef}),
    pin:(ref)=>state.pins.push(ref),
    async commit(prepared){await pass('memory');state.commits.push(prepared.ref);return {status:'ok'}},
    isCurrent:()=>state.current,
    resolve:async()=>automatic?{status:'unique',alias:A}:{status:'empty'}
  };
  const modules={
    createCourseStudentIdentity:()=>course,resolveClassroomHomeworkEntry:async()=>({namePicker:true}),
    async accountTicket(scope){state.calls.push('ticket:'+scope.studentRef);await pass('ticket');return state.ticket?'fixture':''}
  };
  const fetch=async(url,options)=>{
    const route=new URL(url,location).pathname.replace('/api/reading-skills67','');
    const body=options.body?JSON.parse(options.body):{};
    const response=(v,status=200)=>({ok:status<400,status,json:async()=>v});
    if(route==='/config')return response({code:'demo',title:'Reading',studentsOpen:true,
      accountRequired:account,ownerEntry:mode==='owner'?A:undefined});
    if(route==='/entry')return response({entry:{...A,code:'demo',documentId:'mine'}});
    if(route==='/classes')return response({classes:[{id:'c1',classCode:'CLASS1'},{id:'c2',classCode:'CLASS2'}]});
    if(route==='/classes/c2/students'){
      state.calls.push('roster:c2');
      return response({students:[{classId:'c2',classCode:'CLASS2',studentRef:'three',name:'Chi'}]});
    }
    if(route==='/classes/c1/students'){
      state.calls.push('roster');return response({students:seats});
    }
    const classroom=route==='/student/classroom/name-picker';
    if(classroom&&!body.choice)return response({choice:A});
    if(classroom||route==='/student/login'){
      if(options.method!=='POST')return response({error:'METHOD_NOT_ALLOWED'},405);
      const {classId,studentRef}=body.choice||body;
      state.calls.push('login:'+studentRef);
      await pass('login');
      if(state.deny)return response({error:'STUDENT_ACCESS_DENIED'},403);
      const identity={ownerId:studentRef,courseId:classId,classroomHomework:classroom,...state.override};
      return response({identity:state.noIdentity?null:identity,token:state.noToken?'':'mock-'+studentRef});
    }
    throw Error('unexpected fixture path '+route);
  };
  const window={READING67_API_BASE:'/api/reading-skills67',dispatchEvent:e=>state.notices.push(e)};
  const history={replaceState(){}};
  const code=source.replace(/import\([^)]*\)/g,'Promise.resolve(modules)');
  Function('window','document','location','history','sessionStorage','fetch','modules',code)(window,document,location,history,sessionStorage,fetch,modules);
  state.api=window.Reading67Access;
  state.opened=state.api.open();
  await turn();
  if(!locked&&!automatic){
    room.value='c1';await room.onchange();
    field.value='one';field.onchange();
  }
  state.memory=memory;
  return state;
}
function noSession(f){
  assert.equal(f.api.person,null);
  assert.deepEqual(f.writes,[]);
  assert.deepEqual(f.pins,[]);
  assert.deepEqual(f.commits,[]);
}
function assertOwner(f,ref){
  assert.equal(f.api.person.ownerId,ref);
  assert.equal(f.writes.length,1);
  assert.deepEqual(f.pins,[ref]);
  assert.deepEqual(f.commits,[ref]);
  assert.equal(f.api.headers.Authorization,'Bearer mock-'+ref);
}

for(const hold of ['ticket','login','memory']){
  test('one login owns both selectors until '+hold+' returns',async()=>{
    const f=await setup({hold});
    const action=f.go.onclick();
    await turn();
    assert.equal(f.paused,hold);
    assert.deepEqual([f.go.disabled,f.field.disabled,f.room.disabled],[true,true,true]);
    assert.equal(f.go.textContent,'Đang xác minh…');
    const before=f.calls.slice();
    f.field.onchange();
    assert.equal(f.go.disabled,true);
    await f.room.onchange();
    assert.deepEqual(f.calls,before);
    await finished(f.go.onclick());
    assert.deepEqual(f.calls,before);
    f.release();await finished(action);await finished(f.opened);
    assertOwner(f,'one');
    assert.equal(f.calls.filter(x=>x.startsWith('login:')).length,1);
    assert.equal(JSON.parse(f.memory.get('reading67:session:demo')).person.ownerId,'one');
  });
}
for(const mode of ['shared','owner','classroom']){
  test('access denied keeps the original picker restrictions in '+mode,async()=>{
    const f=await setup({mode});const fixed=mode!=='shared';
    f.deny=true;
    await finished(f.go.onclick());
    assert.deepEqual([f.room.disabled,f.field.disabled,f.go.disabled],[fixed,fixed,false]);
    assert.match(f.err.textContent,/không còn quyền/);
    assert.equal(f.go.textContent,'Vào bài');
    noSession(f);
    f.deny=false;
    if(!fixed){f.field.value='two';f.field.onchange()}
    await finished(f.go.onclick());await finished(f.opened);
    assertOwner(f,fixed?'one':'two');
    assert.equal(f.err.textContent,'');
  });
}
for(const hold of ['ticket','login']){
  for(const change of ['student','class','removed']){
    test(hold+' completion ignores a stale '+change,async()=>{
      const f=await setup({hold});
      const action=f.go.onclick();await turn();
      assert.equal(f.paused,hold);
      if(change==='student')f.field.value='two';
      if(change==='class')f.room.value='elsewhere';
      if(change==='removed')f.go.isConnected=false;
      f.release();await finished(action);
      noSession(f);
      assert.match(f.err.textContent,/Lựa chọn đã đổi/);
      assert.equal(f.calls.filter(x=>x==='login:one').length,hold==='ticket'?0:1);
    });
  }
}
test('discard a picker detached before the account module loads',async()=>{
  const f=await setup();
  const action=f.go.onclick();f.go.isConnected=false;
  await finished(action);
  noSession(f);
  assert.deepEqual(f.calls,['roster']);
});
test('reject the old Classroom confirmation after the picker disappears',async()=>{
  const f=await setup({mode:'classroom',hold:'login'});
  const action=f.go.onclick();await turn();
  assert.equal(f.paused,'login');
  f.go.isConnected=false;f.release();await finished(action);
  noSession(f);assert.match(f.err.textContent,/Lựa chọn đã đổi/);
});
test('a disabled or empty picker must not request a ticket',async()=>{
  const f=await setup();
  f.field.value='';f.field.onchange();
  assert.equal(f.go.disabled,true);await finished(f.go.onclick());
  assert.deepEqual(f.calls,['roster']);noSession(f);
});
test('a second activation cannot race even if the button is externally enabled',async()=>{
  const f=await setup({hold:'login'});
  const action=f.go.onclick();await turn();
  f.go.disabled=false;await finished(f.go.onclick());f.release();await finished(action);
  assert.deepEqual(f.calls,['roster','ticket:one','login:one']);
  assertOwner(f,'one');
});
test('cancelled verification lets the learner pick again',async()=>{
  const f=await setup();
  f.ticket=false;await finished(f.go.onclick());
  assert.match(f.err.textContent,/xác minh/);noSession(f);
  assert.deepEqual([f.room.disabled,f.field.disabled,f.go.disabled],[false,false,false]);
  f.field.value='two';f.field.onchange();f.ticket=true;
  await finished(f.go.onclick());await finished(f.opened);assertOwner(f,'two');
});
for(const reason of ['student','class','token','missing identity']){
  test('reject wrong '+reason+' from login and never open a session',async()=>{
    const f=await setup({account:false});
    if(reason==='student')f.override={ownerId:'two'};
    if(reason==='class')f.override={courseId:'c2'};
    if(reason==='token')f.noToken=true;
    if(reason==='missing identity')f.noIdentity=true;
    await finished(f.go.onclick());
    assert.match(f.err.textContent,/chưa đúng người/);noSession(f);
  });
}
test('remembered shared entry still confirms with the server',async()=>{
  const f=await setup({automatic:true});await finished(f.opened);assertOwner(f,'one');
  assert.deepEqual(f.calls,['ticket:one','login:one']);
});
test('a remembered Classroom owner still opens the confirmed link without manual selection',async()=>{
  const f=await setup({mode:'classroom',automatic:true});
  await finished(f.opened);assertOwner(f,'one');
  assert.deepEqual(f.calls,['login:one']);
});
test('an expired remembered profile cannot write when login resolves',async()=>{
  const f=await setup({automatic:true,hold:'login'});
  assert.equal(f.paused,'login');f.current=false;f.release();await turn();noSession(f);
  // A discarded automatic candidate must return to the picker without claiming the session.
  f.room.value='c1';await f.room.onchange();
  f.field.value='two';f.field.onchange();await finished(f.go.onclick());
  await finished(f.opened);assertOwner(f,'two');
});

test('a denial releases the class control and reloads the newly selected roster',async()=>{
  const f=await setup();
  f.deny=true;
  await finished(f.go.onclick());
  noSession(f);
  assert.equal(f.room.disabled,false);
  f.deny=false;
  f.room.value='c2';
  await finished(f.room.onchange());
  assert.equal(f.calls.at(-1),'roster:c2');
  assert.equal(f.go.disabled,true);
  assert.equal(f.err.textContent,'');
  assert.match(f.field.innerHTML,/three/);
  assert.doesNotMatch(f.field.innerHTML,/value="one"/);
  f.field.value='three';
  f.field.onchange();
  await finished(f.go.onclick());
  await finished(f.opened);
  assertOwner(f,'three');
  assert.equal(f.api.person.courseId,'c2');
});
