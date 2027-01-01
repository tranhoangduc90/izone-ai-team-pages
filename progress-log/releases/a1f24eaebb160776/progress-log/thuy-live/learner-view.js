// Đầu vào là trạng thái thật của app chung. Chỉ sắp xếp các phần trong một trang;
// mở phần, lưu, nộp và quyền đáp án vẫn lấy từ máy chủ, không dùng kho dữ liệu demo.
import {patchReadingView} from '/izone-ai-team-pages/progress-log/releases/a1f24eaebb160776/shared/reading-view.mjs';
const ownerByRoot=new WeakMap(), liveParts=new WeakMap();
import {partScoreText,partScoreNote} from '/izone-ai-team-pages/progress-log/releases/a1f24eaebb160776/progress-log/part-score.js';
import {partFeedback} from '/izone-ai-team-pages/progress-log/releases/a1f24eaebb160776/progress-log/thuy-live/part-feedback.js';
import {studentInstructions} from '/izone-ai-team-pages/progress-log/releases/a1f24eaebb160776/progress-log/student-instructions.js';
function node(tag,text='',className='') {const e=document.createElement(tag);e.textContent=text;e.className=className;return e;}
export function renderThuyLearner({state,elements,releaseOnly=false,blocks,buildQuestions,canSubmit,releaseFor,onSubmit,onRetry,onRefresh,onJourney}) {
  const root=elements.questionList,expanded=state.thuyExpanded??=new Set();
  // Only a background release read may reuse unchanged, editable parts.
  const nextRoot=document.createElement('div'), previous=ownerByRoot.get(root);
  const scope=JSON.stringify([state.publicToken,state.assignment.assignmentId,state.assignment.formVersionId,
    state.assignment.definitionHash,state.assignment.class.id,state.assignment.sessionNumber,
    state.attempt?.attemptToken,state.attempt?.identity?.studentRef,state.selectedStudent?.studentRef,
    Boolean(state.thuyCompletionError),blocks.map(b=>b.blockId)]);
  const ids=blocks.map(b=>String(b.blockId));
  const refresh=releaseOnly&&state.attempt?.attemptToken&&canSubmit&&!state.submitting&&!state.submissionPayload
    &&!state.thuyReadOnly&&!state.statusDenied&&!state.dashboardDenied
    &&previous?.scope===scope&&previous.state===state&&previous.assignment===state.assignment
    &&previous.student===state.selectedStudent&&previous.attempt===state.attempt
    &&previous.responses===state.responses&&previous.expanded===expanded
    &&previous.blocks===blocks&&blocks.every(b=>b.blockId)&&new Set(ids).size===ids.length;
  const retained=new Set();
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
  nextRoot.append(progress);
  if(state.thuyCompletionError) {
    const error=node('div','','thuy-inline-error');error.setAttribute('role','alert');
    error.append(node('p',state.thuyCompletionError));const retry=node('button','Thử hoàn tất phiếu','button primary');retry.type='button';retry.addEventListener('click',onRetry);error.append(retry);nextRoot.append(error);
  }
  function openPart(block){
    for(const id of state.checkpointSubmissions.keys())expanded.delete(id);
    expanded.add(block.blockId);onRefresh();
    const opened=[...root.querySelectorAll('[data-part]')].find(item=>item.dataset.part===String(block.blockId));
    if(!opened)return;
    const title=opened.querySelector('h2');
    title.tabIndex=-1;
    title.focus({preventScroll:true});
    opened.scrollIntoView({block:'start',behavior:'instant'});
  }
  for(const [index,block] of blocks.entries()) {
    const submitted=state.thuyReadOnly||state.submissionPayload||state.checkpointSubmissions.has(block.blockId),release=releaseFor(block),open=!release||release.status==='open';
    const editable=expanded.has(block.blockId)&&!submitted&&open&&canSubmit&&!state.submitting&&
      !state.submissionPayload&&!state.statusDenied&&!state.dashboardDenied;
    const old=refresh&&editable&&[...root.children].find(e=>e.dataset.part===String(block.blockId));
    const saved=old&&liveParts.get(old);
    if(saved&&saved.block===block&&saved.index===index){
      const slot=document.createElement('section');
      slot.dataset.part=block.blockId;retained.add(old);nextRoot.append(slot);continue;
    }
    const part=node('section','','thuy-part');part.dataset.part=block.blockId;
    const head=node('div','','thuy-part-head'),copy=node('div');
    copy.append(node('small',`PHẦN ${index+1}`),node('h2',block.title));
    head.append(copy,node('span',submitted?'Đã nộp':open?'Đã mở':release?.status==='closed'?'Đã đóng':'Chưa mở',submitted?'badge green':open?'badge blue':'badge'));
    const outcome=state.submissionPayload?.result||state.checkpointSubmissions.get(block.blockId)?.result||savedResult;
    const grade=outcome?.parts?.find(p=>p.blockId===block.blockId);
    if(submitted && partScoreText(grade)){
      const score=node('strong',partScoreText(grade),'checkpoint-score');
      score.dataset.partScore=block.blockId;
      copy.append(score);
      if(partScoreNote(grade))copy.append(node('p',partScoreNote(grade),'muted'));
    }
    part.append(head);
    if(expanded.has(block.blockId)) {
      const body=node('div','','thuy-part-body'),instructions=studentInstructions(block.instructions||'');
      if(instructions)body.append(node('p',instructions,'help'));
      const feedback=submitted?partFeedback(block,grade||outcome,state.responses,state.assignment.definition):null;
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
      const start=node('button',submitted?(grade?.answerRelease==='released'&&grade.status==='scored'?(grade.reviewCounts?'Xem chữa bài · '+grade.reviewCounts.visible+'/'+grade.reviewCounts.total+' câu':'Xem chữa bài'):'Xem bài đã nộp'):canSubmit?'Tiếp tục làm':'Xem nháp đã giữ',submitted?'button':'button primary');start.type='button';
      if(!submitted&&!Object.keys(state.responses).some(id=>block.items.some(i=>i.itemVersionId===id)))start.textContent=canSubmit?'Bắt đầu làm':'Xem phần này';
      start.addEventListener('click',()=>openPart(block));part.append(start);
    } else part.append(node('p','Chờ giảng viên mở phần này.','muted'));
    if(editable)liveParts.set(part,{block,index});
    nextRoot.append(part);
  }
  if(retained.size===0||!refresh)root.replaceChildren(...nextRoot.childNodes);
  else patchReadingView(root,nextRoot,{
    nodeKey:n=>n?.dataset?.part?'part:'+n.dataset.part:'',
    boundary:(old,incoming)=>retained.has(old)&&old.dataset.part===incoming.dataset.part?'keep':'replace'
  });
  ownerByRoot.set(root,{scope,state,assignment:state.assignment,student:state.selectedStudent,
    attempt:state.attempt,responses:state.responses,expanded,blocks});
  elements.previousButton.hidden=elements.nextButton.hidden=elements.submitButton.hidden=true;
  elements.progressBar.style.width=`${blocks.length?count/blocks.length*100:0}%`;
}
