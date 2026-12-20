import {installResume,remindBeforePractice} from './resume.js?v=20261220b';
let resumeSession;
// Nhận các node của renderer thật; thay cách trình bày, giữ sự kiện và nghiệp vụ.
// Không tạo kết quả, biên nhận hoặc dữ liệu học viên mẫu trên trang phát hành.
import { installTeacherEntry } from '../shared/teacher-entry.js?v=20261019-v1';
import { resolveSpeakingCta } from './speaking-cta-code.js?v=20261203-l13-l14';
const lesson=Number(document.body.dataset.speakingLesson);
const cta = resolveSpeakingCta(location.search, lesson);
if (cta.status === 'invalid') {
  const error = document.createElement('p');
  error.setAttribute('role', 'alert');
  error.textContent = 'Link Homework thiếu mã bài Speaking hoặc mã không hợp lệ. Hãy mở lại từ bản Homework của bạn.';
  const form=document.getElementById('identity-form');
  if(form){
    form.querySelectorAll('select,button,input').forEach(field=>{field.disabled=true;});
    form.prepend(error);
  }else document.querySelector('.page-shell').replaceChildren(error);
} else if (cta.status === 'valid' && cta.lesson !== lesson) {
  location.replace(`./lesson-${cta.lesson}.html${location.search}${location.hash}`);
} else {
resumeSession=await import(lesson===2?'./lesson-2-live.js?resume=2&v=20261214-speaking-match&tsto=20261103-1&docsSync=20261105-1&gradeProgress=1&journal=20261117-cloud-r1&picker=20261217c&chain=1':lesson===3?'./lesson-3-live.js?resume=2&v=20261214-speaking-match&tsto=20261103-1&docsSync=20261105-1&gradeProgress=1&journal=20261117-cloud-r1&picker=20261217c&chain=1':'./lesson-4-live.js?resume=2&v=20261214-speaking-match&tsto=20261103-1&docsSync=20261105-1&gradeProgress=1&journal=20261117-cloud-r1&cta=20261207-l15&doctor=20261130-r1&attachmentTitle=20261210&picker=20261217c&chain=1');
const $=id=>document.getElementById(id);
document.body.classList.add('speaking-design');
const topics={2:'Diễn đạt theo cách của bạn',3:'Làm rõ điều muốn nói',4:'Nối ý, mở rộng câu trả lời',5:'Ôn tập Làm rõ và Chèn điểm giữa',6:'Lý do đằng sau hành động',7:'Cách làm một việc',8:'Ôn tập So sánh',9:'Full câu với ChatGPT · Freestyle',10:'Kể chuyện: Bối cảnh và Trình tự',11:'Kể chuyện: Diễn biến chi tiết',15:'Tả người: Giới thiệu, Đặc điểm và Kết thúc',12:'Kể chuyện: Kết cục và ý nghĩa',13:'Mở bài và miêu tả chi tiết một vật',14:'Tả vật: Miêu tả, Chức năng và What if'};
const header=document.createElement('header');header.className='studio-header';
header.innerHTML='<a href="./index.html" class="studio-brand" aria-label="IZONE"><img class="m170-logo" src="../shared/master170/assets/izone-logo-color.png" alt="IZONE — IELTS chiến lược" width="145" height="48"></a><span>Speaking <i>/</i> Khóa 6.0–7.0</span>';
document.querySelector('.page-shell').prepend(header);
installTeacherEntry({product:'speaking',hosts:[header,document.querySelector('.identity-card')]});
const badge=$('lesson-badge');if(badge)badge.hidden=true;
const hero=$('lesson-hero');
hero.innerHTML=`<div class="lesson-heading"><p class="section-kicker">HOMEWORK · BUỔI ${String(lesson).padStart(2,'0')}</p><h1>${topics[lesson]}<span class="heading-dot">.</span></h1><p class="hero-copy">Luyện cùng chatbot, rồi quay lại đây để xác nhận hội thoại và nộp bài.</p></div><div class="lesson-index" aria-hidden="true">${String(lesson).padStart(2,'0')}</div>`;
if(badge)hero.append(badge);
hero.querySelector('h1').tabIndex=-1;
const introTitle=document.querySelector('.login-intro h1');if(introTitle)introTitle.innerHTML='Mỗi lần luyện,<br>thêm tự tin<span class="heading-dot">.</span>';
const introCopy=document.querySelector('.login-copy');if(introCopy)introCopy.textContent=`Buổi ${lesson} · ${topics[lesson]}. Chọn lớp và tên của bạn để mở bài.`;
const cards=[...document.querySelectorAll('#parts .task-card')];
const nav=document.createElement('nav');nav.className='lesson-nav';nav.setAttribute('aria-label','Các phần trong bài');
for(const [i,card] of cards.entries()) {
  const a=document.createElement('a');a.href='#'+card.id;a.innerHTML=`<b>${String(i+1).padStart(2,'0')}</b> ${cards.length===1?'Bài chính':'Phần '+(i+1)}`;nav.append(a);
}
if($('doctor-section')&&!$('doctor-section').hidden){const a=document.createElement('a');a.href='#doctor-section';a.textContent=lesson>=4?'Bài bổ trợ':'Bác sĩ AI';nav.append(a);}
$('homework-content').prepend(nav);
const note=document.createElement('p');note.className='journey-note';
document.querySelector('.submission-progress').after(note,$('draft-status'));
const intro=document.querySelector('.section-intro');
if(intro){const help=document.createElement('details');help.className='link-help';const summary=document.createElement('summary');summary.textContent='Link nào dùng để nộp bài?';help.append(summary);const p=intro.querySelector('p');if(p)help.append(p);intro.replaceWith(help);$('homework-content').append(help);}
const browserHelp='Nếu chatbot không mở, hãy mở trang bài tập này bằng Safari hoặc Chrome rồi thử lại. Trong Zalo, nhấn dấu ⋯ ở góc trên bên phải và chọn mở bằng trình duyệt.';
for(const card of cards){
  const instructions=card.querySelector('.instructions');const panel=card.querySelector('.submission-panel');
  const practice=card.querySelector('.practice-button');instructions.append(practice);remindBeforePractice(practice);practice.textContent='Bắt đầu luyện với chatbot ↗';
  const returnHint=document.createElement('p');returnHint.className='return-hint';returnHint.textContent='Chatbot mở ở tab mới. Luyện xong, quay lại đây để nộp link. '+browserHelp;instructions.append(returnHint);
  const h=document.createElement('h3');h.textContent='Luyện xong? Nộp tại đây';panel.prepend(h);
  card.querySelector('.confirm-button').textContent='Xác nhận hội thoại →';
}
const dialog=$('share-guide-dialog');
for(const input of document.querySelectorAll('#homework-content input[type="url"]')){
  const label=document.querySelector(`label[for="${input.id}"]`);if(!label)continue;
  const row=document.createElement('div');row.className='share-field-heading';label.before(row);row.append(label);
  const button=input===cards[0].querySelector('input')?$('open-share-guide'):document.createElement('button');
  button.type='button';button.className='share-help-button';button.textContent='Cách lấy link Share';button.setAttribute('aria-haspopup','dialog');button.setAttribute('aria-controls',dialog.id);
  if(button.id!=='open-share-guide'){button.id=input.id+'-share-guide';button.addEventListener('click',()=>dialog.showModal());}
  row.append(button);label.textContent=input.id==='extra-link'?'Link hội thoại mới':'Link chia sẻ toàn bộ hội thoại';
  let hint=input.nextElementSibling?.classList.contains('field-hint')?input.nextElementSibling:null;
  if(!hint){hint=document.createElement('p');hint.className='field-hint';input.after(hint);hint.textContent='Luyện đến bước áp dụng vào câu Speaking, rồi chia sẻ cả hội thoại.';}
  installContinuation(input,hint);
  hint.id=input.id+'-hint';input.setAttribute('aria-describedby',hint.id);
}
const doctor=$('doctor-section');
if(doctor){
  const required=doctor.querySelector('.doctor-required');
  if(required){const aside=document.createElement('div');aside.className='doctor-recommendations';for(const el of [...doctor.children])if(el!==required)aside.append(el);doctor.prepend(aside);
    required.querySelector('h3').textContent='Hai bài bổ trợ';required.querySelector('p').textContent='Mỗi bài: chọn bài → mở chatbot và luyện → lấy link Share → xác nhận. Hai bài phải khác nhau và dùng hai hội thoại riêng. '+browserHelp;
  }else doctor.classList.add('without-required');
}
if($('extra-practice'))$('extra-practice').before($('completion-card'));
for(const slot of [1,2]){const select=$(`practice-${slot}-exercise`);if(!select)continue;document.querySelector(`label[for="${select.id}"]`).textContent='1. Chọn bài luyện';$(`practice-${slot}-open`).textContent='2. Mở bài và luyện ↗';}
for(const id of ['extra-open','practice-1-open','practice-2-open'])remindBeforePractice($(id));
const next=[];
for(const [i,card] of cards.entries()){
  const target=cards[i+1]||(lesson>=4&&!doctor?.hidden?doctor:null);if(!target)continue;
  const link=document.createElement('a');link.className='next-step';link.href='#'+target.id;link.textContent=cards[i+1]?`Tiếp theo: ${cards[i+1].querySelector('h2').textContent} ↓`:'Tiếp theo: chọn hai bài bổ trợ ↓';
  card.querySelector('.check-result').after(link);link.hidden=true;next.push([card,link]);
}
function sync(){
  const learning=!$('homework-content').hidden,submitted=!$('completion-card').hidden;
  document.body.classList.toggle('is-learning',learning);document.body.classList.toggle('is-submitted',submitted);
  const total=$('progress-bar').getAttribute('aria-valuemax');const message=`Xác nhận từng hội thoại. Khi cả ${total} hội thoại đạt, hệ thống tự nộp bài và hiển thị biên nhận.`;
  if(note.textContent!==message)note.textContent=message;
  if(note.hidden!==submitted)note.hidden=submitted;
  for(const [card,link] of next){const hidden=submitted||card.querySelector('.task-status').textContent!=='Đạt yêu cầu';if(link.hidden!==hidden)link.hidden=hidden;}
}
new MutationObserver(sync).observe($('homework-content'),{subtree:true,childList:true,attributes:true,attributeFilter:['hidden','aria-valuemax']});
sync();
const columns=dialog.querySelector('.guide-columns'),voice=dialog.querySelector('.guide-callout'),check=dialog.querySelector('.link-check-guide');
if(check&&voice)check.after(voice);
if(columns){const jumps=document.createElement('div');jumps.className='guide-platforms';
  for(const [i,title] of [...columns.querySelectorAll('h3')].entries()){
    title.id=i===0?'guide-iphone':'guide-android';title.tabIndex=-1;
    const button=document.createElement('button');button.type='button';button.className='button button-outline';button.textContent=i===0?'Tôi dùng iPhone':'Tôi dùng Android';
    button.addEventListener('click',()=>{title.focus({preventScroll:true});title.scrollIntoView({block:'start',behavior:'instant'});});jumps.append(button);
  }dialog.querySelector('.guide-heading').append(jumps);
}
}

// The existing field remains the single source for autosave, polling and submission.
function installContinuation(input,hint){
  const toggle=document.createElement('button');
  toggle.type='button';toggle.className='share-help-button';
  const panel=document.createElement('div');
  panel.id=input.id+'-continuation';
  toggle.setAttribute('aria-controls',panel.id);
  const help=document.createElement('p');help.className='field-hint';
  help.textContent=(input.id==='benefit_harm-link'?'Phần Lợi ích – Tác hại chỉ cần link, không yêu cầu số câu tối thiểu. ':'')+
    'Dán link Share của cả chat cũ rồi bấm Tạo tin nối chat. Luyện xong, thêm link mới ở dòng tiếp theo rồi xác nhận. Tối đa 3 link, cũ trước mới sau. Mất link gốc? Báo giảng viên.';
  const guide=document.createElement('a');
  guide.href='./noi-hoi-thoai.html';
  guide.target='_blank';
  guide.rel='noopener noreferrer';
  guide.className='share-help-button';
  guide.textContent='Chat đầy? Xem từng bước bằng ảnh ↗';
  guide.setAttribute('aria-label','Chat đầy? Xem từng bước bằng ảnh (mở tab mới)');
  const editor=document.createElement('textarea');
  editor.id=input.id+'-links';editor.rows=5;editor.spellcheck=false;editor.autocomplete='off';
  editor.setAttribute('aria-label','Các link theo thứ tự luyện, mỗi dòng một link');
  editor.placeholder='Link hội thoại gốc\nLink tiếp nối';
  editor.style.cssText='display:block;width:100%;min-width:0;box-sizing:border-box;font:inherit;font-size:16px;padding:10px;border:1px solid #8292a6;border-radius:8px;resize:vertical;overflow-wrap:anywhere';
  panel.append(help,editor);const updateResume=installResume(panel,input,editor,resumeSession);input.after(toggle,guide,panel);
  const descriptor=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value');
  const values=()=>input.value.trim().split(/\s+/);
  function render(open){
    panel.hidden=!open;
    input.style.display=open?'none':'';
    hint.hidden=open;
    toggle.hidden=input.disabled&&values().length<2;
    toggle.setAttribute('aria-expanded',String(open));
    toggle.textContent=open?'Thu gọn danh sách link':values().length>1?'Xem '+values().length+' link đã nối':'+ Nối hội thoại khi chat đầy';
    editor.disabled=input.disabled;updateResume();
    if(open && editor.value.trim().split(/\s+/).join(' ')!==input.value.trim())editor.value=values().join('\n');
    const label=document.querySelector('label[for="'+(open?input.id:editor.id)+'"]');
    if(label)label.htmlFor=open?editor.id:input.id;
  }
  Object.defineProperty(input,'value',{configurable:true,get:descriptor.get,set(value){
    descriptor.set.call(input,value);
    if(!input.value)editor.value='';
    render(values().length>1 || (!panel.hidden && !!input.value));
  }});
  toggle.addEventListener('click',()=>{
    render(panel.hidden);
    if(!panel.hidden&&!editor.disabled){
      if(editor.value&&!editor.value.endsWith('\n'))editor.value+='\n';
      editor.focus();editor.setSelectionRange(editor.value.length,editor.value.length);
    }
  });
  editor.addEventListener('input',()=>{
    descriptor.set.call(input,editor.value.trim().split(/\s+/).join(' '));
    input.dispatchEvent(new Event('input',{bubbles:true}));
  });
  input.addEventListener('paste',event=>{
    const pasted=event.clipboardData?.getData('text/plain')?.trim();
    if(!pasted||!/\s+https:\/\//i.test(pasted))return;
    event.preventDefault();input.value=pasted.split(/\s+/).join(' ');
    input.dispatchEvent(new Event('input',{bubbles:true}));
  });
  new MutationObserver(()=>render(!panel.hidden)).observe(input,{attributes:true,attributeFilter:['disabled']});
  render(values().length>1);
}

// Only a learner's own confirmation may bring feedback into view. Polls stay quiet.
const invalidAttempts = new WeakMap();
document.addEventListener('click', event => {
  const $=id=>document.getElementById(id);
  const button = event.target.closest('button[id$="-confirm"]');
  if(!button)return;
  const key = button.id.slice(0,-8);
  const result = $(key+'-result'), input = $(key+'-link');
  if(!input||!result||result.hidden)return;
  // Reserve space for the result and next action while the request is starting.
  // Never scroll on completion, when the learner may be editing another part.
  if(!result.textContent.includes('Link chưa đúng')){
    const height=window.visualViewport?.height||innerHeight;
    const edge=(window.visualViewport?.offsetTop||0)+height;
    const room=Math.min(height/2,Math.max(result.offsetHeight+24,228));
    const bounds=button.getBoundingClientRect();
    if(bounds.bottom+room>edge)
      button.scrollIntoView({block:'center',behavior:'instant'});
    return;
  }
  const editor = $(input.id+'-links');
  const active = editor?.offsetWidth ? editor : input;
  const previous = invalidAttempts.get(input);
  const repeated = previous === active.value;
  invalidAttempts.set(input,active.value);
  if(repeated&&!result.querySelector('[data-replace-link]')){
    const guide = $(input.id+'-share-guide') || $('open-share-guide');
    if(guide){
      const help = document.createElement('button');
      help.type='button';help.className='text-button';help.textContent='Cách chia sẻ cả hội thoại';
      help.onclick=()=>guide.click();result.append(help);
    }
    const edit = document.createElement('button');
    edit.type='button';edit.className='text-button';edit.dataset.replaceLink='';
    edit.textContent='Sửa liên kết';edit.onclick=()=>active.focus();
    result.append(edit);
  }
  result.scrollIntoView({block:'nearest',behavior:'instant'});
});
