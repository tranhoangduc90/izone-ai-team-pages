import {bindDialogDismiss,node} from '/izone-ai-team-pages/progress-log/releases/b60ce2b6023106e2/progress-log/session-comments.js';
import {studentInstructions} from '/izone-ai-team-pages/progress-log/releases/b60ce2b6023106e2/progress-log/student-instructions.js';
import {
  buildCompactExercises,buildDropdownFlowchart,buildKeywordGroup,comparisonTable,
  docsSourceTable,keywordSelection,questionPresentation
} from '/izone-ai-team-pages/progress-log/releases/b60ce2b6023106e2/progress-log/worksheet-question-views.js';

const statusLabels={draft:'Nháp',pending_review:'Chờ duyệt',approved:'Đã duyệt',published:'Đã xuất bản'};
const date=new Intl.DateTimeFormat('vi-VN',{timeZone:'Asia/Ho_Chi_Minh',dateStyle:'short'});
const controls={valueFor:()=>undefined,requiredFor:()=>false,onChange:()=>{},resizeInput:()=>{}};
const button=(title,invoke,className='button')=>{
  const element=node('button',title,className);
  element.type='button';
  element.addEventListener('click',invoke);
  return element;
};
const blocked=error=>error?.status===401||error?.status===403;
const titleFor=entry=>entry.title||'Phiếu chưa đặt tên';
const scopeTitle=entry=>'Khóa '+entry.courseCode;

function question(item){
  const parsed=questionPresentation(item),wrapper=node('div','','question thuy-peer-question');
  const container=node('div','','question-content');
  wrapper.append(node('span','Câu '+parsed.number,'question-number'),container);
  container.append(node('h3',parsed.title));
  if(item.helpText)container.append(node('p',item.helpText,'help'));
  if(item.interactionConfig?.hintText){
    const hint=node('details');
    hint.append(node('summary','Xem gợi ý'),node('p',item.interactionConfig.hintText));
    container.append(hint);
  }
  if(item.layoutType==='keyword_selection'){
    container.append(keywordSelection(item,undefined,controls.onChange));
    return wrapper;
  }
  if(item.interactionConfig?.tableLayout){container.append(docsSourceTable(item,controls));return wrapper;}
  const config=item.interactionConfig||{};
  if(item.interactionType==='number_score'&&Number.isFinite(config.max))
    container.append(node('p','Số câu tối đa: '+config.max+(config.unit?' '+config.unit:''),'help'));
  if(item.layoutType==='reasoning_chain_completion')
    container.append(node('p',config.beforeText+' → ______ → '+config.afterText,'help'));
  for(const line of config.sentenceLines||[]){
    const parts=line.parts||[];
    container.append(node('p',parts.join(' ______ '),'help'));
  }
  for(const label of config.matchingPrompts||config.chainLabels||config.responseLabels||[]){
    container.append(node('p',label,'help'));
  }
  if(item.options?.length){
    const options=node('ul');
    for(const option of item.options)options.append(node('li',option.label));
    container.append(options);
  }
  return wrapper;
}

function renderItems(items){
  const comparison=items.filter(item=>item.groupId==='comparison-reading'&&item.layoutType==='numbered_short_texts');
  if(comparison.length===2){
    return [comparisonTable(comparison,controls),...renderItems(items.filter(item=>!comparison.includes(item)))];
  }
  const compact=buildCompactExercises(items,controls);
  if(compact)return compact;
  const flowchart=buildDropdownFlowchart(items,controls);
  if(flowchart)return flowchart;
  const rendered=[];
  for(let index=0;index<items.length;index++){
    const group=buildKeywordGroup(items.slice(index),question);
    rendered.push(group?.element||question(items[index]));
    if(group)index+=group.count-1;
  }
  return rendered;
}

function worksheet(definition){
  const body=node('div','','thuy-peer-worksheet');
  if(definition.instructions)body.append(node('p',studentInstructions(definition.instructions),'help'));
  for(const block of definition.blocks){
    const part=node('details','','thuy-part');
    part.open=body.querySelector('details')===null;
    part.append(node('summary',block.title+' · '+block.items.length+' câu','thuy-part-head'));
    const content=node('div','','thuy-part-body');
    if(block.instructions)content.append(node('p',studentInstructions(block.instructions),'help'));
    content.append(...renderItems(block.items));
    part.append(content);
    body.append(part);
  }
  for(const input of body.querySelectorAll('input,textarea,select,button'))input.disabled=true;
  return body;
}

export function createTeacherPeerLibrary({request,getCourse,onRevoked,openDraft,onCount=()=>{}}){
  const host=node('div','','thuy-peer-library');
  const bar=node('div','','thuy-peer-filters'),buttons=node('div','','thuy-peer-courses');
  buttons.setAttribute('aria-label','Lọc theo khóa');
  const search=node('input');
  search.type='search';
  search.maxLength=120;
  search.placeholder='Tìm theo tên bài tập';
  search.setAttribute('aria-label','Tìm tên bài trong Kho giảng viên');
  const owner=node('select');
  owner.setAttribute('aria-label','Lọc theo giảng viên');
  owner.append(node('option','Tất cả giảng viên'));
  owner.firstChild.value='';
  const status=node('p','','thuy-peer-status');
  status.setAttribute('role','status');
  const rows=node('div'),dialogs=new Set(),operations=new Map(),filters=new Map();
  let lastViewed=null;
  let course=null,visible=false,sequence=0,session=0,timer,offset=0;
  const courses=[['','Tất cả'],['56','Khóa 56'],['67','Khóa 67']];
  for(const [code,title] of courses){
    const control=button(title,()=>{course=code;offset=0;void load();});
    filters.set(code,control);
    buttons.append(control);
  }
  bar.append(buttons,search,owner);
  host.append(node('h2','Kho giảng viên'),node('p','Xem trước bài gốc hoặc sao chép về Kho cá nhân.','help'),bar,status,rows);
  host.hidden=true;

  function fail(error){
    if(blocked(error)){onRevoked();return true;}
    return false;
  }
  async function load(){
    clearTimeout(timer);
    if(!visible)return;
    const run=++sequence;
    for(const [code,control] of filters)control.setAttribute('aria-pressed',String(code===course));
    const qs=new URLSearchParams({offset:String(offset)});
    if(course)qs.set('courseCode',course);
    if(owner.value)qs.set('ownerId',owner.value);
    const query=search.value.trim().replace(/\s+/gu,' ');
    if(query)qs.set('query',query);
    rows.replaceChildren();
    status.textContent='Đang tải Kho giảng viên…';
    try{
      const data=await request('/teacher/peer-library?'+qs);
      if(run!==sequence||!visible)return;
      if(Number.isInteger(data.available))onCount(data.available);
      for(const [code,title] of courses)filters.get(code).textContent=title+' '+data.counts[code||'all'];
      const selected=owner.value;
      owner.replaceChildren(new Option('Tất cả giảng viên',''));
      for(const person of data.teachers)owner.append(new Option(person.name,person.id));
      owner.value=selected;
      const count=data.counts[course||'all'];
      status.textContent=count?(offset+1)+'–'+(offset+data.entries.length)+' / '+count+' bài':'0 bài phù hợp';
      if(!data.entries.length){
        if(offset>0){offset=0;await load();return;}
        const noMatch=query||selected||course&&data.counts.all;
        rows.append(node('p',noMatch?'Không tìm thấy bài phù hợp.':'Chưa có bài trong kho này.','thuy-library-empty'));
        if(query)rows.append(button('Xóa tìm kiếm',()=>{
          search.value='';offset=0;search.focus({preventScroll:true});void load();
        }));
        return;
      }
      const wrap=node('div','','thuy-library-scroll'),table=node('table'),head=node('thead'),headers=node('tr'),body=node('tbody');
      for(const label of ['Tên bài tập','Giảng viên','Cập nhật','']){
        const cell=node('th',label);cell.scope='col';headers.append(cell);
      }
      head.append(headers);table.append(head,body);wrap.append(table);rows.append(wrap);
      for(const entry of data.entries){
        const row=node('tr'),name=node('td'),action=node('td');
        const open=button('Xem trước',()=>{
          lastViewed={id:entry.id,filters:qs.toString()};
          void preview(entry,open);
        });
        // Resolve the row again from the latest authorized response. A tab change
        // should not scroll while a teacher is typing in the search box.
        if(lastViewed?.id===entry.id&&lastViewed.filters===qs.toString()){
          const resume=button('Về bài vừa xem · '+titleFor(entry),()=>{
            open.focus({preventScroll:true});
            open.scrollIntoView({block:'center',behavior:'instant'});
          });
          rows.insertBefore(resume,wrap);
        }
        open.setAttribute('aria-label','Xem trước '+titleFor(entry));
        name.append(node('strong',titleFor(entry)),node('small',
          [scopeTitle(entry),statusLabels[entry.status]||entry.status,entry.itemCount+' câu'].join(' · ')));
        action.append(open);
        row.append(name,node('td',entry.teacher.name),node('td',date.format(new Date(entry.updatedAt))),action);
        body.append(row);
      }
      const pager=node('div','','thuy-peer-pages');
      if(offset>0)pager.append(button('Trang trước',()=>{offset=Math.max(0,offset-30);void load();}));
      if(data.nextOffset!==null)pager.append(button('Trang sau',()=>{offset=data.nextOffset;void load();}));
      if(pager.childElementCount)rows.append(pager);
    }catch(error){
      if(run!==sequence||!visible||fail(error))return;
      status.textContent='Chưa tải được kho: '+error.message;
      rows.append(button('Thử lại',()=>void load()));
    }
  }

  function dialog(title,opener){
    const modal=node('dialog','','thuy-management-dialog thuy-library-detail'),head=node('header','','thuy-management-head');
    const body=node('div','','thuy-management-body'),close=button('Đóng',()=>modal.close());
    modal.setAttribute('aria-label',title);
    head.append(node('h2',title),close);modal.append(head,body);document.body.append(modal);
    bindDialogDismiss(modal);
    dialogs.add(modal);
    modal.addEventListener('close',()=>{
      dialogs.delete(modal);modal.remove();if(opener?.isConnected)opener.focus({preventScroll:true});
    },{once:true});
    modal.showModal();
    return {modal,body,close};
  }
  async function preview(entry,opener){
    const current=session,{modal,body}=dialog('Xem trước bài gốc',opener);
    const message=node('p','Đang mở bài…','notice');
    message.setAttribute('role','status');body.append(message);
    try{
      const {entry:detail}=await request('/teacher/peer-library/'+encodeURIComponent(entry.id));
      if(!modal.open||current!==session)return;
      body.replaceChildren(node('h3',titleFor(detail)),node('p',
        [detail.teacher.name,scopeTitle(detail),'Bản '+detail.revision,'Chỉ đọc'].join(' · '),'help'),
        worksheet(detail.definition));
      const historical=detail.definition.blocks.some(block=>block.items.some(item=>item.layoutType==='keyword_selection'));
      if(historical){
        body.append(node('p','Bài có dạng Gạch chân từ khóa đã ngừng hỗ trợ soạn. Bản gốc vẫn có thể xem.','help'));
      }else{
        const copy=button('Sao chép vào Kho cá nhân',()=>copyDialog(detail,copy,modal,opener),'button primary');
        body.append(copy);
      }
    }catch(error){
      if(!modal.open||current!==session||fail(error))return;
      message.textContent='Chưa mở được bài: '+error.message;
      body.append(button('Thử mở lại',()=>{modal.close();void preview(entry,opener);}));
    }
  }
  function copyDialog(entry,opener,previewDialog,previewOpener){
    const current=session,{modal,body,close}=dialog('Sao chép vào Kho cá nhân',opener);
    const form=node('form'),label=node('label','Tên bản sao'),input=node('input');
    input.required=true;input.maxLength=120;input.value=titleFor(entry).slice(0,110)+' · Bản sao';
    label.append(input);
    const message=node('p','','notice');
    message.setAttribute('role','status');
    const submit=node('button','Tạo bản sao','button primary');submit.type='submit';
    const reopen=button('Xem bản mới',()=>{
      modal.close();previewDialog.close();void preview(entry,previewOpener);
    });
    reopen.hidden=true;
    form.append(label,message,submit,reopen);
    body.append(node('p',titleFor(entry)+' · '+entry.teacher.name,'help'),form);
    input.focus();input.select();
    modal.addEventListener('cancel',event=>{if(submit.disabled)event.preventDefault();});
    form.addEventListener('submit',async event=>{
      event.preventDefault();
      const title=input.value.trim();
      if(!title||submit.disabled)return;
      const key=JSON.stringify([entry.id,entry.version,title]);
      if(!operations.has(key))operations.set(key,crypto.randomUUID());
      submit.disabled=input.disabled=close.disabled=true;
      message.textContent='Đang tạo bản sao…';
      try{
        const {draftId}=await request('/teacher/peer-library/'+encodeURIComponent(entry.id)+'/copy',{
          method:'POST',body:{title,operationId:operations.get(key),expectedVersion:entry.version}
        });
        if(!modal.open||current!==session)return;
        operations.delete(key);
        body.replaceChildren(node('p','Đã lưu “'+title+'” trong Kho cá nhân.','notice'),
          button('Quay lại Kho giảng viên',()=>{modal.close();previewDialog.close();}),
          button('Mở Kho cá nhân',async event=>{
            const control=event.currentTarget;
            control.disabled=true;
            try{
              if(await openDraft(draftId)){modal.close();previewDialog.close();}
            }catch(error){
              if(!fail(error))body.prepend(node('p','Chưa mở được nháp: '+error.message,'notice'));
            }finally{control.disabled=false;}
          },'button primary'));
      }catch(error){
        if(!modal.open||current!==session||fail(error))return;
        message.textContent=error.message;
        if(error.code==='PEER_LIBRARY_STALE'){
          operations.delete(key);
          reopen.hidden=false;
        }
      }finally{submit.disabled=input.disabled=close.disabled=false;}
    });
  }

  search.addEventListener('input',()=>{
    sequence++;offset=0;clearTimeout(timer);rows.replaceChildren();status.textContent='Đang tìm bài…';
    timer=setTimeout(()=>void load(),220);
  });
  owner.addEventListener('change',()=>{offset=0;void load();});
  function show(active){
    if(visible===active)return;
    visible=active;host.hidden=!active;++sequence;
    if(active){
      if(course===null){const selected=String(getCourse()||'');course=['56','67'].includes(selected)?selected:'';}
      void load();
    }
  }
  return {host,show,reset(){
    session++;lastViewed=null;show(false);clearTimeout(timer);
    for(const modal of dialogs)modal.close();
    operations.clear();rows.replaceChildren();status.textContent='';onCount(null);
    for(const [code,title] of courses)filters.get(code).textContent=title;
    search.value='';owner.replaceChildren(new Option('Tất cả giảng viên',''));offset=0;course=null;
  }};
}
