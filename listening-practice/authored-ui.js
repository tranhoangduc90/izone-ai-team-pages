// Nhận cấu trúc câu đã được API cấp, dựng bằng các lớp giao diện Reading hiện có.
// Không giữ key; callback trả câu trả lời về bộ lưu/đồng hồ gốc của ứng dụng.

export function sourceLabel(lesson){
 return lesson.sourceLabel||[lesson.book?`Cambridge ${lesson.book}`:'',lesson.test?`Test ${lesson.test}`:'',lesson.part?`Part ${lesson.part}`:lesson.passage?`Passage ${lesson.passage}`:''].filter(Boolean).join(' · ')||'Bài luyện';
}
import {assignedRanges} from '../shared/practice-ranges.mjs?v=2612a';
export function prepHtml(lesson,a,kind,btn,textBtn){
 const assigned=assignedRanges(lesson.questionIds);
 const listening=kind==='listening',count=lesson.questionIds.length;
 const preparationGroups=lesson.preparationGroups?.length?lesson.preparationGroups:lesson.preparationSteps?.length?[{label:'Note Completion',preparationSteps:lesson.preparationSteps}]:lesson.groups;
 const clock=ms=>`${String(Math.floor(Math.ceil(ms/1000)/60)).padStart(2,'0')}:${String(Math.ceil(ms/1000)%60).padStart(2,'0')}`;
 const duration=lesson.variant==='parts34'?'Đọc và nghe 14:40 + rà bài 02:00':listening?`Audio ${clock(lesson.audioMs)} + rà bài ${clock(lesson.reviewMs)}`:`${lesson.totalMs/60000} phút`;
 // Nhận các bước từ giáo trình của bài mới; giữ phương pháp mặc định cho bài cũ.
 const method=g=>g.preparationSteps?.length?`<ol>${g.preparationSteps.map(step=>`<li>${esc(step)}</li>`).join('')}</ol>`:g.kind==='mcq'&&listening?'<ul><li>Đọc câu hỏi, xác định kịch bản audio</li><li>Đọc A-C: đọc hiểu + đào sâu ý nghĩa (dịch tiếng Việt / paraphrase tiếng Anh / tưởng tượng hình ảnh / so sánh các phương án với nhau...)</li><li>Nghe audio: để ý thái độ người nói, nhận định rõ ít nhất 2/3 option trong A B C</li></ul>':`<p>${esc(g.instruction||'Đọc chỉ dẫn của nhóm câu trước khi trả lời.')}</p>`;
 return `<div class="meta-row section"><span><strong>${esc(sourceLabel(lesson))}</strong></span><span>${count} câu · ${esc(assigned.label)}</span><span>${esc(duration)}</span>${count>14&&a?.status!=='submitted'?textBtn('Cuộn đến nút bắt đầu ↓','find-start'):''}</div>${assigned.skipped?`<p class="section" role="note">${esc(assigned.skipped)} Các câu đã bỏ qua không tính điểm.</p>`:''}<section class="card"><div class="section-heading"><h2><span class="step-number">01</span>Nhắc nhanh phương pháp</h2></div><div class="method-grid">${preparationGroups.map(g=>`<section><h3>${esc(g.label)}</h3>${method(g)}</section>`).join('')}</div></section><div class="prep-bottom"><section><h3>Trước khi bắt đầu</h3><p class="muted">${lesson.variant==='parts34'?'Đọc Part 3 trong 30 giây. Sau đó audio tự phát một lượt ở tốc độ gốc.':listening?'Mỗi lượt nghe một lần ở tốc độ gốc. Audio có khoảng đọc đề thì dùng khoảng có sẵn.':'Đọc kỹ, chốt ý rồi đối chiếu đáp án. Thời gian được tính khi bạn đang làm bài.'}</p><p class="small muted">Đóng bài, chuyển tab hoặc mất mạng: bài tạm dừng. Khi tiếp tục, bạn dùng lại vị trí và thời gian còn lại. Reset tạo lượt mới, giữ lịch sử lượt cũ.</p></section><section class="start-panel"><span class="kicker">${a?.status==='submitted'?'BẠN ĐÃ CÓ KẾT QUẢ':'SẴN SÀNG LÀM BÀI'}</span><h3>${a?.status==='submitted'?`Lần ${a.no} · ${a.finalScore}/${count} câu đúng`:`${count} câu · ${esc(duration)}`}</h3>${a?.status==='submitted'?btn('Xem kết quả →','show-result')+textBtn('Reset và làm lại từ đầu','request-reset'):btn('Bắt đầu làm bài →','begin')}</section></div>`;
}

export const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
// Metadata chỉ tổ chức đề; chuyển part không điều khiển audio hay tạo lượt mới.
export function partForQuestion(lesson,n){return lesson.parts?.find(p=>n>=p.start&&n<=p.end)||lesson.parts?.[0]||null;}
export function partNavHtml(lesson,n){
 const parts=lesson?.parts||[{id:'single',title:`Part ${lesson?.part||3}`,start:lesson?.questionIds[0]||21,end:lesson?.questionIds.at(-1)||30}];
 return parts.map(p=>`<button type="button" class="cbt-part-button ${n>=p.start&&n<=p.end?'is-active':''}" data-action="jump" data-question="${p.start}" data-listening-part="${esc(p.id)}" aria-pressed="${n>=p.start&&n<=p.end}">${esc(p.id==='single'?p.title:p.title.split(' · ')[0])} · Q${p.start}–${p.end}</button>`).join('');
}
// Một giấy ghi chú liên tục; không ghép MCQ, bảng, hình hoặc chỉ dẫn khác nhau.
export function isNoteDocument(groups){
 if(!groups?.length||groups.some(g=>g.kind!=='completion'||g.options||g.table||g.image||g.answerMode||g.questions?.some(q=>q.options||q.multiple)))return false;
 const instructions=groups.map(g=>String(g.instruction||'').trim().replace(/\s+/g,' ')).filter(Boolean);
 if(new Set(instructions).size>1)return false;
 return groups.every((g,i)=>{const start=+(g.start??g.questions?.[0]?.n),end=+(g.end??g.questions?.at(-1)?.n),previous=groups[i-1];return Number.isFinite(start)&&end>=start&&(!i||start===+(previous.end??previous.questions?.at(-1)?.n)+1);});
}
// Giữ nguyên chữ và gốc annotation của hai vùng cũ. Chỉ ghép hình thức/cuộn;
// không đổi câu, key, offset, nháp hoặc ghi dữ liệu khi nâng giao diện.
export function mountNoteDocument(view,groups,title){
 if(!isNoteDocument(groups))return false;
 const left=view.querySelector('#passage-scroll'),right=view.querySelector('#question-scroll'),sheet=view.querySelector('.cbt-reading-section');
 const sections=[...view.querySelectorAll('.design-question-group')];
 if(!left||!right||!sheet||!sections.length)return false;
 sheet.querySelector(':scope > .authored-notes-heading')?.remove();
 const heading=sections[0].querySelector('.cbt-subsection-heading').cloneNode(true);
 heading.classList.add('authored-notes-heading');
 heading.querySelector('h4').textContent=`Questions ${groups[0].start??groups[0].questions[0].n}–${groups.at(-1).end??groups.at(-1).questions.at(-1).n} · ${title}`;
 for(const section of sections){
  section.classList.add('authored-note-section');
  const group=groups.find(g=>g.id===section.dataset.group),label=group?.label||group?.kind,h4=section.querySelector('.cbt-subsection-heading h4');
  if(h4&&label&&h4.textContent.endsWith(label)){
   const prefix=document.createElement('span');prefix.className='authored-note-range';prefix.textContent=h4.textContent.slice(0,-label.length);h4.replaceChildren(prefix,document.createTextNode(label));
  }
 }
 left.classList.toggle('authored-empty-note-root',!left.querySelector('.design-question-group'));
 right.prepend(left);sheet.prepend(heading);view.classList.add('listening-note-document');
 return true;
}
function completionSlot(n,a,flag){return `<span class="cbt-inline-answer authored-table-slot" id="q-${n}" data-question-number="${n}"><span class="cbt-blank-number">${n}</span><span data-answer-slot><input class="cbt-answer-input" type="text" id="answer-${n}" data-answer="${n}" value="${esc(a.answers[n]||'')}" aria-label="Câu ${n}" maxlength="80" autocomplete="off"></span>${flag(n)}</span>`;}
function tableHtml(g,a,flag){
 const cell=value=>String(value).split(/(\{\d+\})/).map(piece=>/^\{\d+\}$/.test(piece)?completionSlot(+piece.slice(1,-1),a,flag):esc(piece)).join('');
 return `<div class="authored-table-wrap"><table class="authored-completion-table"><caption>${esc(g.table.caption||g.label)}</caption><thead><tr>${g.table.headers.map(h=>`<th scope="col">${esc(h)}</th>`).join('')}</tr></thead><tbody>${g.table.rows.map(row=>`<tr>${row.map((value,i)=>`<td data-label="${esc(g.table.headers[i])}">${cell(value)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
}
function pairHtml(g,a,flag){
 const numbers=g.questions.map(q=>q.n),chosen=numbers.map(n=>a.answers[n]).filter(Boolean),options=g.options||g.questions[0].options;
 return `<article class="cbt-question-card authored-pair" id="q-${numbers[0]}" data-question-number="${numbers[0]}"><div class="cbt-question-heading"><span class="cbt-question-number">${numbers.join('–')}</span><p class="authored-stem">${esc(g.questions[0].text)}</p><span class="authored-pair-flags">${numbers.map(n=>`${n!==numbers[0]?`<span id="q-${n}" data-question-number="${n}"></span>`:''}${flag(n)}`).join('')}</span></div><div class="cbt-choice-list">${options.map(o=>`<label class="cbt-choice"><input type="checkbox" name="pair-${g.id}" data-authored-pair="${numbers.join(',')}" value="${esc(o.value)}" ${chosen.includes(o.value)?'checked':''}><span class="cbt-choice-letter">${esc(o.value)}</span><span>${esc(o.text)}</span></label>`).join('')}</div><p class="small muted" data-pair-status="${numbers.join(',')}" role="status">Đã chọn ${new Set(chosen).size}/${numbers.length}</p></article>`;
}
// Đề ghi chú dùng dòng mở đầu riêng cho đề mục; giữ nguyên chữ/xuống dòng để Note cũ còn đúng vị trí.
function noteTextHtml(text){
 const lineEnd=text.indexOf('\n'),title=text.slice(0,lineEnd);
 if(lineEnd<1||title.includes('{blank}')||/^\s*[•●◦*–-]/.test(title))return esc(text);
 return `<strong class="authored-note-heading" role="heading" aria-level="5">${esc(title)}</strong>${esc(text.slice(lineEnd))}`;
}
function instructionHtml(text){
 return esc(text).replace(/ONE WORD(?: AND\/OR A NUMBER)?(?: ONLY)?|TWO letters|(?:FOUR|SIX) answers|A, B or C|A–[EFHI]/g,'<strong>$&</strong>');
}
export function groupsHtml(groups,a,flag,{documentNotes=false,practiceLayout=false}={}){
 return groups.map(g=>{
  const instruction=practiceLayout?instructionHtml(g.instruction):esc(g.instruction);
  if(g.table||g.answerMode==='unordered-pair')return `<section class="design-question-group" data-group="${esc(g.id)}" data-m170-question-kind="${g.kind==='matching'?'matching':'other'}" data-m170-visual="${!!g.image}"><header class="cbt-subsection-heading"><h4>Questions ${g.start}–${g.end} · ${esc(g.label)}</h4><p>${instruction}</p></header><div class="design-question-content">${g.table?tableHtml(g,a,flag):pairHtml(g,a,flag)}</div></section>`;
  const bank=g.options;
  const flow=g.kind==='flowchart'&&bank;
  const map=g.image&&bank?.every(o=>o.value===o.text);
  const showBank=bank&&!map;
  const figure=g.image?`<img alt="${esc(g.imageAlt||g.label)}" src="${esc(g.image)}" style="max-width:100%;height:auto">`:'';
  const questions=g.questions.map((q,i)=>{
   const options=q.options||bank,selected=String(a.answers[q.n]||'').split('|');
   let control;
   if(g.kind==='mcq')control='<div class="cbt-choice-list">'+options.map(o=>`<label class="cbt-choice"><input type="${q.multiple?'checkbox':'radio'}" name="answer-${q.n}" value="${esc(o.value)}" ${q.multiple?'data-authored-multi="'+q.n+'"':'data-answer="'+q.n+'"'} ${selected.includes(o.value)?'checked':''}><span class="cbt-choice-letter">${esc(o.value)}</span><span>${esc(o.text)}</span></label>`).join('')+'</div>';
   else if(options)control=`<span class="cbt-select-answer" data-question-number="${q.n}"><span class="cbt-blank-number">${q.n}</span><span data-answer-slot><select class="cbt-answer-select" id="answer-${q.n}" data-answer="${q.n}" aria-label="Câu ${q.n}"><option value="">Nhấn để chọn</option>${options.map(o=>`<option value="${esc(o.value)}" title="${esc(o.text)}" ${a.answers[q.n]===o.value?'selected':''}>${esc(o.value)}${bank?'':' · '+esc(o.text)}</option>`).join('')}</select></span></span>`;
   else control=`<span class="cbt-inline-answer"><span class="cbt-blank-number">${q.n}</span><span data-answer-slot><input class="cbt-answer-input" type="text" id="answer-${q.n}" data-answer="${q.n}" value="${esc(a.answers[q.n]||'')}" aria-label="Câu ${q.n}" maxlength="80" autocomplete="off"></span></span>`;
   if(flow)return `<div class="flow-step authored-flow-step" id="q-${q.n}" data-question-number="${q.n}"><label for="answer-${q.n}">${esc(q.text)}</label><span class="authored-matching-answer">${control}${flag(q.n)}</span></div>${i<g.questions.length-1?'<div class="flow-arrow" aria-hidden="true">↓</div>':''}`;
   if(g.kind!=='mcq'&&options)return `<div class="authored-matching-row" id="q-${q.n}" data-question-number="${q.n}"><label for="answer-${q.n}">${esc(q.text)}</label><span class="authored-matching-answer">${control}${flag(q.n)}</span></div>`;
   // Câu điền ghi chú giữ chữ hai bên ô nhập để không mất nghĩa hoặc lộ ký hiệu bản soạn.
   if(!options&&q.text.includes('{blank}')){
    const [before,...after]=q.text.split('{blank}');
    return `<article class="cbt-question-card" id="q-${q.n}" data-question-number="${q.n}"><div class="cbt-question-heading" style="grid-template-columns:minmax(0,1fr) 30px"><p class="authored-stem" id="stem-${q.n}">${practiceLayout?noteTextHtml(before):esc(before)}${control}${esc(after.join('{blank}'))}</p>${flag(q.n)}</div></article>`;
   }
   return `<article class="cbt-question-card" id="q-${q.n}" data-question-number="${q.n}"><div class="cbt-question-heading"><span class="cbt-question-number">${q.n}</span><p id="stem-${q.n}">${esc(q.text)}</p>${flag(q.n)}</div>${control}</article>`;
  }).join('');
  const questionClass=flow?'listening-flow':(documentNotes||practiceLayout)&&g.kind==='completion'&&!bank?'authored-note-list':practiceLayout&&g.kind==='mcq'?'authored-question-list':'cbt-matching-questions';
  const introduction=g.introduction?`<p class="authored-introduction" style="white-space:pre-line">${practiceLayout?noteTextHtml(g.introduction):esc(g.introduction)}</p>`:'';
  return `<section class="design-question-group" data-group="${esc(g.id)}" data-m170-question-kind="${g.kind==='matching'&&!map?'matching':'other'}" data-m170-visual="${!!g.image}"><header class="cbt-subsection-heading"><h4>Questions ${g.questions[0].n}–${g.questions.at(-1).n} · ${esc(g.label||g.kind)}</h4><p>${instruction}</p></header>${!practiceLayout||flow||map?introduction:''}${map?'':figure}<div class="design-question-content ${map?'authored-map-layout':showBank?'cbt-matching-layout cbt-answer-first-matching-layout':''}">${practiceLayout&&!flow&&!map?introduction:''}<section class="${questionClass}">${questions}</section>${map?figure:''}${showBank?`<aside class="cbt-option-bank"><h4>Options</h4>${bank.map(o=>`<div><strong>${esc(o.value)}</strong><span>${esc(o.text)}</span></div>`).join('')}</aside>`:''}</div></section>`;
 }).join('');
}
export function bindMultiple(root,onAnswer){
 root.querySelectorAll('[data-authored-pair]').forEach(el=>el.addEventListener('change',event=>{
  event.stopImmediatePropagation();const ids=el.dataset.authoredPair,numbers=ids.split(',').map(Number);
  let checked=[...root.querySelectorAll('[data-authored-pair="'+ids+'"]:checked')];
  const status=root.querySelector('[data-pair-status="'+ids+'"]');
  if(checked.length>numbers.length){el.checked=false;if(status)status.textContent=`Chỉ chọn tối đa ${numbers.length} đáp án. Bỏ một lựa chọn trước khi chọn đáp án khác.`;return;}
  const values=checked.map(x=>x.value).sort();numbers.forEach((n,i)=>onAnswer(n,values[i]||''));
  if(status)status.textContent=`Đã chọn ${values.length}/${numbers.length}`;
 }));
 root.querySelectorAll('[data-authored-multi]').forEach(el=>el.addEventListener('change',event=>{
  event.stopImmediatePropagation();const n=el.dataset.authoredMulti;
  const value=[...root.querySelectorAll('[data-authored-multi="'+n+'"]:checked')].map(x=>x.value).sort().join('|');
  onAnswer(n,value);
 }));
}
export function analysisHtml(e,paragraphs){
 return '<article class="explanation-question"><section class="explanation-analysis">'+paragraphs(e.reason)+(e.options||[]).map(o=>`<section class="explanation-option ${o.correct?'is-correct':''}" data-option="${esc(o.letter)}"><header><strong>${esc(o.letter)}</strong>${o.label?paragraphs([o.label]):''}<span class="option-verdict">${o.correct?'Đáp án đúng':'Loại'}</span></header>${paragraphs(o.reason||[])}<blockquote>${paragraphs(o.evidence||[])}</blockquote>${(o.evidenceGroups||[]).map(g=>`<section class="explanation-evidence-group"><strong>Đoạn ${esc(g.paragraph)}${g.speaker?' · '+esc(g.speaker):''}</strong>${paragraphs(g.paragraphs)}</section>`).join('')}</section>`).join('')+'</section></article>';
}
export function passageHtml(passage,evidence=[]){
 return Object.entries(passage).map(([id,text])=>{
  const marks=evidence.filter(g=>g.paragraph===id).flatMap(g=>g.marks),points=[...new Set([0,text.length,...marks.flatMap(m=>[m.start,m.end])])].sort((a,b)=>a-b);
  let body='';for(let i=0;i<points.length-1;i++){const start=points[i],end=points[i+1],m=marks.find(m=>m.start<=start&&m.end>=end);const color=v=>/^#[0-9a-f]{6}$/i.test(v||'')?v:'';body+=m?`<mark style="background-color:${color(m.background)||'transparent'};color:${color(m.foreground)||'inherit'}">${esc(text.slice(start,end))}</mark>`:esc(text.slice(start,end));}
  return `<div id="explanation-paragraph-${id}" class="cbt-passage-paragraph paragraph ${marks.length?'explanation-active-paragraph':''}"><span class="cbt-paragraph-label">${esc(id)}</span><p>${body}</p></div>`;
 }).join('');
}
export function dialogHtml(lesson,data,a,n,paragraphs){
 const e=data.explanations.entries[n],ids=lesson.questionIds,index=ids.indexOf(String(n)),kind=lesson.groups.find(g=>n>=g.start&&n<=g.end)?.label||e.kind;
 const passage=data.definition.passage,row=a.result.rows.find(r=>r.number===n);
 return `<div class="explanation-dialog-shell"><header class="explanation-dialog-header"><div><span class="kicker">BUỔI ${lesson.lesson} · ĐÁP ÁN VÀ GIẢI THÍCH</span><h2 id="explanation-dialog-title">Câu ${n} · ${esc(kind)}</h2></div><button type="button" class="explanation-dialog-close" data-action="explanation-close" aria-label="Đóng giải thích">×</button></header><div class="explanation-dialog-columns"><section class="explanation-dialog-passage" aria-label="Toàn bài đọc"><div class="explanation-dialog-pane-head"><strong>Bài đọc · ${esc(lesson.title)}</strong></div><div class="explanation-dialog-passage-scroll">${passageHtml(passage,e.evidenceGroups)}</div></section><section class="explanation-dialog-detail" aria-label="Đáp án và giải thích"><div class="explanation-dialog-detail-scroll"><div class="explanation-dialog-answer"><span>Đáp án đúng <strong>${esc(e.answer.join(' / '))}</strong></span><span>Bài làm của bạn <strong>${esc(a.answers[n]||'—')}</strong></span><span class="result-${row.state}">${row.state==='correct'?'Đúng':row.state==='blank'?'Bỏ trống':'Sai'}</span></div><h3>Đối chiếu ý trong đề và bài đọc</h3><div class="explanation-dialog-compare"><section><h4>Nội dung đề bài</h4>${paragraphs([e.prompt])}</section><section><h4>Bằng chứng</h4>${e.evidenceGroups.map(g=>paragraphs(g.paragraphs)).join('')}</section></div><section class="explanation-dialog-analysis"><h3>Giải thích chi tiết</h3>${analysisHtml(e,paragraphs)}</section></div></section></div><footer class="explanation-dialog-footer"><span>Câu ${index+1}/${ids.length}</span><nav aria-label="Chuyển câu giải thích"><button type="button" class="button outline" data-action="explanation-prev" ${index===0?'disabled':''}>← Câu trước</button><button type="button" class="button outline" data-action="explanation-next" ${index===ids.length-1?'disabled':''}>Câu sau →</button></nav></footer></div>`;
}

// Correct a source label without rewriting the pinned result or its answer key.
export function correctPublishedExplanationLabels(result) {
  if (result.contentVersion !== 'c20-t1-full-listening-20261203-v2' ||
      result.definition?.lesson?.code !== '67-practice-listening_c20_t1_full_test') return result;
  const entries = result.explanations?.entries;
  if (!entries) return result;

  const correctedEntries = {};
  for (const number of [17, 18]) {
    const entry = entries[number];
    const index = entry?.reason?.findIndex(paragraph =>
      paragraph.runs[0]?.text === 'A.' &&
      paragraph.runs.map(run => run.text).join('').trim() === 'A. When they were invented');
    if (index === undefined || index === -1) continue;
    const paragraph = entry.reason[index];
    const [label, ...rest] = paragraph.runs;
    const corrected = {...paragraph, runs: [{...label, text: 'B.'}, ...rest]};
    correctedEntries[number] = {...entry, reason: entry.reason.map((item, i) => i === index ? corrected : item)};
  }
  if (!Object.keys(correctedEntries).length) return result;
  return {...result, explanations: {...result.explanations, entries: {...entries, ...correctedEntries}}};
}
