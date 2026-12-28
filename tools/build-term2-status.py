"""Generate immutable Term 2 CBT entries from pinned Pages or isolated demo inputs."""
from pathlib import Path
import hashlib, json, re, sys

demo = len(sys.argv)>1 and sys.argv[1]=='demo'
d=Path('term-tests/term-test-2-computer-based')
old=('student-cache-v2-preview-verified-v1-confirmed-departure-v1-listening-recovery-v1-durable-journal-v1-resume-ready-v1-online-media-v1-term2-cbt-demo-cloud-20261202-v1-listening-images-v2' if demo else 'preview-recovery-v3-jr1-player1-review24-draft1-receipt1-end80')
new='term2-status-20261228-'+('demo' if demo else 'end80')
def read(name): return (d/name).read_text(encoding='utf8')
def sha(text): return hashlib.sha256(text.encode()).hexdigest()
def once(text,before,after):
    assert text.count(before)==1, before
    return text.replace(before,after)
entry=read('index-'+old+'.html')
if not demo: assert read('index.html') in (entry,read('index-'+new+'.html') if (d/('index-'+new+'.html')).exists() else entry)
bootname=re.search(r'src="(bootstrap-term2[^"?]+)',entry)[1]
boot=read(bootname)
appname=re.search(r"(\.\./shared/app-term2[^?']+?\.js)",boot)[1]
journeyname=re.search(r"(\.\./mini-test-lesson-5-computer-based/journey-term2[^?']+?\.mjs)",boot)[1]
worker='offline-worker-'+old+'.js'
workerdata=read(worker)
manifest=read('offline-assets-'+old+'.mjs')
pins=json.JSONDecoder().raw_decode(manifest.split('ASSET_HASHES',1)[1].split('=',1)[1].lstrip())[0]
for name in (bootname,appname,journeyname,worker,'index-'+old+'.html'):
    expected = 'c18e5011cf1b9e7e33e9e53247c1cf31f5efbf520ace4a5d23a56fa470da7807' if demo and name==worker else pins[name]
    assert sha(read(name))==expected,name
app=read(appname)
helpers="""  function usesFinalReceipt(path, method) {
    return method === 'POST' && [
      '/api/term-tests/result',
      '/api/term-tests/result/review',
      '/api/term-tests/result/explanations'
    ].includes(path);
  }

  function currentSectionDraft(owner, section, revision) {
    return owner === miniJourney && (section === 'listening' || section === 'reading')
      && owner.view().nextSection === section && !state[section+'Submitted']
      && revision === state.draftRevisions[section];
  }"""
print('helpers',sha(helpers))
save='  function saveSession() {'
app=once(app,save,helpers+'\n\n'+save)
app=once(app,"      const writing=miniJourney.view().nextSection==='writing';","""      const owner=miniJourney;
      const section=owner.view().nextSection;
      const draftRevision=state.draftRevisions[section];
      const writing=section==='writing';""")
marker="        if(saved&&writing&&revision===state.writingRevision&&!state.writingSubmitted)setWritingSaveStatus('Đã lưu nháp trên máy');"
app=once(app,marker,"""        if(saved && currentSectionDraft(owner, section, draftRevision)){
          setSectionSaveStatus(section,'Đã lưu nháp trên máy','saved');
        }
"""+marker)
a=app.index('        const token=miniJourney.resultToken();')
start=app.rindex('      if',app.index('  async function apiRequest('),a)
assert '/api/term-tests/result' in app[start:a] and len(app[start:a])<240
app=app[:start]+'      if (usesFinalReceipt(path, options.method)) {\n'+app[a:]
files={}
def add(name,text):
    files[name]=text
    return name
js=add('../shared/app-'+new+'.js',app)
css=add(new+'.css',"""/* Two-child choices have no A/B/C badge. Use the remaining columns for the label. */
.cbt-choice > input[type=radio] + span:last-child:not(.cbt-choice-letter) {
  grid-column: 2 / -1;
  min-width: 0;
}
""")
journey=add('../mini-test-lesson-5-computer-based/journey-'+new+'.mjs',read(journeyname).replace(worker,'offline-worker-'+new+'.js'))
bootstrap=add('bootstrap-'+new+'.js',boot.replace(appname,js).replace(journeyname,journey))
html=once(entry.replace(bootname,bootstrap),'</head>','  <link rel="stylesheet" href="'+css+'">\n  </head>')
add('index-'+new+'.html',html)
add('offline-worker-'+new+'.js',workerdata.replace(old,new))
# The student shell does not load the independently released teacher console.
if not demo:
    for separate in ('../teacher/app.js','../teacher/index.html'):
        pins.pop(separate)
for name,text in files.items(): pins[name]=sha(text)
def jsn(obj):return json.dumps(obj,sort_keys=True,separators=(',',':'),ensure_ascii=False)
build=sha(jsn(pins))
add('offline-assets-'+new+'.mjs','export const ASSETS='+jsn(sorted(pins))+';\nexport const ASSET_HASHES='+jsn(pins)+';\nexport const ASSET_BUILD_ID='+jsn(build)+';\n')
for name,text in files.items():
    path=d/name
    if path.exists(): assert read(name)==text, name
    else: path.write_text(text,encoding='utf8')
if not demo:(d/'index.html').write_text(html,encoding='utf8')
print(new,build,len(pins))
