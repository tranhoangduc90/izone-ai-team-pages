"""Synthetic exercise. No accounts, real links, submissions or external API calls."""
import hashlib
import http.client
import json,pathlib,subprocess,threading,time,re
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlsplit

def log(name, data):
    print(name, json.dumps(data, ensure_ascii=False, separators=(",", ":")), flush=True)

def sha(b):
    return hashlib.sha256(b).hexdigest()
assets={
  "reading-skills67/prototype.js": "a71459634669ca5e29a857bf32d3e3f96796d5893df3464ef2174c20ace47e00",
  "reading-practice/styles.css": "693ad67f4fad0fcb1471054e88589dd389a8736f4827b33e01b7816dadd5c1da",
  "reading-practice/term-style/computer-based.css": "8882dc4dfa815f023a406bebb06d67128500d9b6d17d799335c014b612f23fde",
  "reading-practice/explanation-dialog.css": "667b8f5866cba7918f10b9049947a76a459bd78ff13e70cf22b40187978ecaa1",
  "reading-skills67/prototype.css": "045bb524d557ec42db50d5d6849c74e63e3fb2b5ba324cacf15822d8153c921b",
  "reading-skills67/materials-beyond-concrete/teacher-login.css": "4efbc31a011b3720c4f1ae7f094dc9ee7088c944c527226eac3d079d0c82e257",
  "reading-skills67/repair-experience.css": "0138d16aaac48334a47cd149143f17a369f34435052b11a46494e84c9e1e5188",
  "shared/master170/theme.css": "e494624c7588c11d0c6fb9fbf7de691893ae0c7039a13908f7c6e24bcc83f9ca",
  "shared/master170/materials.css": "ba9f9495e2e26c175f69cea7b1db1bbff8ad66339c4d474b6c181e2b6d39b6fe",
  "reading-skills67/repair-workspace.css": "e774e6eeeb45ce52a6109710798054b18cb11f0009b5b205ff1648fff0f9cea3",
  "reading-skills67/headings.css": "264cfb3a2cc9df0dc5e872e41c1055c5c1a35c97a1952491049b1d08a9b5834a",
  "shared/master170/assessment-v1.1.css": "9a5eaebb5960eb283bfa1bd20249ea45f18c9751cfa27e99db2cebf25e87241d",
  "reading-skills67/concise-homework.css": "8f18c038fa7ea5a016469354fad84e345c14f7ceb8cb07dc81ea4ca9c4c15406",
  "shared/master170/workspace-space.css": "a769c4c791abf97d9ae817f70d38a317bdd1e6827dd59bfe737f1132969e45f3",
  "reading-skills67/the-desolenator/next/demo.css": "23b7ed2882c598823a1924a7af132adefbf0e0fd762bccd637324b9474ed185f",
  "reading-skills67/reading-workspace.css": "92a11e1de7dfb1e75b3dc975e734fa4b79b5f581d1e33cb312419e43074cec32",
  "reading-skills67/grading-dialog.css": "81c40c474c16233e1fac564489c1406e28bb3dd6133987e5faca1082f9dafd0e",
  "reading-skills67/practice-chain.css": "928d1062b473b2534d7c1478fb2ef48bb21bbf6f25c9b163f692a6705463fba7",
  "reading-skills67/compression-coach.css": "4566c022132c6905ab92c698e6d4518cf80751841cd43939848a3280e1a328b8",
  "reading-skills67/the-desolenator/next/index.html": "dc370b875216f1af171a141c36eda99ee0e4efda29347a0bc2c4e3f4a845212a",
  "reading-skills67/the-desolenator/next/demo.js": "1d60175ef950dce58cea91445f33676f46c75cbf56496519fb55f9c3730ee155",
  "reading-skills67/practice-chain.js": "6d67abfcd73ab1a015d3086f4a5ab69fe33125a5eaeed43bc4f921f4ac2cb6ee",
  "shared/learner-field-view.js": "c58d30541d23dffbc97ebaad4223598b2ada199fdd382fe6621783eb7a7a073a"
}
demo="reading-skills67/the-desolenator/next/"
def asset(n):
    b=pathlib.Path(n).read_bytes()
    if sha(b)!=assets[n]:raise AssertionError(n)
    return b.decode()
sources={n:asset(n) for n in assets}
doc=sources[demo+"index.html"]
code=sources[demo+"demo.js"]
bind=code[code.index('  // This native frame'):code.index('  const practiceHelp')].strip()
assert sha(bind.encode())=="3ad67ea5baec45e203a88d5ea6893a582d1690473366fa3bc2c9f6e6dc4da00c"
rule=".share-practice .chat-steps .rows a.practice-open{display:flex;align-items:center;width:fit-content;max-width:100%;min-height:44px;margin:0 0 6px}"
assert doc.count(rule)==1
assert doc.count('demo.js?reopen=1')==1
assert doc.count('practice-chain.js?')==1
style=""
for n,src in sources.items():
    if not n.endswith(".css"):continue
    if n==demo+"demo.css":style+=rule+"\n"
    style+=src+"\n"
assert "</style" not in style.lower()
for n in ("reading-skills67/practice-chain.js","shared/learner-field-view.js"):
    assert "</script" not in sources[n].lower()
log("PIN",{"ui":"bb4b18a13a895cd8dff2c0153e4a397d40ceddd7","assets":len(sources),"controller":sha(bind.encode()),"styles":sum(k.endswith(".css") for k in assets)})
probe=threading.Event()
phone=[]
bodytag=re.search(r"<body .*?>",doc).group(0)
body=bodytag+"""<main id="app" aria-busy="false"><section class="share-practice" aria-labelledby="practice-title">
<div><h2 id="practice-title">Bài luyện thử</h2></div>
<a class="primary practice-open" href="#test" target="_blank" rel="noopener">Mở bài luyện ↗</a>
<label for="practice-share">Link chia sẻ hội thoại</label>
<div class="share-practice-input">
<input id="practice-share" type="url" inputmode="url" autocomplete="off">
<button type="button" class="secondary" id="practice-check">Kiểm tra link</button>
</div>
<p id="practice-status" role="status" aria-live="polite"></p></section></main>"""
lesson_view=re.search(r"document\.body\.dataset\.demoView = 'lesson';",code).group(0)
assert "body:not([data-demo-view=\"lesson\"]) #app > :not(#demo-entry)" in style
proto=sources["reading-skills67/prototype.js"]
control=proto[proto.index("function receiptControl(message)"):proto.index("async function checkGradeReceipt(")]
assert "</script" not in control.lower()
script="""(async function(){
 const backend={native:true};
 """+lesson_view+"""
 const practice=document.querySelector('.share-practice');
 const practiceOpen=practice.querySelector('a');
 const target=practiceOpen.href;
 const input=document.querySelector('#practice-share'),check=document.querySelector('#practice-check');
 window.clicked=0;
 practiceOpen.addEventListener('click',e=>{e.preventDefault();window.clicked++});
 """+bind+"""
 const draft={version:1,saved:0,links:['https://chatgpt.com/share/00000000-0000-4000-8000-000000000001']};
 const requests=[];
 const request=async message=>{
   requests.push(message.draftAction);
   if(message.draftAction!=='read')throw Error('unexpected write');
   return {draft:{...draft,links:[...draft.links]}}
 };
 const settle=()=>new Promise(done=>setTimeout(done,330));
 const render=()=>window.mountPracticeChain({input,open:practiceOpen,check,request,active:()=>true});
 const current=()=>practice.querySelector('.chat-steps > section:not([hidden]) .rows:not([hidden]) input[type=url]');
 function sample(){
  const a=practiceOpen,field=current();
  const rc=a.getBoundingClientRect(),ri=field.getBoundingClientRect();
  const hit=(el,b)=>el.contains(document.elementFromPoint(b.x+b.width/2,b.y+b.height/2));
  return {w:innerWidth,h:innerHeight,s:Math.round(scrollY),count:practice.querySelectorAll('.practice-open').length,
    shown:field.offsetWidth>0&&a.offsetWidth>0,connected:a.isConnected,direct:field.previousElementSibling===a,target:a.href===target,
    label:a.textContent==='Mở lại bài luyện ↗',value:field.value===draft.links[0],
    hit:hit(a,rc)&&hit(field,ri),gap:ri.top-rc.bottom,button:rc.height,
    fit:Math.min(rc.top,ri.top)>=0&&Math.max(rc.bottom,ri.bottom)<=innerHeight+1&&Math.min(rc.left,ri.left)>=-1&&Math.max(rc.right,ri.right)<=innerWidth+1,
    wide:document.documentElement.scrollWidth-innerWidth}
 }
 window.sample=sample;
 const observe=async()=>{
   const first=sample();
   if(!first.fit||!first.hit){current().scrollIntoView({block:'center'});await settle()}
   return [first,sample()]
 };
 const send=async data=>{
   if(location.search==='?probe'&&navigator.userAgent.includes('iPhone')){
    await fetch('/measured',{method:'POST',body:JSON.stringify({ua:navigator.userAgent,...data})});
   }
 };
 try{
  await render();await settle();
  const first=await observe();
  current().focus();await settle();
  const kept=document.activeElement===current()&&current().value===draft.links[0];
  current().blur();
  restorePracticeOpen();input.chain.stop();await settle();
  const restored=practiceOpen.isConnected&&openHome.nextSibling===practiceOpen;
  await render();await settle();
  const second=await observe();
  function receiptProbe(){
    const modal=document.createElement('dialog');
    document.body.append(modal);
    const e=value=>{const el=document.createElement('span');el.textContent=value;return el.innerHTML};
    let pending=true;
    const state={status:'draft'},teacher=false,serverClient={peerReceived:()=>!pending};
    const receiptPending=()=>pending,draftGuidance=()=>null;
    const button=document.createElement('button');
    button.id='grade-button';document.body.append(button);
    const completed=()=>20,updateProgressLabel=()=>{};
    function showModal(title,body,actions){
      modal.innerHTML='<h2 id="modal-title">'+title+'</h2>'+body+actions;
      modal.showModal();
    }
    """+control+"""
    receiptControl('Checking');
    const close=modal.querySelector('[data-close-modal]');
    close.focus();pending=false;receiptControl();
    const ok=modal.open&&document.activeElement===close&&modal.querySelector('h2').textContent==='Đã nhận bài'&&
      modal.querySelector('p').textContent.includes('Xem Lịch sử')&&button.textContent==='Xem Lịch sử';
    modal.close();modal.remove();button.remove();
    return ok;
  }
  window.done={first,second,restored,kept,requests,receipt:receiptProbe()};
  await send(window.done);
 }catch(e){window.done={error:String(e).slice(0,135)};await send(window.done)}
})();"""
class Static(BaseHTTPRequestHandler):
    def log_message(self,*args):pass
    def emit(self,typ,b):
        self.send_response(200)
        self.send_header('Content-Type',typ+'; charset=utf-8')
        self.send_header('Content-Security-Policy',"default-src 'none'; style-src 'unsafe-inline'; script-src 'self' 'unsafe-inline'; connect-src 'self'")
        self.send_header('Cache-Control','no-store')
        self.send_header('Content-Length',str(len(b)))
        self.end_headers()
        self.wfile.write(b)
    def do_GET(self):
        if self.path in ('/reading-skills67/practice-chain.js','/shared/learner-field-view.js'):
            return self.emit('text/javascript',sources[self.path[1:]].encode())
        if self.path not in ("/?mac","/?probe"):return self.send_error(404)
        head='<!doctype html><html lang="vi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'
        markup=head+"<style>"+style+"</style></head>"+body
        markup+='<script src="/shared/learner-field-view.js"></script><script src="/reading-skills67/practice-chain.js"></script><script>'+script+'</script>'
        self.emit("text/html",(markup+"</body></html>").encode())
    def do_POST(self):
        n=int(self.headers.get('Content-Length','0'))
        if self.path!='/measured' or n>4096 or n<=0:return self.send_error(400)
        phone.append(json.loads(self.rfile.read(n)))
        self.emit('text/plain',b'ok')
        probe.set()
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
    def close(self):
        wire("DELETE",self.base)

def ready():
    try:
        return wire("GET","/status") is not None
    except (OSError,ValueError,RuntimeError):
        return False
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
def verify(d):
    ensure(d.get("receipt"),"receipt updated with focus retained")
    ensure(d.get("error") is None and d["requests"]==["read","read"],"reads")
    ensure(d["restored"] and d["kept"],"position and value on re-entry")
    for stage in ("first","second"):
        for s in d[stage]:
            ensure(s["count"]==1 and all(s[k]for k in ("connected","direct","target","label","value","shown")),"same anchor")
            ensure(s["wide"]<=1 and s["button"]>=43.9 and 5.5<=s["gap"]<=6.5,"geometry")
        ensure(d[stage][-1]["fit"]and d[stage][-1]["hit"],"hit targets")
def run():
    browser=Driver(False)
    desktop=[]
    try:
        for w in (1366,870):
            browser.post("/window/rect",{"width":w,"height":820,"x":0,"y":0})
            browser.post("/url",{"url":url+"mac"})
            s=wait(lambda:browser.js("window.done || null"),14)
            log("MAC_REOPEN",s)
            verify(s)
            browser.post(browser.element("document.querySelector('.practice-open')")+"/click",{})
            ensure(browser.js("window.clicked")==1,"original click handler")
            desktop.append(s["second"][1]["w"])
    finally:browser.close()
    ensure(len(set(desktop))==2,"two desktop sizes")
    log("MAC_CLICKS",desktop)
    warm_iphone()
    ensure(probe.is_set(),"phone unloaded")
    data=phone[0]
    log("PHONE_REOPEN",data)
    ensure("iPhone" in data["ua"] and "Safari/" in data["ua"],"iPhone Safari")
    verify(data)
    ensure(320<=data["second"][1]["w"]<=450,"phone width")
    log("REOPEN_RESULT",{"macClicks":len(desktop),"iosStates":2,"assets":len(sources)})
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
