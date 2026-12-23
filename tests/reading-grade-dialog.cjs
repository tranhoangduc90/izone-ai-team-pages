const {chromium}=require('playwright'),assert=require('node:assert/strict');
function fixture({kind,mode}){
 const abc=[...'ABCDE'], paragraphs=[...'ABCDEFG'].map(id=>({id,text:'Test paragraph '+id}));
 const groups=['C','E'].map((sourceParagraph,i)=>({sourceParagraph,numbers:i?[12,13]:[10,11],text:'Sample',options:abc.map(value=>({value,text:'Sample '+value}))}));
 const notes=Object.fromEntries(abc.map(id=>[id,['sample text abc','sample notes']]));
 window.ReadingNativeUi={loaded:{content:{title:'Green roofs',paragraphs:paragraphs.slice(0,5),questionGroups:groups}}};
 window.writes=0;
 if(kind==='the-desolenator'){
  Object.assign(window.ReadingNativeUi.loaded.content,{paragraphs,practice:{title:'Test',url:'#'},examples:{headings:{},l1:'example',l2:'example'},headings:[...'ivx'].map(id=>({id,text:'test '+id})),title:'The Desolenator'});
 }
 window.ReadingNativeUi.call=async path=>{
  const keys=['19','20','21','22','A','B'];
  const fields=Object.fromEntries([...lesson.paragraphs,...lesson.questions].flatMap(q=>Object.values(q.targets||{})).map(k=>[k,'test']));
  for(const q of lesson.questions)fields[q.targets.supporter.replace(/supporter$/,'paraphrase')]='test';
  for(const n of [20,21])fields['l6.sc.q'+n+'.polarity.diagnostic']='Tích cực';
  if(path==='state')return {fields,step:2,flags:[],notes:[],version:1,revision:1,context:'test',history:[],previousHistory:[],checks:Object.fromEntries(keys.map(k=>[k,{ready:true,tries:1}]))};
  if(path==='draft')return {revision:2};
  if(path==='submit'){window.writes++;if(mode==='error')throw new Error('NO_CHANGE')}
  const a={attemptId:String(window.writes),at:Date.now(),fields,score:2,status:'queued'};
  window.finish=()=>window.complete=true;
  if(mode==='instant'||(path.startsWith('attempt/')&&window.complete)){
   a.status='done';a.cards=keys.map(k=>({k,rows:[],errors:mode!=='instant'&&k==='19'?[{name:'Test',id:lesson.questions[0].targets.answer}]:[]}));
  }
  return a;
 };
 window.mockBackend={native:true,message:e=>String(e),open:async()=>({
 session:{identity:{name:'Test'}},attempts:[],practice:{status:'accepted'},draft:{values:Object.fromEntries(Object.keys(window.ReadingBackendConfig.mappings).map(k=>[k,k.endsWith('heading')?'i':'test'])),flags:[],annotations:[],note:'',notes,picks:{C:['A','B'],E:['A','B']}},
 save(){},flush(){},submit:async function(){let number=++window.writes;
 if(mode==='error')throw Object.assign(new Error('ACK'),{code:'SUBMIT_ACK_UNKNOWN'});
 if(mode==='instant')return {id:'1',receipt:'1',number,sentAt:Date.now(),readyAt:Date.now(),outcome:'result',
  answers:this.draft.values['C.l1']?this.draft.values:this.draft,
  feedback:Object.fromEntries(Object.keys(window.ReadingBackendConfig.mappings).map(k=>[k,{status:'correct',modelAnswer:'A, B'}]))};
 return {id:String(number),receipt:String(number),number,sentAt:Date.now(),readyAt:Infinity,outcome:'queued',answers:this.draft.values['C.l1']?this.draft.values:this.draft,feedback:{}}},
 watch(a,refresh){window.finish=()=>{a.readyAt=Date.now();a.outcome='result';refresh()}}
 })};
}
(async()=>{const {serveDirectory}=await import('./fixtures/static-ui-server.mjs');
const site=await serveDirectory(process.cwd()),b=await chromium.launch({channel:process.env.CHANNEL||'msedge'});
try{for(const mode of (process.env.WIDTH?['normal']:['normal','instant','error']))for(const kind of ['the-desolenator','athletes-and-stress','green-roofs']){
 const p=await b.newPage({viewport:{width:Number(process.env.WIDTH)||1366,height:768}});p.setDefaultTimeout(10000);
 p.on('pageerror',e=>{console.log(e.stack.slice(0,300));process.exitCode=1});
 await p.addInitScript(fixture,{kind,mode});await p.route('**/*',r=>!r.request().url().startsWith(site.origin+'/')?r.abort():r.request().url().includes('/reading-backend.js')?r.fulfill({contentType:'text/javascript',body:'window.ReadingBackend=window.mockBackend'}):r.continue());
 await p.goto(site.origin+'/reading-skills67/'+kind+(kind==='athletes-and-stress'?'/sc3-v2/':'/next/'));
 const click=name=>p.getByRole('button',{name,exact:true}).click();
 try{
 const sc=kind==='athletes-and-stress';
 await p.locator(sc?'[data-do=submit]':kind==='the-desolenator'?'#grade-button':'#submit').click();if(kind==='the-desolenator')await click('Nộp bài');if(sc)await p.locator('[data-do=confirm]').click();else await click('Xác nhận nộp');
 if(mode==='error'){
   await p.getByText(sc?'Hãy thay đổi câu trả lời trước khi nộp lại.':'Chưa nhận được biên nhận',{exact:true}).first().waitFor();
   assert.equal(await p.locator('dialog[open] .reading-grade-wait').count(),0);
   assert.equal(await p.evaluate(()=>window.writes),1);
   console.log(kind,mode,'PASS');continue
 }
 if(mode==='instant'){
   await p.locator('dialog[open]').getByText(/Đã hoàn thành|Đã chấm|Đã đạt/).first().waitFor();
   await click('Đóng');await click('Xem lại kết quả');
   assert.equal(await p.locator('dialog[open]').count(),1);
   assert.equal(await p.evaluate(()=>window.writes),1);
   console.log(kind,mode,'PASS');continue
 }
 const shot=async stage=>{if(process.env.SHOTS)await p.screenshot({path:process.env.SHOTS+'/'+kind+'-'+stage+'.png'})};
 await p.getByText('Đang chấm bài',{exact:true}).waitFor();
 await shot('1');
 if(sc && process.env.WIDTH==='390'){await click('Đóng');await click('Xem phản hồi');await p.getByText('Đang chấm bài',{exact:true}).waitFor()}
 assert.equal(await p.locator('dialog[open] .reading-grade-wait').count(),1);
 await p.evaluate(()=>window.finish());
 await p.locator('dialog[open]').getByText('Xem phần cần sửa',{exact:true}).waitFor();
 assert.equal(await p.locator('dialog[open]').count(),1);await shot('2');await click('Đóng');await shot('3');const box=await p.getByRole('button',{name:'Xem lại kết quả'}).boundingBox(); console.log(kind,box); assert.ok(box&&box.x>=0&&box.x+box.width<=p.viewportSize().width+1&&box.y+box.height<=769);await click('Xem lại kết quả');await click('Xem phần cần sửa');
 await p.getByText('Nộp bản sửa',{exact:true}).waitFor();
  await click('Đóng');assert.equal(await p.evaluate(()=>window.writes),1);
 if(kind!=='green-roofs'){console.log(kind,'PASS');continue}
 await click('Sửa bài');
 await p.locator('#level-1').fill('new answer sample long enough for submission');
 await p.locator('#submit').click();await click('Xác nhận nộp');
 await click('Đóng');await p.evaluate(()=>window.finish());
 assert.equal(await p.locator('dialog[open]').count(),0);
 await click('Xem lại kết quả');await p.locator('dialog[open]').getByText('Xem phần cần sửa',{exact:true}).waitFor();
 await click('Đóng');if(p.viewportSize().width<=960)await click('Thêm công cụ');await click('Lịch sử');
 assert.equal(await p.evaluate(()=>window.writes),2);
 assert.match(await p.locator('dialog[open]').innerText(),/Mở lượt 2/); await click('Mở lượt 1'); await p.locator('.feedback-card').waitFor();
 console.log(kind,'PASS')
 }catch(e){console.log((await p.locator('body').innerText()).slice(-420));console.log(e.message.slice(0,330));process.exitCode=1}finally{await p.close()}
}}finally{await b.close();await site.close()}})()
