function choiceGate(){
 let state='waiting'
 return {
  show(){if(state!=='waiting')return false;state='choosing';return true},
  accept(){if(state!=='choosing')return false;state='checking';return true},
  cancel(){if(state==='checking'||state==='closed')return false;state='closed';return true}
 }
}
function progressView(online,failed,reading,current){
 if(!online)return 'offline'
 if(failed&&!reading)return 'failed'
 return current?'ready':'waiting'
}

'use strict'
function switchState(){
 let phase='active'
 return {
  start(){if(phase!=='active')return false;phase='waiting';return true},
  ready(saving,conflict,unwritten,waiting){
   if(phase!=='waiting')return false
   if(saving||conflict||unwritten||waiting){phase='active';return false}
   phase='leaving';return true
  },
  stop(){phase='closed'},
  allow(op){return phase==='leaving'?op==='logout':phase!=='closed'},
  cancel(){if(phase==='leaving')phase='active'}
 }
}
if(typeof module!=='undefined')module.exports=switchState

const transition=switchState()
'use strict'
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)]
const context=window.fastFood,role=context.ref,L=context.lesson
const trial=context.trial===true
if('BroadcastChannel' in window)new BroadcastChannel('chain-session').onmessage=()=>{revoked=true;transition.stop();document.body.replaceChildren();location.replace(context.back)}



const title=['','Phân tích đề và đánh giá Task Response','Brainstorm ý tưởng','Phát triển lập luận','Viết mở bài'][L]
const names=[[],['Yêu cầu của đề','Trọng tâm bàn luận','Tiền đề','Xem mẫu','Phương án 1','Phương án 2','Phương án 3','Kết quả chung'],['Ôn lại phân tích đề','Nguyên nhân – Kết quả','Giải pháp – Vấn đề','Lợi – Hại','Tính tuyệt đối','Chốt ý tưởng','Kết quả chung'],['Quan điểm và hai thân bài'],['Mở bài']][L]
const parts=['With an increasing number of people eating','fast food,','which if eaten too regularly can cause','health issues,','some people think that','the only solution is to','ban it','completely.','To what extent do you agree?']
const promptText=parts.join(' '),keywords=['fast food','health issues','only','ban','completely','solution','Lạc trọng tâm']
const texts=[
['Các vấn đề sức khỏe|là do chính lối sống của người tiêu dùng,|không phải lỗi của|đồ ăn nhanh.','Đồ ăn nhanh|phù hợp với lối sống nhanh, bận rộn của xã hội ngày nay.'],
['Đồ ăn nhanh|ảnh hưởng tiêu cực đến sức khỏe con người|cũng như môi trường','Đồ ăn nhanh|cũng có những mặt tốt.'],
['Lệnh cấm|fast food|hoàn toàn|sẽ khó mà thực hiện được vì 2 yếu tố cản trở chính như sau:...','Có một số biện pháp khác|mà người tiêu dùng có thể thực hiện|để ngăn chặn các tác hại tiêu cực|của đồ ăn nhanh|lên sức khỏe.']]
const tasks=[['q','Đề bài yêu cầu bạn làm điều gì?'],['focus','Bạn đồng ý hoặc không đồng ý với điều gì?'],['it','Trong “ban it”, từ “it” chỉ điều gì?'],['why','“The only solution” là giải pháp cho vấn đề gì?'],['how','Cấm fast food ở mức độ nào?'],['premise','Phần nào cần công nhận, không cần chứng minh hay phản đối?']]
const h=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const b=(label,act,cls='',attr='')=>`<button type="button" class="${cls}" data-action="${act}" ${attr}>${label}</button>`
const box=(content,cls='')=>`<section class="card ${cls}">${content}</section>`
const tip=s=>`<p class="muted">${s}</p>`
const heading=(n,s)=>`<h2><i>${n}</i>${s}</h2>`
const detail=(label,s)=>`<details><summary>${label}</summary>${s}</details>`
const words=s=>s.split('|').join(' ')
const stamp=()=>new Date().toLocaleString('vi-VN',{hour:'2-digit',minute:'2-digit',day:'2-digit',month:'2-digit'})
const uid=()=>crypto.randomUUID()
function hasAnswer(x){return Object.values(x.v).some(v=>v.trim())||Object.values(x.p).some(a=>a.length)||
       Object.values(x.marks).some(m=>Object.values(m).some(a=>a.length))||Object.keys(x.checks).length>0}
const stateLabel={draft:'Đang làm',sent:'Đã nộp',returned:'Đã trả bài'}
function blank(key){return {key,attempt:uid(),rev:0,page:0,status:'draft',v:{},p:{},marks:{},checks:{},groups:{c:[{id:'c0',nodes:['n0']}],a:[{id:'a0',nodes:['a1']}],t:[{id:'t0'}]},selected:[],imports:{},removed:{},reviews:[],submissions:[],comments:{},seen:{}}}
let docsMode,displayName='',identityText='',deliveryLabel='',reviewerRef='',studentHint=''
let nonce=context.ref,records={},review=false,owner=role,d,page,sub,sel,undo,timer,conflict=false,preview=false,reviewTasks,previous
const load=(w=owner,n=L)=>records[w+'.'+n]||blank('closed')
const localPrefix=()=>d.key+'.recovery.'+d.attempt+'.Food67-v1.',localKey=()=>localPrefix()+tabId,fields=['v','p','marks','groups','page','sub','selected','seen','imports','removed']
let pending=Promise.resolve(),saving=0,checking='',serial=0
const tabId=uid()
let classroom,teacherName,mode,run,heldKey,heldPatch,choices=[],offline=false,savedAt='',unwritten=false
function safeWrite(data){
 try{localStorage.setItem(localKey(),JSON.stringify(data));return true}catch{return false}
}
function drop(k){try{localStorage.removeItem(k)}catch{}}
function showLocal(){
 unwritten=!safeWrite({patch:patch(),rev:d.rev,at:Date.now()})
 noteStatus(unwritten?'Chưa lưu được. Giữ trang này mở và thử lại.':'Chỉ lưu trên trình duyệt này. Kết nối lại để đồng bộ.')
}
function confirmed(){
 activeNotice=null;drawNotice()
 savedAt=(review?'Đã lưu nhận xét lúc ':'Đã lưu bài lúc ')+new Date().toLocaleTimeString('vi-VN')
 noteStatus(savedAt)
}
function recover(){
 if(review)return
 let keys=[]
 try{keys=Object.keys(localStorage).filter(k=>k.startsWith(localPrefix()))}catch{return}
 for(const key of keys){
  let item
  try{item=JSON.parse(localStorage.getItem(key))}catch{continue}
  if(!item?.patch)continue
  const local=item.patch,remote=patch()
  try{choices=window.Fields.list(remote,local,L)}catch{continue}
  if(!choices.length)continue
  heldKey=key;heldPatch=local
  noteStatus('Có hai bản nháp chưa đồng bộ.')
  const blocks=choices.map((x,n)=>'<fieldset><legend>'+h(x.label)+'</legend>'+[x.after,x.before].map((txt,i)=>'<label><input type="radio" name="pick'+n+'" value="'+i+'"> <b>'+(i?'Bản đã lưu trên tài khoản':'Bản trên thiết bị này')+'</b><p>'+h(txt||'Để trống')+'</p></label>').join('')+(x.positions?.length?'<label>Vị trí thêm<select id="place'+n+'">'+x.positions.map(t=>'<option value="'+h(t.value)+'">'+h(t.label)+'</option>').join('')+'</select></label>':'')+'</fieldset>').join('')
   popup('<h2>Đối chiếu nháp chưa đồng bộ</h2>'+tip((lock()||d.status!=='draft')?'Bài đã nộp. Nháp trên thiết bị vẫn được giữ.':'Chọn phần muốn giữ. Hai bản được giữ đến khi bạn xác nhận.')+'<div class="draftOptions">'+blocks+'</div>'+(lock()||d.status!=='draft'?'':b('Lưu phần đã chọn','merge','primary'))+'<p id="pickError" role="alert"></p>')
  return
 }
}
window.addEventListener('online',()=>{if(offline&&!unwritten)location.reload()})

const noteStatus=s=>{
 if(!$('#saved')||activeNotice)return
 $('#saved').textContent=s
 const nearby=$('#commentSave')
 if(nearby)nearby.textContent=s===savedAt&&s?'Đã lưu nhận xét · Chưa trả bài':s
}
let frozen=false,revoked=false
function freezePage(){
 if(revoked||!d)return
 frozen=true
 let notice=document.getElementById('pauseNotice')
 if(!notice){
  notice=document.createElement('section')
  notice.id='pauseNotice';notice.setAttribute('role','alert')
  notice.style.cssText='position:sticky;top:0;z-index:1000;background:#fff3ce;color:#543b10;padding:10px 14px;font-size:15px;line-height:1.4'
  document.body.prepend(notice)
 }
 const status=document.getElementById('saved')
 if(status)status.textContent='Chỉ xem · Tạm dừng ghi'
 const message='Bài đang tạm dừng · Chỉ xem. '+(trackedPending()?'Chưa rõ kết quả gửi. Chỉ kiểm tra trạng thái, đừng gửi lại.':review?'Hãy sao chép nhận xét chưa lưu trước khi tải lại.':unwritten?'Chưa lưu được. Giữ trang này mở và sao chép phần vừa viết.':'Phần chưa đồng bộ chỉ có trên trình duyệt này.')
 if(notice.dataset.message!==message){
 notice.dataset.message=message
 notice.textContent=message
 const btn=document.createElement('button')
 btn.textContent=trackedPending()?'Kiểm tra trạng thái':'Tải lại khi bài mở'
 btn.onclick=()=>{if(unwritten||review&&saving){if(!window.confirm('Bạn đã sao chép phần chưa lưu và muốn tải lại?'))return}location.reload()}
 notice.append(' ',btn)
 }
 document.querySelectorAll('.layout textarea,.layout input,.layout select,.layout button').forEach(el=>{
 if(el.matches('textarea')){el.readOnly=true;return}
 if(!/^(go|sub|next|back|toNote|docs|close|logout|sample|explain)(:|$)/.test(el.dataset.action||''))el.disabled=true
 })
}
async function api(q){
 if(revoked||!transition.allow(q.op))throw Error('session')
 let response=await context.request(q)
 if(revoked||!transition.allow(q.op))throw Error('session')
 if(response.status===423){freezePage();throw Error('hold')}
 if(response.status===401||response.status===403||response.status===410){
  revoked=true;frozen=true
  document.body.innerHTML='<main class="card">Phiên hoặc quyền mở bài đã thay đổi. <a href="./">Về danh sách bài</a></main>'
  throw Error('session')
 }
 if(response.status===503&&q.op==='check'){
  const j=await response.json()
  if(j.code==='FAST_FOOD_CHECK_FAILED')throw Error('checkFailed')
  if(j.error?.startsWith('Tạm dừng chấm'))throw Error('paused')
 }
 if(!response.ok)throw Error(response.status===409?'conflict':'lost')
 const value=await response.json()
 if(revoked||!transition.allow(q.op))throw Error('session')
 if(value.paused&&q.op!=='boot')freezePage()
 return value
}
function patch(){return Object.fromEntries(fields.map(f=>[f,structuredClone(d[f])]))}
const waitingKey=()=>d.key+'.'+mode+'.'+d.attempt+'.waiting'
async function verifyReceipt(){
 const key=waitingKey(),ticket=sessionStorage.getItem(key)
 if(!ticket)return true
 try{
  const result=await api({op:'receipt',forOp:review?'return':'submit',L,who:owner,attempt:d.attempt,ticket})
  if(result.record.key!==d.key||result.record.attempt!==d.attempt||result.revision>result.record.rev)throw Error('conflict')
  sessionStorage.removeItem(key)
  if(result.unreceived)savedAt='Lần gửi trước chưa được nhận. Hãy kiểm tra bài trước khi gửi lại.'
  if(result.record.rev!==d.rev){location.reload();return false}
  return true
 }catch(e){
  if(e.message==='session')return false
  conflict=true
  noteStatus('Chưa xác nhận được lần gửi. Chỉ kiểm tra trạng thái, không gửi lại.')
  $('#retry').hidden=false;$('#retry').textContent='Kiểm tra trạng thái';warnDraft()
  document.querySelectorAll('[data-action="return"],[data-action="submit"]').forEach(el=>el.disabled=true)
  return false
 }
}
function enqueue(op,extra={}){
 if(frozen)return false
 if(conflict){if(op==='save'){showLocal();warnDraft()}return false}
 const target=d,k=ck(),who=owner,seq=++serial,ticket=uid()
 let acknowledged=false
 saving++
 if(op==='save'){unwritten=!safeWrite({patch:extra.patch,rev:d.rev,at:Date.now()})}
 noteStatus('Đang lưu…')
 pending=pending.then(async()=>{
  if(conflict||frozen)return
  const req={op,L,who,ticket,submission:target.submissions.at(-1)?.id,attempt:target.attempt,rev:target.rev,...extra}
  let ret
  const tracked=op==='return'||op==='submit'
  if(tracked)sessionStorage.setItem(waitingKey(),ticket)
  try{ret=await api(req)}
  catch(err){
   if(tracked&&err.message==='conflict')sessionStorage.removeItem(waitingKey())
   if(err.message!=='lost')throw err
   noteStatus('Đang kiểm tra lần gửi của bạn…')
   ret=await api({...req,op:'receipt',forOp:op})
   if(ret.unreceived)throw Error('unconfirmed')
  }
  if(target!==d||revoked)return
  const x=ret.record
  if(x.attempt!==d.attempt||x.key!==d.key||ret.revision!==x.rev)throw Error('conflict')
  if(review&&(!req.submission||x.submissions.at(-1)?.id!==req.submission||x.rev!==req.rev+1||
    op==='return'&&x.status!=='returned'||op==='note'&&(x.status!=='sent'||x.comments?.[req.id]!==req.note)))throw Error('conflict')
  if(tracked)sessionStorage.removeItem(waitingKey())
  for(let key of ['rev','status','ai','checks','submissions','reviews','outbox'])d[key]=x[key]
  if(op==='return'){d.comments={};lastComment=null}
  if(mayConfirm(seq,serial,conflict)){
   drop(localKey());unwritten=false
   confirmed()
   acknowledged=true
  }
  if(op==='check'||op==='read'){
   checking=''
   if(k===ck()){refreshC();}
   else {navState();const button=$('[data-action="check"]');if(button){button.disabled=false;button.textContent=label()}if(page===names.length-1)draw(true)}
  }
  if(op==='submit'||op==='return'){
   draw(true)
   if(op==='return'){
    const result=document.createElement('p')
    result.setAttribute('role','status')
    result.textContent='Đã trả phần Writing cho '+identityText+studentHint+' · '+deliveryLabel
    $('[data-action="return"]').after(result)
    result.scrollIntoView({block:'nearest'})
   }else toast('Đã nhận phần Writing. Xem bước tiếp theo trên Classroom.')
  }

 }).catch(err=>{
  if(err.message==='session')return
  if(err.message==='hold'){checking='';noteStatus('Tạm dừng · Chưa ghi thay đổi');freezePage();return}
  if(err.message==='checkFailed'){
   checking='';refreshC()
   if(seq===serial)noteStatus('Chưa nhận được kết quả. Lượt này không tính sai. Hãy Check lại.')
   return
  }
  if(err.message==='paused'){checking='';refreshC();if(seq===serial)noteStatus(savedAt||'Chưa Check');toast('Tạm dừng chấm. Bạn có thể quay lại Check sau.');return}
  checking='';conflict=true
  if(!review&&op==='save'&&seq===serial)showLocal()
  if(trackedPending()){
   noteStatus('Chưa xác nhận lần gửi. Hãy kiểm tra trạng thái.')
   $('#retry').hidden=false;$('#retry').textContent='Kiểm tra trạng thái';warnDraft()
   return
  }
  offline=err.message!=='conflict'
  if(review&&op==='note'){
   unwritten=true
   const message='Chưa xác nhận lưu nhận xét. Sao chép phần vừa viết trước khi tải lại để đối chiếu.'
   noteStatus(message)
   const field=$('[data-comment]')
   if(field){
    field.readOnly=true
    $('[data-action="return"]').disabled=true
    $('[data-action="saveComment"]').disabled=true
    reviewMessage(message)
   }
   $('#retry').hidden=false
   $('#retry').textContent='Tải lại để đối chiếu'
   return
  }
  if(!offline&&!unwritten){
   noteStatus('Đang đối chiếu bản vừa lưu trên thiết bị khác…')
   pending.then(()=>{if(!saving&&!unwritten&&conflict)location.reload()})
   return
  }
  noteStatus(unwritten?'Chưa lưu được. Giữ trang này mở và thử lại.':op==='save'?'Chỉ lưu trên trình duyệt này. Kết nối lại để đồng bộ.':'Chưa xác nhận. Tải lại để kiểm tra.');$('#retry').hidden=false
  if(op==='save'||unwritten)warnDraft()
 }).finally(()=>{
  saving--
  // A redraw during submission may recreate the status before this operation settles.
  if(canFinishSave(acknowledged,saving,target===d,seq===serial,conflict,unwritten,frozen,revoked)){
   if($('#saved')?.textContent==='Đang lưu…')noteStatus(savedAt)
  }
 })
 return true
}

function trackedPending(){try{return !!sessionStorage.getItem(waitingKey())}catch{return false}}
function persist(){return !review&&enqueue('save',{patch:patch(),from:load(owner,2).rev})}
window.addEventListener('beforeunload',e=>{if(saving||unwritten){e.preventDefault();e.returnValue=true}})
async function boot(){


 const ret=await api({op:'boot',L,who:owner})
 if(ret.records?.[owner+'.'+L]?.key!==owner||trial&&ret.teacher)throw Error('session mismatch')
 docsMode=ret.docsMode;classroom=h(ret.group);displayName=trial?'GV làm thử':h(ret.display);identityText=trial?'GV làm thử · Dữ liệu riêng':ret.identity;teacherName='IZONE';records=ret.records;review=ret.teacher;reviewTasks=ret.review;previous=ret.previous;mode=ret.mode;run=ret.run
 deliveryLabel=ret.label||'Lượt '+run
 studentHint=review&&ret.studentHint?' · '+ret.studentHint:''
 reviewerRef=ret.reviewerRef||''
 frozen=!!ret.paused;d=load();page=d.page;sub=d.sub||1
 if(sessionStorage.getItem(waitingKey())){
  conflict=true;draw()
  if(!await verifyReceipt())return
  conflict=false
 }
 if(!d.rev&&L===1)page=0
 const saved=savedView()
 if(saved){page=saved.page;sub=saved.sub}
 draw()
 if(saved)requestAnimationFrame(()=>{
  if(revoked||saved.page!==page||saved.sub!==sub||$('#modal')?.open)return
  const f=review&&saved.comment?$('[data-comment]'):!review&&saved.field&&$('[data-field="'+CSS.escape(saved.field)+'"]')
  if(f instanceof HTMLTextAreaElement&&!f.disabled&&!f.readOnly){
   f.focus({preventScroll:true})
   f.setSelectionRange(saved.pos,saved.end)
   f.scrollTop=saved.offset
  }
  scrollTo(0,saved.y)
  scheduleWritingView()
 })
 if(!frozen)recover()



}
const v=k=>d.v[k]||'',arr=k=>d.p[k]||[],lock=()=>frozen||review||d.status==='sent'
function toast(s){
 let el=$('#toast');if(!el){el=document.createElement('div');el.id='toast';el.setAttribute('role','status')}
 const anchor=$('main .actions')||$('main')
 if(anchor)anchor.before(el)
 el.textContent=s;clearTimeout(timer);timer=setTimeout(()=>el.textContent='',4200)
}
function popup(html){$('#modal').innerHTML=`<div class="row"><b>Writing · Fast Food</b>${b('Đóng ×','close')}</div>`+html;$('#modal').showModal()}
function askUser(message,action,notes=''){
 const modal=$('#modal')
 const backup=modal.open?modal.innerHTML:null
 if(modal.open)modal.close()
 popup('<p>'+h(message)+'</p>'+(notes?'<div class="returnNotes">'+notes+'</div>':'')+'<div class="choices">'+b('Quay lại','close')+'<button type="button" id="agree" class="primary">'+h(action)+'</button></div>')
 return new Promise(resolve=>{
 let agreed=false
 modal.onclose=()=>{modal.onclose=null;if(!agreed&&backup){modal.innerHTML=backup;modal.showModal()}resolve(agreed)}
 $('#agree').onclick=()=>{agreed=true;modal.close()}
 })
}
// Keep only presentation state in this tab. Comments come from the authorised boot record.
function viewKey(){
 if(!d||revoked||!d.attempt||review&&!reviewerRef)return null
 return 'Food67.view.'+JSON.stringify([mode,trial,reviewerRef,L,d.key,d.attempt,d.submissions.at(-1)?.id])
}
function savedView(){
 const key=viewKey()
 if(!key)return
 try{
  const p=JSON.parse(sessionStorage.getItem(key))
  if(!p||!Number.isInteger(p.page)||p.page<0||p.page>=names.length||
   !Number.isInteger(p.sub)||p.sub<1||p.sub>(L===1&&p.page===1?5:1)||
   !Number.isFinite(p.y)||p.y<0||p.field!=null&&typeof p.field!=='string')return
  return p
 }catch{return}
}
let lastComment
function remember(){
 const key=viewKey()
 if(!key)return
 const el=document.activeElement
 if(review&&el?.hasAttribute('data-comment'))lastComment={id:ck(),pos:el.selectionStart,end:el.selectionEnd,offset:el.scrollTop}
 const cursor=review?(lastComment?.id===ck()?{...lastComment,comment:true}:{}):
  {field:el?.dataset?.field,pos:el?.selectionStart,end:el?.selectionEnd,offset:el?.scrollTop}
 try{sessionStorage.setItem(key,JSON.stringify({page,sub,y:scrollY,...cursor}))}catch{}
}
document.addEventListener('focusout',e=>{
 if(review&&e.target.matches('[data-comment]')&&e.target.isConnected)
  lastComment={id:ck(),pos:e.target.selectionStart,end:e.target.selectionEnd,offset:e.target.scrollTop}
})
context.beforeLeave=async()=>{
 if(!d||revoked||returning)return false
 remember()
 await pending
 if(revoked||returning||saving||conflict||unwritten||trackedPending()||$('#modal')?.open){
  if(!revoked)noteStatus('Hãy kiểm tra phần chưa lưu trước khi rời bài.')
  return false
 }
 return true
}
window.addEventListener('pagehide',()=>{remember();transition.stop();revoked=true;document.body.hidden=true})
function comparison(a,z){return [a,z].map((x,i)=>box('<b>'+(i?'Bản mới':'Tab này')+'</b><p>'+h([...Object.values(x.v),...Object.values(x.p).flat().map(k=>parts[k]),...Object.values(x.marks).flatMap(m=>Object.values(m).flat()).map(k=>keywords[k])].join(' · '))+'</p>')).join('')}
const field=(key,label,ph='Nhập câu trả lời của bạn…',rows=2)=>`<label>${label}<textarea rows="${rows}" data-field="${key}" placeholder="${ph}" ${lock()?'readonly':''}>${h(key.startsWith('edit')&&!Object.hasOwn(d.v,key)?ideas(d).find(t=>t.id===key.slice(4))?.value:v(key))}</textarea></label>`
const choice=(k,options)=>`<div class="choices">${options.map(t=>b(t,'choice:'+k+':'+t,v(k)===t?'on':'',`aria-pressed="${v(k)===t}" ${lock()?'disabled':''}`)).join('')}</div>`
const question=()=>box('<h3><i>?</i>Đề bài</h3><p class="english">'+promptText+'</p>','question')
function pick(t){
 let [key,label]=tasks[t]
 return box(`<h3>${label}</h3>${tip(t===0?'Nhìn vào câu hỏi cuối đề. Chạm vào cụm phù hợp hoặc bôi chọn bằng chuột.':'Chọn một hoặc nhiều cụm trong đề. Chạm lại để bỏ chọn.')}<p class="english selectable" data-pick="${key}">${parts.map((part,i)=>b(part,'part:'+key+':'+i,arr(key).includes(i)?'picked':'',`data-index="${i}" aria-pressed="${arr(key).includes(i)}" ${lock()?'disabled':''}`)).join(' ')}</p>
 <div class="note"><b>Bạn đã chọn</b> · ${arr(key).map(i=>parts[i]).join(' ')||'Chưa chọn'}</div>`,'question')
}
function sample(){
 return box(`<h3>Fattening foods · Mẫu đánh giá</h3>${tip('Chọn keyword để xem phần liên quan. Chữ đỏ đánh dấu nội dung chưa bàn đến keyword của đề.')}
 <div class="choices">${['fattening foods','problem (seriously overweight)','increase price','solution (làm bớt tình trạng béo phì)'].map((s,i)=>b(s,'example:'+i)).join('')}</div><p id="explain"></p>
 <div id="example"><b>Thân bài 1</b><p class="red"><mark>Fattening foods</mark> không chỉ <mark class="green">gây béo phì</mark> mà còn có nhiều tác hại đến sức khỏe khác như bệnh tim, bệnh đường tiêu hóa. Vì vậy nên hạn chế <mark>những đồ ăn này</mark>.</p>
 <b>Thân bài 2</b><p class="red"><mark>Fattening foods</mark> vẫn có những giá trị dinh dưỡng nhất định, thậm chí là món ăn quan trọng trong một số nền văn hóa. Vậy nên cũng không thể hạn chế hoàn toàn <mark>các đồ ăn này</mark>.</p></div>
 <h3>Có thể rút ra được quan điểm của người viết không?</h3><p>Không. Hai keyword quan trọng bị bỏ qua là <b>increase price</b> và <b>solution</b>. Trọng tâm là việc tăng giá liệu có phải là giải pháp. Hai thân bài lại trả lời câu hỏi “Có nên hạn chế fattening foods không?”</p>
 ${detail('Thử đánh dấu một cụm',`<p>“gây béo phì” liên quan đến keyword nào?</p>${b('problem','try:yes')} ${b('increase price','try:no')}<p id="try"></p>`)}`)
}
function tokens(i){let n=0;return texts[i].map(s=>s.split('|').map(group=>group.split(' ').map(w=>({w,n:n++}))))}
const tags=i=>d.marks[i]||{}
const used=i=>[...new Set(Object.values(tags(i)).flat())]
function assess(i){
 let m=tags(i)
 const paras=tokens(i).map((p,j)=>`<h4>Thân bài ${j+1}</h4><p class="passage" data-body="${j}">${p.map(group=>`<button class="chunk" data-action="chunk:${group[0].n}:${group.at(-1).n}">${group.map(({w,n})=>`<span data-word="${n}" title="${(m[n]||[]).map(k=>keywords[k]).join(', ')}" class="${sel&&n>=sel[0]&&n<=sel[1]?'active ':''}k${m[n]?.[0]??'x'}">${w}</span>`).join(' ')}</button>`).join(' ')}</p>`).join('')
 return box(`<h3>Phương án ${i+1}/3</h3>${tip('Chạm vào một cụm hoặc bôi chọn một đoạn. Sau đó chọn keyword tương ứng hoặc “Lạc trọng tâm”.') }${paras}
 <div class="palette"><b>${sel?'Đang chọn “'+tokens(i).flat(2).filter(t=>t.n>=sel[0]&&t.n<=sel[1]).map(t=>t.w).join(' ')+'”':'Keyword cần bàn luận'}</b>
 <div class="choices">${keywords.map((s,k)=>b((used(i).includes(k)?'✓ ':'')+s,'tag:'+k,sel&&m[sel[0]]?.includes(k)?'on':'',!sel||lock()?'disabled':'')).join('')}</div>
 ${sel?tip('Nhãn được lưu ngay khi gắn. Bấm Xong để bỏ chọn cụm từ.')+b('Xong','deselect')+' '+b('Bỏ đánh dấu','tag:clear','link'):''} ${undo&&!lock()?b('Hoàn tác','undo','link'):''}</div>
 ${Object.keys(m).length?detail('Xem bằng chứng đã đánh dấu',used(i).map(k=>'<p><b>'+keywords[k]+'</b> · '+tokens(i).flat(2).filter(t=>m[t.n]?.includes(k)).map(t=>t.w).join(' ')+'</p>').join('')):''}
 <h4>Đọc xong hai đoạn, bạn có thể xác định quan điểm của người viết không?</h4>
 ${choice('stance'+i,['Đồng ý','Không đồng ý','Đồng ý một phần','Chưa xác định được'])}
 ${field('reason'+i,review?'Giải thích của học viên':'Giải thích nhận định của bạn','Người viết thực sự đang trả lời câu hỏi nào?',3)}`)
}
function lesson1(){
 if(!page)return pick(0)
 if(page===1)return `<div class="choices subtabs">${['Nhận định','it','solution','Mức độ','Diễn đạt'].map((s,i)=>b((i+1)+'. '+s,'sub:'+(i+1),sub===i+1?'on':'')).join('')}</div>`+(sub<5?pick(sub):box('<h3>Diễn đạt lại yêu cầu của đề bằng tiếng Việt</h3><div class="dual"><details open><summary>Đề bài</summary><p class="english">'+promptText+'</p></details>'+field('vi',review?'Câu trả lời của học viên':'Câu trả lời của bạn','Viết lại yêu cầu bằng tiếng Việt…',4)+'</div>'+detail('Xem lại các phần đã chọn',tasks.slice(0,5).map(([k,s])=>'<p>'+s+'<br><b>'+(arr(k).map(i=>parts[i]).join(' ')||'Chưa chọn')+'</b></p>').join(''))))
 if(page===2)return pick(5)
 if(page===3)return sample()
 if(page<7)return assess(page-4)
 return summary()
}

const endText='Giảm các vấn đề sức khỏe do fast food gây ra',ban='Cấm hoàn toàn fast food'
function chain(g){return [ban,...g.nodes.map(k=>v(k)||'…'),endText]}
const arrow='<div class="arrow">↓</div>'
function repeat(kind){
 let list=d.groups[kind],noun={c:'kịch bản',a:'giải pháp',t:'đối tượng'}[kind]
 return list.map((g,i)=>box(`<div class="row"><h3>${noun[0].toUpperCase()+noun.slice(1)} ${i+1}</h3>${list.length>1&&!lock()?b('Bỏ '+noun,'remove:'+kind+':'+i,'link'):''}</div>
 ${kind==='t'?field(g.id,'Bên liên quan','Cá nhân, tập thể hoặc tổ chức…')+field(g.id+'harm','Họ có thể gặp tác hại gì?'):`
 ${kind==='a'?field(g.id,'Biện pháp thay thế','Nhập giải pháp của bạn…'):box(ban,'endpoint')}
 ${g.nodes.map((k,j)=>arrow+`<div class="node">${field(k,'Mắt xích '+(j+1),'Điều gì sẽ xảy ra tiếp theo?')}${lock()?'':`<div class="row">${b('+ Thêm mắt xích tại đây','node:'+kind+':'+i+':'+j,'link')}<div>${j?b('↑','move:'+kind+':'+i+':'+j+':-1','','aria-label="Chuyển lên"'):''}${j<g.nodes.length-1?b('↓','move:'+kind+':'+i+':'+j+':1','','aria-label="Chuyển xuống"'):''}${g.nodes.length>1?b('Xóa','delete:'+kind+':'+i+':'+j,'link'):''}</div></div>`}</div>`).join('')}
 ${arrow}${box(endText,'endpoint')}`}`)).join('')+(lock()?'':b('+ Thêm '+noun,'add:'+kind)+' '+(undo?b('Hoàn tác','undo','link'):''))
}
function rebut(g,i){
 const steps=chain(g),old=d.seen[g.id],changed=old&&JSON.stringify(old)!==JSON.stringify(steps)
 const removed=Object.entries(d.v).filter(([key,value])=>value.trim()&&key.startsWith('against'+g.id)&&!g.nodes.concat('end').some(n=>key==='against'+g.id+n)).map(([,s])=>'<p>'+h(s)+'</p>').join('')
 return box(`<h3>Kịch bản ${i+1} của ${review?displayName:'bạn'}</h3><p class="note">${h(steps.join(' → '))}</p>
 ${changed?box('Kịch bản vừa thay đổi. Hãy xem lại phản biện bên dưới.'+detail('Xem bản trước',h(old.join(' → ')))+(lock()?'':b('Đã xem lại','seen:'+i)),'alert'):''}
 ${field('possible'+g.id,'Lệnh cấm có khả thi không?','Điều gì khiến biện pháp này khó thực hiện?')}
 ${g.nodes.concat(['end']).map((k,j)=>`<p class="pair">${h(steps[j])} → ${h(steps[j+1])}</p>${field('against'+g.id+k,j===steps.length-2?'Hệ quả này có trực tiếp làm giảm các vấn đề sức khỏe không?':'Có chắc bước trước dẫn tới hệ quả này không?','Có điều gì cản trở không?')}`).join('')}
 ${removed?detail('Phản biện đã lưu của mắt xích đã bỏ',removed):''}`)
}
const opinions=['Đồng ý','Đồng ý một phần','Không đồng ý']
function ideas(x){
 let out=[],put=(id,name,value)=>{if(value?.trim())out.push({id,name,value})}
 for(let g of x.groups.c){
 put(g.id,'Ủng hộ lệnh cấm',g.nodes.map(k=>x.v[k]).filter(Boolean).join(' → '))
 for(let k of ['possible'+g.id,...g.nodes.concat('end').map(n=>'against'+g.id+n)])put(k,'Phản biện',x.v[k])
 }
 for(let g of x.groups.t)put(g.id,'Tác hại', [x.v[g.id],x.v[g.id+'harm']].filter(Boolean).join(' · '))
 for(let g of x.groups.a)put(g.id,'Giải pháp thay thế',[x.v[g.id],...g.nodes.map(k=>x.v[k])].filter(Boolean).join(' → '))
 return out
}
function lesson2(){
 if(page===0){let prev=previous;return detail(review?'Xem bài làm Lesson 1 của học viên':'Xem bài làm Lesson 1 của bạn',(prev?tip((prev.status==='draft'?'Bản nháp':stateLabel[prev.status])+' · Lesson 1 · '+h(prev.label||'Ngày giao chưa rõ')+' · Chỉ xem')+reviewTasks.map(([k,s,correct])=>'<h4>'+s+'</h4><p>'+(review?'Học viên':'Bạn')+' chọn · <b>'+(prev.p[k]?.map(i=>parts[i]).join(' ')||'Chưa chọn')+'</b></p><p>Đáp án · '+correct.map(i=>parts[i]).join(' ')+'</p>').join('')+'<p>'+(review?'Học viên':'Bạn')+' diễn đạt · '+(h(prev.v.vi)||'Chưa viết')+'</p>':(review?'Chưa có phần phân tích Lesson 1 để hiển thị trong lượt này.':'Chưa có phần phân tích Lesson 1 để hiển thị trong lượt này. Bạn vẫn có thể bắt đầu brainstorm.'))+b('Tải lại bài Lesson 1','prior')+'<span id="priorState" role="status"></span>')+(!review?b(hasAnswer(d)?'Tiếp tục brainstorm':'Bắt đầu brainstorm','go:1','primary'):'')+question()+box(`<h3>Trọng tâm bàn luận</h3><p>Để giải quyết vấn đề “hại sức khỏe khi ăn quá nhiều fast food”, cách duy nhất có phải là cấm fast food hoàn toàn?</p>
 ${detail('Xem phân tích chi tiết',reviewTasks.map(([k,q,correct])=>'<h4>'+q+'</h4><p>'+correct.map(i=>parts[i]).join(' ')+'</p>').join('')+'<p>“It” là fast food. Cần tập trung vào vấn đề sức khỏe khi ăn quá thường xuyên. “Completely” là cấm hoàn toàn.</p>')}
 `)}
 if(page===1)return '<h3>Nếu bạn đồng ý (Agree)</h3><p>Vì sao cấm hoàn toàn fast food có thể giúp giảm các vấn đề sức khỏe?</p>'+repeat('c')
 if(page===2)return '<h3>Nếu bạn không đồng ý (Disagree)</h3><p>Kể cả khi cấm được, liệu các vấn đề sức khỏe có biến mất? Hãy phản biện từng mối quan hệ.</p>'+d.groups.c.map(rebut).join('')+b('Sửa kịch bản','go:1','link')
 if(page===3)return '<p>Kể cả khi có hiệu quả, lệnh cấm có thể gây tác hại gì cho những bên liên quan?</p>'+detail('Gợi ý các khía cạnh có thể cân nhắc','<p>Sức khỏe thể chất (bệnh tật, thể thao…), tinh thần (stress, khả năng tập trung…), tâm trạng (hạnh phúc, đau khổ), sự an toàn, tố chất và năng lực, tiền bạc, công việc và sự nghiệp, giáo dục.</p>')+repeat('t')
 if(page===4)return '<h3>Keyword “Only”</h3><p>Cấm hoàn toàn fast food có phải là giải pháp duy nhất không? Hãy giải thích cách một giải pháp khác có thể giảm tác hại đến sức khỏe.</p>'+repeat('a')
 if(page===5)return box(tip('Chọn ý để phát triển trong Handout. Xem tiến độ và nộp bài ở Kết quả chung.')+'<h3>Quan điểm của cả bài</h3>'+choice('opinion',opinions)+tip('Không bắt buộc. Bản gốc vẫn được giữ.')+(ideas(d).map(t=>`<label class="idea"><input type="checkbox" data-idea="${t.id}" ${d.selected.includes(t.id)?'checked':''} ${lock()?'disabled':''}><span><b>${t.name}</b><br>${h(t.value)}</span></label>${d.selected.includes(t.id)?field('edit'+t.id,'Bản dùng để chuyển')+choice('place'+t.id,['Thân bài 1','Thân bài 2']):''}`).join('')||'Chưa có ý để chọn.')+(!review&&!lock()?tip('Chọn thân bài cho từng ý, rồi xem các ý đã chọn để mở Handout. Bạn vẫn có thể nộp riêng phần Writing.'):''))
 return summary()
}
function selected(x){return ideas(x).filter(t=>x.selected.includes(t.id)).map(t=>({...t,value:x.v['edit'+t.id]??t.value,place:x.v['place'+t.id]}))}
const slots=['s1','s2','s3','s4']
function handout(){
 let x=load(owner,2),a=selected(x),ready=slots.every(k=>v(k).trim())&&v('opinion')&&v('ok1')===v('s1')+'|'+v('s2')&&v('ok2')===v('s3')+'|'+v('s4')&&v('aligned')===outline()
 let changed=slots.filter(k=>d.imports[k]&&a.some(t=>t.id===d.imports[k]&&t.value!==v(k)))
 return box(`<h3>Quan điểm của cả bài</h3>${choice('opinion',opinions)}
 ${changed.length?box('Ý nguồn và dàn ý đang khác nhau. Giữ nguyên dàn ý hoặc đối chiếu bên dưới.'+changed.map(k=>detail('So sánh ý '+k.slice(1),'<p>Đang dùng · '+h(v(k))+'</p><p>Nguồn · '+h(a.find(t=>t.id===d.imports[k]).value)+'</p>')).join(''),'note'):''}
 ${!review&&x.v.opinion?tip('Quan điểm ở Brainstorm · '+h(x.v.opinion))+b('Dùng quan điểm này','opinion'):''}
 ${a.length&&!review?tip('Bạn có '+a.length+' ý đã chọn ở phần Brainstorm. '+(slots.some(k=>v(k))?'Bạn đã có dàn ý đang làm. Hãy đối chiếu trước khi bổ sung.':''))+b('Xem và chọn ý','import'):tip('Bạn có thể nhập idea trực tiếp hoặc chọn từ Homework Brainstorm.')}
 ${[1,2].map(n=>heading(n,'Thân bài '+n)+slots.slice(n*2-2,n*2).map((k,i)=>field(k,'Idea '+(i+1))).join('')+b('Check','body:'+n)+(v('ok'+n)===v('s'+(n*2-1))+'|'+v('s'+n)?' ✓ Đủ hai ý mẫu':'')).join('')}
 <h3>Đối chiếu hai thân bài</h3>${tip('Bản mô phỏng. Tự xác nhận quan điểm và thứ tự hai thân bài trước khi viết.')}${b('Đối chiếu','align')} ${ready?b('Xác nhận dàn ý và viết Mở bài','link:4','primary'):''}`)
}
function outline(x=d){return JSON.stringify(['opinion',...slots].map(k=>x.v[k]))}
function intro(){let x=load(owner,3);return question()+box((x.handoff&&x.v.aligned===outline(x)?detail('Dàn ý đã xác nhận',JSON.parse(outline(x)).map(t=>'<p>'+h(t)+'</p>').join('')):tip('Bạn có thể viết thử độc lập hoặc quay lại Handout để xác nhận dàn ý.'))+field('intro','Mở bài','Viết mở bài của bạn…',6)+b('Xem Handout','link:3'))}


function exercise(p=page,s=sub,x=d){
 let val=k=>(x.v[k]||'').trim(),out=[]
 const add=(key,id,text,fields,extra={},name='')=>{let input={task:id.startsWith('PA')?'T':id==='vi'?'P':id[0],targets:[{id,text}],...extra}
 out.push({key,fields,input,name,source:ffCompare.fingerprint(input)})}
 if(L===1&&p===1&&s===5)add('vi','vi',val('vi'),['vi'])
 if(L===1&&p>=4&&p<=6){
 let i=p-4,body=texts[i].map(words),marks=x.marks[i]||{},tags=[]
 tokens(i).forEach((groups,j)=>{
 let prev
 for(let t of groups.flat()){
 let labels=(marks[t.n]||[]).map(k=>'FHOBCSL'[k]).sort()
 if(!labels.length){prev=null;continue}
 if(prev&&prev.labels.join()===labels.join())prev.quote+=' '+t.w
 else{prev={body:j+1,quote:t.w,labels};tags.push(prev)}
 }
 })
 add('reason'+i,'PA'+(i+1),val('reason'+i),['reason'+i],{body,tags,stance:val('stance'+i)})
 }
 if(L===2&&p>0&&p<5)x.groups[['','c','c','t','a'][p]].forEach((g,j)=>{
 let n=j+1,name=['','Kịch bản ','Kịch bản ','Đối tượng ','Giải pháp '][p]+n
 if(p===2){
 let chain=[ban,...g.nodes.map(val),endText]
 add('possible'+g.id,'R'+n+'.f',val('possible'+g.id),['possible'+g.id],{chain},name+' · Khả thi')
 g.nodes.concat('end').forEach((node,i)=>{let k='against'+g.id+node;add(k,'R'+n+'.'+(i+1),val(k),[k],{chain},name+' · '+chain[i]+' → '+chain[i+1])})
 }else{
 let fields=p===1?g.nodes:p===3?[g.id,g.id+'harm']:[g.id,...g.nodes],steps=fields.map(val)
 add(g.id,['','C','','H','O'][p]+n+(p===3?'':'.1'),steps.join(' → '),fields,p===3?{}:{steps,end:endText,...(p===1?{start:ban}:{})},name)
 }
 })
 return out
}
function data(p=page,s=sub,x=d){
 if(L===1&&(p===0||p===2||p===1&&s<5)){
 let t=tasks[p===0?0:p===2?5:s],a=x.p[t[0]]||[]
 return {source:JSON.stringify(a),missing:!a.length,msg:['Nhìn vào câu hỏi cuối đề.','Giữ cả tính duy nhất, hành động cấm và mức độ cấm.','“It” thay cho loại đồ ăn nào?','Phân biệt vấn đề sức khỏe với điều kiện gây ra vấn đề.','Từ nào chỉ mức độ tuyệt đối?','Tách thông tin đề cho sẵn khỏi nhận định cần bàn luận.'][tasks.indexOf(t)],snap:a.map(i=>parts[i]).join(' ')}
 }
 let items=exercise(p,s,x);if(!items.length)return null
 let field=items.flatMap(t=>t.fields).find(k=>!ffCompare.meaning(x.v[k]||'')),msg=field?'Còn ô trống. Điền đủ nội dung trước khi Check.':'',body
 let first=items[0].input
 if(first.task==='T'){
 body=[1,2].find(n=>!first.tags.some(t=>t.body===n))
 if(body)msg='Bạn chưa đánh dấu thân bài '+body+'. Chọn cụm rồi gắn keyword.'
 else if(!first.stance)msg='Chọn quan điểm của người viết trước khi Check.'
 }
 if(p===2&&L===2){
 if(items.some(a=>a.input.chain.some(k=>!k)))msg='Hoàn thành kịch bản ở Nguyên nhân – Kết quả trước khi phản biện.'
 else if(x.groups.c.some(g=>x.seen[g.id]&&JSON.stringify(x.seen[g.id])!==JSON.stringify([ban,...g.nodes.map(k=>x.v[k]||'…'),endText])))msg='Kịch bản đã đổi. Xem lại rồi xác nhận từng kịch bản.'
 }
 return {items,source:JSON.stringify(items.map(t=>[t.key,t.source])),missing:!!msg,msg,field,body,snap:items.map(t=>[t.name,t.input.stance,t.input.targets[0].text].filter(Boolean).join(' · ')).join('\n')}
}
const ck=()=>page+'-'+(L===1&&page===1?sub:1)
function historyRows(k=ck(),x=d){
 const rows=x.checks?.[k]
 return Array.isArray(rows)?rows.filter(r=>Array.isArray(r?.jobs)&&r.jobs.length&&r.jobs.every(j=>j?.answer)):[]
}
const task=(id=ck())=>d.ai?.[id]
function busy(){return !!checking||!!task()?.pending}
function label(){return busy()?'Đang Check…':task()?.failed?'Check lại':'Check'}
let polling=false
async function pollAI(){
 if(revoked||!nonce||!transition.allow('poll')||!d||polling||saving||conflict||review||!Object.values(d.ai||{}).some(j=>j.pending))return
 const target=d,seq=serial
 polling=true
 try{
 const x=await api({op:'poll',L,who:owner,attempt:d.attempt})
 if(target!==d||seq!==serial||conflict||saving)return
 if(x.rev!==d.rev){noteStatus('Tab khác đã lưu · Tải lại để đối chiếu');return}
 const done=Object.keys(d.ai).filter(k=>task(k)?.pending&&!x.ai[k]?.pending)
 if(!done.length){if($('#saved')?.textContent.startsWith('Đang kết nối'))confirmed();return}
 confirmed();d.ai=x.ai;d.checks=x.checks
 if(done.includes(ck()))refreshC()
 else if(page===names.length-1)draw(true)
 else navState()
 for(const k of done)if(k!==ck())toast(names[Number(k.split('-')[0])]+' · '+(task(k).failed?'Chưa chấm được. Hãy Check lại.':'Đã có nhận xét.'))
 }catch(err){if(err.message!=='session')noteStatus('Đang kết nối lại · Không cần Check thêm')}
 finally{polling=false}
}
setInterval(pollAI,1400)
const message=a=>a.feedback
function currentRow(z,k=ck(),x=d){return historyRows(k,x).find(r=>r.source===z?.source)}
const jobText=j=>j.correct?(j.errors?'Sửa đúng':'Tự đúng'):j.confirmed?'Đã xem đáp án mẫu':j.sample?'Chờ xem đáp án mẫu':ffCompare.outcome(j)
function feedback(r,index){
 let same=r===currentRow(data())
 return '<div class="feedback"><small>Check · '+r.time+'</small>'+r.jobs.map((j,k)=>{
 const a=j.answer
 let content=(j.name?'<h4>'+h(j.name)+'</h4>':'')+'<b class="'+(j.correct||j.confirmed?'good':'bad')+'">'+jobText(j)+'</b>'+(review?' · '+j.errors+' lần sai':'')+(j.cached?' · Giữ kết quả cũ':'')+'<p><mark>'+h(a.quote)+'</mark></p>'+(j.correct&&j.sample===a.feedback?'':'<p>'+h(a.feedback)+'</p>')+(a.fallback?tip('Chưa tạo được mẫu riêng. Dưới đây là mẫu tham khảo của GV.'):'')+
 (!review&&same&&j.fields.length?b('Xem lại đoạn này','jump:'+index+':'+k,'link'):'')+
 (j.sample?(j.correct?detail('Xem giải thích',h(j.sample)).replace('<details>',j.sample===a.feedback?'<details open>':'<details>'):box('<b>Đáp án mẫu</b><p>'+h(j.sample)+'</p>'+(!review&&same&&!j.confirmed?b('Tôi đã xem đáp án mẫu','read:'+j.token,'primary'):'') ,'sample')):'')
 if(r.jobs.length>1&&(j.correct||j.confirmed)&&r.jobs.some(x=>!x.correct&&!x.confirmed))return detail(h(j.name)+' · '+jobText(j),content)
 return content
 }).join('<hr>')+detail('Câu trả lời đã Check',h(r.snap))+(review&&d.status==='sent'?b('Dùng để biên tập','editAI:'+index,'link'):'')+'</div>'
}
function teacherCheckStatus(last,now){
 if(task()?.pending)return 'Đang chấm bài của học viên.'
 if(task()?.failed)return 'Chưa nhận được kết quả chấm bài của học viên.'
 if(last&&!now)return 'Học viên đã sửa bài sau lần Check gần nhất.'
 return last?'':'Chưa có kết quả Check của học viên ở mục này.'
}
function comments(){
 let rows=historyRows(),z=data(),now=currentRow(z),last=now||rows.at(-1)
 return box('<h3>Dòng thời gian · Comment</h3>'+tip(qaNotice(docsMode))+
 d.reviews.slice().reverse().map(r=>r.notes[ck()]?'<div class="note"><b>Giảng viên '+h(r.by)+'</b><p>'+h(r.notes[ck()])+'</p></div>':'').join('')+
 (!review&&now?.jobs.some(j=>!j.correct&&!j.confirmed)?tip('Bạn có thể làm tiếp. Trước khi nộp, hãy sửa đúng hoặc xác nhận đã xem mẫu sau ba lần sai.'):'')+'<div id="stale" role="status">'+(review?teacherCheckStatus(last,now):task()?.pending?'Đang chấm bản đã gửi. Bạn có thể làm phần khác.':task()?.failed?'Chưa nhận được kết quả. Bài vẫn được lưu, chưa tính lượt sai. Bấm Check lại để gửi lượt mới.':checking===ck()?'Đang kiểm tra…':last&&!now?'Bài đã thay đổi. Hãy Check lại phần này.':'')+'</div>'+
 (last&&!review&&!now?tip('Kết quả lần trước chỉ áp dụng cho nội dung cũ. Bạn cần Check lại mục này trước khi nộp.'):last?feedback(last,rows.indexOf(last)):(review||task()?.pending||task()?.failed||checking===ck()?'':tip('Bấm Check để nhận phản hồi tại đây.')))+
 ((d.checks[ck()]?.length||0)>rows.length?tip('Một lần Check cũ thiếu kết quả. Bài viết vẫn được giữ.'):'')+
 (rows.length>1?detail('So sánh với các lần khác',rows.map((r,i)=>r===last?'':feedback(r,i)).reverse().join('')):'') ,'timeline')
}
function refreshC(){
 if(!$('.timeline'))return
 const y=scrollY,t=$('.timeline'),top=t.scrollTop,typing=document.activeElement?.tagName==='TEXTAREA'
 t.outerHTML=comments();$('.timeline').scrollTop=top
 const btn=$('[data-action="check"]')
 if(btn){btn.disabled=busy();btn.textContent=label()}
 navState()
 if(typing||!currentRow(data()))scrollTo(0,y)
 else if(innerWidth<761)$('.timeline').scrollIntoView({block:'start'})
}
function runCheck(){
 let z=data()
 if(conflict)return toast('Đồng bộ nháp trước khi Check.');if(!z||busy()||lock())return
 if(z.missing){
 $('#stale').textContent=z.msg;toast(z.msg)
 let el=z.body?$('.passage[data-body="'+(z.body-1)+'"]'):z.msg.includes('Nguyên nhân')?$('[data-action="go:1"]'):z.msg.includes('xác nhận')?$('[data-action^="seen:"]'):z.field?$('[data-field="'+z.field+'"]'):$('main .selectable')||$('main')
 el?.scrollIntoView({block:'center'});el?.focus({preventScroll:true});return
 }
 if(currentRow(z)){
 const line=currentRow(z).snap===z.snap?'Đã Check câu này. Không tính thêm lượt.':'Chỉ thay dấu câu hoặc khoảng trắng chưa làm đổi ý. Hãy sửa nội dung rồi Check lại.'
 refreshC();$('#stale').textContent=line;return
 }
 checking=ck();refreshC()
 enqueue('check',{id:ck()})
}
function required(x=d){
 return (L===1?[[0,1],[1,1],[1,2],[1,3],[1,4],[1,5],[2,1],[4,1],[5,1],[6,1]]:[[1,1],[2,1],[3,1],[4,1]]).map(([p,s])=>{
 let z=data(p,s,x),key=p+'-'+s,r=currentRow(z,key,x)
 let failed=r?.jobs.find(j=>!j.correct&&!j.confirmed)
 let status=x.ai?.[key]?.pending?'Đang chấm':x.ai?.[key]?.failed?'Cần Check lại':z.missing?'Chưa đủ':!r?'Chưa Check':failed?jobText(failed):r.jobs.some(j=>jobText(j)==='Đã Check thử')?'Đã Check thử':r.jobs.some(j=>j.confirmed)?'Đã xem đáp án mẫu':r.jobs.some(j=>j.errors)?'Sửa đúng':'Tự đúng'
 return {p,s,label:names[p]+(L===1&&p===1?' · '+['','Nhận định','it','solution','Mức độ','Diễn đạt'][s]:''),missing:!!x.ai?.[key]?.pending||z.missing||!r||!!failed,flag:!!failed,status}
 })
}
function navState(){
 if(L>2)return
 const rows=required()
 $$('nav button').forEach((el,i)=>{let a=rows.filter(r=>r.p===i);el.querySelector('i').textContent=a.length&&a.every(r=>!r.missing)?'✓':i+1})
}
let receipt,reading=false,staleProgress=!navigator.onLine,progressSeq=0
 document.addEventListener('change',ev=>{
  if(ev.target.id==='stepJump')document.querySelectorAll('nav button')[ev.target.selectedIndex]?.click()
 })
 window.addEventListener('offline',()=>{
  progressSeq++;reading=false;receipt=null;staleProgress=true
  if(d?.outbox)paintProgress()
 })
 window.addEventListener('online',()=>{if(!offline&&d?.outbox)updateProgress()})
function docsStatus(){
 const x=d.outbox,r=receipt?.rev===d.rev?receipt:null
 if(x){
  const view=progressView(navigator.onLine,staleProgress,reading,!!r)
  if(view==='offline'||view==='failed')return '<div id="docstate" role="status">'+tip((view==='failed'?'Chưa kiểm tra được trạng thái.':'Đang mất mạng.')+' Trạng thái Docs và Classroom có thể đã thay đổi. Không nộp lại. Khi có mạng, hãy kiểm tra lại.')+b('Kiểm tra trạng thái','docs')+'</div>'
  if(view==='waiting'){
   if(!reading)queueMicrotask(updateProgress)
   return '<div id="docstate" role="status" aria-busy="true">'+tip('Đang kiểm tra trạng thái trên Google Docs và Classroom…')+tip('Bạn không cần gửi lại bài.')+'</div>'
  }
 }
 let state=r?.delivery||x?.delivery
 const msg=state==='received'?'Google Docs đã cập nhật.':state==='delay'?'Đã nhận bài. Đang cập nhật Google Docs.':state==='denied'?(review?'Chưa cập nhật Docs. Hãy kiểm tra quyền sửa và dòng trạng thái dưới nút Mở bài tập Writing trong bản cá nhân. Không nộp lại.':'Bài đã lưu. Giảng viên cần kiểm tra quyền và vùng cập nhật Docs.'):'Chưa rõ kết quả cập nhật Docs. Chỉ kiểm tra lại trạng thái.'
 const labels={done:'Đã nộp trên Classroom.',homework:'Đã nhận phần Writing. Hãy kiểm tra các phần còn lại trước khi nộp cả Homework.',submit:'Đã nhận phần Writing. Hãy mở Classroom để nộp bài.',resubmit:'Đã nhận bản sửa. Hãy mở Classroom để gửi lại.',review:'Classroom đang giữ bản đã nộp. Kiểm tra trạng thái trước khi gửi bản sửa.'}
 const text=review&&d.status==='returned'&&r?.classroom==='TURNED_IN'?(r.multi===true?'Homework có nhiều phần. Bạn đã trả Writing trên webapp. Chỉ trả cả Homework trên Classroom khi các phần khác đã sẵn sàng.':r.multi===false?'Bài này chỉ có Writing. Bạn đã trả trên webapp. Mở Classroom để trả bài cho học viên.':'Bạn đã trả phần Writing trên webapp. Hãy mở Classroom để kiểm tra và trả bài.'):review?'Classroom · '+({TURNED_IN:'Đã nộp',RETURNED:'Đã trả',CREATED:'Đã giao',NEW:'Đã giao'}[r?.classroom]||'Đang xác minh'):d.status==='returned'?'Giảng viên đã nhận xét. Xem góp ý trước khi sửa.':labels[r?.action]||'Chưa xác nhận được trạng thái Classroom.'
 const caption=review||r?.action==='done'?'Xem bài trên Classroom':r?.action==='homework'?'Quay lại Homework trên Classroom':'Mở bài trên Classroom'
 return '<div id="docstate">'+(x?tip(h(msg))+tip(h(text))+(r?.url?'<p><a target="_blank" rel="noopener noreferrer" href="'+h(r.url)+'">'+caption+'</a></p>':'')+b('Kiểm tra trạng thái','docs'):'')+'</div>'
}
async function updateProgress(){
 if(!transition.allow('progress')||revoked||reading||!d||!nonce)return
 const seq=++progressSeq,rev=d.rev,who=owner
 reading=true
 try{
  if(d.outbox&&receipt?.rev!==rev)paintProgress()
  if(!navigator.onLine)throw Error('offline')
  const r=await api({op:'progress',who,L})
  if(seq!==progressSeq||rev!==d.rev||owner!==who||revoked)return
  reading=false;staleProgress=r.rev!==rev
  receipt=staleProgress?null:r
  paintProgress()
 }catch{
  if(seq!==progressSeq||rev!==d?.rev||owner!==who||revoked)return
  receipt=null;reading=false;staleProgress=true;paintProgress()
 }finally{if(seq===progressSeq)reading=false}
}
function paintProgress(){
  const el=$('#docstate')
  if(!el)return
  const t=document.createElement('div')
  t.innerHTML=docsStatus()
  const next=t.firstChild
  if(next.innerHTML===el.innerHTML)return
  const active=document.activeElement
  const anchor=el.contains(active)?active:null
  const before=anchor?.getBoundingClientRect().top
  const target=anchor&&(anchor.matches('a')?next.querySelector('a'):next.querySelector('[data-action="docs"]'))
  el.replaceWith(next)
  if(target){
   target.focus({preventScroll:true})
   window.scrollBy(0,target.getBoundingClientRect().top-before)
  }

}
setInterval(updateProgress,15000)
window.addEventListener('focus',updateProgress)
function summary(){
 let rows=required(),n=rows.filter(r=>r.missing).length
 const status=!trial&&['assigned','teacher'].includes(mode)?docsStatus():''
 const statusFirst=d.status==='sent'||(review&&d.status==='returned')
 return box((statusFirst?status:'')+rows.map(r=>'<div class="row result">'+b(r.label,'go:'+r.p+':'+r.s,'link')+'<span>'+r.status+'</span></div>').join('')+
 (trial||mode!=='assigned'?'':lock()?tip('Bản đã nộp được giữ nguyên.'):n?tip('Còn '+n+' mục trước khi nộp. Check từng mục và sửa đúng hoặc xác nhận đã xem đáp án mẫu sau ba lần sai.')+b('Tới mục cần làm','gap','primary')+b('Nộp bài','submit','','disabled'):tip('Bạn đã hoàn thành các mục bắt buộc.')+b(d.status==='returned'?'Nộp bản sửa':'Nộp bài','submit','primary'))+
 (d.submissions.length?'<p>Đã nhận bài của '+(review?displayName:'bạn')+' · '+d.submissions.at(-1).time+'</p>'+'':'')+
 (!review&&L===1&&!n?tip('Brainstorm mở riêng từ bài được giao trên Classroom.'):'')+
 (!review&&L===2?'<div class="ideaShortcut">'+tip('Chốt ý tưởng là bước riêng để chuẩn bị cho Handout. Không bắt buộc khi nộp bài.')+b('Tới Chốt ý tưởng','go:5','link')+b('Xem các ý đã chọn','preview')+'</div>':'')+
 (statusFirst?'':status))
}

function dashboard(){
 if(L>2)return box('<a href="./">← Danh sách bài</a> · Bản xem của học viên '+owner)
 return box('Bài học viên '+[role].map(w=>{const x=load(w),rows=required(x)
 return `<div class="row result"><b>${displayName+h(studentHint)}</b><span>${rows.filter(t=>!t.missing).length}/${rows.length} mục · ${(x.status==='sent'&&x.submissions.length>1?'Đã nộp bản sửa':x.status==='draft'&&!hasAnswer(x)?'Chưa bắt đầu':stateLabel[x.status])} · ${['Tự đúng','Sửa đúng','Đã xem đáp án mẫu'].map(s=>s+' '+rows.filter(r=>r.status===s).length).join(' · ')}</span></div>`}).join('')+tip(d.status==='sent'?'Bạn đang xem bài đã nộp của học viên.'+(page===names.length-1?'':' Mở Kết quả chung để viết nhận xét chung.'):d.status==='returned'?'Đã trả bài. Bạn có thể xem lại nhận xét.':'Học viên chưa nộp. Bạn có thể nhận xét sau khi học viên nộp bài.'))
}
function noteLabel(id){
 const [step,part]=id.split('-').map(Number)
 const suffix=L===1&&step===1?['','Nhận định','it','solution','Mức độ','Diễn đạt'][part]:''
 return (names[step]||'Nhận xét')+(suffix?' · '+suffix:'')
}
function handoutTargets(rows){
 if(!Array.isArray(rows))throw Error('targets')
 if(!rows.length)return tip('Bạn có thể tiếp tục khi giáo viên giao Handout.')
 const links=rows.map(t=>{
  if(typeof t?.url!=='string'||!t.url.trim()||!t.label||!t.id)throw Error('target')
  const url=new URL(t.url,location.href)
  if(!['http:','https:'].includes(url.protocol)||url.username||url.password)throw Error('target')
  return box('<b>Đích · Handout</b>'+tip(h(t.label))+'<a class="primary" rel="noreferrer" href="'+h(t.url)+'">Mở Handout Phát triển lập luận</a>')
 })
 return (links.length>1?tip('Chọn lượt Handout bạn muốn mở.'):'' )+links.join('')
}
let returning=false
function reviewMessage(text){
 const status=$('#commentSave')
 if(!status)return
 status.textContent=text
 status.scrollIntoView({block:'nearest'})
}
async function returnWork(){
 if(returning||trial||!review||d.status!=='sent'||frozen||revoked)return
 const target=d,id=d.submissions.at(-1)?.id,seq=serial
 const notes=Object.entries(d.comments).filter(([,v])=>v.trim())
 if(!notes.length){
  $('[data-comment]')?.focus()
  return reviewMessage('Nhập nhận xét trước khi trả bài.')
 }
 const ready=()=>target===d&&!revoked&&!frozen&&!conflict&&!unwritten&&!saving&&!trackedPending()&&
  id&&id===d.submissions.at(-1)?.id&&seq===serial&&d.status==='sent'&&transition.allow('return')
 returning=true
 try{
  await pending
  if(!ready())return reviewMessage('Chưa thể trả bài. Kiểm tra phần nhận xét đã lưu và bản nộp.')
  const message='Trả bản '+d.submissions.length+' cho '+identityText+studentHint+' · Lesson '+L+' · '+deliveryLabel+'?'
  if(!await askUser(message,'Xác nhận trả bài',notes.map(([key,note])=>'<p><b>'+h(noteLabel(key))+'</b><br>'+h(note)+'</p>').join('')))return
  if(!ready())return reviewMessage('Bài hoặc nhận xét đã thay đổi. Hãy xem lại trước khi trả.')
  const field=$('[data-comment]')
  field.readOnly=true
  for(const action of ['return','saveComment'])$('[data-action="'+action+'"]').disabled=true
  enqueue('return')
  await pending
 }finally{returning=false}
}
function reviewer(){
 return box(`<h3>${page===names.length-1?'Nhận xét chung':'Nhận xét · '+noteLabel(ck())}</h3><p><b>${displayName}${h(studentHint)} · ${classroom}</b> · ${h(deliveryLabel)} · ${d.submissions.length?'Bản nộp '+d.submissions.length+' · '+(d.status==='sent'&&d.submissions.length>1?'Đã nộp bản sửa':stateLabel[d.status]):'Chưa nộp'}</p><label>${page===names.length-1?'Góp ý cho toàn bài':'Góp ý cho phần này'}<textarea data-comment ${d.status==='sent'?'':'disabled'} rows="4" placeholder="${d.status==='sent'?'Nhập nhận xét…':d.status==='returned'?'Đã trả bài':'Chờ học viên nộp bài'}">${h(d.comments[ck()])}</textarea></label>
 ${b('Lưu nhận xét','saveComment','',d.status==='sent'?'':'disabled')} ${b('Trả bài','return','primary',d.status!=='sent'?'disabled':'')}
 ${d.status==='sent'?'<span role="status" id="commentSave"></span>':''}
 ${tip(d.status==='sent'?'Nhận xét tự lưu. Bạn có thể bấm Lưu nhận xét để lưu ngay. Chỉ trả khi đã xem lại.':d.status==='returned'?'Bạn đã trả nhận xét cho bản này trên webapp. Khi học viên nộp bản sửa, bạn có thể nhận xét tiếp.':'Chờ học viên nộp bài để trả nhận xét.')}
 ${d.submissions.length>1?detail('Những câu đã sửa',Object.entries(d.submissions.at(-1).v).filter(([k,v])=>d.submissions.at(-2).v[k]!==v).map(([k,v])=>'<p>'+h(d.submissions.at(-2).v[k])+' → '+h(v)+'</p>').join('')||'Đối chiếu các lựa chọn trong hai bản nộp.'):''}
 ${d.submissions.map((t,i)=>detail('Bản nộp '+(i+1)+' · '+t.time,h(t.snap))).join('')}`)
}
const elPrior=()=>document.querySelector('[data-action="prior"]')
function draw(keep=false){
 if(revoked)return
 let y=scrollY
 let area=L===1?lesson1():L===2?lesson2():L===3?handout():intro(),z=data()
 if(review)area=area.replaceAll('>Câu trả lời của bạn<','>Câu trả lời của học viên<')
 let last=page===names.length-1
 let id=L===1&&page>=4&&page<7?'Đánh giá Task Response':names[page]
 $('#root').innerHTML=`<header><div class="brand"><img alt="IZONE" src="./assets/logo.png"><div><b>Writing</b><small>${L===3?'Handout trên lớp':'Homework'}</small></div></div>
 <div class="choices"><a href="./">← Danh sách bài</a>${b('Lịch sử bài làm','history','link')}${b('Đề bài','prompt','link')}${L<3?b(review?'Đổi tài khoản':'Đổi tài khoản','role','link'):''}${b('⋯','options','','aria-label="Tùy chọn"')}</div></header>
 <div class="strip"><span><b>${trial?'GV làm thử':mode==='preview'?'GV '+teacherName:displayName+h(studentHint)}</b> · ${classroom} · ${L===3?'Handout':'Lesson '+(L===4?3:L)} · ${trial?'Dữ liệu riêng':({teacher:'GV xem bài',assigned:'Bài được giao',preview:'GV làm thử',practice:'Tự luyện'})[mode]} · ${h(deliveryLabel)}</span><span id="saved" role="status">${conflict?'Chưa đồng bộ':saving?'Đang lưu…':savedAt|| (review?(d.status==='sent'?'Nhận xét tự lưu':'Chỉ xem bài'):(d.rev?'Đã lưu bài':'Bài làm tự lưu'))}</span><button data-action="retry" id="retry" ${conflict?'':'hidden'}>Thử lại</button></div>
 <div class="layout"><nav><small>${trial?'Bản làm thử của GV':review?'Bài của '+displayName:'Bài học của bạn'}</small><h3>Fast Food</h3>${names.map((name,i)=>b('<i>'+(i+1)+'</i>'+name,'go:'+i,page===i?'current':'',page===i?'aria-current="step"':'')).join('')}</nav><div class="stepTools"><label>Chọn bước <select id="stepJump">${names.map((v,i)=>'<option value="'+i+'" '+(page===i?'selected':'')+'>'+h(v)+'</option>').join('')}</select></label>${L===2&&page<5?b('Chốt ý tưởng','go:5','link'):''}${page===names.length-1?'':b('Kết quả chung','summary','link')}</div>
 <div class="workspace" data-intro="${L===2&&!page&&!review}"><small class="kicker">WRITING ${L===3?'HANDOUT':'HOMEWORK'} · ${review?'GIẢNG VIÊN':(d.status==='sent'&&d.submissions.length>1?'Đã nộp bản sửa':stateLabel[d.status]).toUpperCase()}</small>
 <h1>${title} · Fast Food</h1>
 ${review?dashboard()+(L<3?b('Tới phần nhận xét','toNote','link'):''):''}
 ${!review&&d.reviews.length?box((d.status==='sent'?'<b>Nhận xét cho bản trước</b>':'<b>Giảng viên đã trả bài</b>')+Object.entries(d.reviews.at(-1).notes).map(([k,s])=>'<div>'+b(h(noteLabel(k)),'go:'+k.replace('-',':'),'link')+' '+h(s)+'</div>').join(''),'note'):''}
 ${d.status==='sent'&&!review?box('✓ Đã nhận bài của bạn. Bạn có thể xem lại từng phần.','note'):''}
 <div class="work"><main>${heading(page+1,id)}${area}
 <div class="actions">${page?b('Quay lại','back','link'):''}<div>${z&&!lock()?b(label(),'check','primary',busy()?'disabled':''):''} ${L===2&&page===5?b('Xem các ý đã chọn','preview','primary'):''} ${!last?b(L===2&&page===5?'Kết quả chung':L===2&&page===4?'Chốt ý tưởng':'Tiếp tục','next',z||L===2&&page===5?'':'primary'):''}</div></div></main>
 ${L<3?'<aside>'+(review?reviewer():'')+(z||review?comments():box('<h3>Hướng dẫn</h3>'+tip(last?'Chọn một mục để xem lại bài làm.':L===1?'Xem các phần đánh dấu, rồi thử đánh giá ba phương án.':!page?'Bạn có thể bắt đầu mà chưa làm Lesson 1.':'Chọn các idea bạn muốn phát triển.')) )+'</aside>':''}</div></div></div>`
 navState()
 if(activeNotice)drawNotice()
 if(frozen)freezePage()
 if(!keep){scrollTo(0,0);const n=$('nav .current');$('nav').scrollLeft=n.offsetLeft-18}else scrollTo(0,y)
}

function goToMissing(){
 const row=required().find(r=>r.missing)
 if(!row)return
 go(row.p,row.s)
 const heading=$('main h2')
 heading.tabIndex=-1
 heading.focus({preventScroll:true})
 heading.scrollIntoView({block:'start',behavior:'instant'})
}
function go(i,s=1){
 page=i;sub=s;undo=null;sel=null
 lastComment=null
 if(!review&&!lock()){d.page=i;d.sub=s}
 draw()
 remember()
}
function openLesson(n){
 if(![1,2].includes(Number(n)))return toast('Bài này chưa mở ở đây.')
 location.assign(context.back)
}
function importDialog(){
 let a=selected(load(owner,2))
 popup('<h2>Chọn idea để đưa vào dàn ý</h2>'+a.map((t,i)=>box('<p>'+h(t.value)+'</p>'+tip(t.place||'Chưa xếp thân bài')+slots.map((k,j)=>b('Thân '+(1+Math.floor(j/2))+' · Ý '+(j%2+1),'insert:'+i+':'+k,'',Object.values(d.imports).includes(t.id)?'disabled':'')).join(' '))).join('')+tip('Mỗi idea chỉ được nhập một lần. Ô đã có nội dung sẽ được hỏi trước.'))
}
function mark(){
 const s=window.getSelection()
 if(!s.rangeCount||s.isCollapsed)return false
 const r=s.getRangeAt(0),target=r.startContainer.parentElement.closest('.selectable,.passage')
 if(!target||!target.contains(r.endContainer)||lock())return false
 let ids=[...target.querySelectorAll('[data-index],[data-word]')].filter(e=>r.intersectsNode(e)).map(e=>Number(e.dataset.index??e.dataset.word))
 if(!ids.length)return false
 if(target.dataset.pick){d.p[target.dataset.pick]=ids;persist()}else sel=[ids[0],ids.at(-1)]
 s.removeAllRanges();draw(true);return true
}
document.addEventListener('mouseup',e=>{if(mark()){window.dragged=true;setTimeout(()=>window.dragged=false,40)}})
document.addEventListener('input',e=>{
 const t=e.target
 if(t.hasAttribute('data-comment')&&review){
  if(t.disabled||t.readOnly||d.status!=='sent'||trial||t!==$('[data-comment]'))return
  d.comments[ck()]=t.value
  if(!enqueue('note',{id:ck(),note:t.value}))reviewMessage('Chưa lưu được. Sao chép nhận xét trước khi tải lại để đối chiếu.')
  return
 }
 if(!t.dataset.field||lock())return
 let k=t.dataset.field;d.v[k]=t.value
 if(L===2&&page===2)for(let g of d.groups.c)d.seen[g.id]??=chain(g)
 if(L===3){if(!t.value){d.removed[k]=true;delete d.imports[k]}$('button[data-action="link:4"]')?.remove()}
 if($('#stale')&&d.checks[ck()]?.length)$('#stale').textContent='Bạn vừa sửa phần này. Hãy Check lại.'
 persist();navState();if($('#stale')&&historyRows().length)$('#stale').textContent=rules.current(historyRows().at(-1),data()?.source)?'':'Bài đã thay đổi. Nhận xét cũ chỉ áp dụng cho bản đã gửi.'
})
document.addEventListener('change',e=>{
 let k=e.target.dataset.idea;if(!k||lock())return
 if(e.target.checked)d.selected.push(k);else d.selected=d.selected.filter(x=>x!==k)
 persist();draw(true)
})
document.addEventListener('click',async e=>{
 let btn=e.target.closest('[data-action]');if(!btn||window.dragged)return
 const [a,k,t,u,w]=btn.dataset.action.split(':'),i=Number(k),j=Number(t),n=Number(u),g=d.groups[k]?.[j]
 if(revoked||returning&&a!=='close')return
 if(review&&unwritten&&!['retry','close','toNote'].includes(a))return reviewMessage('Sao chép nhận xét chưa lưu trước khi tải lại để đối chiếu.')
 if(review&&saving&&['go','sub','back','next','summary','history','student'].includes(a)){
  const seq=serial
  await pending
  if(!btn.isConnected||seq!==serial||returning||revoked||frozen||conflict||saving||unwritten)return
 }
 if(frozen&&!['go','sub','back','next','docs','toNote','close','logout','retry','sample','explain'].includes(a))return freezePage()
 if(a==='history'){
  await pending
  if(conflict||unwritten||saving||trackedPending())return toast('Hãy kiểm tra trạng thái lưu trước khi mở lịch sử.')
  remember()
  return window.Recovery.open({role:review?'teacher':'student',api:q=>historyCall(q,L,owner,nonce),L,who:owner,identity:identityText})
 }
 if(a==='close')return $('#modal').close()
 if(a==='retry'){
  if(review&&unwritten){
   if(!confirm('Bạn đã sao chép nhận xét chưa lưu và muốn tải lại để đối chiếu?'))return
   unwritten=false
  }else if(unwritten){showLocal();warnDraft();if(unwritten)return}
  return location.reload()
 }
 if(a==='merge'){
  if(lock()||d.status!=='draft')return
  const selected=[]
  for(let n=0;n<choices.length;n++){
   const val=$('input[name="pick'+n+'"]:checked')?.value
   if(val==null){$('#pickError').textContent='Hãy chọn bản muốn giữ cho từng phần.';return}
   if(val==='0')selected.push({key:choices[n].key,position:$('#place'+n)?.value})
  }
  let merged
  try{merged=selected.length?Selective.apply(patch(),heldPatch,L,selected):patch()}
  catch{$('#pickError').textContent='Không khớp ô cần khôi phục. Hai bản vẫn được giữ. Hãy tải lại để đối chiếu.';return}
  if(!safeWrite({patch:merged,rev:d.rev,at:Date.now()})){$('#pickError').textContent='Không lưu được trên trình duyệt. Giữ trang này mở.';return}
  Object.assign(d,merged)
  const old=heldKey
  $('#modal').close()
  // Keep the selected text on screen even when the next save fails.
  draw(true)
  persist();await pending
  if(!conflict&&!frozen&&!unwritten){drop(old);draw(true);recover()}
  return
 }
 if(a==='recover')return recover()










 if(a==='toNote'){const target=$('[data-comment]');target.scrollIntoView({block:'center'});if(!target.disabled)target.focus({preventScroll:true});return}
 if(a==='summary'){Array.from(document.querySelectorAll('nav button')).at(-1)?.click();return}
 if(a==='docs'){await updateProgress();return}
 if(a==='prompt')return popup(question())
 if(a==='options')return popup('<h3>Tài khoản</h3>'+tip('Khi mất mạng, đợi xác nhận đồng bộ trước khi đổi thiết bị.')+b('Đối chiếu nháp','recover')+b('Đổi tài khoản','switch','link'))
 if(a==='role'||a==='switch'){
  if(revoked||!transition.start())return
  if(modal.open)modal.close()
  await pending
  if(revoked)return
  if(!transition.ready(saving,conflict,unwritten,trackedPending())){
   $('#retry').hidden=false
   return toast('Chưa đổi tài khoản. Hãy kiểm tra phần chưa lưu trước khi rời bài.')
  }
  const root=$('#root')
  root.inert=true
  try{await context.logout()}
  catch(err){
   if(!revoked){transition.cancel();root.inert=false;$('#retry').hidden=false;toast('Chưa đổi tài khoản. Hãy kiểm tra kết nối rồi thử lại.')}
   return
  }
  transition.stop();revoked=true;nonce=''
  return
  return
 }
 if(a==='student'&&review){await pending;if(k!==role)return;if($('#modal').open)$('#modal').close();owner=k;d=load();go(0);return}
 if(a==='go')return go(i,j||1)
 if(a==='next')return L===1&&page===1&&sub<5?go(page,sub+1):go(page+1)
 if(a==='back')return L===1&&page===1&&sub>1?go(page,sub-1):go(page-1)
 if(a==='sub')return go(1,i)
 if(a==='example'){$$('#example mark').forEach(m=>m.classList.toggle('emphasis',i<2&&+m.classList.contains('green')===i));$('#explain').textContent=i>1?'Keyword này bị bỏ sót trong cả hai thân bài.':'Xem các cụm được khoanh bên dưới.';return}
 if(a==='try'){$('#try').textContent=k==='yes'?'Đúng rồi. Đây là vấn đề sức khỏe.':'Hãy tìm keyword chỉ vấn đề cần giải quyết.';return}
 if(a==='read'&&!review&&!lock()){if(!busy()){checking=ck();btn.disabled=true;enqueue('read',{id:ck(),token:k})}return}
 if(a==='editAI'&&review){
 let field=$('[data-comment]'),txt=historyRows()[i].jobs.map(j=>message(j.answer)).join('\n')
 field.value=field.value?field.value+'\n'+txt:txt;field.dispatchEvent(new Event('input',{bubbles:true}));field.focus();return}

 if(a==='jump'){
 let r=historyRows()[i],job=r.jobs[j],ans=job.answer
 if(!rules.current(r,data().source))return toast('Đây là nhận xét của bản trước.')
 if($('#modal').open)$('#modal').close()
 let field=job.fields[Math.max(0,Number((ans.at||'').split('/')[2]||1)-1)]||job.fields[0]
 if(L===2&&page===3&&(ans.quote||'').endsWith(v(job.fields[1])))field=job.fields[1]
 let el=$('[data-field="'+field+'"]')
 if(ans.source&&ans.source!=='text'){
 let body=$('[data-body="'+(Number(ans.source.slice(-1))-1)+'"]')
 el=[...body.querySelectorAll('button')].find(x=>x.textContent.includes(ans.quote)||ans.quote.includes(x.textContent))||body
 }
 el?.scrollIntoView({block:'center'});el?.focus({preventScroll:true});el?.classList.add('trace');setTimeout(()=>el?.classList.remove('trace'),3500);return
 }
 if(a==='prior'){
  const panel=btn
  panel.disabled=true
  await pending
  if(!panel.isConnected||revoked)return
  if(conflict||unwritten){panel.disabled=false;return $('#priorState').textContent='Hãy đồng bộ nháp trước khi tải lại.'}
  $('#priorState').textContent='Đang tải lại…'
  try{
   const ret=await api({op:'boot',L,who:owner})
   if(panel.isConnected&&!revoked&&!frozen){
    if(ret.records?.[owner+'.'+L]?.key!==owner||ret.teacher!==review||
      ret.records[owner+'.'+L].attempt!==d.attempt||review&&(ret.reviewerRef||'')!==reviewerRef)
     throw Error('changed')
    previous=ret.previous
    const template=document.createElement('template')
    template.innerHTML=lesson2()
    const details=template.content.querySelector('details')
    details.open=true
    panel.closest('details').replaceWith(details)
    elPrior().focus({preventScroll:true})
    $('#priorState').textContent='Đã tải lại phần đối chiếu Lesson 1.'
   }
  }catch{if(panel.isConnected&&!revoked)$('#priorState').textContent='Chưa tải được Lesson 1. Hãy thử lại.'}
  finally{if(panel.isConnected&&!frozen)panel.disabled=false}
  return
 }
 if(a==='link'){await pending;if(!conflict)openLesson(i);return}
 if(a==='preview'){
  const chosen=selected(d)
  const summary='<h2>Các ý đã chọn</h2>'+tip('Nguồn · Brainstorm · '+h(deliveryLabel)+(trial?' · Bản làm thử của GV':''))+
    (chosen.map(t=>box(h(t.value)+tip(t.place||'Chưa xếp thân bài'))).join('')||tip('Chưa chọn ý. Bạn vẫn có thể tự viết trong Handout.'))
  if(review||!context.targets)return popup(summary)
  const current=serial
  const valid=()=>btn.isConnected&&!revoked&&!frozen&&current===serial&&transition.allow('targets')
  await pending
  if(!valid())return
  if(saving||unwritten||conflict||trackedPending())return popup(summary+tip('Hãy lưu xong hoặc xử lý bản nháp trước khi mở Handout.'))
  if($('#modal').open)return
  popup(summary+'<div id="destinations" role="status">Đang tìm lượt Handout…</div>')
  const region=$('#destinations')
  try{
   const dests=await context.targets()
   if(!valid()||!region.isConnected||!$('#modal').open)return
   if(saving||conflict||unwritten||trackedPending())return region.textContent='Hãy kiểm tra bản lưu trước khi mở Handout.'
   region.innerHTML=(chosen.some(t=>!t.place)?tip('Chỉ các ý đã xếp vào thân bài mới có thể chuyển. Đóng cửa sổ để chọn thân bài.'):'')+handoutTargets(dests)
   return
  }catch(error){
   if(error.stale||[401,403,410].includes(error.status)){
    revoked=true;transition.stop();document.body.replaceChildren();location.replace(context.back);return
   }
   if(valid()&&region.isConnected)region.textContent='Chưa tải được Handout. Đóng cửa sổ và thử lại khi có mạng.'
   return
  }
 }
 if(a==='chunk'){sel=[i,j];draw(true);$('.palette').scrollIntoView({block:'nearest'});return}
 if(a==='saveComment'&&review){if(d.status==='sent')enqueue('note',{id:ck(),note:d.comments[ck()]||''});return}
 if(a==='return')return returnWork()
 if(lock())return
 if(a==='check')return runCheck()
 if(a==='gap'){goToMissing();return}
 if(a==='submit'){if(!trial&&!required().some(r=>r.missing)){btn.disabled=true;enqueue('submit')}return}
 if(a==='part'){let z=arr(k);d.p[k]=z.includes(j)?z.filter(m=>m!==j):[...z,j].sort((a,b)=>a-b)}
 if(a==='choice')d.v[k]=t
 if(a==='deselect')sel=null
 if(a==='tag'&&sel){
 undo=structuredClone(d);let m=d.marks[page-4]??={},remove=m[sel[0]]?.includes(i)
 for(let f=sel[0];f<=sel[1];f++){
 let prior=m[f]||[],next=k==='clear'?[]:remove?prior.filter(x=>x!==i):i===6?[6]:[...new Set([...prior.filter(x=>x!==6),i])]
 if(next.length)m[f]=next;else delete m[f]
 }}
 if(a==='undo'&&undo){d={...undo,rev:d.rev,checks:d.checks,v:d.v};undo=null;sel=null}
 if(a==='add')d.groups[k].push({id:uid(),nodes:[uid()]})
 if(a==='node')g.nodes.splice(n+1,0,uid())
 if(a==='move'){let z=n+Number(w);[g.nodes[n],g.nodes[z]]=[g.nodes[z],g.nodes[n]]}
 if(a==='remove'||a==='delete'){
 if(!confirm('Bỏ phần này khỏi bài làm? Bạn có thể hoàn tác ngay sau đó.'))return
 undo=structuredClone(d);if(a==='remove')d.groups[k].splice(j,1);else g.nodes.splice(n,1)
 }
 if(a==='seen')d.seen[d.groups.c[i].id]=chain(d.groups.c[i])
 if(a==='opinion'){if(v('opinion')&&!confirm('Thay quan điểm hiện tại bằng quan điểm đã chọn ở Brainstorm?'))return;d.v.opinion=load(owner,2).v.opinion}
 if(a==='import')return importDialog()
 if(a==='insert'){
 let x=selected(load(owner,2))[i]
 if(!x||Object.values(d.imports).includes(x.id))return toast('Idea đã thay đổi hoặc đã nhập.')
 if(!rules.importable(v(t),d.removed[t],Object.values(d.imports),x.id)&&!confirm('Ô này '+(v(t)?'đang có “'+v(t)+'”':'đã được xóa')+'. Dùng idea mới thay thế?'))return
 d.v[t]=x.value;d.imports[t]=x.id;$('#modal').close()
 }
 if(a==='body'){let r=v('s'+(i*2-1)),s=v('s'+i*2);if(!r.trim()||!s.trim())return toast('Hãy nhập đủ hai idea của thân bài '+i);d.v['ok'+i]=r+'|'+s}
 if(a==='align'){
 if(!v('opinion')||!slots.every(k=>v(k).trim())||v('ok1')!==v('s1')+'|'+v('s2')||v('ok2')!==v('s3')+'|'+v('s4'))return toast('Chọn quan điểm và Check cả hai thân bài hiện tại.')
 if(!await askUser('Bạn xác nhận hai thân bài đúng thứ tự và phù hợp với quan điểm đã chọn?','Xác nhận dàn ý'))return
 d.v.aligned=outline()
 }
 if(persist())draw(true)
})
window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()})

let activeNotice=null
function drawNotice(){
 const bar=$('#draftNotice')
 if(!bar)return
 const [text,action]=activeNotice||['','']
 if(bar.firstElementChild.textContent!==text)bar.firstElementChild.textContent=text
 bar.lastElementChild.textContent=action
 bar.hidden=!activeNotice
 const top=$('#saved'),retry=$('#retry')
 if(activeNotice&&top){
  if($('#commentSave'))$('#commentSave').textContent=''
  top.textContent=text
  top.setAttribute('aria-live','off')
  retry.hidden=false
  retry.textContent=action
 }else if(top)top.removeAttribute('aria-live')
 scheduleWritingView()
}
function warnDraft(){
 activeNotice=draftNotice(unwritten,trackedPending(),!review)
 drawNotice()
}
function mountNotice(){
 if(!$('#root')||$('#draftNotice'))return
 const bar=document.createElement('div')
 bar.id='draftNotice'
 bar.hidden=true
 bar.innerHTML='<span role="status" aria-live="polite"></span><button type="button" data-action="retry"></button>'
 bar.addEventListener('pointerdown',event=>event.preventDefault())
 document.body.append(bar)
}
mountNotice()

boot().catch(e=>{if(e.message!=='session'){$('#root').innerHTML='<main class="card">Chưa mở được bài. <a href="./">Về danh sách bài</a></main>';console.error(e)}})


function keepWritingVisible(){
 const target=document.activeElement
 const bar=$('#draftNotice')
 if(bar&&!bar.hidden)bar.style.top=((window.visualViewport?.offsetTop||0)+4)+'px'
 if(!(target instanceof HTMLTextAreaElement)||target.readOnly||(innerWidth>760&&!activeNotice))return
 const viewport=window.visualViewport
 const {top,bottom}=target.getBoundingClientRect()
 const inset=activeNotice?($('#draftNotice')?.offsetHeight||0)+6:0
 const shift=fieldShift(top,bottom,(viewport?.offsetTop??0)+inset,(viewport?.height??innerHeight)-inset)
 if(shift)window.scrollBy({top:shift,behavior:'instant'})
}
let writingFrame
function scheduleWritingView(){
 cancelAnimationFrame(writingFrame)
 writingFrame=requestAnimationFrame(keepWritingVisible)
}
document.addEventListener('focusin',scheduleWritingView)
window.addEventListener('resize',scheduleWritingView)
window.visualViewport?.addEventListener('resize',scheduleWritingView)
