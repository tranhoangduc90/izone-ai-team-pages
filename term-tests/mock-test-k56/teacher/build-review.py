# Create a sibling trial entry point. Leave the existing teacher and student paths unchanged.
from pathlib import Path
from hashlib import sha256
p=Path(__file__).parent
def get(name,sha):
    data=(p/name).read_bytes()
    if sha256(data).hexdigest()!=sha:raise ValueError(name)
    return data.decode()
def sub(text,a,b):
    if text.count(a)!=1:raise ValueError(a)
    return text.replace(a,b)
app=get('app.mjs','a2459e5944084c864333bc598a14e7271b603f899d7bcf92af84c4c821cb6a42')
html=get('index.html','0e178e2a0c82ee5b45998e41427e9f3b0bc77cf8a2ce6217a4bd2c52a816ebb4')
app=sub(app,"import { renderResult } from '../result.mjs';","""import { renderResult } from '../result-writing-e1.mjs';
import { mountReview } from './review-panel.mjs';""")
app=app.replace("  $('result').hidden = true;", "  $('result').hidden = true;\n  $('first-review').replaceChildren();")
app=sub(app,'  renderResult(result);',"""  if(result.classId!==classId||result.studentId!==student.id||result.id!==student.attemptId)
    throw Error('Kết quả chưa khớp với học viên đang chọn. Hãy tải lại danh sách.');
  renderResult(result);
  const active=()=>current===detailRevision&&$('teacher-class').value===classId&&!!token;
  const refresh=async()=>{
    if(!active())return;
    const list=await request('roster?'+new URLSearchParams({classId}));
    if(!active())return;
    const next=list.find(x=>x.id===student.id && x.attemptId===student.attemptId);
    if(!next){status('Lượt thi đã thay đổi. Hãy tải lại danh sách.');return}
    const ticket=revision+1;
    await loadClass(list);
    if(ticket===revision && token && $('teacher-class').value===classId)await readDetail(next,classId);
  };
  mountReview($('first-review'),result,request,active,refresh);""")
app=sub(app,'async function loadClass() {','async function loadClass(verifiedRows) {')
app=sub(app,"  const students = await request('roster?'","  const students = verifiedRows ?? await request('roster?'")
html=sub(html,'<script type="module" src="./app.mjs?v=2"></script>',"""<link rel="stylesheet" href="./review.css">
  <script type="module" src="./app-writing-review.mjs"></script>""")
html=sub(html,'<p id="result-meta"></p>','<p id="result-meta"></p><div id="first-review"></div>')
for name,text in [('app-writing-review.mjs',app),('writing-review.html',html)]:
    with (p/name).open('x') as out:out.write(text)
