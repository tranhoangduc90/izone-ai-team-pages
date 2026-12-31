import {policyFor,modeNames,graded} from '/izone-ai-team-pages/progress-log/releases/2183e7b01d85e3ff/progress-log/answer-policy.js';
import {createPolicyControls} from '/izone-ai-team-pages/progress-log/releases/2183e7b01d85e3ff/progress-log/answer-policy-editor.js';
/* Nhận lớp, phiếu nguồn và API của phiên giảng viên. Soạn đúng 8 dạng đang dùng,
 * lưu nháp ở máy chủ, đối chiếu khi xung đột, xem thử tách biệt rồi duyệt/phát hành.
 * Đáp án chỉ giữ trong bộ nhớ tab; lỗi mạng giữ phần đang soạn và không báo đã lưu. */
import {checkedImport, renderSelectionRules, removeOptionWarning, sameDraftContent, selectionSummary} from '/izone-ai-team-pages/progress-log/releases/2183e7b01d85e3ff/progress-log/selection-authoring.js';
import {createFormLibrary} from '/izone-ai-team-pages/progress-log/releases/2183e7b01d85e3ff/progress-log/teacher-form-library.js';
import {bindDialogDismiss} from '/izone-ai-team-pages/progress-log/releases/2183e7b01d85e3ff/progress-log/session-comments.js';
import {openWorksheetPreview} from '/izone-ai-team-pages/progress-log/releases/2183e7b01d85e3ff/progress-log/worksheet-preview.js';
import {importReviewCard,syncImportReviewCard,pendingImportReviews,reviewJumpLabel} from '/izone-ai-team-pages/progress-log/releases/2183e7b01d85e3ff/progress-log/docs-import-review.js';
import {createDocsBatchImporter} from '/izone-ai-team-pages/progress-log/releases/2183e7b01d85e3ff/progress-log/docs-batch-import.js';
import {PART_TYPES,PART_SKILLS,selectedLimit,preparePartItem,missingSkills} from '/izone-ai-team-pages/progress-log/releases/2183e7b01d85e3ff/progress-log/authoring-parts.js';
import {editorItemKind} from '/izone-ai-team-pages/progress-log/releases/2183e7b01d85e3ff/progress-log/item-kind.js';
import {canChangeQuestionKind,changeQuestionKind,incompleteAnswerRows} from '/izone-ai-team-pages/progress-log/releases/2183e7b01d85e3ff/progress-log/authoring-answers.js';
import {mountGapAuthoring,mountSlotAnswers} from '/izone-ai-team-pages/progress-log/releases/2183e7b01d85e3ff/progress-log/gap-authoring.js';
import {createAssignmentDialog} from '/izone-ai-team-pages/progress-log/releases/2183e7b01d85e3ff/progress-log/teacher-assignment-dialog.js';
import {authoringAction} from '/izone-ai-team-pages/progress-log/releases/2183e7b01d85e3ff/progress-log/authoring-action.js';
import {collectPublishIssues,focusAuthoringIssue,schemaFieldIssues,showAuthoringIssues} from '/izone-ai-team-pages/progress-log/releases/2183e7b01d85e3ff/progress-log/authoring-validation.js';
import {AI_IMPORT_EXAMPLE} from '/izone-ai-team-pages/progress-log/releases/2183e7b01d85e3ff/progress-log/ai-import-example.js';
export const EDITOR_TYPES=[['reflection','Câu trả lời mở'],['mcq','Chọn một phương án'],
  ['multi','Chọn nhiều đáp án'],['matching','Nối cặp'],['short_answer','Điền từ — đáp án chấp nhận'],
  ['dropdown','Dropdown Matching Headings'],['gapfill','Điền từ trong câu / chuỗi lập luận'],
  ['numbered_short_texts','Nhóm ô ngắn đánh số'],['speaking_checklist','Checklist Speaking'],
  ['conditional_explanation','Ô giải thích có điều kiện'],['self_reported_score','Số câu đúng tự khai']];

const uuid=()=>crypto.randomUUID();
const clone=value=>structuredClone(value);
function el(tag,text,attributes={}) {
  const node=document.createElement(tag);if(text!==undefined)node.textContent=text;
  Object.assign(node,attributes);return node;
}
function button(text,action,disabled=false) {
  const node=el('button',text,{type:'button',className:'button',disabled});
  node.addEventListener('click',action);return node;
}
const addButton=(text,action,disabled=false)=>authoringAction(button(text,action,disabled),'add');
const removeButton=(text,action,disabled=false,label)=>authoringAction(button(text,action,disabled),'remove',{iconOnly:text==='×',label});
export function editorType(item) {
  if(item.layoutType==='multiple_choice_cards')return 'multi';
  if(item.layoutType==='matching_pairs')return 'matching';
  if(item.interactionType==='short_text'&&item.layoutType==='plain_prompt')return 'short_answer';
  if(item.interactionType==='multi_choice_group'&&item.layoutType==='keyword_selection')return 'keyword_selection';
  if(item.layoutType==='matching_heading_dropdown')return 'dropdown';
  if(item.layoutType==='choice_cards')return 'mcq';
  if(item.layoutType==='speaking_issue_checklist')return 'speaking_checklist';
  if(['conditional_other_text','inline_option_text'].includes(item.layoutType))return 'conditional_explanation';
  if(item.layoutType==='score_fraction')return 'self_reported_score';
  if(item.layoutType==='reasoning_chain_completion'||item.interactionConfig.sentenceLines)return 'gapfill';
  if(item.layoutType==='numbered_short_texts')return 'numbered_short_texts';
  return item.interactionType==='long_text'&&item.layoutType==='plain_prompt'?'reflection':null;
}
export function newEditorItem(type,position=1) {
  if(!EDITOR_TYPES.some(([code])=>code===type))throw new Error('Dạng bài chưa được hỗ trợ.');
  const item={itemFamilyId:uuid(),itemVersionId:uuid(),position,prompt:'Câu hỏi mới',helpText:'',required:true,
    interactionType:'long_text',pedagogicalTypeCode:'reflection',layoutType:'plain_prompt',graderType:'none',
    maxScore:0,options:[],interactionConfig:{},skillCodes:[],evidenceSource:'student_self_report',releasePolicy:'inherit'};
  if(['mcq','dropdown','speaking_checklist','multi','matching'].includes(type))item.options=[{id:'A',label:'Phương án A'},{id:'B',label:'Phương án B'}];
  if(type==='multi')Object.assign(item,{interactionType:'multi_choice_group',layoutType:'multiple_choice_cards',graderType:'exact_option_set',maxScore:1,interactionConfig:{maxSelections:2}});
  if(type==='matching')Object.assign(item,{interactionType:'multi_choice_group',layoutType:'matching_pairs',graderType:'exact_sequence',maxScore:1,interactionConfig:{matchingPrompts:['Vế trái 1','Vế trái 2']}});
  if(type==='short_answer')Object.assign(item,{interactionType:'short_text',graderType:'accepted_text',maxScore:1});
  if(['mcq','dropdown'].includes(type))Object.assign(item,{interactionType:'single_choice',
    pedagogicalTypeCode:type==='mcq'?'multiple_choice':'matching_headings',layoutType:type==='mcq'?'choice_cards':'matching_heading_dropdown',graderType:'exact_option',maxScore:1});
  if(['gapfill','numbered_short_texts'].includes(type))Object.assign(item,{interactionType:'short_text',pedagogicalTypeCode:'sentence_completion',
    layoutType:'numbered_short_texts',interactionConfig:type==='gapfill'?{responseCount:2,sentenceLines:[{title:'',parts:['',' và ','.']}]}:{responseCount:2}});
  if(type==='speaking_checklist')Object.assign(item,{interactionType:'multi_choice_group',layoutType:'speaking_issue_checklist',pedagogicalTypeCode:'speaking_reflection',interactionConfig:{maxSelections:2}});
  if(type==='keyword_selection')Object.assign(item,{interactionType:'multi_choice_group',layoutType:'keyword_selection',
    pedagogicalTypeCode:'keyword_identification',options:[{id:'word-1',label:'Văn'},{id:'word-2',label:'bản'}],interactionConfig:{maxSelections:2},
    helpText:'Bấm vào từ cần gạch chân; bấm lại để bỏ chọn. Không tự chấm đúng/sai.'});
  if(type==='conditional_explanation')Object.assign(item,{interactionType:'short_text',layoutType:'conditional_other_text',required:false,
    interactionConfig:{requiredWhenVisible:true}});
  if(type==='self_reported_score')Object.assign(item,{interactionType:'number_score',layoutType:'score_fraction',pedagogicalTypeCode:'score_self_report',interactionConfig:{min:0,max:40,step:1}});
  return item;
}
export function newEditorPayload(title='Phiếu học tập mới') {
  const version=uuid();return {definition:{schemaVersion:'FormDefinitionV1',formVersionId:version,title,kind:'mixed',answerReleasePolicy:'hidden',
    blocks:[{blockId:uuid(),checkpoint:1,title:'Đầu buổi',instructions:'',items:[newEditorItem('reflection')]}]},
    gradingKey:{schemaVersion:'FormGradingKeyV1',formVersionId:version,graderVersion:1,items:{},groups:{}}};
}

export function createFormDraftEditor({host,apiRequest,readDelivered,onPublished=()=>{},onManagementChanged=()=>{},libraryEnabled=false}) {
  let classes=[],assignmentClasses=[],assignmentClassStatus='ready',assignments=[],draft=null,dirty=false,busy=false,backgroundBusy=false,generation=0,reviewMode=false,
    publishOperationId=null,conflict=null,importPreview=null,importText='',docsUrl='',importOpen=false,aiPopupOpen=false,importTargetBlockId=null,list=[];
  const lockedControls=new Map(),librarySaves=new Map(),publishedByDraft=new Map();let library,authoring=!libraryEnabled,autosaveTimer,saveFailed=false,docsBatch;
  let gapWidgets=[],thuyActionButtons,backgroundCompletion,queuedForeground=false,aiView=null,aiApplied=null;const previews=new Set();
  const skillErrors=new Set();
  let publishAttempted=false;
  function checkPublishFields({deferAnswers=false}={}){
    publishAttempted=true;
    const issues=collectPublishIssues(payload()).filter(issue=>!deferAnswers||issue.field!=='answer');if(!issues.length)return;
    showAuthoringIssues(editor,issues,{focus:true,getIssues:()=>collectPublishIssues(payload())});const error=Error('Cần bổ sung thông tin ở các trường được đánh dấu.');error.editorValidation=true;throw error;
  }
  function checkSkills({focus=true}={}) {
    const positions=missingSkills(draft.definition);if(!positions.length)return;
    for(const item of draft.definition.blocks.flatMap(b=>b.items))if(positions.includes(item.position)){
      skillErrors.add(item.itemVersionId);
      const card=editor.querySelector('[data-question="'+item.itemVersionId+'"]'),select=card?.querySelector('select[aria-label="Kỹ năng câu '+item.position+'"]'),error=card?.querySelector('.thuy-skill-error');
      select?.setAttribute('aria-invalid','true');if(error)error.hidden=false;
    }
    if(focus)requestAnimationFrame(()=>{const select=editor.querySelector('select[aria-invalid=true]');select?.focus({preventScroll:true});select?.scrollIntoView({block:'center'});});
    const error=Error('Chọn kỹ năng ở câu được đánh dấu.');error.editorValidation=true;throw error;
  }
  function removeItemKeys(id){for(const name of ['items','explanations','referenceAnswers','referenceAnswersBySlot','authoringState','savedExerciseKeys','importReviews','importSources','selectionSources'])delete draft.gradingKey[name]?.[id];}
  function checkAnswerRows(){const first=draft&&incompleteAnswerRows(draft.gradingKey)[0];if(!first)return;
    requestAnimationFrame(()=>{const input=editor.querySelector('[data-answer-row="'+first.rowId+'"]');input?.focus();input?.setAttribute('aria-invalid','true');const error=input?.parentElement.querySelector('.thuy-answer-error');if(error)error.hidden=false;});
    throw Error('Câu '+draft.definition.blocks.flatMap(b=>b.items).find(i=>i.itemVersionId===first.itemId)?.position+': hãy nhập đáp án hoặc bỏ ô đáp án còn trống.');
  }
  const status=el('p','Chọn lớp để soạn phiếu.',{role:'status'}),saveState=el('small','',{className:'thuy-editor-save-state'}),classSelect=el('select'),session=el('input',undefined,{type:'number',min:'1',max:'100',value:'1'}),
    sourceSelect=el('select'),draftList=el('div'),editor=el('div'),actions=el('div',undefined,{className:'editor-actions'});
  const reviewNotice=el('div',undefined,{className:'thuy-editor-review-notice',hidden:true});
  const reviewSummary=el('p',undefined,{role:'status'});
  const jumpToReview=button('',()=>focusDraftAnswer(reviewNotice.dataset.question,'importReview'));
  const moreReviews=el('details');moreReviews.hidden=true;
  const moreReviewLinks=el('div');moreReviews.append(el('summary','Xem các câu còn lại'),moreReviewLinks);
  let reviewLinksSignature='';
  function focusDraftAnswer(itemVersionId,field){
    const card=editor.querySelector('[data-question="'+CSS.escape(itemVersionId)+'"]');
    const review=card?.querySelector('[data-key-review]');
    const confirm=field==='importReview'&&review?.querySelector('[data-validation-field=importReview]:enabled');
    const target=confirm||card?.querySelector('[data-answer-control]:enabled, [data-answer-control] input:enabled')
      ||review||card?.querySelector('input:enabled, textarea:enabled, select:enabled')||card;
    if(!target)return;
    for(let parent=target.parentElement;parent&&parent!==editor;parent=parent.parentElement)
      if(parent.tagName==='DETAILS')parent.open=true;
    if(target===review||target===card)target.tabIndex=-1;
    focusAuthoringIssue(target);
  }
  reviewNotice.append(reviewSummary,jumpToReview,moreReviews);
  const assignmentDialog=createAssignmentDialog({request,getClasses:()=>assignmentClasses,getPreferredClass:()=>classSelect.value,
    readDelivered:readDelivered&& (async()=>{
      const current=await readDelivered(request);
      if(current!==assignments)throw Error('Danh sách đã thay đổi.');
      library?.setUsed(current);
      return current;
    }),
    getClassStatus:()=>assignmentClassStatus,onAssigned:value=>{onPublished(value);library?.setUsed(assignments);},
    onSourceUnavailable:()=>library?.refresh(),onAnswerIssue:(entry,answerIssue)=>library?.openDraftIssue(entry,answerIssue)});
  const notice=message=>{status.textContent=message;status.hidden=libraryEnabled&&!saveFailed&&/^(Đã lưu nháp · bản|Có thay đổi chưa lưu|Chọn lớp để soạn)/u.test(message);if(saveFailed&&libraryEnabled){status.append(' ',button('Thử lưu lại',()=>{clearTimeout(autosaveTimer);void run(save);}));}if(libraryEnabled){paintSaveState();paintReviewNotice();}};
  function paintSaveState(){saveState.textContent=!draft?'':busy?(backgroundBusy?'Đang lưu…':'Đang xử lý…'):saveFailed?'Lưu lỗi':draft.status==='published'?'Đã xuất bản':dirty||!draft.id?'Chưa lưu':'Đã lưu nháp';}
  function paintReviewNotice(){
    const pending=draft&&draft.status!=='published'?pendingImportReviews(draft.definition,draft.gradingKey):[];
    reviewNotice.hidden=pending.length===0;
    const additional=pending.slice(1),signature=JSON.stringify(additional.map(row=>[row.item.itemVersionId,reviewJumpLabel(row)]));
    if(signature!==reviewLinksSignature){
      reviewLinksSignature=signature;
      moreReviewLinks.replaceChildren(...additional.map(row=>button(reviewJumpLabel(row),()=>{
        moreReviews.open=false;focusDraftAnswer(row.item.itemVersionId,'importReview');
      })));
      moreReviews.hidden=!additional.length;
      if(moreReviews.hidden)moreReviews.open=false;
    }
    if(!pending.length){reviewSummary.textContent='';return;}
    const {item}=pending[0],saved=!reviewMode&&draft.id&&!dirty&&!saveFailed;
    const what=pending.some(({item})=>draft.gradingKey.importReviews[item.itemVersionId].selectionReview)?'quy tắc lựa chọn hoặc đáp án':'đáp án';
    const status=(saved?'Đã lưu nháp. ':'')+'Còn '+pending.length+' câu cần xác nhận '+what+' trước khi duyệt, xuất bản hoặc giao.';
    const label=reviewJumpLabel(pending[0]);
    if(reviewSummary.textContent!==status)reviewSummary.textContent=status;
    if(jumpToReview.textContent!==label)jumpToReview.textContent=label;
    reviewNotice.dataset.question=item.itemVersionId;
  }
  function field(parent,label,value,onChange,{kind='text',options=null,min,max,disabled=false}={}) {
    const wrap=el('label',undefined,{className:'field'});wrap.append(el('span',label));
    const input=options?el('select'):el(kind==='textarea'?'textarea':'input');
    if(options)for(const [id,name]of options)input.append(el('option',name,{value:id}));
    else if(kind!=='textarea')input.type=kind;
    if(kind==='checkbox')input.checked=Boolean(value);else input.value=value??'';
    if(min!==undefined)input.min=String(min);if(max!==undefined)input.max=String(max);
    input.disabled=disabled;input.setAttribute('aria-label',label);
    const validationField=label==='Tên bài tập'?'title':['Trình độ','Khóa'].includes(label)?'courseCode':label==='Nội dung câu hỏi'?'prompt':label==='Tổng số câu của bài trên lớp'?'config.max':/^Kỹ năng câu/u.test(label)?'skillCodes':/^Tên phần/u.test(label)?'blockTitle':null;
    if(validationField)input.dataset.validationField=validationField;
    input.addEventListener(options||kind==='checkbox'?'change':'input',()=>{onChange(kind==='checkbox'?input.checked:kind==='number'?Number(input.value):input.value);markDirty();});
    wrap.append(input);parent.append(wrap);return input;
  }
  function markDirty() {answerControls?.refresh();dirty=true;importPreview=null;notice(libraryEnabled?'Có thay đổi chưa lưu.':'Có thay đổi chưa lưu. Đáp án đang giữ trong phiên này.');
    for(const reviewCard of editor.querySelectorAll('[data-key-review]')){
      const id=reviewCard.closest('[data-question]')?.dataset.question;
      const item=draft?.definition.blocks.flatMap(block=>block.items).find(row=>row.itemVersionId===id);
      const review=draft?.gradingKey.importReviews?.[id];
      if(item&&review)syncImportReviewCard(reviewCard,review,{item,gradingKey:draft.gradingKey,readonly:reviewMode||draft.status==='published'});
    }
    if(draft?.scope==='izone')paintActions();
    const ids=new Set(draft?.definition.blocks.flatMap(b=>b.items).map(i=>i.itemVersionId)||[]);
    for(const name of ['importReviews','importSources','selectionSources'])if(draft?.gradingKey[name])for(const id of Object.keys(draft.gradingKey[name]))if(!ids.has(id))delete draft.gradingKey[name][id];
    if(libraryEnabled){clearTimeout(autosaveTimer);const current=generation;autosaveTimer=setTimeout(()=>{
      if(current!==generation||busy||!dirty||!draft||reviewMode||draft.status==='published')return;
      void run(()=>save({background:true}),{background:true});
    },1800);}
  }
  function canDiscard() {return !dirty||window.confirm('Bỏ thay đổi chưa lưu để mở bản khác?');}
  function lockControls() {
    if(busy&&backgroundBusy)return;
    for(const widget of gapWidgets)widget.setBusy?.(busy);
    // Giữ trạng thái khóa sẵn có của bản chỉ đọc; khi đang ghi, không cho gõ thêm bị response xóa mất.
    if(busy)for(const node of host.querySelectorAll('input,textarea,select,button')) {
      if(!lockedControls.has(node))lockedControls.set(node,node.disabled);node.disabled=true;
    }
    else {
      for(const [node,disabled]of lockedControls)if(node.isConnected)node.disabled=disabled;
      lockedControls.clear();session.disabled=Boolean(draft&&(reviewMode||draft.status==='published'));
    }
  }
  async function run(action,{background=false,reviewAction=''}={}) {
    if(busy){
      if(!libraryEnabled||!backgroundBusy||background||queuedForeground)return false;
      const waitingGeneration=generation,queued={generation};queuedForeground=queued;paintActions();await backgroundCompletion;if(queuedForeground===queued)queuedForeground=false;
      if(waitingGeneration!==generation||!draft)return false;
      return run(action,{reviewAction});
    }
    let releaseBackground;if(background)backgroundCompletion=new Promise(done=>{releaseBackground=done;});
    busy=true;backgroundBusy=background;paintActions();lockControls();const current=generation,requestedDefinition=draft&&JSON.stringify(draft.definition);
    try {await action(current);} catch(error) {if(current===generation){saveFailed=!error.editorValidation&&(background||action===save||error.editorSaveFailure)&&!conflict;notice(error.name==='AbortError'?'Thao tác quá lâu. Nội dung vẫn còn; hãy thử lại.':error.message);
      const issues=draft&&(!background||requestedDefinition===JSON.stringify(draft.definition))?schemaFieldIssues(error.issues,draft.definition):[];
      if(issues.length){
        const answerIssues=reviewAction?issues.filter(issue=>issue.itemVersionId&&['answer','importReview'].includes(issue.field)):[];
        if(answerIssues.length){
          const saved=!reviewMode&&draft.id&&!dirty&&!saveFailed?'Đã lưu nháp. ':'';
          notice(saved+reviewAction+' '+error.message);
        }
        showAuthoringIssues(editor,issues,{focus:!background,getIssues:()=>collectPublishIssues(payload()),onTarget(issue,target){
          if(answerIssues.includes(issue))status.append(document.createElement('br'),button(issue.message,()=>focusAuthoringIssue(target)));
        }});
      }
      else if(!background&&!error.editorValidation)requestAnimationFrame(()=>(editor.querySelector('.editor-conflict')||status).scrollIntoView({block:'center'}));}}
    finally {if(current===generation){busy=false;backgroundBusy=false;lockControls();paintActions();if(background&&dirty&&!conflict&&!saveFailed){clearTimeout(autosaveTimer);autosaveTimer=setTimeout(()=>void run(()=>save({background:true}),{background:true}),1800);}}releaseBackground?.();}
  }
  async function request(path,options={}) {
    const {timeoutMs=25000,...rest}=options,controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),timeoutMs);
    try{return await apiRequest(path,{...rest,signal:controller.signal});}finally{clearTimeout(timeout);}
  }
  function resequence() {draft.definition.blocks.flatMap(block=>block.items).forEach((item,index)=>{item.position=index+1;});}
  function move(values,index,delta) {
    const target=index+delta;if(target<0||target>=values.length)return;
    [values[index],values[target]]=[values[target],values[index]];resequence();
    const positions=new Map(draft.definition.blocks.flatMap(block=>block.items).map(item=>[item.itemVersionId,item.position]));
    if(draft.definition.blocks.flatMap(block=>block.items).some(item=>
      item.interactionConfig.visibleWhenItemVersionId&&positions.get(item.interactionConfig.visibleWhenItemVersionId)>=item.position)) {
      [values[index],values[target]]=[values[target],values[index]];resequence();
      notice('Ô giải thích phải đứng sau câu điều khiển. Hãy đổi quan hệ trước khi đổi thứ tự.');return;
    }
    markDirty();paint();
  }
  function adopt(value,{review=false}={}) {publishAttempted=false;saveFailed=false;skillErrors.clear();draft=clone(value);const publication=publishedByDraft.get(value.id);if(publication&&publication.revision===value.revision&&publication.contentHash===value.contentHash){draft.publication=publication;draft.status='published';}dirty=false;reviewMode=review;publishOperationId=null;conflict=null;importPreview=null;if(value.sessionNumber!=null)session.value=String(value.sessionNumber);if(value.classId)classSelect.value=String(value.classId);authoring=true;paint();}
  function payload() {return {definition:clone(draft.definition),gradingKey:clone(draft.gradingKey),...(['izone','personal'].includes(draft.scope)?{}:{sessionNumber:Number(session.value)})};}
  async function refreshList() {
    const classId=classSelect.value,current=generation;if(!classId)return;
    const [own,queue,publications]=await Promise.all([request('/teacher/form-drafts?classId='+classId),request('/teacher/form-drafts/review-queue?classId='+classId),...(libraryEnabled?[request('/teacher/form-publications')]:[Promise.resolve({publications:[]})])]);
    if(current!==generation||classId!==classSelect.value)return;
    publishedByDraft.clear();for(const row of publications.publications||[])if(row.draftId)publishedByDraft.set(row.draftId,row);library?.setPublications?.(publications.publications||[]);
    list=own.drafts||[];library?.setDrafts([...list,...(queue.drafts||[]).filter(d=>!list.some(v=>v.id===d.id)).map(d=>({...d,reviewMode:true}))]);draftList.replaceChildren();
    draftList.append(el('h3','Nháp của tôi'));
    for(const row of list)draftList.append(button(`${row.definition?.title||row.title||'Phiếu'} · buổi ${row.sessionNumber} · ${statusLabel(row.status)}`,()=>void run(async current=>{
      if(!canDiscard())return;const result=await request('/teacher/form-drafts/'+row.id);if(current===generation)adopt(result.draft);
    })));
    if(!list.length)draftList.append(el('p','Chưa có nháp của bạn ở lớp này.'));
    if(queue.drafts?.length){draftList.append(el('h3','Nháp đang chờ bạn duyệt'));for(const row of queue.drafts)draftList.append(button(`${row.definition?.title||'Phiếu'} · buổi ${row.sessionNumber}`,()=>void run(async current=>{
      if(!canDiscard())return;const result=await request('/teacher/form-drafts/'+row.id+'/review');if(current===generation)adopt(result.draft,{review:true});
    })));}
  }
  function statusLabel(value) {return {draft:'Đang soạn',pending_review:'Chờ duyệt',approved:'Đã duyệt',published:'Đã phát hành'}[value]||value;}
  async function updateDraft(id,revision,local,operationId){
    const path='/teacher/form-drafts/'+id;
    try{
      return await request(path,{method:'PUT',body:{...local,expectedRevision:revision,selectionVersion:1,...(operationId?{operationId}:{})}});
    }catch(error){
      if(error.status && error.status<500 && error.status!==409)throw error;
      // Đọc lại sau mất hồi đáp. Không gửi lại lệnh tạo đề và không ghi đè một revision khác.
      let readBack;
      try{readBack=(await request(path)).draft;}catch{throw error;}
      if(readBack?.id===id && readBack.revision===revision+1 && sameDraftContent(local,readBack))
        return {draft:readBack};
      if(readBack && readBack.revision!==revision)error.status=409;
      throw error;
    }
  }
  async function save(options={}) {
    if(!draft||reviewMode||draft.status==='published')return;
    if(draft.definition.answerPolicyVersion===2&&!draft.definition.courseCode){
      if(options.background){notice('Chọn trình độ để lưu bản nháp ba cấp.');return;}
      throw Error('Chọn trình độ 5.0–6.0 hoặc 6.0–7.0 để dùng thiết lập ba cấp.');
    }
    if(draft.scope==='izone'&&!draft.definition.courseCode){
      if(options.background)return;
      throw Error('Chọn khóa trước khi lưu nháp Kho chung.');
    }
    if(libraryEnabled)checkSkills({focus:!options?.background});
    const local=payload(),current=generation;
    try {
      let result;
      if(draft.id)result=await updateDraft(draft.id,draft.revision,local,options.operationId);
      else{
        // Khi mất phản hồi tạo nháp, gửi lại đúng gói cũ; phần gõ thêm được lưu sau bằng revision vừa nhận.
        pendingCreate??={...clone(local),...(['izone','personal'].includes(draft.scope)?{scope:draft.scope}:{classId:draft.classId}),operationId:uuid()};const operation=pendingCreate;
        result=await request('/teacher/form-drafts',{method:'POST',body:operation});if(current!==generation)return;
        if(JSON.stringify([operation.definition,operation.gradingKey,operation.sessionNumber])!==JSON.stringify([local.definition,local.gradingKey,local.sessionNumber]))
          result=await updateDraft(result.draft.id,result.draft.revision,local,options.operationId);
      }
      if(current!==generation)return;
      pendingCreate=null;
      if(options?.background){
        // Request cũ không thay cây câu hỏi/handler và không xóa nội dung gõ thêm khi đang lưu.
        const unchanged=JSON.stringify(local)===JSON.stringify(payload());
        for(const key of ['id','revision','status','contentHash','approvedRevision','classId','sessionNumber'])if(key in result.draft)draft[key]=result.draft[key];
        dirty=!unchanged;saveFailed=false;notice(unchanged?`Đã lưu nháp · bản ${result.draft.revision}.`:'Đã lưu bản trước; đang giữ nội dung vừa gõ để lưu tiếp.');
      }else{adopt(result.draft);notice(`Đã lưu nháp · bản ${result.draft.revision}.`);}
    } catch(error) {
      if(error.status===409&&draft.id&&current===generation){
        const result=await request('/teacher/form-drafts/'+draft.id);if(current!==generation)return;
        conflict=result.draft;paint();notice('Máy chủ đã có bản mới. Nội dung đang soạn vẫn được giữ bên dưới để đối chiếu.');
      } else {error.editorSaveFailure=true;throw error;}
      throw new Error('Chưa lưu được. Hãy đối chiếu và chọn bản cần dùng.');
    }
  }
  function paintActions() {
    if(libraryEnabled){if(draft)paintThuyActions();else actions.replaceChildren();paintReviewNotice();return;}
    actions.replaceChildren();if(!draft)return;
    const readonly=reviewMode||draft.status==='published';
    actions.append(button('Lưu nháp',()=>void run(save),busy||readonly));
    if(libraryEnabled&&!reviewMode)for(const [scope,label]of [['personal','Lưu vào Của tôi'],['izone','Đưa vào Kho IZONE']])actions.append(button(label,()=>void run(async()=>{
      if(dirty)await save();const key=draft.id+':'+draft.revision+':'+scope;if(!librarySaves.has(key))librarySaves.set(key,uuid());
      await request('/teacher/form-library',{method:'POST',body:{draftId:draft.id,expectedRevision:draft.revision,expectedHash:draft.contentHash,scope,operationId:librarySaves.get(key)}});
      notice('Đã lưu bản chụp vào '+(scope==='izone'?'Kho IZONE':'Của tôi')+'. Phiếu lớp không thay đổi.');
    }),busy||(scope==='izone'&&!['approved','published'].includes(draft.status))));
    if(!reviewMode)actions.append(button('Xem thử như học viên',()=>{
      const tab=window.open('about:blank','_blank');void run(async current=>{
        try {
          if(dirty)await save();
          const result=await request('/teacher/form-drafts/'+draft.id+'/preview-grant',{method:'POST',body:{expectedRevision:draft.revision}});
          if(current!==generation){tab?.close();return;}
          const url=new URL(window.location.pathname.endsWith('/teacher-thuy.html')?'./demo/thuy.html':'./demo/',window.location.href);url.hash=new URLSearchParams({grant:result.grant}).toString();
          if(tab){tab.opener=null;tab.location.replace(url.toString());}else window.location.assign(url.toString());
        }catch(error){tab?.close();throw error;}
      });
    },busy||(libraryEnabled&&!draft.definition.blocks.some(b=>b.items.length))));
    if(!readonly)actions.append(button('Gửi duyệt',()=>void run(async current=>{
      if(dirty)await save();const result=await request('/teacher/form-drafts/'+draft.id+'/request-review',{method:'POST',body:{expectedRevision:draft.revision}});
      if(current===generation){adopt(result.draft);notice('Đã gửi duyệt. Người có quyền của đúng khóa có thể mở trong danh sách chờ duyệt.');}
    }),busy));
    if(draft.status!=='published')actions.append(button('Duyệt bản này',()=>void run(async current=>{
      if(dirty)await save();
      if(!window.confirm(`Duyệt nội dung, đáp án và cách mở đáp án của “${draft.definition.title}” · buổi ${draft.sessionNumber}?`))return;
      const result=await request('/teacher/form-drafts/'+draft.id+'/approve',{method:'POST',body:{expectedRevision:draft.revision,expectedHash:draft.contentHash}});
      if(current===generation){adopt(result.draft,{review:reviewMode});notice('Đã duyệt đúng bản này. Sửa nội dung sẽ cần duyệt lại.');}
    }),busy));
    if(!reviewMode&&draft.status==='approved')actions.append(button('Phát hành phiếu cho lớp',()=>void run(async current=>{
      if(dirty)await save();if(draft.status!=='approved')throw new Error('Bản vừa sửa cần duyệt lại.');
      if(!publishOperationId&&!window.confirm(`Phát hành “${draft.definition.title}” cho ${classSelect.selectedOptions[0]?.textContent} · buổi ${draft.sessionNumber}?`))return;
      publishOperationId??=uuid();notice('Đang phát hành và kiểm lại phiếu…');
      const result=await request('/teacher/form-drafts/'+draft.id+'/publish',{method:'POST',body:{expectedRevision:draft.revision,operationId:publishOperationId}});
      if(current!==generation)return;
      draft.status='published';draft.publicToken=result.published.publicToken;dirty=false;paint();
      notice(`Đã phát hành và đối chiếu ${result.published.rosterCount} học viên. Phiếu đã khóa nội dung.`);
      onPublished({...result.published,classId:draft.classId,sessionNumber:draft.sessionNumber,title:draft.definition.title});
    }),busy));
    if(draft.status==='published'&&draft.publicToken) {
      const url=new URL(window.location.pathname.endsWith('/teacher-thuy.html')?'./thuy.html':'./',window.location.href);url.hash=new URLSearchParams({assignment:draft.publicToken}).toString();
      actions.append(el('a','Mở phiếu vừa phát hành',{href:url.toString(),target:'_blank',rel:'noopener'}));
    }
    if(libraryEnabled){
      const extra=el('details',undefined,{className:'thuy-editor-publish-tools'});extra.append(el('summary','Duyệt và lưu vào kho'));
      for(const control of [...actions.children])if(['Lưu vào Của tôi','Đưa vào Kho IZONE','Gửi duyệt','Duyệt bản này'].includes(control.textContent))extra.append(control);
      actions.append(extra);
      if(draft.status!=='published'&&draft.status!=='approved'){const publish=button('Xuất bản',()=>{extra.open=true;notice('Kiểm nội dung và chọn Duyệt bản này trước khi phát hành cho lớp.');},busy);publish.classList.add('primary');actions.append(publish);}
    }
  }
  function paintThuyActions(){
    const readonly=reviewMode||draft.status==='published';
    if(!thuyActionButtons){const preview=button('Xem trước',()=>{
      if(busy&&!backgroundBusy||queuedForeground||!draft)return;
      void run(async current=>{
        checkSkills();
        if(dirty||!draft.id)await save();
        if(current!==generation)return;
        const id=draft.id,revision=draft.revision;
        previews.add(openWorksheetPreview({title:draft.definition.title,policy:draft.definition.answerPolicyVersion,current:()=>current===generation&&draft?.id===id&&draft.revision===revision,
          prepare:async()=>{const reply=await request('/teacher/form-drafts/'+id+'/preview-grant',{method:'POST',body:{expectedRevision:revision}});return reply.grant;}}));
      });
    });
    const saveButton=button('Lưu nháp',()=>void run(save),busy||readonly);
    const submitReview=button('Gửi duyệt',()=>void run(async current=>{
      checkPublishFields({deferAnswers:true});checkSkills();
      if(dirty||!draft.id)await save();
      if(current!==generation)return;
      const result=await request('/teacher/form-drafts/'+draft.id+'/request-review',{method:'POST',body:{expectedRevision:draft.revision}});
      if(current===generation){adopt(result.draft);notice('Đã gửi bản này duyệt.');}
    },{reviewAction:'Chưa gửi duyệt.'}));
    const approve=button('Duyệt bản này',()=>void run(async current=>{
      if(!reviewMode){
        checkPublishFields({deferAnswers:true});checkSkills();
        if(dirty||!draft.id)await save();
        if(current!==generation)return;
      }
      const result=await request('/teacher/form-drafts/'+draft.id+'/approve',{method:'POST',body:{expectedRevision:draft.revision,expectedHash:draft.contentHash}});
      if(current!==generation)return;
      if(reviewMode){draft=null;authoring=false;paint();await library.refresh();notice('Đã duyệt bản này. Người soạn có thể xuất bản.');}
      else {adopt(result.draft);notice('Đã duyệt bản này. Bạn có thể xuất bản.');}
    },{reviewAction:'Chưa duyệt.'}));
    async function readyPersonal(current){
      checkPublishFields();checkAnswerRows();checkSkills();
      if(dirty||!draft.id)await save();
      return current===generation&&draft?.scope==='personal'&&!dirty;
    }
    const propose=button('Đề xuất vào Kho chung',()=>void run(async current=>{
      if(!await readyPersonal(current))return;
      library.offer(clone(draft));
    }));
    const assignPersonal=button('Giao bài',()=>void run(async current=>{
      if(!await readyPersonal(current))return;
      await library.assignPersonal(clone(draft));
    }));
    const publish=button(draft.scope==='personal'?'Lưu vào Kho cá nhân':'Xuất bản',()=>void run(async current=>{
      if(draft.scope==='personal'){
        if(!await readyPersonal(current))return;
        const {id,revision,contentHash}=draft;
        const reply=await request('/teacher/form-library',{method:'POST',body:{scope:'personal',draftId:id,expectedRevision:revision,expectedHash:contentHash,operationId:uuid()}});
        if(current!==generation)return;
        if(reply.entry?.sourceDraftId!==id||reply.entry.sourceRevision!==revision||reply.entry.contentHash!==contentHash)
          throw Error('Chưa xác nhận được bản đã lưu. Hãy kiểm tra Kho cá nhân.');
        notice('Đã lưu vào Kho cá nhân · bản '+revision+'. Bạn có thể giao bài cho lớp.');
        return;
      }
      checkPublishFields();checkAnswerRows();checkSkills();
      if(dirty||!draft.id)await save();
      if(current!==generation)return;
      if(draft.status!=='approved')throw Error('Bản này cần được duyệt trước khi giao.');
      publishOperationId??=uuid();
      const reply=await request('/teacher/form-drafts/'+draft.id+'/publish-library',{method:'POST',body:{expectedRevision:draft.revision,operationId:publishOperationId}});
      if(current!==generation)return;
      if(current!==generation)return;publishedByDraft.set(draft.id,reply.publication);draft.publication=reply.publication;draft.status='published';dirty=false;
      const targetScope=draft.scope==='izone'?'izone':'personal';
      const publishedId=reply.publication.libraryEntryId||draft.id;authoring=false;paint();library.showPersonal(publishedId,{scope:targetScope});
      notice('Đã xuất bản vào kho.');
      const reload=async()=>{await refreshList();const loaded=await library.refresh();if(loaded===false)throw Error('Danh sách kho chưa tải được.');if(current===generation&&!authoring)library.showPersonal(publishedId,{published:true,scope:targetScope});};
      try{await reload();}
      catch(error){if(current===generation&&!authoring)library.showPersonal(publishedId,{published:true,error:error.message,retry:reload,scope:targetScope});}
    },{reviewAction:'Chưa xuất bản.'}));publish.classList.add('primary');thuyActionButtons={preview,saveButton,submitReview,approve,publish,assignPersonal,propose};}
    const {preview,saveButton,submitReview,approve,publish,assignPersonal,propose}=thuyActionButtons;
    const blocked=busy&&!backgroundBusy||queuedForeground;
    const shared=draft.scope==='izone',course=draft.definition.courseCode;
    publish.textContent=draft.scope==='personal'?'Lưu vào Kho cá nhân':'Xuất bản';
    if(preview.parentElement!==actions||submitReview.isConnected!==shared||assignPersonal.isConnected!==(draft.scope==='personal'))
      actions.replaceChildren(preview,saveButton,...(shared?[submitReview,approve]:[]),publish,...(draft.scope==='personal'?[assignPersonal,propose]:[]));
    propose.disabled=assignPersonal.disabled=blocked||readonly;
    propose.title=assignPersonal.title=readonly?'Tạo bản riêng để chỉnh sửa.':blocked?'Đang lưu bài, vui lòng chờ.':'';
    const scored=draft.definition.blocks.some(block=>block.items.some(item=>item.maxScore>0||item.graderType!=='none'));
    const selfApprover=!reviewMode&&library.sharedAccess().selfApproveCourses.includes(course);
    const canApproveDraft=selfApprover&&!readonly&&(draft.status==='draft'||dirty);
    const canApprovePending=draft.status==='pending_review'&&!dirty&&(reviewMode||!scored||selfApprover);
    preview.disabled=blocked||reviewMode||shared&&!course||!draft.definition.blocks.some(b=>b.items.length);
    saveButton.hidden=shared&&reviewMode;
    saveButton.disabled=blocked||readonly||shared&&!course;
    submitReview.hidden=!shared||readonly||selfApprover||draft.status!=='draft'&&!dirty;
    submitReview.disabled=blocked||!course;
    approve.hidden=!shared||!(canApproveDraft||canApprovePending);
    approve.disabled=blocked||!course;
    publish.hidden=shared&&(reviewMode||draft.status!=='approved'||dirty);
    publish.disabled=blocked||readonly;
    actions.setAttribute('aria-busy',String(busy));
    paintSaveState();
    for(const control of [preview,saveButton,publish])control.title=readonly&&control!==preview?'Bản chỉ đọc; tạo bản riêng để chỉnh sửa.':busy?'Đang xử lý, vui lòng chờ.':'';
  }
  function paintItem(parent,item,block,readonly) {
    if(libraryEnabled){paintThuyItem(parent,item,block,readonly);return;}
    paintLegacyItem(parent,item,block,readonly);
  }
  function paintLegacyItem(parent,item,block,readonly) {
    const card=el('fieldset',undefined,{className:'editor-item',disabled:readonly});card.append(el('legend',`Câu ${item.position} · ${EDITOR_TYPES.find(([id])=>id===editorType(item))?.[1]||'Dạng không hỗ trợ'}`));
    const importReview=draft.gradingKey.importReviews?.[item.itemVersionId];if(importReview)card.append(importReviewCard(importReview,{item,gradingKey:draft.gradingKey,readonly,onChange:()=>{markDirty();paint();}}));
    card.dataset.question=item.itemVersionId;
    let refreshRules;
    if(libraryEnabled&&editorType(item)==='conditional_explanation'){
      card.append(el('p','Ô giải thích phụ thuộc vào phương án của câu cha.'));
      const change=button('Tách thành câu điền từ',()=>askQuestionTypeChange(item,'conditional_explanation',change),readonly);
      card.append(change);paintQuestionUndo(card,item,readonly);
    }else field(card,'Dạng bài',editorType(item),type=>{
      if(editorType(item)==='multi' && (item.interactionConfig.maxSelections||item.interactionConfig.exclusiveOptionId)
        && !window.confirm('Đổi dạng sẽ bỏ quy tắc chọn hiện tại. Bạn muốn đổi dạng câu này?')){paint();return;}
      const next=newEditorItem(type,item.position);next.itemVersionId=item.itemVersionId;next.itemFamilyId=item.itemFamilyId;next.prompt=item.prompt;next.helpText=item.helpText;
      for(const key of Object.keys(item))delete item[key];Object.assign(item,next);
      delete draft.gradingKey.items[item.itemVersionId];delete draft.gradingKey.referenceAnswers?.[item.itemVersionId];delete draft.gradingKey.explanations?.[item.itemVersionId];paint();
    },{options:EDITOR_TYPES});
    field(card,'Câu hỏi',item.prompt,value=>{item.prompt=value;},{kind:'textarea'});
    field(card,'Hướng dẫn',item.helpText,value=>{item.helpText=value;},{kind:'textarea'});
    field(card,'Số hiển thị',item.displayNumber||'',value=>{if(value)item.displayNumber=value;else delete item.displayNumber;});
    field(card,'Kỹ năng (cách nhau bằng dấu phẩy)',item.skillCodes.join(', '),value=>{item.skillCodes=value.split(',').map(v=>v.trim()).filter(Boolean);});
    if(editorType(item)!=='conditional_explanation')field(card,'Bắt buộc trả lời',item.required,value=>{item.required=value;},{kind:'checkbox'});
    field(card,'Khi nào mở đáp án',item.releasePolicy||'inherit',value=>{item.releasePolicy=value;},{options:[['inherit','Theo cả phiếu'],['hidden','Ẩn'],['immediate','Sau khi nộp'],['teacher_release','Giảng viên mở']]});
    if(editorType(item)==='keyword_selection'){
      field(card,'Văn bản để gạch chân (2–40 từ)',item.options.map(o=>o.label).join(' '),value=>{
        const words=value.trim().split(/\s+/u).filter(Boolean);item.options=words.map((label,index)=>({id:'word-'+(index+1),label}));
        item.interactionConfig.maxSelections=Math.max(1,Math.min(item.interactionConfig.maxSelections||2,10,words.length));
      },{kind:'textarea'});
      field(card,'Số từ được gạch chân tối đa',item.interactionConfig.maxSelections,value=>{item.interactionConfig.maxSelections=value;},{kind:'number',min:1,max:Math.min(10,item.options.length)});
      card.append(el('p','Học viên chọn từ ngay trên văn bản. Mỗi từ có vị trí riêng kể cả khi trùng chữ; không có đáp án đúng/sai mặc định.'));
    }else if(item.options.length){
      const options=el('div');card.append(options);options.append(el('h4','Phương án'));
      for(const option of item.options){const row=el('div',undefined,{className:'field-grid'});
        field(row,'Mã phương án',option.id,value=>{option.id=value;refreshRules?.();},{disabled:editorType(item)==='multi'});
        field(row,'Nội dung phương án',option.label,value=>{option.label=value;refreshRules?.();});
        row.append(addButton('Thêm ô giải thích cho phương án này',()=>{
          if(draft.definition.blocks.flatMap(value=>value.items).some(value=>value.interactionConfig.visibleWhenItemVersionId===item.itemVersionId
            &&value.interactionConfig.visibleWhenValue===option.id)){notice('Phương án này đã có ô giải thích.');return;}
          const child=newEditorItem('conditional_explanation');child.prompt='Giải thích thêm khi chọn '+option.label;
          child.interactionConfig.visibleWhenItemVersionId=item.itemVersionId;child.interactionConfig.visibleWhenValue=option.id;
          if(item.interactionType==='multi_choice_group'){child.interactionType='long_text';child.layoutType='inline_option_text';}
          block.items.splice(block.items.indexOf(item)+1,0,child);resequence();markDirty();paint();
        },readonly||draft.definition.blocks.flatMap(value=>value.items).length>=100));
        row.append(removeButton('Bỏ phương án',()=>{const warning=removeOptionWarning(item,option);if(warning){notice(warning);return;}
          if(draft.definition.blocks.some(b=>b.items.some(i=>i.interactionConfig.visibleWhenItemVersionId===item.itemVersionId&&i.interactionConfig.visibleWhenValue===option.id))){notice('Phương án có ô giải thích. Đổi quan hệ trước khi bỏ.');return;}
          item.options=item.options.filter(o=>o!==option);markDirty();paint();},readonly||item.options.length<=2));options.append(row);}
      options.append(addButton('Thêm phương án',()=>{item.options.push({id:uuid(),label:'Phương án mới'});markDirty();paint();},readonly||item.options.length>=40));
    }
    const config=item.interactionConfig,type=editorType(item);
    if(type==='reflection')field(card,'Gợi ý trả lời (học viên bấm để xem khi làm)',config.hintText||'',value=>{if(value.trim())config.hintText=value;else delete config.hintText;},{kind:'textarea'});
    if(type==='multi'){
      field(card,'Chế độ câu hỏi',item.graderType==='none'?'survey':'exercise',value=>{
        changeQuestionKind(item,draft.gradingKey,value,'multi');paint();
      },{options:[['exercise','Bài tập'],['survey','Khảo sát']]});
      if(item.graderType==='none')refreshRules=renderSelectionRules(card,item,field,readonly);
    }
    if(type==='multi'&&item.graderType!=='none'){
      field(card,'Số lựa chọn tối đa',config.maxSelections,value=>{config.maxSelections=value;},{kind:'number',min:1,max:Math.min(10,item.options.length)});
      card.append(el('p','Đánh dấu các đáp án đúng. Học viên sẽ dùng ô vuông để chọn nhiều.'));
      for(const option of item.options)field(card,'Đáp án đúng · '+option.id+' · '+option.label,draft.gradingKey.items[item.itemVersionId]?.expectedOptionIds.includes(option.id),checked=>{
        const ids=new Set(draft.gradingKey.items[item.itemVersionId]?.expectedOptionIds||[]);if(checked)ids.add(option.id);else ids.delete(option.id);
        if(ids.size)draft.gradingKey.items[item.itemVersionId]={graderType:'exact_option_set',expectedOptionIds:[...ids]};else delete draft.gradingKey.items[item.itemVersionId];
      },{kind:'checkbox'});
    }
    if(type==='matching'){
      field(card,'Các vế trái — mỗi dòng một vế',config.matchingPrompts.join('\n'),value=>{config.matchingPrompts=value.split('\n');delete draft.gradingKey.items[item.itemVersionId];},{kind:'textarea'});
      field(card,'Đáp án theo thứ tự vế trái — mỗi dòng một mã phương án',(draft.gradingKey.items[item.itemVersionId]?.expectedOptionIds||[]).join('\n'),value=>{
        if(value.trim())draft.gradingKey.items[item.itemVersionId]={graderType:'exact_sequence',expectedOptionIds:value.split('\n').map(v=>v.trim())};else delete draft.gradingKey.items[item.itemVersionId];
      },{kind:'textarea'});card.append(el('p','Mỗi vế trái ghép với một phương án phải; số vế trái và phải phải bằng nhau (2–10 cặp).'));
    }
    if(type==='short_answer')field(card,'Đáp án chấp nhận — mỗi dòng một cách viết',(draft.gradingKey.items[item.itemVersionId]?.accepted||[]).join('\n'),value=>{
      if(value.trim())draft.gradingKey.items[item.itemVersionId]={graderType:'accepted_text',accepted:value.split('\n').map(v=>v.trim()),normalization:{caseInsensitive:true,collapseWhitespace:true}};
      else delete draft.gradingKey.items[item.itemVersionId];
    },{kind:'textarea'});
    if(['mcq','dropdown'].includes(type)){
      field(card,'Chấm đáp án khách quan',item.graderType==='exact_option',value=>{item.graderType=value?'exact_option':'none';item.maxScore=value?1:0;if(!value)delete draft.gradingKey.items[item.itemVersionId];paint();},{kind:'checkbox'});
      if(item.graderType==='exact_option'){
        field(card,'Đáp án đúng',draft.gradingKey.items[item.itemVersionId]?.expectedOptionId||'',value=>{
          if(value)draft.gradingKey.items[item.itemVersionId]={graderType:'exact_option',expectedOptionId:value};else delete draft.gradingKey.items[item.itemVersionId];
        },{options:[['','Chưa chọn đáp án'],...item.options.map(option=>[option.id,option.id+' · '+option.label])]});
        field(card,'Điểm tối đa',item.maxScore,value=>{item.maxScore=value;},{kind:'number',min:1,max:100});
      }
    }
    if(type==='gapfill'){
      const chain=item.layoutType==='reasoning_chain_completion';
      field(card,'Bố cục điền từ',chain?'chain':'sentences',value=>{
        item.layoutType=value==='chain'?'reasoning_chain_completion':'numbered_short_texts';
        item.interactionConfig=value==='chain'?{beforeText:'Phần trước ô trống',afterText:'Phần sau ô trống'}:{responseCount:2,sentenceLines:[{title:'',parts:['',' và ','.']}]};paint();
      },{options:[['sentences','Các ô nằm trong câu'],['chain','Một ô trong chuỗi lập luận']]});
      if(chain){field(card,'Trước ô trống',config.beforeText,value=>{config.beforeText=value;},{kind:'textarea'});field(card,'Sau ô trống',config.afterText,value=>{config.afterText=value;},{kind:'textarea'});}
      else{
        card.append(el('p','Dùng [___] ở mỗi vị trí cần điền. Giữ nguyên chữ và dấu câu giữa các ô.'));
        for(const line of config.sentenceLines||[]){field(card,'Tiêu đề dòng',line.title||'',value=>{line.title=value;});field(card,'Câu có ô trống',line.parts.join('[___]'),value=>{
          line.parts=value.split('[___]');config.responseCount=config.sentenceLines.reduce((n,l)=>n+l.parts.length-1,0);
        },{kind:'textarea'});card.append(removeButton('Bỏ dòng',()=>{config.sentenceLines=config.sentenceLines.filter(l=>l!==line);config.responseCount=config.sentenceLines.reduce((n,l)=>n+l.parts.length-1,0);markDirty();paint();},readonly||config.sentenceLines.length<=1));}
        card.append(addButton('Thêm dòng điền từ',()=>{config.sentenceLines.push({title:'',parts:['','']});config.responseCount+=1;markDirty();paint();},readonly));
      }
    }
    if(type==='numbered_short_texts'){
      field(card,'Số ô trả lời',config.responseCount,value=>{config.responseCount=value;},{kind:'number',min:2,max:10});
      field(card,'Nhãn các ô (mỗi dòng một nhãn)',(config.responseLabels||[]).join('\n'),value=>{if(value)config.responseLabels=value.split('\n');else delete config.responseLabels;},{kind:'textarea'});
    }
    if(type==='speaking_checklist'){
      field(card,'Số lựa chọn tối đa',config.maxSelections,value=>{config.maxSelections=value;},{kind:'number',min:1,max:40});
      field(card,'Phương án không đi cùng phương án khác',config.exclusiveOptionId||'',value=>{if(value)config.exclusiveOptionId=value;else delete config.exclusiveOptionId;},{options:[['','Không có'],...item.options.map(o=>[o.id,o.label])]});
    }
    if(type==='conditional_explanation'){
      const parents=draft.definition.blocks.flatMap(b=>b.items).filter(i=>i.position<item.position&&['single_choice','multi_choice_group'].includes(i.interactionType));
      field(card,'Hiện khi trả lời câu',config.visibleWhenItemVersionId||'',value=>{config.visibleWhenItemVersionId=value;
        const selected=parents.find(i=>i.itemVersionId===value);item.interactionType=selected?.interactionType==='multi_choice_group'?'long_text':'short_text';item.layoutType=item.interactionType==='long_text'?'inline_option_text':'conditional_other_text';paint();
      },{options:[['','Chọn câu đứng trước'],...parents.map(i=>[i.itemVersionId,'Câu '+i.position+' · '+i.prompt.slice(0,60)])]});
      const chosen=parents.find(i=>i.itemVersionId===config.visibleWhenItemVersionId);
      field(card,'Phương án làm hiện ô',config.visibleWhenValue||'',value=>{config.visibleWhenValue=value;},{options:[['','Chọn phương án'],...(chosen?.options||[]).map(o=>[o.id,o.label])]});
    }
    if(type==='self_reported_score')for(const [key,label,min]of [['min','Số nhỏ nhất',0],['max','Tổng số câu',1],['step','Bước tăng',1]])field(card,label,config[key]??(key==='step'?1:0),value=>{config[key]=value;},{kind:'number',min,max:10000});
    if(item.graderType!=='none')field(card,'Giải thích đáp án (chỉ hiện khi mở đáp án)',draft.gradingKey.explanations?.[item.itemVersionId]||'',value=>{
      if(value.trim()){draft.gradingKey.explanations??={};draft.gradingKey.explanations[item.itemVersionId]=value;}
      else delete draft.gradingKey.explanations?.[item.itemVersionId];
    },{kind:'textarea'});
    field(card,'Đáp án tham khảo (không tự chấm; mỗi dòng một đáp án)',(draft.gradingKey.referenceAnswers?.[item.itemVersionId]||[]).join('\n'),value=>{
      if(value){draft.gradingKey.referenceAnswers??={};draft.gradingKey.referenceAnswers[item.itemVersionId]=value.split('\n');}
      else {delete draft.gradingKey.referenceAnswers?.[item.itemVersionId];if(draft.gradingKey.referenceAnswers&&!Object.keys(draft.gradingKey.referenceAnswers).length)delete draft.gradingKey.referenceAnswers;}
    },{kind:'textarea'});
    const itemIndex=block.items.indexOf(item);
    card.append(button('Đưa câu lên',()=>move(block.items,itemIndex,-1),readonly||itemIndex===0),
      button('Đưa câu xuống',()=>move(block.items,itemIndex,1),readonly||itemIndex===block.items.length-1));
    card.append(removeButton('Bỏ câu',()=>{
      if(draft.definition.blocks.flatMap(b=>b.items).some(i=>i.interactionConfig.visibleWhenItemVersionId===item.itemVersionId)){notice('Cần đổi hoặc bỏ ô phụ thuộc trước khi bỏ câu này.');return;}
      block.items=block.items.filter(i=>i!==item);removeItemKeys(item.itemVersionId);resequence();markDirty();paint();
    },readonly||block.items.length<=1));parent.append(card);
  }
  // Bản trình bày Thủy dùng chính draft/revision và các lệnh lưu/duyệt/phát ở trên.
  // Không chuyển qua mô hình demo, vì chuyển đổi có thể làm mất dạng câu hoặc ID nguồn cũ.
  const thuyNames={mcq:'Trắc nghiệm',multi:'Chọn nhiều đáp án',short_answer:'Điền từ',dropdown:'Danh sách xổ xuống',reflection:'Trả lời mở',matching:'Nối cặp',self_reported_score:'Ghi số câu đúng',keyword_selection:'Gạch chân từ khóa'};
  const questionUndo=new WeakMap();
  const questionPrivateFields=['items','referenceAnswers','referenceAnswersBySlot','savedExerciseKeys','authoringState','importReviews','selectionSources'];
  function questionSnapshot(item){
    const id=item.itemVersionId,key=draft.gradingKey;
    return {item:clone(item),entries:questionPrivateFields.map(field=>[field,clone(key[field]?.[id])])};
  }
  function updateQuestion(item,change,related=[]){
    const items=[item,...related];
    const previous=items.map(questionSnapshot);
    change();
    const undo={items,previous,after:''};
    questionUndo.set(item,undo);
    markDirty();paint();
    undo.after=JSON.stringify(items.map(questionSnapshot));
  }
  function paintQuestionUndo(host,item,readonly){
    if(readonly||!questionUndo.has(item))return;
    host.append(button('Hoàn tác đổi câu',()=>{
      const entry=questionUndo.get(item);
      if(JSON.stringify(entry.items.map(questionSnapshot))!==entry.after){notice('Câu đã được chỉnh sửa tiếp. Hãy kiểm nội dung trước khi đổi lại.');return;}
      for(const [index,previous]of entry.previous.entries()){
        const current=entry.items[index],id=current.itemVersionId;
        for(const key of Object.keys(current))delete current[key];
        Object.assign(current,previous.item);
        for(const [field,value]of previous.entries){
          if(value===undefined){delete draft.gradingKey[field]?.[id];continue;}
          draft.gradingKey[field]??={};
          draft.gradingKey[field][id]=value;
        }
      }
      questionUndo.delete(item);markDirty();paint();
    }));
  }
  function askQuestionTypeChange(item,type,opener){
    const targetTypes=type==='speaking_checklist'?['multi']:type==='keyword_selection'?['multi','short_answer']:
      type==='self_reported_score'?['short_answer','mcq']:['short_answer'];
    const dialog=el('dialog',undefined,{className:'thuy-management-dialog'});
    const head=el('header',undefined,{className:'thuy-management-head'});
    const heading=el('h2','Đổi dạng câu '+item.position,{id:'question-type-'+item.itemVersionId});
    head.append(heading);dialog.setAttribute('aria-labelledby',heading.id);
    const body=el('div',undefined,{className:'thuy-management-body'});
    const prompt=type==='keyword_selection'?[item.prompt,item.options.map(option=>option.label).join(' ')].join('\n'):item.prompt;
    const proposed=[...prompt.matchAll(/\.{3,}|…+/gu)];
    const checked=[];
    let target=targetTypes[0];
    if(targetTypes.length>1)field(body,'Dạng bài tập',target,value=>{target=value;list.hidden=target!=='short_answer';},
      {options:targetTypes.map(code=>[code,thuyNames[code]||code])});
    body.append(el('p',type==='conditional_explanation'
      ?'Xác nhận sẽ tách ô giải thích thành một câu độc lập. Hủy để giữ câu và phương án cha.'
      :'Nội dung được giữ. Hãy kiểm lại dạng câu, vị trí ô trống và đáp án trước khi duyệt.'));
    body.append(el('p',prompt));
    const list=el('fieldset');list.hidden=target!=='short_answer'||!proposed.length;
    list.append(el('legend','Xác nhận các vị trí tạo ô trống'));
    for(const [index,match]of proposed.entries()){
      const label=el('label'),control=el('input',undefined,{type:'checkbox'});
      checked.push(control);
      label.append(control,document.createTextNode(' Ô '+(index+1)+' · '+prompt.slice(Math.max(0,match.index-22),match.index+match[0].length+22)));
      list.append(label,el('br'));
    }
    body.append(list);
    const error=el('p');error.setAttribute('role','status');body.append(error);
    const actions=el('div',undefined,{className:'thuy-management-head'});
    actions.append(button('Hủy',()=>dialog.close()),button('Xác nhận đổi dạng',()=>{
      const slots=proposed.filter((_,index)=>checked[index].checked);
      if(target==='short_answer'&&slots.length>10){error.textContent='Mỗi câu nhận tối đa 10 ô trống.';return;}
      if(!draft.definition.blocks.some(block=>block.items.includes(item))){dialog.close();return;}
      const dependents=draft.definition.blocks.flatMap(block=>block.items).filter(child=>child.interactionConfig.visibleWhenItemVersionId===item.itemVersionId);
      if(dependents.length&&!(type==='speaking_checklist'&&target==='multi')){
        error.textContent='Hãy kiểm và xử lý ô giải thích phụ thuộc trước khi đổi dạng câu cha.';return;
      }
      const candidate=newEditorItem(target,item.position);
      Object.assign(candidate,{itemVersionId:item.itemVersionId,itemFamilyId:item.itemFamilyId,prompt,helpText:item.helpText,
        required:item.required,skillCodes:clone(item.skillCodes),releasePolicy:item.releasePolicy,kind:'exercise'});
      if(item.displayNumber)candidate.displayNumber=item.displayNumber;
      if(type==='speaking_checklist'&&target==='multi'){
        candidate.options=clone(item.options);
        candidate.interactionConfig.maxSelections=1;
        if(item.interactionConfig.exclusiveOptionId)candidate.interactionConfig.exclusiveOptionId=item.interactionConfig.exclusiveOptionId;
      }
      if(item.interactionConfig.hintText)candidate.interactionConfig.hintText=item.interactionConfig.hintText;
      if(target==='short_answer'&&slots.length){
        const parts=[];
        let start=0;
        for(const match of slots){parts.push(prompt.slice(start,match.index));start=match.index+match[0].length;}
        parts.push(prompt.slice(start));
        candidate.layoutType='numbered_short_texts';
        candidate.pedagogicalTypeCode='sentence_completion';
        candidate.graderType='accepted_text_sequence';
        candidate.maxScore=slots.length;
        Object.assign(candidate.interactionConfig,{responseCount:slots.length,blankIds:slots.map(uuid),sentenceLines:[{title:'',parts}]});
      }
      dialog.close();
      updateQuestion(item,()=>{
        const id=item.itemVersionId,key=draft.gradingKey;
        for(const name of Object.keys(item))delete item[name];
        Object.assign(item,candidate);
        delete key.items[id];
        delete key.savedExerciseKeys?.[id];
        delete key.authoringState?.[id];
        if(candidate.interactionConfig.blankIds){
          key.authoringState??={};
          key.authoringState[id]={sources:Object.fromEntries(candidate.interactionConfig.blankIds.map((blankId,index)=>[blankId,slots[index][0]]))};
          if(key.referenceAnswers?.[id]){
            key.referenceAnswersBySlot??={};
            key.referenceAnswersBySlot[id]=slots.map(()=>[]);
          }
        }
        if(key.importReviews?.[id])delete key.importReviews[id].reviewedContent;
        for(const child of dependents){
          if(child.layoutType==='inline_option_text'){
            child.layoutType='conditional_other_text';
            delete child.interactionConfig.showOnlyWhenSelected;
            if(key.importReviews?.[child.itemVersionId])delete key.importReviews[child.itemVersionId].reviewedContent;
          }
        }
      },dependents);
      editor.querySelector('[data-question="'+CSS.escape(item.itemVersionId)+'"] button')?.focus({preventScroll:true});
      notice('Đã đổi dạng câu '+item.position+'. Hãy kiểm và nhập đáp án chấm.');
    }));dialog.append(head,body,actions);document.body.append(dialog);
    bindDialogDismiss(dialog);
    dialog.addEventListener('close',()=>{dialog.remove();if(opener.isConnected)opener.focus({preventScroll:true});},{once:true});
    dialog.showModal();
  }
  function paintThuyItem(parent,item,block,readonly){
    if(!['mcq','multi','dropdown','reflection','short_answer','keyword_selection','self_reported_score','matching','speaking_checklist','gapfill','numbered_short_texts'].includes(editorType(item))){paintLegacyItem(parent,item,block,readonly);return;}
    const type=editorType(item),kind=editorItemKind(item,block),index=block.items.indexOf(item),card=el('fieldset',undefined,{className:'editor-item thuy-editor-question',disabled:readonly}),head=el('div',undefined,{className:'thuy-editor-question-head'}),title=el('h3',`Câu ${item.position}`);
    card.dataset.question=item.itemVersionId;card.dataset.kind=kind;
    title.append(el('small',thuyNames[type]||EDITOR_TYPES.find(([id])=>id===type)?.[1]||'Câu từ nguồn cũ'));head.append(title);
    const modes=el('div',undefined,{className:'thuy-question-mode'});modes.dataset.validationField='kind';modes.setAttribute('role','group');modes.setAttribute('aria-label','Chế độ câu '+item.position);modes.append(el('span','Chế độ câu hỏi',{className:'thuy-question-mode-label'}));
    const choices=el('div',undefined,{className:'thuy-mode-buttons'});
    if(type==='reflection'||canChangeQuestionKind(type)){
      for(const [value,label]of [['exercise','Bài tập'],['survey','Khảo sát']]){
        const choice=button(label,()=>{
          if(kind===value)return;
          if(type==='reflection'){askQuestionTypeChange(item,type,choice);return;}
          updateQuestion(item,()=>changeQuestionKind(item,draft.gradingKey,value,type));
          if(value==='exercise'&&!draft.gradingKey.items[item.itemVersionId])notice('Hãy kiểm và nhập đáp án chấm cho câu '+item.position+'.');
        },readonly);choice.setAttribute('aria-pressed',String(kind===value));choices.append(choice);
      }
    }else{
      choices.append(el('span',type==='keyword_selection'?'Dạng cũ · đã ngừng tạo':'Khảo sát'));
      const label=type==='speaking_checklist'?'Đổi sang Chọn nhiều':'Chọn dạng bài tập';
      const change=button(label,()=>askQuestionTypeChange(item,type,change),readonly);choices.append(change);
    }
    modes.append(choices);paintQuestionUndo(modes,item,readonly);
    const importReview=draft.gradingKey.importReviews?.[item.itemVersionId];if(importReview)card.append(importReviewCard(importReview,{item,gradingKey:draft.gradingKey,readonly,onChange:()=>{markDirty();paint();}}));
    const skill=field(head,'Kỹ năng câu '+item.position,item.skillCodes?.[0]||'',value=>{
      item.skillCodes=value?[value]:[];if(value){skillErrors.delete(item.itemVersionId);skill.removeAttribute('aria-invalid');skillError.hidden=true;}
    },{options:PART_SKILLS});
    const skillError=el('p','Chọn kỹ năng, hoặc chọn Chung nếu câu không thuộc kỹ năng riêng.',{className:'thuy-skill-error',id:'skill-error-'+item.itemVersionId,hidden:!skillErrors.has(item.itemVersionId)});
    skill.setAttribute('aria-describedby',skillError.id);if(!skillError.hidden)skill.setAttribute('aria-invalid','true');
    const moves=el('div',undefined,{className:'thuy-editor-question-moves'});
    moves.append(button('↑',()=>move(block.items,index,-1),readonly||index===0),button('↓',()=>move(block.items,index,1),readonly||index===block.items.length-1),removeButton('Bỏ',()=>{
      if(draft.definition.blocks.flatMap(b=>b.items).some(i=>i.interactionConfig.visibleWhenItemVersionId===item.itemVersionId)){notice('Cần bỏ hoặc đổi ô phụ thuộc trước.');return;}
      block.items.splice(index,1);removeItemKeys(item.itemVersionId);resequence();markDirty();paint();
    },readonly));for(const [i,b]of [...moves.children].entries())b.setAttribute('aria-label',(i===0?'Đưa câu lên ':i===1?'Đưa câu xuống ':'Bỏ câu ')+item.position);head.append(moves);card.append(head,skillError,modes);
    if(!readonly&&draft.definition.answerPolicyVersion===2&&draft.definition.blocks.length>1){
      const form=draft.definition;
      const dest=field(card,'Chuyển câu '+item.position+' sang phần',block.blockId,id=>{
        const to=form.blocks.find(b=>b.blockId===id);
        dest.value=block.blockId;
        if(!to||to===block)return;
        if(item.interactionConfig.visibleWhenItemVersionId||form.blocks.some(b=>b.items.some(q=>q.interactionConfig.visibleWhenItemVersionId===item.itemVersionId))){
          notice('Câu có liên kết với ô khác. Hãy gỡ liên kết trước khi chuyển.');return;
        }
        const before=policyFor(form,block,item),after=policyFor(form,to,item);
        if(!confirm('Chuyển câu '+item.position+' sang '+to.title+'?'+(graded(item)?'\nXem đáp án: '+modeNames[before]+' → '+modeNames[after]:'')))return;
        block.items.splice(index,1);to.items.push(item);resequence();markDirty();paint();
      },{options:form.blocks.map(b=>[b.blockId,b.title])});
    }
    const config=item.interactionConfig;
    const gap=type==='short_answer'||Boolean(config.sentenceLines);
    if(gap&&!readonly&&['short_answer','gapfill'].includes(type))item.kind??=kind;
    if(gap)gapWidgets.push(mountGapAuthoring(card,{item,key:draft.gradingKey,kind,readonly,onChange:markDirty,onError:notice}));
    else field(card,'Nội dung câu hỏi',item.prompt,value=>{item.prompt=value;},{kind:'textarea'});
    if(['mcq','multi','dropdown','speaking_checklist'].includes(type)){
      const objective=['exact_option','exact_option_set'].includes(item.graderType);
      const refreshRules=type==='multi'&&!objective?renderSelectionRules(card,item,field,readonly):null;
      const gradedSummary=type==='multi'&&objective?el('p',selectionSummary(item)):null;
      if(gradedSummary)card.append(gradedSummary);
      const answerLabel=el('p',objective?'Các lựa chọn · Đánh dấu đáp án đúng':'Các lựa chọn',{className:'thuy-editor-options-label'});answerLabel.dataset.validationField='answer';card.append(answerLabel);
      for(const [j,option]of item.options.entries()){
        const row=el('div',undefined,{className:'thuy-editor-option'}),single=['mcq','dropdown'].includes(type),checked=single?draft.gradingKey.items[item.itemVersionId]?.expectedOptionId===option.id:draft.gradingKey.items[item.itemVersionId]?.expectedOptionIds?.includes(option.id);
        if(objective){const input=el('input',undefined,{type:single?'radio':'checkbox',name:'key-'+item.itemVersionId,checked:Boolean(checked)});input.dataset.answerControl='true';input.setAttribute('aria-label','Đáp án đúng '+String.fromCharCode(65+j)+' câu '+item.position);input.addEventListener('change',()=>{
          if(single)draft.gradingKey.items[item.itemVersionId]={graderType:'exact_option',expectedOptionId:option.id};
          else{const selected=new Set(draft.gradingKey.items[item.itemVersionId]?.expectedOptionIds||[]);if(input.checked){
            const exclusive=config.exclusiveOptionId;
            if(exclusive===option.id)selected.clear();else if(exclusive)selected.delete(exclusive);
            selected.add(option.id);
          }else selected.delete(option.id);if(selected.size)draft.gradingKey.items[item.itemVersionId]={graderType:'exact_option_set',expectedOptionIds:[...selected]};else delete draft.gradingKey.items[item.itemVersionId];}
          selectedLimit(item,draft.gradingKey.items[item.itemVersionId],kind);if(gradedSummary)gradedSummary.textContent=selectionSummary(item);markDirty();
          if(config.exclusiveOptionId&&!single){
            const ids=draft.gradingKey.items[item.itemVersionId]?.expectedOptionIds||[];
            const controls=[...card.querySelectorAll('[data-answer-control]')];
            controls.forEach((control,index)=>{control.checked=ids.includes(item.options[index].id);});
          }
        });row.append(input);}else row.append(el('span',String.fromCharCode(65+j)));
        const text=el('input',undefined,{type:'text',value:option.label,placeholder:'Phương án '+(j+1)});text.className='thuy-option-content';text.dataset.option=option.id;text.setAttribute('aria-label','Lựa chọn '+String.fromCharCode(65+j)+' câu '+item.position);text.addEventListener('input',()=>{option.label=text.value;refreshRules?.();markDirty();});row.append(text,removeButton('×',()=>{
          if(draft.definition.blocks.flatMap(b=>b.items).some(i=>i.interactionConfig.visibleWhenItemVersionId===item.itemVersionId&&i.interactionConfig.visibleWhenValue===option.id)){notice('Phương án có ô giải thích. Đổi quan hệ trước khi bỏ.');return;}
          const warning=removeOptionWarning(item,option);if(warning){notice(warning);return;}
          item.options.splice(j,1);const key=draft.gradingKey.items[item.itemVersionId];if(key?.expectedOptionId===option.id)delete draft.gradingKey.items[item.itemVersionId];if(key?.expectedOptionIds){key.expectedOptionIds=key.expectedOptionIds.filter(id=>id!==option.id);if(!key.expectedOptionIds.length)delete draft.gradingKey.items[item.itemVersionId];}selectedLimit(item,draft.gradingKey.items[item.itemVersionId],kind);markDirty();paint();
        },readonly||item.options.length<=2,'Xóa phương án '+String.fromCharCode(65+j)+' câu '+item.position));card.append(row);
      }
      card.append(addButton('+ Thêm lựa chọn',()=>{item.options.push({id:uuid(),label:''});markDirty();paint();},readonly||item.options.length>=40));
    }else if(type==='reflection')field(card,'Gợi ý trả lời',config.hintText||'',value=>{if(value.trim())config.hintText=value;else delete config.hintText;},{kind:'textarea'});
    else if(type==='keyword_selection'){
      field(card,'Văn bản để gạch chân (2–40 từ)',item.options.map(o=>o.label).join(' '),value=>{item.options=value.trim().split(/\s+/u).filter(Boolean).map((label,i)=>({id:'word-'+(i+1),label}));},{kind:'textarea'});
      field(card,'Số từ được gạch chân tối đa',config.maxSelections||2,value=>{config.maxSelections=value;},{kind:'number',min:1,max:10});
    }else if(type==='self_reported_score')field(card,'Tổng số câu của bài trên lớp',config.max,value=>{config.max=value;},{kind:'number',min:1,max:10000});
    else if(type==='matching'){
      const key=draft.gradingKey,id=item.itemVersionId;
      const saved=key.savedExerciseKeys?.[id]?.expectedOptionIds;
      const expected=key.items[id]?.expectedOptionIds||(saved?.length===item.options.length&&saved.every(value=>item.options.some(option=>option.id===value))?saved:item.options.map(o=>o.id));
      const setPairs=ids=>{if(kind==='exercise')key.items[id]={graderType:'exact_sequence',expectedOptionIds:ids};};
      const keepPairOrder=ids=>{
        if(key.items[id])setPairs(ids);
        else if(kind==='survey'&&key.savedExerciseKeys?.[id])key.savedExerciseKeys[id].expectedOptionIds=ids;
      };
      if(kind==='exercise'&&!key.items[id])card.append(button('Xác nhận các cặp đúng',()=>{setPairs(expected);markDirty();paint();},readonly));
      config.matchingPrompts.forEach((prompt,j)=>{const option=item.options.find(o=>o.id===expected[j])||item.options[j],row=el('div',undefined,{className:'thuy-editor-pair'}),left=el('input',undefined,{value:prompt}),right=el('input',undefined,{value:option?.label||''});left.setAttribute('aria-label','Vế trái cặp '+(j+1)+' câu '+item.position);right.setAttribute('aria-label','Vế phải cặp '+(j+1)+' câu '+item.position);
        left.addEventListener('input',()=>{config.matchingPrompts[j]=left.value;markDirty();});right.addEventListener('input',()=>{option.label=right.value;markDirty();});
        row.append(left,el('span','→'),right,removeButton('×',()=>{
          if(draft.definition.blocks.flatMap(b=>b.items).some(child=>child.interactionConfig.visibleWhenItemVersionId===id&&child.interactionConfig.visibleWhenValue===option.id)){
            notice('Hãy đổi quan hệ của ô giải thích trước khi bỏ cặp này.');return;
          }
          config.matchingPrompts.splice(j,1);item.options=item.options.filter(o=>o.id!==option.id);
          keepPairOrder(expected.filter((_,i)=>i!==j));markDirty();paint();
        },readonly||config.matchingPrompts.length<=2,'Bỏ cặp '+(j+1)+' câu '+item.position));card.append(row);
      });card.append(addButton('+ Thêm cặp',()=>{const id=uuid();config.matchingPrompts.push('');item.options.push({id,label:''});keepPairOrder([...expected,id]);markDirty();paint();},readonly||config.matchingPrompts.length>=10));
    }else if(type==='numbered_short_texts'&&!gap)gapWidgets.push(mountSlotAnswers(card,{item,key:draft.gradingKey,kind,readonly,onChange:markDirty,onError:notice}));
    if(kind==='exercise'){
      const id=item.itemVersionId,key=draft.gradingKey,refs=key.referenceAnswers?.[id]||[];
      const slots=key.referenceAnswersBySlot?.[id]||[];
      if(refs.length||slots.some(values=>values.length)){
        const reference=el('details');reference.append(el('summary','Đáp án tham khảo đang giữ'));
        for(const value of refs)reference.append(el('p',value));
        for(const [index,values]of slots.entries())if(values.length)reference.append(el('p','Ô '+(index+1)+' · '+values.join(' / ')));
        card.append(reference);
      }
    }
    if(kind==='survey'&&!gap&&type!=='numbered_short_texts')field(card,'Đáp án tham khảo (tùy chọn)',(draft.gradingKey.referenceAnswers?.[item.itemVersionId]||[]).join('\n'),value=>{
      if(PART_TYPES.survey.some(([code])=>code===type))item.kind??=kind;
      draft.gradingKey.referenceAnswers??={};if(value.trim())draft.gradingKey.referenceAnswers[item.itemVersionId]=value.split('\n').map(s=>s.trim()).filter(Boolean);else delete draft.gradingKey.referenceAnswers[item.itemVersionId];
    },{kind:'textarea'});
    const details=el('details');details.append(el('summary','Giải thích đáp án'));const explanation=field(details,'',draft.gradingKey.explanations?.[item.itemVersionId]||'',value=>{draft.gradingKey.explanations??={};if(value.trim())draft.gradingKey.explanations[item.itemVersionId]=value;else delete draft.gradingKey.explanations[item.itemVersionId];},{kind:'textarea'});explanation.setAttribute('aria-label','Giải thích đáp án câu '+item.position);card.append(details);
    answerControls.select(card,block,item);
    parent.append(card);
  }
  let answerControls;
  function paintThuyEditor(){
    const readonly=reviewMode||draft.status==='published',shared=draft.scope==='izone';
    const course=draft.definition.courseCode;
    editorTitle.textContent=(reviewMode?'Duyệt bài tập':draft.id?'Sửa bài tập':'Tạo bài tập')+(shared?' · Kho chung'+(course?' · Khóa '+course:''):'');
    const info=el('section',undefined,{className:'thuy-editor-info'}),meta=el('div',undefined,{className:'thuy-editor-meta'});info.append(meta);
    answerControls=createPolicyControls(draft,readonly,markDirty,paint);
    answerControls.buttons(info);
    if(draft.definition.answerPolicyVersion!==2)info.append(el('p',draft.definition.answerReleasePolicy==='immediate'
      ?'Phần tự chấm hiện điểm và đáp án ngay sau khi nộp.'
      :'Phần tự chấm hiện điểm ngay sau khi nộp. Bạn có thể mở đáp án từng phần trong Theo dõi buổi học.',{className:'help'}));
    field(meta,'Tên bài tập',draft.definition.title,value=>{draft.definition.title=value;},{disabled:readonly});
    const courses=[['34','3.0–4.0'],['45','4.0–5.0'],['56','5.0–6.0'],['67','6.0–7.0']];
    const allowed=shared?(reviewMode?[course]:library.sharedAccess().createCourses):courses.map(([code])=>code);
    field(meta,shared?'Khóa':'Trình độ',course||'',value=>{
      if(draft.definition.answerPolicyVersion===2&&['34','45'].includes(value)){
        if(!confirm('Thiết lập ba cấp chỉ dành cho khóa 56 và 67. Chuyển về cách mở mặc định cũ và bỏ các thiết lập riêng trong bản nháp?')){paint();return;}
        delete draft.definition.answerPolicyVersion;draft.definition.answerReleasePolicy='hidden';
        for(const b of draft.definition.blocks){delete b.releasePolicy;for(const q of b.items)delete q.releasePolicy}
      }
      if(value)draft.definition.courseCode=value;else delete draft.definition.courseCode;
      if(['34','45'].includes(course)||['34','45'].includes(value))paint();
      if(shared){editorTitle.textContent=(draft.id?'Sửa bài tập':'Tạo bài tập')+' · Kho chung'+(value?' · Khóa '+value:'');}
    },{disabled:readonly||shared&&(draft.sharedLibraryEdit||allowed.length===1),options:[['','Chọn '+(shared?'khóa':'trình độ')],...courses.filter(([code])=>allowed.includes(code))]});
    if(shared&&!reviewMode&&draft.status==='pending_review'&&library.sharedAccess().configuredReviewCourses?.includes(course)===false
      &&draft.definition.blocks.some(block=>block.items.some(item=>item.maxScore>0||item.graderType!=='none')))
      info.append(el('p','Khóa này chưa có người được cấp quyền duyệt bài có điểm.'));
    const instructions=el('details');instructions.append(el('summary','Hướng dẫn toàn bài'));field(instructions,'Hướng dẫn',draft.definition.instructions||'',value=>{draft.definition.instructions=value;},{kind:'textarea',disabled:readonly});info.append(instructions);editor.append(info);
    const division=el('section',undefined,{className:'thuy-editor-division'});division.append(el('h2','Cấu trúc bài tập'));
    const undivided=button('Không chia phần',()=>{if(draft.definition.blocks.length===1)return;if(draft.definition.answerPolicyVersion===2){
      const form=draft.definition,first=form.blocks[0],changes=[];
      if(form.blocks.some(b=>b.kind!==first.kind||b.instructions?.trim()&&b!==first)){
        notice('Hãy giữ riêng các phần khác dạng hoặc có hướng dẫn riêng.');return;
      }
      for(const b of form.blocks)for(const item of b.items){
        if(graded(item)&&(!item.releasePolicy||item.releasePolicy==='inherit')&&policyFor(form,b,item)!==form.answerReleasePolicy)
          changes.push([item,policyFor(form,b,item)]);
      }
      if(!confirm('Gộp thành một phần và bỏ tên các phần? Nếu chia lại, bạn cần chuyển câu và đặt tên phần thủ công. Các câu chỉnh riêng vẫn giữ nguyên. Các câu dưới đây sẽ chuyển sang chỉnh riêng để giữ cách xem hiện tại.'+
        changes.map(([item,mode])=>'\nCâu '+item.position+' → '+modeNames[mode]).join('')))return;
      for(const [item,mode] of changes)item.releasePolicy=mode;
      first.items=form.blocks.flatMap(b=>b.items);delete first.releasePolicy;
      first.title='Bài tập';form.blocks=[first];resequence();markDirty();paint();return;
    }if(draft.definition.blocks.slice(1).some(b=>b.items.length)){notice('Chuyển các câu về phần đầu trước khi bỏ các phần còn lại.');return;}draft.definition.blocks=draft.definition.blocks.slice(0,1);draft.definition.blocks[0].title='Bài tập';markDirty();paint();},readonly);
    const divided=button('Chia phần',()=>{if(draft.definition.blocks.length>1)return;draft.definition.blocks[0].title='Ôn tập buổi trước';draft.definition.blocks.push({blockId:uuid(),kind:'exercise',checkpoint:2,title:'Bài học hôm nay',instructions:'',items:[]});markDirty();paint();},readonly);
    undivided.setAttribute('aria-pressed',String(draft.definition.blocks.length===1));divided.setAttribute('aria-pressed',String(draft.definition.blocks.length>1));division.append(undivided,divided);
    if(draft.definition.blocks.length>1){field(division,'Số phần',String(draft.definition.blocks.length),value=>{
      const count=Number(value);if(count<draft.definition.blocks.length&&draft.definition.blocks.slice(count).some(b=>b.items.length)){notice('Phần cần bỏ đang có câu hỏi. Chuyển câu sang phần khác trước.');paint();return;}
      while(draft.definition.blocks.length<count)draft.definition.blocks.push({blockId:uuid(),kind:'exercise',checkpoint:Math.min(3,draft.definition.blocks.length+1),title:'Phần '+(draft.definition.blocks.length+1),instructions:'',items:[]});draft.definition.blocks=draft.definition.blocks.slice(0,count);markDirty();paint();
    },{disabled:readonly,options:Array.from({length:9},(_,i)=>[String(i+2),String(i+2)])});}
    editor.append(division);
    for(const [index,block]of draft.definition.blocks.entries()){
      const section=el('section',undefined,{className:'thuy-editor-section'}),top=el('header',undefined,{className:'thuy-editor-section-head'}),ai=button('Nhập đề có sẵn bằng AI',()=>{importTargetBlockId=block.blockId;aiPopupOpen=true;paint();},readonly);section.dataset.block=block.blockId;section.dataset.validationField='items';ai.dataset.aiTargetBlock=block.blockId;top.append(el('h2',(draft.definition.blocks.length>1?'Phần '+(index+1)+' · ':'')+block.title),ai);section.append(top);
      if(draft.definition.blocks.length>1)field(section,'Tên phần '+(index+1),block.title,value=>{block.title=value;},{disabled:readonly});
      const add=el('div',undefined,{className:'thuy-editor-add'});for(const [type,label]of PART_TYPES.survey)add.append(addButton('+ '+label,()=>{const kind=['reflection','self_reported_score'].includes(type)?'survey':'exercise';block.items.push(preparePartItem(newEditorItem(type),kind));resequence();markDirty();paint();},readonly));section.append(add);
      if(draft.definition.blocks.length>1)answerControls.select(section,block);
      for(const item of block.items)paintThuyItem(section,item,block,readonly);if(!block.items.length)section.append(el('p','Chưa có câu hỏi.'));editor.append(section);
    }
    if(!readonly){paintImport();editor.lastElementChild.classList.add('thuy-import');if(aiPopupOpen)paintImport({aiOnly:true});}
  }
  function paint() {
    if(aiView&&(!draft||aiView.ownerDraft!==(draft.id||draft.definition.formVersionId)||aiView.ownerGeneration!==generation)){
      const old=aiView;aiView=null;inputScope=null;aiPopupOpen=false;aiText='';aiApplied=null;old.close();old.remove();
    }
    for(const widget of gapWidgets)widget.dispose();gapWidgets=[];
    editor.replaceChildren();paintActions();paintWorkspace();session.disabled=false;if(!draft)return;
    const readonly=reviewMode||draft.status==='published';session.disabled=readonly;
    if(!libraryEnabled&&draft.definition.answerPolicyVersion===2){
      editor.append(el('p','Bài dùng thiết lập đáp án ba cấp. Mở Quản lý bài tập trên giao diện mới để chỉnh sửa.'));
      for(const b of actions.querySelectorAll('button'))b.disabled=true;
      return;
    }
    if(!libraryEnabled)editor.append(el('h3',`${statusLabel(draft.status)} · bản ${draft.revision}${dirty?' · chưa lưu':''}`));
    if(conflict){const compare=el('section',undefined,{className:'editor-conflict'});
      const scopeLabel=conflict.scope==='personal'?'Kho cá nhân':conflict.scope==='izone'?'Kho chung':
        Number.isInteger(conflict.sessionNumber)&&conflict.sessionNumber>0?'Buổi '+conflict.sessionNumber:'';
      const updated=conflict.updatedAt?new Date(conflict.updatedAt):null;
      const when=updated&&Number.isFinite(updated.getTime())
        ?'Cập nhật '+updated.toLocaleString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh',dateStyle:'short',timeStyle:'short'})+' (giờ Việt Nam)':'';
      const version=['Bản máy chủ '+conflict.revision,scopeLabel,when].filter(Boolean).join(' · ');
      compare.append(el('h4','Đối chiếu bản mới trên máy chủ'),el('p',version),el('p','Tên trên máy chủ: '+conflict.definition.title));
      const details=el('details');details.append(el('summary','Xem nội dung bản mới'));
      for(const block of conflict.definition.blocks){details.append(el('h4',block.title));for(const item of block.items)details.append(el('p',`${item.position}. ${item.prompt} · ${item.options.map(o=>o.label).join(' / ')}`));}compare.append(details);
      compare.append(button('Dùng bản mới từ máy chủ',()=>{if(window.confirm('Bỏ phần đang soạn để dùng bản máy chủ?'))adopt(conflict);}),
        button('Giữ phần đang soạn và lưu trên bản mới',()=>void run(async()=>{
          if(!window.confirm('Dùng phần đang soạn thay cho bản máy chủ vừa đối chiếu?'))return;
          if(conflict.scope==='personal'){draft.scope=conflict.scope;draft.classId=null;draft.sessionNumber=null;}
          draft.revision=conflict.revision;conflict=null;dirty=true;await save();
        })));editor.append(compare);
    }
    if(libraryEnabled){paintThuyEditor();lockControls();return;}
    field(editor,'Tên phiếu',draft.definition.title,value=>{draft.definition.title=value;},{disabled:readonly});
    field(editor,'Mã khóa (theo các phiếu của lớp)',draft.definition.courseCode||'',value=>{if(value)draft.definition.courseCode=value.trim();else delete draft.definition.courseCode;},{disabled:readonly});
    field(editor,'Cấu trúc phiếu',draft.definition.kind,value=>{draft.definition.kind=value;},{disabled:readonly,options:[['mixed','Phiếu hỗn hợp'],['quiz','Phiếu câu hỏi'],['reflection','Phiếu nhìn lại bài học']]});
    editor.append(el('p','Điểm tự chấm hiện sau khi nộp từng phần.'));
    field(editor,'Mở đáp án của cả phiếu',draft.definition.answerReleasePolicy,value=>{draft.definition.answerReleasePolicy=value;},{disabled:readonly,options:[['hidden','Ẩn'],['immediate','Sau khi nộp'],['teacher_release','Giảng viên mở']]});
    field(editor,'Thời gian dự kiến (phút; để trống nếu không dùng)',draft.definition.estimatedMinutes||'',value=>{if(value)draft.definition.estimatedMinutes=value;else delete draft.definition.estimatedMinutes;},{kind:'number',min:1,max:120,disabled:readonly});
    const structure=el('div',undefined,{className:'editor-structure'}),outline=el('nav',undefined,{className:'editor-outline'}),sections=el('div',undefined,{className:'editor-sections'});
    outline.setAttribute('aria-label','Các phần của phiếu');outline.append(el('h4','Các phần của phiếu'));
    structure.append(outline,sections);editor.append(structure);
    for(const block of draft.definition.blocks){const section=el('section',undefined,{className:'editor-block'});
      outline.append(button(`Phần ${draft.definition.blocks.indexOf(block)+1} · ${block.title}`,()=>{
        section.scrollIntoView({behavior:'smooth',block:'start'});section.querySelector('input,select')?.focus({preventScroll:true});
      }));
      const blockIndex=draft.definition.blocks.indexOf(block);
      section.append(button('Đưa phần lên',()=>move(draft.definition.blocks,blockIndex,-1),readonly||blockIndex===0),
        button('Đưa phần xuống',()=>move(draft.definition.blocks,blockIndex,1),readonly||blockIndex===draft.definition.blocks.length-1),
        removeButton('Bỏ phần',()=>{
          if(libraryEnabled&&block.items.length){notice('Phần này đang có câu hỏi. Chuyển các câu sang phần khác trước khi bỏ phần.');return;}
          const ids=new Set(block.items.map(item=>item.itemVersionId));
          if(draft.definition.blocks.filter(value=>value!==block).flatMap(value=>value.items).some(item=>ids.has(item.interactionConfig.visibleWhenItemVersionId))) {
            notice('Cần đổi ô phụ thuộc ở phần khác trước khi bỏ phần này.');return;
          }
          for(const id of ids)removeItemKeys(id);
          draft.definition.blocks=draft.definition.blocks.filter(value=>value!==block);resequence();markDirty();paint();
        },readonly||draft.definition.blocks.length<=1));
      field(section,'Tên phần',block.title,value=>{block.title=value;},{disabled:readonly});field(section,'Hướng dẫn phần',block.instructions,value=>{block.instructions=value;},{kind:'textarea',disabled:readonly});
      field(section,'Chặng làm bài',block.checkpoint,value=>{block.checkpoint=Number(value);},{disabled:readonly,options:[['1','Đầu buổi'],['2','Trong buổi'],['3','Cuối buổi']]});
      for(const item of block.items)paintItem(section,item,block,readonly);
      const type=el('select');type.setAttribute('aria-label','Dạng câu mới');for(const [code,label]of EDITOR_TYPES)type.append(el('option',label,{value:code}));section.append(type,addButton('Thêm câu vào phần',()=>{
        block.items.push(newEditorItem(type.value));resequence();markDirty();paint();
      },readonly||draft.definition.blocks.flatMap(b=>b.items).length>=100));sections.append(section);
    }
    editor.append(addButton('Thêm phần',()=>{draft.definition.blocks.push({blockId:uuid(),checkpoint:3,title:'Phần mới',instructions:'',items:[newEditorItem('reflection')]});resequence();markDirty();paint();},readonly||draft.definition.blocks.length>=20));
    if(!readonly)paintImport();lockControls();
    if(publishAttempted)showAuthoringIssues(editor,collectPublishIssues(payload()),{getIssues:()=>collectPublishIssues(payload())});
  }
  let inputScope=null,csvScope=null,aiText='';
  const appliedSources=new Map();
  async function importFingerprint(text){
    const bytes=new TextEncoder().encode(text.trim().replaceAll('\r\n','\n'));
    const hash=await crypto.subtle.digest('SHA-256',bytes);
    return Array.from(new Uint8Array(hash),n=>n.toString(16).padStart(2,'0')).join('');
  }
  function scopeInput(mode){
    const key=[generation,draft.id||draft.definition.formVersionId,mode==='ai'?importTargetBlockId:'',mode].join('/');
    if(mode==='ai'){
      if(key!==inputScope){aiText='';inputScope=key;}
    }else if(key!==csvScope){importText='';importPreview=null;csvScope=key;}
    return key;
  }
  function compareSource(dialog,input,status,details,preview,next,added){
    return new Promise(resolve=>{
      const coverage=preview.coverage||{},missing=coverage.missing||[];
      const summary=el('strong'),list=el('div'),grid=el('div'),source=el('textarea',undefined,{value:input.value,readOnly:true,rows:12});
      source.setAttribute('aria-label','Đề gốc');
      grid.style.cssText='display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,260px),1fr));gap:12px';
      source.style.cssText='width:100%;max-height:22vh';
      grid.append(source,list);
      const toggle=button('Xem đề gốc',()=>{source.hidden=!source.hidden;toggle.textContent=source.hidden?'Xem đề gốc':'Ẩn đề gốc';});
      toggle.hidden=window.innerWidth>=640;source.hidden=!toggle.hidden;
      const excluded=new Set(),apply=button('',()=>finish(true)),back=button('Quay lại đề',()=>finish(false));
      const ack=el('input',undefined,{type:'checkbox'}),label=el('label');
      label.append(ack,document.createTextNode(' Tôi đã kiểm tra phần chưa chuyển và chủ động bỏ qua phần không cần.'));
      const remaining=preview.unmappedText?.trim();
      label.hidden=!(remaining||missing.length);
      const update=()=>{
        const keep=added.filter(q=>!excluded.has(q.itemVersionId));
        summary.textContent='Đã tách '+added.length+(coverage.total?'/'+coverage.total:'')+' câu · Chọn '+keep.length+' · '+keep.reduce((n,q)=>n+q.maxScore,0)+' điểm';
        apply.textContent='Thêm '+keep.length+' câu vào nháp';
        apply.disabled=!keep.length||(!label.hidden&&!ack.checked);
      };
      ack.onchange=update;
      const cancel=()=>finish(false);
      function finish(ok){
        dialog.removeEventListener('close',cancel);
        if(ok){
          for(const block of next.definition.blocks)block.items=block.items.filter(q=>!excluded.has(q.itemVersionId));
          for(const field of ['items','referenceAnswers','referenceAnswersBySlot','explanations','importReviews','selectionSources'])
            for(const id of excluded)if(next.gradingKey[field])delete next.gradingKey[field][id];
          for(let i=added.length-1;i>=0;i--)if(excluded.has(added[i].itemVersionId))added.splice(i,1);
        }
        input.hidden=false;details.replaceChildren();resolve(ok);
      }
      dialog.addEventListener('close',cancel,{once:true});
      for(const [i,q] of added.entries()){
        const id=q.itemVersionId,e=coverage.evidence?.[i],key=next.gradingKey,k=key.items[id];
        const card=el('fieldset'),keep=el('input',undefined,{type:'checkbox',checked:true}),legend=el('legend');
        keep.onchange=()=>{if(keep.checked)excluded.delete(id);else excluded.add(id);update();};
        legend.append(keep,button('Câu '+(e?.label||i+1)+' · '+q.maxScore+' điểm',()=>{
          if(e){source.hidden=false;toggle.textContent='Ẩn đề gốc';source.focus();source.setSelectionRange(e.start,e.end);}
        }));
        const prompt=el('textarea',undefined,{rows:2,value:q.prompt});
        prompt.setAttribute('aria-label','Nội dung câu '+(i+1));prompt.oninput=()=>{q.prompt=prompt.value;};
        const skill=el('select');skill.setAttribute('aria-label','Kỹ năng câu '+(i+1));
        for(const name of ['general','listening','reading','writing','speaking'])skill.append(el('option',name==='general'?'Chung':name[0].toUpperCase()+name.slice(1),{value:name}));
        skill.value=q.skillCodes?.[0]||'general';skill.onchange=()=>{q.skillCodes=[skill.value];};
        card.append(legend,prompt,skill);
        for(const o of q.options)card.append(el('p',o.id+'. '+o.label));
        const values=k?.acceptedBySlot||key.referenceAnswersBySlot?.[id]||[k?.accepted||k?.expectedOptionIds||key.referenceAnswers?.[id]||[k?.expectedOptionId].filter(Boolean)];
        card.append(el('p',(q.graderType==='none'?'Tham khảo · Không tính điểm':'Tự chấm')+' · '+(values.map(a=>a.join(' / ')).join(' • ')||'Chưa có đáp án')));
        if(k?.accepted||k?.acceptedBySlot){
          const slots=k.acceptedBySlot||[k.accepted];
          slots.forEach((answers,n)=>{
            const edit=el('input',undefined,{value:answers.join(' | ')});
            edit.setAttribute('aria-label','Đáp án câu '+(i+1)+' ô '+(n+1));
            edit.onchange=()=>{answers.splice(0,answers.length,...edit.value.split('|').map(v=>v.trim()).filter(Boolean));};
            card.append(edit);
          });
        }
        if(e?.key)card.append(el('small','Khóa cuối đề · '+e.key));
        list.append(card);
      }
      input.hidden=true;status.textContent='Đối chiếu câu, đáp án và điểm trước khi thêm. Có thể sửa tiếp trong nháp.';
      details.replaceChildren(summary,el('p',(preview.warnings||[]).join(' ')),label,apply,back,toggle,grid);
      if(remaining)details.append(el('h3','Phần cần đối chiếu'),el('pre',remaining));
      update();summary.scrollIntoView({block:'nearest'});
    });
  }
  function paintAiImport(){
    if(aiView?.open)return;
    const scope=scopeInput('ai');
    const dialog=el('dialog',undefined,{className:'thuy-management-dialog thuy-editor-ai'}),head=el('header',undefined,{className:'thuy-management-head'}),body=el('div',undefined,{className:'thuy-management-body'});
    const close=button('×',()=>dialog.close());close.setAttribute('aria-label','Đóng AI');head.append(el('h2','Nhập đề có sẵn bằng AI'),close);
    const input=el('textarea',undefined,{rows:12,value:aiText,placeholder:AI_IMPORT_EXAMPLE});input.setAttribute('aria-label','Nội dung câu hỏi có sẵn');
    const status=el('p','',{role:'status',className:'notice'}),details=el('div');let applied=false,running=false;
    const create=button('Nhập đề',()=>{
      if(running||applied)return;running=true;input.disabled=create.disabled=true;status.textContent=input.value.length>6000?'Nội dung dài: AI đang xử lý, có thể cần tới 4–5 phút kể cả một lần thử lại. Bạn có thể đóng cửa sổ để hủy nhận kết quả.':'AI đang tách câu hỏi từ đề của bạn; hệ thống tự thử lại một lần nếu gặp lỗi. Nội dung của bạn đang được giữ nguyên…';
      void run(async current=>{
        try{
          const raw=input.value;aiText=raw;if(!raw.trim()||raw.length>60000)throw Error('Dán từ 1 đến 60.000 ký tự để AI nhận dạng; nội dung dài hơn hãy chia thành các lượt nhỏ.');
          const targetId=importTargetBlockId;
          const fingerprint=await importFingerprint(raw);
          if(current!==generation||!dialog.open||aiView!==dialog)return;
          const last=appliedSources.get([draft.id,targetId,fingerprint].join('/'));
          if(last&&draft.definition.blocks.find(b=>b.blockId===targetId)?.items.some(q=>last.has(q.itemFamilyId)))
            throw Error('Nội dung này đã được thêm vào phần này. Kiểm các câu trong bộ soạn trước khi nhập tiếp.');
          if(dirty||!draft.id)await save();
          if(current!==generation||!dialog.open||aiView!==dialog||targetId!==importTargetBlockId)return;
          const before=draft,id=draft.id,revision=draft.revision,operationId=uuid();
          const part=before.definition.blocks.find(b=>b.blockId===targetId);
          if(!part)throw Error('Phần nhận không còn trong nháp.');
          const capacity=Math.min(40-part.items.length,100-before.definition.blocks.flatMap(b=>b.items).length);
          if(capacity<1)throw Error('Phần này đã đầy. Mỗi phần có tối đa 40 câu và mỗi phiếu có tối đa 100 câu.');
          const {preview}=await requestAiImport(id,raw,revision,operationId,targetId);
          if(current!==generation||!dialog.open||aiView!==dialog||targetId!==importTargetBlockId||draft!==before||draft.id!==id||draft.revision!==revision)return;
          const {next,added}=checkedImport(draft,preview,{targetId,operationId});
          if(!await compareSource(dialog,input,status,details,preview,next,added)){status.textContent='Chưa thêm câu nào.';return;}
          if(current!==generation||!dialog.open||aiView!==dialog||targetId!==importTargetBlockId||draft!==before||draft.revision!==revision)return;
          aiText='';input.value='';
          draft.definition=next.definition;draft.gradingKey=next.gradingKey;resequence();dirty=true;applied=true;
          appliedSources.set([id,targetId,fingerprint].join('/'),new Set(added.map(q=>q.itemFamilyId)));
          aiApplied={draftId:id,targetId,operationId};aiPopupOpen=false;paint();
          const pending=added.filter(item=>next.gradingKey.importReviews?.[item.itemVersionId]).length;
          status.textContent='Đã thêm '+added.length+' câu. Đang lưu nháp…';
          const warning=(preview.warnings||[]).join('\n'),remaining=preview.unmappedText?.trim();
          details.replaceChildren();
          for(const item of added)details.append(el('p','Câu '+item.position+' · '+selectionSummary(item)));
          if(warning)details.append(el('p',warning,{className:'notice error'}));
          if(remaining){details.append(el('h3','Nội dung nguồn chưa được chuyển'),el('pre',remaining));}
          await save({operationId});
          if(current!==generation||draft?.id!==id)return;
          const message='Đã thêm và lưu '+added.length+' câu trong phiếu.'+(pending?' Còn '+pending+' câu cần đối chiếu.':'')+
            (remaining?' Còn nội dung chưa chuyển. Hãy đối chiếu phần bên dưới.':'')+(warning?' Kiểm các cảnh báo ở từng câu trước khi giao.':'');
          status.textContent=message;notice(message);if(!remaining&&!warning&&!pending)dialog.close();
        }catch(error){status.textContent=(applied?'Các câu đã được giữ trong nháp. Chưa lưu được: ':'Chưa nhập được: ')+error.message;
          if(applied&&!conflict){
            const token=aiApplied;
            const retry=button('Thử lưu nháp',()=>void run(async()=>{
              if(token!==aiApplied||token.draftId!==draft?.id||conflict)throw Error('Mở đúng nháp và kiểm tra phiên bản trước khi lưu.');
              if(dirty)await save({operationId:token.operationId});
              status.textContent='Đã lưu các câu vừa tạo. Bạn có thể đóng để kiểm nội dung.';retry.remove();
            }));details.append(retry);
          }
          throw error;
        }
      }).finally(()=>{running=false;input.disabled=false;create.disabled=applied;
        if(!dialog.open&&!aiView&&scope===inputScope&&document.activeElement===document.body)editor.querySelector('[data-ai-target-block="'+importTargetBlockId+'"]')?.focus({preventScroll:true});});
    });
    create.classList.add('primary');input.addEventListener('input',()=>{aiText=input.value;});
    const part=draft.definition.blocks.find(b=>b.blockId===importTargetBlockId);
    const free=Math.min(100-draft.definition.blocks.flatMap(b=>b.items).length,40-(part?.items.length||0));
    const example=el('details');
    example.append(el('summary','Xem ví dụ đề có sẵn'),
      el('pre','A dolphin is a ___.\nA. mammal\nB. bird\nC. reptile\nĐáp án: A'),
      el('p','Nếu bạn chỉ có chủ đề như “Tạo 5 câu hỏi về động vật”, hãy chọn Thêm câu để tự soạn.'));
    body.append(el('p','Dán nguyên văn câu hỏi, phương án và quy tắc chọn nếu có. Ghi đáp án dưới từng câu hoặc đánh số ở cuối đề. Câu viết mở ghi “Đáp án tham khảo”. AI chỉ tách đề có sẵn, không soạn câu mới hay đoán đáp án.'),
      example,el('small','Phần này còn chỗ cho '+free+' câu.'),input,create,status,details);
    dialog.append(head,body);document.body.append(dialog);aiView=dialog;dialog.ownerDraft=draft.id||draft.definition.formVersionId;dialog.ownerGeneration=generation;bindDialogDismiss(dialog);
    dialog.addEventListener('close',()=>{
      dialog.remove();
      if(aiView!==dialog)return;
      if(scope===inputScope)aiText=applied?'':input.value;
      aiPopupOpen=false;aiView=null;
      const target=importTargetBlockId;
      requestAnimationFrame(()=>{if(!aiView&&scope===inputScope)editor.querySelector('[data-ai-target-block="'+target+'"]')?.focus({preventScroll:true});});
    },{once:true});dialog.showModal();
  }
  async function requestAiImport(id,text,revision,operationId,targetBlockId){
    try{return await request('/teacher/form-drafts/'+id+'/ai-import-preview',{method:'POST',body:{text,expectedRevision:revision,operationId,selectionVersion:1,...(targetBlockId?{targetBlockId}:{})},timeoutMs:300000});}
    catch(error){
      if(error.name==='AbortError'||error.name==='TimeoutError')throw Error('Đã hết thời gian chờ AI. Nội dung nguồn và nháp được giữ nguyên; bạn có thể thử lại hoặc chia nội dung thành lượt nhỏ.');
      if(error.name==='TypeError')throw Error('Không kết nối được máy chủ. Nội dung nguồn và nháp được giữ nguyên; hãy kiểm tra kết nối mạng rồi bấm Tạo bài để thử lại.');
      throw error;
    }
  }
  function paintImport({aiOnly=false}={}) {
    if(aiOnly){paintAiImport();return;}
    scopeInput('csv');
    const section=el('details',undefined,{open:importOpen});section.append(el('summary','Nhập câu hỏi từ CSV / văn bản chia cột'));
    if(!aiOnly)section.addEventListener('toggle',()=>{importOpen=section.open;});
    section.append(el('p',aiOnly?'Dán nguyên câu hỏi và đáp án đã có. AI chỉ nhận dạng cấu trúc; bạn kiểm và chọn thêm vào phần đang soạn.':'Các cột: type, prompt, checkpoint, block_title, options, answer, required, config, display_number, skill, alias, depends_on, when, graded. Nhập chưa phát hành phiếu.'));
    section.append(button('Nhập file tổng hợp / nhiều Docs',()=>void run(async()=>{
      if(dirty)await save();if(!draft||reviewMode||draft.status==='published')return;
      aiPopupOpen=false;for(const popup of editor.querySelectorAll('dialog.thuy-editor-ai'))popup.close();
      const getContext=()=>draft&&!reviewMode&&draft.status!=='published'?{draftId:draft.id,revision:draft.revision,contextKey:generation+':'+draft.id,
        targetBlockId:importTargetBlockId,blocks:draft.definition.blocks.map(b=>({blockId:b.blockId,title:b.title}))}:null;
      docsBatch??=createDocsBatchImporter({apiRequest:request,getContext,
        refreshDraft:async()=>{if(dirty)throw Error('Bản đang gõ có thay đổi chưa lưu. Lưu hoặc đối chiếu nháp trước khi xem đề xuất nhập.');
          const before=getContext();if(!before)throw Error('Ngữ cảnh soạn nháp đã đổi.');const value=await request('/teacher/form-drafts/'+before.draftId);
          if(getContext()?.contextKey!==before.contextKey)throw Error('Đã chuyển nháp; không áp dụng phản hồi cũ.');
          if(dirty)throw Error('Giữ bản đang gõ; đối chiếu trước khi tải nháp mới.');adopt(value.draft);return getContext();},
        onApplied:(reply,context)=>{if(getContext()?.contextKey!==context.contextKey)return;
          if(dirty){notice('Lô nhập đã được lưu trên máy chủ. Giữ bản đang gõ; hãy đối chiếu phiên bản mới trước khi lưu tiếp.');return;}
          adopt(reply.draft);void refreshList();const r=reply.receipt;
          notice(`${reply.replayed?'Đã đối chiếu lần thêm trước':'Đã thêm'} ${r.appliedQuestions} câu vào nháp; ${r.excludedByTeacher} câu được loại bởi giảng viên. `+
            `${r.keyProblems} cảnh báo key theo câu và ${r.sourceKeyWarnings||0} cảnh báo ghép key nguồn cần đối chiếu; ${r.needsReviewQuestions} câu cần xử lý; ${r.incompleteDocuments} tài liệu chưa đọc; ${r.manualRegions} vùng nguồn cần xem riêng. Phiếu lớp chưa thay đổi.`);
        }});docsBatch.open();
    })));
    const docs=el('input',undefined,{type:'url',placeholder:'https://docs.google.com/document/d/…',value:docsUrl});docs.setAttribute('aria-label','Link Google Docs câu hỏi');
    docs.addEventListener('input',()=>{docsUrl=docs.value;importPreview=null;});
    const docsRead=button('Đọc Google Docs và đề xuất câu hỏi',()=>void run(async current=>{
      docsUrl=docs.value;if(!docsUrl.trim())throw Error('Dán link Google Docs cần nhập.');if(dirty)await save();
      importPreview=null;notice('Đang đọc cấu trúc Docs. Key chỉ là đề xuất; chưa thay đổi phiếu.');
      const reply=await request('/teacher/form-drafts/'+draft.id+'/docs-import-preview',{method:'POST',body:{url:docsUrl,
        expectedRevision:draft.revision,...(importTargetBlockId?{targetBlockId:importTargetBlockId}:{})},timeoutMs:25000});
      if(current!==generation)return;importPreview=reply.preview;importOpen=true;paint();notice('Đã đọc Docs. Kiểm cảnh báo key từng câu trước khi thêm vào nháp.');
    }));section.append(el('p','Nhập một Docs theo buổi. Màu đáp án và key cuối được giữ riêng để giảng viên đối chiếu.'),docs,docsRead);
    const text=el('textarea',undefined,{rows:7});text.setAttribute('aria-label',aiOnly?'Nội dung câu hỏi có sẵn':'CSV hoặc văn bản nhập câu hỏi');
    text.value=importText;text.addEventListener('input',()=>{importText=text.value;importPreview=null;});
    text.placeholder='type,prompt\nreflection,Em muốn luyện thêm điều gì?';const file=el('input',undefined,{type:'file',accept:'.csv,.tsv,.txt'});
    file.setAttribute('aria-label','Chọn file câu hỏi');file.addEventListener('change',()=>void run(async()=>{
      const chosen=file.files?.[0];if(!chosen)return;if(chosen.size>240000)throw new Error('File lớn hơn 240 KB.');text.value=await chosen.text();importText=text.value;importPreview=null;
    }));const result=el('div');
    section.append(file,text,button('Xem trước lô câu hỏi',()=>void run(async current=>{
      const raw=text.value;importText=raw;if(dirty)await save();
      const reply=await request('/teacher/form-drafts/'+draft.id+'/import-preview',{method:'POST',body:{text:raw,expectedRevision:draft.revision}});
      if(current!==generation)return;importPreview=reply.preview;importOpen=true;paint();
    })),button('Nhập đề có sẵn bằng AI',()=>void run(async current=>{
      const raw=text.value;importText=raw;if(!raw.trim()||raw.length>60000)throw new Error('Dán từ 1 đến 60.000 ký tự để AI nhận dạng; nội dung dài hơn hãy chia thành các lượt nhỏ.');
      if(dirty)await save();notice('AI đang nhận dạng nội dung. Chưa thêm câu hoặc phát hành phiếu…');
      const before=draft,revision=draft.revision,operationId=uuid(),targetId=libraryEnabled?importTargetBlockId:undefined;
      const reply=await requestAiImport(draft.id,raw,revision,operationId,targetId);
      if(current!==generation||draft!==before||draft.revision!==revision||text.value!==raw)return;
      const {next,added}=checkedImport(draft,reply.preview,{targetId,operationId});
      importPreview={...reply.preview,payload:next,operationId,summaries:added.map(i=>'Câu '+i.position+' · '+selectionSummary(i))};
      importOpen=true;paint();notice('AI đã tạo bản đề xuất. Đối chiếu nguồn, đáp án và phần chưa nhận dạng trước khi thêm.');
    })),el('p','Với AI: dán nguyên đề có sẵn, không cần chia cột. AI không tự soạn câu mới, đoán đáp án hoặc giao bài. Với CSV: dùng Xem trước lô câu hỏi.'),result);
    if(libraryEnabled)for(const control of section.querySelectorAll('button'))if(control.textContent==='Nhập đề có sẵn bằng AI')control.hidden=true;
    if(importPreview){
      if(importPreview.source)result.append(el('p','Nguồn: '+importPreview.source.title+' · Đọc cấu trúc Docs, chưa gọi AI · Key chưa được tự động duyệt.'));
      if(importPreview.coverage){const c=importPreview.coverage;result.append(el('p',`Đã chuyển ${c.convertedQuestions}/${c.sourceQuestions} câu nguồn thành ${c.generatedControls} trường nhập. `+
        (c.deferredQuestions?`Còn ${c.deferredQuestions} câu CHƯA CHUYỂN, cần xử lý riêng; không được coi là đã nhập đủ.`:'Không có câu nguồn bị bỏ khỏi đề xuất.'),{className:c.deferredQuestions?'notice error':'notice',role:c.deferredQuestions?'alert':'status'}));}
      for(const summary of importPreview.summaries||[])result.append(el('p',summary));
      for(const row of importPreview.rows||[])if(row.keyStatus&&row.keyStatus!=='not_required')result.append(importReviewCard(row));
      for(const warning of importPreview.warnings||[])result.append(el('p',warning,{className:'notice error'}));
      if(importPreview.unmappedText){const remaining=el('details');remaining.append(el('summary','Nội dung nguồn chưa được chuyển — cần đối chiếu'),el('pre',importPreview.unmappedText));result.append(remaining);}
      for(const row of importPreview.rows)result.append(el('p',`Dòng ${row.line} · ${row.type} · chặng ${row.checkpoint} · ${row.slotCount} ô · ${row.optionCount} phương án · ${row.required?'bắt buộc':'không bắt buộc'} · ${row.graderType==='none'?'không tự chấm':'chấm đáp án'}: ${row.prompt}`));
      for(const error of importPreview.errors)result.append(el('p',`Dòng ${error.line}: ${error.message}`,{className:'notice error'}));
      result.append(addButton(importPreview.coverage?.deferredQuestions?'Xác nhận thêm các câu đã chuyển vào nháp':'Xác nhận thêm lô này vào nháp',()=>void run(async()=>{
        if(!importPreview?.payload||importPreview.baseRevision!==draft.revision)throw new Error('Lô nhập đã cũ. Hãy xem trước lại.');
        const deferred=importPreview.coverage?.deferredQuestions||0,operationId=importPreview.operationId;
        const existing=new Set(draft.definition.blocks.flatMap(block=>block.items).map(item=>item.itemVersionId));
        draft.definition=clone(importPreview.payload.definition);draft.gradingKey=clone(importPreview.payload.gradingKey);
        if(libraryEnabled)for(const block of draft.definition.blocks)for(const item of block.items)if(!existing.has(item.itemVersionId)){
          const kind=item.graderType==='none'?'survey':'exercise',type=editorType(item);if(PART_TYPES[kind].some(([code])=>code===type||code==='short_answer'&&type==='gapfill'))item.kind??=kind;
        }
        importPreview=null;dirty=true;aiPopupOpen=false;paint();await save({operationId});
        notice(deferred?`Đã thêm các câu đã chuyển vào nháp. Còn ${deferred} câu cần xử lý riêng; phiếu lớp chưa thay đổi.`:'Đã thêm cả lô vào nháp; phiếu lớp chưa thay đổi.');
      }),Boolean(importPreview.errors.length)||!importPreview.payload));
    }
    if(aiOnly){
      section.open=true;section.querySelector('summary').hidden=true;file.hidden=true;
      for(const control of section.querySelectorAll('button'))if(control.textContent==='Xem trước lô câu hỏi')control.hidden=true;
      const dialog=el('dialog',undefined,{className:'thuy-management-dialog thuy-editor-ai'}),head=el('header',undefined,{className:'thuy-management-head'}),close=button('×',()=>dialog.close());close.setAttribute('aria-label','Đóng AI');
      head.append(el('h2','Nhập đề có sẵn bằng AI'),close);dialog.append(head,section);editor.append(dialog);bindDialogDismiss(dialog);
      dialog.addEventListener('close',()=>{importText=text.value;aiPopupOpen=false;editor.querySelector('[data-ai-target-block="'+importTargetBlockId+'"]')?.focus({preventScroll:true});});dialog.showModal();
    }else editor.append(section);
  }
  const header=el('section',undefined,{className:'editor-toolbar'}),editorTitle=el('h2',libraryEnabled?'Sửa bài tập':'Soạn và duyệt phiếu học tập');header.append(editorTitle);
  const grid=el('div',undefined,{className:'field-grid'});
  for(const [label,input]of [['Lớp soạn phiếu',classSelect],['Buổi của nháp',session],['Phiếu nguồn để sao chép',sourceSelect]]){const wrap=el('label',undefined,{className:'field'});wrap.append(el('span',label),input);grid.append(wrap);}
  session.addEventListener('input',()=>{if(draft&&!reviewMode&&draft.status!=='published')markDirty();});
  let pendingCreate=null,pendingCopy=null;
  const newButton=addButton('Tạo nháp mới',()=>void run(async current=>{
    if(!canDiscard())return;pendingCreate??={...newEditorPayload(),classId:classSelect.value,sessionNumber:Number(session.value),operationId:uuid()};
    const result=await request('/teacher/form-drafts',{method:'POST',body:pendingCreate});if(current!==generation)return;
    pendingCreate=null;adopt(result.draft);await refreshList();notice('Đã tạo nháp trên máy chủ.');
  }));
  const copyButton=button('Sao chép phiếu đã chọn',()=>void run(async current=>{
    if(!canDiscard())return;if(!sourceSelect.value)throw new Error('Chọn một phiếu nguồn được cấp quyền.');
    pendingCopy??={assignmentId:sourceSelect.value,classId:classSelect.value,sessionNumber:Number(session.value),operationId:uuid()};
    const result=await request('/teacher/form-drafts/copy',{method:'POST',body:pendingCopy});if(current!==generation)return;
    pendingCopy=null;adopt(result.draft);await refreshList();notice('Đã sao chép với định danh mới; phiếu nguồn giữ nguyên.');
  }));header.append(grid,newButton,copyButton,button('Đọc lại danh sách nháp',()=>void run(refreshList)));
  classSelect.addEventListener('change',()=>{
    if(!canDiscard()){classSelect.value=draft?.classId||'';return;}
    generation+=1;busy=false;backgroundBusy=false;queuedForeground=false;draft=null;dirty=false;pendingCreate=null;pendingCopy=null;paint();void run(refreshList);
  });
  const libraryRoot=el('section',undefined,{className:'editor-form-library'});
  const authorRoot=el('div',undefined,{className:'thuy-authoring'}),back=button('← Quản lý bài tập',()=>{
    if(!canDiscard())return;generation+=1;clearTimeout(autosaveTimer);busy=false;backgroundBusy=false;queuedForeground=false;lockControls();
    draft=null;dirty=false;pendingCreate=null;pendingCopy=null;skillErrors.clear();authoring=false;paint();void run(refreshList);void library?.refresh();
  });
  if(libraryEnabled){
    const titlebar=el('div',undefined,{className:'thuy-editor-titlebar'});
    back.textContent='←';back.setAttribute('aria-label','Quay lại Quản lý bài tập');back.title='Quay lại Quản lý bài tập';back.classList.add('thuy-editor-back');
    const titleGroup=el('div',undefined,{className:'thuy-editor-title'});titleGroup.append(editorTitle,saveState);
    titlebar.append(back,titleGroup,actions,reviewNotice);authorRoot.append(titlebar,header,status,draftList,editor);
  }else authorRoot.append(back,header,status,draftList,editor,actions);
  function paintWorkspace(){if(!libraryEnabled)return;libraryRoot.hidden=authoring;authorRoot.hidden=!authoring;draftList.hidden=Boolean(draft);}
  host.replaceChildren(...(libraryEnabled?[libraryRoot,authorRoot]:[header,status,draftList,actions,editor]));
  if(libraryEnabled){
    // Ngữ cảnh lớp/buổi vẫn phục vụ quyền và lưu nháp, chỉ chọn đích giao trong Giao bài.
    header.hidden=true;
    const copies=new Map();library=createFormLibrary({host:libraryRoot,request,onAssign:entry=>assignmentDialog.open(entry),onRefresh:refreshList,
      getClassContext:()=>{const selected=classes.find(c=>String(c.class_id)===classSelect.value);return {classId:classSelect.value,className:selected?.class_name||'',courseCode:selected?.course_code};},onManagementChanged,onCreate:scope=>{
    if(!canDiscard())return;const value=newEditorPayload('Bài tập chưa đặt tên');value.definition.answerPolicyVersion=2;value.definition.answerReleasePolicy='teacher_release';value.definition.blocks[0].title='Bài tập';value.definition.blocks[0].kind='exercise';value.definition.blocks[0].items=[];
    const shared=scope==='izone',courses=library.sharedAccess().createCourses;
    if(shared&&courses.length===1){
      value.definition.courseCode=courses[0];
      if(['34','45'].includes(courses[0])){delete value.definition.answerPolicyVersion;value.definition.answerReleasePolicy='hidden';}
    }
    generation++;pendingCreate=null;
    adopt({...value,id:null,scope:shared?'izone':'personal',classId:null,sessionNumber:null,status:'draft',revision:0});markDirty();paint();
  },onEditShared:async entry=>{
    if(!canDiscard())return false;
    const key=JSON.stringify(['shared-edit',entry.id,entry.sourceRevision,entry.contentHash]);
    if(!copies.has(key))copies.set(key,uuid());
    let opened=false,editError;
    await run(async current=>{
      try{
        const {draft:result}=await request('/teacher/form-library/'+entry.id+'/edit',{method:'POST',body:{
          expectedRevision:entry.sourceRevision,expectedHash:entry.contentHash,operationId:copies.get(key)}});
        if(current!==generation)return;
        if(result.scope!=='izone'||result.sharedLibraryEdit!==true)throw Error('Bản nháp trả về chưa khớp Kho chung.');
        copies.delete(key);adopt(result);opened=true;
        notice('Bản đang xuất bản vẫn dùng để giao trong lúc bạn sửa nháp.');
      }catch(error){editError=error;}
    });
    if(editError)throw editError;
    return opened;
  },onOpenDraft:async entry=>{
    if(!canDiscard())return false;let opened=false;await run(async current=>{const review=Boolean(entry.draft?.reviewMode);let result=await request('/teacher/form-drafts/'+entry.id+(review?'/review':''));
      if(entry.peerCopy&&result.draft.scope!=='personal')throw Error('Chưa xác nhận được nháp trong Kho cá nhân.');
      if(!review&&!entry.peerCopy&&result.draft.scope!=='izone'){
        const key='published:'+entry.id+':'+classSelect.value+':'+session.value;if(!copies.has(key))copies.set(key,uuid());
        result=await request('/teacher/form-drafts/'+entry.id+'/edit',{method:'POST',body:{operationId:copies.get(key)}});copies.delete(key);
      }if(current===generation){adopt(result.draft,{review});opened=true;if(entry.assignmentPrompt)notice(entry.assignmentPrompt);
        if(entry.answerIssue&&result.draft.revision===entry.answerIssue.revision&&result.draft.contentHash===entry.answerIssue.contentHash){
          const {itemVersionId,field}=entry.answerIssue;
          requestAnimationFrame(()=>{if(current===generation&&draft?.id===result.draft.id)focusDraftAnswer(itemVersionId,field);});
        }
      }});return opened;
  },onCopyUsed:async entry=>{
    if(!canDiscard())return false;let opened=false;await run(async current=>{
      const key='assigned:'+entry.id;if(!copies.has(key))copies.set(key,uuid());
      try{const reply=await request('/teacher/form-drafts/from-assignment/'+entry.id+'/edit',{method:'POST',body:{operationId:copies.get(key)}});
        if(current!==generation)return;copies.delete(key);adopt(reply.draft);await refreshList();opened=true;notice('Đã mở cùng phiếu trong kho để chỉnh sửa. Bản đã giao được giữ nguyên.');
      }catch(error){if(error.code!=='WORKSHEET_SOURCE_NOT_OWNED')throw error;
        const reply=await request('/teacher/form-drafts/copy',{method:'POST',body:{assignmentId:entry.id,classId:classSelect.value,sessionNumber:Number(session.value),operationId:copies.get(key)}});
        if(current!==generation)return;copies.delete(key);adopt(reply.draft);await refreshList();opened=true;notice('Đã tạo bản riêng trong Kho cá nhân. Phiếu nguồn thuộc người khác được giữ nguyên.');
      }
    });return opened;
  },onCopy:async (entry,{title}={})=>{
    if((entry.source==='izone'||entry.savedRevision)&&title){
      if(!canDiscard())return false;
      const key=JSON.stringify(['personal',entry.id,entry.sourceRevision,entry.contentHash,title]);
      if(!copies.has(key))copies.set(key,uuid());
      let opened=false,copyError;
      await run(async current=>{
        let reply;
        const source=entry.draft?'/teacher/form-drafts/':'/teacher/form-library/';
        try{reply=await request(source+entry.id+'/copy-to-personal',{method:'POST',body:{
          title,expectedRevision:entry.sourceRevision,expectedHash:entry.contentHash,operationId:copies.get(key)}});}
        catch(error){copyError=error;return;}
        if(current!==generation)return;
        if(reply.draft?.scope!=='personal'||reply.draft.id===entry.id){copyError=Error('Chưa xác nhận được đúng bản sao trong Kho cá nhân.');return;}
        copies.delete(key);adopt(reply.draft);opened=true;notice('Đã tạo bản sao trong Kho cá nhân.');
      });
      if(copyError)throw copyError;
      return opened;
    }
    if(!canDiscard())return false;let copied=false;await run(async current=>{
      const key=entry.id+':'+classSelect.value+':'+session.value;if(!copies.has(key))copies.set(key,uuid());
      const reply=await request(entry.source==='personal'?'/teacher/form-drafts/'+entry.sourceDraftId+'/edit':'/teacher/form-library/'+entry.id+'/copy',{method:'POST',body:entry.source==='personal'?{operationId:copies.get(key)}:{classId:classSelect.value,sessionNumber:Number(session.value),operationId:copies.get(key)}});
      if(current!==generation)return;copies.delete(key);adopt(reply.draft);await refreshList();copied=true;notice(entry.source==='personal'?'Đã mở phiếu để chỉnh sửa.':'Đã mở bản nháp riêng để sửa.');
    });return copied;
  }});paintWorkspace();}
  window.addEventListener('beforeunload',event=>{if(dirty){event.preventDefault();event.returnValue='';}});
  return {
    hasUnsavedChanges:()=>dirty,
    confirmDiscard:canDiscard,
    setWorkspace({classes:newClasses,assignmentClasses:newTargets=newClasses,assignmentClassStatus:newStatus='ready',assignments:newAssignments,classId,sessionNumber}) {
      const selectedClass=draft?.classId||classId||classSelect.value,selectedSource=sourceSelect.value;
      classes=newClasses.filter(row=>row.can_manage!==false);assignmentClasses=newTargets;assignmentClassStatus=newStatus;
      assignments=newAssignments;classSelect.replaceChildren();sourceSelect.replaceChildren(el('option','Chọn phiếu nguồn',{value:''}));
      for(const value of classes)classSelect.append(el('option',value.class_name,{value:String(value.class_id)}));
      for(const value of assignments.filter(row=>row.can_manage!==false))sourceSelect.append(el('option',`${value.class_name} · buổi ${value.session_number} · ${value.title}`,{value:value.assignment_id}));
      if(classes.some(value=>String(value.class_id)===String(selectedClass)))classSelect.value=String(selectedClass);
      if(!draft&&sessionNumber)session.value=String(sessionNumber);
      library?.setUsed(assignments);
      if(assignments.some(value=>value.assignment_id===selectedSource))sourceSelect.value=selectedSource;
      void run(refreshList);
      if(libraryEnabled)void library.refresh();
    },
    setContext({classId,sessionNumber}){if(draft||dirty||busy)return;classSelect.value=String(classId);if(sessionNumber)session.value=String(sessionNumber);library?.setUsed(assignments);void run(refreshList);},
    clear() {generation+=1;clearTimeout(autosaveTimer);docsBatch?.dispose();authoring=!libraryEnabled;draft=null;dirty=false;busy=false;backgroundBusy=false;queuedForeground=false;lockControls();conflict=null;importPreview=null;pendingCreate=null;pendingCopy=null;
      appliedSources.clear();csvScope=null;inputScope=null;aiText='';aiView?.close();aiApplied=null;for(const preview of previews)preview.close();previews.clear();library?.clear();assignmentDialog.clear();
      importText='';importOpen=false;assignmentClasses=[];classSelect.replaceChildren();sourceSelect.replaceChildren();draftList.replaceChildren();paint();notice('Đăng nhập để soạn phiếu.');},
    // Dùng cùng đường render thật trong kiểm thử để đối chiếu definition/key trước và sau khi soạn.
    openDraft:value=>adopt(value),getPayload:()=>draft?payload():null,canUpdate:()=>!busy&&!dirty&&!saveFailed&&(!authoring||!draft),
    captureNavigation:()=>({classId:classSelect.value,library:library?.navigation()}),restoreNavigation:value=>library?.restoreNavigation(value?.library)
  };
}
