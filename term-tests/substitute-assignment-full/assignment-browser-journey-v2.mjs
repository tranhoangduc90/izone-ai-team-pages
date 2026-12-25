// Substitute only. Never copy local permits, access tokens or the browser storage namespace.
const allowed=['phase','audioEndedAt','eofPlayedSeconds','answers','revision','audioCheckpoint','playbackCheckpoint','audioTime','writingDirty','writingRevision','writingAckRevision','writingServerRevision','drafts','frozenAnswers','outlines','writingLayout','writingConfirmedDraft'];
function createContinuation(api,scope,token,session){
 let saved=session.checkpoint||null,runId=session.runId,sequence=Math.max(session.sequence||0,Date.now()*1000);
 let next,timer,inFlight=false,revoked=false,previous;
 const startTime=performance.now();
 function notify(text){
   let el=document.getElementById('substitute-transfer-status');
   if(!el){
     el=document.createElement('div');el.id='substitute-transfer-status';el.setAttribute('role','status');
     el.style.cssText='padding:10px 14px;background:#eef5ff;color:#16355b;font:600 15px/1.45 system-ui;border-bottom:1px solid #b5cfe6';
     document.body.prepend(el);
   }
   el.textContent=text;
   if(revoked){el.style.position='fixed';el.style.inset='0 0 auto';el.style.zIndex='2147483647'}
 }
 if(session.resumed)notify(session.running?
   'Tiếp tục bài đã lưu'+(session.savedAt?' lúc '+new Date(session.savedAt).toLocaleTimeString('vi-VN'):'')+'. Nội dung chưa đồng bộ trên máy cũ có thể chưa xuất hiện.':
   'Đã chuyển phiên. Bạn có thể chuẩn bị bài trên máy này.');
 const stop=()=>{
   revoked=true;clearTimeout(timer);next=null;
   for(const audio of document.querySelectorAll('audio'))audio.pause();
   notify('Bài thi đã chuyển sang thiết bị khác. Hãy tiếp tục trên máy mới.');
 };
 function schedule(ms){
   clearTimeout(timer);
   timer=setTimeout(()=>{timer=null;void flush()},ms);
 }
 async function flush(){
   if(inFlight||!next||revoked||!navigator.onLine)return;
   const value=next;next=null;inFlight=true;
   try{
     const result=await api('student/progress',{token,body:{...scope,sequence:value.sequence,checkpoint:value.data}});
     if(result.sequence===value.sequence){
       previous=value.serial;
       const status=document.getElementById('substitute-transfer-status');
       if(status?.textContent.startsWith('Chưa đồng bộ'))status.textContent='Đã đồng bộ lại tiến độ.';
     }
   }catch(error){
     if(['WAITING_SESSION_REQUIRED','TRANSFER_STALE','SESSION_SCOPE_MISMATCH'].includes(error.code??error.message)){stop();return}
     next??=value;
     notify('Chưa đồng bộ được mốc tiếp tục. Hãy giữ trang mở và kiểm tra mạng.');
   }finally{
     inFlight=false;
     if(next&&!revoked)schedule(1800);
   }
 }
 function capture(state,id){
   if(!state||!id||revoked||session.running && state.phase==="prepared"||runId&&runId!==id||state.sealed||['submitted','technical_stop'].includes(state.phase))return;
   runId=id;
   const data={...saved,runId};
   for(const key of allowed)if(state[key]!==undefined)data[key]=state[key];
   const serial=JSON.stringify(data);
   if(serial===previous&&!next)return;
   saved=JSON.parse(serial);
   next={data:saved,serial,sequence:Math.max(sequence+1,Date.now()*1000+Math.floor(performance.now()-startTime)%1000)};
   sequence=next.sequence;
   if(!timer&&!inFlight)schedule(400);
 }
 addEventListener('online',flush);
 return {scope,token,session,capture,stop,flush,get revoked(){return revoked},
   read(id){return session.resumed && session.runId===id?session.checkpoint:null}};
}
async function joinOrResume({scope,api,target,closed}){
 const session=await api('student/join',{body:scope});
 if(!session.resume)return session;
 const action=crypto.randomUUID();
 return new Promise(resolve=>{
   const description=document.createElement('p');
   description.setAttribute('role','status');
   description.textContent=session.running?'Đang có bài làm trên máy khác. Tiếp tục sẽ giữ thời hạn ban đầu.':'Bạn đã chuẩn bị bài trên máy khác.';
   const button=document.createElement('button');button.type='button';button.className='button';
   button.textContent='Tiếp tục trên máy này';
   const box=document.createElement('dialog');
   const cancel=document.createElement('button');cancel.type='button';cancel.textContent='Quay lại chọn tên';
   box.style.cssText='max-width:min(90vw,440px);padding:20px;border:1px solid #9eb3d3;border-radius:12px;color:#16355b';
   box.append(description,button,cancel);
   if(!target.isConnected||closed())return resolve(null);
   document.body.append(box);
   for(const item of [button,cancel]){
     item.style.cssText='display:inline-block!important;visibility:visible!important;opacity:1!important;min-height:44px;margin:8px;padding:8px 14px;border:1px solid #225384;border-radius:8px;background:white;color:#16355b;font:600 16px system-ui';
   }
   button.style.background='#164e88';button.style.color='white';
   box.showModal();
   cancel.onclick=()=>box.close();
   box.onclose=()=>{box.remove();resolve(null);};
   button.onclick=async()=>{
     if(button.disabled||closed()||!target.isConnected||!box.isConnected)return;
     button.disabled=true;cancel.disabled=true;box.oncancel=e=>e.preventDefault();
     try{
       const accepted=await api('student/join',{body:{...scope,offer:session.offer,action}});
       box.remove();resolve(accepted);
     }catch(e){
       cancel.disabled=false;box.oncancel=null;description.textContent=e.code==='TRANSFER_STALE'?'Phiên đã thay đổi. Hãy chọn lại lớp và tên.':'Chưa chuyển được phiên. Hãy kiểm tra kết nối và thử lại.';
       button.disabled=e.code==='TRANSFER_STALE';
     }
   };
 });
}

import { findAssignmentTest } from './assignment-catalog.mjs';

function element(tag, text, props = {}) {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  Object.assign(node, props);
  return node;
}

const statusText = {
  pending:'Chờ giao', assigned:'Đã giao', starting:'Đang xác nhận lượt',
  running:'Đang làm', submitted:'Đã nộp',
};
const blockedText = {
  TEST_SELECTION_INVALID:'Bài thi không hợp lệ', COURSE_LABEL_MISMATCH:'Không khớp khóa',
  ROSTER_MISMATCH:'Không khớp danh sách lớp', DUPLICATE_REVIEW:'Cần xử lý đăng ký trùng',
  PART_REQUIRED:'Chưa chọn phần thi',
};

const preparationMessages = {
  ASSIGNMENT_PREPARATION_TIMEOUT:'Chưa chuẩn bị xong sau 10 giây. Hãy kiểm tra kết nối và thử lại cùng lượt.',
  ASSIGNMENT_RUN_REVOKED:'Lượt cũ đã bị vô hiệu hóa. Hãy tải lại trang để kiểm tra lượt hiện tại.',
  ATTEMPT_HISTORY_UNAVAILABLE:'Chưa kiểm tra được lịch sử bài này. Hãy thử lại cùng lượt.',
  SITTING_NOT_ACCEPTING:'Ca thi hiện chưa nhận lượt mới. Hãy kiểm tra trạng thái ca với giảng viên.',
  FULL_ASSIGNMENT_REQUIRED:'Chưa xác nhận được phiên thi trên thiết bị này. Hãy kiểm tra lại lớp và tên.',
  SITTING_CLOSED:'Ca thi đã đóng. Hãy liên hệ giảng viên để được hướng dẫn.',
  DEVICE_MISMATCH:'Lượt thi đã được chuẩn bị trên thiết bị khác. Hãy quay lại thiết bị đó.',
  RETAKE_ALREADY_USED:'Bạn đã dùng lượt thi cho bài này.',
  ALREADY_SUBMITTED:'Bài này đã được nộp.',
  ATTEMPT_ALREADY_STARTED:'Lượt thi đã bắt đầu. Hãy tiếp tục trên thiết bị đã mở lượt.',
  ASSIGNMENT_RUN_IN_ANOTHER_TAB:'Lượt thi đang mở ở tab khác. Hãy quay lại tab đó để tiếp tục.',
  ASSIGNMENT_ONLINE_REQUIRED:'Hãy kết nối mạng rồi thử chuẩn bị lại.',
};
const preparationBlocked = new Set(['SITTING_CLOSED','DEVICE_MISMATCH','RETAKE_ALREADY_USED','ALREADY_SUBMITTED','ATTEMPT_ALREADY_STARTED']);

export function assignmentClient(baseUrl) {
  return async (route, { query, body, token, signal } = {}) => {
    const url = new URL(route, baseUrl);
    if (query) url.search = new URLSearchParams(query);
    const headers = {};
    if (body !== undefined) {
      headers['Content-Type'] = 'application/json';
      headers['X-Izone-Csrf'] = '1';
    }
    if (token) headers.Authorization = 'Bearer ' + token;
    const response = await fetch(url, { method:body === undefined ? 'GET' : 'POST',
      credentials:route.startsWith('teacher/') ? 'include' : 'omit',
      cache:'no-store', headers, signal:signal ?? AbortSignal.timeout(10000),
      body:body === undefined ? undefined : JSON.stringify(body) });
    const result = await response.json();
    if (!response.ok) {
      const code = result.code ?? 'ASSIGNMENT_UNAVAILABLE';
      throw Object.assign(new Error(code), {code,status:response.status});
    }
    return result;
  };
}

export function mountAssignmentDashboard(target, { api, onScope = () => {} }) {
  const makeButton = (text, kind='secondary') => element('button',text,{type:'button',className:'button '+kind});
  const filter=element('select',undefined,{ariaLabel:'Ca thi và bài',className:'assignment-select'});
  const course=element('select',undefined,{ariaLabel:'Khóa',className:'assignment-select'});
  course.append(...[['','Tất cả khóa'],['56','Khóa 56'],['67','Khóa 67']]
    .map(([value,label])=>element('option',label,{value})));
  const search=element('input',undefined,{type:'search',placeholder:'Tìm học viên hoặc lớp',
    ariaLabel:'Tìm học viên hoặc lớp',className:'assignment-select'});
  const tabs=element('div',undefined,{className:'assignment-status-filters',ariaLabel:'Trạng thái giao bài'});
  const toolbar=element('div',undefined,{className:'assignment-v2-toolbar'});
  toolbar.append(filter,course,search,tabs);
  const actions=element('div',undefined,{className:'assignment-v2-actions'});
  const count=element('p','Chưa chọn học viên');
  count.setAttribute('aria-live','polite');
  const clear=makeButton('Bỏ chọn');
  const reload=makeButton('Cập nhật');
  const group=makeButton('Giao bài đã chọn','primary');
  actions.append(count,clear,reload,group);
  const feedback=element('p','',{className:'assignment-feedback'});
  feedback.setAttribute('role','status');
  const table=element('table',undefined,{className:'assignment-table assignment-v2-table',hidden:true});
  table.setAttribute('aria-label','Danh sách học viên đăng ký');
  const header=table.createTHead().insertRow();
  const selectAll=element('input',undefined,{type:'checkbox',ariaLabel:'Chọn tất cả dòng có thể giao'});
  const selectHeader=element('th',undefined,{scope:'col'}); selectHeader.append(selectAll);
  header.append(selectHeader,...['Học viên','Bài đăng ký','Trạng thái','Thao tác']
    .map(title=>element('th',title,{scope:'col'})));
  const body=table.createTBody();
  const reviews=element('ul',undefined,{className:'assignment-review',hidden:true});
  target.replaceChildren(toolbar,actions,feedback,table,reviews);

  const chosen=new Set(), failures=new Map();
  let scopes=[], data=[], blocked=[], tab='all', scope, busy=false, loaded=false, revision=0;
  const labels={...statusText,all:'Tất cả'};
  const scopeKey=s=>JSON.stringify([s.sittingId,s.testId,s.classCode]);
  const normalized=value=>String(value??'').toLocaleLowerCase('vi').normalize('NFD')
    .replace(/[\u0300-\u036f]/g,'').replaceAll('đ','d').trim();
  const filtered=()=>data.filter(row=>normalized([row.name,row.classCode].join(' ')).includes(normalized(search.value)));
  const visible=()=>filtered().filter(row=>tab==='all' || row.state===tab || tab==='running' && row.state==='starting');
  const canAssign=()=>loaded && scope?.canAssign===true && scope.acceptsAssignments===true;
  const canRevoke=()=>loaded && scope?.canAssign===true;
  const canSelect=row=>canAssign() && row.active && row.state==='pending';
  const actionable=()=>visible().filter(canSelect);
  const itemFor=row=>({id:row.id,version:row.version});
  const clearHiddenSelection=()=>{const visibleIds=new Set(visible().map(row=>row.id));for(const id of chosen)if(!visibleIds.has(id))chosen.delete(id);};

  function syncSelection() {
    const ready=actionable();
    const selected=ready.filter(row=>chosen.has(row.id));
    selectAll.disabled=busy || !ready.length;
    selectAll.checked=ready.length>0 && selected.length===ready.length;
    selectAll.indeterminate=selected.length>0 && selected.length<ready.length;
    group.disabled=busy || !selected.length;
    clear.disabled=busy || !selected.length;
    count.textContent=selected.length ? 'Đã chọn '+selected.length+' học viên' : 'Chưa chọn học viên';
    for(const check of body.querySelectorAll('input[data-assignment-row]')) check.checked=chosen.has(check.dataset.assignmentRow);
  }

  function render() {
    const available=filtered();
    const rows=visible();
    tabs.replaceChildren(...['pending','assigned','running','submitted','all'].map(key=>{
      const total=key==='all'?available.length:available.filter(row=>row.state===key || key==='running' && row.state==='starting').length;
      const button=makeButton(labels[key]+' '+total,tab===key?'primary':'secondary');
      button.setAttribute('aria-pressed',String(tab===key));
      button.disabled=busy;
      button.onclick=()=>{tab=key;clearHiddenSelection();render();tabs.querySelector('[aria-pressed=true]').focus();};
      return button;
    }));
    body.replaceChildren();
    for (const row of rows) {
      const entry=body.insertRow();
      const pick=entry.insertCell(), identity=entry.insertCell(), test=entry.insertCell(),
        status=entry.insertCell(), action=entry.insertCell();
      const name=row.name || 'Hồ sơ cần đối chiếu';
      const check=element('input',undefined,{type:'checkbox',ariaLabel:'Chọn '+name,disabled:true});
      check.dataset.assignmentRow=row.id;
      check.onchange=()=>{if(check.checked)chosen.add(row.id);else chosen.delete(row.id);syncSelection();};
      pick.append(check);
      identity.append(element('strong',name,{className:'assignment-name'}),element('small',row.classCode));
      test.append(element('strong',scope.exam?'Substitute '+scope.exam+' · K'+scope.course:scope.testId),
        element('small',scope.partLabel??''));
      const pill=element('span',labels[row.state]??row.state,{className:'assignment-status'});
      pill.dataset.state=row.state;
      status.append(pill);
      if(failures.has(row.id)) status.append(element('small',actionError(failures.get(row.id)),{className:'assignment-row-error'}));

      if (canAssign() && row.active && row.state==='pending') {
        const individual=makeButton('Giao bài');
        individual.setAttribute('aria-label','Giao bài cho '+name);
        individual.onclick=()=>perform('assign',[itemFor(row)]);
        action.append(individual);
        check.disabled=individual.disabled=busy || !canSelect(row);
      }
      if (canRevoke() && row.active && row.state==='assigned') {
        const revoke=makeButton('Thu hồi');
        revoke.disabled=busy;
        revoke.onclick=()=>perform('revoke',[{id:row.id,version:row.version}]);
        action.append(revoke);
      }
    }
    table.hidden=!rows.length;
    reviews.replaceChildren(...blocked.map(item=>element('li','Dòng '+item.row+' · '+(blockedText[item.code]??item.code))));
    reviews.hidden=!blocked.length;
    syncSelection();
  }
  function actionError(code) {
    return ({SITTING_NOT_ACCEPTING:'Ca đã dừng nhận giao bài',
      ASSIGNMENT_SCOPE_DENIED:'Tài khoản chưa có quyền', REGISTRATION_CHANGED:'Đăng ký đã đổi',
      ATTEMPT_ALREADY_STARTED:'Học viên đã bắt đầu', RETAKE_ALREADY_USED:'Đã sử dụng lượt thi lại'})[code]??'Cần đối chiếu lại dòng này';
  }
  function optionList() {
    const previous=filter.value;
    const options=scopes.filter(item=>!course.value||String(item.course)===course.value);
    filter.replaceChildren(...options.map(item=>element('option',item.label,{value:scopeKey(item)})));
    if (!options.length) filter.append(element('option','Chưa có ca thi',{value:''}));
    if (options.some(item=>scopeKey(item)===previous)) filter.value=previous;
    filter.disabled=busy||!options.length;
  }
  async function update(refreshCatalog=false,refreshSource=refreshCatalog) {
    const request=++revision;
    loaded=false; data=[]; blocked=[]; chosen.clear();
    feedback.textContent='Đang tải danh sách…';
    render();
    try {
      if (refreshCatalog) {
        const {scopes:result}=await api('teacher/scopes',{query:refreshSource?{refresh:'1'}:undefined});
        if (request!==revision) return false;
        scopes=result.map(item=>{
          const test=findAssignmentTest(item.testId);
          return test?{...item,course:test.course,exam:test.exam,partLabel:test.partLabel,studentUrl:test.studentUrl}:item;
        });
        optionList();
      }
      scope=scopes.find(item=>scopeKey(item)===filter.value);
      onScope(scope);
      if (!scope) {feedback.textContent='Chưa có ca thi trong phạm vi của tài khoản này.';return true;}
      const {sittingId,testId,classCode}=scope;
      const result=await api('teacher/list',{query:{sittingId,testId,classCode,...refreshSource?{refresh:'1'}:{}}});
      if (request!==revision) return false;
      data=result.rows;blocked=result.blocked;
      loaded=true;
      render();
      feedback.textContent=!data.length?'Chưa có đăng ký đủ điều kiện.':
        canAssign()?'':scope.canAssign===true?'Ca này đã dừng nhận giao bài.':'Ca này chỉ xem được danh sách.';
      return true;
    } catch {
      if(request===revision)feedback.textContent='Không tải được danh sách. Bấm Cập nhật để thử lại.';
      return false;
    }
  }
  async function perform(action,items) {
    if(busy||!items.length||items.some(item=>!item)||!scope || (action==='assign'?!canAssign():!canRevoke()))return;
    busy=true;filter.disabled=reload.disabled=course.disabled=search.disabled=true;
    render();
    failures.clear();
    try{
      const {sittingId,testId,classCode}=scope;
      const response=await api('teacher/actions',{body:{scope:{sittingId,testId,classCode},
        action,operationId:crypto.randomUUID(),items}});
      const ids=new Set(items.map(item=>item.id));
      if(response.results.length!==ids.size || response.results.some(item=>!ids.delete(item.id))){
        throw new Error('ACTION_RECEIPT_MISMATCH');
      }
      for(const item of response.results)if(item.code)failures.set(item.id,item.code);
      if(await update(true,false))feedback.textContent='Đã cập nhật '+(items.length-failures.size)+'/'+items.length+' hồ sơ.';
    }catch{
      const read=await update(true,false);
      if(read)feedback.textContent='Chưa xác nhận được thao tác. Kiểm tra trạng thái từng dòng trước khi thử lại.';
    }finally{
      busy=false;reload.disabled=course.disabled=search.disabled=false;optionList();render();
    }
  }
  filter.onchange=()=>{failures.clear();return update();};
  course.onchange=()=>{failures.clear();optionList();return update();};
  search.oninput=()=>{clearHiddenSelection();render();};
  selectAll.onchange=()=>{for(const row of actionable())if(selectAll.checked)chosen.add(row.id);else chosen.delete(row.id);syncSelection();};
  clear.onclick=()=>{chosen.clear();syncSelection();};
  reload.onclick=()=>{failures.clear();return update(true);};
  group.onclick=()=>perform('assign',actionable().filter(row=>chosen.has(row.id)).map(itemFor));
  return update(true);
}

export async function mountAssignmentSelector(target, { api, testId, start }) {
  const classes = element('select',undefined,{ariaLabel:'Lớp',disabled:true});
  const names = element('select',undefined,{ariaLabel:'Họ và tên',disabled:true});
  const state = element('div');
  const classLabel = element('label','Lớp');
  const nameLabel = element('label','Họ và tên');
  classLabel.append(classes);
  nameLabel.append(names);
  target.replaceChildren(classLabel,nameLabel,state);
  const choose = (label,disabled = false) => element('option',label,{value:'',disabled});
  let choices = new Map(), halt, generation = 0, publicState, timer, handedOff = false;
  names.replaceChildren(choose('Chọn lớp trước'));
  async function loadClasses() {
    clearTimeout(timer);
    if(handedOff || !target.isConnected)return;
    try {
      const control = await api('student/sitting',{query:{testId}});
      if(handedOff || !target.isConnected)return;
      const nextState=JSON.stringify([control.enabled,control.state,control.sittingId]);
      if(publicState!==nextState){
        const data = await api('student/classes',{query:{testId}});
        if(handedOff || !target.isConnected)return;
        if(data.enabled && (data.sittingId!==control.sittingId || data.state!==control.state))return;
        publicState=nextState;
        choices = new Map(data.classes.map(scope=>[JSON.stringify([scope.sittingId,scope.classCode]),scope]));
        classes.replaceChildren(choose(choices.size?'Chọn lớp':control.enabled?'Ngoài giờ thi':'Chưa có ca đang mở'),
          ...[...choices].map(([value,scope])=>element('option',scope.label,{value})));
        classes.disabled = !choices.size;
        if(control.state!=='open' && data.enabled) {
          names.disabled = true;
          if(!halt) names.replaceChildren(choose('Chọn lớp trước'));
        }
      }
      if(!control.enabled)return;
    } catch {
      if(!choices.size) classes.replaceChildren(choose('Chưa tải được danh sách lớp'));
    } finally {
      if(!handedOff && target.isConnected && publicState?.startsWith('[false,')!==true) timer=setTimeout(loadClasses,5000);
    }
  }
  await loadClasses();
  classes.onchange = async () => {
    const current = ++generation;
    halt?.();
    state.replaceChildren();
    names.disabled = true;
    const chosen = choices.get(classes.value);
    if (!chosen) { names.replaceChildren(choose('Chọn lớp trước')); return; }
    names.replaceChildren(choose('Đang tải danh sách…'));
    try {
      const { students } = await api('student/roster',{query:{
        testId,sittingId:chosen.sittingId,classCode:chosen.classCode,
      }});
      if (current !== generation) return;
      names.replaceChildren(choose(students.length?'Chọn họ và tên':'Chưa có học viên đủ điều kiện'),
        ...students.map(student=>element('option',student.name,{value:student.studentRef})));
      names.disabled = !students.length;
    } catch {
      if (current === generation) names.replaceChildren(choose('Chưa tải được danh sách học viên'));
    }
  };
  names.onchange = async () => {
    const current = ++generation;
    halt?.();
    state.replaceChildren();
    const chosen = choices.get(classes.value);
    if (!chosen || !names.value) return;
    const scope = {testId,sittingId:chosen.sittingId,classCode:chosen.classCode,studentRef:names.value};
    const stop = await mountAssignmentWaiting(state,{api,scope,start:async session=>{
      await start(session);
      handedOff=true;
      clearTimeout(timer);
    }});
    if (current === generation) halt = stop;
    else stop();
  };
}

export async function mountAssignmentWaiting(target, { api, scope, start, storage=sessionStorage,
  label='Bắt đầu',onState=()=>{},onPreparationError=()=>{},keepMonitoring=false,requirePrepared=false }) {
  const key = 'substitute-assignment:'+[scope.sittingId,scope.testId,scope.classCode,scope.studentRef].join(':');
  const message = element('p','Đang mở phiên chờ…'); message.setAttribute('aria-live','polite');
  const button = element('button',label,{type:'button',disabled:true});
  target.replaceChildren(message,button);
  let token=storage.getItem(key),timer,closed=false,failures=0,busy=false,ready=false,lastState,preparationError;
  const stop = () => { closed = true; clearTimeout(timer); };
  async function refresh() {
    if (closed || busy) return;
    if (document.hidden) { timer = setTimeout(refresh,5000); return; }
    try {
      const status = await api('student/status',{body:scope,token});
      if (closed) return;
      failures = 0;
      lastState=status.state;
      onState(status.canStart===true?lastState:undefined);
      message.textContent = status.sittingClosed && !status.canStart && status.state!=='submitted' ?
        'Ngoài giờ thi' : scope.sittingId.startsWith('window-') && status.canStart && status.state==='assigned' ?
          'Ca thi đang mở' : statusText[status.state] ?? 'Chờ giao';
      if (!status.sittingClosed && status.state==='assigned' && !status.canStart) message.textContent='Đã giao · Chờ đến giờ bắt đầu';
      if (status.canStart && preparationError) {
        message.textContent = preparationMessages[preparationError] ?? 'Chưa chuẩn bị được bài. Hãy thử lại cùng lượt thi.';
      } else if (ready && status.canStart && status.state === 'assigned') {
        message.textContent = 'Đã chuẩn bị bài';
      }
      button.disabled = ready || status.canStart!==true || preparationBlocked.has(preparationError);
      button.textContent = status.state === 'running' ? 'Tiếp tục' : preparationError ? 'Thử chuẩn bị lại' : label;
      if (status.state === 'submitted') { stop(); return; }
    } catch (error) {
      if (closed) return;
      lastState=undefined;
      onState(undefined);
      if (error.message==='WAITING_SESSION_REQUIRED') {
        storage.removeItem(key);
        token=null;
        try{
          const waiting=await api('student/join',{body:scope});
          if(waiting.resume){stop();button.disabled=true;message.textContent='Phiên đã thay đổi. Hãy chọn lại lớp và tên để tiếp tục.';return;}
          if(closed)return;
          token=waiting.token;
          storage.setItem(key,token);
        }catch{/* A stale/closed registration stays locked. */}
      }
      failures++;
      button.disabled = true;
      message.textContent = error.message==='SITTING_CLOSED' ? 'Ngoài giờ thi' :
        preparationMessages[preparationError] ?? (preparationError ? 'Chưa chuẩn bị được bài. Đang kiểm tra lại quyền thi…' :
          'Chưa kiểm tra được quyền bắt đầu. Đang thử lại…');
    }
    timer = setTimeout(refresh, Math.min(30000,5000 * 2 ** Math.min(failures,3)));
  }
  button.onclick = async () => {
    if (busy || button.disabled || closed) return;
    busy = true; button.disabled = true; clearTimeout(timer);
    try {
      message.textContent = 'Đang chuẩn bị bài…';
      if (navigator.onLine===false && lastState!=='running') throw new Error('ASSIGNMENT_ONLINE_REQUIRED');
      const result = await start({scope,token});
      if(keepMonitoring){
        if(requirePrepared && result!==true) throw Error('ASSIGNMENT_PREPARATION_INCOMPLETE');
        preparationError=undefined;ready=true;busy=false;await refresh();
      }
      else stop();
    } catch (error) {
      preparationError=error?.code ?? error?.message;
      if(!/^[A-Z][A-Z0-9_]{2,64}$/.test(preparationError ?? '')) preparationError='ASSIGNMENT_PREPARATION_INCOMPLETE';
      message.textContent = preparationMessages[preparationError] ?? 'Chưa chuẩn bị được bài. Hãy thử lại cùng lượt thi.';
      try { onPreparationError(preparationError); } catch { /* Nhật ký không chặn việc thử lại. */ }
      busy = false;
      if(preparationError==='ASSIGNMENT_PREPARATION_TIMEOUT'){
        button.disabled=!['assigned','starting','running'].includes(lastState);
        button.textContent='Thử chuẩn bị lại';
        timer=setTimeout(refresh,5000);
      }else await refresh();
    }
  };
  try {
    if (!token) {
      const session = await joinOrResume({scope,api,target,closed:()=>closed});
      if(closed||!session){message.textContent='Hãy chọn lại lớp và tên.';return stop;}
      globalThis.substituteContinuation=createContinuation(api,scope,session.token,session);
      token = session.token; storage.setItem(key,token);
    }
    if(globalThis.substituteContinuation?.token!==token){
      try{
        globalThis.substituteContinuation=createContinuation(api,scope,token,await api('student/recovery',{body:scope,token}));
      }catch(error){
        if((error.code??error.message)!=='WAITING_SESSION_REQUIRED')throw error;
        storage.removeItem(key);
        const session=await joinOrResume({scope,api,target,closed:()=>closed});
        if(!session || closed)return stop;
        token=session.token;storage.setItem(key,token);
        globalThis.substituteContinuation=createContinuation(api,scope,token,session);
      }
    }
    await refresh();
    if(globalThis.substituteContinuation?.session?.resumed && keepMonitoring && !closed && !button.disabled)button.click();
  } catch (error) {
    message.textContent = preparationMessages[error.code??error.message]??'Chưa mở được phiên chờ. Hãy kiểm tra lớp, tên và ca thi với giảng viên.';
  }
  return stop;
}
