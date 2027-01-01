// Nhận definition public, responses và kết quả chấm của đúng học viên; dựng bài chỉ đọc.
// Giữ nguyên câu, lựa chọn, ô điền và xuống dòng. Không tự chấm hoặc suy đáp án đúng.
import {legacySentences} from '/izone-ai-team-pages/progress-log/releases/a1f24eaebb160776/progress-log/legacy-sentences.js';
import {answerOptionLabel} from '/izone-ai-team-pages/progress-log/releases/a1f24eaebb160776/progress-log/answer-option-label.js';
import {effectiveItemKind} from '/izone-ai-team-pages/progress-log/releases/a1f24eaebb160776/progress-log/item-kind.js';
import {studentInstructions} from '/izone-ai-team-pages/progress-log/releases/a1f24eaebb160776/progress-log/student-instructions.js';
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const verdicts={correct:'✓ Đúng',incorrect:'✕ Sai',partial:'Đúng một phần',pending:'Đang chờ chấm',manual_review:'Cần giảng viên kiểm tra',ungraded:'Chưa chấm đúng/sai',blank:'Để trống'};
function plain(value){
  if(value===null||value===undefined||value==='')return 'Chưa trả lời';
  if(typeof value==='object'&&!Array.isArray(value)){
    if('correct' in value&&'total' in value)return value.correct+'/'+value.total;
    return Object.entries(value).map(([key,v])=>key+': '+plain(v)).join('\n');
  }
  return String(value);
}
function selected(value,id){return Array.isArray(value)?value.includes(id):value===id;}
function referenceLabel(item,value){
  const option=item.options?.find(option=>option.id===value);
  if(option)return option.label;
  // Legacy survey references may contain published prose even on a choice item.
  const internalId=/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(String(value));
  return item.options?.length&&internalId?answerOptionLabel(item,value):plain(value);
}
export function reviewItems(detail,{studentView=false}={}){
  const responses=detail.responses||{};
  return (detail.definition?.blocks||[]).map(block=>{
    const articles=(block.items||[]).map((item,index)=>{
      const c={...(item.interactionConfig||{})},value=responses[item.itemVersionId];
      // Hai phiếu cũ lưu câu nội tuyến trong renderer vận hành thay vì definition.
      if(!c.sentenceLines&&legacySentences[item.itemVersionId])c.sentenceLines=legacySentences[item.itemVersionId];
      const applicable=!c.visibleWhenItemVersionId||selected(responses[c.visibleWhenItemVersionId],c.visibleWhenValue);
      const result=detail.gradingItems?.find(g=>g.itemVersionId===item.itemVersionId);
      const present=value!==undefined&&value!==null&&value!==''&&(!Array.isArray(value)||value.some(v=>String(v??'').trim()));
      const verdict=applicable?(result?.verdict||(present?'ungraded':detail.submissionId?'blank':'pending')):'not_applicable';
      const survey=effectiveItemKind(item,block)==='survey';
      const label=applicable?(survey?'Khảo sát · Không chấm đúng/sai':verdicts[verdict]||'Chưa có kết quả chấm'):'Không áp dụng cho lựa chọn của em';
      let answer='';
      if(!applicable)answer='<p class="reviewAnswer">Câu này không áp dụng; không được tính là sai hoặc thiếu bài.</p>';
      else if(item.layoutType==='keyword_selection'&&item.options?.length){
        answer='<p class="keyword-line readonly">'+item.options.map(o=>'<span class="keyword-word" aria-pressed="'+selected(value,o.id)+'">'+esc(o.label)+'</span>').join(' ')+'</p><p class="reviewAnswer">'+(present?'Các từ gạch chân là lựa chọn của em.':'Chưa chọn từ khóa')+'</p>';
      }else if(item.layoutType==='matching_pairs'){
        answer='<ol class="reviewAnswerList">'+c.matchingPrompts.map((left,i)=>'<li>'+esc(left)+' → <strong>'+esc(answerOptionLabel(item,value?.[i]))+'</strong></li>').join('')+'</ol>';
      }else if(item.options?.length){
        answer='<div class="reviewOptions" aria-label="Các phương án">'+item.options.map(o=>'<div class="reviewOption '+(selected(value,o.id)?'isSelected':'')+'"><span aria-hidden="true">'+(selected(value,o.id)?'✓':'○')+'</span><span>'+esc(o.label)+'</span>'+(selected(value,o.id)?'<b>Lựa chọn của em</b>':'')+'</div>').join('')+'</div>';
        const values=Array.isArray(value)?value:[value];
        answer+='<p class="reviewAnswer"><small>Câu trả lời của em</small><strong>'+esc(present?values.map(v=>answerOptionLabel(item,v)).join(' · '):'Chưa trả lời')+'</strong></p>';
      }else if(Array.isArray(c.sentenceLines)&&c.sentenceLines.length){
        let slot=0;
        answer=c.sentenceLines.map(line=>'<p class="reviewSentence">'+(line.title?'<b>'+esc(line.title)+' </b>':'')+line.parts.map((part,i)=>esc(part)+(i<line.parts.length-1?'<span class="reviewBlank">'+esc(Array.isArray(value)?plain(value[slot++]):'Chưa trả lời')+'</span>':'')).join('')+'</p>').join('');
      }else if(item.layoutType==='reasoning_chain_completion')answer='<p class="reviewSentence">'+esc(c.beforeText)+' → <span class="reviewBlank">'+esc(plain(value))+'</span> → '+esc(c.afterText)+'</p>';
      else if(item.layoutType==='numbered_short_texts'||Array.isArray(value)){
        const values=Array.isArray(value)?value:[];const count=Math.max(values.length,Number(c.responseCount)||0);
        answer='<ol class="reviewAnswerList">'+Array.from({length:count},(_,i)=>'<li><small>'+esc(c.responseLabels?.[i]||'Ô '+(i+1))+'</small><strong>'+esc(plain(values[i]))+'</strong></li>').join('')+'</ol>';
      }else answer='<p class="reviewAnswer"><small>Câu trả lời của em</small><strong>'+esc(plain(value))+'</strong></p>';
      const score=result&&Number.isFinite(result.scoreEarned)&&Number.isFinite(result.maxScore)&&result.maxScore>0?' · '+result.scoreEarned+'/'+result.maxScore+' điểm':'';
      if(!survey&&result?.slotResults)answer+='<ol class="reviewAnswerList">'+result.slotResults.map(slot=>'<li><small>'+esc(c.responseLabels?.[slot.slot]||'Ô '+(slot.slot+1))+'</small><strong>'+esc(verdicts[slot.verdict])+'</strong></li>').join('')+'</ol>';
      const released=studentView && detail.parts?.some(part=>part.blockId===block.blockId&&part.answerRelease==='released');
      if(released&&!survey&&applicable&&result?.expectedAnswer!=null){
        const keys=Array.isArray(result.expectedAnswer)?result.expectedAnswer:[result.expectedAnswer];
        answer+='<p class="reviewAnswer"><small>Đáp án</small><strong>'+esc(keys.map(v=>referenceLabel(item,v)).join(' · '))+'</strong></p>';
        if(result.explanation)answer+='<p class="reviewInstructions">'+esc(result.explanation)+'</p>';
      }
      if(survey&&applicable&&result){
        if(result.referenceSlots)answer+='<ol class="reviewAnswerList">'+result.referenceSlots.filter(slot=>slot.expectedAnswer.length).map(slot=>'<li><small>'+esc(c.responseLabels?.[slot.slot]||'Ô '+(slot.slot+1))+' · Đáp án tham khảo</small><strong>'+esc(slot.expectedAnswer.join(' / '))+'</strong></li>').join('')+'</ol>';
        else if(result.expectedAnswer!=null){const refs=Array.isArray(result.expectedAnswer)?result.expectedAnswer:[result.expectedAnswer];answer+='<p class="reviewAnswer"><small>Đáp án tham khảo</small><strong>'+esc(refs.map(value=>referenceLabel(item,value)).join(' / '))+'</strong></p>';}
        if(result.explanation&&(result.expectedAnswer!=null||result.referenceSlots?.some(slot=>slot.expectedAnswer.length)))answer+='<p class="reviewInstructions">Giải thích: '+esc(result.explanation)+'</p>';
      }
      return '<article data-review-item="'+esc(item.itemVersionId)+'"><div class="reviewQuestionTop"><span class="reviewQuestionNumber">'+esc(item.displayNumber??item.position??index+1)+'</span><div><small>CÂU '+esc(item.displayNumber??item.position??index+1)+(item.required?' · BẮT BUỘC':'')+'</small><h3>'+esc(item.prompt)+'</h3></div></div>'+((item.helpText||item.instructions)?'<p class="reviewInstructions">'+esc(item.helpText||item.instructions)+'</p>':'')+answer+'<p class="reviewVerdict '+esc(verdict)+'">'+esc(label+score)+'</p></article>';
    }).join('');
    const instructions=studentView?studentInstructions(block.instructions||''):block.instructions;
    return '<section class="studentAnswerReview"><div class="studentJourneyHeading"><div><span class="studentPortalEyebrow">'+(studentView?'':'CÂU TRẢ LỜI CỦA EM · ')+'PHẦN '+esc(block.checkpoint??'')+'</span><h2>'+esc(block.title||'Nội dung đã ghi')+'</h2></div></div>'+(instructions?'<p class="reviewInstructions">'+esc(instructions)+'</p>':'')+articles+'</section>';
  }).join('');
}
