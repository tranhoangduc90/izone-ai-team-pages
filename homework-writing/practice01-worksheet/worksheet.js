'use strict';

let living=false,shareEpoch=0;
const livingTitle=n=>'Thân bài '+n+(living?(n===1?' · Nguyên nhân':' · Đánh giá'):'');
let promptText = 'Mathematical skills are more important than communication skills in everyday life. To what extent do you agree or disagree?';
let practiceLink = 'https://chatgpt.com/share/6b167d60-5f90-83ec-a605-c072766db2e3';
let attempt, page, worksheet;
const main = document.querySelector('#app');
const status = document.querySelector('#status');
let ideas;
let outline;
let busy = false;
let polling = false;
let readingGrade = false;
let gradeFinal = false;
let gradeLabel = 'Lượt 1 · Đã nộp';

const escape = value => String(value ?? '').replace(/[&<>"']/g,
  character => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[character]));
const field = (key, label, value, locked = false) =>
  '<div class="field"><label for="'+key+'">'+label+'</label><textarea id="'+key+'" data-q51="'+key+'" rows="2" maxlength="4000" '+(locked?'readonly':'')+'>'+escape(value)+'</textarea></div>';
const action = (text, name, disabled = false, attrs = '') =>
  '<button class="btn primary" type="button" data-action="'+name+'" '+(disabled?'disabled ':'')+attrs+'>'+text+'</button>';
let question = '<section class="card task-prompt"><h2>Đề bài</h2><p lang="en" class="gap-top">'+promptText+'</p></section>';
const bodyPath = (body,key) => 'body'+body+'_'+key;

let renderTarget=main;
function shell(title, product, content) {
  renderTarget.innerHTML = '<header class="product-header"><div class="product-brand"><img src="./assets/izone.png" alt="IZONE"><strong class="brand-title">'+product+'</strong></div><span class="identity small" id="round-one-grade" role="status">'+escape(gradeLabel)+'</span></header>'
    + '<div class="practice stack"><div class="guide-banner lesson-title"><div><div class="small muted">Writing thực chiến '+(living?'02':'01')+' · Lượt 2</div><h1>'+title+'</h1></div></div>'
    + content+'</div>';
}

async function api(path,data = {},options) {
  return worksheet.request(path,data,options);
}
async function sendWithReceipt(path,payload) {
  try { return await api(path,payload); }
  catch(error){
    if(!guided()||!transient(error))throw error;
    return api(path,payload);
  }
}

async function refreshGradeBadge() {
  if (document.hidden || readingGrade || gradeFinal) return;
  readingGrade = true;
  try {
    const {roundOne:writing}=await api('ideas/open');
    if (writing?.attemptId!==attempt) return;
    if (!writing) return;
    if (writing.status==='scored' && Number.isFinite(writing.band)) {
      gradeLabel = 'Lượt 1 · Band '+writing.band.toFixed(1);
      gradeFinal = true;
    } else if (writing.isTooShortToGrade) {
      gradeLabel = 'Lượt 1 · Bài viết quá ngắn';
      gradeFinal = true;
    } else if (writing.status==='grading_failed') {
      gradeLabel = 'Lượt 1 · Đã nộp, chưa có điểm';
    } else if (writing.status==='grading') {
      gradeLabel = 'Lượt 1 · Đã nộp, đang chấm';
    }
    const badge = document.querySelector('#round-one-grade');
    if (badge && badge.textContent !== gradeLabel) badge.textContent = gradeLabel;
  } catch {
    // Preserve the last confirmed status during a brief outage.
  } finally {
    readingGrade = false;
  }
}

function show(text, type = '') {
  status.className = 'notice '+type;
  status.hidden = !text;
  status.textContent = text || '';
}

const noteOnLanguage = '<p class="notice">Mỗi ô chỉ cần ghi ngắn đủ hiểu. Em có thể dùng tiếng Việt, tiếng Anh hoặc kết hợp.</p>';
const guided = () => context().session.q51GuidedFeedback===true;
const latest = step => step?.history?.at(-1);
const legacyRevision = step => guided() && step?.status==='revision' && latest(step) && !latest(step).promptVersion;
function checkLabel(step,defaultLabel) {
  return legacyRevision(step)?'Kiểm lại theo hướng dẫn mới':defaultLabel;
}
function information(step) {
  if (living && step?.status==='draft' && step.history?.length) return '<p class="notice">Dàn ý đã thay đổi. Em Check lại phần này nhé.</p>';
  if (!step || step.status === 'draft') return '<p class="muted">Kết quả kiểm sẽ hiện tại đây.</p>';
  const entry=latest(step);
  if(guided()&&step.status==='pending')return '<p class="notice" role="status">Đã nhận · Đang kiểm tra</p>';
  if(guided()&&entry?.promptVersion&&['passed','revision'].includes(step.status)){
    const passed=step.status==='passed';
    const focus=entry.focusField;
    const focusLink=!passed&&focus?'<button type="button" class="btn" data-action="focus-field" data-field="'+escape(focus)+'">Đến ô cần sửa</button>':'';
    const prior=step.history.at(-2);
    const help=!passed&&prior?.status==='revision'&&prior.reasonCode===entry.reasonCode&&
      JSON.stringify(prior.snapshot)!==JSON.stringify(entry.snapshot)?'<p>Em có thể nhờ giảng viên xem cùng nếu vẫn vướng ở phần này.</p>':'';
    const older=step.history.slice(0,-1).filter(item=>item.feedback);
    const history=older.length?'<details><summary>Xem nhận xét trước</summary><ul>'+
      older.map(item=>'<li>'+escape(item.feedback)+'</li>').join('')+'</ul></details>':'';
    return '<div class="notice '+(passed?'good':'bad')+'" role="status"><strong>'+(passed?(entry.suggestion?'Đạt · Có góp ý':'Đạt'):'Cần sửa')+'</strong><p>'+
      escape(entry.feedback)+'</p>'+(entry.suggestion?'<p>'+escape(entry.suggestion)+'</p>':'')+focusLink+help+'</div>'+history;
  }
  const result = entry?.feedback;
  const message = step.status === 'technical_error' ? 'Chưa kiểm được do lỗi kỹ thuật. Bạn có thể thử lại.' : result || 'Đang kiểm tra…';
  return '<p class="notice '+(step.status === 'passed'?'good':'')+'">'+escape(message)+'</p>';
}

const sharePending = practice => ['queued','processing'].includes(practice?.status);
let shareWaiting = 'Đã nhận link. AI đang kiểm tra hội thoại. Khi đạt, phần Chốt ý hai thân bài sẽ tự mở.';
const shareSlow = 'Đã nhận link. AI vẫn đang kiểm tra. Trang sẽ tự cập nhật khi có kết quả.';
const shareOffline = 'Đã nhận link. Đang kết nối lại để đọc kết quả kiểm.';
const shareText = practice => sharePending(practice) ? shareWaiting : practice.message;
const transient = error => !error.status || error.status===429 || error.status>=500;

function showShare(text, pending) {
  const notice = document.querySelector('#share-status');
  if (notice.textContent!==text) notice.textContent=text;
  document.querySelector('#share-link').readOnly=pending;
  main.querySelector('[data-action="check-share"]').disabled=pending;
  const replace=main.querySelector('[data-action="replace-link"]');
  if(replace)replace.hidden=!pending||text==='Đang gửi link…';
}

function ideasPage() {
  const session = ideas.session;
  const practice = session.practice;
  const accepted = practice.status === 'accepted';
  const share = '<section class="card stage-note"><h2>Luyện với ChatGPT</h2><p>Phân tích đề và giữ phần Phiếu ý tưởng ở cuối cuộc chat của bạn.</p>'
    + '<p><a class="btn" href="'+practiceLink+'" target="_blank" rel="noopener noreferrer">Mở đoạn chat luyện</a></p>'
    + '<label for="share-link">Link ChatGPT Share</label><div class="share-group"><input type="url" id="share-link" autocomplete="off" value="'+escape(practice.url)+'" placeholder="https://chatgpt.com/share/…" '+(sharePending(practice)?'readonly':'')+'>'
    + action('Kiểm tra link','check-share',sharePending(practice))+'</div>'
    + (living?'<button type="button" class="btn" data-action="replace-link" '+(sharePending(practice)?'':'hidden')+'>Đổi link</button>':'')
    + '<p id="share-status" role="status" class="notice '+(accepted?'good':'')+'">'+escape(shareText(practice))+'</p>'
    + '</section>';
  if (!accepted) return shell('Chuẩn bị ý tưởng','Writing Homework',question+share);
  const options = (living?[['positive','Nhìn chung tích cực'],['negative','Nhìn chung tiêu cực']]:[['agree','Đồng ý'],['disagree','Không đồng ý'],['balanced','Đồng ý có điều kiện']])
    .map(([key,label])=>'<option value="'+key+'" '+(key===session.responses.stance?'selected':'')+'>'+label+'</option>').join('');
  const stance = '<section class="card"><h2>Quan điểm chung</h2><label for="stance">'+(living?'Em đánh giá xu hướng này thế nào?':'Mức độ đồng ý')+'</label><select id="stance" data-q51="stance"><option value="">Chọn quan điểm</option>'+options+'</select></section>';
  const bodies = [1,2].map(body => {
    const r = session.responses;
    const section = bodyPath(body,'topic');
    const step = session.steps[section];
    return '<section id="q51-body-'+body+'"><h2>'+livingTitle(body)+'</h2><div class="two idea-split"><article class="card"><h3>Chốt thông điệp và hai ý</h3>'
      + field(bodyPath(body,'topicSentence'),'Thông điệp chung',r[bodyPath(body,'topicSentence')])
      + '<div class="two">'+[1,2].map(idea=>field(bodyPath(body,'idea'+idea),'Ý '+idea,r[bodyPath(body,'idea'+idea)])).join('')+'</div>'
      + '<div class="actions">'+action(checkLabel(step,'Check thân bài '+body),'check',step?.status==='pending'||step?.status==='passed',
        'data-body="'+body+'" data-section="'+section+'"')+'</div></article><aside class="card check-panel"><h3>Nhận xét</h3>'+information(step)+'</aside></div></section>';
  }).join('');
  const pair = session.steps.q51_pair;
  const pairFeedback = {
    passed:pair?.history?.at(-1)?.feedback||'Hai thân đã được đối chiếu với lập trường chung.',
    pending:'Hai thân đã đạt. AI đang đối chiếu hai thông điệp và các ý.',
    revision:pair?.history?.at(-1)?.feedback||'Em xem lại hai thân theo nhận xét đối chiếu.',
    technical_error:'Chưa đối chiếu được do lỗi kỹ thuật. Kết quả hai thân đã được giữ.',
  };
  const comparisonText=session.relation==='stance'&&living?'Đánh giá chung chưa khớp hệ quả của thân 2. Em kiểm tra lại thân 2 hoặc đổi đánh giá.':session.relation==='stance'?'Hai thông điệp chưa cùng hỗ trợ lập trường đã chọn. Em xem lại lập trường hoặc thông điệp, rồi Check phần đã sửa.'
    :pairFeedback[pair?.status]||(session.completed?pairFeedback.passed:'Check cả hai thân bài để chuyển sang dàn ý.');
  const compareInfo=guided()&&latest(pair)?.promptVersion&&session.relation!=='stance'?information(pair):'<p class="gap-top" role="status">'+escape(comparisonText)+'</p>';
  const retryPair=guided()&&(pair?.status==='technical_error'||legacyRevision(pair))
    ?action(checkLabel(pair,'Thử đối chiếu lại'),'check',false,'data-body="0" data-section="q51_pair"'):'';
  const comparison = '<section class="card" id="q51-comparison"><h2>Đối chiếu hai thân bài</h2>'+compareInfo
    + '<div class="actions">'+retryPair+'<button class="btn" type="button" data-action="save">Lưu bản nháp</button>'
    + action('Sang chuẩn hóa dàn ý','outline',!session.completed)+'</div></section>';
  const seed=living&&session.sheetPreview;
  const preview=seed?'<section class="card"><details><summary><strong>Xem trước Phiếu ý tưởng mới</strong> · Bản em đang sửa vẫn được giữ</summary><p>'+
    (seed.stance==='positive'?'Tích cực':'Tiêu cực')+'</p>'+[1,2].map(n=>'<h3>'+livingTitle(n)+'</h3><p>'+escape(seed[bodyPath(n,'topicSentence')])+
    '</p><ol>'+[1,2].map(i=>'<li>'+escape(seed[bodyPath(n,'idea'+i)])+'</li>').join('')+'</ol>').join('')+
    action('Dùng nội dung phiếu mới','apply-sheet')+'</details></section>':'';
  shell('Chốt ý hai thân bài','Writing Homework',question+share+preview+(guided()?noteOnLanguage:'')+stance+bodies+comparison);
}

function vocabulary(body, session) {
  const table = session.vocabulary['body'+body];
  if (guided()&&table?.status==='failed')return '<p class="notice">Chưa chuẩn bị được từ vựng. Kết quả hai chuỗi đã được giữ.</p>'+
    action('Thử lại từ vựng','check',false,'data-body="'+body+'" data-section="vocabulary"');
  if (!table || table.status !== 'ready') return '<p class="notice">Đang chuẩn bị từ vựng theo các chuỗi đã duyệt.</p>';
  const columns = ['A','X','B'];
  return '<div class="vocab-wrap"><table class="vocab"><thead><tr><th scope="col">Ý</th>'+columns.map(column=>'<th scope="col">'+column+'</th>').join('')+'</tr></thead><tbody>'
    + [1,2].map(idea=>'<tr><th scope="row">Ý '+idea+'</th>'+columns.map(column => '<td>'+escape(session.responses[bodyPath(body,column.toLowerCase()+idea)])
    + '<div class="terms">'+(table.groups[column+idea]||[]).map(item=>'<strong lang="en">'+escape(item.phrase)+'</strong> · '+escape(item.meaningVi)).join('<br>')+'</div></td>').join('')+'</tr>').join('')
    + '</tbody></table></div>';
}

function outlinePage() {
  const session = outline.session;
  const requiredSteps = ['topic','si1','si2'];
  const complete = [1,2].every(body=>requiredSteps.every(step=>session.steps[bodyPath(body,step)].status==='passed') && session.vocabulary['body'+body]?.status==='ready');
  const bodies = [1,2].map(body=>{
    const steps = requiredSteps.map((key,index)=>{
      const section = bodyPath(body,key);
      const step = session.steps[section];
      const locked = index>0 && session.steps[bodyPath(body,requiredSteps[index-1])].status!=='passed';
      const done = step.status === 'passed';
      const readOnly = done || guided()&&step.status==='pending';
      const fields = index===0 ? field(bodyPath(body,'topicSentence'),guided()?'Câu chủ đề (Topic Sentence)':'Topic Sentence',session.responses[bodyPath(body,'topicSentence')],readOnly)
        : '<p class="notice">'+escape(session.responses[bodyPath(body,'idea'+index)])+'</p><div class="two chain">'
          + [['a','A · Tình huống / điểm đầu'],['x','X · Cầu nối'],['b','B · Kết quả']].map(([code,label])=>field(bodyPath(body,code+index),label,session.responses[bodyPath(body,code+index)],readOnly)).join('')+'</div>';
      const label = index===0?'Topic Sentence':'Lập luận ý '+index+' · A → X → B';
      return '<details data-q51-step="'+section+'" class="step '+(done?'done':'')+'" '+(!done&&!locked?'open':'')+'><summary><strong>'+label+'</strong></summary>'
        + (locked?'<p class="muted">Hoàn thành bước trước để mở phần này.</p>':fields+information(step)
          + '<div class="actions">'+(done?action('Chỉnh sửa','edit',false,'data-body="'+body+'" data-section="'+section+'"')
          : action(checkLabel(step,index===0?'Check Topic':'Check cả chuỗi'),'check',step.status==='pending','data-body="'+body+'" data-section="'+section+'"'))+'</div>')
        + '</details>';
    }).join('');
    return '<section class="handout-body stack" id="q51-body-'+body+'"><h2>'+livingTitle(body)+'</h2><p>'+escape(session.practice01IdeaSource?.messages?.[body-1])+'</p>'+steps
      + (requiredSteps.every(step=>session.steps[bodyPath(body,step)].status==='passed')?'<section class="card"><h3>Dàn ý và từ vựng</h3>'+vocabulary(body,session)+'</section>':'')+'</section>';
  }).join('');
  shell('Chuẩn hóa dàn ý','Handout Writing',question+(guided()?noteOnLanguage:'')+bodies+'<footer class="dock spread" id="q51-dock"><button class="btn" type="button" data-action="save">Lưu bản nháp</button>'
    +action('Xác nhận dàn ý và sang viết','homework',!complete)+'</footer>');
}

function context() {
  return page === 'outline' ? outline : ideas;
}
function requestState() {
  return {ref:context().session.ref,token:context().token};
}
function draftStorageKey() {
  return 'q51-worksheet:'+attempt+':'+context().session.ref;
}
function setContext(session) {
  context().session = session;
}
function render() {
  if (page === 'outline') outlinePage();
  else ideasPage();
  try {
    const stored = JSON.parse(sessionStorage.getItem(draftStorageKey()) || 'null');
    if (stored?.version === context().session.version) {
      for (const input of main.querySelectorAll('[data-q51]')) {
        if (!input.readOnly && Object.hasOwn(stored.fields,input.dataset.q51)) input.value=stored.fields[input.dataset.q51];
      }
    }
  } catch {}
}
function changedFields() {
  const previous = context().session.responses;
  return Object.fromEntries([...main.querySelectorAll('[data-q51]')].filter(e=>!e.readOnly&&e.value!==previous[e.dataset.q51])
    .map(e=>[e.dataset.q51,e.value]));
}
function rememberDraft() {
  try { sessionStorage.setItem(draftStorageKey(),JSON.stringify({version:context().session.version,fields:changedFields()})); } catch {}
}
async function save(excludeBody = null) {
  const fields = changedFields();
  const responses = excludeBody === null ? fields : Object.fromEntries(Object.entries(fields)
    .filter(([field])=>field==='stance'||field.startsWith('body'+excludeBody+'_')));
  if (!Object.keys(responses).length) return;
  const current = context().session;
  const result = await sendWithReceipt(page+'/save',{...requestState(),requestId:crypto.randomUUID(),baseVersion:current.version,responses});
  setContext(result.session);
  rememberDraft();
}
const stillChecking = 'AI vẫn đang xử lý. Phần đã lưu sẽ được giữ lại. Em có thể tải lại trang để xem trạng thái.';

async function refreshUntil(ready) {
  const deadline = performance.now() + 120_000;
  do {
    const result = await api(page+'/read',requestState(),{signal:AbortSignal.timeout(12_000)});
    setContext(result.session);
    if (ready(result.session)) return true;
    const remaining = deadline - performance.now();
    if (remaining <= 0) break;
    await new Promise(resolve => setTimeout(resolve,Math.min(2500,remaining)));
  } while (performance.now() < deadline);
  return false;
}

function hasPendingWork(session) {
  return Object.values(session.steps ?? {}).some(step => step.status==='pending')
    || Object.values(session.vocabulary ?? {}).some(item => item.status==='queued');
}

function rememberAndRender() {
  rememberDraft();
  const scroll = window.scrollY;
  render();
  window.scrollTo({top:scroll,behavior:'instant'});
}

function updateCheckedRegions(previous,draft) {
  const next=context().session;
  // Render into an inert container so unchanged body cards retain focus and selection.
  const temporary=document.createElement('div');
  renderTarget=temporary;
  try { if(page==='outline')outlinePage(); else ideasPage(); }
  finally { renderTarget=main; }
  const changed=[1,2].filter(body=>{
    const prefix='body'+body+'_';
    const projection=session=>[
      Object.entries(session.steps).filter(([key])=>key.startsWith(prefix)),
      session.vocabulary['body'+body],
    ];
    return JSON.stringify(projection(previous))!==JSON.stringify(projection(next));
  });
  const stableSections=[1,2]
    .filter(body=>!changed.includes(body))
    .map(body=>main.querySelector('#q51-body-'+body))
    .filter(Boolean);
  const update=()=>{
    for(const id of [...changed.map(body=>'q51-body-'+body),'q51-comparison','q51-dock']){
      const existing=main.querySelector('#'+id),replacement=temporary.querySelector('#'+id);
      if(!existing||!replacement||existing.innerHTML===replacement.innerHTML)continue;
      const active=existing.contains(document.activeElement)?document.activeElement:null;
      const activeInput=active?.matches('[data-q51]')?active:null;
      const liveState=activeInput&&{
        id:activeInput.id,value:activeInput.value,start:activeInput.selectionStart,end:activeInput.selectionEnd,
      };
      for(const detail of replacement.querySelectorAll('[data-q51-step]')){
        const before=existing.querySelector('[data-q51-step="'+detail.dataset.q51Step+'"]');
        // Auto-open a newly unlocked step, and keep an open result available to read.
        if(before?.open)detail.open=true;
      }
      for(const input of replacement.querySelectorAll('[data-q51]')){
        if(!input.readOnly&&Object.hasOwn(draft,input.dataset.q51))input.value=draft[input.dataset.q51];
      }
      if(activeInput&&replacement.querySelector('#'+activeInput.id)){
        const incoming=replacement.querySelector('#'+activeInput.id);
        if(!incoming.readOnly&&incoming.value===liveState.value){
          // Preserve the textarea itself when the result changed beside it.
          incoming.replaceWith(activeInput);
        }
      }
      existing.replaceWith(replacement);
      if(liveState){
        const input=document.getElementById(liveState.id);
        if(input){
          input.closest('details')?.setAttribute('open','');
          input.focus({preventScroll:true});
          if(typeof input.setSelectionRange==='function')input.setSelectionRange(liveState.start,liveState.end);
        }
      }
    }
  };
  if(worksheet.preserveReadingPosition)worksheet.preserveReadingPosition(stableSections,update);
  else update();
  rememberDraft();
}

async function resumePendingWork() {
  if (busy || polling || !hasPendingWork(context().session)) return;
  if(guided()) {
    polling=true;
    try {
      const end=performance.now()+120000;
      while(performance.now()<end && hasPendingWork(context().session)){
        await new Promise(resolve=>setTimeout(resolve,2500));
        if(busy)continue;
        const current=context().session;
        const updated=(await api(page+'/read',requestState())).session;
        if(busy||current!==context().session||updated.ref!==current.ref||updated.version<current.version)continue;
        if(JSON.stringify(updated)!==JSON.stringify(current)){
          const draft=changedFields();
          setContext(updated);
          updateCheckedRegions(current,draft);
        }
      }
      show(hasPendingWork(context().session)?stillChecking:'Đã cập nhật.');
    } catch(error) { show('Đã lưu phần gửi. Em có thể mở lại để xem kết quả.','bad'); }
    finally { polling=false; }
    return;
  }
  busy=true;
  show('AI đang kiểm tra phần em đã gửi…');
  try {
    const done=await refreshUntil(session=>!hasPendingWork(session));
    rememberAndRender();
    show(done?'Đã cập nhật.':stillChecking);
  } catch (error) {
    show(error.message,'bad');
  } finally {
    busy=false;
  }
}
function sameShareLink(raw, saved) {
  if (!saved) return false;
  const path = value => new URL(value).pathname.replace(/\/$/,'').toLowerCase();
  try { return path(raw)===path(saved); } catch { return false; }
}

async function followShare(practice,epoch=shareEpoch) {
  const hadIdeas = Boolean(main.querySelector('#stance'));
  const slowAfter = performance.now()+60_000;
  let wait = 0;
  show('');
  while (epoch===shareEpoch&&sharePending(practice)) {
    showShare(performance.now()<slowAfter ? shareWaiting : shareSlow,true);
    try {
      if (wait) await new Promise(resolve=>setTimeout(resolve,wait));
      if(epoch!==shareEpoch)return;
      const result = await api('ideas/read',requestState(),{signal:AbortSignal.timeout(12_000)});
      if(epoch!==shareEpoch)return;
      if(living&&practice.id&&result.session.practice?.id!==practice.id){
        showShare('Link đã đổi ở tab khác. Em mở lại từ Docs để xem phiếu mới nhất.',false);return;
      }
      setContext(result.session);
      practice = result.session.practice;
      wait = performance.now()<slowAfter ? 2500 : 10000;
    } catch (error) {
      if(epoch!==shareEpoch)return;
      if (!transient(error)) {
        showShare(error.message,true);
        return;
      }
      showShare(shareOffline,true);
      await new Promise(resolve=>setTimeout(resolve,10000));
      wait=0;
    }
  }
  if(epoch!==shareEpoch)return;
  if (hadIdeas || practice.status==='accepted') {
    render();
    if (practice.status==='accepted' && !hadIdeas) {
      const heading = main.querySelector('h1');
      heading.tabIndex=-1;
      heading.focus({preventScroll:true});
    }
  } else {
    showShare(practice.message,false);
  }
}

async function checkShare(epoch) {
  const input = document.querySelector('#share-link');
  const url = input.value;
  show('');
  showShare('Đang gửi link…',true);
  try {
    if (ideas.session.practice.status==='accepted') await save();
    let practice;
    try {
      practice = await api('ideas/share',{...requestState(),url,requestId:crypto.randomUUID()},
        {signal:AbortSignal.timeout(15_000)});
    } catch (error) {
      if (!transient(error)) throw error;
      const result = await api('ideas/read',requestState(),{signal:AbortSignal.timeout(12_000)});
      const saved = result.session.practice;
      if (!sameShareLink(url,saved.url)) throw error;
      setContext(result.session);
      practice = saved;
    }
    // The Share endpoint returns practice status, not the current worksheet.
    if (!sharePending(practice)) {
      const result = await api('ideas/read',requestState(),{signal:AbortSignal.timeout(12_000)});
      setContext(result.session);
      practice = result.session.practice;
    }
    if(epoch!==shareEpoch)return;
    await followShare(practice,epoch);
  } catch (error) {
    if(epoch!==shareEpoch)return;
    showShare(error.message,false);
  }
}

function sourceForOutline() {
  return { ideasRef:ideas.session.ref,ideasVersion:ideas.session.version };
}
main.addEventListener('input', e => {
  if (e.target.matches('[data-q51]')) rememberDraft();
});
main.addEventListener('click', async e => {
  const control=e.target.closest('[data-action]');
  if (!control) return;
  const name=control.dataset.action;
  if(name==='focus-field'){
    const target=document.getElementById(control.dataset.field);
    if(target){
      const details=target.closest('details');
      if(details)details.open=true;
      target.focus();
    }
    return;
  }
  if(living&&name==='replace-link'){
    shareEpoch++;busy=false;showShare('Dán đường dẫn Share mới rồi nhấn Kiểm tra link.',false);
    document.getElementById('share-link').select();return;
  }
  if(busy)return;
  if(living&&name==='apply-sheet'&&ideas.session.sheetPreview){
    for(const [key,value] of Object.entries(ideas.session.sheetPreview)){
      const field=document.getElementById(key);if(field)field.value=value;
    }
    rememberDraft();show('Đã điền phiếu mới vào bản nháp. Em kiểm tra rồi lưu hoặc Check từng thân.');return;
  }
  if (name==='check-share') {
    busy=true;
    const epoch=++shareEpoch;
    try { await checkShare(epoch); } finally { if(epoch===shareEpoch)busy=false; }
    return;
  }
  busy=true;
  control.disabled=true;
  show('Đang xử lý…');
  try {
    let done=true;
    if (name === 'save') {
      await save();
    } else if (name === 'check') {
      const bodyIndex=Number(control.dataset.body);
      const {section}=control.dataset;
      if (page === 'outline' && section.endsWith('_si2')) {
        const opened=await api('outline/second-idea',{...requestState(),bodyIndex});
        setContext(opened.session);
      }
      if(guided()&&bodyIndex&&section!=='vocabulary'){
        const fields=page==='ideas'?['topicSentence','idea1','idea2']:section.endsWith('_topic')?['topicSentence']:
          ['a','x','b'].map(key=>key+section.at(-1));
        const empty=fields.map(key=>document.getElementById(bodyPath(bodyIndex,key))).find(input=>input&&
          /^(?:[ .…_–—-]*|để sau)$/i.test(input.value.trim()));
        if(empty){
          empty.focus();
          show('Còn ô chưa điền. Em bổ sung ô đang chọn rồi Check lại.','bad');
          return;
        }
      }
      if(bodyIndex&&section!=='vocabulary')await save(bodyIndex);
      const request=await sendWithReceipt(page+'/check',{...requestState(),section,bodyIndex,requestId:crypto.randomUUID(),baseVersion:context().session.version});
      setContext(request.session);
      if(guided()){
        rememberAndRender();
        show('Đã nhận · AI đang kiểm tra.');
        setTimeout(()=>void resumePendingWork(),0);
        return;
      }
      show('AI đang kiểm tra phần em đã gửi…');
      done=await refreshUntil(s=>{
        const step=s.steps[section];
        const vocab=s.vocabulary['body'+bodyIndex]?.status;
        return step.status!=='pending' && s.steps.q51_pair?.status!=='pending'
          && (!section.endsWith('_si2') || step.status!=='passed' || ['ready','failed'].includes(vocab));
      });
      rememberDraft();
    } else if (name === 'edit') {
      const block=control.closest('details');
      const first=block.querySelector('textarea');
      for (const input of block.querySelectorAll('textarea')) input.readOnly=false;
      const apply=document.createElement('button');
      apply.className='btn primary';
      apply.type='button';
      apply.textContent='Lưu thay đổi';
      apply.onclick=async()=>{
        const current=context().session;
        let session=current;
        try {
          for (const input of block.querySelectorAll('textarea')) {
            if (input.value===session.responses[input.dataset.q51]) continue;
            const saved=await api('outline/edit',{...requestState(),field:input.dataset.q51,value:input.value,
              bodyIndex:Number(control.dataset.body),requestId:crypto.randomUUID(),baseVersion:session.version});
            session=saved.session;
            setContext(session);
          }
          rememberDraft();
          render();
          show(living?'Đã lưu thay đổi. Em Check lại phần đã sửa rồi xác nhận dàn ý để cập nhật bài viết. Bản nháp vẫn được giữ.':'Đã lưu. Hãy Check lại phần vừa đổi.');
        } catch(error) { show(error.message,'bad'); }
      };
      control.replaceWith(apply);
      first.focus();
      show('');
      return;
    } else if (name === 'outline') {
      await save();
      const approved=sourceForOutline();
      await api('outline/open',approved);
      worksheet.navigate('outline');
      return;
    } else if (name === 'homework') {
      const value=await api('homework/open',{...sourceForOutline(),outlineRef:outline.session.ref,outlineVersion:outline.session.version});
      worksheet.openHomework(value.href);
      return;
    }
    if (name==='check') rememberAndRender();
    else render();
    show(done?'Đã cập nhật.':stillChecking);
  } catch (error) {
    show(error.message,'bad');
  } finally {
    control.disabled=false;
    busy=false;
  }
});

async function load() {
  if (!attempt) throw new Error('Hãy mở bước luyện từ biên nhận lượt thi Q51.');
  ideas=worksheet.initial;
  if (ideas.href) { worksheet.openHomework(ideas.href); return; }
  if (page === 'outline') outline=await api('outline/open',sourceForOutline());
  render();
  void refreshGradeBadge();
  setInterval(refreshGradeBadge, 20000);
  if (page==='ideas' && sharePending(ideas.session.practice)) {
    busy=true;
    const epoch=++shareEpoch;
    try { await followShare(ideas.session.practice,epoch); } finally { if(epoch===shareEpoch)busy=false; }
  } else {
    void resumePendingWork();
  }
}
window.mountQ51Worksheet = settings => {
  worksheet=settings;
  living=settings.initial.session?.activity==='practice02-ideas';
  if(living){
    promptText="In some countries, an increasing number of young people are choosing to live alone rather than with their families. What are the reasons for this trend? Do you think this is a positive or negative development?";
    practiceLink='https://chatgpt.com/share/6b1f5bbb-7274-83ec-8f38-c0e3c4d9e708';
    question='<section class="card task-prompt"><h2>Đề bài</h2><p lang="en" class="gap-top">'+escape(promptText)+'</p></section>';
    shareWaiting='Đã nhận link. Đang chờ AI kiểm tra phiếu. Khi đạt, phần Chốt ý hai thân bài sẽ tự mở.';
  }
  page=settings.stage;
  attempt=settings.initial.roundOne?.attemptId;
  return load().catch(error=>shell('Chưa mở được bài luyện','Writing Homework','<p class="notice bad">'+escape(error.message)+'</p>'));
};
