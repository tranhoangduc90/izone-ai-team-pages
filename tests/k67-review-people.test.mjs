import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const source=readFileSync(new URL('../reading-skills67/prototype.js',import.meta.url),'utf8');
const start=source.indexOf('function reviewTargetLabel('),end=source.indexOf('function grade(){',start);
assert.ok(start>=0&&end>start);
const block=source.slice(start,end);
const kinds=['paragraph_location','compressed_statement','matching_sentence'];
function fixture(many='R'){
 const people=['T','R','K','P'].map((id,n)=>({id,analyses:Array.from({length:id===many?2:1},(_,index)=>({index,targets:Object.fromEntries(kinds.map((k,ki)=>[k,'field'+[n,ki,index].join('_')]))}))}));
 const targets=[];
 for(const kind of ['answer','compressed_level_1'])for(let q=9;q<=13;q++)targets.push({id:kind+q,kind,question:q,label:'label-'+kind+q});
 for(const p of people)for(const a of p.analyses)for(const kind of kinds)targets.push({id:a.targets[kind],kind,person:p.id,analysis:a.index,label:'label-'+a.targets[kind]});
 return {type:'matching_people',people,targets};
}
function mount(content,flags=[]){
 const ctx={serverMode:true,localDemo:false,homeworkDemo:false,window:{},document:{body:{hasAttribute:k=>k==='data-receipt-tabs'&&content.type==='matching_people'},querySelector:()=>null},content,teacher:false,state:{status:'draft',flags},serverClient:{},
  e:x=>String(x??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;'),
  headings:()=>false,lessonRenderer:()=>({reviewGroups:['answer','compressed_level_1',...kinds].map(v=>[v,v])}),
  completed:()=>0,totalTargets:()=>25,filled:()=>false,receiptPending:()=>false,minimumRequired:()=>20,writable:()=>true,
  showModal:(_,s,footer)=>{ctx.html=s;ctx.actions=footer}};
 vm.runInNewContext(block,ctx);
 return ctx;
}
for(const many of ['R','P'])test('All 25 review buttons keep the field identity and reading order, double statement '+many,()=>{
 const c=fixture(many),ctx=mount(c,[10]);
 const before=JSON.stringify(c);ctx.review();
 const actual=[...ctx.html.matchAll(/<button data-jump-field="([^"]+)" class="([^"]*)" data-status="[^"]+" aria-label="([^"]+)">([^<]*)<\/button>/g)];
 assert.equal(actual.length,25);
 const people=many==='R'?['T','R1','R2','K','P']:['T','R','K','P1','P2'];
 const nums=['9','10','11','12','13'];
 assert.deepEqual(actual.map(row=>row[4]),[...nums,...nums,...people,...people,...people]);
 assert.equal(new Set(actual.map(row=>row[1])).size,25);
 for(const [,id,cls,aria,label] of actual){
  const t=c.targets.find(x=>x.id===id);
  assert.equal(aria,t.label);
  assert.equal(cls.includes('flagged'),t.question===10);
  if(t.person)assert.equal(label,t.person+(t.person===many?t.analysis+1:''));
  else assert.equal(label,String(t.question));
 }
 ctx.state.answers=Object.fromEntries(c.targets.map(x=>[x.id,'another answer']));
 const old=ctx.html;ctx.review();assert.equal(ctx.html,old);assert.equal(JSON.stringify(c),before);
 assert(!ctx.html.includes('undefined'));assert.equal(ctx.actions,'<button class="primary" data-action="grade">Nộp bài</button>');
});
test('Review preserves paragraph identifiers, numbers, and does not guess a speaker',()=>{
 for(const type of ['matching_people','headings','sentence_completion','green-roofs','tfng','matching_information']){
  const c=fixture();c.type=type;const ctx=mount(c);
  assert.equal(ctx.reviewTargetLabel({paragraph:'H',question:1}),'H');
  assert.equal(ctx.reviewTargetLabel({question:9}),9);
  if(type!=='matching_people')assert.equal(ctx.reviewTargetLabel(c.targets[10]),undefined);
 }
 const c=fixture(),ctx=mount(c);
 const bad={...c.targets[10],id:'orphan',label:'unknown <slot>'};
 assert.equal(ctx.reviewTargetLabel(bad),bad.label);
 c.targets.push(bad);ctx.review();assert(ctx.html.includes('>unknown &lt;slot&gt;</button>'));
});
test('Changing the question list and reading other tabs never changes review identities',()=>{
 const c=fixture(),ctx=mount(c);c.targets.reverse();ctx.receiptPending=()=>true;ctx.review();
 assert.match(ctx.actions,/Kiểm tra biên nhận/);
 const choices=ctx.html.slice(ctx.html.indexOf('review-groups'));
 ctx.receiptPending=()=>false;ctx.serverClient.peerReceived=()=>true;ctx.review();
 assert.equal(ctx.html.slice(ctx.html.indexOf('review-groups')),choices);
 assert.match(ctx.actions,/Xem Lịch sử/);
});
