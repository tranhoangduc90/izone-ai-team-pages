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

// Hai bản có thể do hai thẻ tạo cùng nội dung vào hai thời điểm khác nhau.
function visibleCase(change,opts={}){
 const a={
  answers:{first:'M',second:'B'},notes:'Bản ghi',flags:[9,10],
  annotations:[{id:'server',rootKey:'reading-questions-0',skill:'reading',start:31,end:37,
   quote:'cơ bản',questionRef:'9',kind:'note',note:'Nghĩa cần nhớ',createdAt:'2026-12-27T01:00:00Z',updatedAt:14}]
 };
 const b=structuredClone(a),m=b.annotations[0];change(a,b,m);
 const snapshot=structuredClone([a,b]);
 const serverClient={state:{status:'saved',...opts},draftCopies:()=>[b]};
 const state={...a,status:'draft'};
 const ctx={state,serverMode:true,teacher:false,serverClient,document:{body:{hasAttribute:k=>k==='data-receipt-tabs'}},
     process:{env:{__STRYKER_ACTIVE_MUTANT__:process.env.__STRYKER_ACTIVE_MUTANT__}}};
 const copies=vm.runInNewContext(part('function otherLocalDrafts(){','function readLocalDrafts(){')+'\notherLocalDrafts()',ctx);
 assert.deepEqual([a,b],snapshot);
 assert.deepEqual({...state},{...snapshot[0],status:'draft'});
 return copies.length;
}
const ignore={
 same:()=>{},
 noteId:(_a,_b,m)=>m.id='local',
 time:(_a,_b,m)=>{m.createdAt='2026-12-27T02:00:00Z';m.updatedAt=25},
 order:(_a,b)=>{b.answers={second:'B',first:'M'};b.annotations[0]=Object.fromEntries(Object.entries(b.annotations[0]).reverse())},
 flags:(_a,b)=>b.flags.reverse(),
 restored:(_a,b,m)=>{m.id='other';m.updatedAt=42;b.flags.reverse();b.answers={second:'B',first:'M'}},
};
const retain={
 option:(_a,b)=>b.answers.second='D', key:(_a,b)=>{delete b.answers.second;b.answers.third='B'},
 exactText:(_a,b)=>b.answers.first+=' ',notes:(_a,b)=>b.notes+='!',
 flag:(_a,b)=>b.flags[0]=11,unflag:(_a,b)=>b.flags.shift(),clear:(_a,b)=>b.annotations=[],
 note:(_a,_b,m)=>m.note+='!',repeatedWord:(_a,_b,m)=>{m.start+=15;m.end+=15},
 twoMarks:(_a,b,m)=>b.annotations.push({...m,id:'second',start:41,end:47}),
 section:(_a,_b,m)=>m.rootKey='reading-passage-0',reference:(_a,_b,m)=>m.questionRef='10',
 kind:(_a,_b,m)=>m.kind='highlight',start:(_a,_b,m)=>m.start--,end:(_a,_b,m)=>m.end++,
 quote:(_a,_b,m)=>m.quote+='?',unknown:(_a,_b,m)=>m.future='new',
 missing:(_a,_b,m)=>delete m.rootKey,
 invalidPosition:(a,_b,m)=>{a.annotations[0].id='other';a.annotations[0].start=m.start=-1},
 emptySpan:(a,_b,m)=>{a.annotations[0].id='other';a.annotations[0].end=m.end=m.start},
 oldNote:(a,_b,m)=>{a.annotations[0].id='other';delete a.annotations[0].note;delete m.note},
 unsupported:(a,_b,m)=>{a.annotations[0].id='other';a.annotations[0].kind=m.kind='custom'},
 malformed:(_a,b)=>b.annotations=[null],badFlags:(_a,b)=>b.flags=['9',10],
};
for(const [name,change] of Object.entries(ignore))test('Nháp giống bài đã lưu · '+name,()=>assert.equal(visibleCase(change),0));
for(const [name,change] of Object.entries(retain))test('Giữ nhắc đối chiếu · '+name,()=>assert.equal(visibleCase(change),1));
for(const status of ['saving','dirty','error'])test('Chưa xác minh lưu · '+status,()=>assert.equal(visibleCase(ignore.noteId,{status}),1));
test('Xung đột cần đối chiếu',()=>assert.equal(visibleCase(ignore.time,{conflict:true}),1));

const phrase={rootKey:'reading-questions-0',start:11,end:15,questionRef:'9',kind:'note',note:'nhớ',quote:'word'};
const panel=(x,y)=>read({answers:{},flags:[],notes:'',annotations:[x]},
  {answers:{},flags:[],notes:'',annotations:[y]},
  {questions:[],targets:[]},{querySelectorAll:()=>[]})[1];
test('Cùng chữ ở hai chỗ trong câu hỏi',()=>{
 const text=panel({...phrase,start:41,end:45},phrase);
 assert(text.includes('Câu 9 · Dấu 1 trong 2 vị trí'));
 assert(text.includes('Câu 9 · Dấu 2 trong 2 vị trí'));
 assert(text.indexOf('Dấu 1')<text.indexOf('Dấu 2'));
 assert(!text.includes('reading-questions'));
});
test('Ghi chú có chữ giống nhau ở câu hỏi và bài đọc',()=>{
 const text=panel(phrase,{...phrase,rootKey:'reading-passage-0',questionRef:'9–13'});
 assert(text.includes('Bài đọc · Câu 9–13')&&text.includes('Câu 9 · Ghi chú'));
 assert(!text.includes('reading-passage')&&!text.includes('trong 2 vị trí'));
});
test('Tách phần tô sáng, ghi chú và chữ khác nhau',()=>{
 const text=panel(phrase,{...phrase,quote:'từ khác',kind:'highlight',note:''});
 assert(text.includes('Tô sáng “từ khác”')&&text.includes('Ghi chú ở “word”'));
});
test('Hai vị trí lặp chữ phải đánh số theo thứ tự bài',()=>{
 const text=panel(phrase,{...phrase,start:21,end:25});
 assert(text.indexOf('Dấu 2')>=0&&text.indexOf('Dấu 2')<text.indexOf('Dấu 1'));
});
