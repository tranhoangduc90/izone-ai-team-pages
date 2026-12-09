'use strict';

const promptText = 'Mathematical skills are more important than communication skills in everyday life. To what extent do you agree or disagree?';
const practiceLink = 'https://chatgpt.com/share/6b167d60-5f90-83ec-a605-c072766db2e3';
let attempt, page, worksheet;
const main = document.querySelector('#app');
const status = document.querySelector('#status');
let ideas;
let outline;
let busy = false;
let readingGrade = false;
let gradeFinal = false;
let gradeLabel = 'Lượt 1 · Đã nộp';

const escape = value => String(value ?? '').replace(/[&<>"']/g,
  character => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[character]));
const field = (key, label, value, locked = false) =>
  '<div class="field"><label for="'+key+'">'+label+'</label><textarea id="'+key+'" data-q51="'+key+'" rows="2" maxlength="4000" '+(locked?'readonly':'')+'>'+escape(value)+'</textarea></div>';
const action = (text, name, disabled = false, attrs = '') =>
  '<button class="btn primary" type="button" data-action="'+name+'" '+(disabled?'disabled ':'')+attrs+'>'+text+'</button>';
const question = '<section class="card task-prompt"><h2>Đề bài</h2><p lang="en" class="gap-top">'+promptText+'</p></section>';
const bodyPath = (body,key) => 'body'+body+'_'+key;

function shell(title, product, content) {
  main.innerHTML = '<header class="product-header"><div class="product-brand"><img src="./assets/izone.png" alt="IZONE"><strong class="brand-title">'+product+'</strong></div><span class="identity small" id="round-one-grade" role="status">'+escape(gradeLabel)+'</span></header>'
    + '<div class="practice stack"><div class="guide-banner lesson-title"><div><div class="small muted">Writing thực chiến 01 · Lượt 2</div><h1>'+title+'</h1></div></div>'
    + content+'</div>';
}

async function api(path,data = {}) {
  return worksheet.request(path,data);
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

function information(step) {
  if (!step || step.status === 'draft') return '<p class="muted">Kết quả kiểm sẽ hiện tại đây.</p>';
  const result = step.history?.at(-1)?.feedback;
  const message = step.status === 'technical_error' ? 'Chưa kiểm được do lỗi kỹ thuật. Bạn có thể thử lại.' : result || 'Đang kiểm tra…';
  return '<p class="notice '+(step.status === 'passed'?'good':'')+'">'+escape(message)+'</p>';
}

const sharePending = practice => ['queued','processing'].includes(practice?.status);
const shareWaiting = 'Đã nhận link. AI đang kiểm tra hội thoại. Khi đạt, phần Chốt ý hai thân bài sẽ tự mở.';
const shareSlow = 'Đã nhận link. AI vẫn đang kiểm tra. Trang sẽ tự cập nhật khi có kết quả.';
const shareOffline = 'Đã nhận link. Đang kết nối lại để đọc kết quả kiểm.';
const shareText = practice => sharePending(practice) ? shareWaiting : practice.message;
const transient = error => !error.status || error.status===429 || error.status>=500;

function showShare(text, pending) {
  const notice = document.querySelector('#share-status');
  if (notice.textContent!==text) notice.textContent=text;
  document.querySelector('#share-link').readOnly=pending;
  main.querySelector('[data-action="check-share"]').disabled=pending;
}

function ideasPage() {
  const session = ideas.session;
  const practice = session.practice;
  const accepted = practice.status === 'accepted';
  const share = '<section class="card stage-note"><h2>Luyện với ChatGPT</h2><p>Phân tích đề và giữ phần Phiếu ý tưởng ở cuối cuộc chat của bạn.</p>'
    + '<p><a class="btn" href="'+practiceLink+'" target="_blank" rel="noopener noreferrer">Mở đoạn chat luyện</a></p>'
    + '<label for="share-link">Link ChatGPT Share</label><div class="share-group"><input type="url" id="share-link" autocomplete="off" value="'+escape(practice.url)+'" placeholder="https://chatgpt.com/share/…" '+(sharePending(practice)?'readonly':'')+'>'
    + action('Kiểm tra link','check-share',sharePending(practice))+'</div>'
    + '<p id="share-status" role="status" class="notice '+(accepted?'good':'')+'">'+escape(shareText(practice))+'</p>'
    + '</section>';
  if (!accepted) return shell('Chuẩn bị ý tưởng','Writing Homework',question+share);
  const options = [['agree','Đồng ý'],['disagree','Không đồng ý'],['balanced','Đồng ý có điều kiện']]
    .map(([key,label])=>'<option value="'+key+'" '+(key===session.responses.stance?'selected':'')+'>'+label+'</option>').join('');
  const stance = '<section class="card"><h2>Quan điểm chung</h2><label for="stance">Mức độ đồng ý</label><select id="stance" data-q51="stance"><option value="">Chọn quan điểm</option>'+options+'</select></section>';
  const bodies = [1,2].map(body => {
    const r = session.responses;
    const section = bodyPath(body,'topic');
    const step = session.steps[section];
    return '<section><h2>Thân bài '+body+'</h2><div class="two idea-split"><article class="card"><h3>Chốt thông điệp và hai ý</h3>'
      + field(bodyPath(body,'topicSentence'),'Thông điệp chung',r[bodyPath(body,'topicSentence')])
      + '<div class="two">'+[1,2].map(idea=>field(bodyPath(body,'idea'+idea),'Ý '+idea,r[bodyPath(body,'idea'+idea)])).join('')+'</div>'
      + '<div class="actions">'+action('Check thân bài '+body,'check',step?.status==='pending',
        'data-body="'+body+'" data-section="'+section+'"')+'</div></article><aside class="card check-panel"><h3>Nhận xét</h3>'+information(step)+'</aside></div></section>';
  }).join('');
  const pair = session.steps.q51_pair;
  const pairFeedback = {
    passed:pair?.history?.at(-1)?.feedback||'Hai thân đã được đối chiếu với lập trường chung.',
    pending:'Hai thân đã đạt. AI đang đối chiếu hai thông điệp và các ý.',
    revision:pair?.history?.at(-1)?.feedback||'Em xem lại hai thân theo nhận xét đối chiếu.',
    technical_error:'Chưa đối chiếu được do lỗi kỹ thuật. Kết quả hai thân đã được giữ.',
  };
  const comparisonText=session.relation==='stance'?'Hai thông điệp chưa cùng hỗ trợ lập trường đã chọn. Em xem lại lập trường hoặc thông điệp, rồi Check phần đã sửa.'
    :pairFeedback[pair?.status]||(session.completed?pairFeedback.passed:'Check cả hai thân bài để chuyển sang dàn ý.');
  const comparison = '<section class="card"><h2>Đối chiếu hai thân bài</h2><p class="gap-top" role="status">'+escape(comparisonText)+'</p>'
    + '<div class="actions"><button class="btn" type="button" data-action="save">Lưu bản nháp</button>'
    + action('Sang chuẩn hóa dàn ý','outline',!session.completed)+'</div></section>';
  shell('Chốt ý hai thân bài','Writing Homework',question+share+stance+bodies+comparison);
}

function vocabulary(body, session) {
  const table = session.vocabulary['body'+body];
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
      const fields = index===0 ? field(bodyPath(body,'topicSentence'),'Topic Sentence',session.responses[bodyPath(body,'topicSentence')],done)
        : '<p class="notice">'+escape(session.responses[bodyPath(body,'idea'+index)])+'</p><div class="two chain">'
          + [['a','A · Tình huống / điểm đầu'],['x','X · Cầu nối'],['b','B · Kết quả']].map(([code,label])=>field(bodyPath(body,code+index),label,session.responses[bodyPath(body,code+index)],done)).join('')+'</div>';
      const label = index===0?'Topic Sentence':'Lập luận ý '+index+' · A → X → B';
      return '<details class="step '+(done?'done':'')+'" '+(!done&&!locked?'open':'')+'><summary><strong>'+label+'</strong></summary>'
        + (locked?'<p class="muted">Hoàn thành bước trước để mở phần này.</p>':fields+information(step)
          + '<div class="actions">'+(done?action('Chỉnh sửa','edit',false,'data-body="'+body+'" data-section="'+section+'"')
          : action(index===0?'Check Topic':'Check cả chuỗi','check',step.status==='pending','data-body="'+body+'" data-section="'+section+'"'))+'</div>')
        + '</details>';
    }).join('');
    return '<section class="handout-body stack" id="body-'+body+'"><h2>Thân bài '+body+'</h2><p>'+escape(session.practice01IdeaSource?.messages?.[body-1])+'</p>'+steps
      + (requiredSteps.every(step=>session.steps[bodyPath(body,step)].status==='passed')?'<section class="card"><h3>Dàn ý và từ vựng</h3>'+vocabulary(body,session)+'</section>':'')+'</section>';
  }).join('');
  shell('Chuẩn hóa dàn ý','Handout Writing',question+bodies+'<footer class="dock spread"><button class="btn" type="button" data-action="save">Lưu bản nháp</button>'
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
  const result = await api(page+'/save',{...requestState(),requestId:crypto.randomUUID(),baseVersion:current.version,responses});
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

async function resumePendingWork() {
  if (busy || !hasPendingWork(context().session)) return;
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

async function followShare(practice) {
  const hadIdeas = Boolean(main.querySelector('#stance'));
  const slowAfter = performance.now()+60_000;
  let wait = 0;
  show('');
  while (sharePending(practice)) {
    showShare(performance.now()<slowAfter ? shareWaiting : shareSlow,true);
    try {
      if (wait) await new Promise(resolve=>setTimeout(resolve,wait));
      const result = await api('ideas/read',requestState(),{signal:AbortSignal.timeout(12_000)});
      setContext(result.session);
      practice = result.session.practice;
      wait = performance.now()<slowAfter ? 2500 : 10000;
    } catch (error) {
      if (!transient(error)) {
        showShare(error.message,true);
        return;
      }
      showShare(shareOffline,true);
      await new Promise(resolve=>setTimeout(resolve,10000));
      wait=0;
    }
  }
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

async function checkShare() {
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
    await followShare(practice);
  } catch (error) {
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
  if (!control || busy) return;
  const name=control.dataset.action;
  if (name==='check-share') {
    busy=true;
    try { await checkShare(); } finally { busy=false; }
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
      await save(bodyIndex);
      const request=await api(page+'/check',{...requestState(),section,bodyIndex,requestId:crypto.randomUUID(),baseVersion:context().session.version});
      setContext(request.session);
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
      apply.textContent='L?u thay ??i';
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
          show('?? l?u. H?y Check l?i ph?n v?a ??i.');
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
    try { await followShare(ideas.session.practice); } finally { busy=false; }
  } else {
    void resumePendingWork();
  }
}
window.mountQ51Worksheet = settings => {
  worksheet=settings;
  page=settings.stage;
  attempt=settings.initial.roundOne?.attemptId;
  return load().catch(error=>shell('Chưa mở được bài luyện','Writing Homework','<p class="notice bad">'+escape(error.message)+'</p>'));
};
