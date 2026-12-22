import {sessionHeading} from '/izone-ai-team-pages/progress-log/releases/68bcbf9c1bc4efd4/progress-log/session-presentation.js';
// Nhận xét đã được server kiểm người/lớp/buổi. Chỉ dựng chữ; không thực thi HTML từ GV.
export function node(tag,value='',className='') {
  const element=document.createElement(tag);element.textContent=value;element.className=className;return element;
}
export function commentPanel(comment,{compact=false}={}) {
  if(!comment?.noteText || comment.visibility==='hidden') return null;
  const panel=node('section','','session-comment'+(compact?' compact':''));
  panel.dataset.sessionComment=String(comment.sessionNumber);
  panel.append(node('b',compact?'Nhận xét':'Nhận xét của giáo viên'));
  if(!compact) panel.append(node('small',[comment.authorDisplayName||'Giáo viên',
    comment.updatedAt?new Date(comment.updatedAt).toLocaleString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh'}):''].filter(Boolean).join(' · ')));
  if(comment.speaking){
    for(const [key,label] of [['strengths','Điểm mạnh'],['improvements','Cần cải thiện']]){
      if(!comment.speaking[key])continue;
      const p=node('p');
      p.append(node('strong',label),node('br'),document.createTextNode(comment.speaking[key]));
      panel.append(p);
    }
  }else panel.append(node('p',comment.noteText));
  return panel;
}
export function latestComment(sessions,onOpen) {
  const session=[...sessions].filter(s=>s.sessionComment?.visibility!=='hidden'&&s.sessionComment?.noteText)
    .sort((a,b)=>Date.parse(b.sessionComment.updatedAt)-Date.parse(a.sessionComment.updatedAt))[0];
  if(!session) return null;
  const box=commentPanel(session.sessionComment);box.classList.add('latest-session-comment');
  box.prepend(node('small','LỜI NHẮN MỚI NHẤT TỪ GIÁO VIÊN','studentPortalEyebrow'),
    node('h2',sessionHeading(session,{title:session.title})));
  const button=node('button','Xem lại buổi học này →','mini-action');button.type='button';
  button.addEventListener('click',()=>onOpen(session));box.append(button);return box;
}
const commentViews=new WeakMap();
export function paintJourneyComments(root,list,sessions,onOpen,{showLatest=true}={}) {
  const signature=JSON.stringify(sessions.map(s=>({sessionNumber:s.sessionNumber,title:s.title,sessionDate:s.sessionDate,comment:s.sessionComment})));
  if(commentViews.get(root)!==signature){root.querySelector('.latest-session-comment')?.remove();
    const latest=showLatest&&latestComment(sessions,onOpen);if(latest){let host=list;while(host.parentElement!==root&&host.parentElement)host=host.parentElement;host.before(latest);}commentViews.set(root,signature);}
  let filter=root.querySelector('.journey-comment-filter select');
  if(!filter){const label=node('label','Hiển thị','journey-comment-filter');filter=node('select');filter.setAttribute('aria-label','Lọc buổi học theo nhận xét');
    for(const [value,text] of [['all','Tất cả buổi học'],['comments','Buổi có nhận xét']]){const option=node('option',text);option.value=value;filter.append(option);}label.append(filter);list.before(label);}
  const apply=()=>{const visible=new Set(sessions.filter(s=>s.sessionComment?.noteText&&s.sessionComment.visibility!=='hidden').map(s=>String(s.sessionNumber)));
    for(const card of list.children){
      const nested=card.hasAttribute('data-history-group');
      const rows=nested?[...card.children].filter(child=>child.dataset.sessionNumber):[card];
      for(const row of rows)row.hidden=filter.value==='comments'&&!visible.has(row.dataset.sessionNumber);
      if(nested)card.hidden=rows.every(row=>row.hidden);
    }};
  filter.onchange=apply;apply();
}
export function bindDialogDismiss(dialog) {
  if(dialog.dataset.outsideDismiss)return;dialog.dataset.outsideDismiss='true';
  const outside=e=>{const r=dialog.getBoundingClientRect();return e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom;};
  let pressedOutside=false;
  dialog.addEventListener('pointerdown',e=>{pressedOutside=outside(e);});
  dialog.addEventListener('click',e=>{if(pressedOutside&&outside(e))dialog.close();pressedOutside=false;});
}
// Một lượt đọc mỗi 30 giây khi tab đang thấy; đổi người/view hủy response cũ.
export function createCommentPoller({request,context,onData,onError=()=>{}}) {
  let timer,controller,generation=0,disposed=false,activeKey;
  const key=value=>JSON.stringify(value);
  async function refresh() {
    const value=context();
    if(activeKey&&value&&!document.hidden&&activeKey===key(value))return;
    clearTimeout(timer);controller?.abort();activeKey=null;const run=++generation;
    if(disposed||document.hidden||!value)return;
    activeKey=key(value);
    const current=controller=new AbortController();const timeout=setTimeout(()=>current.abort(),15000);
    try {
      const data=await request('/student/session-comments',{body:value,signal:controller.signal});
      if(run===generation&&key(context())===key(value)&&!disposed)onData(data,value);
    }catch(error){if(run===generation&&!disposed)onError(error);}
    finally{clearTimeout(timeout);if(run===generation&&!disposed){activeKey=null;timer=setTimeout(refresh,28000+Math.random()*2000);}}
  }
  const visibility=()=>{if(document.hidden){clearTimeout(timer);controller?.abort();activeKey=null;generation++;}else void refresh();};
  document.addEventListener('visibilitychange',visibility);
  window.addEventListener('online',visibility);
  return {refresh,stop(){disposed=true;generation++;clearTimeout(timer);controller?.abort();document.removeEventListener('visibilitychange',visibility);window.removeEventListener('online',visibility);}};
}
