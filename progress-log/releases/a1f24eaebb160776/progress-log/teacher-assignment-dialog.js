import {groups,breakdown} from '/izone-ai-team-pages/progress-log/releases/a1f24eaebb160776/progress-log/answer-policy.js';
// Giao đúng bản đã xuất bản; giữ từng dòng đích và mã retry khi có lỗi một phần.
import {bindDialogDismiss,node} from '/izone-ai-team-pages/progress-log/releases/a1f24eaebb160776/progress-log/session-comments.js';
import {reviewJumpLabel} from '/izone-ai-team-pages/progress-log/releases/a1f24eaebb160776/progress-log/docs-import-review.js';
import {COPY_STUDENT_LINK_LABEL,decorateCopyStudentLinkButton,studentAssignmentLink} from '/izone-ai-team-pages/progress-log/releases/a1f24eaebb160776/progress-log/student-assignment-link.js';
const button=(label,action)=>{const b=node('button',label,'button');b.type='button';b.addEventListener('click',action);return b;};
const scheduleLabels={empty:'Portal chưa có lịch cho lớp này.',unavailable:'Chưa đọc được lịch Portal của lớp.',
  needs_review:'Lịch trên Portal có buổi chưa rõ thứ tự hoặc trạng thái. Hãy đối chiếu tại Portal.'};
const rosterLabels={empty:'Lớp chưa có học viên hợp lệ.',unverified:'Danh sách học viên của lớp cần đối chiếu ERP.'};
const rosterSourceLabels={stale:"Danh sách đã hết hạn xác minh. Chọn Xác minh lại ngay trước khi giao.",
  incomplete:"Portal thiếu đăng ký đã xác minh. Hãy kiểm tra biến động học viên rồi xác minh lại.",
  unavailable:"Chưa kết nối được với Portal. Hãy xác minh lại trước khi giao.",
  verification_failed:"Chưa xác minh được người nhận. Hãy thử lại hoặc báo vận hành kèm tên lớp và buổi.",
  awaiting_sync:'Đang đối chiếu danh sách từ lượt ERP mới. Chưa thể giao bài.',
  source_changed:'Danh sách đã đổi trong lúc đối chiếu. Hãy đọc lại trước khi giao.',
  identity_conflict:'Có định danh học viên cần đối chiếu. Chưa thể giao bài.'};
import {outcomes,refreshErrors} from '/izone-ai-team-pages/progress-log/releases/a1f24eaebb160776/progress-log/assignment-outcomes.js';
const displayDate=date=>date?' · '+date.split('-').reverse().join('/'):'';
const icClassNumber=name=>Number(String(name??'').trim().match(/^IC\s*(\d+)\b/i)?.[1]??-1);
export function createAssignmentDialog({request,readDelivered,getClasses,getPreferredClass,getClassStatus=()=> 'ready',onAssigned=()=>{},onSourceUnavailable=()=>{},onAnswerIssue=()=>{}}){
  const pending=new Map();let lifecycle=0;
  return {open(entry){
    if(!entry.publication?.id&&!entry.draft?.id)throw Error('Chưa xác định được phiếu cần giao.');
    const viewKey=entry.source+':'+entry.id+':'+(entry.publication?.id||'draft:'+entry.detail.revision);
    const run=lifecycle;let view=pending.get(viewKey);
    if(view){view.show();view.refresh();return;}
    if(!view){
      const dialog=node('dialog','','thuy-management-dialog thuy-assignment-dialog'),head=node('header','','thuy-management-head');
      const close=button('Đóng',()=>dialog.close());head.append(node('h2','Giao bài tập'),close);
      const body=node('div','','thuy-management-body'),summary=node('section','','thuy-assignment-summary'),tags=node('div','','thuy-assignment-skills');
      summary.append(node('h2',entry.title));for(const skill of new Set((entry.definition?.blocks||[]).flatMap(b=>b.items.flatMap(i=>i.skillCodes||[]))))tags.append(node('span',({general:'Chung',listening:'Listening',reading:'Reading',speaking:'Speaking',writing:'Writing'})[skill]||skill));summary.append(tags);
      if(entry.definition?.answerPolicyVersion===2){
        const rules=node('section','','pl-policy');
        rules.append(node('strong','Kiểm tra đáp án trước khi giao'));
        for(const [index,block] of entry.definition.blocks.entries()){
          const by=groups(entry.definition,block);
          const line=node('div');
          line.append(node('strong',block.title||'Phần '+(index+1)),node('p',breakdown(by),'help'));
          if(by.immediate.length)line.append(node('small','Hiện ngay sau khi nộp câu '+by.immediate.join(', ')+'. '));
          if(by.hidden.length)line.append(node('small','Luôn ẩn câu '+by.hidden.join(', ')+'. Các câu này vẫn tính điểm nên học viên có thể suy ra đúng sai từ điểm tổng.'));
          rules.append(line);
        }
        summary.append(rules);
      }
      const targets=node('div','','thuy-assignment-targets'),status=node('p','','notice');status.setAttribute('role','status');
      const receipts=node('div','','thuy-delivery-receipt'),inspection=node('div');
      inspection.setAttribute('role','status');
      const footer=node('footer','','thuy-assignment-footer'),back=button('Quay lại bài tập',()=>dialog.close()),submit=button('Giao bài',()=>void assign()),add=button('+ Thêm lớp nhận bài tập',()=>addTarget(''));submit.classList.add('primary');
      const classNotice=node('p','','thuy-assignment-class-notice');classNotice.setAttribute('role','status');
      const ownDraft=entry.source==='personal'&&entry.draft?.id&&!entry.draft.reviewMode&&!entry.publication;
      if(entry.source==='personal')summary.append(node('p',entry.draft&&!entry.publication?
        'Giao nội dung đang soạn · Bản '+entry.detail.revision+'. Bản đã lưu trong kho được giữ nguyên.':
        'Giao bản đã lưu · Bản '+(entry.sourceRevision||entry.publication?.revision||'')));
      body.append(summary,classNotice,targets,add);
      footer.append(status,receipts,back,submit);dialog.append(head,body,footer);bindDialogDismiss(dialog);
      const rows=[],reads=new Map(),operationId=crypto.randomUUID();let busy=false,opener=null,sourceUnavailable=false,answerBlocked=false;
      let scheduleTimer,reasonFrame;
      function revealFocusedReason(){
        cancelAnimationFrame(reasonFrame);
        reasonFrame=requestAnimationFrame(()=>{
          const field=document.activeElement;
          if(!dialog.open||!rows.some(row=>row.reason===field))return;
          const viewport=window.visualViewport;
          const top=viewport?.offsetTop??0;
          const bottom=top+(viewport?.height??window.innerHeight);
          const box=field.getBoundingClientRect(),panel=body.getBoundingClientRect();
          if(box.top<Math.max(top,panel.top)+4||box.bottom>Math.min(bottom,panel.bottom)-4)
            field.scrollIntoView({block:'center',inline:'nearest',behavior:'instant'});
        });
      }
      dialog.addEventListener('focusin',revealFocusedReason);
      const pendingRow=row=>!row.done&&!row.unknown;
      const uncertain=()=>rows.some(row=>row.unknown);
      const unconfirmed=()=>uncertain()&&!rows.some(pendingRow);
      const review=node('div','','notice');
      summary.append(review);
      let reviewReady=false,confirmedHash;
      async function checkAi(){
        reviewReady=false;confirmedHash=undefined;syncSubmit();
        review.textContent='Đang kiểm tra phiên bản bài…';
        try{
          const id=ownDraft?entry.id:entry.publication.id;
          const info=await request('/teacher/form-ai-review?kind='+(ownDraft?'draft':'publication')+'&id='+encodeURIComponent(id));
          if(run!==lifecycle||!dialog.open)return;
          if(!info?.hash||info.hash!==(ownDraft?entry.detail.contentHash:entry.publication.contentHash))
            throw Error('Bản đang xem đã thay đổi. Mở lại bài để kiểm tra.');
          review.replaceChildren();
          if(info.required){
            const label=node('label'),box=node('input');box.type='checkbox';
            const guide=node('p','Xem lại câu nhập bằng AI: '+info.positions.join(', ')+'. Cần xác nhận để giao bản này.');
            label.append(box,' Tôi đã kiểm tra câu hỏi, đáp án và cách chấm');
            review.append(guide,label);
            box.addEventListener('change',()=>{
              confirmedHash=box.checked?info.hash:undefined;reviewReady=box.checked;
              guide.hidden=box.checked;syncSubmit();
            });
          }else reviewReady=true;
          syncSubmit();
        }catch(e){
          if(run===lifecycle&&dialog.open)review.replaceChildren(node('p','Chưa xác minh được bản bài. '+e.message),button('Kiểm tra lại',checkAi));
        }
      }
      const destination=row=>row.classes.selectedOptions[0].dataset.className+' · Buổi '+row.sessions.value;
      function pointTo(row){
        row.message.tabIndex=-1;
        row.message.focus({preventScroll:true});
        const line=row.message.parentElement;
        line.scrollIntoView({block:'center',behavior:'instant'});
        const low=footer.getBoundingClientRect().top-12;
        const high=head.getBoundingClientRect().bottom+12;
        const rect=line.getBoundingClientRect();
        const delta=rect.bottom>low?rect.bottom-low:Math.min(0,rect.top-high);
        if(delta)dialog.scrollBy({top:delta,behavior:'instant'});
      }
      function showFailures(failed){
        body.append(receipts);
        status.textContent='Đã giao '+rows.filter(row=>row.done).length+'/'+rows.length+'. Chưa giao được ';
        for(const row of failed){
          const target=button(destination(row),()=>pointTo(row));
          status.append(target);
        }
        status.append('. Kiểm tra dòng lỗi trước khi thử lại.');
        pointTo(failed[0]);
      }
      function schedulePoll(){
        clearTimeout(scheduleTimer);
        if(!dialog.open||document.hidden||busy||unconfirmed())return;
        const due=rows.filter(row=>pendingRow(row)&&row.classes.value&&!row.loading&&Number.isFinite(row.nextCheckAt));
        if(!due.length)return;
        const delay=Math.max(50,Math.min(...due.map(row=>row.nextCheckAt))-Date.now());
        scheduleTimer=setTimeout(()=>{
          if(document.hidden||!dialog.open||busy||unconfirmed())return;
          for(const row of due)if(row.nextCheckAt<=Date.now())void row.refresh(row.sessions.value,true);
          schedulePoll();
        },delay);
      }
      function resumeSchedule(){
        if(!dialog.open||document.hidden||busy||unconfirmed())return;
        for(const row of rows)if(row.classes.value&&!row.loading&&pendingRow(row))void row.refresh(row.sessions.value,true);
        schedulePoll();
      }
      const isMakeup=row=>row.sessions.selectedOptions[0]?.dataset.makeup==="yes";
      const canSend=row=>Boolean(row.classes.value&&row.sessions.value&&!row.loading&&!row.sessions.disabled&&!row.sessions.selectedOptions[0]?.disabled&&(!isMakeup(row)||row.reason.value.trim()));
      function syncTargets(){
        const positions=new Map();
        for(const [i,row] of rows.entries()){
          const {classes,sessions,remove}=row;
          classes.setAttribute('aria-label','Chọn lớp nhận bài '+(i+1));
          sessions.setAttribute('aria-label','Chọn buổi học '+(i+1));
          remove.setAttribute('aria-label','Bỏ dòng '+(i+1));
          remove.hidden=rows.length===1||row.done;
          remove.disabled=busy||uncertain()||row.done||answerBlocked||sourceUnavailable;
          if(classes.value&&sessions.value){
            const key=classes.value+':'+sessions.value;
            if(!positions.has(key))positions.set(key,[]);
            positions.get(key).push(i+1);
          }
        }
        let conflict=false;
        for(const row of rows){
          const group=positions.get(row.classes.value+':'+row.sessions.value);
          const duplicate=group?.length>1&&pendingRow(row);
          const note=duplicate?'Trùng lớp và buổi ở dòng '+group.join(', ')+'. Đổi buổi hoặc bỏ dòng.':'';
          if(row.warning.textContent!==note)row.warning.textContent=note;
          if(duplicate){conflict=true;row.sessions.setAttribute('aria-invalid','true');}
          else if(row.duplicate)row.sessions.removeAttribute('aria-invalid');
          row.duplicate=duplicate;
        }
        return conflict;
      }
      function removeTarget(row){
        const index=rows.indexOf(row);
        if(index<0||rows.length===1||row.done||busy||uncertain()||answerBlocked||sourceUnavailable)return;
        row.generation++;
        rows.splice(index,1);
        row.element.remove();
        const failed=rows.filter(item=>!item.done&&item.failed);
        syncSubmit();schedulePoll();
        if(failed.length){showFailures(failed);return;}
        const complete=rows.every(item=>item.done);
        status.classList.remove('error','success');
        status.textContent='Đã bỏ dòng '+(index+1)+'. '+(complete?'Đã giao '+rows.length+' lớp.':'Còn '+rows.length+' dòng.');
        if(complete){back.before(receipts);status.classList.add('success');back.focus();return;}
        const next=rows.slice(index).find(item=>!item.done)||rows.findLast(item=>!item.done);
        next.classes.focus();
      }
      function syncSubmit(){
        const active=rows.filter(pendingRow),conflict=syncTargets();
        if(uncertain()){
          for(const row of rows){
            row.single.hidden=!pendingRow(row);
            row.single.disabled=busy||!reviewReady||sourceUnavailable||answerBlocked||!canSend(row)||!independent(row)||row.duplicate;
          }
        }
        submit.disabled=conflict||!reviewReady||uncertain()||sourceUnavailable||answerBlocked||busy||!active.length||active.some(row=>!canSend(row));
        submit.hidden=uncertain()&&active.length>0;
        submit.textContent=unconfirmed()?'Chờ đối soát':busy?'Đang giao…':!active.length?'Đã giao':
          active.every(row=>row.failed)?'Thử lại '+active.length+' lớp':'Giao bài';
      }
      function getAvailability(classId,fresh){
        const key=classId+(fresh?'#fresh':'');
        if(!reads.has(key)){
          const task=request('/teacher/assignment-sessions?classId='+encodeURIComponent(classId)+'&source=portal'+(fresh?'&refresh=1':''),{timeoutMs:20000})
            .finally(()=>reads.delete(key));
          reads.set(key,task);
        }
        return reads.get(key);
      }
      function fillClassChoices(select,preferred){
        const available=getClasses();
        const ordered=available.map(item=>({item,icNumber:icClassNumber(item.class_name)}))
          .sort((a,b)=>b.icNumber-a.icNumber);
        select.replaceChildren(new Option('Chọn lớp',''));
        for(const {item} of ordered){
          const option=new Option(item.class_name+(item.student_count!=null?' · '+item.student_count+' học viên':''),String(item.class_id));
          option.dataset.className=item.class_name;
          select.append(option);
        }
        select.disabled=!available.length;
        select.value=available.some(item=>String(item.class_id)===preferred)?preferred:'';
        classNotice.textContent=available.length?'':getClassStatus()==='unavailable'
          ?'Chưa tải được trạng thái lớp từ ERP. Hãy làm mới Progress Log và thử lại.'
          :'Bạn chưa có lớp đang học được phép giao bài.';
        add.hidden=!available.length;
      }
      async function addTarget(preferred=getPreferredClass()){
        if(rows.length&&!status.classList.contains('error')&&!status.classList.contains('success'))status.textContent='';
        if(rows.length&&rows.every(row=>row.done)&&status.classList.contains('success')){
          status.firstChild.textContent='Các lượt giao đã xác nhận.';
        }
        const row=node('div','','thuy-assignment-target'),classLabel=node('label','Chọn lớp'),sessionLabel=node('label','Chọn buổi học'),classes=node('select'),sessions=node('select'),message=node('small');
        const controls=node('div','','thuy-assignment-schedule'),availabilityNote=node('small');availabilityNote.setAttribute('role','status');
        const retry=button('Xác minh lại ngay',()=>void readPlan(sessions.value,false,true));
        const single=button('Giao riêng lớp này',()=>void assign(state));single.hidden=true;
        const remove=button('Bỏ dòng',()=>removeTarget(state)),warning=node('small');
        warning.setAttribute('role','status');
        retry.hidden=true;controls.append(availabilityNote,retry,remove,warning,single);
        classes.setAttribute('aria-label','Chọn lớp nhận bài '+(rows.length+1));sessions.setAttribute('aria-label','Chọn buổi học '+(rows.length+1));
        fillClassChoices(classes,String(preferred||''));
        classLabel.append(classes);sessionLabel.append(sessions);row.append(classLabel,sessionLabel,controls,message);targets.append(row);
        const reasonLabel=node("label","Lý do giao bù · Bắt buộc"),reason=node("textarea");
        reason.maxLength=300;reason.rows=2;reason.style.cssText="width:100%;box-sizing:border-box;font:inherit;scroll-margin-block:6rem";
        reasonLabel.style.gridColumn="1 / -1";reasonLabel.hidden=true;reasonLabel.style.display="none";
        const help=node("small","Học viên có 24 giờ để nộp từ lúc giao. Giữ nguyên chuyên cần và điểm danh Portal.");
        reasonLabel.append(reason,help);row.append(reasonLabel);
        reason.addEventListener("input",()=>{reason.removeAttribute("aria-invalid");resetFailure();syncSubmit();});
        function updateReason(){
          const slot=state.portalTargets.get(sessions.value);
          const key=isMakeup(state)?classes.value+":"+slot?.id+":"+slot?.startsAt:"";
          if(key&&key!==state.reasonKey)reason.value="";
          if(!key&&state.reasonKey)state.savedReason={key:state.reasonKey,text:reason.value};
          if(key&&state.savedReason?.key===key&&state.reasonKey!==key){
            reason.value=state.savedReason.text;state.savedReason=null;
          }
          state.reasonKey=key;reasonLabel.hidden=!key;reasonLabel.style.display=key?"":"none";reason.required=Boolean(key);
        }
        const state={classes,sessions,message,retry,remove,warning,single,reason,reasonKey:"",element:row,portalTargets:new Map(),generation:0,done:false,loading:false,refresh:readPlan,
          nextCheckAt:Infinity,renderKey:null,rosterRevision:null,rosterCount:null};rows.push(state);
        async function readPlan(preferredSession='',background=false,fresh=false){
          const generation=++state.generation,classId=classes.value;
          const current=()=>run===lifecycle&&rows.includes(state)&&state.generation===generation&&classes.value===classId&&pendingRow(state)&&(!background||dialog.open);
          const prior=state.portalTargets.get(preferredSession);
          const previousRevision=state.rosterRevision,previousCount=state.rosterCount;
          if(!preferredSession&&!background){state.rosterRevision=null;state.rosterCount=null;}
          state.nextCheckAt=Infinity;
          if(!background){
            if(!prior)state.portalTargets.clear();state.renderKey=null;state.loading=Boolean(classId);
            if(!prior)sessions.replaceChildren(new Option(classId?'Đang đọc lịch…':'Chọn lớp trước',''));
            sessions.disabled=true;
            availabilityNote.textContent=classId?'Đang xác minh lịch và người nhận trên Portal…':'';retry.hidden=true;syncSubmit();
          }
          if(!classId)return;
          try{
            const {availability}=await getAvailability(classId,fresh);
            if(!current())return;
            if(String(availability?.classId)!==classId||!Array.isArray(availability.sessions))throw Error('Lịch trả về chưa khớp lớp.');
            state.nextCheckAt=Date.now()+(Number.isFinite(availability.scheduleRefreshInMs)?availability.scheduleRefreshInMs:30000);
            if(busy&&background)return;
            const renderKey=JSON.stringify([availability.scheduleStatus,availability.scheduleStale,availability.rosterStatus,availability.rosterSourceStatus,availability.rosterRevision,availability.rosterCount,availability.sessions]);
            if(state.renderKey===renderKey)return;
            state.renderKey=renderKey;
            const currentSelection=background?sessions.value:preferredSession;
            const currentTarget=background?state.portalTargets.get(currentSelection):prior;
            const rosterChanged=Boolean(currentSelection&&previousRevision&&availability.rosterRevision&&previousRevision!==availability.rosterRevision);
            state.rosterRevision=availability.rosterRevision||null;state.rosterCount=availability.rosterCount??null;
            state.portalTargets.clear();
            const options=availability.sessions.map(slot=>{
              const time=slot.portalTarget?.startsAt?.slice(11,16);
              const option=new Option('Buổi '+slot.sessionNumber+displayDate(slot.date)+(time?' · '+time:''),String(slot.sessionNumber));
              if(slot.makeup){option.dataset.makeup="yes";option.textContent="Giao bù buổi trước · "+option.textContent;}
              option.disabled=availability.scheduleStatus==='unavailable'||availability.scheduleStale===true||slot.status!=='available'||!slot.portalTarget?.id||availability.rosterStatus!=='verified';
              if(slot.portalTarget?.id)state.portalTargets.set(option.value,slot.portalTarget);
              return option;
            });
            const selectable=options.some(option=>!option.disabled);
            const notes=[scheduleLabels[availability.scheduleStatus],rosterSourceLabels[availability.rosterSourceStatus]||rosterLabels[availability.rosterStatus]];
            if(rosterChanged&&previousCount===state.rosterCount)notes.push('Người nhận đã thay đổi dù sĩ số giữ nguyên. Kiểm tra danh sách lớp và chọn lại buổi để xác nhận.');
            else if(rosterChanged)notes.push(`Danh sách đã đổi (${previousCount} → ${state.rosterCount} học viên). Hãy chọn lại buổi để xác nhận.`);
            else if(availability.rosterCheckedAt&&availability.rosterStatus==='verified'){
              const time=new Date(availability.rosterCheckedAt).toLocaleTimeString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh',hour:'2-digit',minute:'2-digit'});
              notes.push(`Danh sách ${state.rosterCount} học viên đã xác minh lúc ${time}.`);
            }
            if(!selectable&&!notes.some(Boolean))notes.push('Lớp hiện không còn buổi đủ điều kiện giao.');
            if(['unavailable','empty'].includes(availability.scheduleStatus)){
              notes.push('Kiểm tra lịch trên Portal hoặc đổi lớp.');
            }
            if(availability.rosterStatus!=="verified"&&availability.rosterCheckedAt){
              const checked=new Date(availability.rosterCheckedAt);
              if(Number.isFinite(+checked))notes.push("Xác minh gần nhất lúc "+checked.toLocaleString("vi-VN",{timeZone:"Asia/Ho_Chi_Minh"})+".");
            }
            availabilityNote.textContent=notes.filter(Boolean).join(' ');
            const emptyLabel=availability.scheduleStatus==='ready'?'Không còn buổi để giao':'Chưa có buổi chọn được';
            sessions.replaceChildren(new Option(options.length?'Chọn buổi học':emptyLabel,''),...options);
            sessions.disabled=sessions.options.length<=1;
            const selection=currentTarget?[...state.portalTargets].find(([,target])=>currentTarget.id===target.id&&currentTarget.startsAt===target.startsAt)?.[0]:currentSelection;
            if(!rosterChanged&&state.portalTargets.has(selection))sessions.value=selection;
            updateReason();
            retry.hidden=selectable&&!rosterChanged&&availability.rosterStatus==="verified";
          }catch(error){
            if(!current())return;
            state.nextCheckAt=Date.now()+30000;
            if(busy&&background)return;
            state.renderKey=null;
            if(!prior&&(!background||sessions.options.length<=1)){
              state.portalTargets.clear();sessions.replaceChildren(new Option('Chưa đọc được lịch',''));
            }
            sessions.disabled=true;
            availabilityNote.textContent=['READ_ABORTED','READ_TIMEOUT'].includes(error.code)?'Đọc lịch quá lâu. Hãy thử lại.':error.message;retry.hidden=error.status===403;
          }finally{
            if(current()){state.loading=false;syncSubmit();schedulePoll();}
          }
        }
        function resetFailure(){
          if(!state.failed&&!message.textContent)return;
          state.failed=false;message.textContent='';if(!uncertain())status.textContent='';
          classes.removeAttribute('aria-invalid');sessions.removeAttribute('aria-invalid');
        }
        classes.addEventListener('change',()=>{reason.value="";reason.required=false;reasonLabel.hidden=true;reasonLabel.style.display="none";state.reasonKey="";state.savedReason=null;resetFailure();void readPlan();});
        sessions.addEventListener('change',()=>{updateReason();resetFailure();syncSubmit();});
        await readPlan(String(entry.sessionNumber||''));
      }
      function addReceipt(row,delivery){
        const destination=row.classes.selectedOptions[0].dataset.className+' · '+row.sessions.selectedOptions[0].textContent;
        const receipt=node('div','','thuy-delivery-row'),info=node('div','','thuy-delivery-destination');
        info.append(node('b',destination),node('small',row.message.textContent));
        const feedback=node('small','','thuy-delivery-copy-status');feedback.setAttribute('role','status');
        const link=studentAssignmentLink(delivery.publicToken);
        const copy=button(COPY_STUDENT_LINK_LABEL,async()=>{
          try{
            await navigator.clipboard.writeText(link);
            feedback.textContent='Đã sao chép link';
          }catch{
            const manual=node('a','Mở link để sao chép');manual.href=link;manual.target='_blank';manual.rel='noopener noreferrer';
            feedback.replaceChildren(manual);
          }
        });
        copy.setAttribute('aria-label',COPY_STUDENT_LINK_LABEL+' · '+destination);
        decorateCopyStudentLinkButton(copy);
        receipt.append(info,copy,feedback);receipts.append(receipt);
      }
      function independent(row){
        return row.refusedClass===row.classes.value&&rows.every(other=>!other.unknown||other.unknown.classId!==row.classes.value);
      }
      async function assign(singleRow){
        if(!reviewReady||busy||answerBlocked||unconfirmed()||sourceUnavailable)return;
        if(syncTargets()&&(!singleRow||singleRow.duplicate))return;
        if(uncertain()&&(!singleRow||!rows.includes(singleRow)||!pendingRow(singleRow)||!independent(singleRow)))return;
        const active=uncertain()?[singleRow]:rows.filter(pendingRow),choices=active.map(row=>({classId:row.classes.value,
          sessionNumber:Number(row.sessions.value),portalTarget:row.portalTargets.get(row.sessions.value),
          ...(isMakeup(row)?{makeupReason:row.reason.value.trim()}:{}),
          ...(row.rosterRevision?{rosterRevision:row.rosterRevision}:{})}));
        if(!choices.length)return;
        status.className='notice';
        for(const row of active){row.classes.removeAttribute('aria-invalid');row.sessions.removeAttribute('aria-invalid');}
        const missing=active.find(row=>!canSend(row));
        if(missing&&isMakeup(missing)&&!missing.reason.value.trim()){missing.message.textContent="Nhập lý do giao bù tại dòng này.";missing.reason.setAttribute("aria-invalid","true");missing.reason.focus();return;}
        if(missing){const control=missing.classes.value?missing.sessions:missing.classes;control.setAttribute('aria-invalid','true');missing.message.textContent='Chọn đủ lớp và buổi học.';status.textContent='Chọn đủ lớp và buổi học cho từng dòng.';control.focus();return;}
        busy=true;submit.disabled=add.disabled=close.disabled=back.disabled=true;
        for(const row of rows){row.classes.disabled=true;row.sessions.disabled=true;row.retry.disabled=true;row.reason.disabled=true;}
        syncSubmit();dialog.setAttribute('aria-busy','true');
        let transportFailure=false;
        status.textContent='Đang giao và đối chiếu từng lớp…';
        try{
          // Nút Giao bài xác nhận đúng bản nháp và các đích đang hiển thị.
          const reply=ownDraft
            ?await request('/teacher/form-drafts/'+entry.id+'/assign-to-classes',{method:'POST',body:{operationId,targets:choices,...(confirmedHash?{confirmedHash}:{}),
              expectedRevision:entry.detail.revision,expectedHash:entry.detail.contentHash,confirmedAnswers:true}})
            :await request('/teacher/form-publications/'+entry.publication.id+'/assign',{method:'POST',body:{operationId,targets:choices,...(confirmedHash?{confirmedHash}:{}),origin:{source:entry.draft?'draft':'library',id:entry.id}}});
          if(run!==lifecycle)return;
          if(ownDraft&&(reply.sourceRevision!==entry.detail.revision||reply.sourceHash!==entry.detail.contentHash))
            throw Error('Kết quả giao chưa khớp phiên bản bài đã xác nhận.');
          if(reply.operationId!=null&&reply.operationId!==operationId)throw Error('Sai mã thao tác.');
          const matched=outcomes(choices,reply.delivery?.results,ownDraft?null:entry.publication.formVersionId,studentAssignmentLink);
          let answerIssue;
          for(const [index,expected]of choices.entries()){
            const row=active[index],result=matched[index];
            if(!result){row.unknown=expected;continue;}
            if(result.ok){row.done=true;row.retry.hidden=true;row.message.textContent='Đã giao · '+result.delivery.rosterCount+' học viên';addReceipt(row,result.delivery);onAssigned({...result.delivery,title:entry.title});}
            else {
              row.failed=true;row.refusedClass=expected.classId;
              row.message.textContent=result.message||'Chưa giao được. Thử lại đích này.';
              if(ownDraft&&Array.isArray(result.issues)){
                answerIssue??=result.issues.find(issue=>['answer','importReview'].includes(issue.field)&&
                  entry.definition.blocks.some(block=>block.items.some(item=>item.itemVersionId===issue.itemVersionId)));
              }
              if(['LIBRARY_SOURCE_STALE','CATALOG_ARCHIVED'].includes(result.error))sourceUnavailable=true;
              if(refreshErrors.has(result.error)){
                const selectAgain=['MAKEUP_EXPIRED','MAKEUP_NOT_ALLOWED','ERP_SESSION_NOT_CONFIRMED','ERP_SESSION_REVIEW_REQUIRED','ASSIGNMENT_SESSION_CONFLICT'].includes(result.error);
                void row.refresh(selectAgain?'':row.sessions.value,false,true);
              }
            }
          }
          if(rows.every(row=>row.done))back.before(receipts);
          status.textContent=rows.every(row=>row.done)?'Đã giao và đối chiếu tất cả các lớp.':sourceUnavailable
            ?'Hãy quay lại Kho chung và mở bài hiện hành cho các đích còn lại. Biên nhận của các đích đã giao vẫn ở bên dưới.'
            :'Một số đích chưa giao được. Các lớp đã giao được giữ nguyên. Bấm Giao bài để thử lại đích còn lại.';
          status.classList.add(rows.every(row=>row.done)?'success':'error');
          if(!uncertain()&&!answerIssue&&!sourceUnavailable&&active.some(row=>pendingRow(row))){
            showFailures(active.filter(row=>pendingRow(row)));
          }
          if(answerIssue){
            answerBlocked=true;
            const block=entry.definition.blocks.find(block=>block.items.some(item=>item.itemVersionId===answerIssue.itemVersionId));
            const item=block.items.find(item=>item.itemVersionId===answerIssue.itemVersionId);
            status.textContent='Đã lưu nháp. Chưa giao vì còn đáp án cần kiểm tra.';
            status.append(' ',button(reviewJumpLabel({item,block}),async()=>{
              dialog.close();
              await onAnswerIssue(entry,{...answerIssue,revision:entry.detail.revision,contentHash:entry.detail.contentHash});
            }));
          }
          if(sourceUnavailable)void onSourceUnavailable();
        }catch(error){
          if(run!==lifecycle)return;
          status.textContent='Chưa xác nhận kết quả. Không giao lại. '+(error?.message||'Kiểm tra Phiếu đã giao.');
          status.classList.add('error');
          for(const [index,row] of active.entries())if(!row.done){row.unknown=choices[index];transportFailure=true;}
        }finally{
          busy=false;dialog.setAttribute('aria-busy','false');add.disabled=uncertain();close.disabled=back.disabled=false;
          for(const row of rows){
            row.classes.disabled=uncertain()||row.done;
            row.sessions.disabled=!pendingRow(row)||row.loading||row.sessions.options.length<=1;
            row.retry.disabled=!pendingRow(row);
            row.reason.disabled=!pendingRow(row);
          }
          if(uncertain())showUncertain(transportFailure);
          syncSubmit();schedulePoll();
        }
      }
      function showUncertain(transportFailure){
          inspection.replaceChildren();body.append(inspection,receipts);
          const active=rows.filter(row=>row.unknown);
          for(const row of active){
            row.message.textContent='Chưa rõ kết quả · Không giao lại. Kiểm tra trong Phiếu đã giao.';
            row.retry.hidden=true;
          }
          if(!answerBlocked&&!sourceUnavailable&&!transportFailure)status.replaceChildren();else status.append(' ');
          status.className='notice error';
          const delivered=rows.filter(row=>row.done).length;
          if(delivered)status.append(button('Biên nhận ('+delivered+')',()=>{
            receipts.tabIndex=-1;receipts.focus({preventScroll:true});
            receipts.scrollIntoView({block:'start',behavior:'instant'});
          }),' ');
          let nextLocked=0;
          const locked=button('',()=>{
            pointTo(active[nextLocked]);
            nextLocked=(nextLocked+1)%active.length;
            labelLocked();
          });
          function labelLocked(){
            locked.textContent='Chưa rõ · '+active[nextLocked].classes.selectedOptions[0].dataset.className+
              (active.length>1?' ('+(nextLocked+1)+'/'+active.length+')':'');
          }
          labelLocked();status.append(locked);
          const ready=rows.filter(row=>pendingRow(row)&&independent(row));
          if(ready.length&&!answerBlocked&&!sourceUnavailable)status.append(' Chọn buổi cho lớp chưa giao.');
          for(const row of rows.filter(pendingRow))if(!independent(row))row.message.textContent='Lớp còn kết quả chưa rõ. Đối chiếu trước khi giao.';
          pointTo(ready[0]||active[0]);
          if(readDelivered){
            // A matching class and session is evidence for inspection, never a receipt for this operation.
            const note=node('span',''),check=button('Đọc lại phiếu đã giao',inspect);
            let missing=[],next=0;
            const jump=button('Xem lớp',()=>{
              if(!missing.length)return;
              pointTo(missing[next]);
              next=(next+1)%missing.length;
              labelJump();
            });
            function labelJump(){
              jump.hidden=!missing.length;
              if(missing.length)jump.textContent='Xem '+destination(missing[next])+(missing.length>1?' ('+(next+1)+'/'+missing.length+')':'');
            }
            inspection.append(note,' ',jump,' ',check);
            async function inspect(){
              if(check.disabled||run!==lifecycle)return;
              check.disabled=true;
              missing=[];next=0;labelJump();
              for(const row of active)if(row.unknown)row.message.textContent='Chưa xác nhận kết quả. Không giao lại.';
              note.textContent='Đang đối soát…';
              try{
                const records=await readDelivered();
                if(run!==lifecycle||!inspection.contains(note)||busy)return;
                for(const row of active){
                  if(!row.unknown)continue;
                  const target=row.unknown;
                  const same=records.filter(a=>String(a.class_id)===String(target.classId)&&Number(a.session_number)===target.sessionNumber);
                  if(!same.length)missing.push(row);
                  row.message.textContent=same.length
                    ? 'Chưa rõ lần này. Không giao lại. Cùng lớp và buổi: '+same.length+' phiếu · '+same[0].title+(same.length>1?'…':'')
                    : 'Chưa thấy phiếu trong danh sách hiện tại. Không giao lại.';
                }
                labelJump();
                note.textContent='Chưa xác nhận lần giao này. '+(missing.length?'Chưa thấy phiếu ở '+missing.length+' dòng. ':'')+'Đối chiếu trong “Phiếu đã giao”.';
              }catch{
                if(run===lifecycle)note.textContent='Chưa đọc được phiếu đã giao. Hãy thử đọc lại, không giao lại.';
              }finally{check.disabled=false;}
            }
            void inspect();
          }
        }
      dialog.addEventListener('cancel',event=>{if(busy)event.preventDefault();});
      dialog.addEventListener('close',()=>{if(dialog.open)return;clearTimeout(scheduleTimer);
        cancelAnimationFrame(reasonFrame);
        window.removeEventListener('resize',revealFocusedReason);
        window.visualViewport?.removeEventListener('resize',revealFocusedReason);
        document.removeEventListener('visibilitychange',resumeSchedule);window.removeEventListener('focus',resumeSchedule);
        dialog.remove();if(opener?.isConnected)opener.focus({preventScroll:true});});
      view={dialog,show(){if(dialog.open)return;opener=document.activeElement;document.body.append(dialog);dialog.showModal();void checkAi();
        window.addEventListener('resize',revealFocusedReason);
        window.visualViewport?.addEventListener('resize',revealFocusedReason);
        document.addEventListener('visibilitychange',resumeSchedule);window.addEventListener('focus',resumeSchedule);schedulePoll();},
        refresh(){if(!busy&&!uncertain())for(const row of rows)if(pendingRow(row)){
          const previous=row.classes.value;
          fillClassChoices(row.classes,previous);
          void row.refresh(row.classes.value===previous?row.sessions.value:'');
        }}};
      pending.set(viewKey,view);void addTarget();
    }
    view.show();
  },clear(){lifecycle++;for(const view of pending.values()){view.dialog.close();view.dialog.remove();}pending.clear();}};
}
