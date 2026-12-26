import test from 'node:test';
import assert from 'node:assert/strict';
import { prepare67 } from '../reading-practice/k67.mjs';

const settle=()=>new Promise(resolve=>setImmediate(resolve));

// All replies in these cases are in memory. A completed action must not wait
// for the learner to interact with an unexpected, hidden second dialog.
async function completed(promise){
  const pending=Symbol('waiting');
  const result=await Promise.race([promise,settle().then(()=>pending)]);
  assert.notEqual(result,pending,'interaction still requires another action');
  return result;
}

const task=()=>({enabled:true,optional:true,stage:'task',round:2,scope:'Passage 2',
  left:60000,reviewed:0,index:0,rev:2,count:2,fields:['old'],listening:false,
  intro:[],prompts:['Answer']});

class Element {
  constructor(tag){
    this.tag=tag;this.children=[];this.style={};this.dataset={};this.attributes={};this.events={};
  }
  get isConnected(){return this.tag==='body'||!!this.parentElement?.isConnected}
  append(el){el.remove();el.parentElement=this;this.children.push(el)}
  remove(){
    const p=this.parentElement;
    if(p)p.children=p.children.filter(x=>x!==this);
    this.parentElement=null;
  }
  replaceChildren(){for(const el of [...this.children])el.remove()}
  setAttribute(k,v){this.attributes[k]=v}
  addEventListener(k,cb){this.events[k]=cb}
  showModal(){this.open=true}
  close(){this.open=false}
  scrollIntoView(){}
  focus(){this.focused=true}
  all(){return this.children.flatMap(e=>[e,...e.all()])}
  querySelectorAll(sel){
    return this.all().filter(el=>el.tag===sel||sel===el.tag+'[role="'+el.attributes.role+'"]');
  }
  querySelector(sel){return this.querySelectorAll(sel)[0]??null}
}

function lab(t){
  const body=new Element('body'),app=new Element('main'),box=new Element('nav');
  body.append(app);app.append(box);
  const events=[],timers=new Set(),watchers=new Set(),saved={},globals={
    document:{body,createElement:tag=>new Element(tag),getElementById:k=>k==='app'?app:null},
    window:{},
    MutationObserver:class{
      constructor(cb){this.run=cb}
      observe(){watchers.add(this)}
      disconnect(){watchers.delete(this)}
    },
    setInterval:fn=>{timers.add(fn);return fn},clearInterval:fn=>timers.delete(fn),
    setTimeout:fn=>{timers.add(fn);return fn},clearTimeout:fn=>timers.delete(fn)
  };
  for(const [k,v] of Object.entries(globals)){
    saved[k]=Object.getOwnPropertyDescriptor(globalThis,k);
    Object.defineProperty(globalThis,k,{value:v,writable:true,configurable:true});
  }
  t.after(()=>{for(const [k,v] of Object.entries(saved)){
    if(v)Object.defineProperty(globalThis,k,v);
    else delete globalThis[k];
  }});
  const f={body,app,box,timers,watchers,events,active:true,place:'lesson',view:task()};
  f.live=()=>f.active;
  const listen=new Element('button');listen.parentElement=box;
  app.querySelector=sel=>{
    if(f.place==='lesson'&&sel.includes('[data-k67-transfer]'))return box;
    if(f.place==='audio'&&sel.includes('.listening-study'))return listen;
    if(f.place==='homework'&&sel.includes('.learner'))return box;
    return null;
  };
  f.send=async req=>{
    events.push(structuredClone(req));
    if(f.reply)return f.reply(req);
    return structuredClone(f.view);
  };
  f.dialog=()=>body.querySelector('dialog');
  f.button=label=>body.querySelectorAll('button').find(e=>e.textContent===label&&!e.hidden);
  f.input=()=>body.querySelector('input');
  f.edit=v=>{
    const input=f.input();input.value=v;
    body.querySelector('section').events.input({target:input});
  };
  f.refresh=()=>{for(const w of [...watchers])w.run()};
  f.tick=async()=>{for(const cb of [...timers])cb();await settle()};
  f.open=async()=>{
    await completed(prepare67(f.send,f.live));
    f.extra=f.box.querySelector('button');
    f.done=f.extra.onclick();
    await settle();
  };
  return f;
}

for(const place of ['lesson','audio','homework']){
  test('optional practice leaves timed work untouched in '+place,async t=>{
    const f=lab(t);f.place=place;
    await completed(prepare67(f.send,f.live));
    const extra=f.box.querySelector('button');
    assert.equal(extra.textContent,'Tiếp tục luyện thêm');
    assert.equal(f.dialog(),null);
    f.refresh();assert.equal(f.box.children.length,1);
    f.place='timed';f.refresh();assert.equal(extra.isConnected,false);
    f.place=place;f.refresh();assert.equal(extra.isConnected,true);
    f.active=false;await completed(extra.onclick());
    assert.deepEqual(f.events,[{action:'inspect'}]);
    f.refresh();assert.equal(extra.isConnected,false);
    assert.equal(f.watchers.size,0);assert.equal(f.timers.size,0);
  });
}

for(const reason of ['disabled','mandatory','previous owner','already read']){
  test('opening optional practice respects '+reason,async t=>{
    const f=lab(t);f.view.stage='intro';
    await completed(prepare67(f.send,f.live));
    const b=f.button('Luyện thêm · Tự chọn');
    const old=f.events.length;
    if(reason==='disabled')f.view.enabled=false;
    if(reason==='mandatory')f.view.optional=false;
    if(reason==='previous owner')f.active=false;
    if(reason==='already read')b.disabled=true;
    await completed(b.onclick());
    assert.equal(f.dialog(),null);
    if(reason==='disabled'||reason==='mandatory')assert.equal(b.isConnected,false);
    else assert.equal(f.events.length,old);
    assert(f.events.every(e=>e.action==='inspect'));
  });
}

test('optional practice can be set aside before starting and after returning',async t=>{
  const f=lab(t);f.view.stage='intro';
  await f.open();
  assert(f.dialog().open);
  assert.equal(f.body.querySelectorAll('button').filter(b=>b.textContent==='Để sau'&&!b.hidden).length,1);
  f.button('Để sau').onclick();await completed(f.done);
  assert.equal(f.dialog(),null);assert.equal(f.extra.disabled,false);assert.equal(f.extra.focused,true);
  assert.equal(f.extra.textContent,'Luyện thêm · Tự chọn');
  f.view.stage='task';const back=f.extra.onclick();await settle();
  assert.equal(f.input().value,'old');
  f.button('Để sau').onclick();await completed(back);
  assert.equal(f.extra.textContent,'Tiếp tục luyện thêm');
  assert(f.events.every(e=>e.action==='inspect'));
});

test('pending input and a slow check both block leaving until confirmed',async t=>{
  const f=lab(t);await f.open();
  f.edit('second');
  f.button('Để sau').onclick();
  assert(f.dialog()?.open);
  assert.match(f.body.querySelector('small').textContent,/Đang lưu/);
  f.reply=async req=>({...task(),fields:req.fields,rev:3});
  await f.tick();assert.equal(f.body.querySelector('small').textContent,'Đã lưu');
  let respond;
  f.reply=()=>new Promise(resolve=>{respond=resolve});
  f.button('Kiểm tra').onclick();await settle();
  f.button('Để sau').onclick();assert(f.dialog()?.open);
  assert.deepEqual(f.events.map(r=>r.action),['inspect','inspect','draft','check']);
  assert.deepEqual(f.events[2].fields,['second']);assert.equal(f.events[3].rev,3);
  respond({...task(),rev:4,fields:['second']});await settle();
  f.button('Để sau').onclick();await completed(f.done);
  assert.equal(f.dialog(),null);
});

test('missing acknowledgement keeps typed answer until a read confirms it',async t=>{
  const f=lab(t);await f.open();
  f.edit('keep me');
  f.reply=async req=>{if(req.action==='draft')throw Error('lost');return task()};
  await f.tick();
  f.button('Để sau').onclick();
  assert(f.dialog()?.open);
  assert.match(f.body.querySelector('output').textContent,/Cần đối chiếu/);
  assert.equal(f.input().value,'keep me');
  f.reply=async()=>({...task(),rev:3,fields:['keep me']});
  await f.button('Tải lại tiến độ').onclick();await settle();
  assert.equal(f.body.querySelector('small').textContent,'Đã lưu');
  f.button('Để sau').onclick();await completed(f.done);
  assert.deepEqual(f.events.map(r=>r.action),['inspect','inspect','draft','signal','inspect']);
  assert.equal(f.events[3].event,'sync_failed');
});

test('switching identity during an open optional lesson drops controls without saving',async t=>{
  const f=lab(t);await f.open();f.edit('private');f.active=false;
  f.button('Để sau').onclick();await completed(f.done);await f.tick();
  assert.equal(f.dialog(),null);assert.equal(f.extra.isConnected,false);
  assert.equal(f.watchers.size,0);assert.equal(f.timers.size,0);
  assert.deepEqual(f.events.map(r=>r.action),['inspect','inspect']);
});

for(const stage of ['done','expired']){
  test('completed optional lesson removes its action after '+stage,async t=>{
    const f=lab(t);await completed(prepare67(f.send,f.live));
    const extra=f.box.querySelector('button');f.view.stage=stage;
    const end=extra.onclick();await settle();
    assert(f.dialog().open);assert.equal(f.button('Để sau'),undefined);
    f.button('Trở về bài').onclick();await completed(end);
    assert.equal(extra.isConnected,false);assert.equal(f.timers.size,0);
    assert.equal(f.watchers.size,0);
    assert(f.events.every(e=>e.action==='inspect'));
  });
}

test('failure to refresh only offers a retry to the same person',async t=>{
  const f=lab(t);await completed(prepare67(f.send,f.live));
  const extra=f.box.querySelector('button');
  f.reply=async()=>{throw Error('offline')};
  await completed(extra.onclick());
  assert.equal(extra.textContent,'Thử lại bài luyện thêm');
  assert.equal(extra.disabled,false);
  f.reply=async()=>{f.active=false;throw Error('offline')};
  await completed(extra.onclick());
  assert.equal(extra.isConnected,false);assert.equal(f.dialog(),null);
});

test('a late inspection for another learner must not show a lesson',async t=>{
  const f=lab(t);await completed(prepare67(f.send,f.live));
  const extra=f.box.querySelector('button');
  f.reply=async()=>{f.active=false;return task()};
  await completed(extra.onclick());
  assert.equal(f.dialog(),null);
  assert.equal(extra.isConnected,false);assert.equal(f.timers.size,0);
  assert.deepEqual(f.events.map(r=>r.action),['inspect','inspect']);
});

test('removed parent and changed owner each clear the observation',async t=>{
  const f=lab(t);await completed(prepare67(f.send,f.live));
  f.app.remove();await f.tick();
  assert.equal(f.timers.size,0);assert.equal(f.watchers.size,0);
  f.body.append(f.app);
  await completed(prepare67(f.send,f.live));
  f.active=false;await f.tick();
  assert.equal(f.timers.size,0);assert.equal(f.watchers.size,0);
  assert.equal(f.box.children.length,0);
});


test('optional action stays available while the same learner remains in the lesson',async t=>{
  const f=lab(t);await completed(prepare67(f.send,f.live));
  const extra=f.box.querySelector('button');
  await f.tick();await f.tick();
  assert.equal(extra.isConnected,true);assert.equal(extra.disabled??false,false);
  assert.equal(f.box.querySelector('button'),extra);
  assert.equal(f.watchers.size,1);
  assert.deepEqual(f.events,[{action:'inspect'}]);
  f.active=false;await f.tick();
  assert.equal(extra.isConnected,false);
});

test('optional caller receives the changed attempt reason without writing an old draft',async t=>{
  const f=lab(t);
  const opening=prepare67(f.send,f.live,true);
  await settle();
  assert(f.dialog().open);
  f.edit('old owner');f.active=false;
  f.button('Để sau').onclick();
  await assert.rejects(completed(opening),/^Error: Lượt đã đổi\.$/);
  assert.equal(f.dialog(),null);assert.equal(f.timers.size,0);
  assert.deepEqual(f.events,[{action:'inspect'}]);
});

test('an overlay keyboard leaves room for the active question and restores the dialog',async t=>{
  const f=lab(t),listeners=new Map();
  const viewport={height:844,offsetTop:0,scale:1,
    addEventListener:(n,fn)=>listeners.set(n,fn),
    removeEventListener:(n,fn)=>{assert.equal(listeners.get(n),fn);listeners.delete(n)}};
  window.innerHeight=844;
  window.visualViewport=viewport;
  document.createElement=tag=>{
    const el=new Element(tag);
    el.style.setProperty=(k,v)=>{el.style[k]=v};
    el.style.removeProperty=k=>{delete el.style[k]};
    return el;
  };
  await f.open();
  const pane=f.dialog(),el=f.input(),style=pane.style;
  assert.equal(style.maxHeight,'90dvh');
  viewport.height=474;listeners.get('resize')();
  assert.equal(style.maxHeight,'426px');
  assert.equal(style.top,'0px');assert.equal(style.bottom,'370px');
  assert.equal(style['--study-map-limit'],'184px');
  viewport.offsetTop=80;listeners.get('scroll')();
  assert.equal(style.top,'80px');assert.equal(style.bottom,'290px');
  viewport.scale=1.5;listeners.get('resize')();
  assert.equal(style.maxHeight,'90dvh');assert.equal(style.top,'');assert.equal(style.bottom,'');
  viewport.height=844;viewport.offsetTop=0;viewport.scale=1;listeners.get('resize')();
  assert.equal(style['--study-map-limit'],undefined);
  assert.equal(f.input(),el);
  f.button('Để sau').onclick();await completed(f.done);
  assert.equal(listeners.size,0);
  assert.deepEqual(f.events.map(r=>r.action),['inspect','inspect']);
});
