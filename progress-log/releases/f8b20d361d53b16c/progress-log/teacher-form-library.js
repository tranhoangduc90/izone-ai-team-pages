// Ba nguồn kho dùng cùng dữ liệu/quyền thật; xem trước chạy renderer học viên trong kho demo.
import {bindDialogDismiss,node} from '/izone-ai-team-pages/progress-log/releases/f8b20d361d53b16c/progress-log/session-comments.js';
import {createTeacherPeerLibrary} from '/izone-ai-team-pages/progress-log/releases/f8b20d361d53b16c/progress-log/teacher-peer-library.js';
import {pendingImportReviews,reviewJumpLabel} from '/izone-ai-team-pages/progress-log/releases/f8b20d361d53b16c/progress-log/docs-import-review.js';
import {mountWorksheetFrame} from '/izone-ai-team-pages/progress-log/releases/f8b20d361d53b16c/progress-log/worksheet-preview.js';
import {mountAssignmentManagement} from '/izone-ai-team-pages/progress-log/releases/f8b20d361d53b16c/progress-log/thuy-live/assignment-management.js';
const addToPersonalLabel='Thêm vào kho cá nhân';
const button=(label,action)=>{const b=node('button',label,'button');b.type='button';b.addEventListener('click',action);return b;};
const fold=s=>String(s||'').trim().replace(/\s+/gu,' ').normalize('NFD').replace(/\p{M}/gu,'').replace(/đ/giu,'d').toLocaleLowerCase('vi');
export function currentLibraryRows(entries,drafts,used){
  const values=new Map(),key=e=>e.source+':'+(e.source==='used'?e.id:e.worksheetId||e.sourceDraftId||e.id);
  for(const entry of entries)if(!values.has(key(entry)))values.set(key(entry),entry);
  for(const entry of [...drafts,...used]){
    const previous=values.get(key(entry)),saved=previous?.snapshot||previous;
    if(entry.source==='personal'&&entry.draft&&saved?.contentHash&&saved.contentHash===entry.contentHash&&
       saved.sourceDraftId===entry.id&&saved.sourceRevision===entry.sourceRevision&&!entry.publication)
      values.set(key(entry),{...entry,meta:'Đã lưu vào Kho cá nhân · Bản '+entry.sourceRevision});
    else if(entry.source==='personal'&&entry.draft?.scope==='personal'&&saved?.sourceDraftId===entry.id&&!saved.draft&&saved.contentHash&&saved.contentHash!==entry.contentHash){
      values.set(key(entry),{...entry,meta:'Nháp đã sửa · Bản '+entry.sourceRevision});
      values.set('saved:'+saved.id,{...saved,savedRevision:true,meta:'Đã lưu vào Kho cá nhân · Bản '+saved.sourceRevision});
    }else values.set(key(entry),entry);
  }
  return [...values.values()];
}
export function createFormLibrary({host,request,onCopy,onCreate=()=>{},onOpenDraft=()=>{},onEditShared=()=>{},onCopyUsed=()=>{},onAssign=()=>{},onRefresh=()=>{},getClassContext=()=>({}),onManagementChanged=()=>{}}){
  let scope='izone',canManageShared=false,canBrowsePeerLibrary=false,generation=0,lifecycle=0,entries=[],used=[],drafts=[],publicationRows=[],publications=new Map(),listSignature='';
  let shared={createCourses:[],reviewCourses:[],selfApproveCourses:[]},sharedDrafts=[];
  let readState='waiting',readError='',usedReady=false,moreError='';
  let personalDrafts=[],personalCursor=null,loadingMore=false;
  function ownDraftEntry(d){
    return {id:d.id,title:d.definition?.title||d.title||'Phiếu chưa đặt tên',source:'personal',draft:d,
      sourceDraftId:d.id,sourceRevision:d.revision,contentHash:d.contentHash,
      worksheetId:d.worksheetId,definition:d.definition,publication:d.publication,
      meta:(d.scope==='personal'?'':'Buổi '+d.sessionNumber+' · ')+'Bản '+d.revision+' · '+
        ({draft:'Nháp',pending_review:'Chờ duyệt',approved:'Đã duyệt',published:'Đã xuất bản'}[d.status]||d.status)};
  }
  function clearShared(){setPeerAvailable(false);shared={createCourses:[],reviewCourses:[],selfApproveCourses:[]};sharedDrafts=[];canManageShared=false;}
  const dialogs=new Set(),managers=new Set();
  const sourceOperations=new Map(),pendingActions=new Set();
  const heading=node('div','','thuy-library-heading'),create=button('+ Tạo bài tập',()=>onCreate(scope));create.classList.add('primary');heading.append(node('h1','Quản lý bài tập'),create);
  const panel=node('section','','thuy-library-panel'),nav=node('nav','','editor-library-tabs'),tools=node('div','','thuy-library-tools'),search=node('input'),status=node('span'),list=node('div');
  search.type='search';search.placeholder='Tìm tên bài tập';search.setAttribute('aria-label','Tìm bài tập');status.setAttribute('role','status');nav.setAttribute('role','tablist');nav.setAttribute('aria-label','Nguồn bài tập');
  const tabs=new Map(),sourceName=s=>({izone:'Kho chung',personal:'Kho cá nhân',used:'Phiếu đã giao'})[s];
  const peer=createTeacherPeerLibrary({request,getCourse:()=>getClassContext().courseCode,
    onCount:count=>{peerTab.textContent='Kho giảng viên'+(count==null?'':' '+count);},
    onRevoked:()=>{setPeerAvailable(false);paint();status.textContent='Bạn chưa có quyền mở Kho giảng viên.';},openDraft:async id=>{
      if(!await onOpenDraft({id,peerCopy:true}))return false;
      scope='personal';search.value='';highlighted=id;paint();
      await load();return true;
    }});
  function setPeerAvailable(allowed){
    if(canBrowsePeerLibrary&&!allowed)peer.reset();
    canBrowsePeerLibrary=allowed;
    const tab=tabs.get('peer');
    if(tab)tab.hidden=!allowed;
    if(!allowed&&scope==='peer')scope='izone';
  }
  const matchedPublication=entry=>{const value=publications.get(entry.sourceDraftId||entry.draft?.id);return value&&value.revision===(entry.sourceRevision||entry.draft?.revision)?value:publicationRows.find(p=>p.libraryEntryId===entry.id||p.assignmentId===entry.id||entry.source==='used'&&entry.definition&&p.formVersionId===entry.definition.formVersionId)||entry.publication;};
  const all=()=>currentLibraryRows(entries,[...drafts,...personalDrafts,...sharedDrafts],used).map(entry=>({...entry,publication:matchedPublication(entry)}));
  const ownSharedDraft=entry=>entry.source==='izone'&&entry.draft?.canUseSharedDraftActions===true&&!entry.draft.reviewMode;
  const assignable=entry=>!entry.savedRevision&&entry.source!=='used'&&!entry.draft?.reviewMode&&(entry.source!=='izone'||!entry.draft||ownSharedDraft(entry));
  const canCopyToPersonal=entry=>entry.savedRevision||entry.source==='izone'&&(entry.draft?ownSharedDraft(entry):Boolean(entry.contentHash));
  const canArchive=entry=>!entry.savedRevision&&entry.source==='personal'&&!entry.draft?.reviewMode||
    entry.source==='izone'&&(entry.draft?ownSharedDraft(entry):entry.canArchive??canManageShared);
  const historyTools=node('div','','thuy-library-history');
  const publicationNotice=node('p','','notice thuy-publication-notice');publicationNotice.setAttribute('role','status');publicationNotice.hidden=true;let highlighted=null;
  const historyManagement=mountAssignmentManagement({host:historyTools,getContext:getClassContext,request,onChanged:onManagementChanged,showHistory:false});for(const control of historyTools.children)control.hidden=true;
  managers.add(historyManagement);
  function paint(){
    const viewingPeer=scope==='peer'&&canBrowsePeerLibrary;
    tools.hidden=list.hidden=viewingPeer;
    peer.show(viewingPeer);
    historyTools.hidden=scope!=='used';historyManagement.refresh();
    const values=all(),query=fold(search.value);
    const available=values.filter(entry=>entry.source===scope);
    const selected=query?available.filter(entry=>fold(entry.title).includes(query)):available;
    const ready=key=>key==='used'?usedReady:readState==='ready';
    const partial=scope==='personal'&&Boolean(personalCursor);
    for(const [id,b]of tabs){b.setAttribute('aria-selected',String(scope===id));b.tabIndex=scope===id?0:-1;if(id!=='peer')b.querySelector('span').textContent=ready(id)?String(values.filter(e=>e.source===id).length):'…';}
    if(tabs.has('peer'))tabs.get('peer').hidden=!canBrowsePeerLibrary;
    status.textContent=(query||partial?selected.length+' / '+available.length:available.length)+' bài tập'+(partial?' đã tải':'');
    create.hidden=!ready(scope)||viewingPeer||scope==='used'||scope==='izone'&&!shared.createCourses.length;
    create.title=scope==='izone'?'Tạo bài trong Kho chung':'Tạo bài trong Kho cá nhân';
    if(viewingPeer)return;
    if(!ready(scope)){
      status.textContent=readState==='waiting'?'Đăng nhập để mở kho bài.':
        scope==='used'&&readState==='ready'?'Đang đọc phiếu đã giao…':readError||'Đang đọc kho…';
      if(listSignature!==readState){
        listSignature=readState;list.replaceChildren();
        if(readState==='failed')list.append(button('Thử đọc lại kho',()=>void load()));
      }
      return;
    }
    const signature=JSON.stringify([scope,canManageShared,query,available.length,partial&&[personalCursor,loadingMore,moreError],selected.map(e=>[e.id,e.source,e.title,e.meta,e.itemCount,e.sourceRevision,
      e.contentHash,e.canEditShared,e.canArchive,e.draft?.canUseSharedDraftActions,e.draft?.sharedBaseState,e.publication])]);
    if(signature===listSignature)return;listSignature=signature;list.replaceChildren();
    const more=scope==='personal'&&personalCursor?button('Tải thêm bản trong Kho cá nhân',event=>void loadMorePersonal(event.currentTarget)):null;
    if(more){
      more.disabled=loadingMore;
      if(loadingMore)more.textContent='Đang tải thêm…';
      if(moreError){more.textContent='Thử tải thêm lần nữa';status.textContent=moreError;}
    }
    if(!selected.length){
      const empty={izone:'Chưa có bài chuẩn trong Kho chung.',personal:'Chưa có bài trong Kho cá nhân.',used:'Chưa có phiếu đã giao.'};
      const missed=query&&(available.length||partial);
      const message=node('div','','thuy-library-empty');
      message.append(node('p',missed?'Không tìm thấy bài phù hợp.':partial?'Chưa có bài trong phần đã tải.':empty[scope]));
      if(missed&&partial)message.prepend(node('p',moreError?'Chưa tải được trang tiếp theo. Kết quả dưới đây chỉ tính các bài đã tải.':'Mới tìm trong '+available.length+' bài đã tải. Tải thêm để mở rộng tìm kiếm.'));
      if(missed)message.append(button('Xóa tìm kiếm',()=>{
        search.value='';paint();search.focus({preventScroll:true});
      }));
      list.append(message);
      if(more)list.append(more);
      return;
    }
    const wrap=node('div','','thuy-library-scroll'),table=node('table','',scope==='izone'?'thuy-library-shared':''),head=node('tr'),thead=node('thead'),body=node('tbody');
    for(const title of ['Tên bài tập','Nguồn','']){const th=node('th',title);th.scope='col';head.append(th);}thead.append(head);table.append(thead,body);
    const groups=scope==='izone'?[
      ['Nháp của tôi',selected.filter(e=>e.draft&&!e.draft.reviewMode)],
      ['Chờ bạn duyệt',selected.filter(e=>e.draft?.reviewMode)],
      ['Bài đã xuất bản',selected.filter(e=>!e.draft)]
    ]:[['',selected]];
    for(const [label,group]of groups){
    if(label&&group.length){const row=node('tr'),cell=node('th',label);cell.colSpan=3;row.append(cell);body.append(row);}
    for(const entry of group){
      const row=node('tr'),name=node('td'),open=button(entry.title,()=>void preview(entry));row.tabIndex=0;row.dataset.entryId=entry.id;row.classList.toggle('thuy-library-published',entry.id===highlighted);row.setAttribute('aria-label','Xem '+entry.title);open.className='thuy-library-name';
      name.append(open,node('small',entry.meta||`${entry.itemCount||0} câu`));const actions=node('td');
      const sharedRow=entry.source==='izone';
      const actionGroup=node('div','',sharedRow?'thuy-library-actions thuy-library-actions-shared':'thuy-library-actions');
      const topActions=sharedRow?actionGroup:node('div','','thuy-library-actions-top');
      const assignmentNotice=node('p','','notice error');assignmentNotice.hidden=true;assignmentNotice.setAttribute('role','status');
      if(assignable(entry)){const assign=button('Giao bài',()=>{assignmentNotice.hidden=true;void assignEntry(entry,error=>{
        assignmentNotice.hidden=false;showAssignmentError(assignmentNotice,error);
        assignmentNotice.scrollIntoView({block:'nearest',behavior:'instant'});
      });});assign.classList.add('primary');topActions.append(assign);}
      if(canCopyToPersonal(entry)){
        const copy=button(entry.savedRevision?'Tạo bản sao để sửa hoặc giao':addToPersonalLabel,()=>copyToPersonal(entry));
        if(entry.draft?.sharedBaseState==='archived'){copy.disabled=true;copy.title='Bài nguồn đã bị gỡ khỏi Kho chung.';}
        actionGroup.append(copy);
      }
      if(entry.source==='personal'&&entry.draft?.scope==='personal'){
        actionGroup.append(button('Chia sẻ bản sao',async()=>{
          const run=lifecycle;
          try{const full=await readEntry(entry);if(run===lifecycle)offer(full.detail,true);}
          catch(e){assignmentNotice.hidden=false;assignmentNotice.textContent=e.message;}
        }));
      }
      if(canArchive(entry)){
        const remove=button('Xóa bài',()=>void archiveEntry(entry));
        if(sharedRow)remove.classList.add('thuy-library-remove');
        if(ownSharedDraft(entry)){
          remove.setAttribute('aria-label','Xóa bản nháp '+entry.title);
          if(!['draft','approved'].includes(entry.draft.status)){
            remove.disabled=true;remove.title='Bản nháp đang chờ duyệt.';
            actions.append(node('small',remove.title));
          }
        }
        topActions.append(remove);
      }
      if(!sharedRow&&topActions.childElementCount)actionGroup.append(topActions);
      if(actionGroup.childElementCount)actions.append(actionGroup);
      if(assignable(entry))actions.append(assignmentNotice);
      row.append(name,node('td',entry.source==='used'?sourceName(entry.assignment.origin_scope)||'Chưa xác định nguồn':sourceName(entry.source)),actions);
      row.addEventListener('click',event=>{if(!event.target.closest('button,a')&&!getSelection()?.toString())void preview(entry);});
      row.addEventListener('keydown',event=>{if(event.target===row&&['Enter',' '].includes(event.key)){event.preventDefault();void preview(entry);}});body.append(row);
    }}wrap.append(table);list.append(wrap);if(more)list.append(more);
  }
  async function archiveEntry(entry){
    const sharedDraft=ownSharedDraft(entry);
    const key=JSON.stringify(['archive',entry.source,entry.id,entry.sourceRevision,entry.contentHash,entry.draft?.status]);
    if(pendingActions.has(key))return;
    const sourceDetail=entry.source==='izone'?' · Khóa '+(entry.courseCode||entry.draft?.definition?.courseCode)+' · Bản '+entry.sourceRevision:'';
    const prompt=sharedDraft?'Xóa bản nháp “'+entry.title+'”'+sourceDetail+'? Bản đã xuất bản và phiếu đã giao được giữ nguyên.':
      'Xóa “'+entry.title+'”'+sourceDetail+' khỏi '+sourceName(entry.source)+'? Phiếu đã giao và bài học viên được giữ nguyên.';
    if(!window.confirm(prompt))return;
    if(!sourceOperations.has(key))sourceOperations.set(key,crypto.randomUUID());
    const run=lifecycle,operationId=sourceOperations.get(key);
    const path=sharedDraft?'/teacher/form-drafts/'+entry.id:
      '/teacher/form-catalog/'+(entry.source==='personal'?(entry.draft?.id||entry.sourceDraftId):entry.id);
    const revision=entry.source==='izone'&&entry.sourceRevision&&entry.contentHash?
      {expectedRevision:entry.sourceRevision,expectedHash:entry.contentHash}:{};
    const body=sharedDraft?{operationId,...revision,expectedStatus:entry.draft.status}:{source:entry.source,operationId,...revision};
    pendingActions.add(key);status.textContent='Đang xóa bài khỏi kho…';
    try{await request(path+'/archive',{method:'POST',body});
      if(run!==lifecycle)return;
      await onRefresh();
      const loaded=await load();if(run!==lifecycle)return;
      if(!loaded)throw Error('Đã nhận yêu cầu. Hãy tải lại danh sách để đối chiếu.');
      sourceOperations.delete(key);
      status.textContent=sharedDraft?'Đã xóa bản nháp. Bản đã xuất bản và phiếu đã giao được giữ nguyên.':
        'Đã xóa bài khỏi kho. Phiếu đã giao và bài học viên được giữ nguyên.';
    }catch(error){if(run===lifecycle)status.textContent='Chưa xác nhận xóa bài: '+error.message;}
    finally{pendingActions.delete(key);}
  }
  async function loadMorePersonal(control){
    if(!personalCursor||loadingMore)return;
    const run=generation,params=new URLSearchParams({scope:'personal',...personalCursor});
    loadingMore=true;moreError='';control.disabled=true;control.textContent='Đang tải thêm…';
    try{
      const page=await request('/teacher/form-drafts?'+params);
      if(run!==generation)return;
      const previous=new Set(personalDrafts.map(draft=>draft.id));
      const added=(page.drafts||[]).filter(draft=>!previous.has(draft.id)).map(ownDraftEntry);
      personalDrafts.push(...added);personalCursor=page.next||null;
    }catch(error){
      if(run===generation){
        if([401,403].includes(error.status)){denyAccess();return;}
        moreError='Chưa tải được thêm bài trong Kho cá nhân. '+error.message;
      }
    }finally{if(run===generation){loadingMore=false;paint();}}
  }
  function denyAccess(){
    resetLibrary();
    readState='denied';readError='Bạn chưa có quyền đọc kho. Hãy kiểm tra tài khoản đăng nhập.';paint();
  }
  async function load(){
    const run=++generation;
    loadingMore=false;moreError='';readError='';
    if(readState!=='ready'){readState='loading';paint();}
    else status.textContent='Đang cập nhật kho…';
    try{
      const [common,personal,personalPage]=await Promise.all([
        request('/teacher/form-library?scope=izone'),request('/teacher/form-library?scope=personal'),
        request('/teacher/form-drafts?scope=personal')
      ]);
      if(run!==generation)return false;
      const access=common.shared||{createCourses:[],reviewCourses:[],selfApproveCourses:[]};
      const [own,queue]=await Promise.all([
        access.createCourses.length?request('/teacher/form-drafts?scope=izone'):null,
        access.reviewCourses.length?request('/teacher/form-drafts/review-queue?scope=izone'):null
      ]);
      if(run!==generation)return false;
      shared=access;canManageShared=common.canManageShared===true;setPeerAvailable(common.canBrowsePeerLibrary===true);
      personalDrafts=(personalPage.drafts||[]).map(ownDraftEntry);personalCursor=personalPage.next||null;
      entries=[...(common.entries||[]).map(entry=>({...entry,source:'izone'})),...(personal.entries||[]).map(entry=>({...entry,source:'personal',
        ...(entry.editableDraftId?{snapshot:{...entry,source:'personal',title:entry.savedTitle||entry.title},id:entry.editableDraftId,sourceDraftId:entry.editableDraftId,sourceRevision:entry.editableDraftRevision,
          draft:{id:entry.editableDraftId,revision:entry.editableDraftRevision,status:entry.editableDraftStatus}}:{})}))];
      const ownRows=own?.drafts||[];
      sharedDrafts=[...ownRows,...(queue?.drafts||[]).filter(row=>!ownRows.some(d=>d.id===row.id)).map(row=>({...row,reviewMode:true}))].map(d=>({
        id:d.id,title:d.definition.title,source:'izone',draft:d,sourceDraftId:d.id,
        courseCode:d.definition.courseCode,sourceRevision:d.revision,contentHash:d.contentHash,
        meta:'Khóa '+d.definition.courseCode+' · Bản '+d.revision+' · '+({draft:'Nháp',pending_review:'Chờ duyệt',approved:'Đã duyệt'}[d.status]||d.status)
      }));
      readState='ready';paint();return true;
    }catch(error){
      if(run!==generation)return false;
      if([401,403].includes(error.status))denyAccess();
      else{
        clearShared();readState='failed';readError='Chưa đọc được kho. '+error.message;paint();
      }
      return false;
    }
  }
  async function readEntry(entry){
    if(entry.definition&&entry.detail)return entry;
    const reply=await request(entry.draft?'/teacher/form-drafts/'+entry.id+(entry.draft.reviewMode?'/review':''):entry.source==='used'?'/teacher/dashboard?assignment='+encodeURIComponent(entry.id):'/teacher/form-library/'+entry.id);
    const detail=entry.draft?reply.draft:entry.source==='used'?reply.dashboard:reply.entry;
    if((entry.source==='used'?detail.assignmentId:detail.id)!==entry.id)throw Error('Nội dung trả về chưa khớp phiếu.');
    const full={...entry,detail,definition:detail.definition};full.publication=matchedPublication(full);return full;
  }
  async function assignSharedDraft(entry){
    if(entry.draft.sharedBaseState)throw Error(entry.draft.sharedBaseState==='archived'?'Bài nguồn đã bị gỡ khỏi Kho chung.':'Bài nguồn đã có bản mới. Hãy mở lại từ Kho chung.');
    const key=JSON.stringify(['publish-and-assign',entry.id,entry.sourceRevision,entry.contentHash]);
    if(pendingActions.has(key))return;
    const run=lifecycle;pendingActions.add(key);
    try{
      const {detail:draft}=await readEntry(entry);
      if(run!==lifecycle)return;
      if(draft.scope!=='izone'||draft.revision!==entry.sourceRevision||draft.contentHash!==entry.contentHash||draft.status!==entry.draft.status)
        throw Error('Nháp đã thay đổi. Hãy tải lại trước khi giao.');
      if(draft.status!=='approved'){
        await onOpenDraft({...entry,assignmentPrompt:draft.status==='pending_review'?
          'Bản nháp đang chờ duyệt.':'Hãy kiểm nội dung và duyệt bản này trước khi giao.'});
        return;
      }
      if(!window.confirm('Xuất bản “'+entry.title+'” · Khóa '+entry.courseCode+' · Bản '+entry.sourceRevision+
        ' vào Kho chung và chọn lớp? Bản này sẽ dùng để giao sau khi bạn xác nhận lớp và buổi.'))return;
      if(!sourceOperations.has(key))sourceOperations.set(key,crypto.randomUUID());
      const {publication}=await request('/teacher/form-drafts/'+entry.id+'/publish-library',{method:'POST',
        body:{expectedRevision:entry.sourceRevision,operationId:sourceOperations.get(key)}});
      if(run!==lifecycle)return;
      status.textContent='Đã xuất bản. Hãy chọn lớp và buổi để giao bài.';
      if(!publication?.id||!publication.libraryEntryId||publication.contentHash!==entry.contentHash)
        throw Error('Đã nhận kết quả xuất bản. Hãy tải lại Kho chung để xác minh trước khi giao.');
      const {entry:published}=await request('/teacher/form-library/'+publication.libraryEntryId);
      if(run!==lifecycle)return;
      if(published.id!==publication.libraryEntryId||published.sourceDraftId!==entry.id||published.sourceRevision!==entry.sourceRevision||
        published.contentHash!==entry.contentHash||published.courseCode!==entry.courseCode)
        throw Error('Đã xuất bản nhưng nguồn Kho chung đã đổi. Hãy tải lại để chọn bản giao.');
      sourceOperations.delete(key);
      await load();if(run!==lifecycle)return;
      publicationNotice.hidden=false;publicationNotice.textContent='Đã xuất bản vào Kho chung. Xem kết quả giao trong hộp Giao bài.';
      await onAssign({...published,source:'izone',detail:published,publication});
    }finally{pendingActions.delete(key);}
  }
  function showAssignmentError(target,error,close=()=>{}){
    target.textContent=error.message;
    if(error.openReview)target.append(' ',button(error.reviewLabel,async()=>{
      close();
      await error.openReview();
    }));
  }
  async function assignEntry(entry,showError=error=>showAssignmentError(status,error)){if(!assignable(entry))return;const run=lifecycle;try{
    if(ownSharedDraft(entry)){await assignSharedDraft(entry);return;}
    const full=await readEntry(entry);
    if(run!==lifecycle)return;
    if(!full.publication&&!entry.draft){
      const source=entry.source==='used'?'assignment':'library',key=source+':'+entry.id;if(!sourceOperations.has(key))sourceOperations.set(key,crypto.randomUUID());
      const reply=await request('/teacher/form-publications/from-source',{method:'POST',body:{source,id:entry.id,operationId:sourceOperations.get(key)}});
      if(run!==lifecycle)return;
      full.publication=reply.publication;publicationRows.push(reply.publication);sourceOperations.delete(key);
    }
    if(!full.publication&&entry.draft){
      const pending=pendingImportReviews(full.definition,full.detail.gradingKey);
      if(pending.length){
        const {revision,contentHash}=full.detail;
        const hasSelection=pending.some(({item})=>full.detail.gradingKey.importReviews[item.itemVersionId]?.selectionReview);
        const message='Đã lưu nháp. Chưa giao vì còn '+pending.length+(hasSelection?' câu cần kiểm tra quy tắc lựa chọn và đáp án.':' câu cần xác nhận đáp án.');
        throw Object.assign(Error(message),{reviewLabel:reviewJumpLabel(pending[0]),openReview:()=>onOpenDraft({
          ...entry,assignmentPrompt:message,answerIssue:{revision,contentHash,itemVersionId:pending[0].item.itemVersionId,field:'importReview'}
        })});
      }
    }
    if(!full.publication&&!entry.draft)throw Error('Chưa chuẩn bị được phiên bản để giao; hãy thử lại.');await onAssign(full);
  }catch(error){if(run===lifecycle)showError(error);}}
  async function preview(entry){
    if(entry.source==='izone'&&entry.draft){try{await onOpenDraft(entry);}catch(error){status.textContent=error.message;}return;}
    const run=lifecycle;
    const opener=document.activeElement,dialog=node('dialog','','thuy-management-dialog thuy-library-detail'),head=node('header','','thuy-management-head'),body=node('div','','thuy-management-body'),notice=node('p','Đang đọc phiếu…');notice.setAttribute('role','status');
    const close=button('×',()=>dialog.close());close.setAttribute('aria-label','Đóng');
    const actionNotice=node('p','','notice'),reload=button('Tải lại Kho chung',async()=>{dialog.close();await load();});
    actionNotice.setAttribute('role','status');actionNotice.hidden=true;reload.hidden=true;
    function showError(error){
      actionNotice.hidden=false;showAssignmentError(actionNotice,error,()=>dialog.close());
      reload.hidden=entry.source!=='izone'||![403,409].includes(error.status);
    }
    let editing=false;
    const edit=button('Sửa bài',async()=>{
      editing=true;edit.disabled=close.disabled=true;actionNotice.hidden=true;reload.hidden=true;
      try{
        const result=entry.source==='izone'?await onEditShared(entry):entry.draft?await onOpenDraft(entry):entry.source==='used'?await onCopyUsed(entry):await onCopy(entry);
        if(result!==false)dialog.close();
      }catch(error){showError(error);}
      finally{editing=false;edit.disabled=close.disabled=false;}
    });
    head.append(node('h2',entry.title));
    if(entry.source==='izone')dialog.classList.add('thuy-library-detail-shared');
    if(canCopyToPersonal(entry))head.append(button(entry.savedRevision?'Tạo bản sao để sửa hoặc giao':addToPersonalLabel,()=>copyToPersonal(entry,dialog)));
    if(!entry.savedRevision&&(entry.source==='izone'?entry.canEditShared===true:entry.assignment?.can_manage!==false))head.append(edit);
    if(assignable(entry)){const assign=button('Giao bài',()=>void assignEntry(entry,showError));assign.classList.add('primary');head.append(assign);}
    head.append(close);body.append(actionNotice,reload,notice);dialog.append(head,body);document.body.append(dialog);dialogs.add(dialog);
    dialog.addEventListener('cancel',event=>{if(editing)event.preventDefault();});
    dialog.addEventListener('click',event=>{if(editing&&event.target===dialog)event.stopImmediatePropagation();});
    bindDialogDismiss(dialog);dialog.showModal();
    dialog.addEventListener('close',()=>{dialogs.delete(dialog);dialog.remove();if(opener?.isConnected)opener.focus({preventScroll:true});},{once:true});
    try{
      const full=await readEntry(entry);if(run!==lifecycle||!dialog.open)return;
      if(entry.source==='used'&&entry.assignment.can_manage!==false){
        const host=node('div','','thuy-assignment-actions');body.append(host);
        const a=entry.assignment;const management=mountAssignmentManagement({host,getContext:()=>({assignmentId:entry.id,classId:String(a.class_id),className:a.class_name,sessionNumber:Number(a.session_number),title:entry.title,rosterUpdateEnabled:a.rosterUpdateEnabled===true}),request,onChanged:onManagementChanged,showHistory:false});managers.add(management);management.refresh();
      }
      const reply=await request(entry.draft?'/teacher/form-drafts/'+entry.id+'/preview-grant':entry.source==='used'?'/teacher/demo-grants':'/teacher/form-library/'+entry.id+'/preview-grant',
        {method:'POST',body:entry.draft?{expectedRevision:full.detail.revision}:entry.source==='used'?{assignmentId:entry.id}:{}});
      if(run!==lifecycle||!dialog.open)return;mountWorksheetFrame(body,{grant:reply.grant,title:entry.title});notice.hidden=true;
    }catch(error){notice.hidden=false;notice.textContent='Chưa mở được phiếu: '+error.message;body.append(button('Thử mở lại',()=>{dialog.close();void preview(entry);}));}
  }
  function copyToPersonal(entry,previewDialog){
    const run=lifecycle,opener=document.activeElement;
    const dialog=node('dialog','','thuy-management-dialog'),head=node('header','','thuy-management-head');
    const form=node('form','','thuy-management-body'),label=node('label','Tên bản sao'),input=node('input');
    const hint=node('p','Bản sao được lưu trong Kho cá nhân. Bạn chọn lớp và buổi khi giao bài.');
    const message=node('p');message.setAttribute('role','status');
    const confirm=node('button','Tạo bản sao và mở để sửa','button primary');confirm.type='submit';
    const cancel=button('Hủy',()=>dialog.close());
    input.required=true;input.maxLength=120;input.value=entry.title.slice(0,110)+' · Bản sao';
    label.append(input);head.append(node('h2',addToPersonalLabel));
    form.append(hint,label,message,cancel,confirm);dialog.append(head,form);document.body.append(dialog);dialogs.add(dialog);
    dialog.setAttribute('aria-label',addToPersonalLabel);
    dialog.addEventListener('close',()=>{dialogs.delete(dialog);dialog.remove();if(opener?.isConnected)opener.focus({preventScroll:true});},{once:true});
    dialog.addEventListener('cancel',event=>{if(confirm.disabled)event.preventDefault();});
    form.addEventListener('submit',async event=>{
      event.preventDefault();const title=input.value.trim();if(!title||confirm.disabled)return;
      confirm.disabled=cancel.disabled=input.disabled=true;message.textContent='Đang tạo bản sao…';
      try{
        const opened=await onCopy(entry,{title});
        if(run!==lifecycle||!dialog.open)return;
        if(opened){scope='personal';search.value='';paint();dialog.close();previewDialog?.close();await load();return;}
        message.textContent='Chưa xác nhận bản sao. Bạn có thể thử lại.';
      }catch(error){if(run===lifecycle)message.textContent=error.message;}
      finally{confirm.disabled=cancel.disabled=input.disabled=false;}
    });
    dialog.showModal();input.select();
  }
  for(const [value,label]of [['izone','Kho chung'],['personal','Kho cá nhân'],['used','Phiếu đã giao']]){const b=button('',()=>{scope=value;paint();});b.setAttribute('role','tab');b.append(document.createTextNode(label+' '),node('span','0'));tabs.set(value,b);nav.append(b);}
  heading.insertBefore(button('Bản sao và đề xuất',inbox),create);
  const peerTab=button('Kho giảng viên',()=>{scope='peer';paint();});peerTab.setAttribute('role','tab');peerTab.hidden=true;tabs.set('peer',peerTab);nav.append(peerTab);
  nav.addEventListener('keydown',event=>{if(!['ArrowLeft','ArrowRight','Home','End'].includes(event.key))return;const keys=[...tabs.keys()].filter(key=>!tabs.get(key).hidden),index=keys.indexOf(scope);scope=keys[event.key==='Home'?0:event.key==='End'?keys.length-1:(index+(event.key==='ArrowRight'?1:keys.length-1))%keys.length];event.preventDefault();paint();tabs.get(scope).focus();});
  search.addEventListener('input',paint);tools.append(search,status);panel.append(nav,publicationNotice,tools,historyTools,list,peer.host);host.append(heading,panel);paint();
  return {refresh:load,offer,assignPersonal:d=>assignEntry({...ownDraftEntry(d),detail:d}),openDraftIssue:(entry,answerIssue)=>onOpenDraft({...entry,answerIssue,
    assignmentPrompt:'Đã lưu nháp. Hãy kiểm tra đáp án trước khi giao.'}),sharedAccess:()=>shared,navigation:()=>({scope,search:search.value}),restoreNavigation(value){if(['izone','personal','used'].includes(value?.scope)||value?.scope==='peer'&&canBrowsePeerLibrary)scope=value.scope;if(typeof value?.search==='string')search.value=value.search;paint();},showPersonal(id,{published=false,error,retry,scope:targetScope='personal'}={}){
    scope=targetScope;search.value='';highlighted=id;listSignature='';paint();publicationNotice.hidden=false;
    publicationNotice.textContent=error?'Đã xuất bản thành công. Chưa cập nhật đủ danh sách kho: '+error:published?'Đã xuất bản thành công vào '+sourceName(scope)+'.':'Đã xuất bản. Đang cập nhật '+sourceName(scope)+'…';
    if(retry)publicationNotice.append(button('Tải lại danh sách',async()=>{try{await retry();}catch(e){publicationNotice.firstChild.textContent='Đã xuất bản. Chưa tải lại được: '+e.message;}}));
    requestAnimationFrame(()=>{list.querySelector('[data-entry-id="'+CSS.escape(id)+'"]')?.scrollIntoView({block:'center'});});
  },setPublications(rows){publicationRows=rows;publications=new Map(rows.filter(row=>row.draftId).map(row=>[row.draftId,row]));paint();},setUsed(assignments){usedReady=true;used=assignments.map(a=>({id:a.assignment_id,title:a.title,source:'used',meta:a.class_name+' · Buổi '+a.session_number,assignment:a}));paint();},setDrafts(rows){drafts=rows.map(ownDraftEntry);paint();},clear:resetLibrary};
  function exchangeDialog(title){
    const dialog=node('dialog','','thuy-management-dialog thuy-library-detail');
    const head=node('header','','thuy-management-head'),body=node('div','','thuy-management-body');
    const close=button('Đóng',()=>dialog.close());
    const feedback=node('p','','notice');feedback.setAttribute('role','status');
    head.append(node('h2',title),close);body.append(feedback);dialog.append(head,body);
    document.body.append(dialog);dialogs.add(dialog);
    dialog.addEventListener('close',()=>{dialogs.delete(dialog);dialog.remove();},{once:true});
    bindDialogDismiss(dialog);dialog.showModal();
    return {body,dialog,feedback};
  }
  function offer(d,peer=false){
    const {body,dialog,feedback}=exchangeDialog(peer?'Chia sẻ bản sao':'Đề xuất vào Kho chung');
    const id=crypto.randomUUID(),run=lifecycle;
    body.prepend(node('h3',d.definition.title+' · Bản '+d.revision),
      node('p',peer?'Đồng nghiệp nhận bản riêng, không thể sửa bài gốc.':'Trưởng chuyên môn sẽ xem bản này. Bạn vẫn có thể sửa và giao bài cá nhân.'));
    const email=node('input');email.type='email';email.required=true;email.placeholder='Email giảng viên';
    if(peer){const label=node('label','Người nhận ');label.append(email);body.insertBefore(label,feedback);}
    const send=button(peer?'Gửi bản sao':'Gửi đề xuất',async()=>{
      if(peer&&!email.reportValidity())return;
      const recipient=email.value.trim();
      if(peer&&!window.confirm('Gửi bản sao “'+d.definition.title+'” cho '+recipient+'?'))return;
      send.disabled=email.disabled=true;feedback.textContent='Đang gửi…';
      try{
        await request('/teacher/form-exchange',{method:'POST',body:{id,sourceId:d.id,revision:d.revision,hash:d.contentHash,...(peer?{recipient}:{})}});
        if(run!==lifecycle||!dialog.open)return;
        feedback.textContent=peer?'Đã gửi bản sao cho '+recipient+'.':'Đã gửi đề xuất. Bài trong Kho cá nhân vẫn dùng được.';
        send.remove();
      }catch(e){
        feedback.textContent=e.status?e.message:'Chưa rõ kết quả. Kiểm tra mục Bản sao và đề xuất trước khi gửi tiếp.';
        if(e.status>=400&&e.status<500)send.disabled=email.disabled=false;
      }
    });
    send.classList.add('primary');body.append(send);
  }
  async function inbox(){
    const {body,dialog,feedback}=exchangeDialog('Bản sao và đề xuất'),run=lifecycle;
    const active=()=>run===lifecycle&&dialog.open;
    feedback.textContent='Đang tải…';
    try{
      const {items}=await request('/teacher/form-exchange');
      if(!active())return;
      feedback.textContent=items.length?'':'Chưa có bản sao hoặc đề xuất.';
      for(const item of items){
        const section=node('section','','thuy-editor-section');
        const state=item.published?'Đã vào Kho chung':({review:'Đang duyệt',returned:'Cần sửa',copied:'Đã nhận'})[item.decision]||(item.recipient?'Bản sao':'Chờ xem xét');
        const message=node('p',item.reason||'','notice');message.setAttribute('role','status');
        section.append(node('h3',item.title+' · Bản '+item.revision),
          node('p',(item.mine?'Bạn gửi':item.sender)+(item.recipient?' → '+item.recipient:' · Kho chung')+' · '+state),message);
        const open=async id=>{if(active()&&await onOpenDraft({id})!==false){dialog.close();await load();}};
        if(item.mine&&item.original)section.append(button('Mở bài cá nhân',()=>open(item.original)));
        if(item.result)section.append(button('Mở bản đã nhận',()=>open(item.result)));
        if(!item.mine&&!item.decision){
          const act=async(action,reason)=>{
            const value=await request('/teacher/form-exchange/decision',{method:'POST',body:{id:item.id,action,...(reason?{reason}:{})}});
            if(!active())return;
            if(action==='view'){
              const detail=node('div');
              for(const block of value.definition.blocks){
                detail.append(node('h4',block.title));
                for(const q of block.items){
                  detail.append(node('p',q.position+'. '+q.prompt));
                  for(const opt of q.options||[])detail.append(node('p',opt.id+'. '+opt.label));
                }
              }
              section.append(detail);
              const decide=(label,action)=>button(label,async()=>{
                try{await act(action);}catch(e){message.textContent=e.message;}
              });
              if(item.recipient)section.append(decide('Nhận vào Kho cá nhân','copied'));
              else{
                const reason=node('textarea');reason.placeholder='Lý do cần sửa';reason.maxLength=1000;reason.setAttribute('aria-label','Lý do cần sửa');
                section.append(decide('Mở bản để duyệt','review'),reason,button('Trả lại',async()=>{
                  if(!reason.value.trim()){message.textContent='Nhập lý do cần sửa trước khi trả lại.';reason.focus();return;}
                  try{await act('returned',reason.value.trim());}catch(e){message.textContent=e.message;}
                }));
              }
            }else if(value.draftId)await open(value.draftId);
            else{section.replaceChildren(node('p','Đã trả lại đề xuất kèm lý do.'));}
          };
          const view=button('Xem nội dung',async()=>{view.disabled=true;try{await act('view');view.remove();}catch(e){message.textContent=e.message;view.disabled=false;}});
          section.append(view);
        }
        body.append(section);
      }
    }catch(e){feedback.textContent=e.message;}
  }
  function resetLibrary(){
    generation++;lifecycle++;clearShared();scope='izone';search.value='';
    readState='waiting';readError='';usedReady=false;loadingMore=false;moreError='';pendingActions.clear();
    publicationNotice.hidden=true;highlighted=null;for(const dialog of dialogs){dialog.close();dialog.remove();}dialogs.clear();for(const manager of managers)manager.dispose?.();managers.clear();managers.add(historyManagement);entries=[];used=[];drafts=[];personalDrafts=[];personalCursor=null;publicationRows=[];publications.clear();sourceOperations.clear();listSignature='';list.replaceChildren();paint();
  }
}
