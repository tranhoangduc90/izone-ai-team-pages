import {LESSON6_STANCES,OUTLINE_DIRECTIONS,bodyKey,outlineRelation} from './workflow.mjs?v=20261202-fashion&ideas=20261215-ideas';

const lesson6CoverageGuidance={
 access:['Truy cập thông tin','Làm rõ ý về việc tiếp cận thông tin và tác động của nó.'],
 exchange:['Trao đổi thông tin','Làm rõ ý về việc thông tin được chia sẻ hoặc lan truyền và tác động của nó.'],
 rapid:['Tốc độ tiếp cận hoặc lan truyền','Làm rõ tốc độ tiếp cận hoặc lan truyền thông tin ảnh hưởng thế nào.'],
 uncontrolled:['Thiếu kiểm soát','Làm rõ ý về thông tin thiếu kiểm soát hoặc chưa được kiểm chứng và tác động của nó.'],
};

export const relationMessages={
 waiting:'Sẽ đối chiếu khi cả hai thân bài đã đạt ở bản hiện tại.',
 passed:'Hai thân bài đã đạt và cách sắp xếp phù hợp với quan điểm của cả bài.',
 order:'Hai thân bài đạt riêng. Hướng bạn ủng hộ hơn đang ở Thân bài 1. Hãy chuyển hướng đó xuống Thân bài 2.',
 stance:'Hướng thể hiện qua hai thân bài khác với quan điểm bạn đã chọn ở đầu bài.'
};

const heading=(title,number,description)=>`<div class="group-header"><div><span class="group-number" aria-hidden="true">${number}</span><h2>${title}</h2><p>${description}</p></div></div>`;

const fashionLabels={positive:'tích cực',negative:'tiêu cực'};

function fashionComparisonMessage(state,count) {
 const {chat,body}=state.fashionComparison||{};
 if(state.completed)return 'Cả hai thân đã đạt. Lập trường của Thân bài 2 khớp phần luyện.';
 if(state.relation==='fashion_stance_unknown'){
  if(!chat&&!body)return 'Chưa xác định được chiều của chat và Thân bài 2. Hãy cập nhật link Share có câu chốt rõ và Check lại Thân bài 2.';
  if(!chat)return 'Chưa xác định được chiều trong chat. Hãy cập nhật link Share có câu chốt rõ.';
  return 'Chưa xác định được chiều của Thân bài 2. Hãy mở sửa thông điệp cho rõ chiều rồi Check lại.';
 }
 if(state.relation==='fashion_stance'){
  if(Object.hasOwn(fashionLabels,chat)&&Object.hasOwn(fashionLabels,body)){
   return 'Trong chat, bạn chốt hướng '+fashionLabels[chat]+'. Thân bài 2 đang theo hướng '+fashionLabels[body]+'. Hãy chọn hướng bạn muốn giữ rồi cập nhật phần còn lại.';
  }
  return 'Thân bài 2 đang khác lập trường bạn đã chốt trong chat. Hãy sửa thông điệp và các ý tác động hoặc cập nhật link Share rồi Check lại.';
 }
 return count+'/2 thân bài đạt.';
}

export function outlineSections(state,{field,comments,statusLabels,canContinueWriting=false}){
 const fashion=state.activity==='lesson8';
 const twoQuestions=state.activity==='lesson4'||fashion;
 const lesson6=state.activity==='lesson6';
 const directions=lesson6?LESSON6_STANCES:OUTLINE_DIRECTIONS;
 const stanceQuestion=lesson6?'Bạn đồng ý đến mức nào với nhận định việc truy cập và trao đổi thông tin nhanh, thiếu kiểm soát là một mối nguy?':'Bạn nghĩ sao về nhận định cấm hoàn toàn fast food là giải pháp duy nhất?';
 const stance=`<section class="section-group" id="position">${heading('Quan điểm của cả bài',1,'Chọn hướng bạn muốn bảo vệ trước khi Check từng thân bài.')}
 <div class="answer-card"><label for="field-stance">${stanceQuestion}</label>
 <select id="field-stance" data-field="stance"><option value="">Chọn quan điểm…</option>${Object.entries(directions).map(([value,label])=>`<option value="${value}" ${state.responses.stance===value?'selected':''}>${label}</option>`).join('')}</select>
 <p class="instruction">Nếu hai thân bài trái hướng, hãy để hướng bạn ủng hộ hơn ở Thân bài 2.</p></div></section>`;
 const bodies=[1,2].map(n=>{
  const key=bodyKey(n,'topic'),step=state.steps[key],locked=['passed','pending'].includes(step.status);
  const legacy=lesson6&&n===2&&state.legacyLesson6;
  const flexible=state.ideaPolicy?.minimum?.[n-1]===1;
  const why=lesson6&&n===2&&state.ideaPolicy
   ?legacy?'Bài 6 đã hoàn thành. Em bổ sung Ý 2 khi sang Bài 7, không cần làm lại Bài 6.':
   'Em cần hai ý khác nhau vì Bài 7 sẽ dùng cả hai để luyện viết Thân bài 2. Mỗi ý sẽ được phát triển thành một chuỗi A → X → B. Chốt đủ ở đây giúp em sang Bài 7 mà không phải quay lại bổ sung.':'';
  const guide=legacy?'Kết quả đã đạt được giữ nguyên.':flexible?'Ý 2 không bắt buộc.':'Cần 2 ý khác nhau.';
  return `<section class="section-group step" id="body${n}" data-status="${step.status}" data-body-index="${n}">
   ${heading('Thân bài '+n,twoQuestions?n:n+1,twoQuestions?(fashion?(n===1?'Giải thích vì sao người ta chạy theo mốt.':'Đánh giá xu hướng chạy theo mốt là tích cực hay tiêu cực.'):(n===1?'Giải thích vì sao người ta mua đồ họ không cần.':'Nêu việc mua đồ không cần thiết là tốt hay xấu.')):lesson6?state.ideaPolicy?'Chốt thông điệp của đoạn và các ý em sẽ dùng.':'Chốt thông điệp của đoạn và 1–2 idea bạn sẽ dùng.':'Chốt thông điệp của đoạn và hai idea bạn sẽ dùng.')}
   <div class="step-grid"><article class="answer-card"><div class="step-heading"><div><p class="kicker">Chuẩn bị nội dung</p><h3>${lesson6||flexible?'Chốt thông điệp và idea':'Chốt thông điệp và hai idea'}</h3></div><span class="badge ${step.status}">${statusLabels[step.status]}</span></div>
   <p class="instruction">${state.ideaPolicy?guide+' Viết một câu thông điệp hoàn chỉnh.'+(lesson6?' Nêu tác động của việc tiếp cận hoặc trao đổi thông tin.':fashion&&n===2?' Nêu rõ xu hướng tích cực hay tiêu cực, khớp với lựa chọn trong phần luyện.':' Các ý cần cùng làm rõ thông điệp của đoạn.'):lesson6?'Viết một câu thông điệp hoàn chỉnh. Chọn 1–2 idea làm rõ tác động của việc tiếp cận hoặc trao đổi thông tin.':twoQuestions?'Viết một câu thông điệp hoàn chỉnh. Hai idea cần cùng làm rõ thông điệp của đoạn.':'Hai idea có thể cùng chiều hoặc trái chiều. Hãy cho thấy chúng cùng làm rõ một thông điệp.'}</p>
   ${field(bodyKey(n,'topicSentence'),false)}<div class="field-grid">${field(bodyKey(n,'idea1'),false)}${field(bodyKey(n,'idea2'),false)}</div>
   ${why?'<p class="instruction" id="lesson6-idea2-note">'+why+'</p>':''}
   <p class="error" id="error-${key}" role="alert" hidden></p>
   <div class="section-actions"><span class="word-count">${lesson6||flexible?'Check thông điệp và các idea của thân bài này':'Check cả ba ô của thân bài này'}</span><button class="primary" data-check="${key}" ${locked?'disabled':''}>${locked?statusLabels[step.status]:'Check'}</button></div></article>${comments(key)}</div></section>`;
 }).join('');
 const relation=outlineRelation(state);
 if(fashion){
  const count=[1,2].filter(n=>state.steps[bodyKey(n,'topic')]?.status==='passed').length;
  const message=fashionComparisonMessage(state,count);
  return bodies+'<section class="answer-card" id="relation"><h2>Đối chiếu hai thân bài</h2><p role="status">'+message+'</p></section>';
 }
 if(twoQuestions){
  const count=[1,2].filter(n=>state.steps[bodyKey(n,'topic')]?.status==='passed').length;
  return bodies+`<section class="answer-card" id="relation"><h2>${count===2?'Bạn đã hoàn thành Writing Lesson 4':'Kết quả dàn ý'}</h2><p>${count}/2 thân bài đạt.</p></section>`;
 }
 const actions=relation==='order'?'<div class="section-actions"><button class="primary" data-outline-swap>Đổi chỗ hai thân bài</button><span>Chuyển cả thông điệp, các idea và kết quả Check của mỗi đoạn.</span></div>'
  :relation==='stance'?'<div class="field-grid section-actions"><div><button class="secondary" data-outline-focus="stance">Đổi quan điểm của cả bài</button><p class="instruction">Nếu hai thân bài đã nói đúng điều bạn muốn nói.</p></div><div><button class="secondary" data-outline-focus="body2_topicSentence">Giữ quan điểm, sửa Thân bài 2</button><p class="instruction">Nếu bạn vẫn muốn giữ lựa chọn ở đầu bài. Sửa đoạn rồi Check lại.</p></div></div>'
  :canContinueWriting&&relation==='passed'?'<div class="section-actions"><button type="button" class="primary" data-continue-writing>Viết mở bài →</button></div>':'';
 const needsCoverage=lesson6&&relation==='coverage';
 const missing=needsCoverage?Object.entries(lesson6CoverageGuidance).filter(([key])=>state.missingDimensions?.includes(key)):[];
 const message=needsCoverage?'Đã Check 2 thân · Cần bổ sung dàn ý.':relationMessages[relation];
 const recheck=needsCoverage?[1,2].filter(n=>state.recheckSections?.includes(bodyKey(n,'topic'))):[];
 const recheckActions=recheck.length?`<p class="instruction">Bài đã được Check bằng tiêu chí cũ. Bạn có thể giữ nguyên nội dung và Check lại thân bài liên quan.</p><div class="section-actions">${recheck.map(n=>`<button type="button" class="secondary" data-check="${bodyKey(n,'topic')}">Check lại Thân bài ${n}</button>`).join('')}</div>`:'';
 const guidance=missing.length?`<p class="instruction">Nếu ý còn thiếu, hãy bổ sung vào một trong hai thân bài.</p>
  <ul>${missing.map(([, [label, hint]])=>`<li><strong>${label}.</strong> ${hint}</li>`).join('')}</ul>
  <p class="instruction">Sau đó, bấm Check lại thân bài bạn vừa sửa.</p>`:'';
 return stance+bodies+`<section class="answer-card" id="relation"><p class="kicker">KẾT QUẢ CHUNG</p><h2 id="relation-title" tabindex="-1">Đối chiếu hai thân bài</h2><p role="status">${message}</p>${recheckActions}${guidance}${actions}</section>`;
}

export function outlineJourney(state){
 if(['lesson4','lesson8'].includes(state.activity))return [['prompt','Đề bài','?',false],...[1,2].map(n=>['body'+n,'Thân bài '+n,n,state.steps[bodyKey(n,'topic')]?.status==='passed']),['relation','Kết quả',3,state.activity==='lesson8'?state.completed===true:[1,2].every(n=>state.steps[bodyKey(n,'topic')]?.status==='passed')]]
  .map(([target,title,number,done])=>`<button class="nav-item ${done?'done':''}" data-target="${target}"><span>${done?'✓':number}</span><span>${title}</span></button>`).join('');
 return [['prompt','Đề bài','?',false],['position','Quan điểm',1,!!state.responses.stance],
  ...[1,2].map(n=>['body'+n,'Thân bài '+n,n+1,state.steps[bodyKey(n,'topic')]?.status==='passed']),
  ['relation','Đối chiếu',4,outlineRelation(state)==='passed']]
  .map(([target,title,number,done])=>`<button class="nav-item ${done?'done':''}" data-target="${target}"><span>${done?'✓':number}</span><span>${title}</span></button>`).join('');
}
