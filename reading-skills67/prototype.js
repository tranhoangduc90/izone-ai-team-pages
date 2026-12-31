const gradeStatusView=import('../shared/grading-status.mjs?v=1').catch(()=>null);
function renderReadingGradeWait(attempt,reconnecting=false){
 const host=document.querySelector('.waiting-card strong');
 if(!host||!attempt)return;
 const card=host.closest('.waiting-card');
 card.setAttribute('role','status');
 const spinner=card.querySelector('.spinner');
 if(spinner)spinner.hidden=reconnecting||Boolean(attempt.validationProgress?.service_error);
 const stamp=JSON.stringify([attempt.attemptId,attempt.status,attempt.validationProgress,reconnecting]);
 if(host.dataset.gradeStatus===stamp)return;
 host.dataset.gradeStatus=stamp;
 gradeStatusView.then(view=>{
  if(!host.isConnected||host.dataset.gradeStatus!==stamp||!view)return;
  view.renderGradingStatus(host,{...view.gradingStatus(attempt,{reading:true,reconnecting}),busy:false});
 });
}
/* Prototype đầy đủ bài luyện nén: nhận đề riêng tư qua máy chủ localhost.
   Chỉ lưu nháp trên thiết bị; chấm và danh tính đều là mô phỏng có nhãn rõ.
   Không gọi Google, AI, n8n hoặc API production. Lỗi lưu/tải luôn được hiện ra. */
'use strict';
const app = document.querySelector('#app');
const modal = document.querySelector('#modal');
const explanation = document.querySelector('#explanation-dialog');
const query = new URLSearchParams(location.search);
// Only the separate public demo entry supplies content and local-only callbacks.
const homeworkDemo = window.IzoneReadingHomeworkDemo;
const draftStorage = homeworkDemo ? sessionStorage : localStorage;
const serverClient=window.ReadingServerClient;
const serverMode=!!serverClient;
const localDemo=serverClient?.demoMode===true;
let teacher = query.get('teacher') === '1';
const storageKey = homeworkDemo ? `izone:homework-demo:${homeworkDemo.content.code}:v1` : 'izone:reading-skills67:materials-mi:prototype:v1';
let content, fixture, state, history = [], scenario = query.get('scenario') || 'current';
let mobilePane = 'passage', activeQuestion = 1, lastTrigger = null, explanationIndex = 0;
let scale = 100, generalNotesOpen = false, toastTimer, storageAvailable = true;
let latestServerAttempt=null;
let historyChoice=0;
let peerDraft=null;
function peerScope(){
  if(teacher||!serverClient?.identity||serverClient.state?.accessRevoked||
     !document.body.hasAttribute('data-receipt-tabs'))return null;
  try{if(!serverClient.peerReceived?.()&&!serverClient.pendingSubmission?.()&&!serverClient.draftNotice?.())return null;}
  catch{return null;}
  const {ownerId,courseId}=serverClient.identity;
  if(!ownerId||!courseId||!serverClient.runNo)return null;
  return JSON.stringify([ownerId,courseId,serverClient.runNo]);
}
function rememberPeerDraft(){
  if(state?.status!=='draft')return;
  const scope=peerScope();
  peerDraft=scope?{scope,state,content}:null;
}
function returnToPeerDraft(){
  const scope=peerScope();
  if(!scope)return false;
  if(state.status==='draft')return true;
  if(peerDraft?.scope!==scope)return false;
  serverClient.stopPoll();
  state=peerDraft.state;
  content=peerDraft.content;
  peerDraft=null;
  latestServerAttempt=null;
  scenario='current';
  render();
  return true;
}
// Chỉ lượt được chọn cuối cùng được phép thay nội dung và chuyển tiêu điểm.
async function openHistoryAttempt(id,focus=false){
  const choice=++historyChoice;
  closeModal();
  let attempt;
  try{attempt=await serverClient.getAttempt(id);}
  catch(error){if(choice===historyChoice)throw error;return;}
  if(choice!==historyChoice)return;
  rememberPeerDraft();
  trackServerAttempt(attempt);
  if(focus)focusHistoryDestination();
}
const materialsV2=()=>content?.version==='materials-mi-nen-l1-20261209-v2';
const tfng=()=>content?.type==='tfng';
const headings=()=>content?.type==='matching_headings';
const lessonRenderer=()=>content?.type==='sentence_completion'?window.ReadingSentenceRenderer:content?.type==='matching_people'?window.ReadingPeopleRenderer:content?.type==='green-roofs'?window.ReadingGreenRoofsRenderer:tfng()?window.ReadingTfngRenderer:null;
const totalTargets=()=>content?.targets?.length||20;
const minimumRequired=()=>content?.minimumRequired||16;
const panePositions = {passage: 0, questions: null};
const statusNames = {correct: localDemo ? 'Đã ghi nhận' : 'Đúng', partial: localDemo ? 'Thử sửa' : 'Đúng một phần', incorrect: 'Cần sửa', blank: 'Bỏ trống'};
const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const e = escapeHtml;
const materialsSupport=()=>window.MaterialsLearningSupport;
const butterflies=()=>window.ButterfliesUI?.active?window.ButterfliesUI:null;
function materialsArticleHtml(key,text,paragraph=false){
  if(materialsSupport())return materialsSupport().sourceHtml(key,text,paragraph);
  return paragraph?text.split('\n\n').map(line=>'<p>'+e(line)+'</p>').join(''):e(text);
}
function newState(){ return {id:crypto.randomUUID(), answers:{}, flags:[], annotations:[], notes:'', status:'draft', savedAt:null}; }
function readStorage(){
  try {const stored=JSON.parse(draftStorage.getItem(storageKey)||'null');history=stored?.history||[];return stored?.draft||newState();}
  catch {storageAvailable=false;return newState();}
}
let originalDraft = readStorage();
function toast(text){const t=document.querySelector('#toast');t.textContent=text;t.hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>t.hidden=true,4300);}
function persist(){
  if(teacher)return false;
  if(headings()&&!writable())return false;
  if(serverMode)return serverClient.schedule(state);
  if(state.status==='draft')promoteDraft();
  state.savedAt=new Date().toISOString();
  try {
    if(state.isSample)draftStorage.setItem(storageKey+':sample',JSON.stringify(state));
    else originalDraft=structuredClone(state);
    draftStorage.setItem(storageKey,JSON.stringify({draft:originalDraft,history}));storageAvailable=true;
  }
  catch {storageAvailable=false;}
  updateProgress();return storageAvailable;
}
function promoteDraft(){
  scenario=state.isSample?'sample-current':'current';
  // Sửa URL chỉ để giữ ngữ cảnh màn hình; lỗi History API không được chặn nhận/lưu đáp án.
  try{
    const url=new URL(location.href);if(state.isSample)url.searchParams.set('scenario','sample-current');else url.searchParams.delete('scenario');
    if(url.href!==location.href)window.history.replaceState(null,'',url.href);
  }catch{/* Trình duyệt từ chối sửa URL vẫn cho phép tiếp tục ghi nhận bài làm. */}
  const picker=document.querySelector('#scenario');if(picker)picker.value=state.isSample?'draft':'current';
}
function normalize(value){return String(value||'').normalize('NFKC').replace(/\s+/g,' ').trim().toLowerCase();}
function filled(target){const v=normalize(state.answers[target.id]);return !!v&&!content.blankValues.map(normalize).includes(v)&&!content.dropdownPlaceholders.map(normalize).includes(v);}
function completed(){if(serverMode&&state?.serverAttempt)return state.serverAttempt.completeness.filled_cells;if(serverMode&&state?.status==='draft'&&serverClient.state.status==='saved'&&serverClient.state.completeness)return serverClient.state.completeness.filled_cells;return content.targets.filter(filled).length;}
function timeLabel(iso){return iso?new Date(iso).toLocaleTimeString('vi-VN',{hour:'2-digit',minute:'2-digit'}):'chưa lưu';}
function isResult(){return state.status==='review';}
function writable(){return !teacher&&!serverClient?.state?.accessRevoked&&state?.status==='draft'&&(!headings()||homeworkDemo||window.ReadingSharePractice?.isAccepted()===true);}
window.ReadingInteractionBridge={current:()=>state,scope:()=>content?.version+':'+state?.id,writable,save:persist,showPane:setMobilePane,
 annotationLimit:()=>300,annotationFeedback:toast,annotationFits:(candidate,replacedId)=>!serverMode||serverClient.annotationFits?.(state,candidate,replacedId)!==false,
 closeGeneralNotes:()=>{generalNotesOpen=false;document.querySelector('#notes-panel')?.setAttribute('hidden','');}};
// Green Roofs loads this bridge after the Notes script has registered its listener.
window.dispatchEvent(new Event('reading-interaction-ready'));
function feedbackHtml(id){
  if(!isResult())return '';
  const f=state.feedback?.[id];if(!f)return '';
  return `<div class="feedback ${e(f.status)}" data-feedback="${e(id)}"><div class="feedback-head"><strong>${e(statusNames[f.status])}</strong><button data-explain="${e(id)}">Xem giải thích</button></div><p>${e(f.reason)}</p></div>`;
}
function field(id,label,kind){
  const value=state.answers[id]||'';
  const dom='answer-'+id.replaceAll('.','-');
  return `<div class="answer-field ${kind==='paragraph'?'field-paragraph':''}" data-field="${e(id)}"><label for="${dom}">${e(label)}<span class="field-indicator" data-indicator="${e(id)}">${value?'Đã điền':'Chưa điền'}</span></label><textarea id="${dom}" data-target="${e(id)}" rows="${kind==='radar'?2:3}" placeholder="${kind==='radar'?(materialsV2()?'Viết gọn thông tin cần tìm…':'[Loại thông tin] Đối tượng : Đặc điểm…'):(materialsV2()?'Viết bản cô đọng…':'Viết bản nén của bạn…')}" ${writable()?'':'readonly'}>${e(value)}</textarea>${feedbackHtml(id)}</div>`;
}
function paragraphHtml(p){return `<section class="passage-block" id="paragraph-${p.id}"><div class="paragraph-heading"><span class="paragraph-letter cbt-paragraph-label">${p.id}</span><h3>ĐOẠN ${p.id}</h3></div><div class="passage-text cbt-reading-passage" data-annotation-root-key="materials-paragraph-${p.id}" data-question-numbers="1 2 3 4">${materialsArticleHtml(p.id,p.text,true)}</div>${field(p.target,materialsV2()?`Cô đọng đoạn ${p.id}`:`Nén cấp 1 đoạn ${p.id}`,'paragraph')}</section>`;}
function questionHtml(q){
  const flagged=state.flags.includes(q.number),val=state.answers[q.targets.section]||'';
  return `<section class="question-block" id="question-${q.number}" data-question-number="${q.number}"><div class="question-top"><span class="question-number cbt-question-number">${q.number}</span><p class="question-text cbt-reading-questions" data-annotation-root-key="materials-question-${q.number}" data-question-number="${q.number}">${materialsArticleHtml('Q'+q.number,q.text)}</p><button class="flag-button" data-flag="${q.number}" aria-label="Đánh dấu câu ${q.number}" aria-pressed="${flagged}" ${writable()?'':'disabled'}>⚑</button></div><div class="answer-field"><details class="question-method"><summary>${materialsV2()?'Gợi ý cô đọng':'Gợi ý nén câu hỏi'}</summary><div class="source-hint">${e(q.hint)}</div></details></div>${field(q.targets.radar,materialsV2()?'Cô đọng thông tin cần tìm':'Nén câu hỏi','radar')}${materialsV2()?'':field(q.targets.evidence_l1,'Nén cấp 1 câu dẫn chứng','evidence')}<div class="selection-field"><label for="answer-${q.targets.section.replaceAll('.','-')}">Đoạn chứa thông tin</label><select id="answer-${q.targets.section.replaceAll('.','-')}" data-target="${e(q.targets.section)}" ${writable()?'':'disabled'}><option value="">Chọn…</option>${'ABCDEFGH'.split('').map(l=>`<option value="${l}" ${val===l?'selected':''}>Đoạn ${l}</option>`).join('')}</select></div><button class="quiet jump-selected" data-view-selected="${q.number}" ${val?'':'hidden'}>Xem đoạn đã chọn ↗</button>${feedbackHtml(q.targets.section)}${materialsV2()?field(q.targets.evidence_l1,'Cô đọng câu chứa thông tin','evidence'):''}</section>`;
}
function summaryHtml(){
  if(!isResult())return '';
  const sections=content.targets.filter(t=>t.kind==='section');
  const correct=sections.filter(t=>state.feedback?.[t.id]?.status==='correct').length;
  return `<div class="result-summary"><div><strong>${correct}/4</strong><p>${localDemo?'Lựa chọn đoạn đã ghi nhận':'Matching Information'}</p></div><div><strong>${materialsV2()?'16 phần cô đọng':'16 phần nén'}</strong><p>Phản hồi riêng dưới từng ô</p><small>Không quy đổi band IELTS</small></div></div>`;
}
function render(){
  if(serverClient?.state?.accessRevoked){showAccessRevoked();return;}
  if(!content)return;
  document.body.classList.toggle('headings-homework',headings());
  document.body.classList.toggle('sentence-homework',content.type==='sentence_completion');
  document.body.classList.toggle('homework-concise',!tfng());
  if(scenario==='entry'){renderEntry();return;}
  if(headings())app.innerHTML=window.ReadingHeadingsRenderer.shell(content,{state,teacher,writable:writable(),feedback:feedbackHtml,mobilePane,scale});
  else if(lessonRenderer())app.innerHTML=lessonRenderer().shell(content,{state,teacher,writable:writable(),feedback:feedbackHtml,mobilePane,scale});
  else app.innerHTML=`<div class="lesson-head"><div><h1>${e(content.title)}</h1><div class="lesson-meta"><span>Matching Information · Câu 1–4</span><span>${materialsV2()?'Cô đọng thông tin':'Nén cấp 1'}</span><span>8 đoạn đọc</span></div></div><div class="learner"><strong>Học viên minh họa</strong><span>· Lớp 6.0–7.0</span><button class="quiet" data-action="identity">Đổi người</button></div></div>${teacher?'<div class="notice teacher-notice"><strong>Giảng viên · Chỉ xem bản minh họa.</strong> Chưa kiểm đăng nhập hoặc quyền lớp thật. Nháp lưu lúc '+timeLabel(state.savedAt)+'.</div>':''}${isResult()?'<div class="notice result-note"><strong>Phản hồi mô phỏng để duyệt giao diện.</strong> Bài minh họa riêng; chưa gọi AI, ghi Docs hoặc tính điểm thật.</div>':''}${state.status==='waiting'?'<div class="notice waiting-card"><span class="spinner"></span><span><strong>Đang chờ chấm · Mô phỏng</strong><br>Bản gửi được giữ riêng. <button class="quiet" data-action="show-result">Xem kết quả mô phỏng →</button></span></div>':''}<div class="mobile-tabs" role="tablist" aria-label="Vùng làm bài"><button role="tab" id="tab-passage" aria-controls="pane-passage" aria-selected="${mobilePane==='passage'}" data-pane="passage">${materialsV2()?'Bài đọc & cô đọng đoạn':'Bài đọc & nén đoạn'}</button><button role="tab" id="tab-questions" aria-controls="pane-questions" aria-selected="${mobilePane==='questions'}" data-pane="questions">Câu hỏi 1–4</button></div><div class="study-grid"><section class="study-pane ${mobilePane==='passage'?'active':''}" id="pane-passage" aria-label="${materialsV2()?'Bài đọc và cô đọng đoạn':'Bài đọc và nén đoạn'}"><div class="pane-heading"><div><h2>${materialsV2()?'Bài đọc & cô đọng đoạn':'Bài đọc & nén đoạn'}</h2><small>${materialsV2()?'Viết gọn ý chính của từng đoạn':'Đọc từng đoạn, tự viết bản nén'}</small></div><nav class="pane-jumps" aria-label="Chuyển đoạn">${content.paragraphs.map(p=>`<button data-paragraph="${p.id}" aria-label="Đến đoạn ${p.id}">${p.id}</button>`).join('')}</nav></div><div class="pane-scroll" id="scroll-passage"><button class="mobile-return" data-action="return-question" hidden>← Về câu đang làm</button><div class="source-intro"><h2>${e(content.title)}</h2><p>${e(content.subtitle)}</p></div>${content.paragraphs.map(paragraphHtml).join('')}</div></section><section class="study-pane ${mobilePane==='questions'?'active':''}" id="pane-questions" aria-label="Câu hỏi Matching Information"><div class="pane-heading"><div><h2>Matching Information</h2><small>${materialsV2()?'Cô đọng thông tin · chọn đoạn · cô đọng câu chứa thông tin':'Nén câu hỏi · tìm thông tin · chọn đoạn'}</small></div><nav class="pane-jumps" aria-label="Chuyển câu hỏi">${content.questions.map(q=>`<button data-question="${q.number}" class="${state.flags.includes(q.number)?'flagged':''}" aria-label="Đến câu ${q.number}">${q.number}</button>`).join('')}</nav></div><div class="pane-scroll" id="scroll-questions">${summaryHtml()}${materialsV2()?'<details class="question-method"><summary>Cách làm</summary><p>'+e(content.studentInstruction)+'</p></details>':'<details class="question-method"><summary>Cách nén câu hỏi</summary><p><strong>[Phân loại thông tin] Đối tượng : Đặc điểm</strong></p><p>Xác định loại thông tin cần tìm, rồi nén đối tượng và đặc điểm.</p></details>'}<p class="question-instruction">${e(content.instruction)}</p>${content.questions.map(questionHtml).join('')}${document.body.hasAttribute('data-submit-progress')?'':'<p class="minimum-note">Đủ 16/20 phần để gửi chấm.</p>'}</div></section></div><footer class="study-footer"><div class="progress-area"><div class="progress-label" id="progress-label"></div><div class="progress-track"><span id="progress-bar"></span></div></div><span class="save-state" id="save-state" aria-live="polite"></span><div class="footer-tools"><div class="font-control"><button class="quiet" data-font="-10" aria-label="Giảm cỡ chữ">A−</button><span id="font-scale">${scale}%</span><button class="quiet" data-font="10" aria-label="Tăng cỡ chữ">A+</button></div><button class="quiet notes-button" data-action="notes">Ghi chú</button><button class="quiet history-button" data-action="history">Lịch sử</button><button class="quiet" data-action="review">Rà soát</button>${teacher?'<span class="quiet">Chỉ xem</span>':isResult()?'<button class="primary" data-action="edit">Sửa bài</button>':state.status==='waiting'?'<button class="secondary" data-action="show-result">Xem mẫu</button>':'<button class="primary" id="grade-button" data-action="grade">Chấm bài</button>'}</div></footer><aside id="notes-panel" class="general-notes" hidden><header><strong>Ghi chú của bạn</strong><button class="close-button" data-action="close-notes" aria-label="Đóng ghi chú">×</button></header><div class="homework-notes"><label for="general-note">Chọn chữ trong bài đọc hoặc câu hỏi để Highlight / Note.</label><textarea id="general-note" placeholder="Ghi chú chung cho bài…" ${writable()?'':'readonly'}>${e(state.notes||'')}</textarea></div></aside>`;
  app.removeAttribute('aria-busy');
  document.querySelector('#scenario').value=scenario==='sample-current'?'draft':scenario;
  updateProgress();
  if(serverMode){adaptServerScreen();classicResultControl();materialsSupport()?.decorate(app,teacher);}
  if(serverMode)window.ReadingMaterialsExperience?.decorate();
  if(serverMode&&headings())window.ReadingSharePractice?.bind({content,teacher,client:serverClient,attemptId:state.serverAttempt?.attemptId,readonly:teacher||state.status!=='draft'});
  document.querySelectorAll('textarea[data-target]').forEach(autoGrow);
  homeworkDemo?.decorate({content,state,showModal,reset:()=>{state=newState();originalDraft=structuredClone(state);history=[];draftStorage.removeItem(storageKey);render();}});
  butterflies()?.decorate();
  if(serverMode)receiptControl();
  if(materialsReceiptView()&&materialsDraftHint(completed()))updateProgressLabel(completed());
  requestAnimationFrame(()=>window.ReadingAnnotations?.install());
}
function autoGrow(input){input.style.height='auto';input.style.height=Math.max(input.dataset.compactField==='true'?44:80,input.scrollHeight+2)+'px';}
function describeReturnToDraft(button){
  if(!materialsReceiptView()||button.dataset.action!=='server-return-draft')return false;
  button.setAttribute('aria-description','Mở lại nháp hiện tại, không nộp bài.');
  return true;
}
function gradeDescription(count){return count<minimumRequired()?`Cần thêm ${minimumRequired()-count} phần để đủ điều kiện chấm`:`Đã đủ ${minimumRequired()} phần để chấm`;}
function updateProgressLabel(count){
  const label=document.querySelector('#progress-label');
  if(!label)return;
  const total=totalTargets(),draftProgress=lessonRenderer()?.draftProgress;
  let text=`Đã điền ${count}/${total} phần`;
  if(draftProgress&&writable())text=draftProgress(count,total,minimumRequired());
  if(document.body.hasAttribute('data-submit-progress')){
    const isStudentDraft=!teacher&&state.status==='draft';
    label.parentElement.classList.toggle('homework-submit-progress',isStudentDraft);
    if(isStudentDraft){
      const missing=minimumRequired()-count;
      const filled=`Đã điền ${count===total?'đủ ':''}${count}/${total} mục.`;
      let guidance=missing>0?`Cần điền thêm ${missing} mục để nộp bài.`:'Bạn có thể nộp bài để chấm.';
      if(headings()&&!writable())guidance=`Hoàn thành bài luyện ChatGPT để ${missing>0?'tiếp tục':'nộp bài'}.`;
      text=`${filled} ${guidance}`;
    }
  }
  const hint=materialsDraftHint(count);
  if(hint)text=count+'/'+total+' · '+hint;
  if(state.status==='draft'&&!teacher&&serverClient?.peerReceived?.())text='Đã nhận bài. Nháp tại đây được giữ riêng.';
  const advice=document.querySelector('#grade-button')?.dataset.draftMessage;
  if(advice&&!serverClient?.peerReceived?.())text=advice;
  if(receiptPending())text=`Đã điền ${count}/${total} mục. Chưa rõ lần nộp trước.`;
  const sending=document.querySelector('#grade-button')?.dataset.submitting;
  if(sending)text=sending;
  if(label.textContent!==text)label.textContent=text;
  const button=document.querySelector('#grade-button');
  if(button&&!button.dataset.receipt&&!sending&&(hint||button.dataset.beforeHint)){
    if(hint&&text.endsWith(hint)){
      if(!button.dataset.beforeHint)button.dataset.beforeHint='Nộp bài';
      const title=reviewLabel();
      if(button.textContent!==title)button.textContent=title;
      button.setAttribute('aria-description',text);
    }else if(button.dataset.beforeHint){
      if(['Xem Lịch sử','Kiểm tra nháp'].includes(button.textContent))button.textContent=button.dataset.beforeHint;
      delete button.dataset.beforeHint;
      button.setAttribute('aria-description',gradeDescription(count));
    }
  }
}
function updateProgress(){
  if(!content||!state)return;
  const count=completed();
  updateProgressLabel(count);
  const bar=document.querySelector('#progress-bar');if(bar)bar.style.width=(count/totalTargets()*100)+'%';
  const save=document.querySelector('#save-state');if(save)save.textContent=storageAvailable?(state.savedAt?`Đã lưu trên thiết bị · ${timeLabel(state.savedAt)}`:'Lưu tự động trên thiết bị'):'Chưa lưu được · Giữ trang đang mở';
  const grade=document.querySelector('#grade-button');if(grade&&!grade.dataset.receipt&&!grade.dataset.submitting&&!describeReturnToDraft(grade))grade.setAttribute('aria-description',grade.dataset.beforeHint?document.querySelector('#progress-label').textContent:gradeDescription(count));
  content.targets.forEach(t=>{const el=document.querySelector('[data-indicator="'+t.id+'"]');if(el)el.textContent=filled(t)?'Đã điền':'Chưa điền';});
  if(tfng())window.ReadingTfngRenderer?.updateProgress?.(content,filled);
  else document.querySelectorAll('[data-target]').forEach(input=>{
    const field=input?.closest('.answer-field,.selection-field');
    if(field){const value=filled({id:input.dataset.target})?'filled':'empty';if(field.dataset.fillState!==value)field.dataset.fillState=value;input.setAttribute('aria-description',value==='filled'?'Đã điền':'Chưa điền');}
  });
  if(serverMode)adaptServerSave();
  butterflies()?.refresh();
}
// A shortcut comes only from the current draft. Never reuse a browser-wide
// position when the learner, assignment or run changes on a shared device.
function offerGreenFlag(){
  if(content.type!=='green-roofs'||!writable())return;
  const n=state.flags?.findLast(value=>Number.isInteger(value)&&content.questions.some(q=>q.number===value));
  if(!n)return;
  const tab=app.querySelector('#tab-questions'),mobile=tab?.offsetWidth>0;
  const button=mobile?tab:document.createElement('button');
  const original=button.textContent;
  if(!mobile){
    button.type='button';button.className='quiet';
    app.querySelector('#pane-questions .pane-heading h2').after(button);
  }
  button.dataset.resumeQuestion=String(n);
  button.textContent='⚑ Tiếp tục câu '+n;
  function clear(){
    app.removeEventListener('click',onClick,true);
    delete button.dataset.resumeQuestion;
    if(mobile)button.textContent=original;else button.remove();
  }
  function onClick(event){
    if(!button.isConnected){clear();return;}
    if(button.contains(event.target)){
      clear();
      if(!writable()||!state.flags.includes(n))return;
      jumpTo('question',n);
      requestAnimationFrame(()=>{
        const flag=app.querySelector('[data-flag="'+n+'"]');
        const group=flag?.closest('.green-question');
        const stem=group?.querySelector('.question-text');
        const heading=group?.closest('.study-pane')?.querySelector('.pane-heading');
        if(stem&&heading){
          const delta=stem.getBoundingClientRect().top-heading.getBoundingClientRect().bottom-12;
          if(delta<0)(mobile?window:group.closest('.pane-scroll'))?.scrollBy({top:delta,behavior:'instant'});
        }
        group?.querySelector('[data-choice-slot="'+n+'"]')?.focus({preventScroll:true});
      });
    }else if(event.target.closest('[data-flag],[data-question],[data-pane]'))clear();
  }
  app.addEventListener('click',onClick,true);
}
function setMobilePane(pane){
  butterflies()?.pane(pane);
  const mobile=matchMedia('(max-width:800px), (max-width:1000px) and (max-height:500px)').matches;
  if(mobile&&mobilePane!==pane){panePositions[mobilePane]=scrollY;mobilePane=pane;}
  document.querySelectorAll('[data-pane]').forEach(b=>b.setAttribute('aria-selected',String(b.dataset.pane===pane)));
  document.querySelectorAll('.study-pane').forEach(p=>p.classList.toggle('active',p.id==='pane-'+pane));
  if(mobile){
    // On the first switch begin at the work tabs. Preserve even a saved zero.
    const tabs=app.querySelector('.mobile-tabs');
    const start=!teacher&&(homeworkDemo||document.body.hasAttribute('data-reading-space'))&&tabs
      ? tabs.getBoundingClientRect().top+scrollY : 0;
    scrollTo({top:panePositions[pane]??start,behavior:'instant'});
  }
}
function jumpTo(kind,value){
  const pane=kind==='paragraph'?'passage':'questions';
  if(kind==='question'){activeQuestion=Number(value);butterflies()?.page(activeQuestion);}
  setMobilePane(pane);
  const target=document.querySelector('#'+kind+'-'+value);
  requestAnimationFrame(()=>{
    target?.scrollIntoView({block:'start',behavior:'instant'});
    if(['tfng','green-roofs','matching_people','sentence_completion'].includes(content.type)&&matchMedia('(max-width:800px), (max-width:1000px) and (max-height:500px)').matches){
      const heading=target?.closest('.study-pane')?.querySelector('.pane-heading');
      if(heading&&target){const edge=heading.getBoundingClientRect().bottom+12,top=target.getBoundingClientRect().top;if(top<edge)scrollBy({top:top-edge,behavior:'instant'});}
    }
    target?.classList.remove('highlight-arrival');requestAnimationFrame(()=>target?.classList.add('highlight-arrival'));
  });
}
function jumpField(id){
  if(content.type==='matching_people'||butterflies())return jumpRepairField(id);
  const target=content.targets.find(item=>item.id===id);
  if(!target)return;
  jumpTo(target.paragraph?'paragraph':'question',target.paragraph||target.question);
  setTimeout(()=>{
    const input=document.querySelector('[data-target="'+id+'"]');
    if(!input)return;
    if(serverMode&&content.type==='green-roofs')input.scrollIntoView({block:'center',behavior:'instant'});
    input.focus({preventScroll:true});
  },40);
}
// Đi đúng ô, kể cả ô dưới cùng của câu hỏi và select chỉ xem; không sửa giá trị.
function jumpRepairField(id){
  const paragraph=content.paragraphs.find(p=>p.target===id||headings()&&p.id===content.targets.find(t=>t.id===id)?.paragraph||Object.values(p.targets||{}).includes(id));
  const question=content.questions.find(q=>Object.values(q.targets).includes(id));
  const person=content.type==='matching_people'&&content.people.find(p=>p.analyses.some(a=>Object.values(a.targets).includes(id)));
  if(!paragraph&&!question&&!person)return;
  if(question){activeQuestion=question.number;butterflies()?.page(activeQuestion);}
  setMobilePane(question||person?'questions':'passage');
  requestAnimationFrame(()=>{
    const input=[...document.querySelectorAll('[data-target]')].find(el=>el.dataset.target===id);if(!input)return;
    input.scrollIntoView({block:'center',behavior:'instant'});
    if(document.body.classList.contains('has-repair-workspace')&&matchMedia('(max-width:800px), (max-width:1000px) and (max-height:500px)').matches){
      const bottom=document.querySelector('.study-footer').getBoundingClientRect().top-8;
      const source=input.closest('.answer-field,.selection-field')?.querySelector('.repair-source-context');
      const rect=input.getBoundingClientRect(),sourceRect=source?.getBoundingClientRect();
      const start=sourceRect&&rect.bottom-sourceRect.top<=bottom-8?sourceRect.top:rect.top;
      const height=rect.bottom-start;
      const desired=Math.max(8,(bottom-height)/2);
      window.scrollBy({top:start-desired,behavior:'instant'});
    }
    const focus=input.disabled?input.closest('.selection-field,.answer-field'):input;
    if(focus){if(input.disabled)focus.tabIndex=-1;focus.focus({preventScroll:true});}
  });
}
function showModal(title,body,actions=''){
  lastTrigger=document.activeElement;
  modal.innerHTML=`<div class="dialog-top"><h2 id="modal-title">${e(title)}</h2><button class="close-button" data-close-modal aria-label="Đóng">×</button></div>${body}${actions?'<div class="dialog-actions">'+actions+'</div>':''}`;
  modal.showModal();
}
function closeModal(){modal.close();}
function focusHistoryDestination(){
  if(document.documentElement.dataset.izoneTheme!=='master170'||document.body.dataset.m170Product!=='materials'||document.activeElement!==document.body)return;
  const heading=app.querySelector('h1');if(!heading)return;
  heading.tabIndex=-1;heading.focus({preventScroll:true});heading.scrollIntoView({block:'nearest',behavior:'instant'});
}
function reviewTargetLabel(target){
  if(target.paragraph||target.question||content.type!=='matching_people')return target.paragraph||target.question;
  // Dùng đúng người và thứ tự phát biểu trên bài, độc lập với đáp án học viên đã chọn.
  for(const person of content.people){
    const statement=person.analyses.find(a=>a.targets[target.kind]===target.id);
    if(statement)return person.analyses.length>1?person.id+(statement.index+1):person.id;
  }
  return target.label;
}
function materialsReceiptView(){
  return serverMode&&!teacher&&!localDemo&&!homeworkDemo&&document.body.hasAttribute('data-receipt-tabs');
}
// Indication only. Never infer changed answers from a draft revision.
function materialsDraftHint(count){
  if(!materialsReceiptView()||state?.status!=='draft'||!writable()||count<minimumRequired())return '';
  const {identity,runNo,revision,state:save}=serverClient;
  if(!identity?.ownerId||!identity.courseId||!Number.isSafeInteger(runNo)||runNo<1||
     !Number.isSafeInteger(revision)||revision<1||save?.conflict)return '';
  const last=reviewReference();
  if(last?.status!=='needs_review')return '';
  if(last.reviewPending)return pendingReceipt(last);
  const draft=save?.status==='saved'?'Nháp #'+revision:'Nháp đang sửa';
  return draft+' · Đã nhận #'+last.draftRevision+' (lượt '+runNo+'). Báo giáo viên đối chiếu. '+(reviewLabel()==='Xem Lịch sử'?'Xem bản đã nhận.':'Kiểm tra nháp trước. Nếu đổi đáp án, bạn sẽ được hỏi trước khi nộp.');
}
function pendingReceipt(a){
  if(a?.documentPending)return 'Đã có kết quả. Tài liệu đang được xác minh.';
  if(!a?.reviewPending)return '';
  return 'Đã nhận bài. Một phần đang được kiểm tra thêm. Em không cần nộp lại.'+
    (a.nextUpdate>Date.now()?' Cập nhật trước '+new Date(a.nextUpdate).toLocaleString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh'})+' (giờ Việt Nam).':'');
}
function reviewLabel(){
  const ref=reviewReference();
  return ref&&serverClient.state.status==='saved'&&ref.draftRevision===serverClient.revision?'Xem Lịch sử':'Kiểm tra nháp';
}
function reviewReference(){
  const {runNo,initialHistory}=serverClient;
  const candidates=[...(initialHistory?.attempts||[])];
  if(latestServerAttempt?.attemptId)candidates.unshift(latestServerAttempt);
  const seen=new Set();
  let last;
  for(const a of candidates){
    if(!a?.attemptId||a.runNo!==runNo||seen.has(a.attemptId)||
       !Number.isSafeInteger(a.draftRevision)||a.draftRevision<1)continue;
    seen.add(a.attemptId);
    if(!last||a.draftRevision>last.draftRevision)last=a;
  }
  return last?.status==='needs_review'?last:null;
}
function materialsAttemptText(a){
  if(pendingReceipt(a))return pendingReceipt(a);
  if(a.status==='queued')return 'Đã nhận bài, đang chờ chấm. Bạn có thể xem lại trong Lịch sử.';
  if(a.status==='processing')return 'Đã nhận bài, đang chấm. Bạn có thể xem lại trong Lịch sử.';
  if(a.status==='needs_review'||(a.status==='failed'&&a.errorCode==='AI_OUTCOME_UNKNOWN'))
    return 'Đã nhận bài, chưa có điểm. Hãy báo giáo viên số lượt và thời gian nộp để đối chiếu. Không nộp lại.';
  if(a.status==='failed')return 'Đã nhận bài nhưng chấm chưa thành công. Hãy báo giáo viên số lượt và thời gian nộp. Không nộp lại.';
  if(a.status==='done')return 'Đã có kết quả. Chọn Xem để đọc phản hồi.';
  return '';
}
function materialsHistoryNote(attempts){
  if(receiptPending())return 'Chưa xác minh được lần nộp đang chờ. Về nháp và chọn “Kiểm tra biên nhận”. Nếu vẫn chưa rõ, hãy liên hệ giáo viên. Không nộp lại.';
  return attempts.length?'Xem trạng thái của từng bản gửi bên dưới.':'Lịch sử hiện chưa hiển thị bản gửi nào.';
}
function review(){
  if(serverMode&&window.MaterialsRepairWorkspace?.review())return;
  const sending=document.querySelector('#grade-button')?.dataset.submitting;
  const groups=headings()?window.ReadingHeadingsRenderer.reviewGroups:lessonRenderer()?lessonRenderer().reviewGroups:materialsV2()?[['Cô đọng thông tin cần tìm','radar'],['Đoạn chứa thông tin','section'],['Cô đọng câu chứa thông tin','evidence_l1'],['Cô đọng các đoạn A–H','paragraph']]:[['Nén thông tin câu hỏi','radar'],['Nén câu chứa thông tin','evidence_l1'],['Đáp án Matching Information','section'],['Nén các đoạn A–H','paragraph']];
  showModal('Rà soát bài làm',`<p>Đã điền <strong>${completed()}/${totalTargets()} phần</strong>. ${sending||(receiptPending()?'Chưa rõ lần nộp trước.':serverClient?.peerReceived?.()?'Đã nhận bài. Nháp tại đây được giữ riêng.':completed()<minimumRequired()?'Cần thêm '+(minimumRequired()-completed())+' phần để đủ điều kiện gửi chấm.':(materialsDraftHint(completed())||'Đã đủ khối lượng để chấm.'))}</p><div class="review-groups">${groups.map(([label,kind])=>`<div class="review-group"><h3>${label}</h3><div class="review-items">${content.targets.filter(t=>t.kind===kind).map(t=>`<button data-jump-field="${t.id}" class="${filled(t)?'filled':''} ${state.flags.includes(t.question)?'flagged':''}" data-status="${filled(t)?'✓':'Trống'}" aria-label="${e(t.label)}">${e(reviewTargetLabel(t))}</button>`).join('')}</div></div>`).join('')}</div><p class="minimum-note">Chữ được tô là phần đã điền, chưa phải kết quả đúng. ⚑ là câu bạn muốn xem lại.</p>`,sending?'<button class="primary" disabled data-grade-wait>Đang gửi…</button>':writable()?'<button class="primary" data-action="grade">'+(receiptPending()?'Kiểm tra biên nhận':serverClient?.peerReceived?.()?'Xem Lịch sử':materialsReceiptView()?e(document.querySelector('#grade-button')?.textContent.trim()||'Nộp bài'):'Chấm bài')+'</button>':'');
  if(serverClient?.draftNotice?.())receiptControl();
}
function grade(){
  if(homeworkDemo){homeworkDemo.showFeedback(showModal);return;}
  if(serverMode)return serverGrade();
  closeModal();
  if(completed()<minimumRequired()){review();return;}
  persist();
  showModal('Xem luồng chấm trong prototype',`<p>Bạn đã điền ${completed()}/${totalTargets()} phần. Bộ chấm thật chưa được nối ở chặng này.</p><p>Để xem trạng thái chờ và phản hồi, prototype sẽ mở <strong>một bài làm minh họa riêng</strong>. Bài bạn vừa nhập vẫn được lưu trên thiết bị.</p>`, '<button class="secondary" data-close-modal>Tiếp tục bài của tôi</button><button class="primary" data-action="simulate">Xem mô phỏng chấm</button>');
}
async function getFixture(){if(!fixture){const r=await fetch('/__prototype__/review');if(!r.ok)throw Error('Không tải được phản hồi minh họa');fixture=await r.json();}return fixture;}
async function changeScenario(next){
  if(state&&writable()&&state.savedAt)persist();
  scenario=next;
  const nextUrl=new URL(location.href);if(next==='current')nextUrl.searchParams.delete('scenario');else nextUrl.searchParams.set('scenario',next);try{window.history.replaceState(null,'',nextUrl);}catch{/* URL không được chặn xử lý bài hoặc màn đang xem. */}
  if(next==='current')state=structuredClone(originalDraft);
  else if(next==='empty'||next==='entry')state=newState();
  else {
    const f=await getFixture();state=newState();state.isSample=true;state.answers=structuredClone(f.answers);state.savedAt=new Date().toISOString();
    if(next==='draft'){for(const t of content.targets.slice(-4))state.answers[t.id]='';state.flags=[4];}
    if(next==='waiting')state.status='waiting';
    if(next==='review'){state.status='review';state.feedback=structuredClone(f.feedback);}
  }
  panePositions.passage=0;panePositions.questions=null;render();scrollTo(0,0);
}
function renderEntry(){
  app.innerHTML=`<section class="entry"><div><p class="eyebrow">READING 67 · LUYỆN KỸ NĂNG</p><h1>${e(content.title)}</h1><p>Đọc để hiểu ý. Nén để giữ điều cốt lõi.</p><small>Matching Information · Câu 1–4<br>8 đoạn đọc · 20 phần trả lời</small></div><div class="entry-card"><h2>Bài luyện của bạn</h2><p>Học viên minh họa · Lớp 6.0–7.0</p><ol><li>Nén cấp 1 các đoạn A–H.</li><li>Nén thông tin của từng câu hỏi.</li><li>Tìm và nén câu chứa thông tin.</li><li>Chọn đoạn A–H cho câu 1–4.</li></ol><p class="minimum-note">Đổi qua lại tự do. Đủ 16/20 phần để chấm. Bài luyện không có đồng hồ đếm ngược.</p><button class="primary" data-action="start">Bắt đầu làm bài</button><button class="quiet" data-action="history">Xem lịch sử minh họa</button></div></section>`;app.removeAttribute('aria-busy');
}
function explanationFor(id,trigger){
  if(serverMode)window.MaterialsRepairWorkspace?.rememberExplanation();
  explanationIndex=content.targets.findIndex(t=>t.id===id);if(explanationIndex<0)return;
  const t=content.targets[explanationIndex],f=state.feedback?.[id];if(!f)return;
  const opening=!explanation.open;
  if(opening)lastTrigger=trigger||document.activeElement;
  if(lessonRenderer()){
    const attempt=state.serverAttempt||window.ReadingMaterialsExperience?.repair?.attempt;
    explanation.innerHTML=lessonRenderer().explanation(content,{target:t,state,attempt,index:explanationIndex,statusNames});
    if(opening)explanation.showModal();
    explanation.querySelector('[data-close-explanation]').focus({preventScroll:true});
    const restored=window.MaterialsRepairWorkspace?.restoreExplanation(id);
    if(!restored)requestAnimationFrame(()=>{const source=explanation.querySelector('.explanation-active-paragraph'),pane=explanation.querySelector('.explanation-dialog-passage-scroll');if(source&&pane)pane.scrollTop=source.offsetTop-pane.offsetTop-12;});
    return;
  }
  const q=content.questions.find(q=>q.number===t.question);
  const section=t.paragraph||(localDemo?state.answers[q?.targets.section]:fixture.answers[q?.targets.section])||'A';
  const p=content.paragraphs.find(p=>p.id===section);
  const radar=t.kind==='radar';
  explanation.innerHTML=`<div class="explanation-dialog-shell"><header class="explanation-dialog-header"><div><p class="kicker">PHẢN HỒI MÔ PHỎNG</p><h2 id="explanation-dialog-title">${e(t.label)}</h2></div><button class="explanation-dialog-close" data-close-explanation aria-label="Đóng giải thích">×</button></header><div class="explanation-dialog-columns"><section class="explanation-dialog-passage"><div class="explanation-dialog-pane-head"><strong>Nguồn đối chiếu</strong><span>${radar?'Câu hỏi '+q.number:'Đoạn '+section}</span></div><div class="explanation-dialog-passage-scroll">${q?'<h3>Câu '+q.number+'</h3><div class="evidence-box">'+e(q.text)+'</div>':''}<h3 style="font-size:14px;margin-top:22px">${e(content.title)}</h3>${content.paragraphs.map(pp=>`<div class="popup-paragraph ${pp.id===section&&!radar?'explanation-active-paragraph':''}" data-popup-paragraph="${pp.id}"><strong>${pp.id}</strong>${pp.text.split('\n\n').map(s=>'<p>'+e(s)+'</p>').join('')}</div>`).join('')}</div></section><section class="explanation-dialog-detail"><div class="explanation-dialog-detail-scroll"><div class="notice">Ví dụ để duyệt cách đọc nhận xét. Chưa có kết quả AI thật.</div><div class="explanation-dialog-answer"><span>Kết quả minh họa</span><strong>${e(statusNames[f.status])}</strong></div><h3>Bài làm minh họa</h3><div class="answer-copy">${e(state.answers[id]||'Chưa trả lời')}</div><h3>Vì sao?</h3><p>${e(f.reason)}</p><h3>Mẫu đối chiếu từ bộ chấm đang dùng</h3><div class="evidence-box">${e(f.modelAnswer)}</div><h3>Bước nên sửa / kiểm lại</h3><p>${e(f.nextStep)}</p><p class="minimum-note">Màu nền là lớp trình bày của prototype, không phải màu gốc của tài liệu.</p><div class="dialog-stepper"><button class="secondary" data-explain-offset="-1" ${explanationIndex===0?'disabled':''}>← Phần trước</button><span>${explanationIndex+1}/${totalTargets()}</span><button class="secondary" data-explain-offset="1" ${explanationIndex===totalTargets()-1?'disabled':''}>Phần sau →</button></div></div></section></div></div>`;
  if(localDemo){
    const modelHeading=[...explanation.querySelectorAll('h3')].find(node=>node.textContent==='Mẫu đối chiếu từ bộ chấm đang dùng');
    if(modelHeading){modelHeading.nextElementSibling?.remove();modelHeading.remove();}
    explanation.querySelector('.minimum-note').remove();
  }else if(serverMode){
    explanation.querySelector('.kicker').textContent='PHẢN HỒI READ 67';
    const reviewedAttempt=state.serverAttempt||window.ReadingMaterialsExperience?.repair?.attempt;
    explanation.querySelector('.notice').textContent='Kết quả thật của bản đã gửi #'+(reviewedAttempt?.draftRevision||'')+'. Bài đang chỉnh được lưu thành nháp riêng.';
    if(reviewedAttempt)explanation.querySelector('.answer-copy').textContent=reviewedAttempt.snapshot.answers[id]||'Chưa trả lời';
    explanation.querySelector('.explanation-dialog-answer span').textContent='Kết quả bộ chấm';
    for(const h of explanation.querySelectorAll('h3'))if(h.textContent==='Bài làm minh họa')h.textContent='Bài bạn đã gửi';
    explanation.querySelector('.minimum-note').textContent='Màu nền là lớp trình bày giúp đối chiếu nguồn và bản nén.';
  }
  if(opening)explanation.showModal();
  explanation.querySelector('[data-close-explanation]').focus({preventScroll:true});
  const restoredExplanation=serverMode&&window.MaterialsRepairWorkspace?.restoreExplanation(id);
  requestAnimationFrame(()=>{if(!radar&&!restoredExplanation){const el=explanation.querySelector('[data-popup-paragraph="'+section+'"]');const scroll=explanation.querySelector('.explanation-dialog-passage-scroll');if(el)scroll.scrollTop=el.offsetTop-scroll.offsetTop-12;}});
}
function historyModal(){
  if(serverMode){serverHistoryModal();return;}
  const items=[...history];
  if(isResult())items.push({id:'current-sample',title:'Bài làm minh họa · Phản hồi mẫu',createdAt:state.savedAt,answers:state.answers,feedback:state.feedback});
  showModal('Lịch sử trên thiết bị',`<p>Chỉ có dữ liệu của bản xem giao diện trên trình duyệt này.</p><div class="history-list">${items.length?items.map((s,i)=>`<div class="history-row"><div><strong>${e(s.title||'Lần làm '+(i+1))}</strong><small>${e(timeLabel(s.createdAt))} · ${s.feedback?'Có phản hồi mô phỏng':'Nháp lưu trên thiết bị'}</small></div><button class="secondary" data-history="${i}">Xem lại</button></div>`).join(''):'<p>Chưa có lượt lưu trong lịch sử. Bài đang làm vẫn được giữ riêng.</p>'}</div><div class="dialog-actions"><button class="secondary" data-close-modal>Đóng</button>${teacher?'':'<button class="primary" data-action="reset">Làm lại từ đầu</button>'}</div>`);
  modal._historyItems=items;
}
function closeNotesAndReturn(){
  generalNotesOpen=false;
  document.querySelector('#notes-panel').hidden=true;
  document.querySelector('[data-action="notes"]')?.focus({preventScroll:true});
}
document.addEventListener('keydown',event=>{
  if(event.key!=='Escape'||event.isComposing||event.defaultPrevented||!generalNotesOpen||
     !event.target.closest?.('#notes-panel')||document.querySelector('dialog[open]'))return;
  event.preventDefault();
  closeNotesAndReturn();
});
function toggleNotes(){generalNotesOpen=!generalNotesOpen;document.querySelector('#notes-panel').hidden=!generalNotesOpen;window.ReadingAnnotations?.refreshNotes();if(generalNotesOpen)document.querySelector('#general-note')?.focus();}
async function action(name){
  if(name==='tfng-help'&&tfng()){if(butterflies()?.guide())return;showModal('Cách làm T/F/NG',window.ReadingTfngRenderer.method());return;}
  if(serverMode&&name==='repair-start'){
    if(window.ReadingMaterialsExperience)window.ReadingMaterialsExperience.start();
    else{const problem=content.targets.find(t=>state.feedback?.[t.id]?.status!=='correct');if(problem)jumpField(problem.id);}
    return;
  }
  if(serverMode&&name==='repair-edit'){await serverAction('repair-edit');return;}
  if(serverMode&&['identity','edit','reset','confirm-reset','server-return-draft'].includes(name)){await serverAction(name);return;}
  if(name==='review')review();
  if(name==='grade')grade();
  if(name==='simulate'){closeModal();await changeScenario('waiting');}
  if(name==='show-result')await changeScenario('review');
  if(name==='notes')toggleNotes();
  if(name==='close-notes')closeNotesAndReturn();
  if(name==='history')historyModal();
  if(name==='start'){scenario='current';state=structuredClone(originalDraft);render();}
  if(name==='identity')showModal('Danh tính minh họa','<p>Chặng 1 dùng một học viên mẫu để duyệt giao diện. Nhận diện và đổi người thật sẽ được nối ở chặng tích hợp.</p>','<button class="primary" data-close-modal>Quay lại bài</button>');
  if(name==='return-question'){document.querySelector('.mobile-return').hidden=true;jumpTo('question',activeQuestion);}
  if(name==='edit'){history.push({id:state.id,title:'Phản hồi minh họa trước khi sửa',createdAt:state.savedAt,answers:structuredClone(state.answers),feedback:structuredClone(state.feedback)});state.status='draft';delete state.feedback;promoteDraft();persist();render();toast('Đang sửa bản minh họa riêng. Bài bạn tự nhập được giữ ở Bài đang làm.');}
  if(name==='reset'){closeModal();showModal('Làm lại từ đầu?','<p>Bản đang làm được đưa vào lịch sử trên thiết bị. Một bản trống mới sẽ được mở; không xóa kết quả cũ.</p>','<button class="secondary" data-close-modal>Giữ bài hiện tại</button><button class="primary" data-action="confirm-reset">Tạo lượt mới</button>');}
  if(name==='confirm-reset'){closeModal();history.push({id:state.id,title:'Bản trước khi làm lại',createdAt:state.savedAt,answers:structuredClone(state.answers),feedback:state.feedback});state=newState();scenario='current';persist();originalDraft=structuredClone(state);render();}
}
document.addEventListener('input',event=>{
  const target=event.target;
  if(target.matches('[data-target]')&&writable()){promoteDraft();state.answers[target.dataset.target]=target.value;if(target.tagName==='TEXTAREA')autoGrow(target);persist();window.ReadingMaterialsExperience?.decorate();}
  if(target.id==='general-note'&&writable()){state.notes=target.value;persist();}
});
document.addEventListener('change',async event=>{
  if(event.target.id==='scenario'){try{await changeScenario(event.target.value);}catch(err){toast(err.message);}}
  if(event.target.matches('select[data-target]')&&writable()){promoteDraft();state.answers[event.target.dataset.target]=event.target.value;persist();const q=content.questions.find(q=>q.targets.section===event.target.dataset.target);const link=q&&document.querySelector('[data-view-selected="'+q.number+'"]');if(link)link.hidden=!event.target.value;window.ReadingMaterialsExperience?.decorate();}
});
document.addEventListener('click',async event=>{
  const button=event.target.closest('button');if(!button)return;
  try{
    if(button.dataset.action)await action(button.dataset.action);
    if(button.hasAttribute('data-close-modal'))closeModal();
    if(button.hasAttribute('data-close-explanation'))explanation.close();
    if(button.dataset.pane)setMobilePane(button.dataset.pane);
    if(button.dataset.paragraph)jumpTo('paragraph',button.dataset.paragraph);
    if(button.dataset.question)jumpTo('question',button.dataset.question);
    if(button.dataset.flag&&writable()){const n=Number(button.dataset.flag);state.flags=state.flags.includes(n)?state.flags.filter(x=>x!==n):[...state.flags,n];button.setAttribute('aria-pressed',String(state.flags.includes(n)));document.querySelector('[data-question="'+n+'"]')?.classList.toggle('flagged',state.flags.includes(n));persist();}
    if(button.dataset.font){scale=Math.max(90,Math.min(120,scale+Number(button.dataset.font)));document.documentElement.style.setProperty('--reading-scale',scale/100);document.querySelector('#font-scale').textContent=scale+'%';document.querySelectorAll('textarea[data-target]').forEach(autoGrow);}
    if(button.dataset.jumpField){closeModal();jumpField(button.dataset.jumpField);}
    if(button.dataset.viewSelected){activeQuestion=Number(button.dataset.viewSelected);const q=content.questions.find(q=>q.number===activeQuestion);const p=state.answers[q.targets.section];if(p){jumpTo('paragraph',p);document.querySelector('.mobile-return').hidden=false;}}
    if(button.dataset.explain)explanationFor(button.dataset.explain,button);
    if(button.dataset.explainOffset){explanationIndex+=Number(button.dataset.explainOffset);explanationFor(content.targets[explanationIndex].id);}
    if(button.dataset.history){const snapshot=modal._historyItems[Number(button.dataset.history)];closeModal();state={...newState(),isSample:!!snapshot.feedback,answers:structuredClone(snapshot.answers),feedback:snapshot.feedback,status:snapshot.feedback?'review':'history',savedAt:snapshot.createdAt};render();focusHistoryDestination();}
    if(button.dataset.serverAttempt){await openHistoryAttempt(button.dataset.serverAttempt,true);}
    if(button.dataset.serverArchive){rememberPeerDraft();historyChoice++;const archived=modal._serverArchives[Number(button.dataset.serverArchive)];closeModal();serverClient.stopPoll();content=serverClient.contentFor?.(archived.contentVersion)??content;state={...newState(),...structuredClone(archived.body),status:'history',savedAt:archived.savedAt,archived};render();focusHistoryDestination();}
    if(button.dataset.previewPerson)await serverClient.changePerson(button.dataset.previewPerson);
    if(button.id==='teacher'){
      if(window.ReadingMaterialsExperience){await window.ReadingMaterialsExperience.menu();return;}
      if(serverMode&&serverClient.identity){
        const target=new URL('./',location.href),person=serverClient.identity;
        target.searchParams.set('server','1');target.searchParams.set('teacher','1');target.searchParams.set('classId',person.courseId);target.searchParams.set('studentRef',person.ownerId);
        if(state.serverAttempt)target.searchParams.set('attemptId',state.serverAttempt.attemptId);
        window.open(target.href,'_blank','noopener');
      }else if(serverMode)window.open('teacher.html','_blank','noopener');
      else window.open(location.pathname+'?teacher=1&scenario=draft','_blank','noopener');
    }
  }catch(err){toast('Chưa thực hiện được: '+err.message);}
});
for(const dialog of [modal,explanation]){
  let pressedOutside=false;
  function outside(ev){const r=dialog.getBoundingClientRect();return ev.clientX<r.left||ev.clientX>r.right||ev.clientY<r.top||ev.clientY>r.bottom;}
  dialog.addEventListener('pointerdown',ev=>pressedOutside=ev.target===dialog&&outside(ev));
  dialog.addEventListener('pointerup',ev=>{if(pressedOutside&&ev.target===dialog&&outside(ev))dialog.close();pressedOutside=false;});
  dialog.addEventListener('close',()=>{
    if(document.documentElement.dataset.izoneTheme==='master170'&&document.body.dataset.m170Product==='materials'&&document.activeElement!==document.body&&!dialog.contains(document.activeElement))return;
    lastTrigger?.focus({preventScroll:true});
  });
}
// Reflow can hide a focused Green Roofs choice under the fixed footer.
// Move only the clipped document row. Leave typing and background updates alone.
window.addEventListener('resize',()=>requestAnimationFrame(()=>{
  const field=document.activeElement?.closest('.green-choice-section .selection-field');
  if(!field||!document.body.classList.contains('homework-concise'))return;
  const pane=field.closest('.pane-scroll');
  if(!pane||getComputedStyle(pane).overflowY!=='visible')return;
  const rect=field.getBoundingClientRect();
  const edge=document.querySelector('.study-footer')?.getBoundingClientRect();
  if(!edge?.height||rect.top>=innerHeight||rect.bottom<=edge.top-8||edge.top<rect.height+16)return;
  window.scrollBy({top:rect.bottom-edge.top+8,behavior:'instant'});
}));
document.addEventListener('focusin',event=>{const q=event.target.closest('.question-block');if(q)activeQuestion=Number(q.dataset.questionNumber);});
window.addEventListener('online',()=>{if(serverMode){serverClient.flush().catch(()=>{});toast(localDemo?'Đã có mạng. Bài demo vẫn lưu trên trình duyệt.':'Đã có mạng. Đang thử lưu phần chưa gửi lên máy chủ.');}else toast('Đã có mạng. Prototype vẫn lưu bài trên thiết bị.');});
window.addEventListener('offline',()=>toast('Đang ngoại tuyến. Bản đang viết được giữ trên thiết bị.'));
async function bootstrap(){
  try{
    if(serverMode){
      const loaded=await serverClient.initialize();teacher=!!loaded.teacher;content=loaded.content;activeQuestion=content.questions[0]?.number||1;scenario='current';state={...newState(),...loaded.draft.body,id:'draft-'+loaded.identity.ownerId,status:'draft',savedAt:loaded.draft.savedAt};
      if(tfng())window.ButterfliesUI?.bind(loaded,{current:()=>({state,content}),teacher,writable,active:q=>{activeQuestion=q},
        jump:q=>jumpTo('question',q),locate:jumpRepairField,pane:setMobilePane,review,toast,modal:showModal,close:closeModal,grow:autoGrow});
      if(content.mi2){
        const openMain=()=>{
          const frame=document.createElement('iframe');
          frame.title='Matching Information';
          frame.style.cssText='position:fixed;inset:0;height:100%;width:100%;border:0;background:white;z-index:10000';
          frame.src=new URL('info-v2/index.html',location.href).href;
          window.miReading={name:loaded.identity.name,read:action=>serverClient.information(action),teacher,glossary:loaded.learningSupport?.glossary};
          document.body.replaceChildren(frame);
        };
        const support=materialsSupport();
        support?.configure({bundle:loaded.learningSupport,identity:loaded.identity,content,teacher,openMain});
        if(!support?.showEntry({draft:loaded.draft,history:loaded.history}))openMain();
        return;
      }
      if (window.ReadingNativeUi && await window.ReadingNativeUi.mount(loaded)) return;
      window.ReadingMaterialsExperience?.bind({localDemo,current:()=>({state,content,teacher}),history:()=>serverClient.initialHistory?.attempts||serverClient.initialHistory||[],
        draftRevision:()=>serverClient.revision,runNo:()=>serverClient.runNo,fetchAttempt:id=>serverClient.getAttempt(id),identity:()=>serverClient.identity,
        openAttempt:id=>openHistoryAttempt(id),edit:()=>serverAction('repair-edit'),
        explain:(id,attempt)=>{state.feedback=attempt.result.feedback;fixture={answers:Object.fromEntries(content.targets.map(t=>[t.id,attempt.result.feedback[t.id]?.modelAnswer||'']))};explanationFor(id);},
        modal:showModal,close:closeModal,jump:jumpRepairField,flush:()=>serverClient.flush(),toast});
      const support=materialsSupport();
      support?.configure({bundle:loaded.learningSupport,identity:loaded.identity,content,teacher,
        openMain:()=>{render();focusHistoryDestination();}});
      if(!loaded.restored&&support?.showEntry({draft:loaded.draft,history:loaded.history}))return;
      render();
      if(loaded.restored){toast('Đã khôi phục bản chưa gửi từ thiết bị; đang lưu lên máy chủ.');serverClient.flush().catch(()=>{});}
      const matchingLink=teacher||(!query.get('studentRef')||query.get('studentRef')===loaded.identity.ownerId)&&(!query.get('classId')||query.get('classId')===loaded.identity.courseId);
      const requested=matchingLink&&(query.get('attemptId')||query.get('attempt'))||(loaded.config?.demo&&query.get('demoReview')==='1'&&query.get('view')!=='draft'?loaded.history.find(a=>a.status==='done')?.attemptId:null);
      const pending=loaded.history.find(a=>['queued','processing'].includes(a.status));
      if(requested||(!teacher&&pending&&!loaded.restored))await openHistoryAttempt(requested||pending.attemptId);
      else if(!teacher){await window.ReadingMaterialsExperience?.restore(loaded.history);offerGreenFlag();}
      return;
    }
    if(homeworkDemo){content=homeworkDemo.content;scenario='current';state=structuredClone(originalDraft);render();return;}
    const response=await fetch('/__prototype__/content');if(!response.ok)throw Error('Không đọc được đề riêng tư.');content=await response.json();
    if(scenario==='sample-current'){const saved=draftStorage.getItem(storageKey+':sample');if(saved){state=JSON.parse(saved);render();}else await changeScenario('draft');}
    else if(['draft','waiting','review','empty','entry'].includes(scenario))await changeScenario(scenario);else{scenario='current';state=structuredClone(originalDraft);render();}
  }catch(err){app.innerHTML='<section class="notice" style="margin-top:30px"><h2>Chưa mở được bài</h2><p>'+e(/\/(?:green-roofs|the-desolenator)\//.test(location.pathname) && [err.code,err.message].includes('CLASSROOM_HOMEWORK_REQUIRES_ERP_REVIEW')
    ? 'Chưa xác nhận được liên kết giữa lớp Classroom và hồ sơ học vụ. Hãy mở từ danh sách lớp hoặc nhờ quản trị viên kiểm tra liên kết lớp và học viên.'
    : window.ButterfliesUI?.errorMessage(err)??err.message)+'</p><p>'+(serverMode?'Kiểm tra tài khoản, quyền lớp hoặc kết nối rồi tải lại trang.':'Hãy mở bằng máy chủ prototype trên máy này, rồi tải lại trang.')+'</p></section>';app.removeAttribute('aria-busy');}
}
bootstrap();

// Nhánh máy chủ thật giữ renderer chặng 1, thay nguồn nháp/lượt/phản hồi.
// Chỉ đọc các bản cục bộ đã xác minh cùng người, lớp, bài, phiên bản và lượt.
function otherLocalDrafts(){
  if(!serverMode||teacher||!state||state.status!=='draft'||state.archived||
     serverClient.state.accessRevoked||!document.body.hasAttribute('data-receipt-tabs'))return [];
  const copies=serverClient.draftCopies?.()||[];
  if(!copies.length||serverClient.state.status!=='saved'||serverClient.state.conflict)return copies;
  const saved=visibleDraftContents(state);
  return saved===null?copies:copies.filter(copy=>visibleDraftContents(copy)!==saved);
}
// Chỉ ẩn lời nhắc khi phần học viên làm trùng với bài đã lưu.
// Giữ nguyên bản sao, vị trí từng dấu và nội dung chưa nhận diện được.
function visibleDraftContents(body){
  const {answers,flags,notes,annotations}=body;
  if(!answers||typeof answers!=='object'||Array.isArray(answers)||typeof notes!=='string'||
     !Array.isArray(flags)||!flags.every(Number.isSafeInteger)||!Array.isArray(annotations))return null;
  const fields=Object.keys(answers).sort().map(k=>[k,answers[k]]);
  if(fields.some(([,value])=>typeof value!=='string'))return null;
  const marks=[];
  for(const item of annotations){
    if(!item||!['note','highlight'].includes(item.kind)||typeof item.note!=='string'||
       typeof item.rootKey!=='string'||!item.rootKey||typeof item.quote!=='string'||!item.quote||
       !Number.isSafeInteger(item.start)||!Number.isSafeInteger(item.end)||item.start<0||item.end<=item.start)return null;
    const keys=Object.keys(item).filter(k=>!['id','createdAt','updatedAt'].includes(k)).sort();
    marks.push(keys.map(k=>[k,item[k]]));
  }
  return JSON.stringify([fields,notes,[...flags].sort((a,b)=>a-b),marks]);
}
function readLocalDrafts(){
  const copies=otherLocalDrafts();
  if(!copies.length)return;
  const row=(label,text)=>'<div class="local-draft-line"><strong>'+e(label)+'</strong><div dir="auto">'+e(text)+'</div></div>';
  const choices=new Map([...document.querySelectorAll('select[data-target]')].map(control=>[control.dataset.target,control]));
  const cards=copies.map((copy,index)=>{
    const changes=[],answers=copy.answers||{};
    const compare=(name,current,other,how,empty='Để trống')=>{
      if(current===other)return;
      changes.push('<div class="local-draft-pair">'+row(name,other||empty)+row('Đang làm',current||empty)+'<p>'+e(how)+'</p></div>');
    };
    const paste='Sao chép phần cần giữ, quay lại và dán vào ô này.';
    for(const item of content.targets){
      const a=state.answers[item.id]||'',b=answers[item.id]||'';
      if(a===b)continue;
      const label=item.label||reviewTargetLabel(item),control=choices.get(item.id);
      if(control){
        const labelOf=value=>value?([...control.options].find(option=>option.value===value)?.textContent||'Lựa chọn cũ không còn trong danh sách'):'';
        compare(label,labelOf(a),labelOf(b),'Quay lại và chọn lại trong danh sách.','Chưa chọn');
      }else compare(label,a,b,b?paste:'Quay lại ô này nếu bạn muốn xóa phần đã nhập.');
    }
    compare('Ghi chú chung',state.notes||'',copy.notes||'',copy.notes?'Sao chép phần cần giữ rồi mở Ghi chú để dán.':'Mở Ghi chú để xem lại phần đang viết.');
    const flag=(body,n)=>body.flags?.includes(n)?'Đã đánh dấu':'Chưa đánh dấu';
    for(const q of content.questions){
      compare('Câu '+q.number+' · Cờ đánh dấu',flag(state,q.number),flag(copy,q.number),'Quay lại và bấm cờ bên cạnh câu này để đổi.');
    }
    const marks=body=>new Map((body.annotations||[]).filter(Boolean).map(note=>[
      JSON.stringify([note.rootKey,note.start,note.end,note.kind,note.quote||note.text,note.questionRef,note.skill]),note
    ]));
    const current=marks(state),other=marks(copy);
    const locations=new Map();
    const positions=mark=>JSON.stringify([mark.rootKey,mark.quote||mark.text]);
    for(const mark of [...current.values(),...other.values()]){
      const where=positions(mark);
      if(!locations.has(where))locations.set(where,new Set());
      locations.get(where).add(mark.start);
    }
    for(const key of new Set([...other.keys(),...current.keys()])){
      const a=current.get(key),b=other.get(key),mark=b||a;
      const ref=String(mark.questionRef||'');
      const part=String(mark.rootKey||'').startsWith('reading-passage-')?'Bài đọc · ':'';
      const starts=[...locations.get(positions(mark))].sort((x,y)=>x-y);
      const ordinal=starts.length<2?'':'Dấu '+(starts.indexOf(mark.start)+1)+' trong '+starts.length+' vị trí · ';
      const place=part+(/^\d+(?:[–-]\d+)?$/.test(ref)?'Câu '+ref+' · ':'')+ordinal;
      const quote=mark.quote||mark.text||'';
      if(mark.kind==='note'){
        const noteText=item=>item?(item.note||'Chưa nhập nội dung'):'Không có ghi chú';
        compare(place+'Ghi chú ở “'+quote+'”',noteText(a),noteText(b),
          b?.note?'Sao chép ghi chú. Quay lại đoạn chữ trên, mở hoặc thêm ghi chú rồi dán.':'Quay lại đoạn chữ trên để xem hoặc chỉnh ghi chú.');
      }else compare(place+'Tô sáng “'+quote+'”',a?'Đã tô sáng':'Chưa tô sáng',b?'Đã tô sáng':'Chưa tô sáng',
        'Quay lại đoạn chữ trên để đổi phần tô sáng.');
    }
    return '<section class="local-draft-group"><h3>Nháp '+(index+1)+' trên thiết bị</h3>'+
      (changes.join('')||'<p>Các phần hiển thị đã giống bài đang làm.</p>')+'</section>';
  });
  showModal('Nháp khác trên thiết bị',
    '<p>Chỉ hiện phần khác với bài đang làm. Xem nháp không thay đổi bài và không gửi chấm.</p>'+
    '<div class="local-draft-compare" tabindex="0">'+cards.join('')+'</div>',
    '<button type="button" class="primary" data-close-modal>Quay lại bài đang làm</button>');
}
function adaptDraftCopies(target){
  const count=otherLocalDrafts().length;
  let button=document.querySelector('[data-local-drafts]');
  if(!count){button?.remove();return;}
  if(!button){
    button=document.createElement('button');button.type='button';button.className='quiet';
    button.setAttribute('aria-haspopup','dialog');button.dataset.localDrafts='';
    button.addEventListener('click',readLocalDrafts);target.before(button);
  }
  const text='Xem '+count+' nháp khác';
  if(button.textContent!==text)button.textContent=text;
}
function adaptServerSave(){
  const target=document.querySelector('#save-state');if(!target)return;
  const saved=serverClient.state;
  const compact=document.body.dataset.homeworkLayout==='compact';
  let statusRow=target.parentElement;
  if(compact&&!statusRow.classList.contains('footer-status')){
    statusRow=document.createElement('div');statusRow.className='footer-status';target.before(statusRow);statusRow.append(target);
  }
  target.textContent=saved.conflict?'Xung đột bản lưu · Bài trên máy vẫn được giữ':saved.status==='saving'?'Đang lưu lên máy chủ…':saved.status==='dirty'?'Có thay đổi chưa lưu máy chủ':saved.status==='error'?'Chưa lưu máy chủ · Giữ bản trên thiết bị':saved.savedAt?'Đã lưu máy chủ · '+timeLabel(saved.savedAt):'Chưa nhập bài · Máy chủ sẵn sàng';
  if(serverClient.draftNotice?.()==='older')target.textContent='Không lưu lên máy chủ · Giữ thẻ này';
  if(localDemo)target.textContent=saved.status==='error'?'Nháp trong tab này · trình duyệt chưa cho lưu':saved.savedAt?'Đã lưu trên trình duyệt · '+timeLabel(saved.savedAt):'Nháp lưu trên trình duyệt';
  target.dataset.saveStatus=saved.status;
  if(document.body.hasAttribute('data-receipt-tabs'))adaptDraftCopies(target);
  if(!teacher&&saved.homework&&saved.homework.status!=='not_started'){
    let notice=document.querySelector('.homework-sync');if(!notice){notice=document.createElement(compact?'span':'div');notice.className=compact?'save-state homework-sync':'notice homework-sync';notice.setAttribute('role','status');if(compact)statusRow.append(notice);else document.querySelector('.lesson-head')?.after(notice);}
    const h=saved.homework,blocked=h.status==='blocked'||h.jobs?.some(j=>j.status==='blocked'),missing=h.jobs?.some(j=>j.errorCode==='HOMEWORK_NOT_FOUND');
    if(compact)notice.dataset.syncStatus=blocked||missing||h.status==='unavailable'?'attention':h.status==='verified'&&h.cta==='verified'?'saved':'pending';
    const waitingForWrite=h.syncErrorCode==='DOC_WRITE_UNAVAILABLE';
    const syncText=waitingForWrite?'Bài đã lưu. Homework Docs đang chờ quyền ghi; hệ thống sẽ tự thử lại.':blocked?'Bài đã được giữ trên máy chủ. Chưa đồng bộ được Homework; giảng viên cần kiểm tra.':h.status==='verified'&&h.cta==='verified'?'Đã cập nhật trạng thái và link vào Homework.':missing?'Bài đã lưu. Chưa có Homework cá nhân đúng mã; hệ thống sẽ nối khi được giao.':h.status==='unavailable'?'Chưa kiểm được trạng thái đồng bộ Homework. Xem trạng thái lưu bài'+(compact?' bên cạnh.':' ở thanh trên.'):'Bài đã lưu. Đang đồng bộ trạng thái vào Homework.';
    if(notice.textContent!==syncText)notice.textContent=syncText;
  }else if(compact)document.querySelector('.homework-sync')?.remove();
  if(state.archived)target.textContent='Nháp cũ · Lưu lúc '+timeLabel(state.savedAt)+' · Chỉ xem';
  window.MaterialsRepairWorkspace?.updateSync();
}
function adaptServerScreen(){
  const strip=document.querySelector('.prototype-strip');strip.querySelector('span').innerHTML='<strong>BẢN THỬ · BỘ CHẤM THẬT</strong> · Nháp và phản hồi lưu máy chủ';strip.querySelector('label').hidden=true;
  const config=serverClient.access?.config;
  if(localDemo)strip.hidden=true;
  if(config&&!localDemo)strip.querySelector('span').innerHTML='<strong>'+(config.demo?'DEMO · TÀI KHOẢN GIẢ':'BẢN THỬ · NHẬN DIỆN HỌC VIÊN')+'</strong> · '+(teacher?'Giảng viên chỉ xem · ':'')+'Nháp và phản hồi lưu máy chủ';
  const learner=document.querySelector('.learner');if(learner)learner.innerHTML='<strong>'+e(serverClient.identity.name)+'</strong><span>· '+e(serverClient.identity.className)+'</span>'+(teacher||localDemo?'':'<button class="quiet" data-action="identity">'+(config?'Đổi người học':'Đổi người thử')+'</button>');
  const teacherNotice=document.querySelector('.teacher-notice');if(teacherNotice && !['67-reading-green-roofs','67-reading-the-desolenator'].includes(content.code)){
    teacherNotice.textContent='Giảng viên · Chỉ xem bài đã lưu. Lưu lúc '+timeLabel(state.savedAt)+'. Không nộp hoặc chấm thay học viên.';
  }else if(teacherNotice)teacherNotice.textContent='Giảng viên · Chỉ xem bài đã lưu. '+(state.savedAt && Number.isFinite(Date.parse(state.savedAt))
    ? 'Lưu lúc '+new Date(state.savedAt).toLocaleString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh',hour:'2-digit',minute:'2-digit',day:'2-digit',month:'2-digit',year:'numeric'})
    : state.savedAt || serverClient.revision>0 ? 'Chưa xác định được thời gian lưu' : 'Chưa có bản nháp')+'. Không nộp hoặc chấm thay học viên.';
  const result=document.querySelector('.result-note');if(result)result.textContent='Phản hồi Read 67 thật · Bản gửi #'+(state.serverAttempt?.draftRevision||'')+'. Bài được chấm đúng phiên bản đã gửi; sửa tiếp dùng nháp riêng.';
  if(result){
    const f=Object.values(state.feedback||{}),counts={correct:0,partial:0,incorrect:0,blank:0};f.forEach(v=>{if(v.status in counts)counts[v.status]++;});
    const problem=content.targets.find(t=>state.feedback[t.id]?.status!=='correct');
    result.innerHTML='<strong>'+(localDemo?'Phản hồi mô phỏng · Lượt làm ':'Đã có bài chấm · Lượt làm ')+(state.serverAttempt?.runNo||1)+'</strong><span> '+counts.correct+(localDemo?' đã ghi nhận · ':' đúng · ')+counts.partial+(localDemo?' thử sửa · ':' đúng một phần · ')+counts.incorrect+' cần sửa · '+counts.blank+' bỏ trống</span>'+(problem?'<button class="quiet" data-action="repair-start">Xem phần cần sửa ↓</button>':'')+(state.serverAttempt?.fromCache?'<small> Bài không đổi — dùng lại kết quả đã lưu.</small>':'');
    if(state.serverAttempt?.recovery){const receipt=document.createElement('small');receipt.textContent='Đã phục hồi lượt chấm trước đó bị lỗi. Giữ nguyên bản nộp và lượt làm; lịch sử xử lý được lưu trên máy chủ.';result.append(receipt);}
  }
  const waiting=document.querySelector('.waiting-card');if(waiting){
    waiting.innerHTML='<span class="spinner" aria-hidden="true"></span><span><strong>Đã nhận bài · Đang chờ chấm</strong><br>Bài gửi đã được lưu. Kết quả chỉ hoàn tất sau khi đủ nội dung và qua kiểm tra. <button class="quiet" data-action="server-return-draft">Tiếp tục chỉnh nháp →</button></span>';
    renderReadingGradeWait(latestServerAttempt);
  }
  if(state.status==='waiting')document.querySelector('.footer-tools [data-action="show-result"]')?.setAttribute('hidden','');
  if(teacher){document.querySelector('.footer-tools [data-action="edit"]')?.remove();document.querySelector('#grade-button')?.remove();}
  else if(content.type==='green-roofs'&&state.status==='history'){
    const b=app.querySelector('#grade-button');
    if(b){b.removeAttribute('id');b.dataset.action='server-return-draft';b.textContent='Về nháp hiện tại';}
  }
  else if(state.status==='draft'){const b=document.querySelector('#grade-button');if(b)b.textContent=serverClient.initialHistory?.attempts?.some(a=>a.status==='done')?'Chấm lại bản sửa':'Nộp bài để chấm';}
  if(state.status==='grading-error'){
    const notice=document.createElement('div');notice.className='notice server-error';notice.textContent=pendingReceipt(state.serverAttempt)||(materialsReceiptView()&&state.serverAttempt&&materialsAttemptText(state.serverAttempt))||(state.serverAttempt?.status==='needs_review' && ['67-reading-green-roofs','67-reading-the-desolenator'].includes(content.code)
      ? 'Có mục đang chờ đối chiếu. Mục này chưa được tính là sai.'
      : 'Chưa có phản hồi hoàn tất. '+(state.serverAttempt?.errorCode==='AI_OUTCOME_UNKNOWN'?'Chưa rõ kết quả gọi AI; cần đối chiếu trước khi gọi lại.':'Bộ chấm trả lỗi: '+(state.serverAttempt?.errorCode||'CHƯA XÁC ĐỊNH')));
    notice.dataset.state=(state.serverAttempt?.status==='needs_review'||state.serverAttempt?.errorCode==='AI_OUTCOME_UNKNOWN')?'attention':'error';
    document.querySelector('.lesson-head').after(notice);const b=document.querySelector('#grade-button');if(b){b.textContent='Quay lại nháp';b.dataset.action='server-return-draft';describeReturnToDraft(b);}
  }
  adaptServerSave();
}
// Only the three homework entry pages opt in, including their classic fallback.
const useGradeDialog=()=>!teacher && window.readingGradeDialog &&
  ['67-reading-green-roofs','67-reading-the-desolenator','67-reading-athletes-and-stress'].includes(content.code);
let gradeMarker, gradeAttemptId, gradeSending=false;
function classicFeedback(){
  if(!useGradeDialog()||!isResult()||!state.feedback)return;
  const rows=content.targets.map(t=>{
    const item=state.feedback[t.id];
    if(!item)return '';
    return '<section><strong>'+e(t.label||t.id)+' · '+e(statusNames[item.status]||'Chờ kiểm tra')+'</strong><p>'+e(state.answers[t.id]||'Bỏ trống')+'</p><p>'+e(item.reason||'')+'</p>'+(window.ReadingGreenRoofsRenderer?.choiceDetails?.(item)||'')+'</section>';
  }).join('');
  showModal('Phản hồi bài làm','<div class="classic-feedback">'+rows+'</div>',
    '<button class="primary" data-close-modal>Xem bài và giải thích</button>');
  lastTrigger=app.querySelector('.classic-reopen');
  modal.scrollTop=0;
}
function classicResultControl(){
  if(!useGradeDialog()||!isResult()||!state.feedback)return;
  const button=document.createElement('button');
  button.className='secondary classic-reopen';
  button.textContent='Xem lại kết quả';
  button.onclick=classicFeedback;
  app.querySelector('.footer-tools')?.prepend(button);
}
function syncSubmissionNotice(event){
  if(!state||!writable()||!serverClient.observeSubmission)return;
  if(event.type==='storage'&&!serverClient.observeSubmission(event))return;
  receiptControl();
  if(event.type==='storage'&&event.newValue===null&&!gradeSending&&receiptPending()){
    void checkGradeReceipt(document.querySelector('#grade-button'),true);
  }
}
if(document.body.hasAttribute('data-receipt-tabs')&&serverMode&&!localDemo&&!homeworkDemo){
  window.addEventListener('storage',syncSubmissionNotice);
  window.addEventListener('focus',syncSubmissionNotice);
  window.addEventListener('pageshow',syncSubmissionNotice);
  document.addEventListener('visibilitychange',event=>{
    if(!document.hidden)syncSubmissionNotice(event);
  });
}
function receiptPending(){
  if(!serverMode||teacher||state.status!=='draft'||!serverClient.pendingSubmission)return false;
  try{return Boolean(serverClient.pendingSubmission());}catch{return true;}
}
// Chỉ thẻ đang nộp hiển thị trạng thái tạm. Trạng thái tra biên nhận do receiptControl quản lý.
function startMaterialsNotice(button){
  if(!button||!document.body?.hasAttribute('data-receipt-tabs'))return;
  const text=button.textContent,description=button.getAttribute('aria-description');
  button.dataset.submitting='Đang gửi bài. Vui lòng chờ phản hồi.';
  button.setAttribute('aria-busy','true');
  button.setAttribute('aria-description',button.dataset.submitting);
  button.textContent='Đang gửi…';
  updateProgressLabel(completed());
  return ()=>{
    if(!button.dataset.submitting)return;
    delete button.dataset.submitting;
    button.removeAttribute('aria-busy');
    if(!button.isConnected)return;
    button.textContent=text;
    if(description===null)button.removeAttribute('aria-description');
    else button.setAttribute('aria-description',description);
    if(modal.open&&modal.querySelector('[data-grade-wait]'))closeModal();
    updateProgressLabel(completed());
  };
}
function draftGuidance(){
  if(!serverMode||teacher||state.status!=='draft'||!serverClient.draftNotice)return null;
  const kind=serverClient.draftNotice();
  if(!kind||receiptPending()||serverClient.peerReceived?.())return null;
  if(kind==='older')return {kind,label:'Cách xử lý',text:'Chưa nộp. Đã có nháp mới hơn.'};
  return {kind,label:'Rà lại nháp',text:'Thẻ khác chưa nộp được. Rà lại nháp ở đây.'};
}
function draftControls(button,reviewButton,guide){
  if(!button.dataset.receipt)button.dataset.beforeReceipt=button.textContent;
  button.dataset.receipt=guide.kind;
  button.dataset.draftMessage=guide.text;
  button.textContent=guide.label;
  button.setAttribute('aria-description',guide.text);
  if(reviewButton){
    reviewButton.textContent=guide.label;
    const note=modal.querySelector('p');
    if(note)note.textContent=guide.text;
  }
  updateProgressLabel(completed());
}
function explainDraft(button,guide){
  if(guide.kind==='older'){
    showModal('Bản này chưa được nộp',
      '<p>Đã có bản nháp mới hơn trên máy chủ. Giữ thẻ này mở để đối chiếu. Sang thẻ đã lưu bản mới để rà lại trước khi nộp.</p>'+
      '<p>Nếu đã đóng thẻ kia, hãy mở liên kết bài tập trong thẻ mới. Thay đổi tại đây sẽ không lưu lên máy chủ. Hãy sao chép phần cần giữ trước khi đóng thẻ này.</p>',
      '<button class="primary" data-close-modal>Giữ bản này để xem</button>');
    return;
  }
  serverClient.acknowledgeDraft();
  delete button.dataset.receipt;
  delete button.dataset.draftMessage;
  button.textContent=button.dataset.beforeReceipt;
  button.removeAttribute('aria-description');
  updateProgress();
  review();
}
function receiptControl(message){
  if(document.querySelector('#grade-button')?.dataset.submitting)return;
  const reviewButton=typeof modal!=='undefined'&&modal?.open&&modal.querySelector('[data-action="grade"]');
  // Another tab can confirm while the original receipt dialog still has focus.
  const pendingNote=typeof modal!=='undefined'&&modal?.open&&modal.querySelector('[data-unknown-receipt]');
  if(pendingNote&&!receiptPending()&&serverClient.peerReceived?.()){
    modal.querySelector('#modal-title').textContent='Đã nhận bài';
    pendingNote.textContent='Đã nhận bài. Nháp tại đây được giữ riêng. Đóng thông báo rồi chọn “Xem Lịch sử” để đối chiếu. Không nộp lại.';
  }
  const guide=draftGuidance();
  if(guide){
    const primary=document.querySelector('#grade-button');
    if(primary)draftControls(primary,reviewButton,guide);
    return;
  }
  if(reviewButton&&(receiptPending()||serverClient.peerReceived?.())){
    const checking=receiptPending();
    reviewButton.textContent=checking?'Kiểm tra biên nhận':'Xem Lịch sử';
    const note=modal.querySelector('p');
    if(note)note.textContent=checking?'Chưa rõ lần nộp trước.':'Đã nhận bài. Nháp tại đây được giữ riêng.';
  }
  const button=document.querySelector('#grade-button');
  if(!button)return;
  delete button.dataset.draftMessage;
  if(!receiptPending()){
    if(state.status==='draft'&&!teacher&&serverClient.peerReceived?.()){
      button.dataset.receipt='received';
      button.textContent='Xem Lịch sử';
      button.setAttribute('aria-description','Đã nhận bài. Nháp tại đây được giữ riêng.');
      updateProgressLabel(completed());
    }
    return;
  }
  if(!button.dataset.receipt)button.dataset.beforeReceipt=button.textContent;
  updateProgressLabel(completed());
  button.dataset.receipt='pending';
  button.textContent='Kiểm tra biên nhận';
  button.setAttribute('aria-description','Chỉ kiểm tra lần nộp trước, không gửi lại bài.');
  if(message)showModal('Chưa xác nhận được lần nộp', '<p data-unknown-receipt role="status">'+e(message)+'</p>',
    '<button class="primary" data-close-modal>Đóng</button>');
}
async function checkGradeReceipt(button,background=false){
  if(teacher||!writable()||gradeSending)return;
  gradeSending=true;
  const wasDisabled=button?.disabled;
  if(button&&!background)button.disabled=true;
  const unresolved='Chưa tìm thấy biên nhận đúng mã. Bài không được gửi lại. Hãy giữ nháp và liên hệ giáo viên để đối chiếu.';
  try{
    const result=await serverClient.checkSubmission();
    if(!button?.isConnected||state.status!=='draft')return;
    if(result?.fromPeer||background||draftGuidance()){receiptControl();return;}
    if(!result){
      if(receiptPending())receiptControl(unresolved);
      else showModal('Lần nộp đã thay đổi','<p>Hãy mở Lịch sử để kiểm tra. Bài không được gửi lại.</p>');
      return;
    }
    if(result.unchanged&&!receiptPending()){
      gradeAttemptId=result.attempt.attemptId;
      trackServerAttempt(result.attempt,{announce:true});
    }else{
      if(!receiptPending()){
        delete button.dataset.receipt;
        updateProgressLabel(completed());
        button.textContent=button.dataset.beforeReceipt||'Nộp bài để chấm';
        button.removeAttribute('aria-description');
      }
      showModal('Đã nhận bài','<p>Máy chủ đã nhận lần nộp trước. Bản nháp hiện tại được giữ riêng. Xem lần đã nhận trong Lịch sử.</p>');
    }
  }catch{
    if(!background&&button?.isConnected)receiptControl('Chưa đọc được biên nhận. Bài không được gửi lại. Hãy giữ nháp và liên hệ giáo viên để đối chiếu.');
  }finally{
    gradeSending=false;
    if(!background&&button?.isConnected)button.disabled=wasDisabled;
  }
}
function reviewAnswers(answers,targets){
  if(!answers||typeof answers!=='object'||Array.isArray(answers)||!targets.length)return null;
  const ids=targets.map(t=>t.id);
  if(new Set(ids).size!==ids.length||Object.keys(answers).some(k=>!ids.includes(k)))return null;
  const values=[];
  for(const id of ids){
    const value=Object.hasOwn(answers,id)?answers[id]:'';
    if(typeof value!=='string')return null;
    values.push([id,value.normalize('NFKC').replace(/\s+/g,' ').trim()]);
  }
  return JSON.stringify(values);
}
function reviewChoice(ref,received,current){
  if(!ref.attemptId||received?.attemptId!==ref.attemptId||received.runNo!==ref.runNo||
     received.draftRevision!==ref.draftRevision||received.status!=='needs_review')return 'stop';
  const sent=reviewAnswers(received.snapshot?.answers,content.targets);
  if(!sent||!current.answers)return 'stop';
  return sent===current.answers?'history':'confirm';
}
function reviewContext(){
  const {identity,revision,runNo,state:save}=serverClient;
  if(!identity?.ownerId||!identity.courseId||!content.code||!Number.isSafeInteger(runNo)||runNo<1||
     !Number.isSafeInteger(revision)||revision<1||save.status!=='saved'||save.conflict||
     !writable()||receiptPending()||serverClient.peerReceived?.()||draftGuidance()||completed()<minimumRequired())return null;
  const ref=reviewReference();
  return {state,identity,content,revision,runNo,answers:reviewAnswers(state.answers,content.targets),
    key:JSON.stringify([identity.ownerId,identity.courseId,content.code,content.version,runNo,revision,ref?.attemptId,ref?.draftRevision,state.answers])};
}
function stillReviewing(c){
  const now=reviewContext();
  return !!now&&now.state===c.state&&now.identity===c.identity&&now.content===c.content&&now.key===c.key;
}
function matchesReviewDraft(c,lesson,draft){
  if(lesson?.ok!==true||draft?.ok!==true||lesson.identity?.ownerId!==c.identity.ownerId||
     lesson.identity?.courseId!==c.identity.courseId||lesson.content?.code!==c.content.code||
     lesson.content?.version!==c.content.version||draft.runNo!==c.runNo||draft.revision!==c.revision)return false;
  const journal=draft.readingJournal;
  if(journal&&(journal.ownerId!==c.identity.ownerId||journal.courseId!==c.identity.courseId||journal.runNo!==c.runNo))return false;
  if(draft.contentVersion!=null&&draft.contentVersion!==c.content.version)return false;
  return !!c.answers&&reviewAnswers(draft.body?.answers,c.content.targets)===c.answers;
}
function stopReview(){
  showModal('Chưa thể nộp','<p>Chưa xác minh được bản gửi và nháp hiện tại. Bài chưa được gửi thêm. Hãy xem Lịch sử hoặc báo giáo viên.</p>',
    '<button class="secondary" data-close-modal>Đóng</button><button class="primary" data-action="history">Xem Lịch sử</button>');
}
async function checkReviewedDraft(consent){
  const c=reviewContext();
  if(!c||!c.answers)return null;
  const data=await serverClient.historyDetail();
  if(!stillReviewing(c)||!Array.isArray(data?.attempts))return null;
  if(data.attempts.some(a=>!a||!Number.isSafeInteger(a.runNo)||a.runNo<1))return null;
  const refs=data.attempts.filter(a=>a.status==='needs_review'&&a.runNo===c.runNo);
  const known=reviewReference();
  if(!refs.length)return null;
  const checked=new Set();
  for(const ref of refs){
    if(typeof ref.attemptId!=='string'||!ref.attemptId||checked.has(ref.attemptId)||!Number.isSafeInteger(ref.draftRevision)||
       ref.draftRevision<1||ref.draftRevision>c.revision)return null;
    checked.add(ref.attemptId);
    const received=await serverClient.readSubmitted(ref.attemptId);
    if(!stillReviewing(c))return null;
    const route=reviewChoice(ref,received,c);
    if(route==='stop')return null;
    if(route==='history'){await serverHistoryModal();return false;}
  }
  if(known&&!refs.some(a=>a.attemptId===known.attemptId&&a.draftRevision===known.draftRevision))return null;
  const stamp=JSON.stringify(refs.map(a=>[a.attemptId,a.runNo,a.draftRevision]));
  if(consent)return consent.stamp===stamp&&stillReviewing(consent.c)?{
    valid:()=>stillReviewing(c),
    verify:(lesson,draft)=>matchesReviewDraft(c,lesson,draft)
  }:null;
  if(refs.some(a=>a.draftRevision===c.revision))return null;
  showModal('Nộp bản đã sửa?', '<p>Bài đã nhận ở lượt '+c.runNo+' đang chờ đối chiếu. Đáp án trên nháp #'+c.revision+' đã thay đổi. Nộp bản này có thể tạo lượt chấm mới.</p>',
    '<button type="button" class="secondary" data-close-modal>Giữ nháp</button><button type="button" class="primary" data-confirm-revised>Xác nhận nộp bản đã sửa</button>');
  const confirm=modal.querySelector('[data-confirm-revised]');
  confirm.addEventListener('click',()=>{
    if(!modal.open||!modal.contains(confirm)||gradeSending)return;
    if(!stillReviewing(c)){closeModal();if(writable())stopReview();return;}
    void serverGrade({c,stamp});
  },{once:true});
  return false;
}
async function serverGrade(consent){
  if(teacher||!writable()||gradeSending)return;
  const enhanced=useGradeDialog();
  closeModal();
  const current=document.querySelector('#grade-button');
  if(serverClient.peerReceived?.()&&!receiptPending())return historyModal();
  const guide=draftGuidance();
  if(guide&&current)return explainDraft(current,guide);
  if(current?.dataset.receipt||receiptPending())return checkGradeReceipt(current);
  gradeSending=true;
  const button=document.querySelector('#grade-button');if(button)button.disabled=true;
  let finishNotice;
  try{
    const guarded=materialsReceiptView();
    let checking=guarded&&!!(consent||reviewReference());
    if(!checking)finishNotice=startMaterialsNotice(button);
    await serverClient.flush();
    if(completed()<minimumRequired()){
      finishNotice?.();
      if(button)button.disabled=false;
      review();return;
    }
    if(butterflies()&&!butterflies().validate()){if(button)button.disabled=false;return;}
    let permit;
    if(guarded){
      if(receiptPending()||serverClient.peerReceived?.()||draftGuidance()){
        finishNotice?.();
        if(button?.isConnected)button.disabled=false;
        receiptControl();
        return;
      }
      if(!checking&&reviewReference()){
        finishNotice?.();
        checking=true;
      }
      if(!checking){
        const pinned=reviewContext();
        permit={valid:()=>!!pinned&&stillReviewing(pinned)&&!reviewReference()};
      }
    }
    if(checking){
      try{permit=await checkReviewedDraft(consent);}catch{permit=null;}
      if(!permit||!permit.valid()){
        if(button?.isConnected)button.disabled=false;
        if(permit!==false&&writable()&&button?.isConnected){
          if(receiptPending()||serverClient.peerReceived?.()||draftGuidance())receiptControl();
          else stopReview();
        }
        return;
      }
      finishNotice=startMaterialsNotice(button);
    }
    if(enhanced){
      showModal('Đang chấm bài','<div class="reading-grade-wait" role="status">Đang gửi bài…</div>');
      gradeMarker=modal.querySelector('.reading-grade-wait');
      gradeAttemptId=null;
    }
    const attempt=permit?await serverClient.submitReviewed(permit.valid,permit.verify):await serverClient.submit();
    finishNotice?.();
    if(enhanced){
      gradeAttemptId=attempt.attemptId;
      gradeMarker.textContent='Chấm xong, phần chữa bài sẽ tự mở tại đây.';
      const marker=gradeMarker;
      setTimeout(()=>{
        if(modal.open&&modal.contains(marker))marker.textContent='Chưa có kết quả. Em có thể đóng và xem lại trong Lịch sử.';
      },90000);
    }
    trackServerAttempt(attempt,{announce:true});
  }catch(error){
    finishNotice?.();
    if(enhanced&&gradeMarker&&modal.contains(gradeMarker))closeModal();
    if(button)button.disabled=false;
    if(!writable()||error.staleSubmitGate)return;
    const guide=draftGuidance();
    if(guide&&button){receiptControl();return explainDraft(button,guide);}
    if(materialsReceiptView()&&!receiptPending()&&serverClient.peerReceived?.()){receiptControl();return;}
    if(materialsReceiptView()&&!receiptPending()&&error.code==='REVIEW_CHANGED'){
      updateProgressLabel(completed());stopReview();return;
    }
    if(error.code==='SUBMIT_UNKNOWN'||receiptPending()){
      receiptControl('Chưa rõ máy chủ đã nhận bài chưa. Đóng thông báo rồi chọn “Kiểm tra biên nhận” để tra lần nộp này. Bài sẽ không được gửi lại.');
      return;
    }
    if(error.status===422&&error.code==='BELOW_COMPLETION_THRESHOLD'){
      if(error.reviewCurrentDraft&&content.targets.some(target=>!filled(target)))review();
      else toast('Máy chủ báo chưa đủ số mục. Kiểm tra bản nháp đã lưu trước khi thử nộp lại.');
      return;
    }
    toast(window.ReadingSharePractice?.message(error.code)||'Chưa gửi chấm: '+error.message);
  }finally{gradeSending=false;finishNotice?.();}
}
// Reload hoặc lịch sử nối lại đúng job; phản hồi muộn chỉ nhắc khi đang sửa nháp.
function trackServerAttempt(attempt,{announce=false}={}){
  showServerAttempt(attempt,announce);serverClient.stopPoll();
  if(!attempt.reviewPending&&!attempt.documentPending&&!['queued','processing'].includes(attempt.status)&&!serverClient.access?.config?.capabilities?.stateStream)return;
  serverClient.poll(attempt.attemptId,value=>{
    if(value.status==='connection_error'){if(gradeMarker&&modal.contains(gradeMarker))gradeMarker.textContent='Đang kết nối lại. Em có thể đóng và xem lại trong Lịch sử.';if(state.status==='waiting'&&state.serverAttempt?.attemptId===attempt.attemptId)renderReadingGradeWait(state.serverAttempt,true);toast('Chưa đọc được tiến độ. Bản gửi vẫn giữ trên máy chủ; đang kết nối lại.');return;}
    if(useGradeDialog()&&value.attemptId!==attempt.attemptId)return;
    latestServerAttempt=value;
    if(materialsReceiptView()&&state.status==='draft')updateProgressLabel(completed());
    if(state.serverAttempt?.attemptId===value.attemptId&&state.status!=='draft')showServerAttempt(value,announce);
    else if(value.status==='done'){window.ReadingMaterialsExperience?.outcome(value,{background:true});toast('Đã có phản hồi cho bản đã gửi. Mở Lịch sử để xem; nháp đang sửa được giữ.');}
  });
}
function showServerAttempt(attempt,announce=false){
  // Cùng bản nộp: chỉ sửa các ô góp ý thay đổi, giữ bài đọc, ô nhập và vị trí xem.
  const previous=state.serverAttempt;
  if(state.status==='review'&&previous?.attemptId===attempt.attemptId&&attempt.status==='done'&&attempt.result?.feedback&&JSON.stringify(previous.snapshot)===JSON.stringify(attempt.snapshot)){
    const changed=content.targets.map(t=>t.id).filter(id=>JSON.stringify(state.feedback?.[id])!==JSON.stringify(attempt.result.feedback[id]));
    const nodes=changed.map(id=>({id,node:document.querySelector('[data-feedback="'+CSS.escape(id)+'"]'),feedback:attempt.result.feedback[id]}));
    if(nodes.every(row=>row.node&&row.feedback)){
      latestServerAttempt=attempt;state.serverAttempt=attempt;state.feedback=attempt.result.feedback;
      fixture={answers:Object.fromEntries(content.targets.map(t=>[t.id,attempt.result.feedback[t.id]?.modelAnswer||'']))};
      for(const {node,feedback} of nodes){
        if(!node.classList.contains(feedback.status)){node.classList.remove('correct','partial','incorrect','blank');node.classList.add(feedback.status);}
        const label=node.querySelector('.feedback-head strong'),reason=node.querySelector('p');
        if(label&&label.textContent!==statusNames[feedback.status])label.textContent=statusNames[feedback.status];
        if(reason&&reason.textContent!==feedback.reason)reason.textContent=feedback.reason;
      }
      const renderer=headings()?window.ReadingHeadingsRenderer:lessonRenderer(),summary=document.querySelector('.result-summary');
      if(summary){const template=document.createElement('template');template.innerHTML=renderer?renderer.shell(content,{state,teacher,writable:false,feedback:feedbackHtml,mobilePane,scale}):summaryHtml();const next=template.content.querySelector('.result-summary');if(next&&summary.innerHTML!==next.innerHTML)summary.replaceChildren(...next.childNodes);}
      const notice=document.querySelector('.result-note'),counts={correct:0,partial:0,incorrect:0,blank:0};Object.values(state.feedback).forEach(f=>{if(f.status in counts)counts[f.status]++;});
      const countLabel=notice?.querySelector('span'),countText=' '+counts.correct+(localDemo?' đã ghi nhận · ':' đúng · ')+counts.partial+(localDemo?' thử sửa · ':' đúng một phần · ')+counts.incorrect+' cần sửa · '+counts.blank+' bỏ trống';if(countLabel&&countLabel.textContent!==countText)countLabel.textContent=countText;
      if(notice){const action=notice.querySelector('[data-action="repair-start"]'),needsRepair=content.targets.some(t=>state.feedback[t.id]?.status!=='correct');if(!needsRepair)action?.remove();else if(!action)notice.insertAdjacentHTML('beforeend','<button class="quiet" data-action="repair-start">Xem phần cần sửa ↓</button>');}
      updateProgress();window.ReadingMaterialsExperience?.outcome(attempt,{background:true});return;
    }
  }
  if(state.status!=='draft'&&state.serverAttempt?.attemptId===attempt.attemptId){
    const visible=value=>JSON.stringify([value.status,value.errorCode,value.result,value.snapshot,value.validationProgress,value.recovery,value.reviewPending,value.documentPending,value.nextUpdate]);
    if(visible(state.serverAttempt)===visible(attempt)){latestServerAttempt=attempt;if(state.status==='waiting')renderReadingGradeWait(attempt);return;}
    if(state.status==='waiting'&&['queued','processing'].includes(attempt.status)){
      latestServerAttempt=attempt;state.serverAttempt=attempt;
      renderReadingGradeWait(attempt);
      return;
    }
  }
  content=serverClient.contentFor?.(attempt.contentVersion)??content;
  latestServerAttempt=attempt;
  state={...newState(),...attempt.snapshot,id:attempt.attemptId,serverAttempt:attempt,savedAt:attempt.createdAt,status:attempt.status==='done'?'review':['failed','needs_review'].includes(attempt.status)?'grading-error':'waiting'};
  if(attempt.result){state.feedback=attempt.result.feedback;fixture={answers:Object.fromEntries(content.targets.map(t=>[t.id,attempt.result.feedback[t.id]?.modelAnswer||'']))};}
  render();
  const own=useGradeDialog()&&gradeAttemptId===attempt.attemptId;
  const visible=own&&modal.open&&gradeMarker&&modal.contains(gradeMarker);
  if(attempt.documentPending)toast(pendingReceipt(attempt));
  if(attempt.status==='done')window.ReadingMaterialsExperience?.outcome(attempt,{announce:announce&&!own});
  if(own&&state.status!=='waiting'){
    gradeAttemptId=null;
    if(visible){
      if(isResult()&&state.feedback)classicFeedback();
      else closeModal();
    }
  }
}
async function serverHistoryModal(){
  try{const data=await serverClient.historyDetail(),attempts=data.attempts,archives=data.archives||[];
    const rows=attempts.map(a=>'<div class="history-row"><div><strong>Lượt '+(a.runNo||1)+' · Bản gửi #'+a.draftRevision+e(butterflies()?.versionLabel(a.contentVersion)||'')+'</strong><small>'+new Date(a.createdAt).toLocaleString('vi-VN')+' · '+e(pendingReceipt(a)||(materialsReceiptView()&&materialsAttemptText(a))||({done:'Đã có phản hồi',queued:'Đang chờ chấm',processing:'Đang chấm',failed:'Chấm lỗi',needs_review:'Cần đối chiếu'})[a.status]||a.status)+'</small></div><button class="secondary" data-server-attempt="'+a.attemptId+'">Xem</button></div>').join('');
    const drafts=archives.map((a,i)=>'<div class="history-row"><div><strong>Nháp trước khi làm lại · Lượt '+a.runNo+e(butterflies()?.versionLabel(a.contentVersion)||'')+'</strong><small>'+new Date(a.savedAt).toLocaleString('vi-VN')+' · Chỉ xem</small></div><button class="secondary" data-server-archive="'+i+'">Xem nháp</button></div>').join('');
    const green=content.type==='green-roofs'&&!teacher;
    const reset='<button class="secondary" data-action="reset">Làm lại từ đầu</button>';
    showModal(localDemo?'Lịch sử trên trình duyệt':'Lịch sử đã lưu trên máy chủ',(materialsReceiptView()?'<p>'+e(materialsHistoryNote(attempts))+'</p>':'')+(data.firstCompleted?'<p>Lần hoàn thành đầu: lượt '+data.firstCompleted.runNo+' · '+new Date(data.firstCompleted.finishedAt).toLocaleString('vi-VN')+'</p>':materialsReceiptView()?'':'<p>Chưa có lần hoàn thành. Nháp hiện tại vẫn được lưu riêng.</p>')+'<div class="history-list">'+rows+drafts+'</div>'+(green?'<details><summary style="padding:12px 0;cursor:pointer">Tạo nháp mới</summary>'+reset+'</details>':''),'<button class="secondary" data-close-modal>Đóng</button><button class="primary" data-action="server-return-draft">Về nháp hiện tại</button>'+(!teacher&&!green?reset:''));modal._serverArchives=archives;
  }catch(error){toast(error.message);}
}
async function serverAction(name){
  if(teacher&&name!=='server-return-draft')return;
  historyChoice++;
  if(name==='identity'&&serverClient.access?.config){await serverClient.changeIdentity();return;}
  if(name==='identity'){showModal('Chọn học viên thử','<p>Đây là hai tài khoản thử cục bộ để kiểm nháp và phản hồi riêng. Chưa dùng đăng nhập hoặc roster production.</p>','<button class="secondary" data-preview-person="A">Học viên thử A</button><button class="primary" data-preview-person="B">Học viên thử B</button>');return;}
  if(name==='reset'){closeModal();
    if(content.type==='green-roofs'&&Number.isSafeInteger(serverClient.runNo)&&serverClient.runNo>0){
      showModal('Làm lại từ đầu?', '<p>Nháp lượt '+serverClient.runNo+' sẽ được lưu vào Lịch sử. Bạn sẽ bắt đầu với một nháp trống. Các bản đã gửi và phản hồi vẫn được giữ.</p>', '<button class="secondary" data-close-modal>Giữ nháp</button><button class="primary" data-action="confirm-reset">Mở nháp trống</button>');
      return;
    }
    showModal('Mở nháp trống mới?','<p>'+(localDemo?'Lịch sử demo vẫn được giữ trên trình duyệt. Nháp hiện tại được cất vào lịch sử.':'Giữ toàn bộ lượt đã gửi và phản hồi trên máy chủ. Nháp hiện tại sẽ được thay bằng bản trống sau khi lưu.')+'</p>','<button class="secondary" data-close-modal>Giữ nháp</button><button class="primary" data-action="confirm-reset">Mở nháp trống</button>');return;}
  closeModal();
  if(name==='server-return-draft'&&returnToPeerDraft())return;
  if(name==='confirm-reset'){await serverClient.reset();peerDraft=null;window.ReadingMaterialsExperience?.clear();
    if(butterflies()){location.reload();return;}
  }
  else await serverClient.flush();
  const draft=await serverClient.getDraft();content=serverClient.contentFor?.(draft.contentVersion)??content;scenario='current';state={...newState(),...draft.body,id:'draft-'+serverClient.identity.ownerId,status:'draft',savedAt:draft.savedAt};render();
  if(content.type==='green-roofs'&&['server-return-draft','confirm-reset'].includes(name)){
    const url=new URL(location.href);
    url.searchParams.delete('attemptId');url.searchParams.delete('attempt');
    if(url.href!==location.href){
      try{window.history.replaceState(window.history.state,'',url);}
      catch{/* History API denied: the draft was already restored. Keep the flag and focus steps. */}
    }
    offerGreenFlag();
  }
  if(name==='repair-edit'||name==='edit'){
    const url=new URL(location.href);url.searchParams.delete('attemptId');url.searchParams.delete('attempt');try{window.history.replaceState(null,'',url);}catch{/* URL không được chặn xử lý bài hoặc màn đang xem. */}
    const history=await serverClient.getHistory();await window.ReadingMaterialsExperience?.restore(history);window.ReadingMaterialsExperience?.focusCurrent();
  }
  focusHistoryDestination();
  if(name==='edit')toast(localDemo?'Đang sửa nháp demo. Lượt xem phản hồi trước vẫn có trong Lịch sử.':'Đang chỉnh nháp trên máy chủ. Bản đã chấm và phản hồi vẫn giữ riêng.');
}
window.addEventListener('reading67:server-state',()=>{
  if(!serverMode||!content||!state)return;
  updateProgress();
  if(serverClient.draftNotice?.())receiptControl();
});
window.addEventListener('reading67:practice-lock',()=>{if(content&&state&&document.body.hasAttribute('data-submit-progress'))updateProgressLabel(completed());});
function showAccessRevoked(){
  if(!serverMode||!content)return;
  window.ButterfliesUI?.clear();
  materialsSupport()?.clear();
  if(modal.open)modal.close();if(explanation.open)explanation.close();
  app.innerHTML='<section class="access-card"><h1>Cần kiểm tra lại quyền truy cập</h1><p>Bản đã lưu vẫn ở trên máy chủ. Phần chưa lưu được giữ trên thiết bị này.</p><p>Hãy mở lại link Homework hoặc tải lại để đăng nhập và kiểm quyền lớp.</p><button type="button" class="primary" id="reading-recheck-access">Tải lại để kiểm quyền</button></section>';
  document.querySelector('#reading-recheck-access').onclick=()=>location.reload();
}
window.addEventListener('reading67:access-revoked',showAccessRevoked);
window.addEventListener('reading67:access-warning',event=>toast(event.detail));
