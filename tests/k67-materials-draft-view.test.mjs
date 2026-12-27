import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

const source=readFileSync(new URL('../reading-skills67/prototype.js',import.meta.url),'utf8');
const part=(start,end)=>{
 const a=source.indexOf(start),b=source.indexOf(end,a+1);assert(a>=0&&b>a);
 return source.slice(a,b);
};
const code=part('const escapeHtml =','const e = escapeHtml;')+'const e=escapeHtml;\n'
  +part('function otherLocalDrafts(){','function adaptDraftCopies(')+'\nreadLocalDrafts();';
function read(value,copy,content,dom,options={}){
 let shown=null,reads=0;
 const state={...value,status:'draft',...options.state};
 const serverClient={state:{accessRevoked:options.revoked},draftCopies(){reads++;return copy?[copy]:[];}};
 const ctx={state,serverMode:!options.offline,teacher:!!options.teacher,serverClient,content,
  document:{...dom,body:{hasAttribute:k=>k==='data-receipt-tabs'&&!options.other}},
  showModal:(...args)=>shown=args,reviewTargetLabel:t=>t.question,
  process:{env:{__STRYKER_ACTIVE_MUTANT__:process.env.__STRYKER_ACTIVE_MUTANT__}}};
 vm.runInNewContext(code,ctx);
 if(options.blocked)assert.equal(reads,0);
 return shown;
}
function run(key){
 const body={answers:{choice:'A',text:'a'},flags:[],annotations:[],notes:''},peer=structuredClone(body);
 const content={targets:[{id:'choice',label:'Câu 9 · Người được nhắc đến'},{id:'text',label:'Câu 9 · Cô đọng'}],questions:[{number:9},{number:10}]};
 const options=[{value:'A',textContent:'A — An'},{value:'B',textContent:'B — Bình'}];
 const dom={querySelectorAll:s=>s==='select[data-target]'?[{dataset:{target:'choice'},options}]:[]};
 const annotation={rootKey:'hidden:paragraph_key',start:41,end:55,questionRef:'9',quote:'wording to note',kind:'note',note:'chú thích'};
 const actions={
   choice:()=>peer.answers.choice='B',
   missing:()=>peer.answers.choice='internal_key',
   clear:()=>peer.answers.choice='',
   text:()=>peer.answers.text='câu trả lời',
   quote:()=>peer.answers.text='Tiếng Việt <img onerror="x">',
   note:()=>peer.notes='suy nghĩ',
   flag:()=>peer.flags.push(9),
   unflag:()=>body.flags.push(10),
   inline:()=>peer.annotations.push(annotation),
   highlight:()=>peer.annotations.push({...annotation,kind:'highlight',note:''}),
   changed:()=>{body.annotations.push({...annotation,note:'trước'});peer.annotations.push(annotation)},
   reorder:()=>{body.flags.push(10,9);peer.flags.push(9,10);},
   empty:()=>{},
 };
 actions[key]();
 const snapshot=structuredClone([body,peer]), result=read(body,peer,content,dom);
 assert.deepEqual([body,peer],snapshot);assert.equal(result[0],'Nháp khác trên thiết bị');assert(result[2].includes('Quay lại'));
 const text=result[1];assert(!/undefined|hidden:|data-action=|<script|<img/.test(text));
 if(key==='choice')return text.includes('B — Bình')&&text.includes('chọn lại')&&!text.includes('dán');
 if(key==='missing')return text.includes('không còn')&&!text.includes('internal_key');
 if(key==='clear')return text.includes('Chưa chọn')&&!text.includes('dán');
 if(key==='text')return text.includes('câu trả lời')&&text.includes('dán');
 if(key==='quote')return text.includes('&lt;img');
 if(key==='note')return text.includes('Ghi chú chung')&&text.includes('suy nghĩ');
 if(key==='flag'||key==='unflag')return text.includes('Câu '+(key==='flag'?9:10))&&text.includes('bấm cờ')&&!text.includes('dán');
 if(key==='highlight')return text.includes('Tô sáng')&&text.includes('wording to note')&&!text.includes('dán');
 if(key==='inline'||key==='changed')return text.includes('Câu 9')&&text.includes('>chú thích<')&&text.includes('wording to note');
 return !text.includes('local-draft-line');
}

for(const key of ['choice','missing','clear','text','quote','note','flag','unflag','inline','highlight','changed','reorder','empty']){
 test('Nháp khác trên thiết bị · '+key,()=>assert.equal(run(key),true));
}
test('Không mở khi không có nháp khác',()=>assert.equal(read({},null,{},{}),null));
for(const [name,option] of Object.entries({teacher:{teacher:true},revoked:{revoked:true},archived:{state:{archived:true}},result:{state:{status:'review'}},offline:{offline:true},other:{other:true}})){
 test('Không lấy nháp riêng khi '+name,()=>assert.equal(read({},{},{},{},{...option,blocked:true}),null));
}
