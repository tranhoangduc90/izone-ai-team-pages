'use strict'
const el = id => document.getElementById(id)
const key = 'izone.case.uniform.v1'
const fresh = () => ({stage:'locked',role:'teacher',hint:'',sent:'',choice:'',log:[]})
let state = fresh()
try {
  const saved = JSON.parse(sessionStorage.getItem(key))
  if (saved && ['locked','open','retry','done'].includes(saved.stage) &&
      Array.isArray(saved.log) && ['teacher','student'].includes(saved.role)) state = saved
} catch {}
function save(){
  try {sessionStorage.setItem(key,JSON.stringify(state))}
  catch {el('saved').textContent='Không lưu được khi tải lại. Hãy giữ tab này.'}
}
function render(focus=true){
  const {stage,role,log,choice}=state
  const teacher=role==='teacher', open=stage==='open', done=stage==='done'
  const locked=!open&&!done
  for(const id of ['teacher','student']) el(id).setAttribute('aria-pressed',id===role)
  el('status').classList.toggle('ok',!locked)
  const title=done?'Đã hoàn thành phân tích đề':open?'Đã mở · Còn 1 lượt sửa':
    stage==='locked'?'Tạm khóa · 3/3 lần chưa đạt':'Tạm khóa · Đã dùng hết lượt bổ sung'
  const sub=done?'Minh An đã xác định đủ hai quan điểm và ý kiến cá nhân.':
    open?(teacher?'Đã cấp một lượt cho Minh An. Chuyển vai để kiểm tra.':'Đọc lại yêu cầu và chọn cách phân tích phù hợp.'):
    teacher?(stage==='retry'?'Hãy hỏi về quyền tự chọn trang phục trước khi mở lại.':'Xem ba lần làm và hướng dẫn Minh An trước khi mở thêm lượt.'):
    'Em cần liên hệ giảng viên để được hướng dẫn và mở thêm lượt ở bước này.'
  const strong=document.createElement('strong'),p=document.createElement('p')
  strong.textContent=title;p.textContent=sub;el('status').replaceChildren(strong,p)
  el('coach').hidden=!(teacher&&locked)
  el('hint').value=state.hint
  el('message').hidden=!state.sent || (teacher&&locked)
  el('note').textContent=state.sent
  el('answer').hidden=teacher||!open
  for(const radio of document.querySelectorAll('input'))radio.checked=radio.value===choice
  const next=el('next')
  next.disabled=!teacher&&open&&!choice
  next.textContent=done?'Làm lại demo':teacher?(open?'Xem ở vai học viên':'Mở thêm 1 lượt'):
    open?'Nộp phân tích mẫu':'Chuyển sang giảng viên'
  el('tip').textContent=done?'Đã dùng lượt bổ sung. Có thể thực hành lại từ đầu.':
    teacher&&locked?'Chỉ mở bước phân tích đề. Lịch sử các lần trước được giữ lại.':
    !teacher&&open?(choice?'Khi nộp, em sẽ dùng 1 lượt.':'Chọn một phương án trước khi nộp.'):''
  el('log').replaceChildren()
  log.forEach((answer,i)=>{
    const row=document.createElement('p')
    row.textContent='Lần '+(i+4)+(answer==='both'?' · Đạt — Đủ hai phía và lập trường.':' · Cần sửa — Vẫn thiếu quan điểm về tự chọn trang phục.')
    el('log').prepend(row)
  })
  save()
  if(focus)el('action').focus()
}
function role(value){state.role=value;render()}
el('teacher').onclick=()=>role('teacher')
el('student').onclick=()=>role('student')
el('hint').oninput=e=>{state.hint=e.target.value;el('saved').textContent='Đã lưu nháp trong tab này.';save()}
el('inspect').onclick=()=>{el('source').scrollIntoView({block:'start'});document.querySelector('summary').focus({preventScroll:true})}
for(const input of document.querySelectorAll('input'))input.onchange=()=>{
  state.choice=input.value;el('next').disabled=false;el('tip').textContent='Khi nộp, em sẽ dùng 1 lượt.';save()
}
function confirmAction(reset){
  el('dialogtitle').textContent=reset?'Làm lại từ đầu?':'Mở thêm 1 lượt cho Minh An?'
  el('detail').textContent=reset?'Lịch sử bổ sung và lời nhắn trong demo sẽ bị xóa.':'Lớp mẫu 6–7 · School uniforms · Phân tích đề. Học viên sẽ nhận một lượt và lời nhắn nếu có.'
  el('confirm').textContent=reset?'Làm lại':'Xác nhận mở lượt'
  el('confirm').onclick=()=>{
    if(!el('dialog').open)return
    el('dialog').close()
    if(reset){
      state=fresh()
      document.querySelectorAll('details').forEach((d,i)=>d.open=i===0)
      el('saved').textContent='Chỉ dùng thông tin giả để thực hành.'
    } else if(state.role==='teacher'&&advance(state.stage,'grant')!==state.stage){
      state.stage=advance(state.stage,'grant')
      state.sent=state.hint.trim()
      state.hint=''
      el('saved').textContent='Chỉ dùng thông tin giả để thực hành.'
    }
    render()
  }
  el('dialog').showModal()
}
el('cancel').onclick=()=>el('dialog').close()
el('reset').onclick=()=>confirmAction(true)
el('next').onclick=()=>{
  if(state.stage==='done')return confirmAction(true)
  if(state.role==='teacher')return state.stage==='open'?role('student'):confirmAction(false)
  if(state.stage!=='open')return role('teacher')
  if(!['one','both'].includes(state.choice))return
  state.stage=advance(state.stage,state.choice)
  state.log.push(state.choice);state.choice=''
  render()
}
render(false)
