/* Bài Green roofs dùng hành trình Homework chung; đề và đáp án chỉ do API cấp. */
(function(){
 'use strict';
 const e=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 let choices;
 const prototypeSource=document.currentScript?.dataset.prototype;
 const ready=import('../reading-practice/authored-ui.js?v=20261029-approved-r3').then(module=>{choices=module;});
 function field(id,label,ctx){
  const value=ctx.state.answers[id]||'',dom='answer-'+id.replaceAll('.','-');
  return `<div class="answer-field field-paragraph" data-field="${e(id)}"><label for="${dom}">${e(label)}<span class="field-indicator" data-indicator="${e(id)}">${value?'Đã điền':'Chưa điền'}</span></label><textarea id="${dom}" data-target="${e(id)}" rows="3" placeholder="Viết bản nén của bạn…" ${ctx.writable?'':'readonly'}>${e(value)}</textarea>${ctx.feedback(id)}</div>`;
 }
 function paragraph(p,ctx){return `<section class="passage-block" id="paragraph-${p.id}"><div class="paragraph-heading"><span class="paragraph-letter cbt-paragraph-label">${p.id}</span><h3>ĐOẠN ${p.id}</h3></div><div class="passage-text cbt-reading-passage" data-annotation-root-key="green-roofs-paragraph-${p.id}" data-question-numbers="10 11 12 13"><p>${e(p.text)}</p></div>${field(p.targets.level_1,`Nén cấp 1 đoạn ${p.id}`,ctx)}${field(p.targets.level_2,`Nén cấp 2 đoạn ${p.id}`,ctx)}</section>`;}
 function group(g,content,ctx){
  const questions=g.numbers.map(n=>({n,text:g.text,target:content.questions.find(q=>q.number===n).targets.answer}));
  const answers=Object.fromEntries(questions.map(q=>[q.n,ctx.state.answers[q.target]||'']));
  const flag=n=>`<button type="button" class="flag-button" data-flag="${n}" aria-label="Đánh dấu câu ${n}" aria-pressed="${ctx.state.flags.includes(n)}" ${ctx.writable?'':'disabled'}>⚑</button>`;
  const template=document.createElement('template');
  template.innerHTML=choices.groupsHtml([{id:g.id,label:'Multiple choice',kind:'mcq',questions,options:g.options,chooseCount:2,stem:g.text,instruction:'Choose TWO letters, A–E.'}],{answers},flag);
  const section=template.content.firstElementChild,article=section.querySelector('.authored-choice-group'),stem=article.querySelector(':scope > p');
  section.classList.add('green-choice-section');article.classList.add('question-block','green-question');article.id='question-'+g.numbers[0];article.dataset.questionNumber=g.numbers[0];
  stem.className='question-text cbt-reading-questions';stem.dataset.annotationRootKey='green-roofs-question-'+g.id;stem.dataset.questionNumber=g.numbers[0];
  for(const q of questions){
   const slot=section.querySelector(`[data-choice-slot="${q.n}"]`),field=slot.parentElement;
   field.id=(q.n===g.numbers[0]?'question-slot-':'question-')+q.n;field.classList.add('selection-field');field.dataset.field=q.target;
   slot.dataset.target=q.target;slot.id='answer-'+q.target.replaceAll('.','-');slot.tabIndex=0;slot.setAttribute('aria-label','Đáp án câu '+q.n);slot.setAttribute('aria-readonly','true');
   field.insertAdjacentHTML('beforeend',ctx.feedback(q.target));
  }
  const list=article.querySelector('.cbt-choice-list');list.setAttribute('role','group');list.setAttribute('aria-label','Chọn hai đáp án cho câu '+g.numbers.join(' và '));
  const filled=Object.values(answers).filter(Boolean),count=new Set(filled).size;
  article.querySelector('[data-choice-status]').textContent=ctx.writable&&count<filled.length?'Bản nháp đang chọn trùng đáp án. Hãy chọn lại hai đáp án khác nhau.':`Đã chọn ${count}/2 đáp án.`;
  article.querySelectorAll('[data-authored-choice]').forEach(input=>{input.disabled=!ctx.writable;});
  return section.outerHTML;
 }
 function bind(root,{content,writable,onAnswers}){
  if(!writable)return;
  const targets=new Map(content.questions.map(q=>[q.number,q.targets.answer]));let pending={},scheduled=false;
  function nextButton(parent,label,selector){
   const button=document.createElement('button');
   button.type='button';button.className='primary';button.textContent=label;
   button.dataset.mcqNext='';
   button.onclick=()=>{
    if(!selector)return root.querySelector('[data-action="review"]')?.click();
    if(selector.startsWith('#paragraph-'))root.querySelector('[data-pane="passage"]')?.click();
    const target=root.querySelector(selector);
    if(!target)return;
    if(target.tagName!=='TEXTAREA')target.tabIndex=-1;
    target.focus({preventScroll:true});
    target.scrollIntoView({block:'center'});
   };
   parent.append(button);
   return button;
  }
  const segmenter=new Intl.Segmenter('vi',{granularity:'grapheme'});
  const valid=field=>Array.from(segmenter.segment(field.value.normalize('NFC').replace(/[\p{White_Space}\p{Default_Ignorable_Code_Point}\p{Cc}]/gu,''))).length>=20;
  for(const [id,next] of [['A','B'],['B','D'],['D',null]]){
   const block=root.querySelector('#paragraph-'+id);
   const fields=Array.from(block?.querySelectorAll('textarea[data-target]')||[]);
   if(fields.length!==2||block.querySelector('[data-mcq-next]'))continue;
   const button=nextButton(block,next?'Câu tiếp theo →':'Rà soát bài',next&&'#paragraph-'+next+' textarea');
   const refresh=()=>{button.hidden=!fields.every(valid);};
   fields.forEach(field=>field.addEventListener('input',refresh));refresh();
  }
  for(const group of root.querySelectorAll('.authored-choice-group')){
   const status=group.querySelector('[data-choice-status]');
   if(!status||group.querySelector('[data-change-tip]'))continue;
   const tip=document.createElement('small');tip.dataset.changeTip='';
   tip.textContent='Muốn đổi đáp án, bỏ chọn một phương án trước.';
   status.after(tip);
   const first=group.id==='question-10';
   const button=nextButton(group,first?'Sang câu 12–13':'Câu tiếp theo →',first?'#question-12':'#paragraph-A textarea');
   const updateTip=()=>{tip.hidden=button.hidden=group.querySelectorAll('input[type=checkbox]:checked').length!==2;};
   updateTip();
   group.addEventListener('input',()=>queueMicrotask(updateTip),true);
  }
  // Native Choose TWO validates unique choices before the Homework adapter saves both slots together.
  choices.bindMultiple(root,(number,value)=>{pending[targets.get(number)]=value;if(scheduled)return;scheduled=true;queueMicrotask(()=>{const patch=pending;pending={};scheduled=false;onAnswers(patch);});});
 }
 function summary(content,state){
  if(state.status!=='review')return '';
  const by=kind=>content.targets.filter(t=>kind==='choice'?t.kind==='choice':t.kind!=='choice'),correct=items=>items.filter(t=>state.feedback?.[t.id]?.status==='correct').length;
  return `<div class="result-summary"><div><strong>${correct(by('choice'))}/4</strong><p>Đáp án câu 10–13</p></div><div><strong>${correct(by('compression'))}/10</strong><p>Nén hai cấp độ</p><small>Không quy đổi band IELTS</small></div></div>`;
 }
 function shell(content,ctx){
  const {state,teacher,writable,mobilePane:pane}=ctx,review=state.status==='review',waiting=state.status==='waiting';
  queueMicrotask(()=>{const bridge=window.ReadingInteractionBridge;if(bridge?.current()!==state)return;bind(document.querySelector('#app'),{content,writable,onAnswers:answers=>{if(!bridge.writable()||bridge.current()!==state)return;Object.assign(state.answers,answers);bridge.save();window.ReadingMaterialsExperience?.decorate();}});});
  return `<div class="lesson-head"><div><p class="green-kicker">READING HOMEWORK</p><h1>${e(content.title)}</h1><div class="lesson-meta"><span>Multiple choice · Câu 10–13</span><span>Nén cấp 1 và cấp 2</span><span>5 đoạn đọc</span></div></div><div class="learner"></div></div>${teacher?'<div class="notice teacher-notice"></div>':''}${review?'<div class="notice result-note"></div>':''}${waiting?'<div class="notice waiting-card"></div>':''}<div class="mobile-tabs" role="tablist" aria-label="Vùng làm bài"><button role="tab" id="tab-passage" aria-controls="pane-passage" aria-selected="${pane==='passage'}" data-pane="passage">Bài đọc & nén đoạn</button><button role="tab" id="tab-questions" aria-controls="pane-questions" aria-selected="${pane==='questions'}" data-pane="questions">Câu hỏi 10–13</button></div><div class="study-grid"><section class="study-pane ${pane==='passage'?'active':''}" id="pane-passage" aria-label="Bài đọc và nén hai cấp độ"><div class="pane-heading"><div><h2>Bài đọc & nén đoạn</h2><small>Nội dung các câu</small></div><nav class="pane-jumps" aria-label="Chuyển đoạn">${content.paragraphs.map(p=>`<button type="button" data-paragraph="${p.id}" aria-label="Đến đoạn ${p.id}">${p.id}</button>`).join('')}</nav></div><div class="pane-scroll" id="scroll-passage"><button type="button" class="mobile-return" data-action="return-question" hidden>← Về câu đang làm</button><div class="source-intro"><h2>${e(content.title)}</h2><details class="green-method"><summary>Cách nén hai cấp</summary><p>${e(content.instruction)}</p><p>${e(content.method.warning)}</p><p>${e(content.method.example1)}</p><p>${e(content.method.exampleNote)}</p><p>${e(content.method.example2)}</p></details></div>${content.paragraphs.map(p=>paragraph(p,ctx)).join('')}</div></section><section class="study-pane ${pane==='questions'?'active':''}" id="pane-questions" aria-label="Câu hỏi Multiple choice"><div class="pane-heading"><div><h2>Multiple choice</h2><small>Mỗi nhóm chọn hai đáp án khác nhau</small></div><nav class="pane-jumps" aria-label="Chuyển câu hỏi">${content.questions.map(q=>`<button type="button" data-question="${q.number}" class="${state.flags.includes(q.number)?'flagged':''}" aria-label="Đến câu ${q.number}">${q.number}</button>`).join('')}</nav></div><div class="pane-scroll" id="scroll-questions">${summary(content,state)}${content.questionGroups.map(g=>group(g,content,ctx)).join('')}</div></section></div><footer class="study-footer"><div class="progress-area"><div class="progress-label" id="progress-label"></div><div class="progress-track"><span id="progress-bar"></span></div></div><span class="save-state" id="save-state" aria-live="polite"></span><div class="footer-tools"><div class="font-control"><button type="button" class="quiet" data-font="-10" aria-label="Giảm cỡ chữ">A−</button><span id="font-scale">${ctx.scale}%</span><button type="button" class="quiet" data-font="10" aria-label="Tăng cỡ chữ">A+</button></div><button type="button" class="quiet notes-button" data-action="notes">Ghi chú</button><button type="button" class="quiet history-button" data-action="history">Lịch sử</button><button type="button" class="quiet" data-action="review">Rà soát</button>${teacher?'<span>Chỉ xem</span>':review?'<button type="button" class="primary" data-action="edit">Sửa bài</button>':waiting?'<button type="button" class="secondary" data-action="show-result" hidden>Đang chờ chấm</button>':'<button type="button" class="primary" id="grade-button" data-action="grade">Nộp bài</button>'}</div></footer><aside id="notes-panel" class="general-notes" hidden><header><strong>Ghi chú của bạn</strong><button type="button" class="close-button" data-action="close-notes" aria-label="Đóng ghi chú">×</button></header><div class="homework-notes"><label for="general-note">Chọn chữ trong bài đọc hoặc câu hỏi để Highlight / Note.</label><textarea id="general-note" ${writable?'':'readonly'}>${e(state.notes||'')}</textarea></div></aside>`;
 }
 function explanation(content,{target,state,attempt,index,statusNames}){
  const f=state.feedback[target.id],sources=f.raw?.source_paragraphs||[target.paragraph].filter(Boolean),q=content.questions.find(q=>q.number===target.question),answer=attempt?.snapshot?.answers?.[target.id]??state.answers[target.id];
  return `<div class="explanation-dialog-shell"><header class="explanation-dialog-header"><div><p class="kicker">PHẢN HỒI READING HOMEWORK · ${e(content.title)}</p><h2 id="explanation-dialog-title">${e(target.label)}</h2></div><button type="button" class="explanation-dialog-close" data-close-explanation aria-label="Đóng giải thích">×</button></header><div class="explanation-dialog-columns"><section class="explanation-dialog-passage"><div class="explanation-dialog-pane-head"><strong>Nguồn đối chiếu</strong><span>Đoạn ${e(sources.join(', '))}</span></div><div class="explanation-dialog-passage-scroll">${content.paragraphs.map(p=>`<div class="popup-paragraph ${sources.includes(p.id)?'explanation-active-paragraph':''}" data-popup-paragraph="${p.id}"><strong>Đoạn ${p.id}</strong><p>${e(p.text)}</p></div>`).join('')}</div></section><section class="explanation-dialog-detail"><div class="explanation-dialog-detail-scroll"><div class="explanation-dialog-answer"><span>Kết quả phần này</span><strong>${e(statusNames[f.status]||'Bỏ trống')}</strong></div>${q?'<h3>Câu '+q.number+'</h3><p>'+e(q.text)+'</p>':''}<h3>Bài bạn đã gửi</h3><div class="answer-copy">${e(answer||'Chưa trả lời')}</div><h3>Nhận xét</h3><p>${e(f.reason)}</p><h3>Đối chiếu với lời giải</h3><div class="evidence-box">${e(f.modelAnswer)}</div>${f.nextStep?'<h3>Hướng sửa</h3><p>'+e(f.nextStep)+'</p>':''}<div class="dialog-stepper"><button type="button" class="secondary" data-explain-offset="-1" ${index===0?'disabled':''}>← Phần trước</button><span>${index+1}/${content.targets.length}</span><button type="button" class="secondary" data-explain-offset="1" ${index===content.targets.length-1?'disabled':''}>Phần sau →</button></div></div></section></div></div>`;
 }
 function choiceDetails(item){
  if(!Array.isArray(item.choiceDetails)||!item.choiceDetails.length)return '';
  return '<h4>Đáp án chi tiết</h4>'+item.choiceDetails.map(line=>'<p class="choice-detail" style="white-space:pre-wrap;overflow-wrap:anywhere">'+e(line)+'</p>').join('');
 }
 window.ReadingGreenRoofsRenderer={choiceDetails,ready,shell,bind,explanation,reviewGroups:[['Đáp án câu 10–13','choice'],['Nén cấp 1 đoạn A–E','level_1'],['Nén cấp 2 đoạn A–E','level_2']]};
 if(prototypeSource){
  const failed=()=>{const app=document.querySelector('#app');app.textContent='Chưa tải được phần chọn đáp án. Hãy tải lại trang để thử lại.';app.removeAttribute('aria-busy');};
  ready.then(()=>{const script=document.createElement('script');script.src=new URL(prototypeSource,document.baseURI).href;script.onerror=failed;document.head.append(script);}).catch(failed);
 }
}());
