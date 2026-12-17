// The health panel owns its nodes. A refresh never replaces the filter toolbar, table or dialog.
const states={running:'Đang hoạt động',paused:'Đã tạm dừng',unknown:'Chưa xác định',recovering:'Đang đối soát',slow:'Đang chờ Google',incident:'Có sự cố'};
const labels={registration:'Cần đối chiếu đăng ký nguồn',class_hold:'Lớp chưa có lịch quét lại',stalled:'Có bài đến hạn nhưng chưa có tiến triển',expired:'Quá hạn đối soát',offline:'Mất tín hiệu bộ chấm',paused:'Dừng ngoài chủ đích',quota:'Google giới hạn lượt gọi',review:'Hồ sơ cần kiểm tra',scanner:'Quét Classroom chậm',growth:'Số bài tồn đang tăng',write:'Chưa xác nhận lần ghi'};
const steps={intake:'Tiếp nhận',classroom:'Quét lớp',precheck:'Kiểm tra đầu vào',main:'Chấm chính',critic:'Phản biện',arbiter:'Phân xử',render:'Dựng kết quả',deliver:'Trả bài'};
const decisions={retry_scheduled:'Đã hẹn lại',review:'Cần kiểm tra',needs_review:'Cần kiểm tra',verify:'Cần xác minh',quota:'Đợi hạn mức',wait:'Đang chờ',retry:'Sẽ thử lại',sent:'Đã gửi',unknown:'Chưa xác nhận',expired:'Hết hạn xử lý',succeeded:'Đã lưu kết quả',committed:'Đã tiếp nhận',acknowledged:'Đã xác nhận',skipped:'Đã bỏ qua',receipt:'Có biên nhận ghi',failed:'Chưa thành công',excluded:'Ngoài phạm vi',pending:'Chờ xử lý'};
export const checkAI='Chưa xác nhận kết quả AI. Không gọi lại AI cho đến khi đã đối chiếu lượt gửi trước.';
const worksheetSteps={
 'worksheet-content':'Chấm nội dung','worksheet-content-critic':'Phản biện nội dung',
 'worksheet-language':'Chấm ngôn ngữ','worksheet-language-critic':'Phản biện ngôn ngữ',
 'worksheet-language-repair':'Kiểm lại ngôn ngữ','worksheet-render':'Dựng trang kết quả',
 'worksheet-delivery':'Trả phiếu','worksheet-check':'Kiểm tra phiếu'
};
function worksheetText(w){
 if(!w||typeof w!=='object'||!Object.hasOwn(worksheetSteps,w.step))return '';
 return ['Phiếu bài tập',w.class_code,worksheetSteps[w.step],
   Number.isSafeInteger(w.saved)&&w.saved>0?w.saved+' bước AI đã lưu':''].filter(Boolean).join(' · ');
}
function worksheetReason(code){
 if(/^WRITING1_(UNSUPPORTED_PRAISE_OR_RUBRIC|UNSUPPORTED_ASSESSMENT)$/.test(code))return 'Nhận xét chưa phù hợp với yêu cầu của phiếu. Kiểm tra phản hồi AI đã lưu trước khi xử lý tiếp';
 if(/^WRITING1_/.test(code))return 'Cần đối chiếu nội dung phiếu và nhận xét đã lưu';
 if(/^LANGUAGE_/.test(code))return 'Cần đối chiếu nhận xét ngôn ngữ với từng ô của phiếu';
 return '';
}
const reasons={
 DOC_LOCK_CAPACITY:'Chưa có kết nối để khóa tài liệu. Chưa ghi nhận xét trong lần này',
 NATIVE_WORKSHEET_AI_UNRESOLVED:'Phiếu có một lần gọi AI chưa rõ kết quả. Đối soát trước khi thử lại',
 WORKER_SOURCE_EXECUTION_FAILED:'Xử lý tài liệu bị gián đoạn. Kiểm tra bước đã lưu và lịch đối soát',
 NATIVE_SOURCE_RECEIPT_INVALID:'Không đọc được biên nhận đã lưu. Cần đối chiếu trước khi nhận lại bài',
 NATIVE_SOURCE_OPERATION_CONFLICT:'Có nhiều thao tác đang giữ cùng tài liệu. Kiểm tra biên nhận trước khi ghi',
 NATIVE_GOOGLE_HTTP_409:'Cần kiểm tra phiên bản tài liệu trước khi thử lại',
 NATIVE_GOOGLE_HTTP_401:'Cần xác minh đăng nhập Google',
 RENDER_RAW_FEEDBACK_PROOF_PENDING:'Cần đối chiếu nhận xét với kết quả chấm gốc',
 RENDER_FINAL_REASON_REVIEW_REQUIRED:'Cần kiểm tra lời giải thích trước khi trả bài',
 DELIVERY_WRITE_FAILED:'Chưa ghi được nhận xét vào tài liệu',
 NATIVE_SOURCE_WARNING_FLOW_PENDING:'Cần xác nhận thông báo trên tài liệu',
 ATOMIC_WRONG_ITEM:'Cần đối chiếu vị trí lỗi trong câu',
 AI_ISSUES_NOT_ATOMIC:'Nhận xét chưa tách rõ từng lỗi và cách sửa',
 AI_FINAL_REASON_MISSING:'Bản chấm còn thiếu lời giải thích cho một nhận xét',
 AI_FINAL_UNRESOLVED_REVIEW:'Còn nhận xét chưa được phân xử dứt điểm',
 AI_FINAL_REPAIR_REQUIRED:'Bản sửa chưa giải quyết hết các mục cần kiểm tra',
 AI_KEEP_WITH_ISSUES:'Nhận xét nêu lỗi ở câu được đánh dấu giữ nguyên',
 AI_JSON_INVALID:'Không đọc được cấu trúc kết quả AI',
 AI_JSON_REPAIR_GATEWAY_KEY_MISMATCH:'Phản hồi sửa nhận xét chưa khớp lượt gửi',
 AI_GATEWAY_OPERATION_MISMATCH:'Phản hồi AI chưa khớp lượt gửi',
 AI_EXPLANATION_EMPTY:'Thiếu lời giải thích trong nhận xét',
 AI_EXPLANATION_LANGUAGE_INVALID:'Ngôn ngữ của lời giải thích chưa đúng yêu cầu',
 AI_EXPLANATION_VOICE_INVALID:'Cách xưng hô trong nhận xét chưa đúng yêu cầu',
 AI_ITEM_COUNT_MISMATCH:'Số câu trong nhận xét chưa khớp bài làm',
 AI_ITEM_IDENTITY_MISMATCH:'Câu được nhận xét chưa khớp câu trong bài làm',
 AI_ITEM_DECISION_INVALID:'Kết luận cho một câu chưa đúng định dạng',
 AI_CRITIC_SCHEMA_INVALID:'Phản biện chưa đúng cấu trúc',
 AI_CRITIC_FINDING_INVALID:'Phản biện có mục chưa hợp lệ',
 AI_STAGE_FAILED:'Bước chấm AI chưa hoàn thành',NATIVE_GOOGLE_HTTP_429:'Google giới hạn lượt gọi',NATIVE_GOOGLE_COOLDOWN:'Chờ hạn mức Google',NATIVE_GOOGLE_HTTP_403:'Cần xác minh quyền truy cập',NATIVE_GOOGLE_HTTP_404:'Chưa tìm thấy tài liệu',AI_UNCONFIRMED:'Chưa xác định kết quả AI',NATIVE_WORKSHEET_AI_UNRESOLVED:'Chưa xác nhận kết quả chấm phiếu',STAGE_TIMEOUT:'Quá thời gian xử lý',NATIVE_SOURCE_RECONCILIATION_READY:'Đã đối soát nguồn',NATIVE_SOURCE_INTERRUPTED:'Tiếp nhận bị gián đoạn',DOC_SOURCE_CHANGED:'Nội dung đã thay đổi'};
const help={class_hold:'Mở chi tiết để xem từng lớp và nguyên nhân.',stalled:'Kiểm tra lượt nhận bài và kết nối với máy chủ.',expired:'Đối soát quyền xử lý trước khi chạy lại.',offline:'Kiểm tra tiến trình chấm và kết nối.',paused:'Đối chiếu lệnh tạm dừng của người vận hành.',quota:'Hệ thống sẽ thử lại theo hạn mức. Không cần gửi lại bài.',review:'Xem hồ sơ cần kiểm tra trước khi thử lại.',scanner:'Đối chiếu lần quét Classroom gần nhất.',growth:'So sánh tốc độ nhận và trả bài.',write:'Kiểm tra biên nhận và tài liệu trước khi ghi lại.'};
const describeReason=code=>reasons[code]||worksheetReason(code)||(/^NATIVE_GOOGLE_HTTP_5/.test(code)?'Google tạm thời không phản hồi':/PERMISSION|FORBIDDEN/.test(code)?'Cần kiểm tra quyền truy cập':/CHANGED|MISMATCH/.test(code)?'Dữ liệu cần được đối chiếu':/TIMEOUT|TRANSPORT/.test(code)?'Kết nối bị gián đoạn':/rateLimit|quotaExceeded|RESOURCE_EXHAUSTED/i.test(code)?'Đã chạm hạn mức Google':'Xem chi tiết trong nhật ký');
function registrationText(row){
 const missing=row.total-row.alternate;
 return [row.class_code,
   missing?missing+' tệp chưa đăng ký xong':'',
   row.alternate?row.alternate+' tệp trùng nguồn nhập tay đã trả bài':'',
   row.newer?row.newer+' tệp có mốc cập nhật Classroom sau lần trả bài':'',
   row.reason&&row.reason!=='NATIVE_ENROLLMENT_PENDING'?describeReason(row.reason):'',
   row.alternate?'Đối chiếu phiên bản và kết quả đã lưu trước khi xử lý':'Kiểm tra lượt quét và quyền đọc tài liệu'
 ].filter(Boolean).join(' · ');
}
function classStatus(row,now){
 const when=row.retry_at?(Date.parse(row.retry_at)>now?'Hẹn quét '+formatTime(row.retry_at):'Đã đến lượt quét'):'Chưa có lịch quét lại';
 const reason=/HTTP_404$/.test(row.reason)?'Tài khoản quét chưa tìm thấy lớp':
  /HTTP_403$|ACCOUNT_MISMATCH|PERMISSION/.test(row.reason)?'Cần kiểm tra quyền đọc lớp':describeReason(row.reason);
 const action=row.retry_at?'':/HTTP_40[134]$|ACCOUNT_MISMATCH|PERMISSION/.test(row.reason)?'Kiểm tra tài khoản và quyền đọc Classroom':
  /term test/i.test(row.class_code)?'Đối chiếu bài thi trước khi quét lại':'Kiểm tra lịch và lần quét gần nhất';
 return [row.class_code,when,reason,row.attempts+' lần thử',row.last_scan_at?'Lần quét thành công '+formatTime(row.last_scan_at):'',action].filter(Boolean).join(' · ');
}
export const formatTime=value=>value&&Number.isFinite(Date.parse(value))?new Date(value).toLocaleString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh',day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit'}):'Chưa ghi nhận';
export function eventText(e){
 const checked=e.operation==='worksheet-content-validation'?'Kiểm tra nhận xét nội dung':
  e.operation==='worksheet-language-validation'?'Kiểm tra nhận xét ngôn ngữ':'';
 const step=checked||steps[e.stage]||(/sources/.test(e.stage)?'Đọc nguồn':'Xử lý');
 return [formatTime(e.at),step,e.service,decisions[e.decision]||'Đang kiểm tra',e.attempt?'Lượt '+e.attempt:'',e.reason?describeReason(e.reason):'',e.due_at?'Hẹn '+formatTime(e.due_at):''].filter(Boolean).join(' · ');
}
export function model(health,now=Date.now()){
 const data=health?.status;
 const sampled=Date.parse(health?.sampled_at);
 if(!data||!Number.isFinite(sampled)||now-sampled>150000||sampled>now+60000)return {stale:true,title:'Chưa có tín hiệu giám sát mới',tone:'unknown'};
 const age=stamp=>Date.parse(stamp)>now;
 const signals=Array.isArray(data.signals)?data.signals:[];
 const classRows=Array.isArray(data.blockedClasses)?data.blockedClasses:[];
 const held=classRows.filter(x=>!x.retry_at).length;
 const services=['Classroom','Drive','Docs','AI','Trả bài'].map((name,i)=>{
  const wait=data.services?.[name];
  const last=[data.lastScan,data.lastRead,data.lastRead,data.lastAI,data.lastDelivery][i];
  const problem=i===4&&signals.includes('write')||i===0&&(signals.includes('scanner')||held>0);
  return {name,warning:age(wait)||problem,text:age(wait)?'Chờ đến '+formatTime(wait):problem?'Cần kiểm tra':last?'Gần nhất '+formatTime(last):'Chưa có dữ liệu'};
 });
 const uncertain=(data.attention||[]).filter(r=>r.unknown_ai===true).length;
 const hasReview=signals.length>0&&signals.every(s=>s==='review'||s==='class_hold'||s==='registration');
 const reviewOnly=hasReview&&!data.manual&&!data.worker?.unresolved&&!data.worker?.paused;
 const label=data.manual?states.paused:reviewOnly?(held?'Cần kiểm tra lịch quét':data.registrationCount?'Cần đối chiếu nguồn':'Có bài cần kiểm tra'):states[data.state]||states.unknown;
 return {title:label,tone:reviewOnly?'slow':data.state,counts:[data.due,data.grading,data.waiting,data.review],
  read:formatTime(data.lastRead),delivered:formatTime(data.lastDelivery),sample:formatTime(health.sampled_at),services,
  signals:[...signals.map(s=>s==='registration'&&data.registrationCount?data.registrationCount+' tệp cần đối chiếu nguồn':s==='class_hold'&&held?held+' lớp chưa có lịch quét lại':labels[s]||'Cần kiểm tra'),...(uncertain?[uncertain+' hồ sơ chưa xác nhận kết quả AI']:[])],
  guidance:hasReview?[Number(data.exhausted||0)?data.exhausted+' đoạn hoặc tài liệu đã hết lượt thử hoặc cần xác minh':'',
   data.sourceReview?data.sourceReview+' nguồn cần kiểm tra':'',
   data.manual?'Đang tạm dừng theo lệnh.':'Mở chi tiết để đối chiếu trước khi thử lại.'].filter(Boolean).join(' · '):signals.length?[signals.includes('stalled')&&data.lastProgress?'Tiến triển gần nhất '+formatTime(data.lastProgress):'',
   data.classes?data.classes+' lớp có bài chờ':'',
   data.lastFailure?.service?'Lỗi gần nhất tại '+data.lastFailure.service:'',
   help[signals.includes('write')?'write':signals[0]]].filter(Boolean).join(' · '):'',
  registrationRows:(data.registrations||[]).map(registrationText),
  classRows:classRows.map(item=>classStatus(item,now)),scanning:data.scanActive,worksheet:worksheetText(data.worksheet),records:[
   ...(data.attention||[]).map(item=>({...item,source_id:'pair-'+item.pair_id,
    display_name:'Đoạn '+item.essay_slot+' · '+(steps[item.stage]||'Xử lý')+' · '+formatTime(item.observed_at),
    dispatch_status:'needs_review'})),...(health.records||[])],incidents:(health.incidents||[]).map(i=>
    formatTime(i.opened_at)+' · '+(labels[i.kind]||'Sự cố')+' · '+(i.resolved_at?'Đã phục hồi sau '+Math.max(1,Math.round((Date.parse(i.resolved_at)-Date.parse(i.opened_at))/60000))+' phút':'Đang xử lý'))};
}
export function text(node,value){const s=String(value);if(node.textContent!==s)node.textContent=s}
export function el(tag,content,cls){
 const node=document.createElement(tag);if(cls)node.className=cls;if(content!=null)text(node,content);return node;
}
export function timeline(rows){
 const panel=el('section',null,'flow-detail-panel flow-detail-panel-wide');
 panel.append(el('h3','Lịch sử xử lý và phục hồi'));
 if(!rows?.length)panel.append(el('p',rows?'Chưa có sự kiện':'Chưa tải được lịch sử'));
 for(const row of rows||[])panel.append(el('p',eventText(row)));
 return panel;
}
function list(parent,items){
 const stamp=JSON.stringify(items);
 if(parent.dataset.stamp===stamp)return;
 parent.dataset.stamp=stamp;parent.replaceChildren(...items.map(t=>el('li',t)));
}
function renderRecords(parent,records,onDetail){
 const found=new Map([...parent.children].map(n=>[n.dataset.id,n]));
 for(const r of records){
  const row=found.get(r.source_id)||el('details');
  if(!row.parentNode){row.dataset.id=r.source_id;row.append(el('summary'),el('p'),el('ol'));parent.append(row)}
  found.delete(r.source_id);
  if(r.pair_id&&onDetail&&row.children.length===3){
    const open=el('button','Xem bài và kết quả đã lưu','secondary wh-inspect');
    open.type='button';open.addEventListener('click',()=>onDetail({pair_id:r.pair_id}));row.append(open);
  }
  text(row.children[0],[r.class_code,r.display_name||'Tài liệu',r.unknown_ai?'Chưa xác nhận kết quả AI':decisions[r.dispatch_status]||'Đã đối soát'].filter(Boolean).join(' · '));
  const reason=r.last_error_code||r.reason;
  text(row.children[1],[r.unknown_ai?checkAI:'',
   reason&&(!r.unknown_ai||!['AI_STAGE_FAILED','AI_UNCONFIRMED','NATIVE_AI_UNCONFIRMED','NATIVE_WORKSHEET_AI_UNRESOLVED'].includes(reason))?describeReason(reason):'',r.pair_id?r.attempts+' lần xử lý':r.attempts+' lần hẹn lại',
   r.next_dispatch_at&&r.dispatch_status!=='needs_review'?'Lần tiếp theo '+formatTime(r.next_dispatch_at):'',
   !r.unknown_ai&&r.dispatch_status==='needs_review'?'Cần kiểm tra trước khi chạy lại':''].filter(Boolean).join(' · '));
  list(row.children[2],(r.events||[]).map(eventText));
 }
 for(const row of found.values())row.remove();
}
export function paint(root,health,isTest,onDetail){
 root.hidden=!!isTest;
 if(isTest){root.replaceChildren();return}
 const m=model(health);
 if(!root.childElementCount){
  const top=el('div',null,'wh-top');
  const title=el('h2','Tình trạng chấm Writing 56–67');
  const badge=el('strong',null,'wh-state');badge.setAttribute('role','status');
  top.append(title,badge,el('span',null,'wh-stamp'));
  const stats=el('div',null,'wh-stats');
  for(const label of ['Chờ đọc','Đang chấm','Chờ thử lại','Cần kiểm tra']){
   const box=el('div');box.append(el('span',label),el('b'));stats.append(box);
  }
  const details=el('details',null,'wh-details');
  details.append(el('summary','Dịch vụ, sự cố và hồ sơ cần theo dõi'),el('div',null,'wh-services'),el('h3','Sự cố gần đây'),el('ul'),el('h3','Lớp cần theo dõi'),el('ul',null,'wh-class-list'),el('h3','Đăng ký nguồn cần đối chiếu'),el('ul',null,'wh-registration-list'),el('h3','Hồ sơ cần theo dõi'),el('div',null,'wh-records'));
  root.append(top,el('p',null,'wh-alert'),stats,el('p',null,'wh-times'),details);
 }
 const [top,alert,stats,times,details]=root.children;
 root.dataset.tone=m.tone;text(top.children[1],m.title);text(top.children[2],m.stale?'':('Cập nhật '+m.sample));
 for(const node of [stats,times,details])node.hidden=!!m.stale;
 if(m.stale){text(alert,'Chưa thể xác nhận tình trạng hiện tại. Kiểm tra lại kết nối và bộ giám sát.');alert.hidden=false;return}
 alert.hidden=!m.signals.length;text(alert,[...m.signals,m.guidance].filter(Boolean).join(' · '));
 [...stats.children].forEach((box,i)=>text(box.lastElementChild,m.counts[i]??'—'));
 text(times,(m.worksheet?m.worksheet+'  ·  ':'')+(m.scanning?'Đang quét Classroom  ·  ':'')+'Tiếp nhận gần nhất '+m.read+'  ·  Trả bài gần nhất '+m.delivered+'  ·  Hàng chấm tự động, tất cả lớp, giờ Việt Nam');
 const services=details.children[1];
 m.services.forEach((s,i)=>{
   const line=services.children[i]||el('div');
   if(!line.parentNode){line.append(el('b'),el('span'));services.append(line)}
   text(line.children[0],s.name);text(line.children[1],s.text);line.dataset.warning=String(s.warning);
 });
 list(details.children[3],m.incidents.length?m.incidents:['Chưa ghi nhận sự cố']);
 details.children[4].hidden=details.children[5].hidden=!m.classRows.length;
 list(details.children[5],m.classRows);
 details.children[6].hidden=details.children[7].hidden=!m.registrationRows.length;
 list(details.children[7],m.registrationRows);
 text(details.children[8],m.records.length?'Hồ sơ cần theo dõi ('+m.records.length+')':'Không có hồ sơ cần theo dõi');
 renderRecords(details.children[9],m.records,onDetail);
}
export function signature(s){
 return JSON.stringify([s.activeView,s.sourceWarningGroup,s.counts,s.pairs,s.nextCursor,s.nextOffset,s.issues,s.reviews,
  s.activeClasses,s.completedClasses,s.events,s.failures,s.legacy,s.daily,s.coverage,s.summary,s.sortRules,s.visibleColumns]);
}
export async function preservePages(before,view,s,load){
 if(!s.pairs.length||s.pairs.length>=before)return;
 const seen=new Set();
 while(s.pairs.length<before&&(s.nextCursor||s.nextOffset!=null)){
   const token=JSON.stringify([s.nextCursor,s.nextOffset]);
   if(seen.has(token))break;seen.add(token);
   const n=s.pairs.length;
   await load(view==='source');
   if(s.pairs.length<=n)break;
 }
}
