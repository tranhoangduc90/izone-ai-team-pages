// Đầu vào là trạng thái thật của app chung. Chỉ sắp xếp các phần trong một trang;
// mở phần, lưu, nộp và quyền đáp án vẫn lấy từ máy chủ, không dùng kho dữ liệu demo.
import {partFeedback} from '/izone-ai-team-pages/progress-log/releases/1a7f2eeffbec7cb3/progress-log/thuy-live/part-feedback.js';
import {studentInstructions} from '/izone-ai-team-pages/progress-log/releases/1a7f2eeffbec7cb3/progress-log/student-instructions.js';
function node(tag,text='',className='') {const e=document.createElement(tag);e.textContent=text;e.className=className;return e;}
export function renderThuyLearner({state,elements,blocks,buildQuestions,canSubmit,releaseFor,onSubmit,onRetry,onRefresh,onJourney}) {
  const root=elements.questionList,expanded=state.thuyExpanded??=new Set();
  root.replaceChildren();
  elements.checkpointLabel.textContent=`${state.assignment.class.name} · BUỔI ${state.assignment.sessionNumber}`;
  elements.checkpointTitle.textContent=state.assignment.definition.title;
  elements.checkpointInstructions.textContent=studentInstructions(state.assignment.definition.instructions||'');
  elements.checkpointInstructions.hidden=!elements.checkpointInstructions.textContent;
  const count=blocks.filter(b=>state.checkpointSubmissions.has(b.blockId)).length;
  const savedResult=state.thuyReadOnly?{items:(state.thuyReadOnly.gradingItems||[]).map(item=>({
    ...item,rawAnswer:state.responses[item.itemVersionId]??null
  }))}:null;
  const progress=node('div','','thuy-progress');
  progress.append(node('strong',state.thuyReadOnly?'Phiếu đã nộp · Chỉ đọc':`Đã nộp ${count}/${blocks.length} phần`),node('span',count||state.thuyReadOnly?'Đã nhận bài trong Progress Log':'Chưa nộp phần nào',count||state.thuyReadOnly?'badge green':'badge'));
  root.append(progress);
  if(state.thuyCompletionError) {
    const error=node('div','','thuy-inline-error');error.setAttribute('role','alert');
    error.append(node('p',state.thuyCompletionError));const retry=node('button','Thử hoàn tất phiếu','button primary');retry.type='button';retry.addEventListener('click',onRetry);error.append(retry);root.append(error);
  }
  function openPart(block){
    expanded.add(block.blockId);onRefresh();
    const opened=[...root.querySelectorAll('[data-part]')].find(item=>item.dataset.part===String(block.blockId));
    if(!opened)return;
    const title=opened.querySelector('h2');
    title.tabIndex=-1;
    title.focus({preventScroll:true});
    opened.scrollIntoView({block:'start',behavior:'instant'});
  }
  for(const [index,block] of blocks.entries()) {
    const submitted=state.thuyReadOnly||state.checkpointSubmissions.has(block.blockId),release=releaseFor(block),open=!release||release.status==='open';
    const part=node('section','','thuy-part');part.dataset.part=block.blockId;
    const head=node('div','','thuy-part-head'),copy=node('div');
    copy.append(node('small',`PHẦN ${index+1}`),node('h2',block.title));
    head.append(copy,node('span',submitted?'Đã nộp':open?'Đã mở':release?.status==='closed'?'Đã đóng':'Chưa mở',submitted?'badge green':open?'badge blue':'badge'));
    part.append(head);
    if(expanded.has(block.blockId)) {
      const body=node('div','','thuy-part-body'),instructions=studentInstructions(block.instructions||'');
      if(instructions)body.append(node('p',instructions,'help'));
      const feedback=submitted?partFeedback(block,state.submissionPayload?.result||state.checkpointSubmissions.get(block.blockId)?.result||savedResult):null;
      if(feedback)body.append(feedback);else body.append(...buildQuestions(block.items.filter(i=>i.layoutType!=='inline_option_text')));
      const locked=submitted||!open||!canSubmit||Boolean(state.submissionPayload)||state.submitting;
      for(const control of body.querySelectorAll('input,textarea,select,button.keyword-word'))control.disabled=locked;
      if(submitted){
        const receipt=node('div','','thuy-readonly');
        receipt.append(node('p',state.thuyReadOnly?'Bài làm chỉ đọc.':`Đã nhận ${count}/${blocks.length} phần · Phần này chỉ đọc.`));
        const remaining=blocks.filter(b=>!state.checkpointSubmissions.has(b.blockId));
        const next=remaining.find(b=>!releaseFor(b)||releaseFor(b).status==='open');
        if(state.submissionPayload&&onJourney){
          const journey=node('button','Xem hành trình','button');journey.type='button';
          journey.addEventListener('click',onJourney);receipt.append(journey);
        }else if(!state.thuyReadOnly&&canSubmit&&next){
          const go=node('button',remaining.length===1?'Mở phần còn lại':'Mở phần '+(blocks.indexOf(next)+1),'button primary');
          go.type='button';go.disabled=state.submitting;go.addEventListener('click',()=>openPart(next));receipt.append(go);
        }else if(!state.thuyReadOnly&&remaining.length){
          receipt.append(node('p',canSubmit?'Chưa có phần khác đang mở. Xem trạng thái từng phần bên dưới.':'Phiếu đã khóa nhận bài.'));
        }
        body.append(receipt);
      }
      else if(open&&canSubmit&&!state.submissionPayload) {
        const submit=node('button',state.submitting?'Đang nhận bài…':'Nộp phần này','button primary');submit.type='button';submit.dataset.thuySubmit='';submit.disabled=state.submitting;
        submit.addEventListener('click',()=>onSubmit(index));body.append(submit);
      } else body.append(node('p',!canSubmit?'Phiếu đã khóa nhận bài; nội dung đang làm được giữ lại.':'Giảng viên đã đóng phần này. Nháp của bạn được giữ.','thuy-readonly'));
      part.append(body);
      const collapse=node('button','Thu gọn','button text-button');collapse.type='button';collapse.addEventListener('click',()=>{expanded.delete(block.blockId);onRefresh();});part.append(collapse);
    } else if(submitted||open) {
      const start=node('button',submitted?'Xem bài đã nộp':canSubmit?'Tiếp tục làm':'Xem nháp đã giữ',submitted?'button':'button primary');start.type='button';
      if(!submitted&&!Object.keys(state.responses).some(id=>block.items.some(i=>i.itemVersionId===id)))start.textContent=canSubmit?'Bắt đầu làm':'Xem phần này';
      start.addEventListener('click',()=>openPart(block));part.append(start);
    } else part.append(node('p','Chờ giảng viên mở phần này.','muted'));
    root.append(part);
  }
  elements.previousButton.hidden=elements.nextButton.hidden=elements.submitButton.hidden=true;
  elements.progressBar.style.width=`${blocks.length?count/blocks.length*100:0}%`;
}
