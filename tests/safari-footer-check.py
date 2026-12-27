"""Synthetic footer for two reading exercises. Public styles and no accounts."""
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
  "reading-practice/styles.css": "693ad67f4fad0fcb1471054e88589dd389a8736f4827b33e01b7816dadd5c1da",
  "reading-practice/term-style/computer-based.css": "8882dc4dfa815f023a406bebb06d67128500d9b6d17d799335c014b612f23fde",
  "reading-practice/explanation-dialog.css": "667b8f5866cba7918f10b9049947a76a459bd78ff13e70cf22b40187978ecaa1",
  "reading-skills67/prototype.css": "045bb524d557ec42db50d5d6849c74e63e3fb2b5ba324cacf15822d8153c921b",
  "reading-skills67/materials-beyond-concrete/teacher-login.css": "4efbc31a011b3720c4f1ae7f094dc9ee7088c944c527226eac3d079d0c82e257",
  "reading-skills67/materials-beyond-concrete/materials-learning-support.css": "b6e596ea411a23943b7047c605feec01afbd61d31f92cf85deb359de511c606e",
  "reading-skills67/repair-experience.css": "0138d16aaac48334a47cd149143f17a369f34435052b11a46494e84c9e1e5188",
  "shared/master170/theme.css": "e494624c7588c11d0c6fb9fbf7de691893ae0c7039a13908f7c6e24bcc83f9ca",
  "shared/master170/materials.css": "ba9f9495e2e26c175f69cea7b1db1bbff8ad66339c4d474b6c181e2b6d39b6fe",
  "reading-skills67/repair-workspace.css": "e774e6eeeb45ce52a6109710798054b18cb11f0009b5b205ff1648fff0f9cea3",
  "shared/master170/assessment-v1.1.css": "9a5eaebb5960eb283bfa1bd20249ea45f18c9751cfa27e99db2cebf25e87241d",
  "reading-skills67/concise-homework.css": "8f18c038fa7ea5a016469354fad84e345c14f7ceb8cb07dc81ea4ca9c4c15406",
  "shared/master170/workspace-space.css": "a769c4c791abf97d9ae817f70d38a317bdd1e6827dd59bfe737f1132969e45f3",
  "reading-skills67/reading-space.css": "bd90cc384c5072abe3adbf6b0762f51aa537c81068eb6c81bb8c75df8992e373",
  "reading-skills67/people.css": "6a414df522e469c32e942a08bdb4f73ad66095b2c2bd02f979f377a10d5dd27a"
}
sheets={
  "8": [
    "reading-practice/styles.css",
    "reading-practice/term-style/computer-based.css",
    "reading-practice/explanation-dialog.css",
    "reading-skills67/prototype.css",
    "reading-skills67/materials-beyond-concrete/teacher-login.css",
    "reading-skills67/repair-experience.css",
    "shared/master170/theme.css",
    "shared/master170/materials.css",
    "reading-skills67/repair-workspace.css",
    "shared/master170/assessment-v1.1.css",
    "reading-skills67/people.css",
    "reading-skills67/concise-homework.css",
    "shared/master170/workspace-space.css",
    "reading-skills67/reading-space.css"
  ],
  "10": [
    "reading-practice/styles.css",
    "reading-practice/term-style/computer-based.css",
    "reading-practice/explanation-dialog.css",
    "reading-skills67/prototype.css",
    "reading-skills67/materials-beyond-concrete/teacher-login.css",
    "reading-skills67/materials-beyond-concrete/materials-learning-support.css",
    "reading-skills67/repair-experience.css",
    "shared/master170/theme.css",
    "shared/master170/materials.css",
    "reading-skills67/repair-workspace.css",
    "shared/master170/assessment-v1.1.css",
    "reading-skills67/concise-homework.css",
    "shared/master170/workspace-space.css",
    "reading-skills67/reading-space.css"
  ]
}
css={}
for file,key in assets.items():
    b=pathlib.Path(file).read_bytes()
    if sha(b)!=key:raise ValueError(file)
    css[file]=b.decode("utf-8")
log("STYLE_PROOF",[len(css),assets["reading-skills67/prototype.css"]])
body="<body data-receipt-tabs data-reading-space data-izone-design=\"master170@1.1\" data-izone-ui-profile=\"skill-homework\" data-izone-consumer=\"reading-homework\" data-m170-product=\"materials\" data-homework-layout=\"compact\" data-submit-progress class=\"reading-skills\"><main id=\"app\"><div class=\"study-grid\"></div><footer class=\"study-footer\"><div class=\"progress-area homework-submit-progress\"><div class=\"progress-label\" id=\"progress-label\">25/25 · Nháp #2 · Đã nhận #1 (lượt 1). Báo giáo viên đối chiếu. Kiểm tra nháp trước. Nếu đổi đáp án, bạn sẽ được hỏi trước khi nộp.</div><div class=\"progress-track\"><span id=\"progress-bar\"></span></div></div><div class=\"footer-status\"><button type=\"button\" aria-haspopup=\"dialog\" class=\"quiet\" data-local-drafts>Xem 1 nháp khác</button><span class=\"save-state\" id=\"save-state\" aria-live=\"polite\">Đã lưu máy chủ · 14:18</span></div><div class=\"footer-tools\"><div class=\"font-control\"><button class=\"quiet\" data-font=\"-10\" aria-label=\"Giảm cỡ chữ\">A−</button><span id=\"font-scale\">100%</span><button class=\"quiet\" data-font=\"10\" aria-label=\"Tăng cỡ chữ\">A+</button></div><button class=\"quiet notes-button\" data-action=\"notes\">Ghi chú</button><button class=\"quiet history-button\" data-action=\"history\">Lịch sử</button><button class=\"quiet\" data-action=\"review\">Rà soát</button><button class=\"primary\" id=\"grade-button\" data-action=\"grade\">Kiểm tra nháp</button></div></footer></main>"
script="\nconst check=()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done)));\nconst seen=n=>{\n const r=n.getBoundingClientRect();\n return r.width>0&&r.height>0\n};\nwindow.sample=()=>{\n const keys=[...document.querySelectorAll('#progress-label,#save-state,footer button')].filter(seen);\n const layout=keys.map(n=>n.getBoundingClientRect());\n const masked=keys.filter((n,i)=>{const b=layout[i];return !n.contains(document.elementFromPoint(b.x+b.width/2,b.y+b.height/2))});\n const clipped=keys.filter((n,i)=>{const b=layout[i];return b.left<-.5||b.right>innerWidth+.5||b.top<-.5||b.bottom>innerHeight+.5});\n const collisions=[];\n layout.forEach((a,i)=>layout.forEach((b,j)=>{\n  if(i<j&&Math.min(a.right,b.right)-Math.max(a.left,b.left)>1&&Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>1)collisions.push([i,j]);\n }));\n const b=document.querySelector('[data-local-drafts]').getBoundingClientRect();\n return {w:innerWidth,h:innerHeight,mask:masked.length,clip:clipped.length,buttons:keys.length,over:collisions,wide:document.documentElement.scrollWidth-innerWidth,box:[b.left,b.top,b.width,b.height].map(Math.round),scroll:scrollY}\n};\nwindow.addEventListener('load',async()=>{\n const local=document.querySelector('[data-local-drafts]');\n window.clicked=0;\n local.addEventListener('click',()=>window.clicked++);\n if(location.search!=='?probe')return;\n if(!navigator.userAgent.includes('iPhone'))return;\n const states=[];\n for(const id of ['8','10']){\n  const css=document.querySelector('#theme');\n  if(id==='10'){\n    css.textContent=await (await fetch('/10.css')).text();\n    document.querySelector('#progress-label').textContent=document.querySelector('#progress-label').textContent.replace('25/25','20/20')\n  }\n  await document.fonts.ready;await check();await check();states.push(sample());\n }\n await fetch('/measured',{method:'POST',body:JSON.stringify({ua:navigator.userAgent,states})})\n});"
probe=threading.Event()
phone=[]
def style(group):
    return "\n".join(css[file] for file in sheets[group])
class Static(BaseHTTPRequestHandler):
    def log_message(self,*args):pass
    def emit(self,typ,b):
        self.send_response(200)
        self.send_header('Content-Type',typ+'; charset=utf-8')
        self.send_header('Content-Security-Policy',"default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; connect-src 'self'")
        self.send_header('Cache-Control','no-store')
        self.send_header('Content-Length',str(len(b)))
        self.end_headers()
        self.wfile.write(b)
    def do_GET(self):
        if self.path=='/10.css':
            return self.emit('text/css',style('10').encode())
        if self.path not in ('/?8','/?10','/?probe'):return self.send_error(404)
        group='10' if self.path=='/?10' else '8'
        markup=body if group=='8' else body.replace('25/25','20/20')
        head='<!doctype html><html lang="vi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><style id="theme">'
        self.emit('text/html',(head+style(group)+'</style></head>'+markup+'<script>'+script+'</script></body></html>').encode())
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
def verify(s):
    ensure(s["buttons"]>=6 and s["box"][2]>1 and s["box"][3]>1,"footer control")
    ensure(not s["mask"] and not s["clip"] and not s["over"] and s["wide"]<=0 and not s["scroll"],"footer layout")
def run():
    browser=Driver(False)
    desktop=[]
    try:
        for group in ["8","10"]:
            browser.post("/url",{"url":url+group})
            wait(lambda:browser.js('document.readyState==="complete"&&typeof sample==="function"'))
            for i,width in enumerate([1024,830]):
                browser.post("/window/rect",{"width":width,"height":760,"x":0,"y":0})
                time.sleep(.48)
                s=browser.js("sample()")
                log("MAC_FOOTER",[group,s])
                ensure(800<s['w']<=1280,"desktop viewport")
                verify(s)
                browser.post(browser.element('document.querySelector("[data-local-drafts]")')+"/click",{})
                ensure(browser.js("window.clicked")==i+1,"button click")
                desktop.append(s['w'])
    finally:browser.close()
    ensure(len(set(desktop))==2,"two widths")
    warm_iphone()
    ensure(probe.is_set(),"phone unloaded")
    data=phone[0]
    log("PHONE_FOOTER",data)
    ensure("iPhone"in data["ua"]and "Safari/"in data["ua"]and len(data["states"])==2,"iPhone Safari")
    for s in data["states"]:
        ensure(320<=s["w"]<=430,"phone width")
        verify(s)
    log("FOOTER_RESULT",{"macClicks":len(desktop),"iosViews":len(data["states"])})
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
