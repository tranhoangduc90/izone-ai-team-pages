"""Ephemeral compatibility check. Public player code, fake state, synthetic media, loopback only."""
import base64
import hashlib
import http.client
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
    const res=await globalThis.fetch('/tone');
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
  return !el.hidden&&r.width>0&&r.height>0&&r.top>=(v?.offsetTop??0)-1&&
    r.bottom<=(v?.offsetTop??0)+(v?.height??innerHeight)+1&&
    (el.getRootNode().elementFromPoint(mid,y)===el||el.contains(el.getRootNode().elementFromPoint(mid,y)));
}
window.snap=()=>{
  const btn=control(), f=kind==='main'?null:lastField(), check=query('[data-needs-audio]');
  return {...result,hidden:document.hidden,width:innerWidth,height:visualViewport?.height,
    label:btn?.textContent,ready:btn&&!btn.disabled&&visible(btn),check:check&&!check.disabled,
    status:kind==='main'?document.querySelector('#audio-status').textContent:query('[data-audio-status]')?.textContent,
    retry:query('[data-map-retry]')?.innerText,phase:attempt.phase,
    val:f?.value,caret:f?.selectionStart,inFrame:visible(f),focus:!!f&&root().activeElement===f};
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
probe=threading.Event()
class Static(BaseHTTPRequestHandler):
    def do_POST(self):
        n=int(self.headers.get("Content-Length","0"))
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
port=45821
element_key="element-6066-11e4-a52e-4f735466cecf"

def wire(method,path,body=None):
    c=http.client.HTTPConnection("127.0.0.1",port,timeout=85 if path=="/session" else 22)
    try:
        c.request(method,path,json.dumps(body) if body is not None else None,{"Content-Type":"application/json"})
        response=c.getresponse()
        raw=response.read()
        data=json.loads(raw)["value"] if raw else None
        if response.status>=400:
            raise RuntimeError(str(data)[:450])
        return data
    finally:
        c.close()

def wait(fn,secs=9):
    until=time.monotonic()+secs
    while time.monotonic()<until:
        value=fn()
        if value:
            return value
        time.sleep(.125)
    raise TimeoutError("condition not met")

def ensure(ok,note):
    if not ok:
        raise AssertionError(note)

class Driver:
    def __init__(self,ios):
        caps={"browserName":"safari"}
        if ios:
            caps.update({"platformName":"ios","safari:useSimulator":True,"safari:deviceType":"iPhone"})
            if sim_id:caps["safari:deviceUDID"]=sim_id
        info=wire("POST","/session",{"capabilities":{"alwaysMatch":caps}})
        self.base="/session/"+info["sessionId"]
        self.platform="iOS simulator" if ios else "macOS"
        log("BROWSER",{k:v for k,v in info["capabilities"].items() if k in ("browserName","browserVersion","platformName","safari:platformVersion","safari:deviceName","safari:useSimulator")})
    def post(self,path,data):
        return wire("POST",self.base+path,data)
    def js(self,expression):
        return self.post("/execute/sync",{"script":"return "+expression,"args":[]})
    def snap(self):
        return self.js("window.snap()")
    def element(self,expr):
        return "/element/"+self.js(expr)[element_key]
    def click(self):
        self.post(self.element("window.control()")+"/click",{})
    def type_e(self):
        try:
            field=self.element("window.lastField()")
            self.post(field+"/value",{"text":"E","value":["E"]})
            ensure(self.snap().get("val")=="E","send keys")
            log("INPUT","WebDriver")
        except Exception as e:
            log("INPUT","scripted field setup after "+str(e)[:140])
            self.js("(()=>{let f=window.lastField();f.focus();f.value='E';f.dispatchEvent(new Event('input',{bubbles:true}));return f.value})()")
    def run_case(self,kind):
        self.post("/url",{"url":url+kind})
        wait(lambda:self.js("!!window.ready"))
        start=self.snap()
        log("BEFORE", start)
        ensure(not start.get("errors") and not start.get("check") and not start.get("acks"),"initial gate")
        if not start.get("ready"):
            self.js("(window.control().scrollIntoView({block:'center'}),true)")
            wait(lambda:self.snap().get("ready"),2)
            log("SCROLLED",self.snap())
        self.click()
        if kind in ("mapCut","mapType"):
            wait(lambda:self.snap()["plays"])
            self.type_e()
            time.sleep(.35)
            log("TYPING",self.snap())
        if kind=="mapCut":
            wait(lambda:self.snap().get("retry"))
            cut=self.snap()
            log("CUT",cut)
            ensure(cut.get("ready") and cut.get("label")=="Nghe tiếp" and cut.get("val")=="E","retry UI and draft")
            ensure(not cut["acks"] and not cut["check"] and cut["signals"].count("audio_failed")==1,"one failure and no premature unlock")
            self.click()
        if kind=="main":
            wait(lambda:any(a[0] in ("playing","error","ended") for a in self.snap()["events"]) or any(a[0]=="autoplay_blocked" for a in self.snap()["signals"]))
            if any(a[0]=="autoplay_blocked" for a in self.snap()["signals"]):
                self.click()
            wait(lambda:self.snap()["phase"]=="review")
        else:
            wait(lambda:self.snap()["check"])
            if kind in ("mapCut","mapType"):
                wait(lambda:(self.snap().get("saved")or[""])[-1]=="E",3)
        end=self.snap()
        log("AFTER",end)
        ensure(not end["errors"] and all(end["trusted"]) and end["trusted"],"gesture or error")
        last=end["plays"][-1]
        ensure(last.get("ended") and last["peak"]>2.84 and last["rate"]==1 and last["source"]=="blob","playback to end")
        ensure(sum(e[0]=="ended" for e in end["events"])==1,"one end")
        if kind=="main":
            ensure(end["phase"]=="review" and end.get("activations",0)==1,"one activation and review")
            ensure(last.get("samples",0)>=6 and last["maxProgress"]-last["minProgress"]>1.6 and
                   last["lastTime"]-last["firstTime"]>1500,"actual playback interval")
        else:
            ensure(len(end["acks"])==1 and end["status"]=="Đã nghe đủ.","one listen acknowledgement")
            ensure(end["requests"]==(2 if kind=="mapCut" else 1),"fetch count")
            if kind.startswith("map"):
                ensure(not end.get("label"),"map replay prevented")
            if kind=="mapType":
                ensure(end["val"]=="E" and end["caret"]==1 and end["focus"] and end["inFrame"] and end["saved"][-1]=="E","draft and focus")
            if kind=="mapCut":
                ensure(end["val"]=="E" and end["caret"]==1 and end["saved"][-1]=="E","draft and caret")
                ranges=end["acks"][0]
                ensure(len(ranges)>=2 and abs(last["start"]-end["cutAt"])<.32 and abs(ranges[0][1]-ranges[1][0])<.125,"actual resume point")
        log("PASS",[self.platform,kind])
    def close(self):
        wire("DELETE",self.base)

def ready():
    try:
        return wire("GET","/status") is not None
    except (OSError,ValueError,RuntimeError):
        return False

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
    devices=json.loads(sim("list","devices","available","--json"))["devices"]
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
        sim("boot",sim_id,wait_for=100)
    try:
        state=sim("bootstatus",sim_id,wait_for=130)
        log("BOOT",state[-135:])
    except (RuntimeError,subprocess.TimeoutExpired) as err:
        log("BOOT",str(err)[:200])
    for i in range(3):
        try:
            sim("openurl",sim_id,url+"probe",wait_for=22)
            if probe.wait(18):break
        except Exception as err:
            log("SIM_SETUP",str(err)[:180])
        time.sleep(3)
    log("SIM_VIEW_REACHED",probe.is_set())
    time.sleep(2)

def run():
    failures=[]
    for ios in (False,):
        browser=None
        try:
            if ios:
                try:
                    warm_iphone()
                except Exception as e:
                    log("WARMUP",str(e)[:350])
            browser=Driver(ios)
            ua=browser.js("navigator.userAgent")
            log("AGENT",ua)
            ensure("Safari/" in ua and (("iPhone" in ua) if ios else "Macintosh" in ua),"wrong browser")
            for item in ("cueChoice","cueText"):
                try:
                    browser.post("/url",{"url":url+item})
                    wait(lambda:browser.js("!!window.ready"))
                    time.sleep(0.8)
                    row=browser.js("window.cueSnap()")
                    log("CUE",row)
                    ensure(item==row["kind"] and "Macintosh" in row["ua"],"Mac")
                    verify_cue(row)
                except Exception as problem:
                    log("CUE_FAILURE",[item,str(problem)[:260]])
                    failures.append([browser.platform,item])
            for case in ("phrase","map","mapCut","main","mapType"):
                try:
                    browser.run_case(case)
                except Exception as problem:
                    log("FAIL",[browser.platform,case,str(problem)[:500]])
                    failures.append([browser.platform,case])
                    try:
                        log("AT_FAILURE",browser.js("window.snap?.()||String(window.result?.errors)"))
                    except Exception as err:
                        log("SNAPSHOT",str(err)[:160])
        except Exception as problem:
            log("SESSION_ERROR",[ios,str(problem)[:700]])
            failures.append(["session",ios])
        finally:
            if browser:
                browser.close()
    log("UNVERIFIED",failures)
    if failures:
        raise SystemExit(1)

if __name__=="__main__":
    ensure(not ready(),"port already in use")
    child=subprocess.Popen(["/usr/bin/safaridriver","-p",str(port)])
    try:
        wait(ready,12)
        run()
    finally:
        child.terminate()
        child.wait(8)
        server.shutdown()
