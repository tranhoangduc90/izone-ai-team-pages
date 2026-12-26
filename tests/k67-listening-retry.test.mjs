import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';

const read=file=>readFileSync(new URL('../'+file,import.meta.url),'utf8');
const code=read('listening-practice/k67.mjs');
const stateCode=code.slice(code.indexOf(' let state=initial'),code.indexOf(' const focusField='));
const playCode=code.slice(code.indexOf('  async function play('),code.indexOf('  function render(){'));
assert.match(playCode,/track/);
const start=Function('initial','send','submit','showError','signal','live','node','URL',
  stateCode+playCode+'\nreturn {play,discard};');
const fixture=value=>({audio:Buffer.from(value).toString('base64'),sha256:createHash('sha256').update(value).digest('hex')});
const controllable=()=>{let resolve,reject;const promise=new Promise((a,b)=>{resolve=a;reject=b});return {promise,resolve,reject}};
function lab(map=true) {
 const f={urls:[],revoked:[],signals:[],saves:[],messages:[],clips:[],
  replies:[],players:[],mode:'ok',current:true};
 const note={textContent:'',dataset:{},remove(){this.removed=true},setAttribute(k,v){this.attributes={[k]:v}}};
 const block={isConnected:true,append(p){f.element=p},querySelector(){return null}};
 const button={disabled:false,isConnected:true,textContent:'Nghe'};
 const clip={listening:true,map:map?'demo':null,clip:'A',heard:false};
 const node=(tag,text,box)=>{
  if(tag!=='audio'){const label={...note,textContent:text};f.messages.push(label);return label}
  const a={currentTime:0,paused:true,parts:[],pause(){this.paused=true},remove(){this.removed=true},
   async play(){
    if(f.mode==='event'){this.onerror();throw Error('MEDIA_FAILURE')}
    if(f.mode==='rejected')throw Object.assign(Error('PLAY_FAILURE'),{name:'NotSupportedError'});
    if(f.mode==='autoplay')throw Object.assign(Error('GESTURE'),{name:'NotAllowedError'});
    if(f.mode==='waiting'){f.started.resolve();return f.wait.promise;}
    this.paused=false
   },
   get played(){return {length:this.parts.length,start:n=>this.parts[n][0],end:n=>this.parts[n][1]}}};
  f.players.push(a);return a
 };
 const url={createObjectURL(){const n='clip-'+f.urls.length;f.urls.push(n);return n},revokeObjectURL:n=>f.revoked.push(n)};
 const fetchClip=async obj=>{f.clips.push(obj.key);return f.replies.length?await f.replies.shift():fixture(obj.key)};
 const handler=start(clip,fetchClip,(...p)=>f.saves.push(p),e=>f.messages.push({textContent:e.message}),
  s=>f.signals.push(s),()=>f.current,node,url);
 return Object.assign(f,{state:clip,box:block,button,play:(key='A',interrupted)=>handler.play(key,block,button,interrupted),discard:handler.discard});
}
const failures=f=>f.signals.filter(x=>x==='audio_failed').length;

test('one failed request yields one event, a usable retry, no listening credit',async()=>{
 const f=lab();f.mode='event';await f.play();assert.equal(failures(f),1);
 assert.equal(f.saves.length,0);assert.equal(f.button.disabled,false);
 assert.deepEqual(f.revoked,f.urls);assert.match(f.messages.at(-1).textContent,/Nghe/);
 f.mode='ok';await f.play();assert.equal(f.element.currentTime,0);
 assert.equal(f.saves.length,0);assert.equal(failures(f),1);
});
test('fragment failure retains real map ranges and never credits a jump',async()=>{
 const f=lab();await f.play();const first=f.element;
 first.parts=[[0,1.25]];first.currentTime=4;first.onerror();
 assert.equal(f.button.disabled,false);assert.equal(failures(f),1);
 assert.deepEqual(f.saves,[]);assert.equal(first.paused,true);
 await f.play();const second=f.element;
 assert.equal(second.currentTime,1.25);
 second.parts=[[1.25,2],[5,6]];second.onended();
 assert.deepEqual(f.saves,[['listen',{ranges:[[0,1.25],[1.25,2],[5,6]]}]]);
});
test('a decoder that only rejects play still reopens the same clip',async()=>{
 const f=lab();f.mode='rejected';await f.play();
 assert.equal(failures(f),1);assert.equal(f.button.disabled,false);
 assert.match(f.messages.at(-1).textContent,/Nghe/);f.mode='ok';await f.play();
 assert.equal(f.clips.length,2);assert.equal(f.saves.length,0);
});
test('a second playback failure gives a different next step',async()=>{
 const f=lab(false);f.mode='event';await f.play();const one=f.messages.at(-1).textContent;
 await f.play();const two=f.messages.at(-1).textContent;assert.notEqual(one,two);
 assert.match(two,/giáo viên/i);assert.equal(failures(f),2);
});
test('a late play rejection cannot remove the current warmup or send an error',async()=>{
 const f=lab(false);f.mode='waiting';f.wait=controllable();f.started=controllable();const old=f.play();await Promise.race([f.started.promise,old.then(()=>{throw Error('This clip must actually start before being replaced')})]);
 f.mode='ok';await f.play('warm');f.wait.reject(Error('late'));await old;
 assert.equal(failures(f),0);assert.equal(f.players.length,2);assert.equal(f.element,f.players[1]);
 assert.equal(f.element.paused,false);f.element.onended();assert.deepEqual(f.saves,[]);
});
test('a disconnected panel does not report or credit playback',async()=>{
 const f=lab();await f.play();const element=f.element;
 f.box.isConnected=false;element.parts=[[0,1]];element.onended();element.onerror?.();
 assert.equal(failures(f),0);assert.deepEqual(f.saves,[]);
});
test('changing learner suppresses a late audio response',async()=>{
 const f=lab();const p=controllable();f.replies.push(p.promise);
 const k=f.play();f.current=false;p.resolve(fixture('A'));await k;
 assert.deepEqual(f.urls,[]);assert.equal(failures(f),0);assert.deepEqual(f.saves,[]);
});
test('the server is still the only source of proof when a map ends',async()=>{
 const f=lab();await f.play();assert.deepEqual(f.saves,[]);const a=f.element;
 a.parts=[[0,3]];a.onended();assert.deepEqual(f.saves,[['listen',{ranges:[[0,3]]}]]);
 assert.equal(f.state.heard,false);assert.equal(f.button.disabled,true);
 assert.equal(a.onerror,null);
});
test('a replaced recording cannot inherit a map position',async()=>{
 const f=lab();await f.play();f.element.parts=[[0,1]];f.element.onerror();
 f.replies.push(fixture('other'));await f.play();assert.equal(f.players.length,1);
 assert.equal(f.saves.length,0);assert.equal(failures(f),2);
 assert.match(f.messages.at(-1).textContent,/đã thay đổi/);
});
test('no credit is manufactured for an interrupted normal clip',async()=>{
 const f=lab(false);await f.play();f.element.parts=[[0,1.5]];f.element.onerror();
 await f.play();assert.equal(f.element.currentTime,0);f.element.parts=[[2,3]];f.element.onended();
 assert.deepEqual(f.saves,[['listen',{ranges:[[2,3]]}]]);
 assert.equal(typeof f.element.onerror,'function');
});

test('all four apps use the same listener, and both listening entry points load it',()=>{
 for(const dir of ['listening-homework','reading-practice','reading-skills67'])
  assert.equal(read(dir+'/k67.mjs'),code);
 for(const file of ['listening-practice/app.js','listening-homework/app.mjs'])
  assert.match(read(file),/k67\.mjs\?v=2712u/);
});
test('only the latest request can attach a recording',async()=>{
 const f=lab(false),old=controllable();f.replies.push(old.promise);
 const prev=f.play('warm');await f.play();old.resolve(fixture('warm'));await prev;
 assert.equal(f.players.length,1);assert.equal(failures(f),0);
 f.element.parts=[[0,2]];f.element.onended();assert.deepEqual(f.saves,[['listen',{ranges:[[0,2]]}]]);
});
test('overlapping clicks cannot create another map stream',async()=>{
 const f=lab(),source=controllable();f.replies.push(source.promise);
 const first=f.play();await f.play();source.resolve(fixture('A'));await first;
 assert.equal(f.clips.length,1);assert.equal(f.players.length,1);
 assert.equal(f.element.controls,false);assert.equal(f.element.playbackRate,1);
 f.state.heard=true;f.element.onended();assert.deepEqual(f.saves,[]);
});
test('invalid bytes unlock the audio button without awarding coverage',async()=>{
 const f=lab();f.replies.push({...fixture('A'),sha256:'0'.repeat(64)});
 await f.play();assert.equal(f.players.length,0);assert.deepEqual(f.urls,[]);
 assert.equal(failures(f),1);assert.equal(f.button.disabled,false);assert.equal(f.saves.length,0);
 assert.match(f.messages.at(-1).textContent,/chưa khớp/);
});
test('a map with no verified recording cannot carry over time',async()=>{
 const f=lab();f.replies.push({audio:'YQ=='});await f.play();
 assert.equal(f.players.length,0);assert.equal(failures(f),1);
 assert.equal(f.button.disabled,false);assert.deepEqual(f.saves,[]);
});
test('two interruptions preserve only observed ranges of exactly this recording',async()=>{
 const f=lab();await f.play();
 f.element.parts=[[0,1],[1,3.25]];const first=f.element.onerror;first();
 assert.equal(f.button.textContent,'Nghe tiếp');assert.equal(f.element.removed,true);
 assert.equal(f.messages.at(-1).attributes.role,'alert');
 await f.play();first();assert.equal(failures(f),1);assert.equal(f.element.currentTime,3.25);
 f.element.parts=[[3.25,4]];f.element.onerror();
 await f.play();assert.equal(f.element.currentTime,4);
 f.element.parts=[[4,6]];f.element.onended();
 assert.deepEqual(f.saves,[['listen',{ranges:[[0,1],[1,3.25],[3.25,4],[4,6]]}]]);
});
test('late errors after a change of owner or step cannot reopen, submit, or alter another player',async()=>{
 const f=lab();await f.play();const e=f.element,fail=e.onerror,end=e.onended;
 f.current=false;fail();end();assert.equal(failures(f),0);assert.equal(f.messages.length,0);
 assert.equal(f.button.disabled,true);assert.deepEqual(f.saves,[]);
});
test('a change of lesson while requesting audio cannot signal another learner',async()=>{
 const f=lab(false),a=controllable();f.replies.push(a.promise);const req=f.play();
 f.box.isConnected=false;a.reject(Error('closed'));await req;
 assert.deepEqual(f.urls,[]);assert.equal(failures(f),0);assert.equal(f.messages.length,0);
});
test('a closed or completed map cannot start a second listen',async()=>{
 for(const kind of ['heard','closed','owner']){
  const f=lab();
  if(kind==='heard')f.state.heard=true;
  if(kind==='closed')f.box.isConnected=false;
  if(kind==='owner')f.current=false;
  await f.play();assert.deepEqual(f.clips,[]);assert.deepEqual(f.urls,[]);
 }
});
test('a verified backup can resume a map in place',async()=>{
 const f=lab();await f.play();f.element.parts=[[0,2]];f.element.onerror();
 f.replies.push({...fixture('A'),backup:true});await f.play();
 assert.deepEqual(f.signals,['audio_failed','audio_backup']);assert.equal(f.element.currentTime,2);
 assert.equal(f.saves.length,0);
});
test('the visible map action remains the same button and is only labelled resume after playback',async()=>{
 const f=lab(),shown=[];
 f.mode='event';await f.play('A',(...args)=>shown.push(args));
 assert.equal(shown.length,1);assert.equal(shown[0][0],f.button);
 assert.equal(shown[0][1],f.messages[0]);
 assert.equal(f.button.textContent,'Nghe');
 assert.match(f.messages[0].textContent,/Chưa phát được/);
 f.mode='ok';await f.play('A',(...args)=>shown.push(args));
 assert.equal(f.element.currentTime,0);assert.equal(f.clips.length,2);
 f.element.parts=[[0,1]];f.element.onerror();
 assert.equal(f.button.textContent,'Nghe tiếp');assert.equal(shown.length,2);
});
test('a second press on a normal clip reuses the verified recording and a disabled map never starts',async()=>{
 const f=lab(false);await f.play();const first=f.element;
 assert.equal(f.button.disabled,false);await f.play();
 assert.equal(f.element,first);assert.equal(f.players.length,1);assert.equal(f.clips.length,1);
 const other=lab();other.button.disabled=true;await other.play();
 assert.equal(other.clips.length,0);
});
test('each change of learning context discards delayed bytes before decoding',async()=>{
 const f=lab(),p=controllable();let touched=false;
 f.replies.push(p.promise);const waiting=f.play();f.current=false;
 p.resolve({get audio(){touched=true;return 'YQ=='}});
 await waiting;assert.equal(touched,false);assert.deepEqual(f.urls,[]);
});
test('a normal listening error never installs a map position or a map-only action',async()=>{
 const f=lab(false);let called=false;
 await f.play('A',()=>{called=true});f.element.parts=[[0,3]];f.element.onerror();
 assert.equal(called,false);assert.equal(f.button.textContent,'Nghe');
 f.state.map='next';await f.play();assert.equal(f.element.currentTime,0);
});
test('a reported overlap after a seek cannot be used to fill an earlier gap',async()=>{
 const f=lab();await f.play();f.element.parts=[[0,1],[1.4,2.5]];f.element.onerror();
 await f.play();assert.equal(f.element.currentTime,2.5);
 f.element.parts=[[0,1],[1.5,3],[3.5,5]];f.element.onended();
 assert.deepEqual(f.saves,[['listen',{ranges:[[0,1],[1.4,2.5],[2.5,3],[3.5,5]]}]]);
});
test('a second error before the seek completes does not rewind or invent progress',async()=>{
 const f=lab();await f.play();f.element.parts=[[0,1.5]];f.element.onerror();
 await f.play();f.element.parts=[[0,1.5]];f.element.onerror();
 await f.play();assert.equal(f.element.currentTime,1.5);
 f.element.parts=[[0,2.2]];f.element.onended();
 assert.deepEqual(f.saves,[['listen',{ranges:[[0,1.5],[1.5,2.2]]}]]);
});
test('an audio message never takes precedence over a submission, conflict, or offline state',()=>{
 const driver=read('listening-practice/app.js');
 const view=driver.slice(driver.indexOf('function resumeScreen()'),driver.indexOf('function exercise()'));
 const resume=Function('a','failedPlaybackAttempt','online','hint',
  'const app={},pendingOperation={},recoveryNotice="",current=()=>a,isOnline=()=>online,practiceSubmissionHint=()=>hint,'+
  'btn=(label,id)=>"["+id+"]",textBtn=btn,timeLabel=ms=>ms,countAnswered=()=>0,attemptTotal=()=>10,'+
  'identityBar=()=>"",hero=(k,t,c)=>t+" "+c,footer=()=>"",escape=x=>x,showPracticeComparison=()=>{};'+
  view+';resumeScreen();return app.innerHTML;');
 const a={id:'a',no:1,remainingMs:15726,flags:[]}, retry=resume(a,'a',true,'');
 assert.match(retry,/Âm thanh chưa phát/);assert.match(retry,/Còn 15726/);
 assert.doesNotMatch(retry,/Sẵn sàng tiếp tục/);assert.equal(retry.split('[resume]').length,2);
 assert.doesNotMatch(retry,/lookup-receipt/);
 const normal=resume(a,'b',true,''),conflict=resume({...a,pauseReason:'conflict'},'a',true,'');
 const pending=resume(a,'a',true,'Đang kiểm tra'),offline=resume(a,'a',false,'');
 assert.match(normal,/Sẵn sàng tiếp tục/);assert.match(conflict,/Tab kia sẽ tạm dừng/);
 assert.match(pending,/lookup-receipt/);assert.match(pending,/Kiểm tra lần nộp trước/);
 assert.match(offline,/check-network/);assert.doesNotMatch(offline,/\[resume\]/);
 for(const html of [normal,conflict,pending,offline])assert.doesNotMatch(html,/Âm thanh chưa phát/);
});
