import {guidedWritingExperience,guidedWritingLessonNumber} from './guided-writing.js?v=20261211-traffic-labels';
import {setupHandoutEditor} from './handout-editor.js?subject=2&v=20261128-lesson7&prior=20261119-lesson5-full-outline';
import { handoutTablesHtml } from './handout-tables.js?v=20261119-lesson5-full-outline&ideas=20261215-ideas';
const esc = value => String(value ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function handoutPreviewHtml(assignment, person, result = {tables:[]}) {
  const lesson5=guidedWritingExperience(assignment);
  return `<header class="handout-heading"><div><h2>${lesson5?'Dàn ý từ Handout Lesson '+guidedWritingLessonNumber(assignment):assignment.writingPart==='introduction'?'Dàn ý từ Handout Lesson 3':'Handout Writing'}</h2>${lesson5||assignment.writingPart==='introduction'?'':`<p>${esc(assignment.title)}</p>`}</div>${lesson5?'':'<button type="button" id="close-handout" aria-label="Đóng handout">×</button>'}</header>
    <div class="handout-sheet"><div class="handout-person"><strong>${esc(person.label)}</strong><span class="badge neutral">Đang xác định nguồn</span></div>
    <div class="handout-actions"><button type="button" id="reload-handout">Tải lại handout</button><span id="handout-status" role="status"></span></div>
    <div id="handout-content"><p class="section-note">${esc(result.message || '')}</p><div class="handout-summary-title"><h3>Bảng tổng hợp trên lớp</h3><span class="badge neutral">${result.tables.length} bảng</span></div>
    ${handoutTablesHtml(result.tables,esc)}</div></div>`;
}

function handoutDestination(value,assignmentId){
  if(typeof value!=='string'||!value)return null;
  let url;
  try{url=new URL(value,location.href);}catch{return null;}
  if(url.origin!==location.origin||url.username||url.password||url.hash||
    !url.pathname.endsWith('/writing-handouts/lesson3-writing/'))return null;
  const q=url.searchParams;
  if(q.size!==5||q.get('mode')!=='student'||q.get('workspace')!=='k67'||
    q.get('assignment')!==assignmentId||!q.get('documentId')?.trim()||q.get('ffChain')!=='1')return null;
  return url.href;
}

export function setupHandoutPreview(root,{assignment,person,initialMode='handout',onModeChange,loadHandout,saveHandout,onHandoutChange,revisitOutline,isCurrent = () => root.isConnected}) {
  const layout=root.querySelector('.student-layout'), side=root.querySelector('.study-context');
  const handout=root.querySelector('#handout-preview'), feedback=root.querySelector('#approved-feedback');
  const toggle=root.querySelector('#toggle-handout'), showFeedback=root.querySelector('#show-feedback');
  const lesson5=guidedWritingExperience(assignment);
  let mode=feedback ? 'feedback' : 'closed', request=0,copyEditor,shownOutline=false;
  handout.innerHTML=handoutPreviewHtml(assignment,person);
  handout.classList.toggle('handout-lesson5',lesson5);
  if(revisitOutline){
    const button=document.createElement('button');
    button.type='button';button.textContent=['writing-practice-q25','writing-practice-subject-choices'].includes(assignment.experience)?'Chỉnh sửa dàn ý':'Về Handout Lesson '+guidedWritingLessonNumber(assignment);
    handout.querySelector('.handout-actions').prepend(button);
    button.onclick=async()=>{
      button.disabled=true;
      try{await revisitOutline();}
      catch(error){if(isCurrent())handout.querySelector('#handout-status').textContent=error.message;}
      finally{button.disabled=false;}
    };
  }
  copyEditor=setupHandoutEditor(handout,{person,assignment,save:saveHandout,isCurrent,onChange:onHandoutChange});
  const positions={feedback:0,handout:0};
  let chainActive=false,chainMarkup,chainFingerprint,returnLink;
  function showChain(result,content,status){
    const chain=result.fastFoodChain;
    const destination=handoutDestination(chain.url,assignment.id);
    const changed=chain.changed===true;
    const confirmed=chain.confirmed===true&&chain.changed===false&&result.tables.length>0;
    const message=confirmed?'Dàn ý chỉ để tham khảo. Em tự viết mở bài vào ô bài làm.':
      changed?'Dàn ý đã thay đổi. Em cần xác nhận lại trong Handout để xem bản mới. Mở bài của em vẫn được giữ nguyên.':
      'Em chưa xác nhận dàn ý. Em vẫn có thể viết và lưu mở bài.';
    const markup=confirmed?handoutTablesHtml(result.tables,esc):'';
    if(!returnLink&&destination){
      returnLink=document.createElement('a');
      returnLink.target='_blank';
      returnLink.rel='noopener noreferrer';
      returnLink.textContent='Về Handout Lesson 3';
      returnLink.setAttribute('aria-label','Về Handout Lesson 3 (mở trong thẻ mới)');
      handout.querySelector('.handout-actions').prepend(returnLink);
    }
    if(destination)returnLink.href=destination;
    else {returnLink?.remove();returnLink=null;}
    const badge=handout.querySelector('.handout-person .badge');
    const label=confirmed?'Đã xác nhận':changed?'Cần xác nhận lại':'Chưa xác nhận';
    if(badge.textContent!==label)badge.textContent=label;
    if(status.textContent!==message)status.textContent=message;
    if(chainMarkup!==markup){content.innerHTML=markup;chainMarkup=markup;}
    chainFingerprint=confirmed?(result.fingerprint??result.sourceVersion??markup):null;
    chainActive=true;
  }
  const current = id => id === request && mode === 'handout' && isCurrent() && handout.isConnected;
  async function reload({refresh=false}={}) {
    const id=++request, status=handout.querySelector('#handout-status'), content=handout.querySelector('#handout-content');
    if(!chainActive)status.textContent='Đang mở kết quả handout…';
    handout.setAttribute('aria-busy','true');
    if(!chainActive&&!lesson5&&!copyEditor.isDirty())content.innerHTML='';
    try {
      const result=await loadHandout({refresh,isCurrent:()=>current(id)});
      if(!current(id))return;
      if(result.assignmentId !== assignment.id || !Array.isArray(result.tables))throw Error('Kết quả handout không khớp bài đang mở.');
      if(assignment.experience==='fast-food-introduction-v1'&&result.fastFoodChain&&result.readMode!=='submission-snapshot'){
        showChain(result,content,status);
        return;
      }
      if(chainActive&&result.readMode!=='submission-snapshot')throw Error('Chưa xác minh được dàn ý của lượt này.');
      if(chainActive){returnLink?.remove();returnLink=null;chainActive=false;chainMarkup=undefined;}
      if(lesson5&&shownOutline&&result.status!=='ready')throw Error(result.message||'Chưa tải được dàn ý mới.');
      const snapshot=result.readMode==='snapshot';
      const retained=['confirmed-outline','subject-choices'].includes(result.readMode);
      handout.querySelector('#reload-handout').hidden=retained&&['writing-practice-q25','writing-practice-subject-choices'].includes(assignment.experience)&&Boolean(revisitOutline);
      handout.querySelector('#reload-handout').textContent=retained?'Thử lại kết nối':snapshot?'Xem lại bản đã lấy':'Tải lại handout';
      status.textContent=retained?'Đang xem dàn ý đã xác nhận':result.readAt ? (snapshot?'Bản đọc K67 lúc ':'Đã đọc bản mới nhất · ')+new Date(result.readAt).toLocaleString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh',day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'}) : '';
      const scroll=side.scrollTop;
      await copyEditor.receive(result);
      if(lesson5&&current(id)){
        shownOutline=result.status==='ready'&&result.tables.length>0;
        side.scrollTop=scroll;
      }
    } catch(e) {
      if(!current(id))return;
      if(chainActive){returnLink?.remove();returnLink=null;chainMarkup=undefined;chainFingerprint=null;}
      if(lesson5&&shownOutline){
        status.textContent='Đang giữ dàn ý đang xem. '+e.message;
        return;
      }
      status.textContent='Chưa tải được handout';
      if(!copyEditor.isDirty())handout.querySelector('.handout-person .badge').textContent='Chưa xác định nguồn';
      content.innerHTML=`<p class="error-panel">${esc(e.message)}</p><p>Em vẫn có thể viết và lưu bài. Bấm Tải lại handout để thử lại.</p>`;
    }
    finally {if(current(id))handout.removeAttribute('aria-busy');}
  }
  const select=(next,focus=false)=>{
    if(mode !== 'closed') positions[mode]=side.scrollTop;
    request++; mode=next;
    if(mode === 'handout') {

      const close=handout.querySelector('#close-handout');
      if(close)close.onclick=()=>{void copyEditor.backup();select(feedback?'feedback':'closed',true);};
      handout.querySelector('#reload-handout').onclick=()=>void reload({refresh:true});
    }
    handout.hidden=mode !== 'handout';
    if(feedback) feedback.hidden=mode !== 'feedback';
    side.hidden=mode === 'closed'; layout.classList.toggle('handout-open',mode === 'handout');
    toggle.setAttribute('aria-expanded',String(mode === 'handout'));
    toggle.textContent=lesson5?(mode==='handout'?'Đóng dàn ý':'Xem dàn ý Lesson '+guidedWritingLessonNumber(assignment)):assignment.writingPart==='introduction' ? (mode==='handout'?'Đóng dàn ý':'Xem dàn ý Lesson 3') : (mode==='handout'?'Đóng handout Writing':'Xem handout Writing');
    if(showFeedback) showFeedback.setAttribute('aria-pressed',String(mode === 'feedback'));
    side.setAttribute('aria-label',mode === 'handout'?'Handout Writing trên lớp':'Nhận xét đã duyệt');
    side.tabIndex=0; side.scrollTop=positions[mode] || 0;
    onModeChange?.(mode);
    if(focus) (mode === 'handout' ? handout.querySelector('#close-handout')||side : toggle).focus({preventScroll:true});
    if(mode === 'handout')void reload();
  };
  toggle.onclick=()=>select(mode==='handout'?(feedback?'feedback':'closed'):'handout',true);
  if(showFeedback) showFeedback.onclick=()=>select('feedback');
  root.querySelectorAll('a[href="#approved-feedback"]').forEach(link=>link.addEventListener('click',()=>select('feedback')));
  handout.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();select(feedback?'feedback':'closed',true);}});
  if(lesson5)handout.addEventListener('click',event=>{
    const link=event.target.closest('.handout-outline-nav a,[data-handout-go-to-essay]');
    const target=link&&document.getElementById(link.hash.slice(1));
    if(!target||!root.contains(target))return;
    event.preventDefault();
    target.scrollIntoView({block:target.id==='essay'?'center':'start'});
    target.focus({preventScroll:true});
  });
  const editor=root.querySelector('.editor-card'); editor.tabIndex=0;editor.setAttribute('aria-label','Đề bài và bài làm của em');
  // Vào bài mới/reload luôn mở handout; cập nhật trạng thái trong cùng lượt
  // xem giữ lựa chọn đóng/đọc phản hồi của HV, không tự bật lại khi đang viết.
  select(['handout','closed',...(feedback?['feedback']:[])].includes(initialMode)?initialMode:'handout');
  if(assignment.experience!=='fast-food-introduction-v1')return copyEditor;
  return {
    backup:copyEditor.backup,flush:copyEditor.flush,isDirty:copyEditor.isDirty,receive:copyEditor.receive,
    get revision(){return copyEditor.revision;},
    get fingerprint(){return chainActive?chainFingerprint:copyEditor.fingerprint;},
    refreshChain(){if(chainActive&&current(request))void reload({refresh:true});}
  };
}
