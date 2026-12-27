"""Ephemeral compatibility check. Public player code, fake state, synthetic media, loopback only."""
import base64
import hashlib
import io
import json
import math
import pathlib
import shutil
import struct
import subprocess
import threading
import time
import wave
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlsplit

def log(name, data):
    print(name, json.dumps(data, ensure_ascii=False, separators=(",", ":")), flush=True)

def sha(b):
    return hashlib.sha256(b).hexdigest()

def read_file(name, digest):
    contents = pathlib.Path(name).read_bytes()
    if sha(contents) != digest:
        raise ValueError("Unexpected version of " + name)
    log("SOURCE", [name, digest])
    return contents.decode("utf-8")

pre = read_file("k67.mjs", "1407dfd3dcc2c14faa21a69ea614f6d9f7e98a9f5d60103d18c015c2ce2a1978")
app = read_file("app.js", "55de5f711463df593728ac628c010b7e4627f0024af926377930ff1bb6705a57")
delivery = read_file("audio-delivery.mjs", "31d967e9b119feec7ea889ffecc88184dd93e6435f37772fe8f2a16b0f72e8ee")
play = app[app.index("let failedPlaybackAttempt="):app.index("function audioFinished(")]
finish = app[app.index("function audioFinished("):].splitlines()[0]
fetch = delivery[delivery.index("export const AUDIO_MANIFEST_TYPE"):]
log("EXCERPTS", [sha(b.encode()) for b in (play,finish,fetch)])

buf = io.BytesIO()
with wave.open(buf, "wb") as w:
    w.setparams((1, 2, 24000, 0, "NONE", ""))
    w.writeframes(b"".join(struct.pack("<h", int(500*math.sin(2*math.pi*410*t/24000))) for t in range(72000)))
wav = buf.getvalue()
if shutil.which("lame"):
    mp3 = subprocess.run(["lame","--silent","-b","80","-","-"],input=wav,
                         capture_output=True,check=True,timeout=12).stdout
    mode = "test pulse MP3 (LAME)"
elif shutil.which("ffmpeg"):
    mp3 = subprocess.run(["ffmpeg","-v","error","-f","wav","-i","pipe:0","-f","mp3","-c:a","libmp3lame","pipe:1"],
                         input=wav, capture_output=True, check=True, timeout=10).stdout
    mode = "test pulse MP3"
else:
    # Empty Layer III granules, stereo, 128 kb/s, 48 kHz. No recorded material.
    mp3 = (bytes.fromhex("fffb9400") + bytes(380)) * 125
    mode = "3s silent MP3"
log("MEDIA", [mode,len(mp3),sha(mp3),len(wav),sha(wav)])

# The real pre-homework dialog and audio path talk to an in-memory stand-in.
# For main practice, retain startPlayback and audioFinished verbatim and point
# the binary-response path at loopback. No CDN, login, activation or grading.
html = """<!doctype html><html lang="vi"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Audio check</title>
<body style="font:18px system-ui">
<audio id="listening-audio" preload="none"></audio>
<button id="audio-play" hidden style="padding:20px">Play</button><span id="audio-status"></span>
<script type="module" src="/test.mjs"></script></body></html>"""
script = r"""
import {prepare67} from './k67.mjs';
const kind=location.search.slice(1);
const isMap=kind.startsWith('map'), cut=kind==='mapCut';
const root=()=>document.querySelector('dialog>section')?.shadowRoot;
const query=s=>root()?.querySelector(s);
const preState={enabled:true,stage:'task',round:1,rev:1,index:0,reviewed:0,count:1,
  scope:'Test',listening:true,clip:'0',fields:[],intro:[],heard:false,left:180000,
  prompts:isMap?Array.from({length:6},(_,i)=>'Place '+(i+1)):[],
  map:isMap?'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 92"><text x="20" y="55">A · B · C · D · E · F</text></svg>':null};
const useCue=kind==='cueChoice'||kind==='cueText';
if(useCue){
 Object.assign(preState,{tries:2,hint:'Read the clue before your next check.',heard:true,
   listening:kind==='cueText',round:kind==='cueText'?2:1,
   fields:[kind==='cueText'?'my draft':'B'],prompts:[kind==='cueText'?'Complete the phrase':'Find the match — A. Alpha B. Beta C. Gamma']});
 if(kind==='cueText')preState.transcript=Array.from({length:11},(_,i)=>['A','Long sample line '+i+' for a small screen with a saved answer.']);
}
window.cueSnap=()=>{
 const note=query('#retry-step'),check=query('button.primary'),field=query('input:not([type=hidden])');
 const opts=[...root().querySelectorAll('[data-choice]')],panel=document.querySelector('dialog');
 const vars=opts.length?opts:[field];
 const txt=note?.textContent||'', normal=s=>s.replace(/\s+/g,' ').trim();
 const raw=normal(query('section').innerText);
 const box=e=>{const {top,bottom,left,right}=e.getBoundingClientRect();return [top,bottom,left,right].map(n=>Math.round(n))};
 return {kind,errors:result.errors.slice(),ua:navigator.userAgent,screen:[innerWidth,visualViewport.height],visible:visible(note),one:root().querySelectorAll('#retry-step').length,
  message:normal(txt),role:note?.getAttribute('role'),label:check?.textContent,enabled:!check?.disabled,
  field:visible(vars.at(-1)),action:visible(check),actionBox:box(check),noteBox:box(note),fieldBox:box(vars.at(-1)),
  noPan:panel.scrollWidth<=panel.clientWidth+1,
  described:[...vars,check].every(el=>el?.getAttribute('aria-describedby')?.split(/\s+/).includes(note?.id)),
  draft:field?.value||opts.find(b=>b.getAttribute('aria-pressed')==='true')?.dataset.choice||'',
  counts:['Alpha','Beta','Gamma'].map(l=>raw.split(l).length-1),choices:opts.length,requests:result.requests};
};
const result=window.result={kind,events:[],signals:[],requests:0,plays:[],trusted:[],acks:[],saved:null,errors:[]};
addEventListener('error',e=>result.errors.push(String(e.message)));
addEventListener('unhandledrejection',e=>result.errors.push(String(e.reason)));
document.addEventListener('click',e=>result.trusted.push(e.isTrusted),true);
let interrupted=false;
function watch(el){
  if(el.watched)return;
  el.watched=true;
  const rec={source:el.src.split(':')[0],rate:el.playbackRate,peak:0};
  result.plays.push(rec);
  if(kind==='main'){
    const poll=setInterval(()=>{
      if(!el.paused&&isFinite(el.duration)&&el.currentTime>0.01&&el.currentTime<el.duration-.05){
        rec.firstTime??=performance.now();
        rec.lastTime=performance.now();
        rec.minProgress??=el.currentTime;
        rec.maxProgress=el.currentTime;
        rec.samples=(rec.samples||0)+1;
        rec.source=(el.currentSrc||el.src).split(':')[0];
      }
      if(el.ended)clearInterval(poll);
    },65);
  }
  for(const name of ['playing','ended','error','timeupdate']){
    el.addEventListener(name,()=>{
      let pos=el.currentTime;
      if(name!=='timeupdate')result.events.push([name,pos]);
      if(el.currentSrc||el.src)rec.source=(el.currentSrc||el.src).split(':')[0];
      if(name==='playing'){
        rec.start=pos;
        rec.source=(el.currentSrc||el.src).split(':')[0];
        rec.rate=el.playbackRate;
      }
      if(isFinite(el.duration))rec.duration=el.duration;
      rec.peak=Math.max(rec.peak,pos);
      if(name==='ended')rec.ended=true;
      if(cut&&!interrupted&&name==='timeupdate'&&pos>.75&&pos<2.6){
        interrupted=true;
        result.cutAt=pos;
        el.dispatchEvent(new Event('error'));
      }
    });
  }
}
async function send(v){
  if(v.action==='signal'){result.signals.push(v.event);return}
  if(v.action==='audio'){
    result.requests++;
    const res=await globalThis.fetch(kind==='mapType'?'/long':'/tone');
    return res.json();
  }
  if(v.action==='draft'){preState.fields=v.fields;result.saved=v.fields;preState.rev++}
  if(v.action==='listen'){
    result.acks.push(v.ranges);
    let end=0;
    for(const [a,b] of v.ranges){if(a>end+.12||b<a)throw Error('coverage gap');end=Math.max(b,end)}
    if(end<2.84)throw Error('short listen');
    preState.heard=true;preState.rev++;
  }
  if(!['inspect','draft','listen'].includes(v.action))throw Error('unexpected '+v.action);
  return {...preState};
}
const audio=document.querySelector('#listening-audio'), button=document.querySelector('#audio-play');
const API='',sessionToken='synthetic',lease={id:'local'},TAB='local',route='exercise',LESSON={};
let audioBlob,audioBlobAttempt,audioFetchController,playbackGeneration=0,seekingAudio=false;
let audioStarted=false,journalScope=null,audioJournalTrace,lastTick,activeMs=0,leaseBaseline=0;
const AUDIO_DURATION=3,REVIEW_TIME=120000;
const attempt={id:'sample',status:'running',owner:TAB,phase:'listening',route:{audioSha256:'MP3DIGEST'},audioPosition:0};
const current=()=>attempt, noop=()=>{},setActivating=noop,apply=noop,clearBufferingCheck=noop;
const consumeTime=noop,persist=noop,sendPulse=noop,updateProgress=noop,supportsDirect=()=>false;
const pause=reason=>result.errors.push('paused '+reason);
const observeListeningAudio=(event,reason)=>result.signals.push([event,reason||'']);
const request=async path=>{if(path!=='/activate')throw Error(path);result.activations=(result.activations||0)+1;return {}};
""" + fetch + "\n" + play + "\n" + finish + r"""
const control=()=>kind==='main'?button:[...root().querySelectorAll('button')].find(el=>/^Nghe( tiếp)?$/.test(el.textContent));
const lastField=()=>[...root().querySelectorAll('input')].at(-1);
function visible(el){
  if(!el)return false;
  const r=el.getBoundingClientRect(),v=window.visualViewport;
  const mid=(r.left+r.right)/2, y=(r.top+r.bottom)/2;
  return !el.hidden&&r.width>0&&r.height>0&&r.top>=-1&&r.left>=-1&&
    r.right<=(v?.width??innerWidth)+1&&r.bottom<=(v?.height??innerHeight)+1&&
    (el.getRootNode().elementFromPoint(mid,y)===el||el.contains(el.getRootNode().elementFromPoint(mid,y)));
}
function geom(){
 const f=lastField(),r=f.getBoundingClientRect(),v=visualViewport;
 const cx=r.x+r.width/2,cy=r.y+r.height/2;
 const hit=(x,y)=>{const t=root().elementFromPoint(x,y);return t===f?'target':t?t.tagName+':'+t.className:'no-hit'};
 const chain=[];
 for(let a=f.parentElement;a;a=a.parentElement){
   if(a.scrollHeight>a.clientHeight||a.tagName==='DIALOG'){
     const g=a.getBoundingClientRect();chain.push([a.className,g.top,g.bottom,a.scrollTop,a.scrollHeight,a.clientHeight]);
   }
 }
 return {clock:performance.now(),top:r.top,bottom:r.bottom,left:r.left,right:r.right,active:root().activeElement===f,
 h:innerHeight,sy:scrollY,v:[v.width,v.height,v.offsetLeft,v.offsetTop,v.pageTop,v.scale],
 base:hit(cx,cy),visual:hit(cx-v.offsetLeft,cy-v.offsetTop),chain,inFrame:visible(f)};
}
window.snap=()=>{
  const btn=control(), f=kind==='main'?null:lastField(), check=query('[data-needs-audio]');
  return {...result,hidden:document.hidden,width:innerWidth,height:visualViewport?.height,
    label:btn?.textContent,ready:btn&&!btn.disabled&&visible(btn),check:check&&!check.disabled,
    status:kind==='main'?document.querySelector('#audio-status').textContent:query('[data-audio-status]')?.textContent,
    retry:query('[data-map-retry]')?.innerText,phase:attempt.phase,
    layout:f?geom():null,val:f?.value,caret:f?.selectionStart,inFrame:visible(f),focus:!!f&&root().activeElement===f};
};
window.control=control;
window.lastField=lastField;
if(kind==='main'){
  watch(audio);
  audio.addEventListener('ended',audioFinished);
  button.hidden=false;
  button.onclick=()=>startPlayback(attempt.id,lease).catch(e=>result.errors.push(String(e)));
}else{
  prepare67(send).catch(e=>result.errors.push(String(e)));
  await Promise.resolve();
  new MutationObserver(()=>{const a=query('audio');if(a)watch(a)}).observe(root(),{subtree:true,childList:true});
}
window.ready=true;

if(useCue){
 await new Promise(r=>setTimeout(r,960));
 try{
   await globalThis.fetch('/report',{method:'POST',body:JSON.stringify(['CUE',window.cueSnap(),''])});
 }catch(e){await globalThis.fetch('/report',{method:'POST',body:JSON.stringify(['CUE_FAILURE',String(e),''])})}
 location.replace('/?'+(kind==='cueChoice'?'cueText':'phrase'));
}else if(kind!=='probe'){
 const order=['phrase','map','main','mapCut','mapType'],idx=order.indexOf(kind);
 const say=async(n,x,cmd='')=>{await globalThis.fetch('/report',{method:'POST',body:JSON.stringify([n,x,cmd])})};
 const sleep=ms=>new Promise(r=>setTimeout(r,ms));
 const wait=async(p,ms=30000)=>{for(let end=Date.now()+ms;Date.now()<end;){if(p())return;await sleep(100)}throw Error('timeout')};
 const scroll=e=>e?.scrollIntoView({block:'center',behavior:'instant'});
 try{
   await wait(()=>control()&&!control().disabled);
   await sleep(480);
   await say('BEFORE',window.snap());
   if(!visible(control()))scroll(control());
   await wait(()=>visible(control()));
   await say('TAP',[kind,navigator.userAgent,window.snap()],kind+'|'+control().innerText.trim());
   await wait(()=>result.trusted.length,105000);
   await say('GESTURE',window.snap());
   if(kind==='main'){
     await wait(()=>result.events.length||result.signals.some(a=>a[0]==='autoplay_blocked'));
     if(result.signals.some(a=>a[0]==='autoplay_blocked')&&visible(button)){
       await say('RETRY_MAIN',window.snap(),'main2|'+button.innerText.trim());
     }
   }
   if(cut){
     await wait(()=>result.events.some(e=>e[0]==='playing'));
     const f=lastField();f.value='E';f.dispatchEvent(new Event('input',{bubbles:true}));
     await say('INPUT','scripted field before interruption');
     await wait(()=>window.snap().retry);
     if(!visible(control()))scroll(control());
     await wait(()=>window.snap().ready);
     await say('CUT',window.snap(),'resume|'+control().innerText.trim());
   }
   if(kind==='mapType'){
     await wait(()=>result.events.some(e=>e[0]==='playing'));
     scroll(lastField());
     await sleep(180);
     await say('TYPE_FIELD',window.snap(),'type|E');
     await wait(()=>lastField().value==='E',22000);
     await say('TYPING',window.snap());
     for(const delay of [400,600,1500,2500,3000]){await sleep(delay);await say('METRIC',geom())}
   }
   await wait(()=>kind==='main'?attempt.phase==='review':window.snap().check);
   await sleep(680);
   await say('AFTER',window.snap());
 }catch(e){await say('AT_FAILURE',{...window.snap(),fail:String(e)})}
 if(idx<order.length-1){await sleep(400);location.replace('/?'+order[idx+1])}
 else await say('FINISH',true,'done');
}

if(kind==='probe'){
  requestAnimationFrame(()=>globalThis.fetch('/probe',{method:'POST',body:JSON.stringify({
    ua:navigator.userAgent, secure:isSecureContext, audio:audio.canPlayType('audio/mpeg'), sample:window.snap()
  })}));
}
"""
script = script.replace("MP3DIGEST", sha(mp3))

payload = json.dumps({"audio":base64.b64encode(wav).decode(), "sha256":sha(wav)}).encode()
files={"/":("text/html; charset=utf-8",html.encode()),"/test.mjs":("text/javascript; charset=utf-8",script.encode()),
       "/k67.mjs":("text/javascript; charset=utf-8",pre.encode()),"/tone":("application/json",payload),
       "/audio/sample":("audio/mpeg",mp3)}
with wave.open(io.BytesIO(wav)) as tone:
    data=tone.readframes(tone.getnframes())
out=io.BytesIO()
with wave.open(out,"wb") as w:
    w.setparams((1,2,24000,0,"NONE",""))
    w.writeframes(data*5)
long=out.getvalue()
files["/long"]=("application/json",json.dumps({"audio":base64.b64encode(long).decode(),"sha256":sha(long)}).encode())
probe=threading.Event()
connected=threading.Event()
finished=threading.Event()
reports={}
state={"step":""}
class Static(BaseHTTPRequestHandler):
    def do_POST(self):
        n=int(self.headers.get("Content-Length","0"))
        if self.path=="/report" and 0<n<15000:
            name,event,step=json.loads(self.rfile.read(n))
            log(name,event)
            reports.setdefault(name,[]).append(event)
            state["step"]=step
            if name=="FINISH":finished.set()
            self.send_response(204)
            self.end_headers()
            return
        if self.path!="/probe" or not (0<n<3600):
            self.send_error(403)
            return
        msg=json.loads(self.rfile.read(n))
        if "iPhone" in msg["ua"]:
            log("IOS_VIEW",msg)
            probe.set()
        self.send_response(204)
        self.end_headers()
    def log_message(self,*args):
        pass
    def do_GET(self):
        path=urlsplit(self.path).path
        if path=="/rect":
            row=urlsplit(self.path).query[:180].split(',')
            log("XC_METRICS",row)
            reports.setdefault("XC_METRICS",[]).append(row)
            self.send_response(204)
            self.end_headers()
            return
        if path=="/step":
            connected.set()
            files["/step"]=("text/plain",state["step"].encode())
        if path not in files:
            self.send_error(404)
            return
        mime,data=files[path]
        self.send_response(200)
        self.send_header("Content-Type",mime)
        self.send_header("Cache-Control","no-store")
        self.send_header("Content-Security-Policy","default-src 'none'; script-src 'self'; style-src 'unsafe-inline'; media-src blob: 'self'; connect-src 'self'")
        self.send_header("Content-Length",str(len(data)))
        self.end_headers()
        self.wfile.write(data)

server=ThreadingHTTPServer(("127.0.0.1",0),Static)
threading.Thread(target=server.serve_forever,daemon=True).start()
url="http://127.0.0.1:%d/?" % server.server_port
def ensure(value,note):
    if not value:raise AssertionError(note)

def verify_cue(row):
    ensure(row["kind"] in ("cueChoice","cueText") and not row["errors"],"page")
    ensure(row["visible"] and row["one"]==1 and row["role"]=="status","one accessible warning before assistance")
    ensure(row["action"] and row["enabled"] and row["label"]=="Kiểm tra" and row["noPan"],"usable action")
    ensure(row["field"] and row["described"] and not row["requests"],"answer visible with description")
    ensure("2 lần" in row["message"] and "lời giải" in row["message"],"notice")
    if row["kind"]=="cueChoice":
        ensure(row["draft"]=="B" and row["choices"]==3 and row["counts"]==[1,1,1],"distinct choices and restored selection")
    else:
        ensure(row["draft"]=="my draft" and not row["choices"],"restored draft")
    log("CUE_PASS",row["kind"])

sim_id=None
def warm_iphone():
    global sim_id
    def sim(*args,wait_for=30):
        r=subprocess.run(["xcrun","simctl",*args],timeout=wait_for,text=True,capture_output=True)
        if r.returncode:
            raise RuntimeError(str(args[0])+" "+r.stderr[:300])
        return r.stdout
    subprocess.run(["xcodebuild","-version"],check=True,timeout=15)
    log("SIM_SETUP","Finding available iPhones")
    devices=json.loads(sim("list","devices","available","--json",wait_for=210))["devices"]
    candidates=[]
    for runtime,models in devices.items():
        if ".iOS-" not in runtime:continue
        version=tuple(map(int,runtime.split(".iOS-")[-1].split("-")))
        for m in models:
            if m["name"].startswith("iPhone ") and m.get("isAvailable"):
                candidates.append((version,m))
    ensure(candidates,"no available iPhone")
    candidates.sort(key=lambda vm:(vm[1]['state']=='Booted',vm[0][0]==18,vm[0],vm[1]["name"] in ["iPhone 16","iPhone 15"]), reverse=True)
    version,m=candidates[0]
    sim_id=m["udid"]
    log("SELECTED_SIM",[version,m["name"],m["state"],len(candidates)])
    if m["state"]!="Booted":
        sim("boot",sim_id,wait_for=190)
    try:
        state=sim("bootstatus",sim_id,wait_for=230)
        log("BOOT",state[-135:])
    except (RuntimeError,subprocess.TimeoutExpired) as err:
        log("BOOT",str(err)[:200])
    for i in range(6):
        if probe.wait(4):break
        try:
            sim("openurl",sim_id,url+"probe",wait_for=90)
            if probe.wait(18):break
        except Exception as err:
            log("SIM_SETUP",str(err)[:180])
        time.sleep(3)
    log("SIM_VIEW_REACHED",probe.is_set())
    time.sleep(2)


spec="""name: Loopback
options:
  bundleIdPrefix: org.example.safaricheck
  deploymentTarget:
    iOS: "17.0"
settings:
  GENERATE_INFOPLIST_FILE: YES
  SWIFT_VERSION: "5.0"
targets:
  Host:
    type: application
    platform: iOS
    sources: [Host]
    scheme:
      testTargets: [Buttons]
  Buttons:
    type: bundle.ui-testing
    platform: iOS
    sources: [Buttons]
    dependencies:
      - target: Host
"""
swift=r"""
import XCTest
import Foundation
final class AudioTests:XCTestCase {
 @MainActor
 func testSimulator() throws {
  let safari=XCUIApplication(bundleIdentifier:"com.apple.mobilesafari")
  let end=Date().addingTimeInterval(260)
  let url=URL(string:"http://127.0.0.1:SERVERPORT/step")!
  @MainActor func measure(_ web:XCUIElement,_ lastField:XCUIElement) {
    let k=safari.keyboards.firstMatch
    let a=lastField.frame
    let y=k.exists ? k.frame.minY : -1
    let details="\(a.minX),\(a.maxX),\(a.minY),\(a.maxY),\(lastField.isHittable),\(y),\(web.frame.minY),\(web.frame.maxY)"
    _ = try? String(contentsOf:URL(string:"http://127.0.0.1:SERVERPORT/rect?"+details)!,encoding:.utf8)
  }
  var last=""
  safari.activate()
  while Date() < end {
   Thread.sleep(forTimeInterval:0.35)
   let command=try String(contentsOf:url,encoding:.utf8)
   if command=="done" {
    let panel=safari.webViews.firstMatch
    if panel.textFields.count==6 {measure(panel,panel.textFields.element(boundBy:5))}
    return
   }
   if command=="" || command==last {continue}
   let bits=command.components(separatedBy:"|")
   guard bits.count==2 else {return XCTFail("invalid command")}
   last=command
   print("LOCAL_STEP "+command)
   if safari.state != .runningForeground {safari.activate()}
   let web=safari.webViews.firstMatch
   guard web.waitForExistence(timeout:25) else {XCTFail("Safari not showing page");return}
   if bits[0]=="type" {
    let fields=web.textFields
    let lastField=fields.element(boundBy:max(0,fields.count-1))
    print("LOCAL_FIELD_COUNT \(fields.count)")
    guard fields.count==6 else {XCTFail("field count");return}
    lastField.tap()
    lastField.typeText("E")
    Thread.sleep(forTimeInterval:0.8)
    measure(web,lastField)
   } else {
    let b=web.buttons.matching(NSPredicate(format:"label == %@",bits[1])).firstMatch
    guard b.waitForExistence(timeout:8) else {
      print("LOCAL_BUTTONS \(web.buttons.allElementsBoundByIndex.prefix(12).map{$0.label})")
      XCTFail("missing local button")
      return
    }
    print("LOCAL_BUTTON \(b.label) \(b.isHittable)")
    b.tap()
   }
  }
  XCTFail("fixture timeout")
 }
}
"""
P=pathlib.Path
P("Host").mkdir()
P("Host/App.swift").write_text('import SwiftUI\n@main struct Host:App {var body:some Scene {WindowGroup {Text("Safari check")}}}')
P("Buttons").mkdir()
P("Buttons/Test.swift").write_text(swift.replace("SERVERPORT",str(server.server_port)))
P("project.yml").write_text(spec)
subprocess.run(["xcodegen","generate"],check=True,timeout=60)
warm_iphone()
ensure(probe.is_set(),"Safari not open")
def begin():
    if connected.wait(500):
        time.sleep(1)
        subprocess.run(["xcrun","simctl","openurl",sim_id,url+"cueChoice"],timeout=70,check=True)
threading.Thread(target=begin,daemon=True).start()
cmd=["xcodebuild","test","-project","Loopback.xcodeproj","-scheme","Host","-destination","platform=iOS Simulator,id="+sim_id,
     "-derivedDataPath","AppBuild","-parallel-testing-enabled","NO","-quiet"]
with P("output.txt").open("wb") as out:
    rc=subprocess.run(cmd,stdout=out,stderr=subprocess.STDOUT,timeout=830).returncode
log("XCT_RESULT",rc)
lines=P("output.txt").read_text(errors="replace").splitlines()
for line in [s for s in lines if any(v in s.lower() for v in ("error","fail","local_","warning","test case"))][-28:]:
    print("XCT",line[:380])
if not reports.get("FINISH") and reports.get("TAP"):finished.wait(28)
ok=[]
for kind in ("phrase","map","main","mapCut","mapType"):
    try:
        start,=[v for v in reports.get("BEFORE",[]) if v["kind"]==kind]
        ensure(not start["errors"] and not start.get("check") and not start.get("acks"),"initial gate")
        end,=[v for v in reports.get("AFTER",[]) if v["kind"]==kind]
        ensure(not end["errors"] and all(end["trusted"]) and end["trusted"],"gesture or error")
        last=end["plays"][-1]
        ensure(last.get("ended") and last["peak"]>2.84 and last["rate"]==1 and last["source"]=="blob","playback to end")
        ensure(sum(e[0]=="ended" for e in end["events"])==1,"one end")
        if kind=="main":
            ensure(end["phase"]=="review" and end.get("activations",0)==1,"activation")
            ensure(last.get("samples",0)>=6 and last["maxProgress"]-last["minProgress"]>1.6,"progress")
        else:
            ensure(len(end["acks"])==1 and end["status"]=="Đã nghe đủ.","one acknowledgement")
            ensure(end["requests"]==(2 if kind=="mapCut" else 1),"fetch count")
            if kind.startswith("map"):ensure(not end.get("label"),"map replay")
            if kind=="mapType":
                typed,=reports["TYPING"]
                ensure(len(reports.get("XC_METRICS",[]))==2,"both native captures")
                for row,shot in zip(reports["XC_METRICS"],[typed,end]):
                    left,right,top,bottom,hit,kbd,amin,amax=row
                    ensure(hit=="true" and float(amin)<=float(top)<float(bottom)<float(kbd)<float(amax),"accessible above keyboard")
                    g=shot["layout"]
                    ensure(abs(float(left)-g["left"])<3 and abs(float(right)-g["right"])<3,"matching field")
                    ensure(abs(float(bottom)-float(top)-g["bottom"]+g["top"])<5,"matching height")
                ensure(len(reports["METRIC"])==5,"measurements")
                for g in reports["METRIC"]+[typed["layout"],end["layout"]]:
                    ensure(g["inFrame"] and g["base"]=="target" and g["active"] and 0<=g["top"]<g["bottom"]<=g["v"][1],"visible and focused")
                ensure(not typed["plays"][-1].get("ended") and typed["val"]=="E","typed while playing")
                ensure(end["val"]=="E" and end["caret"]==1 and end["focus"] and end["inFrame"] and end["saved"][-1]=="E","draft and focus")
            if kind=="mapCut":
                cut,=reports["CUT"]
                ensure(not cut["check"] and not cut["acks"] and cut["label"]=="Nghe tiếp" and cut["val"]=="E","retry")
                ensure(end["val"]=="E" and end["saved"][-1]=="E","draft")
                ensure(len(end["acks"][0])>=2 and abs(last["start"]-end["cutAt"])<.32,"resumed")
        ok.append(kind)
        log("PASS",["iOS simulator",kind])
    except Exception as e:
        log("FAIL",[kind,str(e)[:230]])
server.shutdown()
ensure(len(reports.get("CUE",[]))==2,"cue render count")
ensure([x["kind"] for x in reports["CUE"]]==["cueChoice","cueText"],"cue screens")
for row in reports["CUE"]:
    ensure("iPhone" in row["ua"] and "Safari/" in row["ua"],"iPhone")
    verify_cue(row)
if len(ok)!=5 or rc:raise SystemExit(1)
