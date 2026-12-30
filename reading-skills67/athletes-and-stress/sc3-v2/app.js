'use strict';
const remote=window.scRemote;
const $=s=>document.querySelector(s), app=$('#app'), modal=$('#dialog');
const demo=document.body.dataset.mode==='demo', mobile=matchMedia('(max-width:800px)');
const esc=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const btn=(act,label,cls='secondary',extra='')=>`<button type="button" class="${cls}" data-do="${act}" ${extra}>${label}</button>`;
let id,record,tab='A',stop,warning='',view=null;
const key=()=> 'izone.athletes.local.question.v4.'+id;
const blank=()=>({fields:{},flags:[],notes:[],history:[]});
function mergePrediction(original){
 const f={...original};
 for(const q of lesson.questions){
  const target=q.targets.supporter.replace(/supporter$/,'paraphrase');
  const parts=[];
  for(const n of [1,2,3]){
   const name=q.targets.supporter+'.p'+n;
   if(f[name]?.trim())parts.push(f[name]);
   delete f[name];
  }
  if(!(target in f)&&parts.length)f[target]=parts.join('\n')
 }
 return f;
}
function convertLocal(old){
 if(!old)return null;
 return {...old,fields:mergePrediction(old.fields),history:old.history.map(a=>({...a,old:true,original:a.fields,fields:mergePrediction(a.fields)}))}
}
function save(){return remote.save()}
function head(){
 return `<header class="masthead"><img src="logo.png" alt="IZONE"><span class="product-name">READING 67</span><span class="mode">Sentence Completion</span></header>`
}
async function enter(){
 id='k67';tab='A';view=null;warning='';
 try{record=await remote.enter()}
 catch(e){app.textContent='Không mở được bài. Hãy tải lại trang để kiểm tra phiên đăng nhập.';return}
 move(Number.isInteger(record.step)&&record.step>=0&&record.step<sequence.length&&unlocked(record.step)?record.step:home())
 const requested=remote.teacher&&new URLSearchParams(window.parent.location.search).get('attemptId');
 if(requested){
  const index=record.history.findIndex(item=>item.attemptId===requested);
  if(index>=0)feedback(index,false);
  else showDialog('Không tìm thấy lượt nộp','<p>Kiểm tra lớp và liên kết, hoặc chọn một lượt có trong Lịch sử.</p>');
 }
}
const questions=['19','20','21','22'];
const tabs=[...questions,'A','B'];
const group=t=>String(t.paragraph||t.question);
const items=k=>lesson.targets.filter(t=>group(t)===k);
const label=k=>(isNaN(+k)?'Nén ':'Câu ')+k;
const fields=()=>view?.fields||record.fields;
const val=k=>fields()[k]?.trim()||'';
const done=list=>list.filter(t=>val(t.id)).length;

function showDialog(title,body,actions=''){
 modal.classList.remove('cards');
 modal.innerHTML=`<div class="dialog-head"><h2 id="dialog-title">${title}</h2>${btn('close','Đóng','quiet')}</div><div class="dialog-body">${body}</div>${actions?'<div class="dialog-footer">'+actions+'</div>':''}`;
 if($('#annotation-note')&&$('#warning[data-draft-limit]')){
  const hint=document.createElement('p');
  hint.className='draft-limit-hint';hint.textContent=warning;
  $('#annotation-note').before(hint);
 }
 if(!modal.open)modal.showModal();
 modal.scrollTop=0
}
function render(){
 stop?.();app.dataset.working='false';

 const ph=phase(step);
 const passages=lesson.paragraphs;
 app.innerHTML=`<section class="lesson"><header class="lesson-heading">
 <img src="logo.png" alt="IZONE"><h1>Athletes and stress</h1><span class="course-meta">Reading 67 · Buổi 6 · Sentence Completion · Câu 19–22</span>
 <div class="learner">${remote.teacher?'Giáo viên xem':'Học viên'} ${btn('entry','Đổi tài khoản','quiet')}</div></header>
 <div class="mobile-tabs draft-navigation">
 <div id="warning" role="alert">${warning}</div>
 <nav class="mobile-nav">${btn('passage','Bài đọc','step-tab')}${btn('work','Làm bài','step-tab')}</nav>
 </div>
 <div class="study" id="study" data-pane="passage"><section class="pane" id="passage"><div class="pane-header"><h2>Bài đọc</h2><nav class="jump-group">${passages.map(p=>btn('jump'+p.id,p.id,'jump','aria-label="Đoạn '+p.id+'"')).join('')}</nav></div>
 <div class="pane-scroll" id="passage-scroll">${passages.map(p=>`<article class="paragraph" id="para${p.id}"><h3 id="paragraph-title-${p.id}">${p.id}</h3><p lang="en" data-mark-root="${p.id}">${esc(p.text)}</p></article>`).join('')}${btn('work','Sang phần làm bài →','primary mobile-only')}</div></section>
 <div class="splitter" role="separator" aria-label="Điều chỉnh độ rộng bài đọc" aria-orientation="vertical" tabindex="0" aria-valuemin="34" aria-valuemax="65" aria-valuenow="50"></div>
 <section class="pane" id="work"><nav id="steps" aria-label="Chọn câu hỏi">${tabs.map(k=>btn('unit'+k,isNaN(+k)?label(k):k,'stage','aria-label="'+label(k)+'"')).join('')}<span id="counter"></span></nav><div id="work-scroll" class="pane-scroll"></div></section></div>
 <footer class="lesson-footer"><div class="progress" id="progress"></div><span id="status" role="status"></span><span id="follow"></span><div class="footer-actions">${btn('more','Thêm ⋯','quiet more')}${btn('tools','Công cụ','quiet')}${demo?btn('history','Lịch sử','quiet'):''}${btn('check','Rà soát','quiet')}${btn('submit','Nộp bài','primary')}</div></footer></section>`;

 remote.placeWarning();
 $('#study').classList.toggle('keywords-step',ph===0);
 if(!view&&!remote?.teacher)stop=AthletesAnnotations.mount({passage:$('#study'),dialog:modal,showDialog,getAnnotations:()=>record.notes,saveAnnotations:notes=>{record.notes=notes;return save()}});

 splitter();
 work();
 if(ph===2){
  const cue=document.createElement('details');
  cue.className='mobile-cue';
  cue.innerHTML='<summary>Câu '+tab+' · Xem lại từ khóa</summary>';
  const t=questionFor(tab).targets;
  cue.innerHTML+=`<div class="recall"><b>Chính</b> ${esc(val(t.leader))}<br><b>Phụ</b> ${esc(val(t.supporter))}<br><b>Dự đoán</b> ${esc(val(pp(t)))}</div>`;
  cue.innerHTML+=keywordGuide(0)+keywordGuide(1);
  $('.mobile-nav').append(cue)
 }
 pane(ph===1?'passage':'work',false);
 if(ph===1){
  const article=$('#para'+tab);
  article.classList.add('reading-now');
  $('#passage-scroll').scrollTop=article.offsetTop-$('#paraA').offsetTop;
  if(mobile.matches&&tab==='B')article.scrollIntoView({block:'start'})
 }
 window.scrollTo(0,0)
}
function splitter(){
 const el=$('.splitter'),area=$('#study');
 function move(n){
  n=Math.max(34,Math.min(65,Math.round(n)));readingWidth=n;
  el.setAttribute('aria-valuenow',n);
  area.style.setProperty('--reading-width',n+'fr');area.style.setProperty('--working-width',100-n+'fr')
 }
 move(readingWidth);
 el.onpointerdown=e=>el.setPointerCapture(e.pointerId);
 el.onpointermove=e=>{if(el.hasPointerCapture(e.pointerId))move((e.clientX-area.getBoundingClientRect().left)*100/area.clientWidth)};
 el.onkeydown=e=>{if(['ArrowRight','ArrowLeft'].includes(e.key)){e.preventDefault();move(+el.getAttribute('aria-valuenow')+(e.key==='ArrowRight'?2:-2))}}
}
function pane(name,scroll=true){

 $('#study').dataset.pane=name;
 for(const n of ['passage','work'])$('.mobile-nav [data-do="'+n+'"]').setAttribute('aria-pressed',n===name);
 const cue=$('.mobile-cue');
 if(cue){cue.hidden=name!=='passage';cue.open=false}
 if(scroll&&mobile.matches)$('#study').scrollIntoView({block:'start'})
}
function field(key,name,hint='',type='text'){
 const attrs=`data-key="${key}" ${view?'disabled':''} aria-label="${name}"`;
 return `<label class="sc-field">${name}${hint?`<small>${hint}</small>`:''}${type==='select'?`<select ${attrs}><option value="">Chọn đoạn…</option>${Array.from('ABCDEF',a=>`<option value="${a}" ${val(key)===a?'selected':''}>Đoạn ${a}</option>`).join('')}</select>`:`<textarea rows="${type==='long'?3:1}" ${attrs}>${esc(fields()[key])}</textarea>`}</label>`
}
function compression(){
 const t=lesson.paragraphs.find(p=>p.id===tab).targets;
 return `<h2>Nén đoạn ${tab}</h2><p class="hint">Đọc đoạn ${tab} và diễn đạt lại bằng lời của em. Hãy thử làm trước khi tra từ.</p>
 ${btn('jump'+tab,'Đọc đoạn '+tab+' ↗','quiet read-jump')}
 ${field(t.level1,'Nén cấp 1','Giữ các ý chính và mối liên hệ giữa chúng.','long')}
 ${field(t.level2,'Nén cấp 2','Rút gọn thành mạch ý của đoạn.','long')}
 <details><summary>Xem ví dụ nén từ một bài khác</summary><p>William nhìn thấy một chiếc máy ở Thái Lan → 20 năm sau, ông biến ý tưởng ấy thành máy lọc nước.</p><p>Cảm hứng ban đầu → Sản phẩm ra đời.</p></details>`
}
const sequence=['19','A','B','19','20','20','21','21','22','22'];
const phases=['Phân tích từ khóa','Nén đoạn A–B','Scan và điền đáp án'];
const starts=[0,4,6,8];
const phase=i=>starts.includes(i)?0:i===1||i===2?1:2;
const parts=(k=tab)=>sequence.flatMap((v,i)=>v===k?[i]:[]);
const finished=k=>parts(k).every(complete);
const readyToCompress=()=>questions.every(k=>finished(k)&&(!!view||!record.checks?.[k]?.readingFeedback));
const unlocked=i=>phase(i)===1?readyToCompress():phase(i)===0||complete(sequence.indexOf(sequence[i]));
const resume=k=>!view&&record.checks?.[k]?.readingFeedback?sequence.indexOf(k):parts(k).find(i=>!complete(i))??sequence.lastIndexOf(k);
const allDone=()=>sequence.every((_,i)=>complete(i))&&(!!view||questions.every(q=>!record.checks?.[q]?.readingFeedback));
function nextUnit(){
 const order=tabs.slice(tabs.indexOf(tab)+1).concat(tabs.slice(0,tabs.indexOf(tab)));
 return order.find(k=>!finished(k)&&(questions.includes(k)||readyToCompress()))
}
const home=()=>resume(['19','20','21','22','A','B'].find(k=>!parts(k).every(complete))||'19');

let step=0,readingWidth=50;
const pp=t=>t.supporter.replace(/supporter$/,'paraphrase');
const polarity=k=>['20','21'].includes(k)?'l6.sc.q'+k+'.polarity.diagnostic':null;
const attitudes=['Tích cực','Tiêu cực'];
function attitudeField(k){
 const key=polarity(k);
 if(!key)return '';
 const previous=val(key);
 const options=attitudes.map(v=>`<option ${v===previous?'selected':''}>${v}</option>`).join('');
 return `<label class="sc-field attitude">Thái độ tích cực/tiêu cực
 <small>Tự kiểm · Chọn trước khi tìm đáp án, không tính điểm.</small>
 <select data-key="${key}" aria-label="Thái độ tích cực/tiêu cực"><option value="">Chọn thái độ…</option>${options}</select>
 ${previous&&!attitudes.includes(previous)?'<small>Nháp trước đây ghi “'+esc(previous)+'”. Hãy chọn lại trong danh sách.</small>':''}</label>`
}
const questionFor=k=>lesson.questions.find(q=>String(q.number)===k);
function keys(i){
 const k=sequence[i];
 if(phase(i)===1){
  const t=lesson.paragraphs.find(p=>p.id===k).targets;
  return [t.level1,t.level2]
 }
 const t=questionFor(k).targets;
 return phase(i)===0?[t.leader,t.supporter,pp(t),polarity(k)].filter(Boolean):[t.location,t.leader_evidence,t.supporter_evidence,t.answer]
}
function valid(k){
 const v=val(k);
 if(k.endsWith('.diagnostic'))return !!view||attitudes.includes(v);
 return !!v&&(!k.endsWith('.answer')||!/[\s]/.test(v))
}
const complete=i=>keys(i).every(valid)&&(phase(i)!==0||canScan(sequence[i]));
function canScan(k){
 // Bản đã nộp và vòng chữa cũ vẫn có thể xem lại.
 return !!view||!!record.checks?.[k]?.ready
}
function pairFor(k){
 const t=questionFor(k).targets;
 return [val(t.leader),val(t.supporter)]
}
function checkNow(){
 if(view||phase(step)!==0||!keys(step).every(valid)||canScan(tab))return;
 if(remote)return remote.check();
 record.checks??={};
 record.checks[tab]={pair:pairFor(tab),tries:1,ready:true,readingFeedback:true};
 save();update();
 const first=$('.kw-feedback.bad')||$('.kw-feedback');
 if(first)first.closest('.sc-field').scrollIntoView({block:'start',behavior:'instant'})
}
function checkDisplay(){
 if(view||phase(step)!==0)return;
 const state=record.checks?.[tab],ready=canScan(tab);
 const outcomes=state?.ready?(state.outcomes):[];
 const button=$('[data-do=advance]');
 button.textContent=ready?'Tiếp tục làm bài →':'Check';
 const wrong=outcomes.some(x=>!x.ok);
 if(!button.disabled)$('.guidance').textContent=ready?(wrong?'Dùng từ khóa đúng để tìm dẫn chứng trong bài.':'Em có thể tiếp tục tìm đáp án.'):'Bấm Check để kiểm tra hai từ khóa.';
 if(ready)$('#field-hint').textContent=wrong?'Xem từ khóa đúng và lời giải':'Đã kiểm tra từ khóa';
 document.querySelectorAll('.keywords .sc-field').forEach((item,i)=>{
  const r=outcomes[i];
  let note=item.querySelector('.kw-feedback');
  if(!r){note?.remove();return}
  if(note)return;
  note=document.createElement('span');
  note.className='kw-feedback '+(r.ok?'good':'bad');
  note.setAttribute('role','status');
  if(r.ok)note.textContent='Đúng';
  else{
   note.dataset.source=r.source;
   const [first,...rest]=r.explanation.split('\n');
   const short=first.replace(/[.]$/,'')===r.sample&&rest.length?rest.join('\n'):r.explanation;
   note.innerHTML='<b>'+(r.partial?'Đúng một phần':'Chưa đúng')+' · Từ khóa đúng: '+esc(r.sample)+'</b><span class="kw-reason">'+esc(r.summary||short)+'</span>'+(r.summary?'<details><summary>Xem giải thích chi tiết</summary><span class="kw-reason">'+esc(short)+'</span></details>':'');
  }
  item.append(note)
 })
}
function keywordGuide(i){
 const state=record.checks?.[tab];
 if(view||!state?.ready)return '';
 const r=(state.outcomes)[i];
 return r.ok?'':'<p class="kw-feedback good">Từ khóa tham khảo: '+esc(r.sample)+'</p>'
}
function progress(){
 return lesson.targets.filter(t=>valid(t.id)&&(t.kind!=='supporter'||valid(pp(questionFor(String(t.question)).targets)))).length
}
function move(i){
 if(!Number.isInteger(i)||i<0||i>=sequence.length||!unlocked(i))return;
 if(!view&&!remote?.teacher&&phase(i)===2&&record.checks?.[sequence[i]]?.readingFeedback){
  delete record.checks[sequence[i]].readingFeedback;
  save()
 }
 modal.close();step=i;tab=sequence[i];render();
 if(remote&&!view&&record.step!==step){record.step=step;save()}
}
function task(){
 const q=questionFor(tab),t=q.targets;
 const slot=`<span class="answer-slot locked" id="answer-box"><input readonly aria-label="Đáp án câu ${tab}" aria-describedby="word-rule word-warning" autocomplete="off" spellcheck="false" data-key="${t.answer}" value="${esc(fields()[t.answer])}"><span aria-hidden="true" class="padlock"></span></span>`;
 const heading=`<h2>Câu ${tab}</h2>
 <p class="hint" id="word-rule">Chọn <b lang="en">ONE WORD ONLY</b> từ bài đọc để điền vào chỗ trống.</p>
 <div class="stem question-stem" lang="en">${esc(q.text).replace('_____','______')}</div>
 ${phase(step)===2?'<p class="scan-note">Chọn đoạn và tìm từ/cụm từ tương ứng với từng từ khóa.</p>':''}`;
 if(phase(step)===0)return heading+`
 <div id="field-hint" role="status"></div><div class="keywords">${field(t.leader,'Từ khóa chính','Em sẽ tìm từ hoặc cụm từ nào trước?')}
 ${field(t.supporter,'Từ khóa phụ','Chi tiết nào giúp em xác nhận đúng ý?')}</div>
 <div class="sc-prediction">${field(pp(t),'Dự đoán paraphrase','Em hãy dự đoán cách diễn đạt của từ khóa phụ trong bài đọc.','long')}</div>${attitudeField(tab)}`;
 return heading+`
 <section class="match-group" aria-label="Đối chiếu từ khóa chính">
 <h3>Từ khóa chính</h3><p class="given">${esc(val(t.leader))}</p>${keywordGuide(0)}
 ${field(t.location,'Vị trí đoạn','','select')}
 ${field(t.leader_evidence,'Từ/cụm từ tương ứng trong bài')}
 </section>
 <section class="match-group" aria-label="Đối chiếu từ khóa phụ">
 <h3>Từ khóa phụ</h3><p class="given">${esc(val(t.supporter))}</p>${keywordGuide(1)}
 <div class="guesses"><small>Em đã dự đoán</small><p class="prediction-text">${esc(val(pp(t)))}</p></div>
 ${field(t.supporter_evidence,'Từ/cụm từ tương ứng trong bài')}
 </section>
 <div class="final-answer">
 <h3 class="sub">Đáp án câu ${tab}</h3>
 <div class="stem" lang="en">${esc(q.text).replace('_____',slot)}</div>
 <div id="word-warning" role="status"></div>
 </div>
 `
}
function work(){
 $('#work > .next')?.remove();
 const ph=phase(step);
 $('#work-scroll').innerHTML=`<div class="worktop">${view?'Lượt '+view.no+' · Chỉ xem':btn('flag','⚑ Đánh dấu','quiet')}</div>${ph===1?compression():task()}
 <div class="guidance" role="status"></div><div class="next">${ph===2?btn('go'+sequence.indexOf(tab),'← Quay lại'):''}${btn('advance',ph===0?(view?'Tiếp tục làm bài →':'Check'):nextUnit()?label(nextUnit())+' →':'Rà soát bài','primary')}</div>`;
 if(!mobile.matches)$('#work').append($('#work-scroll .next'));
 update()
}
function update(){
 const n=progress(),ks=keys(step);
 const next=ks.findIndex(k=>!valid(k));
 const fieldHint=$('#field-hint');
 if(fieldHint)fieldHint.textContent=next<0?'Đã đủ từ khóa và dự đoán':next===0?'Bắt đầu với từ khóa chính':next===1?'Tiếp theo, tìm từ khóa phụ':next===3?'Chọn thái độ của câu':'Dự đoán cách diễn đạt trong bài';
 document.querySelectorAll('#steps button').forEach((b,i)=>{
  const k=tabs[i];
  b.setAttribute('aria-current',tab===k?'step':'false');
  b.disabled=!questions.includes(k)&&!readyToCompress();
  b.title=b.disabled?'Hoàn thành câu 19–22 để mở phần nén':label(k);
  b.classList.toggle('finished',finished(k)&&!b.disabled);
  b.classList.toggle('marked',parts(k).some(j=>(view||record).flags.includes(j)))
 });
 ks.forEach((k,i)=>{
  const el=$('[data-key="'+k+'"]');
  const locked=next!==-1&&i>next;
  if(k.endsWith('.answer'))return;
  el.disabled=!!view||locked;
  el.closest('.sc-field,.stem')?.classList.toggle('current-field',!view&&i===next);
 });
 const answer=$('.answer-slot input');
 if(answer){
  const locked=!!view||phase(step)===0||!ks.slice(0,3).every(valid);
  answer.readOnly=locked;
  answer.setAttribute('aria-disabled',String(locked));
  answer.parentElement.classList.toggle('locked',locked);

  if(!locked)$('#word-warning').textContent=/\s/.test(answer.value.trim())?'Đề yêu cầu điền một từ.':'';
 }
 $('#counter').textContent=ks.filter(valid).length+'/'+ks.length+' ô';
 const flag=$('[data-do=flag]');
 if(flag)flag.textContent=record.flags.includes(step)?'⚑ Bỏ đánh dấu':'⚐ Đánh dấu';
 const prompt=[['Nhập từ khóa chính','Nhập từ khóa phụ','Nhập dự đoán paraphrase','Chọn thái độ'],['Hoàn thành nén cấp 1','Hoàn thành nén cấp 2'],['Chọn vị trí đoạn','Ghi từ/cụm từ tương ứng với từ khóa chính','Ghi từ/cụm từ tương ứng với từ khóa phụ','Điền đúng một từ']][phase(step)];
 $('.guidance').textContent=next<0?(allDone()?'Đã hoàn thành cả 6 mục.':'Đã hoàn thành bước này.') :prompt[next]+' để tiếp tục.';
 const advance=$('[data-do=advance]');
 advance.disabled=next!==-1;
 checkDisplay();
 if(phase(step)!==0)advance.textContent=nextUnit()?label(nextUnit())+' →':'Rà soát bài';
 if(phase(step)===2&&next<0&&readyToCompress()&&!allDone())$('.guidance').textContent='Đã hoàn thành câu 19–22. Bây giờ em có thể nén đoạn A và B.';
 $('#progress').innerHTML=`<b>${n}/28</b> mục <progress max="28" value="${n}"></progress><small>${phases[phase(step)]}</small>`;
 {
  const submit=$('[data-do=submit]');
  submit.classList.toggle('pending',!view&&!allDone());
  submit.textContent=view?'Về bản nháp':record.history.length?'Nộp lại':'Nộp bài';
  const latest=record.history.length-1;
  const follow=$('#follow');
  if(latest>=0&&!view){
   const item=record.history[latest];
   const ready=!remote?.teacher && (item.cards || item.status==='done');
   follow.innerHTML=btn('result'+latest,ready?'Xem lại kết quả':'Xem phản hồi','secondary')
  }else follow.innerHTML='';
  if(remote?.teacher){
   document.querySelectorAll('[data-key],[data-do=advance],[data-do=flag],[data-do=submit]').forEach(e=>e.disabled=true)
  }
  $('#status').textContent=view?'Đang xem lượt '+view.no:record.history.length?(remote?(record.history[latest].score==null?'Đã nhận · Lượt ':record.history[latest].score+'/4 · Lượt '):'Đã chấm · Lượt ')+record.history.length:''
 }
}
let tipTimeout;
function warnLocked(){
 if(view||!$('.answer-slot input')?.readOnly)return;
 const msg=$('#word-warning');
 msg.textContent='Bạn phải điền hết các ô trước đó';
 clearTimeout(tipTimeout);
 tipTimeout=setTimeout(()=>{if(msg.textContent==='Bạn phải điền hết các ô trước đó')msg.textContent=''},3200)
}
app.addEventListener('click',e=>{if(e.target.closest('.answer-slot'))warnLocked()});
app.addEventListener('focusin',e=>{if(e.target.matches('.answer-slot input[readonly]'))warnLocked()});
app.oninput=e=>{
 const key=e.target.dataset.key;
 if(!key||view||e.target.disabled||e.target.readOnly)return;
 if(phase(step)===0&&keys(step).slice(0,2).includes(key)&&canScan(tab)){
  record.checks??={};record.checks[tab]={tries:0,ready:false}
 }
 record.fields[key]=e.target.value;save();update()
};
app.addEventListener('change',e=>{
 if(!e.target.dataset.key?.endsWith('supporter_evidence'))return;
 const answer=$('.answer-slot input');
 if(answer&&!answer.readOnly&&!answer.value.trim()&&!modal.open){
  answer.scrollIntoView({block:'center',behavior:'instant'});
  answer.focus({preventScroll:true})
 }
});
function missingLabels(k){
 const labels=questionFor(k)?['Từ khóa chính','Từ khóa phụ','Dự đoán paraphrase',...(polarity(k)?['Thái độ']:[]),'Vị trí đoạn','Đối chiếu từ khóa chính','Đối chiếu từ khóa phụ','Đáp án một từ']:['Nén cấp 1','Nén cấp 2'];
 return parts(k).flatMap(keys).flatMap((key,i)=>valid(key)?[]:[labels[i]])
}
function review(){
 showDialog('Rà soát bài',`<p>Đã hoàn thành ${progress()}/28 mục. Hoàn thành câu 19–22 để mở Nén A và Nén B.</p>`+tabs.map(k=>{
 const list=parts(k).flatMap(keys),missing=missingLabels(k);
 if(questions.includes(k)&&!canScan(k))missing.push('Check từ khóa');
 else if(!view&&record.checks?.[k]?.readingFeedback)missing.push('Tiếp tục làm bài');
 return btn('unit'+k,`<b>${label(k)} ${parts(k).some(i=>(view||record).flags.includes(i))?'⚑':''}</b> · ${list.filter(valid).length}/${list.length} ô${missing.length?'<small>Còn thiếu '+missing.join(', ')+'</small>':''}`,'row secondary',unlocked(sequence.indexOf(k))?'':'disabled')
 }).join(''),!view&&allDone()?btn('submit','Nộp bài','primary'):'')
}
const outcomes={correct:'Đúng',partial:'Đúng một phần',incorrect:'Cần sửa',blank:'Bỏ trống'};
let deck=null;
function cardState(c){
 if(!c.errors.length&&c.rows.some(r=>r.kind==='pending'))return 'Chờ kiểm tra';
 if(!c.errors.length)return c.rows.some(r=>r.guide&&r.kind!=='reference'&&r.kind!=='correct')?'Đã được hướng dẫn':'Đã đạt';
 if(c.answer?.kind==='correct')return 'Đáp án đúng · Cần sửa cách phân tích';
 if(c.rows.every(r=>r.kind==='blank'))return 'Bỏ trống';
 return c.rows.some(r=>['correct','partial'].includes(r.kind))?'Đúng một phần':'Cần sửa'
}
function correctionInput(r){
 const key=r.id,v=record.fields[key]??'';
 const attr=`data-correction="${key}" aria-label="Sửa ${esc(r.name)}"`;
 if(key.endsWith('.location')||key.endsWith('.diagnostic')){
  const values=key.endsWith('.location')?[...'ABCDEF']:attitudes;
  return `<select ${attr}><option value="">Chọn lại…</option>${values.map(x=>`<option ${v===x?'selected':''}>${x}</option>`).join('')}</select>`
 }
 return key.endsWith('.answer')?`<input ${attr} autocomplete="off" value="${esc(v)}">`:`<textarea ${attr} rows="${key.includes('.level')?3:1}">${esc(v)}</textarea>`
}
function compressionHelp(r){
 const info=r.id.includes('.level')&&r.coaching;
 if(!info)return r.kind==='correct'?'':'<p class="rc-help">'+esc(r.hint)+'</p>';
 if(r.kind==='correct'){
  return info.good?'<details class="sc-coach"><summary>Vì sao em làm đúng?</summary><p>'+esc(info.good)+'</p></details>':'';
 }
 const parts=[['good','Em đã làm đúng'],['issue',r.kind==='partial'?'Em còn thiếu':'Chỗ cần xem lại'],
  ['read','Đọc lại'],['ask','Gợi ý sửa bài']];
 return '<div class="sc-coach">'+parts.filter(([key])=>info[key]).map(([key,title])=>
  '<p><strong>'+title+'</strong> '+esc(info[key])+'</p>').join('')+'</div>';
}
function reviewRow(r,editable){
 if(r.kind==='pending')return `<section class="rc-item reference"><header><b>${esc(r.name)}</b><span>Chờ kiểm tra</span></header><p>${esc(r.value)}</p><small>${esc(r.hint)}</small></section>`;
 if(r.kind==='reference')return `<section class="rc-item reference" data-mark="${r.id}"><header><b>Dự đoán paraphrase</b></header><small>Em đã nộp</small><p>${esc(r.value)}</p><small>Đáp án tham khảo</small><p>${esc(r.sample)}</p></section>`;
 if(r.guide)editable=false;
 const correct=r.kind==='correct';
 const sample=r.reveal?`<div class="sample"><b>${r.id.includes('.level')?'Nén mẫu':r.id.endsWith('.answer')?'Đáp án đúng':'Tham khảo'}</b> · ${esc(r.sample)}${r.explanation?'<p>'+esc(r.explanation)+'</p>':''}</div>`:'';
 return `<section class="rc-item ${r.kind}" data-mark="${r.id}">
 <header><b>${esc(r.name)}</b><span>${outcomes[r.kind]}</span></header>
 <div class="submitted">${correct?'':'Em đã nộp · '}${esc(r.value||'—')}</div>
 ${compressionHelp(r)}${correct?'':`${sample}${editable?'<label>Sửa lại'+correctionInput(r)+'</label>':''}`}
 </section>`
}
function getCard(k,i){
 const at=record.history[i];
 const c=at.cards?.find(c=>c.k===k);
 if(!at.old||!c)return c;
 const rows=c.rows.filter(r=>!r.id.includes('.supporter.p'));
 return {...c,rows,errors:rows.filter(r=>!r.guide&&r.kind!=='correct')};
}
function oldReport(i){
 const at=record.history[i];
 const data=at.cards?at.cards.map(c=>'<h3>'+label(c.k)+'</h3>'+c.rows.map(r=>reviewRow(r,false)).join('')).join(''):
   Object.entries(at.original).map(([k,v])=>'<p>'+esc(k)+' · '+esc(v)+'</p>').join('');
 const resume=!remote?.teacher&&i===record.history.length-1?btn('resumeDraft','Tiếp tục bản sửa 34 ô','primary'):'';
 showDialog('Lượt '+at.no+' · 42 ô · Chỉ đọc','<p>'+esc(at.time)+' · '+esc(at.score??'—')+'/4</p>'+data,btn('history','Lịch sử')+resume)
}
function feedback(i,editing=false,pos=0){
 const at=record.history[i];if(!at)return;
 if(at.old&&!editing)return oldReport(i);
 if(remote&&!at.cards)return remote.show(i).catch(remote.report);
 const cards=tabs.map(k=>getCard(k,i));
 const canEdit=!remote?.teacher&&!view&&i===record.history.length-1;
 const problems=cards.filter(c=>c.errors.length),waiting=cards.some(c=>c.rows.some(r=>r.kind==='pending'));
 editing=editing&&canEdit&&problems.length>0;
 const c=cards[pos],score=at.score??cards.filter(x=>x.answer?.kind==='correct').length;
 deck={i,editing,pos,cards};
 const state=cardState(c),current=questionFor(c.k);
 const stem=current?esc(current.text):esc(lesson.paragraphs.find(p=>p.id===c.k).text);
 const intro=current?`<p class="rc-stem" lang="en">${stem}</p>`:`<details class="rc-passage"><summary>Đọc lại đoạn ${c.k}</summary><p lang="en">${stem}</p></details>`;
 const cardNav=cards.map((part,n)=>btn('card'+n,label(part.k),'rc-tab '+(part.errors.length?'needs':'passed'),`aria-pressed="${pos===n}" aria-label="${label(part.k)} · ${cardState(part)}"`)).join('');
 const repairs=canEdit&&problems.length?btn('repair'+i,'Xem phần cần sửa','primary'):'';
 const bottom=editing?btn('regrade','Nộp bản sửa','primary'):repairs;
 const controls=`<nav class="rc-nav">${btn('prevCard','← Trước','secondary',pos===0?'disabled':'')}<b>Thẻ ${pos+1}/6</b>${btn('nextCard','Tiếp →','secondary',pos===5?'disabled':'')}</nav>
 <div class="rc-actions">${btn('history','Lịch sử','quiet')}${editing?btn('result'+i,'Xem kết quả','quiet'):btn('view'+i,'Xem bài đã nộp','quiet')}${bottom}</div>`;
 showDialog((editing?'Sửa bài':'Phản hồi')+' · Lượt '+at.no,`
 <div class="rc-top"><b>${score}/4 đáp án đúng</b><span>${problems.length?problems.length+' thẻ cần xem lại':waiting?'Phần nén chờ kiểm tra':'Đã hoàn thành cả 6 thẻ'}</span></div>
 <div class="rc-caption">${at.mode==='ai'?'Dẫn chứng được đối chiếu theo đáp án. AI chỉ chấm phần nén':at.mode==='review'?'Phần nén chờ kiểm tra, không ảnh hưởng điểm /4':at.mode==='offline'?'Chưa kết nối AI':'Phản hồi phương pháp'} · Phần dự đoán chỉ để tự đối chiếu.</div>
 ${at.docs?'<div class="rc-caption">'+({simulated:'Mô phỏng · Google Docs đang chờ kết nối lại',verified:'Đã đồng bộ Google Docs',stale:'Đã có lượt mới hơn',review:'Đồng bộ cần kiểm tra',retry:'Đang thử đồng bộ lại'}[at.docs]||'Đang đồng bộ Google Docs')+'</div>':''}
 <nav class="rc-tabs" aria-label="Các thẻ chữa bài">${cardNav}</nav>
 <article class="rc-card">
 <header><h3>${label(c.k)}</h3><b class="${c.errors.length?'needs':'passed'}">${state}</b></header>
 ${intro}
 ${editing?'<div class="rc-save" role="status"></div>':''}
 ${c.rows.map(r=>reviewRow(r,editing)).join('')}
 </article>`,controls);
 modal.classList.add('cards');
 modal.querySelector('.rc-tab[aria-pressed=true]').focus({preventScroll:true});
 if(editing)updateCorrection()
}
function updateCorrection(){
 const {cards,pos,i}=deck,c=cards[pos];
 const at=record.history[i];
 const dirty=Object.keys(record.fields).some(k=>record.fields[k]!==at.fields[k]);
 const current=c.errors.find(r=>!valid(r.id)||record.fields[r.id]===at.fields[r.id]);
 for(const input of modal.querySelectorAll('[data-correction]')){
  const key=input.dataset.correction;
  input.closest('.rc-item').classList.toggle('recommended',key===current?.id);
  input.classList.toggle('changed',valid(key)&&record.fields[key]!==at.fields[key])
 }
 const note=modal.querySelector('.rc-save');
 note.textContent=warning||(!allDone()?'Kiểm tra các ô trống, thái độ và giới hạn một từ.':current?'Nên sửa tiếp · '+current.name:'Đã xem hết các mục cần sửa trên thẻ này.');
 if(dirty&&!warning)note.textContent+=(demo?' Đã lưu vào nháp.':' Đã cập nhật nháp tạm.');
 modal.querySelector('[data-do=regrade]').disabled=!allDone()||!dirty||!!warning
}
modal.addEventListener('input',e=>{
 const k=e.target.dataset.correction;
 if(!k||!deck?.editing||view||deck.i!==record.history.length-1)return;
 if(!deck.cards[deck.pos].errors.some(r=>r.id===k))return;
 record.fields[k]=e.target.value;
 if(k.endsWith('.leader')||k.endsWith('.supporter')){
  const q=questions.find(n=>k===questionFor(n).targets.leader||k===questionFor(n).targets.supporter);
  if(q&&record.checks)delete record.checks[q]
 }
 save();updateCorrection();
 const control=app.querySelector('[data-key="'+k+'"]');
 if(control)control.value=e.target.value;
 update()
});
function navigateCard(direction){
 if(!modal.open||!modal.classList.contains('cards'))return;
 const {i,editing,pos}=deck,n=pos+direction;
 if(n>=0&&n<6)feedback(i,editing,n)
}
modal.addEventListener('keydown',e=>{
 if(!modal.classList.contains('cards')||e.target.closest('textarea,select,input'))return;
 if(['ArrowLeft','ArrowRight'].includes(e.key)){
  e.preventDefault();navigateCard(e.key==='ArrowRight'?1:-1)
 }
});
let touchStart;
modal.addEventListener('touchstart',e=>{
 touchStart=e.touches.length===1&&!e.target.closest('textarea,input,select,button')?e.touches[0]:null
},{passive:true});
modal.addEventListener('touchend',e=>{
 if(!touchStart)return;
 const dx=e.changedTouches[0].clientX-touchStart.clientX,dy=e.changedTouches[0].clientY-touchStart.clientY;
 touchStart=null;
 if(Math.abs(dx)>55&&Math.abs(dx)>1.6*Math.abs(dy))navigateCard(dx<0?1:-1)
},{passive:true});
function repair(i){
 const first=tabs.findIndex(k=>getCard(k,i)?.errors.length);
 feedback(i,true,Math.max(first,0))
}
function repairConfirm(){
 if(!deck?.editing||!allDone()||warning)return;
 
 showDialog('Nộp bản sửa?',`<p>Bản sửa sẽ được chấm thành lượt ${record.history.length+1}. Em vẫn xem được các lượt trước trong Lịch sử.</p>`,
 btn('backRepair','Sửa tiếp')+btn('confirm','Xác nhận nộp','primary'))
}
function syncAfterRepair(){
 if(!$('#work-scroll')||view)return;
 if(!unlocked(step))move(home());
 else work()
}
modal.addEventListener('close',()=>{
 if(modal.open)return;
 if(deck?.editing)syncAfterRepair();
 if(!remote?.teacher&&deck?.i===record.history.length-1)$('#follow button')?.focus({preventScroll:true});
 modal.classList.remove('cards');deck=null
});

function submit(){
 if(view||!allDone())return;
 return remote.submit();
}
document.addEventListener('click',e=>{
 const a=e.target.closest('[data-do]')?.dataset.do;
 if(!a)return;
 if(a==='close')return modal.close();
 if(a==='nextCard'||a==='prevCard')return navigateCard(a==='nextCard'?1:-1);
 if(a.startsWith('card')&&deck)return feedback(deck.i,deck.editing,+a.slice(4));
 if(a==='backRepair')return feedback(deck.i,true,deck.pos);
 if(a==='regrade')return repairConfirm();
 if(a==='entry')return remote.leave();
 if(a==='passage'||a==='work')return pane(a);
 if(a.startsWith('jump')){
 pane('passage',false);$('#para'+a.slice(4)).scrollIntoView({block:'start'});return
 }

 if(a.startsWith('unit'))return move(resume(a.slice(4)));
 if(a.startsWith('go'))return move(Number(a.slice(2)));
 if(a==='advance'&&phase(step)===0&&!canScan(tab))return checkNow();
 if(a==='advance')return phase(step)===0?move(sequence.lastIndexOf(tab)):nextUnit()?move(resume(nextUnit())):review();
 
 if(a==='flag'){
 record.flags=record.flags.includes(step)?record.flags.filter(k=>k!==step):[...record.flags,step];save();update();return
 }
 if(a==='more')return showDialog('Thao tác',btn('tools','Công cụ','row secondary')+(demo?btn('history','Lịch sử','row secondary'):'')+btn('check','Rà soát','row secondary'));
 if(a==='tools'&&!phase(step))return showDialog('Cách làm bài','<p>Làm trọn từng câu từ 19 đến 22. Xác định hai từ khóa và dự đoán cách diễn đạt của từ khóa phụ trong bài đọc. Sau khi hoàn thành cả bốn câu, em nén hai đoạn A và B. Khi scan, tìm từ/cụm từ tương ứng cho từng từ khóa rồi điền đáp án.</p><p>Dùng cờ để đánh dấu và mục Rà soát để quay lại.</p>');
 if(a==='tools')return showDialog('Công cụ làm bài','<p>Bôi đen từ hoặc cụm từ trong bài đọc để tô sáng và ghi chú. Bấm vào phần đã tô để sửa ghi chú.</p><p>Dùng cờ để đánh dấu mục cần xem lại. Mở Rà soát để quay lại mục đó.</p><p>Trên máy tính, kéo vạch giữa hai cột để đổi độ rộng.</p>');
 if(a==='check')return review();

 if(a==='edit'||(a==='submit'&&view)){view=null;move(unlocked(resume(tab))?resume(tab):home());return}
 if(a==='submit'&&!allDone())return review();
 if(a==='submit')return showDialog('Nộp bài?',`<p>Đã điền 28/28 mục. Bài nộp sẽ được lưu vào lịch sử của em.</p>`,btn('close','Làm tiếp')+btn('confirm','Nộp bài','primary'));
 if(a==='confirm')return submit();
 if(a==='history'&&deck?.editing)syncAfterRepair();
 if(a==='resumeDraft'){modal.close();return move(home())}
 if(a==='legacy')return showDialog('Dữ liệu cũ · Chỉ đọc','<pre style="white-space:pre-wrap">'+esc(JSON.stringify(record.legacy,null,2))+'</pre>');
 if(a==='history')return showDialog('Lịch sử nộp bài',(record.legacy?btn('legacy','Bài phiên bản cũ','row secondary'):'')+record.history.map((at,i)=>btn('result'+i,'Lượt '+at.no+' · '+at.time+(remote?(at.score==null?' · Đã nhận':' · '+at.score+'/4'):'')+(at.old?'<small>42 ô · Xem bản gốc →</small>':'<small>Xem phản hồi →</small>'),'row secondary')).reverse().join('')||'Em chưa nộp bài.');
 if(a.startsWith('result'))return feedback(+a.slice(6),false,deck?.i===+a.slice(6)?deck.pos:0);
 if(a.startsWith('repair'))return repair(+a.slice(6));

 if(a.startsWith('view')){deck=null;view=record.history[+a.slice(4)];move(0)}
});
mobile.addEventListener('change',()=>{
 if(!$('#progress'))return;
 const next=$('#work .next');
 if(next)$(mobile.matches?'#work-scroll':'#work').append(next);
 update()
});
enter();