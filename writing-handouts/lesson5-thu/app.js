import {createCheckFeedback,missingCheckFields} from '../../shared/writing-check-feedback.mjs?v=20261101-v1';
import {createState,canEdit,available,ideaPassed} from '../lesson5-demo/core.mjs?v=20261109-l3-v1&ideas=20261215-ideas';
import {createClient} from './client.mjs?position=2&v=20261204-early-handout9&ideas=20261215-ideas&next=20261230&lesson7=1';
import {lesson6CompletionConfirmed,lesson7TransferEligible,mountLesson6Completion,mountLesson7Transfer,mountLesson9Transfer} from '../shared/lesson7-transfer-ui.mjs?v=20261204-early-handout9';
import {mountFixedHandoff} from '../shared/fixed-handoff-ui.mjs?v=20261203-fixed-handoff-l6';
import {renderJourney,renderProcessing,renderRecap} from './recovery-ui.mjs?v=20261109-l3-v1&ideas=20261215-ideas';
import {savedContent,threadsView,approvalLabel,installStyles} from './features.mjs?v=20261007-1';
import {workflowFor,isWhole,isMulti,isPrepared,isOpinion,isDiscussion,planFields,solutionsFor,AGREEMENT_LEVELS,requiredFields,preparationError,bodyView,bodyKey,bodyIndexOf,localKey} from '../shared/workflow.mjs?v=20261202-fashion&ideas=20261215-ideas';
import {renderMultiBodies,multiJourney} from '../shared/multi-body-ui.mjs?v=20261109-l3-v1&ideas=20261215-ideas';
import {outlineSections,outlineJourney} from '../shared/body-outline-ui.mjs?v=20261204-fashion-stance&ideas=20261215-ideas';
import {mountLesson4Practice} from '../shared/lesson4-practice.mjs?v=20261202-fashion&ideas=20261215-ideas';
import {isBodyOutline,outlineRelation,validOutlineStance} from '../shared/workflow.mjs?v=20261202-fashion&ideas=20261215-ideas';
import {optional,progressSummary,supplementalField} from '../shared/idea-progress.mjs?v=20261215-ideas';
import {wholeSections} from '../shared/whole-chain-ui.mjs?ideas=20261215-ideas';
import {createCourseStudentIdentity,requestMappingStudentIdentity} from '../../shared/course-student-identity.js?v=20261018-identity-v1';
import {patchReadingView} from '../../shared/reading-view.mjs?v=20261113-outline-save-v1';
installStyles();

// Nhận bài của người đã xác nhận, lưu ở backend riêng và hiển thị nhận xét đọc lại.
// Backend quyết định khóa/mở bước. Lỗi mạng giữ nháp; lỗi hai tab yêu cầu đọc bản mới.
const $=id=>document.getElementById(id);
const escape=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const writingHandoff=globalThis.handout67WritingHandoff;
const verifiedOpening=writingHandoff?.verifiedDocsStudent?(writingHandoff.openingHost||$('verified-handout-opening')):null;
const api=createClient(writingHandoff?.apiBase||globalThis.handout67ApiBase||'https://ducizone.ddns.net/api/handout67/v1',writingHandoff?.request);
let lesson=globalThis.handout67Lesson||{activity:'lesson5'};
const courseIdentity=createCourseStudentIdentity({product:'handout67',entry:lesson.activity,requestIdentity:requestMappingStudentIdentity});
const {order:ORDER,fields:FIELDS}=workflowFor(lesson);
const names={};let classes=[],state=createState(0,lesson),student='',generation=0,busy=false,saveInFlight=false,conflict=false,editingLocked=false;
let mutationVersion=0,pendingJump=null;
let pollEtag;
let featureDialog=null;
let dirty={},saveTimer,pollTimer,toastTimer,serial=Promise.resolve();
const labels={idea1:'Idea 1',idea2:'Idea 2',topicSentence:'Topic sentence của thân bài 2',b1:'Điểm cuối B · Ý 1',a1:'Điểm đầu A · Ý 1',x1:'Cầu nối X · Ý 1',b2:'Điểm cuối B · Ý 2',a2:'Điểm đầu A · Ý 2',x2:'Cầu nối X · Ý 2'};
if(isWhole(lesson)){labels.topicSentence='Topic sentence của thân bài 1 · WHY';labels.si1='Cả chuỗi ý 1';labels.si2='Cả chuỗi ý 2';}
if(isMulti(lesson))for(const n of [1,2])for(const [key,value] of Object.entries({...labels,topicSentence:'Topic sentence',topic:'Topic sentence',si1:'Cả chuỗi ý 1',si2:'Cả chuỗi ý 2'}))if(!bodyIndexOf(key))labels[bodyKey(n,key)]=value+' · Thân bài '+n;
const descriptions={topic:{title:'Chốt idea và Topic sentence',kicker:'01 · Chuẩn bị thân bài 2',instruction:'Topic sentence = Trọng tâm bàn luận + Tóm tắt ngắn gọn toàn bộ idea của đoạn văn.',button:'Check chất lượng Topic Sentence'},b:{title:'Chốt điểm cuối (B)',instruction:'Có cụ thể không? Nêu kết quả cuối cùng mà ý này muốn chứng minh, để người đọc hình dung rõ.',button:'Check chất lượng Điểm cuối'},a:{title:'Check điểm đầu (A)',instruction:lesson.aInstruction||'',button:'Check chất lượng điểm đầu A'},x:{title:'Xây X · Cầu nối từ A sang B',instruction:'Vì sao A dẫn đến B? Giải thích một cơ chế nối hai điểm đã đạt; không chỉ diễn đạt lại A hoặc B.',button:'Check chất lượng cầu nối X'}};
if(isWhole(lesson)){descriptions.topic.instruction='Chọn hai lý do giải thích WHY. Topic sentence báo trước hiện tượng và bao quát hai nhóm lý do; không cần kể chi tiết cả hai ý.';}
if(isPrepared(lesson)){labels.outline='Kế hoạch idea hai thân bài';labels.chosenSolution='Phương án bạn cho là tốt hơn';descriptions.outline={title:'Chốt idea của cả hai thân bài',instruction:'Chọn phương án bạn ủng hộ và nêu hai idea cho mỗi thân bài. Thân bài 1 chỉ ra hạn chế của phương án không chọn; có thể khen mở đầu rồi chuyển sang chê. Thân bài 2 tập trung khen phương án bạn chọn. Chưa viết Topic sentence hoặc A/X/B.',button:'Check idea của cả hai thân bài'};}
if(isDiscussion(lesson)){labels.chosenSolution='Phương án bạn ủng hộ';descriptions.outline.instruction=lesson.description+' '+lesson.bodies[0].focus+' '+lesson.bodies[1].focus;}
if(isOpinion(lesson)){labels.agreementLevel='Mức độ đồng ý với nhận định của đề bài';labels.chosenSolution='Phương án bạn ủng hộ';labels.positionLimit='Giới hạn hoặc điều kiện · Bắt buộc khi đồng ý một phần';descriptions.outline.instruction='Chọn mức độ đồng ý và phương án bạn ủng hộ. Thân bài 1 bàn phương án không ủng hộ; thân bài 2 bảo vệ phương án ủng hộ. Nếu đồng ý một phần, chỉ rõ điều kiện và phía bạn nghiêng về. Chốt hai idea mỗi đoạn; chưa viết Topic hoặc A/X/B.';}
const outline=isBodyOutline(lesson);
const lesson6=lesson.activity==='lesson6';
const lesson7=lesson.activity==='lesson7';
const lesson8=lesson.activity==='lesson8';
const lesson9=lesson.activity==='lesson9';
const draft9=lesson9&&verifiedOpening?writingHandoff.draft9:null;
let rosterBlock=null;
let owned9=null,entryRevoked9=false,lastInput9;
function earlierForReview9(){
 try{return draft9.earlierDrafts(draftStorage(),draftKey(),state,writingHandoff.verifiedDocsStudent);}
 catch{
  message('Chưa đọc được phần đối chiếu nháp cũ. Hãy giữ trang này mở và sao chép phần đang viết.');
  return [];
 }
}
function showEarlier9(){
 if(!draft9||!active9())return;
 const anchor=$('restore-draft');
 if(!anchor?.after)return;
 const entries=earlierForReview9();
 let button=document.getElementById('compare-earlier9');
 if(!entries.length){button?.remove();return;}
 if(button)return;
 button=document.createElement('button');
 button.type='button';button.className='secondary';button.id='compare-earlier9';
 button.textContent='Đối chiếu nháp cũ';
 button.addEventListener('click',()=>{
  if(!active9())return;
  const drafts=earlierForReview9();
  if(!drafts.length)return;
  const previous=document.getElementById('earlier9-preview');
  if(previous){previous.remove();return;}
  const panel=document.createElement('section');panel.id='earlier9-preview';
  panel.textContent='Bạn đã viết thêm. Hãy so nháp cũ với bài hiện tại và chép phần cần giữ. Việc xem không thay đổi bài.';
  button.after(panel);
  for(const draft of drafts.reverse()){
   const preview=document.createElement('pre');
   preview.style.whiteSpace='pre-wrap';preview.style.overflowWrap='anywhere';
   preview.textContent=new Date(draft.savedAt).toLocaleString('vi-VN')+'\n'+Object.entries(draft.changes||draft.responses).map(([key,text])=>(labels[key]||key)+' · '+text).join('\n');
   panel.append(preview);
  }
 });
 anchor.after(button);
}
function scope9(){
 return draft9?.lesson9Scope(state,writingHandoff.verifiedDocsStudent);
}
function active9(){
 return !entryRevoked9&&scope9()&&(!writingHandoff.isCurrent||writingHandoff.isCurrent());
}
const sharePractice=lesson.activity==='lesson4'||lesson6||lesson8;
const lesson5=lesson.activity==='lesson5';
const fixedOutlineWritingBar=lesson.activity==='lesson3'&&outline&&writingHandoff?.fixedWritingBar===true;
const trafficHandoff=['lesson11','lesson13','lesson15'].includes(lesson.activity)&&typeof writingHandoff?.openWriting==='function';
const fixedWritingBar=fixedOutlineWritingBar||((lesson5||lesson7||lesson9)&&writingHandoff?.fixedWritingBar===true);
const homeworkTransferKey='izone-handout67:lesson5-homework-transfer';
const homeworkResumeKey='izone-handout67:lesson5-homework-resume';
const homeworkHelp='Mở Homework Lesson 4 từ Docs cá nhân và chọn “Đưa ý sang Lesson 5”.';
function readTab(key){
 try{return JSON.parse(sessionStorage.getItem(key));}catch{return null;}
}
function clearTab(key){
 try{sessionStorage.removeItem(key);}catch{}
}
const saveLogBuild='20261113-save-log-v1';
if(outline){
 labels.stance='Quan điểm của cả bài';
 for(const n of [1,2]){
  labels[bodyKey(n,'topicSentence')]='Thông điệp chung của các idea trong đoạn văn này là gì?';
  labels[bodyKey(n,'topic')]='Thân bài '+n;
  for(const i of [1,2])labels[bodyKey(n,'idea'+i)]='Idea '+i;
 }
}
const canChangeField=field=>supplementalField(state,field)||canChangeStandardField(field);
const canChangeStandardField=field=>outline?(field==='stance'||ORDER.some(k=>FIELDS[k].includes(field))):canEdit(state,ORDER.find(k=>FIELDS[k].includes(field)));
const checkFeedback=createCheckFeedback({root:$('workspace'),serverField:key=>key,fieldLabel:key=>labels[key]||$('field-'+key)?.parentElement?.firstChild?.textContent.trim()||key});
const statusLabels={draft:'Chưa check',revision:'Cần sửa',passed:'Đã đạt',pending:'Đang chấm…',technical_error:'Chưa chấm xong'};
function limitSummary(){
 return state.responses.positionLimit?.trim()?'Xem điều kiện đã nhập (không bắt buộc)':'Thêm điều kiện nếu có';
}
function positionLimitField(disabled){
 const content=field('positionLimit',disabled);
 if(disabled)return content;
 const required=state.responses.agreementLevel===AGREEMENT_LEVELS[2];
 const previous=$('position-limit');
 const preserve=previous?.dataset.session===state.ref && previous.open && !previous.querySelector('summary').hidden;
 return `<details id="position-limit" data-session="${escape(state.ref)}" ${required||preserve?'open':''}><summary ${required?'hidden':''}>${limitSummary()}</summary>${content}</details>`;
}
function syncPositionLimit(levelChanged=false){
 const group=$('position-limit'),limit=$('field-positionLimit');
 if(!group||!limit)return;
 const required=state.responses.agreementLevel===AGREEMENT_LEVELS[2];
 const summary=group.querySelector('summary');
 summary.textContent=limitSummary();
 if(levelChanged||summary.hidden!==required){
  summary.hidden=required;
  group.open=required;
 }
 limit.setAttribute('aria-required',String(required));
 limit.closest('label').querySelector('[data-limit-label]').textContent=required?'Giới hạn hoặc điều kiện · Bắt buộc':'Giới hạn hoặc điều kiện · Không bắt buộc';
}
function field(name,disabled,readOnly=false){
  const b=bodyIndexOf(name);
  const label=outline&&localKey(name)==='idea2'?
    'Idea 2'+((state.ideaPolicy?optional(state,b):lesson6)?' · Không bắt buộc':''):labels[name];
  if(optional(state,b)&&localKey(name)==='idea2'&&(disabled||readOnly)&&(!state.responses[name]?.trim()||state.supplementalIdeas?.[b])&&isPrepared(lesson))
    return readOnly?'':'<div class="student-field"><span>Idea 2 · Không bắt buộc</span></div>';
  if(readOnly)return `<div class="student-field"><span>${escape(labels[name])} · Đã chốt</span>${savedContent(state,name,{editable:false})}</div>`;
  if(name==='chosenSolution'||name==='agreementLevel'){const options=name==='agreementLevel'?AGREEMENT_LEVELS:solutionsFor(lesson);if(disabled&&state.responses[name])return `<div class="student-field"><span>${escape(labels[name])}</span>${savedContent(state,name,{editable:true})}</div>`;return `<label class="student-field">${escape(labels[name])}<select id="field-${name}" data-field="${name}" ${disabled?'disabled':''}><option value="">${name==='agreementLevel'?'Chọn mức độ đồng ý…':(isOpinion(lesson)||isDiscussion(lesson))?'Chọn phương án bạn ủng hộ…':'Chọn phương án bạn cho là tốt hơn…'}</option>${options.map(v=>`<option value="${escape(v)}" ${state.responses[name]===v?'selected':''}>${escape(v)}</option>`).join('')}</select></label>`;}
  const isTopic=localKey(name)==='topicSentence',idea=/^idea/.test(localKey(name));
  const placeholder=outline&&isTopic?'Đoạn này muốn người đọc hiểu điều gì?':name==='positionLimit'?'Nêu khi nào hoặc trong hoàn cảnh nào bạn ưu tiên phương án đã chọn…':idea?'Ghi ngắn gọn ý bạn muốn triển khai…':isTopic?(optional(state,b)?'Viết câu chủ đề bao quát ý em đã chốt…':'Viết câu chủ đề bao quát cả hai idea…'):'Bạn có thể ghi ý bằng tiếng Việt hoặc tiếng Anh…';
  const section=ORDER.find(k=>FIELDS[k].includes(name));
  if(disabled&&state.responses[name]&&available(state,section))return `<div class="student-field"><span>${label}</span>${savedContent(state,name,{editable:true})}${idea&&!(outline&&state.ideaPolicy)?'<small>'+escape(lesson.ideaHint)+'</small>':''}</div>`;
  return `<label class="student-field">${name==='positionLimit'?'<span data-limit-label>'+label+'</span>':label}<textarea id="field-${name}" data-field="${name}" ${name==='body2_idea2'&&lesson6&&state.ideaPolicy?'aria-describedby="lesson6-idea2-note"':''} maxlength="4000" ${disabled?'disabled':''} placeholder="${placeholder}" ${isTopic&&!outline?'lang="en"':''}>${escape(state.responses[name])}</textarea>${idea&&!(outline&&state.ideaPolicy)?'<small>'+escape(lesson.ideaHint)+'</small>':''}</label>`;
}
function snapshot(history,key){return FIELDS[key].map(f=>labels[f]+': '+history.snapshot[f]).join('\n\n');}
function comments(key){
  const step=state.steps[key],hist=[...step.history].reverse();
  let body=hist.length?hist.map((h,index)=>`<details class="comment history expandable" data-history="${escape(h.jobRef||key+'-'+h.number)}" ${index===0?'open':''}><summary><span class="section-title">Lần ${h.number} · ${statusLabels[h.status]}${FIELDS[key].some(f=>(h.snapshot?.[f]||'')!==state.responses[f])?' · Nhận xét bản trước':''}</span><span class="expand-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M5 12h14"/><path class="vertical" d="M12 5v14"/></svg></span></summary><div class="comment-body"><div class="submitted-snapshot"><h4>Nội dung đã gửi</h4><div class="snapshot">${escape(snapshot(h,key))}</div></div><h4>Nhận xét AI</h4><p>${escape(h.feedback)}</p></div></details>`).join(''):'<p class="empty-comments">Nhận xét sẽ xuất hiện ở đây sau khi bạn nhấn Check.<br>Mỗi lần sửa đều được giữ lại.</p>';
  body=renderProcessing(state,key)+body;
  body=threadsView((state.commentThreads||[]).filter(t=>t.section===key))+body;
  if(step.editedAfterApproval)body='<p class="edited-note">Đã chỉnh sau khi thông qua. Nhận xét AI trước đó thuộc bản đã gửi; mở lần làm tương ứng để đối chiếu.</p>'+body;
  if(approvalLabel(step))body=`<p class="approval-note">${approvalLabel(step)}</p>`+body;
  const teacherNotes=(state.teacherComments||[]).filter(c=>c.section===key).reverse();
  body=teacherNotes.map(c=>`<article class="comment"><div class="comment-header"><span>Giảng viên · ${escape(c.authorName)}</span></div><div class="comment-body"><p>${escape(c.feedback)}</p><details><summary>Xem nội dung lúc góp ý</summary><div class="snapshot">${escape(snapshot(c,key))}</div></details></div></article>`).join('')+body;
  const fails=step.history.filter(h=>h.status==='revision').length;
  if(fails>0&&fails%3===0&&step.status!=='passed')body+='<p class="support">Bạn đã sửa 3 lần trong vòng này. Hãy nhờ giảng viên giúp làm rõ điểm đang vướng trước khi thử tiếp.</p>';
  return `<aside class="comments" aria-label="Nhận xét ${escape(labels[key]||key)}"><div class="comments-heading"><h3>Dòng thời gian · Comment</h3><span>${hist.length} lượt</span></div><div aria-live="polite">${body}</div></aside>`;
}
function chain(key){
  if(['topic','outline'].includes(localKey(key)))return '';
  const n=key.at(-1),type=key[0];
  if(type==='a'||type==='x')return renderJourney(state,key,field(key,!canEdit(state,key)),lesson.shortTitle);
  const items=[['Idea',state.responses['idea'+n]],...(n==='2'?[['B1',state.responses.b1]]:[])];
  return `<div class="context-chain">${items.map(([label,value])=>`<div><b>${label}</b><span>${label==='Idea'?savedContent(state,'idea'+n,{editable:true}):label==='B1'?savedContent(state,'b1',{editable:true}):escape(value)}</span></div>`).join('')}</div>`;
}
function stepCard(key){
  const local=localKey(key),b=bodyIndexOf(key),copy=lesson.bodies?.find(x=>x.body===b),prefix=f=>b?bodyKey(b,f):f;
  const step=state.steps[key],type=['topic','outline'].includes(local)?local:local[0],n=key.at(-1),def=copy&&type==='topic'?{...descriptions.topic,...(isPrepared(lesson)?{title:'Viết Topic sentence'}:{}),instruction:copy.topicInstruction}:descriptions[type];
  if(local==='outline'&&state.ideaPolicy?.depth?.includes(1))
    def.instruction='Chọn phương án em ủng hộ. Thân bài 1 đánh giá phương án còn lại với một hoặc hai ý. Thân bài 2 cần hai ý khác nhau để bảo vệ phương án em chọn. Chưa cần viết Topic sentence hoặc A → X → B.';
  if(local==='topic'&&state.ideaPolicy?.depth?.includes(b))def.instruction='Viết câu chủ đề bao quát ý em đã chốt, phù hợp với vai trò của thân bài.';
  const title=def.title+(['topic','outline'].includes(local)?'':` · Ý ${n}`);
  if(!available(state,key))return `<div id="step-${key}" class="lock-note"><span aria-hidden="true">◌</span><span><strong>${title}</strong><br>Mở sau khi ${key==='b1'?'Topic sentence':key[0]==='a'?'điểm cuối B':'điểm đầu A'} đạt.</span></div>`;
  const disabled=!canEdit(state,key);
  let form=local==='outline'?`${isOpinion(lesson)?field('agreementLevel',disabled):''}${field('chosenSolution',disabled)}${isOpinion(lesson)?positionLimitField(disabled):''}${[1,2].map(n=>`<section class="preparation-body"><h3>Thân bài ${n} · ${n===1?'Đánh giá phương án không chọn':'Bảo vệ phương án chọn'}</h3>${state.ideaPolicy?'<p class="instruction">'+(optional(state,n)?'Ý 2 không bắt buộc. Nếu chọn một ý, em sẽ cần Check độ sâu của lập luận trước khi sang viết.':'Cần 2 ý khác nhau.')+'</p>':''}<div class="field-grid">${[1,2].map(i=>field(bodyKey(n,'idea'+i),disabled)).join('')}</div></section>`).join('')}`:local==='topic'?`<h3>${isPrepared(lesson)?optional(state,b)?'Ý đã chốt của':'Hai idea đã chốt của':'Chốt idea cho'} thân bài ${b||lesson.body||2}</h3><div class="field-grid">${field(prefix('idea1'),disabled,isPrepared(lesson))}${field(prefix('idea2'),disabled,isPrepared(lesson))}</div>${field(prefix('topicSentence'),disabled)}`:(type==='a'||type==='x'?'':field(key,disabled));
  const words=FIELDS[key].reduce((total,f)=>total+state.responses[f].trim().split(/\s+/).filter(Boolean).length,0);
  const submitted=(state.submittedSections||[]).includes(key)||step.history.length>0;
  const attestLabel=lesson5&&key==='topic'?'Giảng viên đã thông qua idea cho thân bài':'GV xác nhận có thể bỏ qua comment';
  const attestation=step.status!=='passed'?`<div class="attest-wrap"><button type="button" data-attest="${key}" ${submitted?'':'disabled'}>${attestLabel}</button><small>${submitted?'Bạn tự nhấn sau khi được GV đồng ý miệng.':'Cần gửi chấm ít nhất một lần trước khi xác nhận.'}</small></div>`:'';
  const current=`<div class="step-grid"><article class="answer-card"><div class="step-heading"><div><p class="kicker">${['topic','outline'].includes(local)?'Chuẩn bị nội dung':`Ý ${n} · ${type.toUpperCase()} trong A–X–B`}</p><h3>${def.title}</h3></div><span class="badge ${step.status}">${statusLabels[step.status]}</span></div><p class="instruction">${def.instruction}</p>${chain(key)}${form}<p class="error" id="error-${key}" role="alert" hidden></p><div class="section-actions"><span class="word-count" data-count="${key}">${words} từ</span><button data-check="${key}" class="primary" ${disabled?'disabled':''}>${step.status==='passed'?'Đã đạt · giữ nguyên':step.status==='pending'?'Đang chấm…':def.button+(type==='b'?` ${n}`:'')}</button></div>${attestation}</article>${comments(key)}</div>`;
  return step.status==='passed'?`<details class="prior-step expandable" id="step-${key}" data-status="passed"><summary><span class="section-title">${title}</span><span class="badge passed">✓ Đã đạt</span><span class="expand-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M5 12h14"/><path class="vertical" d="M12 5v14"/></svg></span></summary>${current}</details>`:`<section id="step-${key}" class="step" data-status="${step.status}" aria-label="${title}">${current}</section>`;
}
function vocabulary(n){
  if(n===2)return ''; // Bảng cuối nằm trong recap, gồm từ vựng của cả hai ý.
  if(!ideaPassed(state,n))return '';
  const value=state.vocabulary?.[n];
  const content=value?.status==='ready'?`<div class="vocab-grid">${Object.entries(value.groups).map(([point,entries])=>`<div class="vocab-col"><h4>${point} words · ${point==='A'?'Điểm đầu':point==='X'?'Cầu nối':'Điểm cuối'}</h4>${entries.map(entry=>`<div class="vocab-entry"><strong lang="en">${escape(entry.phrase)}</strong><span>${escape(entry.meaningVi)}</span></div>`).join('')}</div>`).join('')}</div>`:value?.status==='failed'?`<p class="error">Chưa lấy được từ vựng. Ba điểm đã đạt vẫn được giữ.</p><button class="secondary" data-vocab-retry="${n}">Thử lấy từ vựng lại</button>`:'<p role="status">Đang tìm cụm từ phù hợp với chính ý của bạn…</p>';
  return `<section class="vocabulary" id="vocab-${n}" aria-label="Gợi ý từ vựng ý ${n}"><div class="vocab-header"><div><p class="kicker red">B–A–X đều đã đạt</p><h3>Gợi ý từ vựng · Ý ${n}</h3><p>Bạn tự chọn cách diễn đạt từ các cụm phù hợp với ý đã chốt.</p></div></div>${content}</section>`;
}

// Chỉ biến thể mới vá vùng thay đổi; giữ node đang đọc khi kết quả nền cập nhật.
function renderRegion(id,html){const node=$(id);if(!state.ideaPolicy&&!outline&&!isOpinion(lesson)&&!isDiscussion(lesson)&&!lesson7&&!lesson9){node.innerHTML=html;return;}const template=document.createElement('template');template.innerHTML=html;patchReadingView(node,template.content);}
let docsProgress, docsRead, showLesson7Bridge, lesson4TransferBar;
let fashionTargetReady=false,fashionTargetRead=null,fashionTransferRegion,fashionTargetCheckedAt=0,fashionChangedSourceRef;
function render(){
  const replyDrafts=new Map([...document.querySelectorAll('[data-thread-reply]')].map(f=>[f.dataset.threadReply,{body:f.elements.body.value,id:f.dataset.replyId,sentBody:f.dataset.replyBody}]));
  const openSteps=[...document.querySelectorAll('details.prior-step[open]')].map(d=>d.id);
  const historyStates=new Map([...document.querySelectorAll('details.comment.history[data-history]')].map(d=>[d.dataset.history,d.open]));
  if(outline){
   renderRegion('sections',outlineSections(state,{field,comments,statusLabels,canContinueWriting:!!writingHandoff&&!sharePractice&&!fixedOutlineWritingBar}));
   renderRegion('journey-nav',outlineJourney(state));
   if(!lesson6)$('completion').hidden=true;
  }else if(isMulti(lesson)){
   renderRegion('sections',renderMultiBodies(state,lesson,{field,comments,stepCard}));
   if(isOpinion(lesson))syncPositionLimit();
   renderRegion('journey-nav',multiJourney(state,lesson));
   const done=state.ideaPolicy?state.completed===true:[1,2].every(n=>ideaPassed(bodyView(state,n),2));
   if(trafficHandoff){
     syncFixedWritingBar(done&&state.steps.outline?.status==='passed'&&!conflict&&!Object.keys(dirty).length&&!outlineWritingAccessLost);
     const button=$('lesson5-continue-writing');
     if(button)button.onclick=()=>void continueLesson5Writing();
   }
   $('completion').hidden=!done;renderRegion('completion',done?'<section class="completed"><span class="badge passed">✓ Cả hai thân bài đã hoàn thiện</span><h2>Handout Lesson '+lesson.number+' đã hoàn tất</h2><p>Bạn có thể xem lại nội dung và từ vựng trong bảng cuối của từng thân bài.</p></section>':'');
  }else{
  renderRegion('sections',isWhole(lesson)?wholeSections(state,{field,comments,stepCard}):`<section class="section-group" id="topic"><div class="group-header"><div><span class="group-number" aria-hidden="true">1</span><h2>Ý tưởng & Topic sentence</h2><p>Chốt cả hai idea trước khi phát triển từng ý.</p></div></div>${stepCard('topic')}</section><section class="section-group" id="idea1"><div class="group-header"><div><span class="group-number" aria-hidden="true">2</span><h2>Hoàn thiện ý 1</h2><p>Chốt B → kiểm A → xây X → mở từ vựng.</p></div><span class="badge ${ideaPassed(state,1)?'passed':''}">${ideaPassed(state,1)?'✓ Đã đạt':'Làm từng bước'}</span></div>${['b1','a1','x1'].map(stepCard).join('')}${vocabulary(1)}${ideaPassed(state,1)&&!state.idea2Open?'<div class="next-idea"><div><strong>Ý 1 đã hoàn thiện.</strong><p>Giữ nguyên ba điểm đã đạt và bắt đầu ý tiếp theo.</p></div><button class="primary" id="next-idea">Tiếp tục với ý 2 →</button></div>':''}</section>${state.idea2Open?`<section class="section-group" id="idea2"><div class="group-header"><div><span class="group-number" aria-hidden="true">3</span><h2>Hoàn thiện ý 2</h2><p>Tiếp tục quy trình B → A → X với idea thứ hai.</p></div></div>${['b2','a2','x2'].map(stepCard).join('')}${vocabulary(2)}</section>`:state.ideaPolicy?.autoOpen?'<div id="idea2" class="lock-note">◌ Ý 2 sẽ tự mở khi Ý 1 đạt.</div>':'<div id="idea2" class="lock-note">◌ &nbsp; Ý 2 sẽ mở sau khi bạn hoàn thiện ý 1 và nhấn tiếp tục.</div>'}`);
  const topicDone=state.steps.topic.status==='passed',oneDone=ideaPassed(state,1),twoDone=ideaPassed(state,2);
  $('journey-nav').innerHTML=[['prompt','Đề bài','Đọc đề','?',false,true],['topic','Ý tưởng & Topic','Chốt cả hai idea','1',topicDone,true],['idea1','Lập luận ý 1',isWhole(lesson)?'Check cả chuỗi':'B → A → X','2',oneDone,topicDone],['idea2','Lập luận ý 2',isWhole(lesson)?'Check cả chuỗi':'B → A → X','3',twoDone,state.idea2Open]].map(([id,title,sub,num,done,enabled])=>`<button class="nav-item ${done?'done':''} ${id==='topic'&&!topicDone||id==='idea1'&&topicDone&&!oneDone||id==='idea2'&&state.idea2Open?'active':''}" data-target="${id}" ${enabled?'':'disabled'}><span>${done?'✓':num}</span><span>${title}<small>${sub}</small></span></button>`).join('');
  $('completion').hidden=!twoDone;
  if(twoDone)$('completion').innerHTML=renderRecap({...state,body:lesson.body||2});
  if(fixedWritingBar)syncFixedWritingBar(twoDone&&!!writingHandoff?.writingUrl&&((!lesson9&&!state.ideaPolicy)||!outlineWritingAccessLost&&!conflict&&!Object.keys(dirty).length));
  if(!fixedWritingBar&&twoDone&&(lesson5||lesson7)&&writingHandoff?.writingUrl)$('completion').insertAdjacentHTML('afterbegin',lesson7?
   '<section class="next-idea"><div><strong>Dàn ý Thân bài 2 đã đạt.</strong><p>Dùng các ý đã chốt để viết Mở bài và Thân bài 2.</p><p id="lesson5-writing-error" role="status"></p></div><button type="button" id="lesson5-continue-writing" class="primary">Xác nhận dàn ý và sang viết →</button></section>':
   '<section class="next-idea"><div><strong>Dàn ý Thân bài 2 đã đạt.</strong><p>Em hãy viết đoạn văn dựa trên các ý đã chốt.</p><p id="lesson5-writing-error" role="status"></p></div><button type="button" id="lesson5-continue-writing" class="primary">Tiếp tục viết Thân bài 2 →</button></section>');
  if(isWhole(lesson))$('journey-nav').insertAdjacentHTML('beforeend',`<button class="nav-item ${twoDone?'done':''}" data-target="completion" ${twoDone?'':'disabled'}><span>${twoDone?'✓':'4'}</span><span>Bảng cuối<small>Nội dung & từ vựng chung</small></span></button>`);
  }
  for(const f of document.querySelectorAll('[data-thread-reply]'))if(replyDrafts.has(f.dataset.threadReply)){
   const d=replyDrafts.get(f.dataset.threadReply);f.elements.body.value=d.body;
   if(d.id)f.dataset.replyId=d.id;if(d.sentBody!==undefined)f.dataset.replyBody=d.sentBody;
  }
  for(const id of openSteps)if($(id))$(id).open=true;
  for(const item of document.querySelectorAll('details.comment.history[data-history]'))if(historyStates.has(item.dataset.history))item.open=historyStates.get(item.dataset.history);
  checkFeedback.sync(state.responses,state.ref);
  syncWritingPrompt();
  syncLesson5Writing();
  renderLesson4Progress();
  renderHomeworkIdeas();
  renderLesson7Transfer();
  if(lesson.activity==='lesson8')renderFashionTransfer();
  if(lesson.activity==='lesson9')renderFashionContext();
  updateProgress();
}
function updateProgress(){
 if(!state.ideaPolicy){$('writing-progress')?.remove?.();return;}
 const host=$('sections');
 if(!host)return;
 let box=$('writing-progress');
 const html=progressSummary(state,{conflict,dirty:!!Object.keys(dirty).length,accessLost:outlineWritingAccessLost});
 if(!html){box?.remove();return;}
 if(!box){box=document.createElement('div');box.id='writing-progress';host.after(box);}
 renderRegion(box.id,html);
}
function jumpTo(id){
 const section=$(id);
 if(!section)return;
 const details=section.closest('details');
 if(details)details.open=true;
 const control=section.matches('button,select,textarea,[tabindex]')?section:section.querySelector('textarea:not(:disabled),select:not(:disabled),button:not(:disabled)');
 (control||section).focus?.({preventScroll:true});
 section.scrollIntoView({behavior:'auto',block:section.matches('textarea,select')?'center':'start'});
}
async function chooseDepth(button){
 const b=Number(button.dataset.depth||button.dataset.two);
 if(!state.ideaPolicy?.depth?.includes(b)||busy&&!saveInFlight||conflict||editingLocked||button.disabled)return;
 const epoch=generation,ref=state.ref,two=!!button.dataset.two;
 editingLocked=true;button.disabled=true;
 fieldControls().forEach(el=>el.disabled=true);
 try{
   if(!await flush()||epoch!==generation||ref!==state.ref)return;
   busy=true;mutationVersion++;
   const request={bodyIndex:b,baseVersion:state.version,requestId:crypto.randomUUID()};
   const response=two?await api.edit(ref,{...request,action:'useTwo'}):await api.check(ref,{...request,section:bodyKey(b,'depth')});
   if(epoch!==generation||ref!==state.ref)return;
   apply(response.session);note('');
   if(two)jumpTo('step-'+bodyKey(b,'si2'));
 }catch(error){
   if(epoch!==generation||ref!==state.ref)return;
   if([401,403,409].includes(error.status)){failure(error);return;}
   // A lost response may already have queued the Check. Read before offering a retry.
   try{
     const current=await api.read(ref);
     if(epoch!==generation||ref!==state.ref)return;
     if(current.session.version!==state.version){failure({status:409});return;}
     apply(current.session);
     if(!state.depthPaused&&!['pending','passed'].includes(state.steps[bodyKey(b,'depth')]?.status))
       note('Chưa nhận được kết quả. Nội dung đã lưu. Em có thể Check lại.');
   }catch(err){if(epoch===generation&&ref===state.ref)failure(err);}
 }finally{
   if(epoch===generation&&ref===state.ref){
     busy=false;editingLocked=false;button.disabled=false;
     fieldControls().forEach(el=>{el.disabled=conflict||!canChangeField(el.dataset.field);});
     schedulePoll();
   }
 }
}
function watchFirst(key){
 if(!state.ideaPolicy?.autoOpen||!['si1','x1'].includes(localKey(key)))return;
 const viewport=trafficHandoff&&window.frameElement?window.parent:window;
 pendingJump={ref:state.ref,key,scroll:viewport.scrollY};
}
function finishJump(s){
 const request=pendingJump;
 if(!request||s.steps[request.key]?.status==='pending')return;
 pendingJump=null;
 if(request.ref!==s.ref||s.steps[request.key]?.status!=='passed'||state.steps[request.key]?.status==='passed')return;
 const before=$('step-'+request.key),r=before?.getBoundingClientRect();
 const frame=trafficHandoff&&window.frameElement,viewport=frame?window.parent:window;
 const offset=frame?frame.getBoundingClientRect().top:0;
 if(!r||r.bottom+offset<0||r.top+offset>viewport.innerHeight||Math.abs(viewport.scrollY-request.scroll)>120||
    document.hidden||document.activeElement!==document.body&&!before.contains(document.activeElement))return;
 const b=bodyIndexOf(request.key);
 return b?s.ideaPolicy?.depth?.includes(b)?'choice-body'+b:'step-body'+b+'_si2':isWhole(lesson)?'step-si2':'step-b2';
}
function renderFashionTransfer(){
 const complete=lesson6CompletionConfirmed(state,conflict||Object.keys(dirty).length>0);
 if(complete&&!fashionTargetRead&&Date.now()-fashionTargetCheckedAt>15000){
  const ref=state.ref,epoch=generation;
  const current=()=>ref===state.ref&&epoch===generation;
  fashionTargetCheckedAt=Date.now();
  fashionTargetRead=api.fashionHandoutOffer().then(result=>{
   if(current())fashionTargetReady=result.available===true;
  }).catch(()=>{
   if(current())fashionTargetReady=false;
  }).finally(()=>{
   if(current()){fashionTargetRead=null;renderFashionTransfer();}
  });
 }
 $('completion').hidden=!complete;
 if(complete&&!$('completion').childElementCount)mountLesson6Completion($('completion'),8);
 if(!fashionTransferRegion&&fashionTargetReady&&complete)fashionTransferRegion=mountLesson9Transfer($('workspace'),async()=>{
  const ref=state.ref,epoch=generation,sourceVersion=state.version;
  const current=()=>epoch===generation&&ref===state.ref&&sourceVersion===state.version&&
    lesson6CompletionConfirmed(state,conflict||Object.keys(dirty).length>0);
  if(!current())throw Error('LESSON9_SOURCE_CHANGED');
  const reply=await api.transferFashionHandout(ref,{sourceVersion,requestId:crypto.randomUUID()});
  const url=new URL(reply.url);
  const target=url.searchParams,source=new URLSearchParams(location.search).get('assignment');
  if(url.origin!==location.origin||!url.pathname.endsWith('/writing-handouts/lesson9/')||
    target.get('assignment')!==source||target.get('from')!=='lesson8'||target.get('mode')!=='student'||
    target.get('workspace')!=='k67'||target.has('documentId'))throw Error('HANDOFF_TARGET_CHANGED');
  if(current()){
   globalThis.handout67WritingHandoff.prepareLesson9();
   location.assign(url.href);
  }
 });
 fashionTransferRegion?.({eligible:fashionTargetReady,version:state.version},complete,state.version,state.ref);
}
function renderFashionContext(){
 let region=$('fashion-ideas-source');
 const context=state.fashionIdeas; if(!context){region?.remove();return;}
 if(context.sourceChanged)fashionChangedSourceRef=state.ref;
 if(!region){
  region=document.createElement('aside');
  region.id='fashion-ideas-source';
  region.className='answer-card';
  $('prompt').after(region);
 }
 const paragraphs=[
  ['Thông điệp Why từ Lesson 8',context.whyMessage],
  ['Tham chiếu cho Mở bài và Kết bài',[({positive:'Tích cực',negative:'Tiêu cực'})[context.effects?.stance],context.effects?.message,...(context.effects?.ideas||[])].filter(Boolean).join(' · ')],
  ...(fashionChangedSourceRef===state.ref?[['Dàn ý đang xem','Lesson 8 đã thay đổi sau lần chuyển. Bài đang làm giữ các ý đã chuyển lúc đầu.']]:[]),
 ];
 for(const [index,[label,value]] of paragraphs.entries()){
  if(!region.children[index]){
   const line=document.createElement('p'),title=document.createElement('strong');
   title.textContent=label+' · ';
   line.append(title,document.createTextNode(''));
   region.append(line);
  }
  const text=region.children[index].lastChild;
  if(text.data!==value)text.data=value;
 }
}
let classroomLesson7Offer;
function readClassroomLesson7Offer(){
 const offer={ref:state.ref,version:state.version,epoch:generation,result:null};
 classroomLesson7Offer=offer;
 void api.lesson7HandoutOffer().then(result=>{
  if(classroomLesson7Offer!==offer||generation!==offer.epoch||state.ref!==offer.ref||state.version!==offer.version)return;
  offer.result=result;
  renderLesson7Transfer();
 }).catch(error=>{
  if(classroomLesson7Offer===offer&&![401,403,404].includes(error.status))
   setTimeout(()=>{if(classroomLesson7Offer===offer){classroomLesson7Offer=null;renderLesson7Transfer();}},15000);
 });
}
function lesson7TransferOffer(){
 if(!writingHandoff?.classroomLesson6)return state.lesson7Transfer;
 const saved=classroomLesson7Offer;
 return saved?.ref===state.ref&&saved.version===state.version&&saved.epoch===generation?saved.result:null;
}
function renderLesson7Transfer(){
 if(!lesson6||!state.ref)return;
 const complete=lesson6CompletionConfirmed(state,conflict||Object.keys(dirty).length>0);
 const completion=$('completion');
 if(complete&&!completion.firstChild)mountLesson6Completion(completion);
 completion.hidden=!complete;
 if(!writingHandoff?.prepareLesson7)return;
 if(complete&&writingHandoff.classroomLesson6&&
   (classroomLesson7Offer?.ref!==state.ref||classroomLesson7Offer.version!==state.version||classroomLesson7Offer.epoch!==generation))
  readClassroomLesson7Offer();
 const offer=lesson7TransferOffer();
 if(!showLesson7Bridge&&!lesson7TransferEligible(offer,complete,state.version))return;
 showLesson7Bridge||=mountLesson7Transfer($('workspace'),async()=>{
  const ref=state.ref,epoch=generation,offer=lesson7TransferOffer();
  const canTransfer=()=>epoch===generation&&ref===state.ref&&
   lesson7TransferEligible(offer,lesson6CompletionConfirmed(state,conflict||Object.keys(dirty).length>0),state.version);
  if(!canTransfer()||!await flush()||!canTransfer())throw Error('LESSON7_SOURCE_CHANGED');
  const url=writingHandoff.prepareLesson7();
  await api.transferLesson7(ref,{sourceVersion:offer.version,requestId:crypto.randomUUID()});
  if(canTransfer())location.assign(url);
 });
 showLesson7Bridge(offer,complete,state.version,state.ref);
}
function renderLesson7Ideas(){
 let region=$('lesson7-ideas-source');
 if(!region){region=document.createElement('p');region.id='lesson7-ideas-source';region.className='fine-print';$('prompt').after(region);}
 const source=state.lesson7IdeaSource;
 const stance={agree:'Đồng ý',disagree:'Không đồng ý',partly_agree:'Đồng ý một phần'}[source?.stance];
 const text=source?`Đã điền ${source.fields.map(key=>labels[key]).join(' và ')} từ Thân bài 2 của Homework Lesson 6.${stance?' Lập trường ở Homework · '+stance+'.':''}${state.responses.idea2?'':state.ideaPolicy?' Bài 6 đã hoàn thành. Em bổ sung Ý 2 ngay ở Bài 7 để luyện viết Thân bài 2.':' Bạn có thể bổ sung Idea 2 ở dưới.'}`:
  'Bạn có thể nhập ý trực tiếp. Để lấy ý đã chốt, hãy mở Homework Lesson 6 từ Docs cá nhân.';
 if(region.textContent!==text)region.textContent=text;
}
let lesson5Offer;
function readLesson5Offer(ref,version,epoch){
 const offer={ref,version,epoch,available:false};
 lesson5Offer=offer;
 void api.lesson5HandoutOffer().then(result=>{
  if(lesson5Offer!==offer||generation!==epoch||state.ref!==ref||state.version!==version)return;
  offer.available=result.available===true;
  renderHomeworkIdeas();
 }).catch(error=>{
  if(lesson5Offer===offer&&![401,403,404].includes(error.status))
   setTimeout(()=>{if(lesson5Offer===offer){lesson5Offer=null;renderHomeworkIdeas();}},15000);
 });
}
function renderHomeworkIdeas(){
 if(lesson7&&state.ref){renderLesson7Ideas();return;}
 if(lesson5&&state.ref){
  let region=$('homework-ideas-transfer');
  if(!region){
   region=document.createElement('div');
   region.id='homework-ideas-transfer';
   $('save-state').after(region);
  }
  const source=state.lesson5IdeaSource;
  const text=source?`${source.fields.map(key=>labels[key]).join(', ')} được điền ban đầu từ ${source.status==='checked'?'Homework Lesson 4':'nháp Homework Lesson 4'}.`:'Bạn có thể nhập ý trực tiếp. Nếu muốn lấy ý đã chuẩn bị, '+homeworkHelp;
  if(region.textContent!==text)region.textContent=text;
  region.hidden=state.steps.topic.status==='passed'&&!source;
  return;
 }
 if(lesson.activity!=='lesson4')return;
 const classroom=Boolean(writingHandoff?.prepareLesson5);
 const complete=['body1_topic','body2_topic'].every(key=>state.steps[key]?.status==='passed');
 const offered=lesson5Offer?.ref===state.ref&&lesson5Offer?.version===state.version&&lesson5Offer?.epoch===generation;
 if(classroom&&state.ref&&complete&&!offered&&!conflict&&!Object.keys(dirty).length)
  readLesson5Offer(state.ref,state.version,generation);
 const eligible=Boolean(state.ref&&writingHandoff?.verifiedDocsStudent&&
  (classroom?complete&&offered&&lesson5Offer.available:state.lesson5IdeaAvailable));
 if(!lesson4TransferBar&&!eligible)return;
 lesson4TransferBar||=mountFixedHandoff($('workspace'),{
  id:'homework-ideas-transfer',title:'Có thể đưa ý Thân bài 2 sang Lesson 5',
  label:'Đưa ý sang Lesson 5 →',progress:'Đang đưa ý sang Lesson 5…',transfer:transferLesson4Ideas,
  failure:error=>error.message==='LESSON5_TICKET_UNAVAILABLE'
   ?'Chưa thể lấy ý. Hãy kiểm tra bài đã lưu và lớp đã được mở Lesson 5.'
   :'Chưa chuyển được ý. Bài Lesson 4 vẫn được giữ; hãy thử lại.',
 });
 lesson4TransferBar(eligible,state.ref+':'+state.version);
}
async function transferLesson4Ideas(){
 const ref=state.ref,epoch=generation;
 if(!await flush()||epoch!==generation||ref!==state.ref)throw Error('DRAFT_UNSAVED');
 if(writingHandoff.prepareLesson5){
  const version=state.version;
  const current=()=>epoch===generation&&ref===state.ref&&state.version===version&&!conflict&&!Object.keys(dirty).length;
  if(!current()||lesson5Offer?.ref!==ref||lesson5Offer.version!==version||!lesson5Offer.available)
   throw Error('LESSON5_SOURCE_CHANGED');
  writingHandoff.prepareLesson5();
  const next=await api.transferLesson5Handout(ref,{sourceVersion:version,requestId:crypto.randomUUID()});
  if(!current())throw Error('LESSON5_SOURCE_CHANGED');
  const url=new URL(next.url);
  if(url.origin!==location.origin||!url.pathname.endsWith('/writing-handouts/lesson5/')||url.searchParams.get('from')!=='lesson4')
   throw Error('HANDOFF_TARGET_CHANGED');
  location.assign(url.href);return;
 }
 if(!state.lesson5IdeaAvailable)throw Error('DRAFT_UNSAVED');
 const version=state.version;
 const current=()=>epoch===generation&&ref===state.ref&&version===state.version&&
  state.lesson5IdeaAvailable&&!conflict&&!Object.keys(dirty).length;
 if(writingHandoff.lesson5Entry){
  const next=await writingHandoff.lesson5Entry({studentRef:state.studentRef,classRef:state.classRef})
   .catch(error=>error.status===404?{status:'not_registered'}:Promise.reject(error));
  if(!current())throw Error('LESSON5_SOURCE_CHANGED');
  if(['ready','pending_docs'].includes(next.status)){
   const url=new URL(next.url);
   if(url.origin!==location.origin||!url.pathname.endsWith('/homework-writing/'))throw Error('HANDOFF_TARGET_CHANGED');
   location.assign(url.href);return;
  }
 }
 const result=await api.read(ref);
 if(!current()||result.session?.ref!==ref||result.session.version!==version)throw Error('LESSON5_SOURCE_CHANGED');
 if(!result.lesson5IdeaTicket)throw Error('LESSON5_TICKET_UNAVAILABLE');
 sessionStorage.setItem(homeworkTransferKey,JSON.stringify({
  ticket:result.lesson5IdeaTicket,classRef:state.classRef,studentRef:state.studentRef
 }));
 location.assign(new URL('../lesson5/',location.href));
}
function renderLesson4Progress() {
 if(!sharePractice||!state.ref)return;
 let region=$('lesson4-progress');
 if(!region){
  region=document.createElement('div');
  region.id='lesson4-progress';
  $('save-state').after(region);
  region.innerHTML='<span role="status" aria-live="polite" aria-atomic="true"></span><a hidden target="_blank" rel="noopener noreferrer">Mở Homework Docs</a>';
 }
 const steps=[state.steps.body1_topic,state.steps.body2_topic];
 const passed=steps.map(step=>step?.status==='passed');
 const count=passed.filter(Boolean).length;
 const complete=count===2&&(!(lesson6||lesson8)||state.completed===true);
 const current=docsProgress?.ref===state.ref&&docsProgress.version===state.version&&(!(lesson6||lesson8)||docsProgress.completed===complete)&&
  passed.every((value,n)=>docsProgress.passed?.[n]===value&&docsProgress.jobs?.[n]===(steps[n]?.history?.at(-1)?.jobRef||null));
 const synced=current&&docsProgress.state==='applied';
 const message=complete?(lesson6?'':'Bạn đã hoàn thành Writing Lesson '+lesson.number+'. Cả hai thân bài đều đạt.'):
   count===2?'Đã Check 2 thân · Cần bổ sung dàn ý.':
   count===1?'1/2 thân bài đạt.':'';
 const detail=!count?'':synced?' Đã cập nhật Homework Docs.':
   current&&docsProgress.state==='blocked'?' Homework Docs cần được kiểm tra trước khi cập nhật.':
   current&&docsProgress.state==='retry'?' Homework Docs chưa cập nhật được. Hệ thống đang thử lại.':
   docsProgress?.state==='unavailable'?' Chưa xác nhận được trạng thái Homework Docs.':
   count===2?' Hệ thống sẽ tự cập nhật Homework Docs.'+(lesson6?'':' Bạn có thể đóng trang.'):'';
 const status=region.querySelector('[role="status"]');
 const text=message+detail;
 if(status.textContent!==text)status.textContent=text;
 const link=region.querySelector('a');
 if(synced&&/^https:\/\/docs\.google\.com\/document\/d\/[A-Za-z0-9_-]+\/edit\?tab=[\w.%-]+$/.test(docsProgress.docsUrl||'')){
  if(link.getAttribute('href')!==docsProgress.docsUrl)link.href=docsProgress.docsUrl;
  link.hidden=false;
 }else link.hidden=true;
 region.hidden=!text;
}
async function readLesson4Docs(ref,epoch) {
 if(!sharePractice||docsRead||!state.steps||!['body1_topic','body2_topic'].some(key=>state.steps[key]?.status==='passed'))return;
 const request=api.docsProgress();
 docsRead=request;
 try{
  const result=await request;
  if(epoch===generation&&ref===state.ref){docsProgress=result;renderLesson4Progress();}
 }catch {
  if(epoch===generation&&ref===state.ref&&!docsProgress){docsProgress={state:'unavailable'};renderLesson4Progress();}
 }finally{
  if(docsRead===request)docsRead=null;
 }
}
let writingPrompt,acknowledgedWriting,writingHandoffInFlight=false;
let triedLesson5Writing='';
let writingBar;
let writingBarRef;
let outlineWritingAccessLost=false;
function syncFixedWritingBar(visible){
 if(!writingBar){
  if(!visible)return;
  const title=(trafficHandoff||fixedOutlineWritingBar)?'Dàn ý hai thân bài đã đạt':lesson9?'Dàn ý Thân bài 1 đã đạt':'Dàn ý Thân bài 2 đã đạt';
  const nextStep=trafficHandoff?'Tiếp theo, viết cả bài.':fixedOutlineWritingBar?'Tiếp theo, viết Mở bài.':lesson5?'Tiếp theo, viết Thân bài 2.':lesson9?'Tiếp theo, viết Mở bài, Thân bài 1 và Kết bài.':'Tiếp theo, viết Mở bài và Thân bài 2.';
  const label=fixedOutlineWritingBar?'Xác nhận dàn ý và viết Mở bài':lesson5?'Tiếp tục viết Thân bài 2':'Xác nhận dàn ý và sang viết';
  writingBar=document.createElement('section');
  writingBar.className='lesson7-writing-bar';
  writingBar.setAttribute('aria-labelledby','lesson7-writing-title');
  writingBar.innerHTML=`
   <div class="lesson7-writing-inner">
    <div class="lesson7-writing-message">
     <span class="lesson7-writing-check" aria-hidden="true">✓</span>
     <div>
      <p id="lesson7-writing-title">${title}</p>
      <p class="lesson7-writing-detail">${nextStep}</p>
      <p id="lesson5-writing-error" role="status"></p>
     </div>
    </div>
    <button type="button" id="lesson5-continue-writing" class="primary" ${fixedOutlineWritingBar?'data-continue-writing':''}>
     ${label} <span aria-hidden="true">→</span>
    </button>
   </div>`;
  $('workspace').append(writingBar);
  new ResizeObserver(()=>{
   document.documentElement.style.setProperty('--lesson7-writing-height',Math.ceil(writingBar.getBoundingClientRect().height)+'px');
  }).observe(writingBar);
 }
 if(!visible||writingBarRef!==state.ref){
  const error=$('lesson5-writing-error');
  restoreWritingDetail(error);
  error.textContent='';
 }
 writingBarRef=state.ref;
 writingBar.hidden=!visible;
}
function syncLesson5Writing(){
 const button=$('lesson5-continue-writing');
 if(!button||!(lesson5||lesson7||lesson9)||!writingHandoff?.writingUrl||!ideaPassed(state,2))return;
 button.onclick=()=>void continueLesson5Writing();
 const key=state.ref+':'+state.version;
 if(lesson7||lesson9||writingHandoff.reviewOutline||triedLesson5Writing===key||conflict||Object.keys(dirty).length)return;
 triedLesson5Writing=key;
 queueMicrotask(()=>void continueLesson5Writing());
}
const writingOutlineReady=()=>trafficHandoff?
  state.steps.outline?.status==='passed'&&(state.ideaPolicy?state.completed===true:[1,2].every(body=>ideaPassed(bodyView(state,body),2))):
  ideaPassed(state,2);
async function continueLesson5Writing(){
 if(writingHandoffInFlight||!writingOutlineReady())return;
 const epoch=generation,ref=state.ref;
 let baseVersion,mutation;
 writingHandoffInFlight=true;
 try{
  if(!await flush()||epoch!==generation||ref!==state.ref||!writingOutlineReady())return;
  baseVersion=state.version;mutation=mutationVersion;
  const result=await api.handoff(ref,{baseVersion});
  if(epoch!==generation||ref!==state.ref||(lesson9||trafficHandoff||state.ideaPolicy)&&(state.version!==baseVersion||mutationVersion!==mutation||Object.keys(dirty).length||conflict||outlineWritingAccessLost||writingHandoff.isCurrent?.()===false))return;
  if(result.url!==writingHandoff.writingUrl)throw Error('HANDOFF_TARGET_CHANGED');
  if(trafficHandoff)writingHandoff.openWriting(result.url);else location.assign(result.url);
 }catch(failure){
  if(epoch!==generation||ref!==state.ref||writingHandoff?.isCurrent?.()===false)return;
  if((lesson9||trafficHandoff||state.ideaPolicy)&&[401,403].includes(failure.status)){outlineWritingAccessLost=true;syncFixedWritingBar(false);updateProgress();return;}
  const error=$('lesson5-writing-error');
  if(lesson.activity==='lesson13'&&trafficHandoff&&failure.outlineRejected){
   if(!error)return;
   if($('workspace')?.querySelector('.inline-edit-box'))return;
   const same=baseVersion===state.version&&mutation===mutationVersion&&
    !Object.keys(dirty).length&&!conflict&&!outlineWritingAccessLost;
   const limit=failure.outlineLimit;
   const missingLimit=same&&Number.isSafeInteger(baseVersion)&&limit?.baseVersion===baseVersion&&limit.missingField==='positionLimit';
   restoreWritingDetail(error);
   const detail=error.previousElementSibling;
   if(missingLimit&&detail?.classList.contains('lesson7-writing-detail')){
    detail.style.setProperty('display','none','important');
    detail.dataset.positionHint='1';
   }
   error.textContent=missingLimit
    ?'Điền ô “Giới hạn hoặc điều kiện” rồi xác nhận.'
    :'Dàn ý đã thay đổi. Em hãy kiểm và xác nhận lại bản hiện tại.';
   if(missingLimit)offerPositionRepair(error,epoch,ref,baseVersion);
   return;
  }
  if(!error)return;
  restoreWritingDetail(error);
  error.textContent=fixedWritingBar
   ? 'Chưa mở được màn viết. Hãy bấm lại để thử.'
   : 'Chưa mở được màn viết. Em hãy bấm Tiếp tục viết để thử lại.';
 }finally{writingHandoffInFlight=false;}
}
function offerPositionRepair(error,epoch,ref,version){
 const field=$('field-positionLimit');
 if(!field?.disabled||!error?.ownerDocument)return;
 const current=()=>epoch===generation&&ref===state.ref&&version===state.version&&
  lesson.activity==='lesson13'&&trafficHandoff&&writingHandoff?.isCurrent?.()!==false&&
  state.responses?.agreementLevel===AGREEMENT_LEVELS[2]&&!(state.responses.positionLimit??'').trim()&&
  !conflict&&!outlineWritingAccessLost&&!Object.keys(dirty).length&&
  field===$('field-positionLimit')&&field.disabled&&field.isConnected;
 if(!current())return;
 const action=error.ownerDocument.createElement('button');
 action.type='button';action.textContent='Sửa ô “Giới hạn hoặc điều kiện”';
 action.style.cssText='font:inherit;color:inherit;text-decoration:underline;background:none;border:0;padding:0;min-height:0';
 action.onclick=event=>{
  // The click opening this form is not a second action in the workspace.
  event.stopPropagation();
  if(!action.isConnected||!current()||busy||editingLocked||document.querySelector('.inline-edit-box'))return;
  const root=document.createElement('div');
  root.className='saved-field';
  const text=document.createElement('div');text.className='saved-text';
  const trigger=document.createElement('button');trigger.type='button';trigger.dataset.edit='positionLimit';
  root.append(text,trigger);field.closest('.student-field').after(root);
  const cancel=()=>{root.remove();if(action.isConnected)action.focus();else $('lesson5-continue-writing')?.focus();};
  openInline(trigger,{current,cancel});
  if(!root.querySelector('.inline-edit-box'))root.remove();
 };
 error.replaceChildren(action);
}
function restoreWritingDetail(error){
 const detail=error?.previousElementSibling;
 if(detail?.dataset.positionHint==='1'){
  detail.style.removeProperty('display');
  delete detail.dataset.positionHint;
  error.textContent='';
 }
}
function outlineWritingReady(){
 return state.ref&&outlineRelation(state)==='passed'&&!Object.keys(dirty).length&&!conflict&&!outlineWritingAccessLost;
}
function syncWritingPrompt(force=false){
 if(!outline||!writingHandoff||sharePractice)return;
 const ready=outlineWritingReady();
 if(fixedOutlineWritingBar){
  syncFixedWritingBar(ready&&!!writingHandoff.writingUrl);
  return;
 }
 if(!ready){
  if(writingPrompt?.open&&!writingHandoffInFlight)writingPrompt.close();
  return;
 }
 const key='handout-writing-ack:'+state.ref+':'+state.version;
 let acknowledged=acknowledgedWriting===key;
 try{acknowledged||=sessionStorage.getItem(key)==='1';}catch{}
 if(!force&&acknowledged)return;
 if(!writingPrompt){
  writingPrompt=document.createElement('dialog');
  writingPrompt.className='outline-writing-prompt';
  writingPrompt.setAttribute('aria-labelledby','outline-writing-prompt-title');
  writingPrompt.innerHTML='<h2 id="outline-writing-prompt-title">Nội dung 2 thân bài đã đạt chuẩn. Hãy viết mở bài dựa trên các nội dung này.</h2><p role="alert" hidden></p><button type="button" class="primary" autofocus>Xác nhận</button>';
  writingPrompt.addEventListener('cancel',event=>event.preventDefault());
  const button=writingPrompt.querySelector('button'),error=writingPrompt.querySelector('[role="alert"]');
  button.addEventListener('click',()=>void confirmWritingHandoff(button,error));
  document.body.append(writingPrompt);
 }
 if(!writingPrompt.open){
  writingPrompt.querySelector('[role="alert"]').hidden=true;
  writingPrompt.showModal();
 }
}
async function confirmWritingHandoff(button,error){
 if(writingHandoffInFlight||(fixedOutlineWritingBar&&!outlineWritingReady()))return;
 const epoch=generation,ref=state.ref;
 let approvedVersion,approvedMutation;
 const sameSession=()=>epoch===generation&&ref===state.ref;
 const sameOutline=()=>!fixedOutlineWritingBar||(outlineWritingReady()&&
  (approvedVersion===undefined||(state.version===approvedVersion&&mutationVersion===approvedMutation)));
 writingHandoffInFlight=true;button.disabled=true;error.hidden=true;
 try{
  if(!await flush()||!sameSession()||outlineRelation(state)!=='passed'||!sameOutline())throw Error('OUTLINE_NOT_READY');
  approvedVersion=state.version;approvedMutation=mutationVersion;
  const result=await api.handoff(ref,{baseVersion:approvedVersion});
  if(!sameSession()||!sameOutline())return;
  if(result.url!==writingHandoff.writingUrl)throw Error('HANDOFF_TARGET_CHANGED');
  writingHandoff.rememberVersion?.(approvedVersion);
  acknowledgedWriting='handout-writing-ack:'+state.ref+':'+approvedVersion;
  try{sessionStorage.setItem(acknowledgedWriting,'1');}catch{}
  location.assign(result.url);
 }catch(cause){
  if(!sameSession())return;
  if(fixedOutlineWritingBar&&[401,403].includes(cause.status)){handoutAccessLost();return;}
  if(!sameOutline())return;
  error.textContent=fixedOutlineWritingBar?'Chưa mở được màn viết. Hãy bấm lại để thử.':'Chưa mở được màn viết. Hãy bấm Xác nhận để thử lại.';
  error.hidden=false;
 }finally{writingHandoffInFlight=false;button.disabled=false;}
}
function hasReplyDraft(){return [...document.querySelectorAll('[data-thread-reply] textarea')].some(el=>el.value.trim());}
function revealThreads(refs){
 for(const ref of refs.split(',')){const el=$('thread-'+ref);if(!el)continue;el.closest('details')?.setAttribute('open','');el.classList.add('highlight-thread');}
 const first=$('thread-'+refs.split(',')[0]);first?.scrollIntoView({block:'center'});first?.querySelector('textarea')?.focus({preventScroll:true});
}
// Modal giữ nguyên ô đang viết, chờ biên nhận máy chủ rồi mới dựng lại nội dung.
function openFeature(button){
 if(button.dataset.edit){openInline(button);return;}
 if(busy||conflict||editingLocked||button.disabled)return;
 const field=button.dataset.edit,section=button.dataset.attest,epoch=generation,ref=state.ref;
 const dialog=document.createElement('dialog');dialog.className='feature-dialog';featureDialog=dialog;
 const title=field?'Edit · '+labels[field]:'Xác nhận lời đồng ý của giảng viên';
 dialog.setAttribute('aria-label',title);
 dialog.innerHTML=`<h3>${escape(title)}</h3>${field?`<p>Giữ trạng thái thông qua và các phần đã mở. Nếu sửa A/X/B, từ vựng của ý đó sẽ cập nhật lại.</p><label>Nội dung mới<textarea maxlength="4000" required>${escape(state.responses[field])}</textarea></label>`:`<p>Phần: ${escape(section==='topic'?'Topic Sentence':labels[section])}. Thao tác này được ghi là xác nhận của bạn về lời GV.</p><label class="permission"><input type="checkbox">Tôi đã được GV đồng ý miệng cho bỏ qua comment ở phần này.</label>`}<p class="error" role="alert" hidden></p><footer><button type="button" class="secondary" data-cancel>Hủy</button><button type="button" class="primary" data-submit ${field?'':'disabled'}>${field?'Lưu thay đổi':'Xác nhận và mở phần tiếp theo'}</button></footer>`;
 let requestBody=null,inFlight=false;
 const submit=dialog.querySelector('[data-submit]'),cancel=dialog.querySelector('[data-cancel]'),error=dialog.querySelector('.error');
 dialog.querySelector('input')?.addEventListener('change',e=>{submit.disabled=!e.target.checked;});
 const close=()=>{if(inFlight)return;dialog.close();};
 cancel.addEventListener('click',close);dialog.addEventListener('cancel',e=>{if(inFlight)e.preventDefault();});
 dialog.addEventListener('close',()=>{dialog.remove();if(featureDialog===dialog)featureDialog=null;if(epoch===generation)button.isConnected?button.focus():focusSection(section||ORDER.find(k=>FIELDS[k].includes(field)));});
 submit.addEventListener('click',async()=>{
  if(inFlight||epoch!==generation||ref!==state.ref)return;
  const value=field?dialog.querySelector('textarea').value:null;
  if(field&&!value.trim()){error.hidden=false;error.textContent='Nội dung đã chốt cần có chữ; bản cũ vẫn được giữ.';return;}
  inFlight=true;submit.disabled=true;cancel.disabled=true;error.hidden=true;
  if(!await flush()||epoch!==generation){inFlight=false;submit.disabled=false;cancel.disabled=false;error.hidden=false;error.textContent='Chưa lưu được bản nháp đang làm. Hãy kiểm kết nối hoặc đọc bản mới trước.';return;}
  busy=true;editingLocked=true;mutationVersion++;
  fieldControls().forEach(el=>el.disabled=true);
  if(!requestBody||(field&&requestBody.value!==value))requestBody={requestId:crypto.randomUUID(),baseVersion:state.version,...(field?{field,value}:{section,teacherPermission:true})};
  try{
   if(section)watchFirst(section);
   const result=field?await api.edit(ref,requestBody):await api.attest(ref,requestBody);
   if(epoch!==generation||ref!==state.ref)return;
   apply({...result.session,responses:{...result.session.responses,...dirty}});note('');inFlight=false;dialog.close();message(field?'Đã lưu thay đổi. Nội dung đã đồng bộ; trạng thái thông qua được giữ.':'Đã ghi xác nhận và mở phần tiếp theo.');
  }catch(e){if(epoch===generation){error.hidden=false;error.textContent=e.status===409?'Bài đã thay đổi. Nội dung chỉnh vẫn ở đây; hãy sao chép rồi đóng hộp và đọc bản mới.':e.status===401?'Phiên đã hết hạn. Giữ nội dung chỉnh và đăng nhập lại.':'Chưa xác nhận được kết quả lưu. Bạn có thể thử lại; nội dung nhập được giữ.';}}
  finally{inFlight=false;if(epoch===generation){busy=false;editingLocked=false;submit.disabled=false;cancel.disabled=false;fieldControls().forEach(el=>{el.disabled=conflict||!canChangeField(el.dataset.field);});schedulePoll();}}
 });
 document.body.append(dialog);dialog.showModal();dialog.querySelector('textarea,input')?.focus();
}
function focusSection(key){const el=$('step-'+key)||$(key);if(el){el.scrollIntoView({behavior:'auto',block:'start'});const text=el.querySelector('textarea:not(:disabled)');text?.focus({preventScroll:true});}}

function message(text){clearTimeout(toastTimer);$('toast').textContent=text;$('toast').hidden=false;toastTimer=setTimeout(()=>{$('toast').hidden=true;},6000);}
function note(text){$('connection-note').textContent=text;$('connection-note').hidden=!text;}
// A different remembered identity alone does not revoke this tab.
// Only the verified entry can invalidate its own session.
if(draft9){
 writingHandoff.onPause?.(()=>{
  clearTimeout(toastTimer);$('toast').hidden=true;
  const owner=scope9(),fields=[];
  for(const [key,value] of Object.entries(dirty)){
   const item=[labels[key]||key,value];
   if(lastInput9?.field===key&&lastInput9.ref===state.ref)fields.unshift([...item,lastInput9.end]);
   else fields.push(item);
  }
  lastInput9=undefined;
  const snapshot=owner&&fields.length?{owner,ref:state.ref,fields,stored:currentEditStored9()}:null;
  handoutAccessLost();
  return snapshot;
 });
 const recheck=()=>{if(state?.ref&&!entryRevoked9)entryCurrent();};
 for(const event of ['storage','focus','pageshow','visibilitychange'])window.addEventListener(event,recheck,true);
}
function entryCurrent(){
 if(writingHandoff?.attach&&!writingHandoff.isCurrent())return false;
 if(!draft9||active9())return true;
 handoutAccessLost();
 return false;
}
function handoutAccessLost(){
 if(draft9){
  generation++;clearTimeout(pollTimer);clearTimeout(saveTimer);api.setToken('');
  entryRevoked9=true;outlineWritingAccessLost=true;conflict=true;owned9=null;
  for(const id of ['earlier9-preview','compare-earlier9'])$(id)?.remove?.();
  $('restore-draft').hidden=true;$('read-latest').hidden=true;
  syncFixedWritingBar(false);
  const workspace=$('workspace');
  for(const node of workspace.querySelectorAll?.('.layout,.context')||[])node.hidden=true;
  note('Phiên không còn quyền mở dàn ý. Hãy mở lại từ Docs cá nhân của bạn.');
  return;
 }
 if(sharePractice){
  generation++;clearTimeout(pollTimer);clearTimeout(saveTimer);api.setToken('');
  window.dispatchEvent(new Event('reading67:access-revoked'));
  if(lesson6){$('completion').hidden=true;showLesson7Bridge?.(null,false);}
  if(lesson8){$('completion').hidden=true;fashionTargetReady=false;fashionTransferRegion?.(null,false);}
  const workspace=$('workspace');
  workspace.querySelector('.share-practice')?.setAttribute('hidden','');
  workspace.querySelector('.reading-practice-gate')?.setAttribute('hidden','');
  $('restore-draft').hidden=true;$('read-latest').hidden=true;
  note('Phiên không còn quyền mở dàn ý. Hãy mở lại từ Docs cá nhân của bạn.');
  return;
 }
 if(fixedOutlineWritingBar){outlineWritingAccessLost=true;syncWritingPrompt();}
 if(lesson9){outlineWritingAccessLost=true;syncFixedWritingBar(false);}
 const link=document.createElement('a');
 link.href=writingHandoff.writingUrl;link.textContent='Về cửa vào Writing';
 note('Phiên không còn quyền mở dàn ý. Bài đã lưu vẫn được giữ. ');
 $('connection-note').append(link);
}
function show(view){for(const id of ['identity','confirm','workspace'])$(id).hidden=id!==view;window.scrollTo({top:0});}
function draftKey(){
 // Leave unverified older drafts untouched at their original key.
 return 'izone-handout67:draft:'+state.ref+(draft9?':verified9':'');
}
function draftStorage(){return writingHandoff?.previewStorage||(state.lesson5IdeaSource?sessionStorage:localStorage);}
function readDraft(){
 if(draft9){
  if(!active9())return null;
  const raw=draftStorage().getItem(draftKey());
  if(!raw)return null;
  const previous=JSON.parse(raw);
  if(previous?.ref!==state.ref)return null;
  if(previous.owner!==scope9())return null;
  return raw;
 }
 return draftStorage().getItem(draftKey())||(state.lesson5IdeaSource?localStorage.getItem(draftKey()):null);}
function keepDraft(){try{
 if(draft9&&!active9())return false;
 // Check can fail before the learner restores a previous local draft.
 if(draft9&&!Object.keys(dirty).length)return Boolean(readDraft());
 const storage=draftStorage(),key=draftKey();
 const raw=JSON.stringify({ref:state.ref,...(draft9?{owner:scope9(),version:state.version}:{}),changes:{...dirty},responses:{...state.responses},savedAt:Date.now()});
 if(draft9)draft9.retainEarlier(storage,key,storage.getItem(key),owned9,scope9());
 storage.setItem(key,raw);
 if(draft9){owned9=raw;$('restore-draft').hidden=true;showEarlier9();}
 return true;}catch{message('Thiết bị chưa giữ được nháp. Hãy sao chép nội dung trước khi đóng trang.');return false;}}
function enqueue(action){const result=serial.then(action);serial=result.catch(()=>{});return result;}
function apply(value,fromBrainstorm=false){
 const target=finishJump(value);
 const refreshIdeas=!fromBrainstorm&&lesson.activity==='lesson3'&&writingHandoff?.attach&&state.version!==value.version;
 state=value;
 render();
 if(refreshIdeas)void writingHandoff.refresh();
 if(target)jumpTo(target);
}
function currentEditStored9(){
 try{
  const raw=readDraft();
  return Boolean(raw&&raw===owned9&&JSON.stringify(JSON.parse(raw).changes)===JSON.stringify(dirty));
 }catch{return false;}
}
function failure(error){
 if(!entryCurrent())return;
 const blocked=draft9?.saveBlock(error.message);
 if(blocked){
  rosterBlock=blocked;conflict=true;outlineWritingAccessLost=true;
  clearTimeout(saveTimer);
  const changed=Object.keys(dirty).length>0;
  const focused=document.activeElement;
  const field=focused?.dataset?.field?focused:$('field-'+Object.keys(dirty).at(-1));
  const stored=keepDraft();
  fieldControls().forEach(el=>el.disabled=true);
  $('read-latest').hidden=true;$('restore-draft').hidden=true;
  const reason=blocked==='removed'?'Bạn không còn trong danh sách lớp. Hãy nhờ giảng viên kiểm tra.':'Đang chờ kiểm tra danh sách lớp. Hãy thử mở lại sau.';
  const guidance=stored?'Nháp được giữ trên thiết bị. Khi có quyền, mở lại từ Docs cá nhân và chọn khôi phục nháp.':changed?'Hãy sao chép nội dung trước khi đóng trang.':'Đã tạm dừng thao tác trên bài.';
  note(reason+' '+guidance);
  $('save-state').textContent=blocked==='removed'?'Đã dừng lưu · Kiểm tra lớp':'Chờ kiểm tra lớp · Chưa lưu';
  const help=reason+' '+guidance;
  const checks=[...document.querySelectorAll('#workspace [data-check]')];
  for(const check of checks){
   check.disabled=true;
   const warning=document.createElement('p');
   warning.className='error';
   warning.id='save-block-'+check.dataset.check;
   warning.textContent=help;
   check.setAttribute('aria-describedby',warning.id);
   check.closest('.section-actions')?.after(warning);
  }
  const visible=checks.some(check=>{
   const box=$('save-block-'+check.dataset.check)?.getBoundingClientRect?.();
   return box&&box.height>0&&box.top>=0&&box.bottom<=window.innerHeight;
  });
  if(!visible&&field?.after){
   // The field may be visible while Check is below the mobile viewport.
   const hint=document.createElement('span');
   hint.id='save-block-field';
   hint.className='error';
   hint.setAttribute('role','alert');
   hint.style.cssText='display:block;font-size:14px;line-height:1.35;font-weight:400';
   hint.textContent=stored
    ?(blocked==='removed'?'Đã rời danh sách lớp. Nhờ giảng viên kiểm tra.':'Chờ kiểm tra lớp. Thử mở lại sau.')
      +' Nháp ở máy này. Khi có quyền, mở Docs cá nhân để khôi phục.'
    :help;
   field.after(hint);
   field.setAttribute('aria-describedby',hint.id);
   const rect=hint.getBoundingClientRect();
   if(rect.top<0||rect.bottom>window.innerHeight)message(help);
  }else if(!visible)message(help);
  if(fixedWritingBar)syncFixedWritingBar(false);
  return;
 }

 if(error.message==='IDEAS_REPEATED'||error.message==='EMPTY_RESPONSE'){
   note(error.message==='IDEAS_REPEATED'?'Em cần hai ý khác nhau. Hãy xem lại Ý 2.':'Em hãy điền đủ các ô bắt buộc trước khi Check.');
   return;
 }
 const unsaved9=draft9&&Object.keys(dirty).length&&!currentEditStored9();
 const copy9='Thiết bị chưa giữ được nháp. Hãy sao chép nội dung trước khi đóng trang.';
 if(error.status===409){conflict=true;fieldControls().forEach(el=>el.disabled=true);note(unsaved9?'Bài đã thay đổi ở tab khác. '+copy9:'Bài đã thay đổi ở tab khác. Nháp của bạn được giữ trên thiết bị. Đọc bản đã lưu trước khi tiếp tục.');$('read-latest').hidden=false;}
 else if(verifiedOpening&&[401,403].includes(error.status))handoutAccessLost();
 else if(error.status===401){note('Phiên đã hết hạn. Hãy chọn lại tên để mở bài đã lưu.');message('Bài đã lưu trên máy chủ vẫn được giữ.');}
 else {note(unsaved9?'Chưa kết nối được máy chủ. '+copy9:'Chưa kết nối được máy chủ. Nháp vẫn được giữ trên thiết bị; bạn có thể thử lại.');}
 $('save-state').textContent='Có nháp chưa lưu';
 if(fixedOutlineWritingBar)syncWritingPrompt();
 if(state.ideaPolicy){syncFixedWritingBar(false);updateProgress();}
}
async function flush(){
 clearTimeout(saveTimer);
 const epoch=generation;
 return enqueue(async()=>{
  if(epoch!==generation||!state.ref||conflict||!Object.keys(dirty).length)return !conflict;
  if(!entryCurrent())return false;
  if(sharePractice&&!window.ReadingSharePractice.isAccepted())return false;
  const changes={...dirty};busy=true;saveInFlight=true;mutationVersion++;
  const requestId=crypto.randomUUID();
  try {
   const result=await api.save(state.ref,{baseVersion:state.version,requestId,responses:changes});
   if(epoch!==generation||!entryCurrent())return false;
   state.version=result.session.version;
   for(const [key,value] of Object.entries(changes))if(dirty[key]===value)delete dirty[key];
   // Không render khi nhập để giữ con trỏ; đọc lại trạng thái nghiệp vụ khi không còn nháp.
   $('save-state').textContent=Object.keys(dirty).length?'Đang lưu…':writingHandoff?.previewStorage?'Đã lưu trên bản sao':'Đã lưu trên máy chủ';
   if(state.ideaPolicy&&!outline&&!Object.keys(dirty).length){state={...result.session};updateProgress();}
   if(outline){
    state={...result.session,responses:{...result.session.responses,...dirty}};
    if(!editingLocked&&!Object.keys(dirty).length){
     const focused=document.activeElement,field=focused?.dataset?.field;
     const expected=Object.hasOwn(changes,field)?state.responses[field]:null;
     const observe=focused?.tagName==='TEXTAREA'&&typeof expected==='string'&&expected.length>0&&focused.value===expected;
     render();
     if(observe&&$('field-'+field)?.value===''){
      void api.save(state.ref,{displayLoss:{operationId:requestId,version:state.version,field,build:saveLogBuild}}).catch(()=>{});
     }
    }
   }
   if(!Object.keys(dirty).length&&(!draft9||active9())){try{if(!draft9||draftStorage().getItem(draftKey())===owned9)draftStorage().removeItem(draftKey());owned9=null;}catch{}note('');}
   if(!Object.keys(dirty).length)void writingHandoff?.refresh?.();
   return true;
  }catch(error){if(epoch===generation)failure(error);return false;}
  finally{if(epoch===generation){busy=false;saveInFlight=false;}}
 });
}
function schedulePoll(){clearTimeout(pollTimer);if(!student)return;pollTimer=setTimeout(poll,4000);}
async function poll(){
 if(!entryCurrent())return;
 const epoch=generation,watermark=mutationVersion,ref=state.ref;
 try {
  if(!busy&&!conflict&&!featureDialog?.open&&!$('writing-check-dialog')&&!document.querySelector('.inline-edit-box')&&!hasReplyDraft()&&!Object.keys(dirty).length&&state.ref){
   const result=await api.read(ref,pollEtag);
   if(epoch===generation&&entryCurrent()&&watermark===mutationVersion&&ref===state.ref&&!busy&&!conflict&&!featureDialog?.open&&!$('writing-check-dialog')&&!document.querySelector('.inline-edit-box')&&!hasReplyDraft()&&!Object.keys(dirty).length&&result.session){
    if(JSON.stringify(result.session)!==JSON.stringify(state)){apply(result.session);note('');}
    pollEtag=result.etag;
   }
   if(epoch===generation&&ref===state.ref){
    void readLesson4Docs(ref,epoch);
    // The destination can become ready independently of the source session.
    if(lesson8&&!fashionTargetReady)renderFashionTransfer();
   }
  }
 }catch(error){if(epoch===generation&&entryCurrent()){if(draft9?.saveBlock(error.message))failure(error);else if(verifiedOpening&&[401,403].includes(error.status))handoutAccessLost();else note('Kết nối đang gián đoạn. Bài đã gửi vẫn được giữ; trang sẽ kiểm lại.');}}
 finally{if(epoch===generation)schedulePoll();}
}
async function openHandout(classRef,selectedStudent,isCurrent,ticket){
 const result=await api.open({activity:lesson.activity,classRef,studentRef:selectedStudent,...(ticket?{lesson5IdeaTicket:ticket}:{})});
 if(!isCurrent())return null;
 if(!result.token||!result.session?.ref||result.session.activity!==lesson.activity||result.session.classRef!==classRef||result.session.studentRef!==selectedStudent)
  throw Object.assign(Error('SESSION_OWNER_MISMATCH'),{status:403});
 return result;
}
async function startLesson5Verified(classRef,studentRef,isCurrent){
 if(new URLSearchParams(location.search).get('outline')==='local')return false;
 const query=new URLSearchParams({lesson5Class:classRef});
 const supported=await fetch('https://ducizone.ddns.net/homework-writing67-api/api/access/config?'+query,
  {cache:'no-store',signal:AbortSignal.timeout(2500)}).then(response=>response.ok?response.json():null).catch(()=>null);
 if(!isCurrent()||supported?.lesson5Writing!==true)return false;
 const url=new URL('../../homework-writing/',location.href);
 url.search=new URLSearchParams({mode:'student',workspace:'k67',lesson5:'entry'});
 try{sessionStorage.setItem('izone:lesson5-entry-selection',JSON.stringify({studentRef,classRef}));}
 catch{message('Trình duyệt chưa giữ được lựa chọn. Hãy mở bài từ Homework Docs của bạn.');return false;}
 location.assign(url.href);
 return true;
}
function displayHandout(result){
 rosterBlock=null;
 owned9=null;entryRevoked9=false;lastInput9=undefined;
 if(draft9){document.getElementById('earlier9-preview')?.remove();document.getElementById('compare-earlier9')?.remove();}
 outlineWritingAccessLost=false;
 if(lesson8){fashionTargetCheckedAt=0;fashionTargetReady=false;fashionTargetRead=null;fashionTransferRegion?.(null,false);}
 pendingJump=null;
 api.setToken(result.token);pollEtag=undefined;docsProgress=null;docsRead=null;dirty={};conflict=false;busy=false;saveInFlight=false;editingLocked=false;serial=Promise.resolve();state=result.session;
 $('learner-memory-note')?.remove();
 $('learner-label').textContent=names[student];show('workspace');render();note('');$('read-latest').hidden=true;
 if(sharePractice){
  const ref=state.ref,epoch=generation;
  const scoped=async action=>{
   try{return await action();}catch(error){
    if(epoch===generation&&[401,403].includes(error.status)){
     handoutAccessLost();
    }
    throw Object.assign(error,{code:error.message});
   }
  };
  mountLesson4Practice($('workspace'),{ref,flush,
   practice:()=>scoped(()=>api.practice(ref)),savePractice:body=>scoped(async()=>{
    const result=await api.savePractice(ref,body);
    if(!body.draftAction&&lesson8&&epoch===generation&&state.ref===ref&&result.status!=='accepted'){
     apply({...state,practice:result,completed:false,relation:'waiting'});
     schedulePoll();
    }
    return result;
   })},lesson.activity);
 }
 $('save-state').textContent=writingHandoff?.previewStorage?'Đã mở bản sao':'Đã mở bài từ máy chủ';
 try{$('restore-draft').hidden=!readDraft();showEarlier9();}catch{$('restore-draft').hidden=true;}
 schedulePoll();
}
async function enter({selection=null,pinned=false,transfer=null}={}){
 const epoch=++generation;const button=$('confirm-button');button.disabled=true;
 const selectedStudent=student,classRef=$('class-select').value;
 const isCurrent=()=>epoch===generation&&student===selectedStudent&&$('class-select').value===classRef;
 const context=selection?courseIdentity.automaticContext(selection):courseIdentity.prepare(selectedStudent,'');
 try {
  const saved=lesson5?readTab(homeworkResumeKey):null;
  if(lesson5&&!pinned&&!transfer&&(!saved||saved.classRef!==classRef||saved.studentRef!==selectedStudent)&&await startLesson5Verified(classRef,selectedStudent,isCurrent))return;
  if(!isCurrent())return;
  if(lesson5)api.setToken(saved?.classRef===classRef&&saved.studentRef===selectedStudent?saved.token:'');
  const result=await openHandout(classRef,selectedStudent,isCurrent,transfer?.ticket);
  if(!result)return;
  if(selection&&!courseIdentity.isCurrent(selection))throw new Error('IDENTITY_CHANGED');
  let memoryUnavailable=false;
  if(!pinned)await courseIdentity.commit(context,{automatic:Boolean(selection),remember:$('remember').checked}).then(value=>{
   memoryUnavailable=!['ok','empty'].includes(value.status);
  }).catch(()=>{memoryUnavailable=true;});
  if(epoch!==generation||student!==selectedStudent)return;
  courseIdentity.pin(selectedStudent,{classRef});
  displayHandout(result);
  if(memoryUnavailable){
   const notice=document.createElement('small');
   notice.id='learner-memory-note';
   notice.setAttribute('role','status');
   notice.textContent='Đã mở đúng người. Trình duyệt chưa nhớ tên cho bài khác.';
   $('learner-label').parentElement.append(notice);
  }
  if(lesson5&&result.session.lesson5IdeaSource){
   try{sessionStorage.setItem(homeworkResumeKey,JSON.stringify({classRef,studentRef:selectedStudent,token:result.token}));}catch{}
  }
  if(transfer)clearTab(homeworkTransferKey);
 }catch(error){
  if(epoch!==generation)return;
  if(transfer)clearTab(homeworkTransferKey);
  if(lesson5&&([401,403,409].includes(error.status)||transfer)){
   clearTab(homeworkResumeKey);
   if(await startLesson5Verified(classRef,selectedStudent,isCurrent)||!isCurrent())return;
   message('Chưa xác minh được bài Lesson 4. '+homeworkHelp);
  }else if(lesson7&&error.message==='LESSON7_HOMEWORK_AUTH_REQUIRED'){
   message('Bài đã nhận ý từ Homework. Hãy mở Lesson 6 từ Docs cá nhân rồi bấm chuyển để đọc lại.');
  }else message('Chưa mở được bài. Hãy thử lại; bài đã lưu vẫn được giữ.');
 }
 finally{button.disabled=false;}
}
// Only for the verified Lesson 3 entry which opts into Brainstorm.
function attachBrainstorm(){
 const blocked=()=>conflict||busy||editingLocked||saveInFlight||writingHandoffInFlight||
  outlineWritingAccessLost||Object.keys(dirty).length||featureDialog?.open||hasReplyDraft()||
  document.querySelector('.inline-edit-box,#writing-check-dialog')||!entryCurrent();
 const ref=state.ref;
 writingHandoff.attach({
  ref,
  lock(version){
   if(conflict||version!==state.version)throw Error('VERSION_CONFLICT');
   if(blocked())throw Error('DIRTY');
   busy=editingLocked=true;
   mutationVersion++;
   $('sections').inert=true;
   syncFixedWritingBar(false);
  },
  unlock(){
   busy=editingLocked=false;
   $('sections').inert=false;
   syncWritingPrompt();
  },
  async update(snapshot){
   if(snapshot.ref!==ref||state.ref!==ref||!Number.isSafeInteger(snapshot.version))throw Error('SESSION');
   if(snapshot.version===state.version)return;
   if(snapshot.version<state.version)throw Error('VERSION_CONFLICT');
   // A changed outline may invalidate Check. Read the whole native session before
   // restoring the official CTA instead of splicing new answers onto old results.
   const epoch=generation;
   this.lock(state.version);
   try{
    const {session}=await api.read(ref);
    if(epoch!==generation||!entryCurrent()||session?.ref!==ref||state.ref!==ref||
       session.studentRef!==state.studentRef||session.classRef!==state.classRef||
       session.activity!==lesson.activity)throw Error('SESSION');
    if(!Number.isSafeInteger(session.version)||session.version<snapshot.version)throw Error('VERSION_CONFLICT');
    pollEtag=undefined;
    apply(session,true);
    $('save-state').textContent='Đã lưu trên máy chủ';
    schedulePoll();
    if(session.version!==snapshot.version)void writingHandoff.refresh();
   }catch(error){
    if(epoch===generation&&entryCurrent())failure({status:409});
    throw error;
   }finally{
    if(epoch===generation&&entryCurrent())this.unlock();
   }
  },
  canLeave(version){
   if(!blocked()&&state.ref===ref&&version===state.version)return true;
   message(conflict||version!==state.version?'Đọc bản đã lưu trước khi tiếp tục.':'Hãy lưu xong nội dung đang chỉnh trước khi tiếp tục.');
   return false;
  },
  stop(){
   generation++;
   clearTimeout(pollTimer);clearTimeout(saveTimer);
   api.setToken('');
   student='';conflict=true;outlineWritingAccessLost=true;
  }
 });
}
async function openVerifiedHandout(){
 const epoch=++generation;
 verifiedOpening.querySelector('button')?.setAttribute('disabled','');
 try{
  const checkAccess=()=>{
   if(draft9&&writingHandoff.isCurrent&&!writingHandoff.isCurrent())
    throw Object.assign(Error('ACCOUNT_CHANGED'),{status:401});
  };
  checkAccess();
  const {classes}=await api.roster(lesson.activity);
  if(epoch!==generation)return;
  checkAccess();
  const room=classes?.length===1?classes[0]:null;
  const owner=room?.students?.length===1?room.students[0]:null;
  if(owner?.studentRef!==writingHandoff.verifiedDocsStudent||!room?.classRef||!owner.displayName)
   throw Object.assign(Error('VERIFIED_DOCS_OWNER_MISMATCH'),{status:403});
  const result=await openHandout(room.classRef,owner.studentRef,()=>epoch===generation);
  if(!result||epoch!==generation)return;
  checkAccess();
  student=owner.studentRef;names[student]=owner.displayName;
  if(lesson7)document.querySelector('[data-lesson-text="classLesson"]').textContent=room.classRef+' · Lesson 7';
  if(lesson9){
   const classLabel=document.querySelector('[data-lesson-text="classLesson"]');
   if(classLabel)classLabel.textContent=(room.className||room.classRef)+' · Lesson '+lesson.number;
  }
  displayHandout(result);
  if(lesson.activity==='lesson3'&&writingHandoff.attach)attachBrainstorm();
  if(writingHandoff.finishOpening)writingHandoff.finishOpening();
  else verifiedOpening.hidden=true;
  $('logout').hidden=true;
 }catch(error){
  if(epoch===generation)writingHandoff.showOpeningError(verifiedOpening,error,openVerifiedHandout);
 }
}
function students(){
 const row=classes.find(c=>c.classRef===$('class-select').value);
 $('student-select').innerHTML='<option value="">Chọn tên của bạn</option>'+(row?.students||[]).map(s=>`<option value="${escape(s.studentRef)}">${escape(s.displayName)}</option>`).join('');
}
courseIdentity.subscribe(()=>{if(student&&state.ref)message('Người đã nhớ vừa đổi ở tab khác. Bài tại đây vẫn giữ nguyên người và nháp.');});
async function autoSelectStudent(classOnly=''){
 const selectionVersion=generation;
 const own=courseIdentity.getPinned();
 if(own?.studentRef){
  const matches=classes.filter(c=>!own.classRef||c.classRef===own.classRef).flatMap(c=>c.students.filter(s=>s.studentRef===own.studentRef).map(s=>({c,s})));
  if(matches.length!==1){message('Chưa xác minh được người của tab này. Bài cũ được giữ.');return;}
  $('class-select').value=matches[0].c.classRef;students();student=own.studentRef;$('student-select').value=student;
  await enter({pinned:true});return;
 }
 const resolved=await courseIdentity.resolveAliases();
 if(selectionVersion!==generation)return;
 if(resolved.status!=='unique')return;
 const matches=classes.filter(c=>!classOnly||c.classRef===classOnly).flatMap(c=>c.students.flatMap(s=>resolved.aliases
  .filter(alias=>alias.studentRef===s.studentRef).map(alias=>({c,s,alias}))));
 if(matches.length!==1){message(matches.length?'Trình duyệt đã nhớ bạn. Chọn lớp của bài muốn mở; không cần chọn lại tên.':'Chưa có đúng hồ sơ được phép trong bài này. Danh tính đã nhớ được giữ; hãy kiểm tra link hoặc dùng Đổi người học.');return;}
 const {c,s,alias}=matches[0];$('class-select').value=c.classRef;students();student=s.studentRef;$('student-select').value=student;
 await enter({selection:{alias,resolution:resolved}});
}
async function changeStudent(){
 if(document.querySelector('.inline-edit-box')){message('Hãy lưu hoặc hủy nội dung đang chỉnh trước khi đổi người học.');return;}
 if(busy||editingLocked)return;
 if(!await flush()||Object.keys(dirty).length){message('Chưa lưu xong nháp; bài vẫn giữ nguyên người.');return;}
 if((await courseIdentity.forget()).status!=='empty'){message('Chưa bỏ được ghi nhớ. Bài và nháp vẫn được giữ.');return;}
 generation++;clearTimeout(pollTimer);clearTimeout(saveTimer);api.setToken('');pollEtag=undefined;student='';dirty={};state=createState(0,lesson);
 if(lesson5){clearTab(homeworkTransferKey);clearTab(homeworkResumeKey);}
 $('student-select').value='';show('identity');
}
async function bootstrap(){
 if(verifiedOpening)return openVerifiedHandout();
 try {
  if(!lesson.topic&&api.lesson){lesson=(await api.lesson(lesson.activity)).lesson;descriptions.a.instruction=lesson.aInstruction;}
  const classRef=document.body?.dataset?.classRef;
  classes=(await api.roster(lesson.activity)).classes.filter(c=>!classRef||c.classRef===classRef);
  if(!classes.length)throw new Error('CLASS_NOT_OPEN');
  for(const c of classes)for(const s of c.students)names[s.studentRef]=s.displayName;
  $('class-select').innerHTML=classes.map(c=>`<option value="${escape(c.classRef)}">${escape(c.className)}</option>`).join('');students();
  if(lesson5){
   const transfer=readTab(homeworkTransferKey);
   const entry=transfer||readTab(homeworkResumeKey);
   const room=classes.find(c=>c.classRef===entry?.classRef&&c.students.some(s=>s.studentRef===entry.studentRef));
   if(room){
    $('class-select').value=room.classRef;students();student=entry.studentRef;$('student-select').value=student;
    return enter({pinned:true,transfer});
   }
   if(transfer){clearTab(homeworkTransferKey);message('Lớp trong Homework chưa được mở Lesson 5.');}
  }
  try{await autoSelectStudent();}catch{message('Chưa kiểm được người đã nhớ. Bạn vẫn có thể chọn lớp và tên.');}
 }catch{message('Chưa tải được lớp. Hãy tải lại trang khi kết nối ổn định.');}
}
$('class-select').addEventListener('change',()=>{generation++;courseIdentity.invalidate();students();void autoSelectStudent($('class-select').value).catch(()=>message('Chưa kiểm được người đã nhớ; bạn có thể chọn tên.'));});
$('student-select').addEventListener('change',()=>{generation++;courseIdentity.invalidate();});
// Keep a partially clipped choice visible after font or viewport resizing.
// A saved draft, a background redraw or scrolling away must not recenter it.
if (typeof ResizeObserver !== 'undefined') {
 const workspace = $('workspace');
 let fontSize;
 function revealChoice(field){
  if(!field?.matches('select[data-field]') || !workspace.contains(field))return;
  const {top,bottom} = field.getBoundingClientRect();
  const margin = 8;
  if (bottom <= 0 || top >= innerHeight || bottom-top > innerHeight-2*margin) return;
  const delta = top < margin ? top-margin : Math.max(0,bottom+margin-innerHeight);
  if (delta) window.scrollBy({top:delta,behavior:'instant'});
 }
 const resizeChoice = new ResizeObserver(([entry]) => {
  const field = entry?.target;
  if (!field || field !== document.activeElement) return;
  const size = getComputedStyle(field).fontSize;
  if (size === fontSize) return;
  fontSize = size;
  revealChoice(field);
 });
 window.addEventListener('resize',()=>requestAnimationFrame(()=>revealChoice(document.activeElement)));
 workspace.addEventListener('focusin',({target})=>{
  resizeChoice.disconnect();
  if (!target.matches('select[data-field]')) return;
  fontSize = getComputedStyle(target).fontSize;
  resizeChoice.observe(target);
 });
 workspace.addEventListener('focusout',()=>resizeChoice.disconnect());
}
$('login-form').addEventListener('submit',event=>{event.preventDefault();const val=$('student-select').value;if(!names[val])return;student=val;$('confirm-title').textContent=names[val];$('confirm-class').textContent=classes.find(c=>c.classRef===$('class-select').value)?.className;show('confirm');$('confirm-button').focus();});
$('back').addEventListener('click',()=>show('identity'));
$('confirm-button').addEventListener('click',enter);
if(!verifiedOpening)$('logout').addEventListener('click',changeStudent);
for(const view of ['identity','confirm']){const change=document.createElement('button');change.type='button';change.className='secondary';change.textContent='Đổi người học';change.addEventListener('click',changeStudent);$(view).append(change);}
$('read-latest').addEventListener('click',async()=>{
 if(busy||editingLocked)return;
 const epoch=generation,ref=state.ref;
 if(draft9&&Object.keys(dirty).length){
  if(!keepDraft())return;
 }else keepDraft();
 busy=true;editingLocked=true;mutationVersion++;
 fieldControls().forEach(el=>el.disabled=true);
 try{const result=await api.read(ref);if(epoch!==generation||ref!==state.ref||!entryCurrent())return;if(draft9)owned9=null;dirty={};conflict=false;busy=false;apply(result.session);note('');$('read-latest').hidden=true;$('restore-draft').hidden=false;$('save-state').textContent='Đã đọc bản mới từ máy chủ';}
 catch(error){if(epoch===generation&&ref===state.ref)failure(error);}
 finally{if(epoch===generation&&ref===state.ref){busy=false;editingLocked=false;fieldControls().forEach(el=>{el.disabled=conflict||!canChangeField(el.dataset.field);});}}
});
$('restore-draft').addEventListener('click',()=>{if(busy||editingLocked||rosterBlock)return;try{
 const source=readDraft(),saved=JSON.parse(source);
 if(draft9){
  if(!saved||!active9())return;
  const mode=draft9.disposition(saved,state,writingHandoff.verifiedDocsStudent);
  if(mode==='hidden')return;
  if(mode==='compare'||Object.keys(dirty).length){
   note('Bản trên máy chủ có thể đã thay đổi. Hãy so nháp dưới đây với bài hiện tại và chép phần cần giữ. Bài chưa bị ghi đè.');
   const preview=document.createElement('pre');
   preview.style.whiteSpace='pre-wrap';preview.style.overflowWrap='anywhere';
   preview.textContent=Object.entries(saved.changes||saved.responses).map(([key,text])=>(labels[key]||key)+' · '+text).join('\n');
   $('connection-note').append(preview);
   return;
  }
  owned9=source;
 }
 for(const [field,value] of Object.entries(saved.changes||saved.responses)){const key=ORDER.find(k=>FIELDS[k].includes(field));if(typeof value==='string'&&canChangeField(field)&&state.responses[field]!==value){state.responses[field]=value;dirty[field]=value;}}render();$('restore-draft').hidden=true;if(Object.keys(dirty).length){keepDraft();void flush();}}catch{message('Chưa đọc được nháp trên thiết bị.');}});
$('workspace').addEventListener('input',event=>{
 const field=event.target.dataset.field,key=ORDER.find(k=>FIELDS[k].includes(field));if(!field||editingLocked||conflict||!canChangeField(field))return;
 if(supplementalField(state,field)){
   state.supplementalIdeas??={};state.supplementalIdeas[bodyIndexOf(field)]=true;
 }
 state.responses[field]=event.target.value;dirty[field]=event.target.value;
 if(draft9&&writingHandoff.onPause)lastInput9={field,end:event.target.selectionEnd,ref:state.ref};
 if(lesson.activity==='lesson13'&&trafficHandoff)restoreWritingDetail($('lesson5-writing-error'));
 if(field==='agreementLevel'||field==='positionLimit')syncPositionLimit(field==='agreementLevel');
 keepDraft();checkFeedback.sync(state.responses,state.ref);$('save-state').textContent='Đang lưu…';clearTimeout(saveTimer);saveTimer=setTimeout(()=>void flush(),600);
 if(state.ideaPolicy)updateProgress();
 if(lesson6)renderLesson7Transfer();
  if(lesson8)renderFashionTransfer();
  if(lesson9&&outlineWritingAccessLost)syncFixedWritingBar(false);
 if(fixedOutlineWritingBar)syncWritingPrompt();
 const count=document.querySelector(`[data-count="${key}"]`);if(count)count.textContent=FIELDS[key].reduce((total,f)=>total+state.responses[f].trim().split(/\s+/).filter(Boolean).length,0)+' từ';
});
$('workspace').addEventListener('click',async event=>{
 const marked=event.target.closest('[data-threads]');if(marked){revealThreads(marked.dataset.threads);return;}
 const button=event.target.closest('button');if(!button)return;
 if(document.querySelector('.inline-edit-box')&&!button.closest('.inline-edit-box')&&!button.dataset.target){message('Hãy lưu hoặc hủy nội dung đang chỉnh trước khi tiếp tục.');return;}
 if(button.dataset.jump){jumpTo(button.dataset.jump);return;}
 if(button.dataset.depth||button.dataset.two){await chooseDepth(button);return;}
 if(button.dataset.edit||button.dataset.attest){openFeature(button);return;}
 if(button.dataset.target){$(button.dataset.target)?.scrollIntoView({behavior:'auto'});return;}
 if(outline&&button.dataset.outlineFocus){
  const input=$('field-'+button.dataset.outlineFocus);
  input?.focus({preventScroll:true});input?.scrollIntoView({block:'center'});return;
 }
 if(writingHandoff&&outline&&button.hasAttribute('data-continue-writing')){
  if(fixedOutlineWritingBar)void confirmWritingHandoff(button,$('lesson5-writing-error'));
  else syncWritingPrompt(true);
  return;
 }
 const swap=outline&&button.hasAttribute('data-outline-swap');
 const key=button.dataset.check;
 const next=button.id==='next-idea'||!!button.id?.endsWith('_next-idea'),bodyIndex=isMulti(lesson)?bodyIndexOf(key||button.id)||Number(button.closest('[data-body-index]')?.dataset.bodyIndex)||undefined:undefined;
 if(!swap&&!key&&!next&&!button.dataset.vocabRetry)return;
 if((busy&&!saveInFlight)||conflict||editingLocked||button.disabled)return;
 if(key&&outline&&(!sharePractice||lesson6)&&!validOutlineStance(state,state.responses.stance)){
  checkFeedback.missing(['stance'],state.responses,state.ref);return;
 }
 if(key&&localKey(key)==='si2'&&state.ideaPolicy?.depth?.includes(bodyIndex)&&!state.responses[bodyKey(bodyIndex,'idea2')]?.trim()){
   checkFeedback.missing([bodyKey(bodyIndex,'idea2')],state.responses,state.ref);return;
 }
 if(key){const missing=missingCheckFields([{section:key,requiredFields:requiredFields(state,key)}],key,state.responses);if(missing.length){checkFeedback.missing(missing,state.responses,state.ref);return;}}
 if(key==='outline'&&isOpinion(lesson)){const code=preparationError(state);if(code){checkFeedback.error({message:code==='AGREEMENT_SOLUTION_MISMATCH'?'Mức độ đồng ý và phương án ủng hộ chưa khớp. Đồng ý hoàn toàn tương ứng với '+solutionsFor(lesson)[0]+'; phản đối hoàn toàn tương ứng với '+solutionsFor(lesson)[1]+'. Đồng ý một phần được nghiêng về một trong hai phía.':'Hãy chọn mức độ đồng ý và phương án bạn ủng hộ trong danh sách.'},button);return;}}
 button.disabled=true;editingLocked=true;const epoch=generation;
 fieldControls().forEach(el=>el.disabled=true);
 if(!await flush()||epoch!==generation||!entryCurrent()){if(epoch===generation){editingLocked=false;button.disabled=Boolean(rosterBlock);fieldControls().forEach(el=>{el.disabled=conflict||!canChangeField(el.dataset.field);});}return;}
 busy=true;mutationVersion++;
 try {
  if(key)watchFirst(key);
  const result=swap?await api.edit(state.ref,{action:'swapBodies',baseVersion:state.version,requestId:crypto.randomUUID()}):key?await api.check(state.ref,{section:key,bodyIndex,baseVersion:state.version,requestId:crypto.randomUUID()}):next?await api.idea2(state.ref,bodyIndex):await api.vocabulary(state.ref,button.dataset.vocabRetry==='all'?'all':Number(button.dataset.vocabRetry),bodyIndex);
  if(epoch!==generation||!entryCurrent())return;busy=false;apply(result.session);note('');if(swap)$('relation-title')?.focus({preventScroll:true});if(next)focusSection(bodyIndex?bodyKey(bodyIndex,'si2'):isWhole(lesson)?'si2':'b2');
 }catch(error){if(epoch===generation&&entryCurrent()){failure(error);if(rosterBlock){button.disabled=true;return;}button.disabled=false;if(key)checkFeedback.error({message:error.message==='IDEAS_REPEATED'?'Ý 2 cần khác Ý 1. Em hãy nêu một đóng góp khác.':error.message==='EMPTY_RESPONSE'?'Em cần bổ sung nội dung còn thiếu.':'Chưa gửi được yêu cầu Check. Em hãy kiểm tra trạng thái đã lưu trước khi thử lại.'},button);}}
 finally{if(epoch===generation){busy=false;editingLocked=false;fieldControls().forEach(el=>{el.disabled=conflict||!canChangeField(el.dataset.field);});schedulePoll();}}
});
$('workspace').addEventListener('keydown',event=>{if(['Enter',' '].includes(event.key)&&event.target.dataset.threads){event.preventDefault();revealThreads(event.target.dataset.threads);}});
$('workspace').addEventListener('submit',async event=>{
 const form=event.target.closest('[data-thread-reply]');if(!form)return;event.preventDefault();
 if(document.querySelector('.inline-edit-box')){message('Hãy lưu hoặc hủy nội dung đang chỉnh trước khi gửi trả lời.');return;}
 if(busy||conflict||editingLocked)return;const body=form.elements.body.value.trim();if(!body)return;
 const ref=state.ref,epoch=generation,button=form.querySelector('button'),status=form.querySelector('.thread-status');
 const signature=form.dataset.replyBody;
 if(signature!==body){form.dataset.replyId=crypto.randomUUID();form.dataset.replyBody=body;}
 // Lưu xong bài trước khi gửi trao đổi; khóa nhập trong thời gian chờ để ACK không làm mất chữ.
 editingLocked=true;button.disabled=true;form.elements.body.disabled=true;mutationVersion++;
 fieldControls().forEach(el=>el.disabled=true);status.dataset.state='pending';status.textContent='Đang lưu bài và gửi trả lời…';
 try{
  if(!await flush()||epoch!==generation||ref!==state.ref||!entryCurrent()){status.dataset.state='error';status.textContent='Chưa lưu được bài; lời trả lời vẫn giữ. Hãy xử lý kết nối rồi thử lại.';return;}
  busy=true;mutationVersion++;
  const result=await api.thread(ref,{action:'reply',threadRef:form.dataset.threadReply,body,requestId:form.dataset.replyId,bodyIndex:bodyIndexOf(state.commentThreads?.find(t=>t.ref===form.dataset.threadReply)?.field)??undefined});if(epoch!==generation||ref!==state.ref||!entryCurrent())return;
  form.elements.body.value='';delete form.dataset.replyId;delete form.dataset.replyBody;
  apply({...result.session,responses:{...result.session.responses,...dirty}});message('Đã lưu trả lời trong cùng luồng trao đổi.');
 }
 catch(e){if(epoch===generation&&entryCurrent()){status.dataset.state='error';status.textContent=e.status===401?'Phiên hết hạn. Lời trả lời vẫn được giữ.':'Chưa gửi được; lời trả lời được giữ để thử lại.';}}
 finally{if(epoch===generation){busy=false;editingLocked=false;button.disabled=false;form.elements.body.disabled=false;fieldControls().forEach(el=>{el.disabled=conflict||!canChangeField(el.dataset.field);});schedulePoll();}}
});
window.addEventListener('pagehide',()=>{if(student&&Object.keys(dirty).length)keepDraft();});
window.addEventListener('beforeunload',event=>{if(Object.keys(dirty).length){keepDraft();event.preventDefault();event.returnValue='';}});
void bootstrap();


// Chỉnh ngay tại vùng đã lưu; giữ draft khi lỗi và dùng cùng requestId nếu mất biên nhận.
// Không thay luật thông qua; backend kiểm phiên bản và cập nhật từ vựng theo hợp đồng cũ.
function openInline(button,repair=null){
 if(busy||conflict||editingLocked||button.disabled||document.querySelector('.inline-edit-box'))return;
 const field=button.dataset.edit,root=button.closest('.saved-field'),text=root.querySelector('.saved-text'),before=state.responses[field],key=ORDER.find(k=>FIELDS[k].includes(field)),epoch=generation,ref=state.ref;
 const box=document.createElement('form');box.className='inline-edit-box';box.dataset.inlineField=field;
 if(lesson.activity==='lesson13'&&trafficHandoff){
  box.addEventListener('input',()=>{
   if(epoch===generation&&ref===state.ref)restoreWritingDetail($('lesson5-writing-error'));
  });
 }
 box.innerHTML=`<label>${escape(labels[field])}${editControl(field,before)}</label><footer><button type="submit" class="primary">Lưu thay đổi</button><button type="button" class="secondary" data-cancel-inline>Hủy</button></footer><p role="status">${isPrepared(lesson)&&planFields(lesson).includes(field)?'Đổi kế hoạch cần chốt idea và kiểm lại các phần phụ thuộc. Nội dung và lịch sử cũ vẫn được giữ.':state.ideaPolicy?.depth?.length?'Sau khi lưu, em cần Check lại phần vừa sửa và các bước phụ thuộc. Phần còn lại vẫn được giữ.':'Chỉnh tại ô đang xem. Trạng thái thông qua và bản đã gửi chấm vẫn được giữ.'}</p>`;
 if(repair){
  const warning=document.createElement('p');
  warning.textContent='Sau khi lưu, em cần chốt lại dàn ý và kiểm lại các bước phụ thuộc. Bài không tự gửi chấm.';
  box.querySelector('footer').before(warning);
  box.querySelector('[role="status"]').textContent='';
 }
 text.hidden=true;button.hidden=true;root.append(box);
 const control=box.querySelector('textarea')||box.querySelector('select');
 if(repair){
  for(let details=box.closest('details');details;details=details.parentElement?.closest('details'))details.open=true;
  control.focus({preventScroll:true});
  box.scrollIntoView({behavior:'auto',block:'center'});
 }else control.focus();
 let inFlight=false,requestBody=null;
 box.querySelector('[data-cancel-inline]').addEventListener('click',()=>{if(inFlight)return;if(repair)return repair.cancel();box.remove();text.hidden=false;button.hidden=false;button.focus();});
 box.addEventListener('submit',async event=>{
  event.preventDefault();if(inFlight||epoch!==generation||ref!==state.ref)return;
  const value=(box.querySelector('textarea')||box.querySelector('select')).value;if(!value.trim())return;
  const controls=box.querySelectorAll('button'),status=box.querySelector('[role="status"]');
  inFlight=true;editingLocked=true;controls.forEach(b=>b.disabled=true);
  fieldControls().forEach(el=>el.disabled=true);
  try{
   if(!await flush()||epoch!==generation||ref!==state.ref||!entryCurrent()){status.textContent='Chưa lưu được bản nháp đang làm. Nội dung chỉnh vẫn giữ; hãy kiểm kết nối hoặc đọc bản mới.';return;}
   if(repair&&!repair.current()){status.textContent='Phiên hoặc dàn ý đã thay đổi. Hãy sao chép nội dung rồi hủy để đọc bản mới.';return;}
   busy=true;mutationVersion++;
   if(!requestBody||requestBody.value!==value)requestBody={field,value,baseVersion:state.version,requestId:crypto.randomUUID()};
   const result=await api.edit(ref,requestBody);
   if(repair&&(!repair.current()||result.session?.ref!==ref))return;
   if(epoch===generation&&ref===state.ref&&entryCurrent()){apply({...result.session,responses:{...result.session.responses,...dirty}});note('');message(isPrepared(lesson)&&planFields(lesson).includes(field)?'Đã đổi kế hoạch. Hãy chốt lại idea; bài và lịch sử cũ vẫn được giữ.':state.ideaPolicy?.depth?.length?'Đã lưu. Em hãy Check lại phần vừa sửa và các bước phụ thuộc.':'Đã lưu thay đổi. Nội dung đã đồng bộ; trạng thái thông qua được giữ.');}
  }catch(error){
   if(epoch===generation&&ref===state.ref&&entryCurrent())status.textContent=error.status===409?'Bài đã thay đổi. Nội dung chỉnh vẫn ở đây; hãy sao chép rồi hủy để đọc bản mới.':error.status===401?'Phiên đã hết hạn. Giữ nội dung chỉnh và đăng nhập lại.':'Chưa xác nhận được kết quả lưu. Bạn có thể thử lại; nội dung nhập được giữ.';
  }finally{
   inFlight=false;
   if(epoch===generation&&ref===state.ref){busy=false;editingLocked=false;controls.forEach(b=>b.disabled=false);fieldControls().forEach(el=>{el.disabled=conflict||!canChangeField(el.dataset.field);});schedulePoll();}
  }
 });
}

function fieldControls(){return [...document.querySelectorAll('textarea[data-field]'),...(isPrepared(lesson)||outline?document.querySelectorAll('select[data-field]'):[])];}
function editControl(field,value){return ['chosenSolution','agreementLevel'].includes(field)?'<select required>'+(field==='agreementLevel'?AGREEMENT_LEVELS:solutionsFor(lesson)).map(v=>'<option '+(v===value?'selected':'')+'>'+escape(v)+'</option>').join('')+'</select>':'<textarea maxlength="4000" required>'+escape(value)+'</textarea>';}
