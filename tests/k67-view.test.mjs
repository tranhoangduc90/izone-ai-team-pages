import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
const source=file=>readFileSync(new URL('../'+file,import.meta.url),'utf8');
const gloss=source('reading-practice/k67.mjs');
const {glossSpans}=await import('data:text/javascript;base64,'+Buffer.from(gloss).toString('base64'));
const excerpt='One leaf near the lake.';
const item={word:'leaf',at:4,excerpt};
test('Only the approved span in context',()=>{
 assert.deepEqual(glossSpans('leaf  '+excerpt,[item]),[{a:item,lo:9,hi:13}]);
 assert.deepEqual(glossSpans('leaf and lake',[item]),[]);
 assert.deepEqual(glossSpans(excerpt+excerpt,[item]),[]);
 assert.deepEqual(glossSpans(excerpt,[item,{...item}]),[]);
 assert.deepEqual(glossSpans(excerpt,[item,{...item,word:'leaf near'}]),[]);
 assert.deepEqual(glossSpans(excerpt,[item,{...item,word:'One ',at:0}]).map(h=>h.lo),[4,0]);
 assert.deepEqual(glossSpans(excerpt,[item,{...item,word:' near',at:8}]).map(h=>h.lo),[4,8]);
});
test('Normalized quotes, case and whitespace keep half-open offsets',()=>{
 assert.deepEqual(glossSpans('"leaf" near the lake.',[{word:'“leaf”',excerpt:'“leaf” near the lake.',at:0}]).map(h=>[h.lo,h.hi]),[[0,6]]);
 const a={excerpt:'“A  leaf’s edge”',at:4,word:"LEAF'S"};
 assert.deepEqual(glossSpans('"A\n\tleaf\'s edge"',[a]),[{a,lo:3,hi:9}]);
 assert.deepEqual(glossSpans(excerpt,[{...item,at:0,word:'one'}]).map(h=>h.lo),[0]);
});
test('Out-of-scope or malformed entries fail closed',()=>{
 assert.deepEqual(glossSpans('leaf',[{at:1,word:'leaf',excerpt:'Xleaf'}]),[]);
 assert.deepEqual(glossSpans(excerpt,[{...item,at:-1,word:'.'}]),[]);
 for(const a of [{at:-1,word:'One'},{at:4.1},{at:'4'},{at:5},{at:3},{word:'lava'},{word:''},{excerpt:'One lea'},{excerpt:'One '},{excerpt:'One leaf in the forest.'}]){
  assert.deepEqual(glossSpans(excerpt,[{...item,...a}]),[]);
 }
 assert.deepEqual(glossSpans(excerpt,[{...item,word:'lake.',at:18}]).map(h=>h.hi),[23]);
});
for(const skill of ['reading','listening']){
 const js=source(skill+'-practice/app.js');
 const first=js.indexOf('function login(){'),last=js.indexOf('\n}',first)+2;
 const draw=(count,multi,route=false)=>{
  const app={};
  const lesson={title:'Unit 16 · Full '+(skill==='reading'?'Reading':'Listening'),lesson:16,authored:true,groups:[{label:'SCOPE-MARKER'}]};
  if(multi)lesson[skill==='reading'?'passages':'parts']=multi==='single'?[{}]:[{},{}];
  const data={app,LESSON:multi===null?null:lesson,CODE:'fake',routeCode:route?'fake':'other',total:()=>count,personalEntry:false,sharedEntry:true,CLASSES:[],STUDENTS:[],selectedClassId:'',FULL_TIME:3600000,REVIEW_TIME:120000,AuthoredUI:{groupDisplayLabel:g=>g.label},escape:String};
  new Function(...Object.keys(data),js.slice(first,last)+'\nlogin()')(...Object.values(data));
  return app.innerHTML;
 };
 test(skill+' hides unassigned volume and group labels at entry',()=>{
  const ui=draw(40,true);
  assert.match(ui,/Chọn tên để xem số câu và thời gian/);
  assert.match(ui,/Unit 16<\/h1>/);
  assert.doesNotMatch(ui,/40 câu|60 phút|2 phút|Full |SCOPE-MARKER/);
  assert.match(ui,/id="login-submit" disabled/);
 });
 test(skill+' single section keeps the ordinary instructions',()=>{
  const ui=draw(10,false);
  assert.match(draw(10,'single'),/10 câu/);
  if(skill==='listening')assert.match(draw(10,null),/Science experiment for Year 12 students/);
  assert.match(ui,/10 câu/);
  assert.match(ui,/SCOPE-MARKER/);
  assert.doesNotMatch(ui,/Chọn tên để xem số câu/);
 });
 if(skill==='listening')test('Route, part metadata and length are independently sufficient',()=>{
  for(const ui of [draw(10,false,true),draw(10,true),draw(11,false)]){
   assert.match(ui,/Chọn tên để xem số câu và thời gian/);
   assert.doesNotMatch(ui,/10 câu|11 câu|2 phút|Full |SCOPE-MARKER/);
  }
 });
 const prep=source(skill+'-practice/authored-ui.js');
 const ranges=source('shared/practice-ranges.mjs');
 const inlined=prep.replace('../shared/practice-ranges.mjs?v=2612a','data:text/javascript;base64,'+Buffer.from(ranges).toString('base64'));
 const {prepHtml}=await import('data:text/javascript;base64,'+Buffer.from(inlined).toString('base64'));
 test(skill+' link only leads to an available start button',()=>{
  const btn=(s,k)=>'['+k+']'+s;
  for(const n of [10,14,15,26,40]){
   const lesson={questionIds:Array.from({length:n},(_,i)=>i+1),totalMs:3600000,audioMs:600000,reviewMs:120000,groups:[]};
   for(const a of [null,{status:'submitted',no:1,finalScore:0}]){
    const html=prepHtml(lesson,a,skill,btn,btn);
    assert.equal(html.includes('[find-start]Cuộn đến nút bắt đầu ↓'),n>14&&!a);
    assert.equal(html.includes('[find-start]'),n>14&&!a);
    assert.equal(html.includes('[begin]'),!a);
    assert.equal(html.includes('[show-result]'),!!a);
   }
  }
 });
}
