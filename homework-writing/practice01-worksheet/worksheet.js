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
    if(!transient(error))throw error;
    if(context().session.ideaPolicy&&(payload.section?.endsWith('_depth')||payload.action==='useTwo')){
      const before=context().session;
      const read=await api(page+'/read',requestState(),{signal:AbortSignal.timeout(12000)});
      const current=read.session;
      if(!current||current.ref!==before.ref||current.version!==payload.baseVersion){
        // Reuse the receipt for a completed edit. A concurrent edit must not be overwritten.
        if(current?.ref===before.ref&&payload.action==='useTwo'&&current.version===payload.baseVersion+1)
          return api(path,payload);
        throw Object.assign(new Error('Bài đã thay đổi ở nơi khác.'),{status:409,code:'VERSION_CONFLICT'});
      }
      if(payload.section&&JSON.stringify(current.steps[payload.section])!==JSON.stringify(before.steps[payload.section]))
        return read;
      return api(path,payload);
    }
    if(!guided())throw error;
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

const committed=(s,b)=>s.oneIdeaBodies?.includes(b)===true&&s.steps[bodyPath(b,'depth')]?.status==='passed';
const allowsOne=(s,b)=>s.ideaPolicy?.minimum?.[b-1]===1;
const approved=(s,b)=>['topic','si1',committed(s,b)?'depth':'si2'].every(key=>s.steps[bodyPath(b,key)]?.status==='passed');
const withVocab=(s,b)=>approved(s,b)&&s.vocabulary['body'+b]?.status==='ready';
const jumpButton=(text,id)=>'<button type="button" class="btn" data-action="focus-field" data-field="'+escape(id)+'">'+escape(text)+'</button>';
function focusTarget(id){
  const target=document.getElementById(id);
  if(!target)return;
  const detail=target.closest('details');
  if(detail)detail.open=true;
  const control=target.matches('textarea,select,button')?target:target.querySelector('textarea:not([readonly]),button:not([disabled])')||target;
  if(!control.hasAttribute('tabindex')&&!control.matches('textarea,select,button'))control.tabIndex=-1;
  control.focus({preventScroll:true});
  control.scrollIntoView({behavior:'instant',block:'center'});
}
function choice(s,b){
  const step=s.steps[bodyPath(b,'depth')],second=s.steps[bodyPath(b,'si2')];
  if(!s.ideaPolicy?.depth?.includes(b)||s.steps[bodyPath(b,'si1')].status!=='passed'||['pending','passed'].includes(second.status))return '';
  const ready=committed(s,b),pending=step?.status==='pending',needs=step?.status==='revision';
  const hasDraft=['idea','a','x','b'].some(k=>s.responses[bodyPath(b,k+'2')]?.trim());
  const paused=s.depthPaused&&!ready&&!pending;
  const note=paused?'Tạm dừng Check độ sâu. Em có thể tiếp tục làm Ý 2. Các phần đã đạt vẫn được giữ.':ready||needs?escape(latest(step)?.feedback):
    pending?'Đang kiểm tra độ sâu của Ý 1…':step?.status==='technical_error'?'Chưa nhận được kết quả. Em có thể Check lại hoặc làm Ý 2.':
    'Em có thể phát triển thêm ý 2 hoặc hoàn thành thân bài với một ý nếu lập luận đã đủ sâu.';
  const attr='data-body="'+b+'" data-section="'+bodyPath(b,'depth')+'"';
  return '<section class="card" id="q51-choice-'+b+'"><h3>'+(ready?'Thân bài '+b+' đã đạt với 1 ý':'✓ Ý 1 đã đạt')+
    '</h3><p class="notice" role="status">'+note+'</p>'+
    (needs?'<p>Em có thể chỉnh Ý 1 hoặc làm tiếp Ý 2.</p>':'')+
    (ready||paused?'':'<p class="muted" id="q51-draft-'+b+'" '+(hasDraft?'':'hidden')+'>Ý 2 vẫn được giữ trong nháp. Nếu em chọn một ý, Ý 2 sẽ không có trong bản xác nhận.</p>')+
    '<div class="actions">'+(ready?action('Quay lại làm Ý 2','use-two',false,attr):pending?'':
      action('Tiếp tục làm ý 2','focus-field',false,'data-field="q51-step-'+b+'-si2"')+
      (paused?'':'<button type="button" class="btn" data-action="check" '+attr+'>Check xem 1 ý đã đủ chưa</button>')+
      (needs?jumpButton('Sửa Ý 1','q51-step-'+b+'-si1'):''))+'</div></section>';
}
function remaining(s,unsaved={}){
  if(!s.ideaPolicy)return '';
  const rows=[],r={...s.responses,...unsaved};
  const row=(text,target,label)=>rows.push('<div class="actions"><p>'+escape(text)+'</p>'+jumpButton(label,target)+'</div>');
  if(page==='ideas'&&!r.stance)row('Em cần chọn quan điểm chung.','stance','Chọn quan điểm');
  for(const b of [1,2]){
    const p='body'+b+'_',title='Thân bài '+b;
    const add=(message,key)=>row(title+' · '+message,key,'Đến '+title);
    if(page==='ideas'){
      const step=s.steps[p+'topic'];
      if(step.status==='passed'&&!Object.keys(unsaved).some(k=>k.startsWith(p)||k==='stance'&&(!living||b===2)))continue;
      const keys=['topicSentence','idea1',...(allowsOne(s,b)?[]:['idea2'])];
      const k=keys.find(key=>!r[p+key]?.trim());
      if(k==='idea2')row(title+' còn thiếu Ý 2.',p+k,'Đến Ý 2 của '+title);
      else if(k)add(k==='idea1'?'Còn thiếu Ý 1.':'Còn thiếu thông điệp chung.',p+k);
      else add(step.status==='pending'?'Đang Check…':'Em cần Check thông điệp và các ý.','q51-body-'+b);
      continue;
    }
    if(withVocab(s,b))continue;
    if(approved(s,b)){
      add(s.vocabulary['body'+b]?.status==='failed'?'Em hãy thử lại phần từ vựng.':'Đang chuẩn bị từ vựng.','q51-vocab-'+b);
      continue;
    }
    const key=['topic','si1','si2'].find(k=>s.steps[p+k].status!=='passed');
    const pending=s.steps[p+key]?.status==='pending';
    if(key==='si2'&&!pending&&allowsOne(s,b)){
      const step=s.steps[p+'depth'];
      add(step?.status==='pending'?'Đang kiểm tra độ sâu của Ý 1…':s.depthPaused?'Em cần hoàn thiện Ý 2. Check độ sâu đang tạm dừng.':step?.status==='revision'?'Em cần bổ sung lập luận cho Ý 1 hoặc làm Ý 2.':
        'Ý 1 đã đạt. Em cần hoàn thiện Ý 2 hoặc Check xem một ý đã đủ sâu chưa.','q51-choice-'+b);
    }else{
      const name=key==='topic'?'Topic sentence':'Ý '+key.at(-1);
      const keys=key==='topic'?['topicSentence']:['a','x','b'].map(k=>k+key.at(-1));
      const field=keys.find(k=>!r[p+k]?.trim());
      add(pending?'Đang Check '+name+'…':'Em cần hoàn thiện '+name+'.',field?p+field:'q51-step-'+b+'-'+key);
    }
  }
  if(!rows.length&&page==='ideas'&&!s.completed)row('Em cần xem kết quả đối chiếu hai thân bài.','q51-comparison','Đến phần đối chiếu');
  if(!rows.length&&Object.keys(unsaved).length)row('Em cần lưu thay đổi trước khi tiếp tục.','q51-dock','Đến phần lưu');
  return rows.length?'<section class="card"><h2>Em còn cần làm gì?</h2>'+rows.join('')+'</section>':'';
}
function syncDraftProgress(){
  const s=context().session;
  if(!s.ideaPolicy)return;
  const fields=changedFields();
  const panel=document.getElementById('q51-progress');
  if(panel)panel.innerHTML=remaining(s,fields);
  if(page==='outline'){
    for(const n of [1,2]){
      const hint=document.getElementById('q51-draft-'+n);
      if(hint)hint.hidden=!['idea','a','x','b'].some(k=>(fields[bodyPath(n,k+'2')]??s.responses[bodyPath(n,k+'2')])?.trim());
    }
  }
  const next=main.querySelector('[data-action="'+(page==='ideas'?'outline':'homework')+'"]');
  if(next)next.disabled=!!Object.keys(fields).length||conflicted||
    !(page==='ideas'?s.completed:[1,2].every(n=>withVocab(s,n)));
}
let pendingJump=null,conflicted=false;
function rememberFirst(s,b){
  const viewport=window.frameElement?window.parent:window;
  pendingJump={b,ref:s.ref,y:viewport.scrollY};
}
function nextTarget(s){
  if(!pendingJump)return;
  const {b,ref,y}=pendingJump;
  const step=s.steps[bodyPath(b,'si1')];
  if(step?.status==='pending')return;
  pendingJump=null;
  if(step?.status!=='passed'||s.ref!==ref||document.hidden)return;
  const first=document.getElementById('q51-step-'+b+'-si1');
  const frame=window.frameElement,viewport=frame?window.parent:window;
  const offset=frame?.getBoundingClientRect().top??0,r=first?.getBoundingClientRect();
  if(!r||offset+r.bottom<0||offset+r.top>viewport.innerHeight||Math.abs(viewport.scrollY-y)>120||
    document.activeElement!==document.body&&!first.contains(document.activeElement))return;
  return allowsOne(s,b)?'q51-choice-'+b:'q51-step-'+b+'-si2';
}

function ideasPage() {
  const session = ideas.session;
  const practice = session.practice;
  const accepted = practice.status === 'accepted';
  const guidance=living?'Thân bài 1 cần hai nguyên nhân khác nhau. Thân bài 2 cần một hoặc hai ý đánh giá.':
    'Mỗi thân bài có thể có một hoặc hai ý. Hai thân cần đóng góp khác nhau và cùng làm rõ quan điểm của em.';
  const share = '<section class="card stage-note"><h2>Luyện với ChatGPT</h2><p>Phân tích đề và giữ phần Phiếu ý tưởng ở cuối cuộc chat của bạn.</p>'
    + (session.ideaPolicy?'<p>'+guidance+' Nếu chọn một ý, em sẽ cần Check độ sâu của lập luận trước khi sang viết.</p>'+
      '<details><summary>Nếu chatbot yêu cầu thêm ý ở thân không bắt buộc</summary><p>Em có thể gửi lời nhắn này trong cuộc trò chuyện đang làm.</p><p>Hãy để tôi tự chốt ý và chỉ tổng kết các ý tôi chọn. '+guidance+
      ' Khi tôi chọn một ý, hãy bỏ dòng Ý 2 của thân đó trong Phiếu ý tưởng. Chưa cần triển khai A → X → B.</p></details>':'')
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
    return '<section id="q51-body-'+body+'"><h2>'+livingTitle(body)+'</h2><div class="two idea-split"><article class="card"><h3>Chốt thông điệp và '+(allowsOne(session,body)?'ý':'hai ý')+'</h3>'+
      (session.ideaPolicy?'<p>'+(allowsOne(session,body)?'Ý 2 không bắt buộc. Nếu chọn một ý, em sẽ cần Check độ sâu của lập luận trước khi sang viết.':'Cần 2 ý khác nhau.')+'</p>':'')
      + field(bodyPath(body,'topicSentence'),'Thông điệp chung',r[bodyPath(body,'topicSentence')])
      + '<div class="two">'+[1,2].map(idea=>field(bodyPath(body,'idea'+idea),'Ý '+idea+(idea===2&&allowsOne(session,body)?' · Không bắt buộc':''),r[bodyPath(body,'idea'+idea)])).join('')+'</div>'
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
    '</p><ol>'+[1,2].filter(i=>seed[bodyPath(n,'idea'+i)]?.trim()).map(i=>'<li>'+escape(seed[bodyPath(n,'idea'+i)])+'</li>').join('')+'</ol>').join('')+
    action('Dùng nội dung phiếu mới','apply-sheet')+'</details></section>':'';
  shell('Chốt ý hai thân bài','Writing Homework',question+'<details class="card"><summary>Đã xác nhận phần luyện · Xem hoặc đổi link</summary>'+share+'</details>'+preview+(guided()?noteOnLanguage:'')+stance+bodies+'<div id="q51-progress">'+remaining(session)+'</div>'+comparison);
}

function vocabulary(body, session) {
  const table = session.vocabulary['body'+body];
  if (guided()&&table?.status==='failed')return '<p class="notice">Chưa chuẩn bị được từ vựng. Kết quả đã đạt được giữ nguyên.</p>'+
    action('Thử lại từ vựng','check',false,'data-body="'+body+'" data-section="vocabulary"');
  if (!table || table.status !== 'ready') return '<p class="notice">Đang chuẩn bị từ vựng theo các chuỗi đã duyệt.</p>';
  const columns = ['A','X','B'];
  return '<div class="vocab-wrap"><table class="vocab"><thead><tr><th scope="col">Ý</th>'+columns.map(column=>'<th scope="col">'+column+'</th>').join('')+'</tr></thead><tbody>'
    + (committed(session,body)?[1]:[1,2]).map(idea=>'<tr><th scope="row">Ý '+idea+'</th>'+columns.map(column => '<td>'+escape(session.responses[bodyPath(body,column.toLowerCase()+idea)])
    + '<div class="terms">'+(table.groups[column+idea]||[]).map(item=>'<strong lang="en">'+escape(item.phrase)+'</strong> · '+escape(item.meaningVi)).join('<br>')+'</div></td>').join('')+'</tr>').join('')
    + '</tbody></table></div>';
}

function outlinePage() {
  const session = outline.session;
  const requiredSteps = ['topic','si1','si2'];
  const complete = [1,2].every(body=>withVocab(session,body));
  const bodies = [1,2].map(body=>{
    const steps = requiredSteps.map((key,index)=>{
      const section = bodyPath(body,key);
      const step = session.steps[section];
      const depth=session.steps[bodyPath(body,'depth')];
      const options=index===2?choice(session,body):'';
      if(index===2&&(committed(session,body)||depth?.status==='pending'))return options;
      const locked = index>0 && session.steps[bodyPath(body,requiredSteps[index-1])].status!=='passed';
      const done = step.status === 'passed';
      const readOnly = done || guided()&&step.status==='pending';
      const fields = index===0 ? field(bodyPath(body,'topicSentence'),guided()?'Câu chủ đề (Topic Sentence)':'Topic Sentence',session.responses[bodyPath(body,'topicSentence')],readOnly)
        : (index===2&&!done&&allowsOne(session,body)&&(!session.responses[bodyPath(body,'idea2')]?.trim()||session.supplementalIdeas?.[body])
          ?field(bodyPath(body,'idea2'),'Ý 2',session.responses[bodyPath(body,'idea2')],readOnly)
          :'<p class="notice">'+escape(session.responses[bodyPath(body,'idea'+index)])+'</p>')+'<div class="two chain">'
          + [['a','A · Tình huống / điểm đầu'],['x','X · Cầu nối'],['b','B · Kết quả']].map(([code,label])=>field(bodyPath(body,code+index),label,session.responses[bodyPath(body,code+index)],readOnly)).join('')+'</div>';
      const label = index===0?'Topic Sentence':'Lập luận ý '+index+' · A → X → B';
      return options+'<details id="q51-step-'+body+'-'+key+'" data-q51-step="'+section+'" class="step '+(done?'done':'')+'" '+(!done&&!locked?'open':'')+'><summary><strong>'+label+'</strong></summary>'
        + (locked?'<p class="muted">Hoàn thành bước trước để mở phần này.</p>':fields+information(step)
          + '<div class="actions">'+(done?action('Chỉnh sửa','edit',false,'data-body="'+body+'" data-section="'+section+'"')
          : action(checkLabel(step,index===0?'Check Topic':'Check cả chuỗi'),'check',step.status==='pending','data-body="'+body+'" data-section="'+section+'"'))+'</div>')
        + '</details>';
    }).join('');
    return '<section class="handout-body stack" id="q51-body-'+body+'"><h2>'+livingTitle(body)+'</h2><p>'+escape(session.practice01IdeaSource?.messages?.[body-1])+'</p>'+steps
      + (approved(session,body)?'<section class="card" id="q51-vocab-'+body+'"><h3>Dàn ý và từ vựng</h3>'+vocabulary(body,session)+'</section>':'')+'</section>';
  }).join('');
  shell('Chuẩn hóa dàn ý','Handout Writing',question+(guided()?noteOnLanguage:'')+bodies+'<div id="q51-progress">'+remaining(session)+'</div><footer class="dock spread" id="q51-dock"><button class="btn" type="button" data-action="save">Lưu bản nháp</button>'
    +action('Xác nhận dàn ý và sang viết','homework',!complete)+'</footer>');
}

function context() {
  return page === 'outline' ? outline : ideas;
}
function showOutdated(){
  conflicted=true;
  pendingJump=null;
  rememberDraft();
  syncDraftProgress();
  show('Bài đã thay đổi ở nơi khác. Nháp trên thiết bị vẫn được giữ. Em đọc bản mới trước khi tiếp tục.','bad');
  status.insertAdjacentHTML('beforeend',' '+action('Đọc bản mới','refresh-state'));
  status.querySelector('button').onclick=()=>window.parent.location.reload();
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
  if(page==='ideas'&&ideas.session.practice.status!=='accepted'&&!sharePending(ideas.session.practice)){
    const input=main.querySelector('#share-link'),ctx=requestState();
    if(input)window.mountPracticeChain?.({input,open:input.closest('section').querySelector('a[target="_blank"]'),
      check:main.querySelector('[data-action="check-share"]'),
      active:()=>page==='ideas'&&ctx.ref===context().session.ref,
      request:async body=>{const data=await api('ideas/share',{...ctx,...body});return data.practice||data;}});
  }
  try {
    const stored = JSON.parse(sessionStorage.getItem(draftStorageKey()) || 'null');
    if(stored&&stored.version!==context().session.version&&Object.keys(stored.fields??{}).length){
      const detail=document.createElement('details');detail.className='card';
      detail.innerHTML='<summary>Nháp trên thiết bị khác bản đã lưu · Xem lại</summary>'+
        Object.entries(stored.fields).map(([key,value])=>'<p><strong>'+escape(document.querySelector('label[for="'+CSS.escape(key)+'"]')?.textContent||'Ghi chú')+'</strong></p><p>'+escape(value)+'</p>').join('');
      main.append(detail);
    }
    if (stored?.version === context().session.version) {
      for (const input of main.querySelectorAll('[data-q51]')) {
        if (!input.readOnly && Object.hasOwn(stored.fields,input.dataset.q51)) input.value=stored.fields[input.dataset.q51];
      }
    }
  } catch {}
  syncDraftProgress();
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
  const target=page==='outline'&&next.ideaPolicy?.autoOpen?nextTarget(next):null;
  // Render into an inert container so unchanged body cards retain focus and selection.
  const temporary=document.createElement('div');
  renderTarget=temporary;
  try { if(page==='outline')outlinePage(); else ideasPage(); }
  finally { renderTarget=main; }
  const changed=[1,2].filter(body=>{
    const prefix='body'+body+'_';
    const projection=session=>[
      Object.entries(session.steps).filter(([key])=>key.startsWith(prefix)),
      session.vocabulary['body'+body],session.oneIdeaBodies?.includes(body),session.depthPaused,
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
  syncDraftProgress();
  if(target)requestAnimationFrame(()=>focusTarget(target));
}

async function resumePendingWork() {
  if (busy || polling || !hasPendingWork(context().session)) return;
  if(guided()||context().session.ideaPolicy) {
    polling=true;
    try {
      const end=performance.now()+120000;
      while(performance.now()<end && hasPendingWork(context().session)){
        await new Promise(resolve=>setTimeout(resolve,2500));
        if(busy)continue;
        const current=context().session;
        const updated=(await api(page+'/read',requestState())).session;
        if(busy||current!==context().session||updated.ref!==current.ref||updated.version<current.version)continue;
        if(updated.version>current.version&&current.ideaPolicy){showOutdated();return;}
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
      const parts=input.chain?.submission();
      const result=await api('ideas/share',{...requestState(),...(parts?.links.length>1?parts:{url}),requestId:crypto.randomUUID()},
        {signal:AbortSignal.timeout(15_000)});
      practice=result.practice||result;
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
  if (e.target.matches('[data-q51]')){rememberDraft();syncDraftProgress();}
});
main.addEventListener('click', async e => {
  const control=e.target.closest('[data-action]');
  if (!control) return;
  const name=control.dataset.action;
  if(name==='focus-field'){
    focusTarget(control.dataset.field);
    return;
  }
  if(living&&name==='replace-link'){
    shareEpoch++;busy=false;showShare('Dán đường dẫn Share mới rồi nhấn Kiểm tra link.',false);
    document.getElementById('share-link').select();return;
  }
  if(busy||control.disabled)return;
  if(conflicted){showOutdated();return;}
  if(main.querySelector('[data-active-edit]')){show('Em lưu hoặc hủy phần đang chỉnh trước khi tiếp tục.','bad');return;}
  if(living&&name==='apply-sheet'&&ideas.session.sheetPreview){
    for(const [key,value] of Object.entries(ideas.session.sheetPreview)){
      const field=document.getElementById(key);if(field)field.value=value;
    }
    rememberDraft();syncDraftProgress();show('Đã điền phiếu mới vào bản nháp. Em kiểm tra rồi lưu hoặc Check từng thân.');return;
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
    } else if (name === 'use-two'){
      const previous=context().session,bodyIndex=Number(control.dataset.body);
      if(page!=='outline'||!committed(previous,bodyIndex))return;
      const result=await sendWithReceipt('outline/edit',{...requestState(),action:'useTwo',
        bodyIndex,baseVersion:previous.version,requestId:crypto.randomUUID()});
      const draft=changedFields();
      setContext(result.session);
      updateCheckedRegions(previous,draft);
      focusTarget('q51-step-'+bodyIndex+'-si2');
      show('Đã mở lại Ý 2. Em tiếp tục từ bản nháp.');
      return;
    } else if (name === 'check') {
      const bodyIndex=Number(control.dataset.body);
      const {section}=control.dataset;
      const policy=context().session.ideaPolicy,depth=section.endsWith('_depth');
      if(depth&&(!policy?.depth?.includes(bodyIndex)||context().session.steps[section]?.status==='pending'))return;
      if (page === 'outline' && section.endsWith('_si2')&&!policy?.autoOpen) {
        const opened=await api('outline/second-idea',{...requestState(),bodyIndex});
        setContext(opened.session);
      }
      if((guided()||policy)&&bodyIndex&&section!=='vocabulary'&&!depth){
        const fields=page==='ideas'?['topicSentence','idea1',...(allowsOne(context().session,bodyIndex)?[]:['idea2'])]:
          section.endsWith('_topic')?['topicSentence']:
          [...(section.endsWith('_si2')?['idea2']:[]),...['a','x','b'].map(key=>key+section.at(-1))];
        const empty=fields.map(key=>document.getElementById(bodyPath(bodyIndex,key))).find(input=>input&&
          /^(?:[ .…_–—-]*|để sau)$/i.test(input.value.trim()));
        if(empty){
          empty.focus();
          show('Còn ô chưa điền. Em bổ sung ô đang chọn rồi Check lại.','bad');
          return;
        }
      }
      if(bodyIndex&&section!=='vocabulary')await save(bodyIndex);
      const previous=context().session;
      if(policy?.autoOpen&&section.endsWith('_si1'))rememberFirst(previous,bodyIndex);
      const request=await sendWithReceipt(page+'/check',{...requestState(),section,bodyIndex,requestId:crypto.randomUUID(),baseVersion:context().session.version});
      const draft=changedFields();
      setContext(request.session);
      if(guided()||policy){
        updateCheckedRegions(previous,draft);
        show(depth?(request.session.steps[section]?.status==='pending'?'Đang kiểm tra độ sâu của Ý 1…':'Đã cập nhật.'):'Đã nhận · AI đang kiểm tra.');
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
      apply.dataset.activeEdit='true';
      apply.textContent='Lưu thay đổi';
      const cancel=document.createElement('button');
      cancel.type='button';cancel.className='btn';cancel.textContent='Hủy';
      cancel.onclick=()=>{
        if(busy)return;
        for(const el of block.querySelectorAll('textarea'))el.value=context().session.responses[el.dataset.q51];
        rememberAndRender();show('');
      };
      apply.onclick=async()=>{
        if(busy||conflicted)return;
        busy=true;apply.disabled=true;
        const current=context().session;
        let session=current;
        try {
          for (const input of block.querySelectorAll('textarea')) {
            if (input.value===session.responses[input.dataset.q51]) continue;
            const saved=await sendWithReceipt('outline/edit',{...requestState(),field:input.dataset.q51,value:input.value,
              bodyIndex:Number(control.dataset.body),requestId:crypto.randomUUID(),baseVersion:session.version});
            session=saved.session;
            setContext(session);
          }
          rememberDraft();
          render();
          show(living?'Đã lưu thay đổi. Em Check lại phần đã sửa rồi xác nhận dàn ý để cập nhật bài viết. Bản nháp vẫn được giữ.':'Đã lưu. Hãy Check lại phần vừa đổi.');
        } catch(error) { if(error.status===409)showOutdated();else show(error.message,'bad'); }
        finally{busy=false;apply.disabled=false;}
      };
      control.replaceWith(apply,cancel);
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
      if(conflicted||Object.keys(changedFields()).length||![1,2].every(n=>withVocab(context().session,n))){
        show('Em lưu thay đổi và hoàn thiện dàn ý trước khi sang viết.','bad');return;
      }
      const value=await api('homework/open',{...sourceForOutline(),outlineRef:outline.session.ref,outlineVersion:outline.session.version});
      worksheet.openHomework(value.href);
      return;
    }
    if (name==='check') rememberAndRender();
    else render();
    show(done?'Đã cập nhật.':stillChecking);
  } catch (error) {
    pendingJump=null;
    if(error.status===409&&context().session.ideaPolicy&&['VERSION_CONFLICT','PRACTICE01_IDEAS_CHANGED','PRACTICE01_OUTLINE_CHANGED','PRACTICE_OUTLINE_STALE'].includes(error.code))showOutdated();
    else if(error.code==='DEPTH_PAUSED')show('Tạm dừng Check độ sâu. Em có thể tiếp tục làm Ý 2.','bad');
    else if(error.code==='IDEAS_REPEATED')show('Ý 2 cần có đóng góp khác Ý 1. Em hãy kiểm tra lại.','bad');
    else show(error.message,'bad');
  } finally {
    control.disabled=false;
    syncDraftProgress();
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
