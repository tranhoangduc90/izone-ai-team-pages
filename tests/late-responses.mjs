// Node 24 and jsdom 26. Run with node --test tests/late-responses.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {JSDOM} from 'jsdom';
import {commentEditor} from '../progress-log/teacher-session-comments.js';

const next=()=>new Promise(resolve=>setImmediate(resolve));
test('class denied while an older history read is pending',async t=>{
  const dom=new JSDOM('<main></main>',{url:'https://example.test/'});
  t.after(()=>dom.window.close());
  for(const key of ['document','sessionStorage','window']){
    globalThis[key]=dom.window[key];
    t.after(()=>{delete globalThis[key];});
  }
  const target={classId:1,sessionNumber:1,studentRef:'A'};
  let release;
  const request=async path=>{
    if(path.includes('/editor?'))return {...target,comment:null,draft:null};
    assert.match(path,/history/);
    if(!release)return new Promise(resolve=>{release=resolve;});
    throw Object.assign(Error('Denied'),{status:403});
  };
  const {element}=commentEditor({target,studentName:'A',reviewerKey:'T',request,current:()=>true,allowSpeaking:false});
  document.body.append(element);
  await next();
  const input=element.querySelector('textarea');
  assert.equal(input.disabled,false);
  input.value='private';
  const history=[...element.querySelectorAll('button')].find(b=>/lịch sử/i.test(b.textContent));
  history.click();history.click();
  await next();
  assert.equal(element.querySelector('textarea'),null);
  assert.equal(input.value,'');
  release({history:[{...target,noteText:'older',revision:1}]});
  await next();
  assert.equal(element.textContent,'Denied');
});

test('a late resume cannot activate the previous student',async()=>{
  const source=readFileSync(new URL('../reading-practice/app.js',import.meta.url),'utf8');
  const functions=['changeStudent','perform'].map(name=>{
    const start=source.indexOf('async function '+name+'(');
    assert.ok(start>=0);
    return source.slice(start,source.indexOf('\n}',start)+2);
  });
  const calls=[];
  let release;
  const noop=()=>{};
  const ctx=vm.createContext({clearTimeout,crypto,performance,resultView:{close:noop},persist:()=>true,
    current:()=>({}),pause:noop,classroomBinding:true,sessionStorage:{setItem:noop,removeItem:noop},
    clearReadingJournal:noop,clearPendingOperation:noop,SESSION:'S',navigate:v=>calls.push(v),
    request:()=>new Promise(resolve=>{release=resolve;}),apply:()=>calls.push('applied'),
    queue:Promise.resolve(),serial:fn=>ctx.queue=ctx.queue.then(fn)});
  vm.runInContext('let busy=false,activating=false,debounce,identity={bindingId:"A"},pendingOperation,changingStudent=false,resumeGeneration=0,sessionToken,studentId;\n'+functions.join('\n'),ctx);
  const result=ctx.perform('resume',{});
  await next();
  const switched=ctx.changeStudent();
  release({lease:{id:'old'}});
  await Promise.all([result,switched]);
  assert.deepEqual(calls,['login']);
});
