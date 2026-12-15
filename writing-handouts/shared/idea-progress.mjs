// The server supplies a scoped policy. Never infer an exemption from an empty box.
const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const passed=step=>step?.status==='passed';
const empty=v=>!String(v??'').trim();
const canUseOne=(state,b)=>state.ideaPolicy?.depth?.includes(b);
export const optional=(state,b)=>state.ideaPolicy?.minimum?.[b-1]===1;
export const oneDone=(state,b)=>!!canUseOne(state,b)&&state.oneIdeaBodies?.includes(b)===true;
export function supplementalField(state,key){
  const match=/^body([12])_idea2$/.exec(key);
  if(!match)return false;
  const b=Number(match[1]),p='body'+b+'_';
  return !!canUseOne(state,b)&&passed(state.steps[p+'si1'])&&!oneDone(state,b)&&
    !['pending','passed'].includes(state.steps[p+'si2'].status)&&state.steps[p+'depth']?.status!=='pending'&&
    (!!state.supplementalIdeas?.[b]||empty(state.responses[key]));
}

export function depthChoice(view){
  const b=view.bodyIndex;
  if(!canUseOne(view,b)||!passed(view.steps.si1)||passed(view.steps.si2))return '';
  const done=oneDone(view,b),step=view.depthStep,waiting=step?.status==='pending';
  const draft=['idea','a','x','b'].some(key=>!empty(view.responses[key+'2']));
  const pause='Tạm dừng Check độ sâu. Em có thể tiếp tục làm Ý 2. Các phần đã đạt vẫn được giữ.';
  const explanation=view.depthPaused&&!done&&!waiting?pause:waiting?'Đang kiểm tra độ sâu của Ý 1…':
    step?.status==='technical_error'?'Chưa nhận được kết quả. Em có thể Check lại hoặc làm Ý 2.':
    step?.status==='revision'?esc(step.history?.at(-1)?.feedback)+' Em có thể sửa Ý 1 hoặc làm Ý 2.':
    done?esc(step?.history?.at(-1)?.feedback):
    'Em có thể phát triển thêm ý 2 hoặc hoàn thành thân bài với một ý nếu lập luận đã đủ sâu.';
  const title=done?'Thân bài '+b+' đã đạt với 1 ý':'Ý 1 đã đạt';
  const controls=done?'<button type="button" class="secondary" data-two="'+b+'">Quay lại làm Ý 2</button>':
    waiting||view.steps.si2.status==='pending'?'':'<button type="button" class="primary" data-jump="step-body'+b+'_si2">Tiếp tục làm ý 2</button>'+
    (view.depthPaused?'':'<button type="button" class="secondary" data-depth="'+b+'">Check xem 1 ý đã đủ chưa</button>')+
    (step?.status==='revision'?'<button type="button" class="secondary" data-jump="step-body'+b+'_si1">Sửa Ý 1</button>':'');
  return '<div class="next-idea idea-choice" id="choice-body'+b+'" tabindex="-1"><div role="status"><strong>✓ '+title+'</strong><p>'+explanation+'</p>'+
    (draft&&!done&&!view.depthPaused?'<p>Ý 2 vẫn được giữ trong nháp. Nếu em chọn một ý, Ý 2 sẽ không có trong bản xác nhận.</p>':'')+
    '</div><div class="idea-actions">'+controls+'</div></div>';
}

function fieldTask(s,keys,fallback){
  const k=keys.find(key=>empty(s.responses[key]));
  return k?'field-'+k:'step-'+fallback;
}
function row(body,message,target,label){
  return '<div class="idea-progress-row"><p>'+(body?'<strong>Thân bài '+body+'</strong> · ':'')+esc(message)+'</p>'+
    (target?'<button type="button" class="secondary" data-jump="'+esc(target)+'">'+esc(label||'Đến Thân bài '+body)+'</button>':'')+'</div>';
}
function pending(step){return step?.status==='pending';}
function development(s,b){
  const p='body'+b+'_',steps=s.steps;
  if(!passed(steps[p+'topic']))return row(b,pending(steps[p+'topic'])?'Đang Check Topic sentence…':'Em cần hoàn thiện Topic sentence.',fieldTask(s,[p+'topicSentence'],p+'topic'));
  if(oneDone(s,b))return '';
  for(const i of [1,2]){
    const key=p+'si'+i,step=steps[key];
    if(passed(step))continue;
    if(pending(step))return row(b,'Đang Check Ý '+i+'…','step-'+key);
    if(i===2&&canUseOne(s,b)){
      const d=steps[p+'depth'];
      const note=pending(d)?'Đang kiểm tra độ sâu của Ý 1…':s.depthPaused?'Em cần hoàn thiện Ý 2. Check độ sâu đang tạm dừng.':d?.status==='technical_error'?'Chưa nhận được kết quả Check độ sâu. Em hãy thử lại.':
        d?.status==='revision'?'Ý 1 cần được phân tích sâu hơn. Em có thể sửa Ý 1 hoặc làm Ý 2.':
        'Ý 1 đã đạt. Em cần hoàn thiện Ý 2 hoặc Check xem một ý đã đủ sâu chưa.';
      return row(b,note,'choice-body'+b);
    }
    return row(b,'Em cần hoàn thiện Ý '+i+' và Check cả chuỗi A → X → B.',fieldTask(s,['a','x','b'].map(k=>p+k+i),key));
  }
  return '';
}
function planning(s){
  const rows=[];
  if(pending(s.steps.outline))return [row(0,'Đang Check kế hoạch của hai thân bài…','step-outline','Đến phần chốt ý')];
  if(empty(s.responses.chosenSolution))rows.push(row(0,'Em cần chọn phương án em ủng hộ.','field-chosenSolution','Chọn phương án'));
  for(const b of [1,2]){
    const i=[1,2].find(j=>(j===1||!optional(s,b))&&empty(s.responses['body'+b+'_idea'+j]));
    if(i)rows.push(row(b,'Còn thiếu Ý '+i+'.','field-body'+b+'_idea'+i));
  }
  if(!rows.length)rows.push(row(0,s.steps.outline.status==='revision'?'Em xem góp ý và chỉnh kế hoạch trước khi Check lại.':'Em hãy Check kế hoạch của cả hai thân bài.','step-outline','Đến phần chốt ý'));
  return rows;
}
function outlineTasks(s){
  const rows=[];
  const stance=['lesson3','lesson6'].includes(s.activity);
  if(stance&&empty(s.responses.stance))rows.push(row(0,'Em cần chọn quan điểm của cả bài.','field-stance','Chọn quan điểm'));
  for(const b of [1,2]){
    const p='body'+b+'_',step=s.steps[p+'topic'];
    if(pending(step)){rows.push(row(b,'Đang Check thông điệp và ý…','body'+b));continue;}
    if(passed(step))continue;
    const required=['topicSentence','idea1',...(!optional(s,b)?['idea2']:[])];
    const key=required.find(k=>empty(s.responses[p+k]));
    if(key==='idea2'){
      const info=b===2&&s.activity==='lesson6'?'Thân bài 2 còn thiếu Ý 2. Em hãy bổ sung một ý khác với Ý 1.':'Thân bài '+b+' còn thiếu Ý 2.';
      rows.push(row(0,info,'field-'+p+key,'Đến Ý 2 của Thân bài '+b));
    }else if(key)rows.push(row(b,key==='idea1'?'Còn thiếu Ý 1.':'Còn thiếu thông điệp chung.','field-'+p+key));
    else rows.push(row(b,step.status==='revision'?'Em xem góp ý và Check lại.':'Hãy Check thông điệp và các ý.','body'+b));
  }
  if(!rows.length&&!s.completed){
    const message={order:'Em cần kiểm tra lại thứ tự hai thân bài.',stance:'Em cần đối chiếu hai thân bài với quan điểm đã chọn.',
      coverage:'Em cần bổ sung phần còn thiếu của đề.',fashion_stance:'Lập trường ở Thân bài 2 chưa khớp phần luyện.',
      fashion_stance_unknown:'Em cần chốt rõ đánh giá tích cực hoặc tiêu cực.'}[s.relation];
    if(message)rows.push(row(0,message,'relation','Xem phần đối chiếu'));
  }
  return rows;
}
function guidedTasks(s){
  const b=s.activity==='lesson9'?1:2;
  if(!passed(s.steps.topic)){
    const k=['idea1','idea2','topicSentence'].find(key=>empty(s.responses[key]));
    const note=k==='idea2'&&s.activity==='lesson7'&&s.lesson7IdeaSource?
      'Bài 6 đã hoàn thành. Em bổ sung Ý 2 ngay ở Bài 7 để luyện viết hai chuỗi A → X → B.':
      k?'Còn thiếu '+({topicSentence:'Topic sentence',idea1:'Ý 1',idea2:'Ý 2'})[k]+'.':'Em hãy Check ý và Topic sentence.';
    return [row(b,pending(s.steps.topic)?'Đang Check Topic sentence…':note,k?'field-'+k:'step-topic',
      k==='idea2'?'Đến Ý 2 của Thân bài '+b:'Đến phần chốt ý')];
  }
  for(const i of [1,2])for(const kind of s.workflowMode==='whole-chain-v1'?['si']:['b','a','x']){
    const key=kind+i,step=s.steps[key];
    if(passed(step))continue;
    const part=kind==='si'?'chuỗi A → X → B':({b:'điểm cuối B',a:'điểm đầu A',x:'cầu nối X'})[kind];
    const note=pending(step)?'Đang Check Ý '+i+'…':'Em cần hoàn thiện '+part+' của Ý '+i+'.';
    return [row(b,note,fieldTask(s,kind==='si'?['a','x','b'].map(k=>k+i):[key],key),'Đến Ý '+i+' của Thân bài '+b)];
  }
  return [];
}
export function progressSummary(s,{conflict=false,dirty=false,accessLost=false}={}){
  if(!s.ideaPolicy)return '';
  const plan=passed(s.steps.outline);
  let rows=[];
  if(accessLost)rows=[row(0,'Phiên đã hết hạn. Em mở lại bài từ Docs cá nhân để tiếp tục.')];
  else if(conflict)rows=[row(0,'Bài đã thay đổi ở nơi khác. Em cần đọc bản mới trước khi sang viết.','read-latest','Đọc bản mới')];
  else if(s.outlineOnly)rows=outlineTasks(s);
  else if(s.preparationMode)rows=plan?[1,2].map(b=>development(s,b)).filter(Boolean):planning(s);
  else if(s.ideaPolicy.autoOpen)rows=guidedTasks(s);
  if(!rows.length&&dirty)rows=[row(0,'Đang lưu thay đổi. Em chờ lưu xong để tiếp tục.')];
  if(!rows.length)return '';
  return '<section class="answer-card idea-progress" id="idea-progress" aria-labelledby="idea-progress-title">'+
    '<p class="kicker">'+(plan||passed(s.steps.topic)?'✓ Đã chốt ý · Chưa hoàn thiện lập luận':s.outlineOnly?'Chốt ý':'Dàn ý')+'</p>'+
    '<h3 id="idea-progress-title">Em còn cần làm gì?</h3>'+rows.join('')+'</section>';
}
