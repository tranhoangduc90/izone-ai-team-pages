// Open only after the current teacher session and the assigned subject are checked.
export function mountReviews(root,request,{compression=false}={}){
 const list=document.createElement('section');
 list.className='rh-queue';
 root.prepend(list);
 const modal=document.createElement('dialog');
 modal.className='rh-review';
 modal.setAttribute('aria-label','Đối chiếu bài Reading');
 list.append(modal);
 const board=document.createElement('div');list.append(board);
 const date=t=>new Date(t).toLocaleString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh',hour:'2-digit',minute:'2-digit',day:'2-digit',month:'2-digit'});
 const el=(parent,tag,text,cls)=>{
   const n=document.createElement(tag);if(text!=null)n.textContent=text;if(cls)n.className=cls;
   parent.append(n);return n;
 };
 const button=(host,label,fn,cls='secondary')=>{
   const b=el(host,'button',label,cls);b.type='button';b.onclick=fn;return b;
 };
 const age=t=>{const m=Math.max(0,Math.floor((Date.now()-t)/60000));return (m>=60?Math.floor(m/60)+' giờ ':'')+(m%60)+' phút';};
 const labels={waiting:'Chờ nhận',claimed:'Đang xử lý',technical:'Cần kiểm tra kỹ thuật',checking:'Đang kiểm lại',document:'Đang xác minh tài liệu',closed:'Đã trả bài'};
 const workAge=t=>{
   const now=Date.now(),h=3600000,day=24*h,offset=7*h;
   let ms=0;
   for(let d=Math.floor((t+offset)/day)*day-offset;d<=now;d+=day){
     if([0,6].includes(new Date(d+offset).getUTCDay()))continue;
     for(const [a,b] of [[8,12],[13,17]])ms+=Math.max(0,Math.min(now,d+b*h)-Math.max(t,d+a*h));
   }
   return Math.floor(ms/h)+' giờ '+Math.floor(ms%h/60000)+' phút trực';
 };
 const states={present:'Đủ ý',absent:'Thiếu ý',contradicted:'Trái nghĩa',uncertain:'Chưa rõ'};
 const reasons={REVIEW_QUOTE:'Trích đúng một cụm liên tục. Nếu trùng nhiều chỗ, trích thêm từ để xác định vị trí.',REVIEW_DENIED:'Bạn không còn quyền xử lý ca này.',NO_NEW_EVIDENCE:'Cần thay đổi phần phân tích trước khi gửi kiểm lại.',
  INVALID_REVIEW_FIELDS:'Kiểm tra nội dung và trích dẫn của từng ý. Phần đã khóa cần giữ nguyên.',
  REVIEW_REASON:'Nêu lý do cụ thể và trích căn cứ từ bài.',UNIT_SCOPE:'Chỉ sửa đúng các ý được mở.',
  LOCKED_UNIT:'Có ý đang khóa. Mở lại ca để kiểm tra.',STALE_REVIEW:'Ca đã thay đổi. Mở lại để đọc phiên bản mới nhất.'};
 let epoch=0,pending=null,guard=null,focusLifetime=new AbortController();
 const close=()=>{epoch++;focusLifetime.abort();focusLifetime=new AbortController();clearInterval(guard);pending=null;modal.replaceChildren();if(modal.open)modal.close();board.hidden=false;};
 const dispose=()=>{close();list.remove();};
 window.addEventListener('pagehide',dispose,{once:true});
 root.querySelector('#teacher-logout')?.addEventListener('click',dispose,{once:true,capture:true});
 modal.oncancel=()=>{close();refresh();};
 const denied=e=>[401,403,404].includes(e.status);
 async function refresh(){
   const id=++epoch;
   board.replaceChildren();el(board,'h2','Ca cần đối chiếu');
   try{
     const data=await request(compression?'/teacher/reviews?includeCompression=1':'/teacher/reviews');
     if(!list.isConnected||epoch!==id)return;
     if(compression&&data.compressionIncluded!==true)
       el(board,'p','Chưa xác nhận được danh sách bản nén. Hãy cập nhật lại danh sách.','rh-alert');
     else if(!data.cases.length)el(board,'p','Hiện không có ca cần xử lý.');
     for(const [index,item] of data.cases.entries()){
       const valid=value=>typeof value==='string'&&value.trim()&&value!=='undefined'&&value!=='null';
       if(!valid(item?.classId)||!valid(item.studentRef)||
          (item.compression?(!compression||!Number.isSafeInteger(item.pending)||item.pending<1):!valid(item.id))){
         el(board,'p','Ca thiếu thông tin. Hãy cập nhật lại danh sách.','rh-alert');
         continue;
       }
       const row=el(board,'div',null,'rh-card');
       const text=el(row,'div');
       if(item.compression){
         el(text,'strong','Ca '+(index+1)+' · Bản nén · '+item.pending+' ô cần đối chiếu');
         const link=el(row,'a','Mở bài học viên','secondary');
         link.href='./?'+new URLSearchParams({server:'1',teacher:'1',classId:item.classId,studentRef:item.studentRef});
         continue;
       }
       el(text,'strong',labels[item.status]+' · '+(item.classLabel||'Reading')+' · '+age(item.opened)+' · '+workAge(item.opened));
       if(item.reason==='MISSING_EVIDENCE')el(text,'p','Thiếu căn cứ. Mở nháp để bổ sung.');
       el(text,'p','Nhận từ '+date(item.opened)+' · Hạn '+(item.status==='waiting'?'nhận '+date(item.claimBy):'cập nhật '+date(item.updateBy)));
       button(row,'Mở ca',()=>open(item));
     }
   }catch(e){
     if(!list.isConnected||epoch!==id)return;
     if(denied(e)){
       dispose();
       if(compression){
         const warning=el(root,'p',e.status===401?'Phiên đã hết. ':'Chưa có quyền xem danh sách ca. ','rh-alert');
         el(warning,'a','Tải lại và kiểm tra phiên').href=location.href;
       }
       return;
     }
     el(board,'p','Chưa tải được danh sách ca.');
   }
   if(epoch===id)button(board,'Cập nhật danh sách',refresh,'quiet');
 }
 async function open(item,notice=''){
   close();
   const id=epoch,active=()=>id===epoch&&list.isConnected;
   const path='/teacher/reviews/'+[item.classId,item.studentRef,item.id].map(encodeURIComponent).join('/');
   const bar=el(modal,'div',null,'rh-bar');
   const heading=el(bar,'h2','Đối chiếu Reading');
   button(bar,'Đóng',()=>{close();refresh();},'quiet');
   const status=el(modal,'p','Đang đọc ca…');status.setAttribute('role','status');
   board.hidden=true;modal.showModal();
   const fail=e=>{
     if(!active())return;
     if(denied(e)){dispose();return;}
     status.textContent=reasons[e.message]||'Mất kết nối. Giữ màn hình này và kiểm tra lại trước khi tiếp tục.';
     status.scrollIntoView({block:'nearest'});
   };
   let data;
   try{data=(await request(path)).review;}catch(e){fail(e);return;}
   if(!active())return;
   let revision=data.revision;
   const {counts,fields=[],rows=[],mine}=data;
   if(notice){const receipt=el(modal,'p',notice,'rh-saved');receipt.setAttribute('role','status');}
   heading.textContent=labels[data.status];
   status.textContent='Hạn nhận '+date(data.claimBy)+' · Cập nhật trước '+date(data.updateBy)+' (giờ Việt Nam)';
   el(modal,'p','Đã gọi '+counts.normal+'/8 lần thường · '+(counts.judge+counts.verify)+'/2 lần phân xử và xác nhận · '+counts.human+'/2 lần sau khi sửa.');
   if(data.unresolved)el(modal,'p','Còn '+data.unresolved+' lượt gửi chưa có biên nhận. Cần đối soát trước khi tiếp tục.','rh-alert');
   if(data.events?.length){
     const log=el(modal,'details');
     el(log,'summary','Lịch sử xử lý');
     const kinds={hold:'Chờ kiểm tra',claim:'Nhận ca',draft:'Lưu nháp',release:'Bàn giao',submit:'Gửi kiểm lại',final:'Quyết định cuối',verified:'Đã xác minh tài liệu',missing:'Thiếu căn cứ'};
     for(const e of data.events)if(e.at)el(log,'p',date(e.at)+' · '+(kinds[e.kind]||'Cập nhật'));
   }
   const main=el(modal,'div');
   modal.addEventListener('focusin',e=>{
     if(e.target.matches('textarea,select'))setTimeout(()=>{if(active()&&document.activeElement===e.target)e.target.scrollIntoView({block:'center'});},220);
   },{once:false,signal:focusLifetime.signal});
   const actions=el(modal,'div',null,'rh-actions');
   function saved(kind,next){
     revision=next;pending=null;check.hidden=true;main.inert=false;
     for(const b of actions.children)b.disabled=false;
     status.textContent=(kind==='draft'?'Đã lưu nháp.':'Đã báo thiếu căn cứ và lưu nháp.')+' Cập nhật trước '+date(data.updateBy)+' (giờ Việt Nam)';
     if(!main.querySelector('.rh-saved'))el(main,'p','','rh-saved').setAttribute('role','status');
     main.querySelector('.rh-saved').textContent=status.textContent;
   }
   const read=async()=>{
     const before=revision,prior=pending;
     const current=(await request(path)).review;
     if(!active()||before!==revision||prior!==pending)return;
     if(pending&&current.events.some(e=>e.id===pending.id)){
       if(['draft','missing'].includes(pending.kind)&&current.revision===revision+1&&current.mine)return saved(pending.kind,current.revision);
       pending=null;return open(item,'Đã xác minh thao tác thành công.');
     }
     if(current.revision!==revision){close();return refresh();}
     return current;
   };
   guard=setInterval(()=>{if(active()&&!document.hidden&&!pending)read().catch(fail);},20000);
   const check=button(actions,'Kiểm tra biên nhận',async()=>{
     try{
       const current=await read();
       if(current&&active()&&pending)await send(pending);
     }catch(e){fail(e);}
   });
   check.hidden=true;
   async function send(action){
     if(!active()||pending&&pending!==action)return;
     pending=action;check.hidden=true;main.inert=true;
     for(const b of actions.children)b.disabled=true;
     status.textContent='Đang lưu…';
     try{
       const response=await request(path,action);
       if(!active())return;
       if(response.review.receipt!==action.id)throw Error('CHECK_RECEIPT');
       pending=null;
       if(['draft','missing'].includes(action.kind)){
         if(response.review.revision!==revision+1)return open(item);
         return saved(action.kind,response.review.revision);
       }
       if(['claim','release'].includes(action.kind)){await open(item);return;}
       close();await refresh();
     }catch(e){
       if(!active())return;
       if(e.status===409||e.status===400){
         pending=null;main.inert=false;
         for(const b of actions.children)b.disabled=false;
       }else {check.hidden=false;check.disabled=false;}
       fail(e);
     }
   }
   const post=(kind,extra={})=>send({id:crypto.randomUUID(),revision,kind,...extra});
   if(data.status==='technical'){
     el(main,'p','Giữ nguyên bài và số lần gọi đã dùng. Mở Lịch sử xử lý ở trên để xem thời điểm dừng.');
     el(main,'p','Khi đối soát trên máy chủ Reading, tra mã lượt dưới đây trong sổ gửi và biên nhận cổng AI. Nếu đang trả tài liệu, kiểm tra biên nhận Docs. Chưa thấy biên nhận thì giữ ca và không gửi lại.');
     el(main,'p','Mã lượt để đối soát nội bộ');
     el(main,'code',data.attemptId||item.id).style.overflowWrap='anywhere';
     return;
   }
   if(data.status==='document')el(main,'p','Đã có kết quả. Đang chờ biên nhận trả tài liệu.');
   if(!fields.length){el(main,'p','Ca đang được xử lý. Không cần nộp lại.');return;}
   if(data.status==='waiting'){
     el(main,'p','Nội dung đang ở chế độ chỉ đọc. Nhận ca để chỉnh các ý được mở.');
     button(bar,'Nhận ca',()=>post('claim'),'primary');
   }
   const form=el(main,'form');form.onsubmit=e=>e.preventDefault();
   const controls=[];
   const control=(parent,label,value,options)=>{
     const group=el(parent,'label',label);
     const field=el(group,options?'select':'textarea');
     if(options)for(const [k,v] of Object.entries(options))field.add(new Option(v,k));
     field.value=value??'';return field;
   };
   const editing=mine&&data.status==='claimed';
   for(const [i,f] of fields.entries()){
     const row=rows.find(r=>r.target_id===f.id);
     const target=data.targets.find(t=>t.target_id===f.id);
     const card=el(form,'section',null,'rh-field');
     el(card,'h3',target?.label||data.labels?.[f.id]||'Ô '+f.id);
     el(card,'strong','Bài làm');el(card,'blockquote',target?.student_response??target?.source_text??target?.answer);
     const rubric=target?.rule||data.rubric;
     if(rubric)el(card,'p',typeof rubric==='string'?rubric:JSON.stringify(rubric));
     const source=el(card,'details');source.open=true;el(source,'summary','Xem văn bản nguồn');
     const paras=typeof data.source==='string'?[data.source]:Object.values(data.source||{});
     for(const para of paras)el(source,'p',typeof para==='string'?para:(para.id?para.id+' · ':'')+(para.text||para.content||para.body||''));
     const why=data.issues.find(issue=>issue.targetId===f.id&&(issue.field===f.field||issue.fields?.includes(f.field)));
     el(card,'p',why?.message||'Cần đối chiếu với tiêu chí của ô này.','rh-alert');
     const draft=data.draft?.patches?.[i]?.value;
     if(f.unitIds){
       const units=[];
       for(const u of row.unit_audit){
         const box=el(card,'fieldset');
         const oracle=data.oracles?.[f.id];
         const spec=[...(oracle?.core_units||[]),...(oracle?.optional_units||[]),...(oracle?.secondary_required_units||[])].find(x=>x.id===u.unit_id);
         el(box,'legend',spec?.text||spec?.description||spec?.meaning||u.unit_id);
         if(!f.unitIds.includes(u.unit_id)){
           el(box,'p','Đã khóa · '+states[u.status]+' · '+(u.student_span||''));continue;
         }
         const initial=(Array.isArray(draft)?draft.find(v=>v.unit_id===u.unit_id):null)||u;
         const choice=control(box,'Đánh giá',initial.status,states);
         const quote=control(box,'Trích nguyên văn bài làm',initial.student_span);
         const sync=()=>{quote.disabled=choice.value==='absent';quote.setCustomValidity('');quote.required=['present','contradicted'].includes(choice.value);};
         quote.oninput=()=>quote.setCustomValidity('');
         choice.onchange=sync;sync();
         quote.addEventListener('change',()=>{
           if(!quote.disabled&&quote.value.trim()&&!target?.student_response?.includes(quote.value.trim()))
             quote.setCustomValidity('Hãy trích đúng phần chữ trong bài làm ở trên.');
         });
         const seen=new Set();for(const [n,opt] of data.options.entries()){
           const v=opt.find(x=>x.unit_id===u.unit_id);
           if(v&&!seen.has(JSON.stringify(v))){seen.add(JSON.stringify(v));button(box,'Phương án '+(n+1)+' · '+states[v.status]+(v.student_span?' · '+v.student_span:''),()=>{
             choice.value=v.status;quote.value=v.student_span||'';sync();
           },'quiet');}
         }
         units.push(()=>({unit_id:u.unit_id,status:choice.value,student_span:quote.disabled?null:quote.value.trim()||null}));
       }
       controls.push(()=>({id:f.id,field:f.field,value:units.map(fn=>fn())}));
     }else{
       const labels={good:'Điểm làm tốt',issue:'Phần cần sửa',ask:'Câu hỏi gợi mở',why_student_wrong:'Nhận xét',feedback:'Nhận xét',next_step:'Hướng sửa',relation_status:'Quan hệ',economy_status:'Độ cô đọng',critical_failure:'Lỗi nghiêm trọng',error_code:'Mã nhận xét',verdict:'Kết luận của ô'};
       const oracle=data.oracles?.[f.id];
       const values={
         relation_status:{correct:'Đúng',partial:'Một phần',wrong:'Sai',not_applicable:'Không áp dụng'},
         economy_status:{adequate:'Đủ cô đọng',too_close_to_source:'Còn quá sát bản gốc',uncertain:'Chưa rõ',not_applicable:'Không áp dụng'},
         critical_failure:Object.fromEntries([['','Không có'],...(oracle?.critical_failures||[]).map(v=>[v.id,v.text||v.description||v.id])]),
         error_code:Object.fromEntries([['','Không có'],...(data.codes||[]).map(v=>[v,v])]),
         verdict:{correct:'Đúng',partial:'Một phần',incorrect:'Sai'}
       };
       const initial=f.field==='next_step'?data.steps?.[f.id]:row[f.field];
       if(f.field==='verdict'&&target?.rule)el(card,'p','Đúng chỉ điền điểm làm tốt. Một phần cần đủ 3 ô. Sai chỉ điền phần cần sửa và câu hỏi gợi mở.');
       const input=control(card,labels[f.field]||'Nội dung cần sửa',draft===undefined?initial:draft,values[f.field]);
       const options=data.fieldOptions?.find(e=>e.id===f.id&&e.field===f.field)?.options||[];
       for(const [i,v] of options.entries())button(card,'Phương án '+(i+1)+' · '+(values[f.field]?.[v??'']??(v||'Để trống')),()=>{input.value=v??'';},'quiet');
       controls.push(()=>({id:f.id,field:f.field,value:input.value.trim()||(['critical_failure','error_code','feedback'].includes(f.field)||f.field==='next_step'&&row.verdict?null:'')}));

     }
   }
   if(!editing){
     for(const n of form.querySelectorAll('button,textarea,select'))n.disabled=true;

     return;
   }
   const reason=control(form,'Lý do quyết định (ít nhất 12 ký tự)',data.draft?.reason);
   const evidence=control(form,'Trích nguyên văn câu trả lời làm căn cứ',data.draft?.evidence);
   evidence.oninput=()=>evidence.setCustomValidity('');reason.required=evidence.required=true;reason.minLength=12;evidence.minLength=2;
   const extract=()=>({patches:controls.map(fn=>fn()),reason:reason.value,evidence:evidence.value});
   button(actions,'Báo thiếu căn cứ',()=>{
     if(!reason.reportValidity())return;
     post('missing',{reason:reason.value,draft:extract()});
   });
   button(actions,'Bàn giao',()=>{if(confirm('Bàn giao và bỏ nháp xử lý của bạn?'))post('release');});
   button(actions,'Lưu nháp',()=>post('draft',{draft:extract()}));
   const final=counts.human===2;
   if(final)el(form,'p','Đã hết hai lần kiểm. Quyết định này sẽ dùng để tính kết quả sau khi hệ thống kiểm đủ dữ liệu.');
   button(actions,final?'Xác nhận quyết định cuối':'Gửi kiểm lại',()=>{
     evidence.setCustomValidity('');
     if(!data.targets.some(t=>String(t.student_response??t.source_text??t.answer??'').includes(evidence.value.trim())))
       evidence.setCustomValidity('Chỉ trích nguyên văn bài làm. Đưa phần giải thích vào ô lý do.');
     if(!form.reportValidity())return;
     if(final&&!confirm('Xác nhận quyết định cuối cho đúng bản bài làm này?'))return;
     post(final?'final':'submit',extract());
   },'primary');
 }
 refresh();
}
