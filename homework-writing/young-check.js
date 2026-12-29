const labels={introduction:'Mở bài',body1:'Thân bài 1',body2:'Thân bài 2',conclusion:'Kết bài'};
const fields=['essay','essay-body1','essay-body2','essay-conclusion'];
export function mountCheck(m,{api,saveDraft,locateRevision,current,busy}){
  const host=document.querySelector('#young-check');
  if(!host)return;
  const law=m.id.includes('lesson15-');
  const by=id=>document.getElementById(id);
  const active=()=>current()&&host.isConnected;
  const submit=by('submit');
  submit.disabled=true;
  host.innerHTML=`
    <h3 id="young-title">Tự kiểm trước khi nộp</h3>
    <p id="young-guide">Viết xong rồi? Nhấn <b>Tự kiểm bài ngay</b> để nhận góp ý.</p>
    <p role="status" id="young-status"></p>
    <div class="actions">
      <button type="button" id="young-show" hidden>Xem kết quả</button>
      <button id="young-missing" type="button" hidden></button>
      <button id="young-retry" type="button" hidden>Đọc lại trạng thái · Không dùng lượt</button>
      <button id="young-start" type="button" aria-describedby="young-count young-limit">Tự kiểm bài ngay</button>
    </div>
    <p id="young-count"></p>
    <div id="young-rules">
      <p><b>Sau khi tự kiểm cả bài</b></p>
      <ul>
        <li><b>Đạt 7/7</b> — Xem hết kết quả rồi nộp ngay.</li>
        <li><b>Chưa đạt 7/7</b> — Xem hết góp ý, sửa bài và lưu lại trước khi nộp.</li>
      </ul>
    </div>
    <p id="young-limit">Cần ít nhất 1 lượt kiểm cả 4 đoạn. Kiểm một phần cũng tính 1 lượt.</p>
    <div id="young-results" tabindex="-1"></div><p id="young-read"></p>`;
  const hint=submit.closest('.editor-bottom')?.querySelector('.save-hint');
  const start=by('young-start'),show=by('young-show'),status=by('young-status'),panel=by('young-results'),read=by('young-read');
  const jump=by('young-missing'),retry=by('young-retry');
  const returnTo=document.createElement('button');
  returnTo.type='button';
  returnTo.className='quiet';
  returnTo.textContent='Quay lại góp ý';
  function moveTo(field,quote,source){
    returnTo.remove();
    if(source){
      field.after(returnTo);
      returnTo.onclick=()=>{
        const target=source.isConnected?source:panel;
        const context=target.closest('details');
        if(context)context.open=true;
        target.focus({preventScroll:true});
        target.scrollIntoView({block:'center'});
        returnTo.remove();
      };
    }
    locateRevision(field,quote,{onlyTarget:true});
  }
  jump.onclick=()=>{
    const index=missing();
    if(index>=0)moveTo(by(fields[index]),'');
  };
  retry.onclick=()=>{requested=false;void run();};
  const call=(action,data={})=>api('/student/assignments/'+encodeURIComponent(m.id)+'/self-check/'+action,{revision:m.baseRevision,...data},'POST');
  let state,working=false,observer,rendered='',timer,requested=false,problem='',version=0;
  const missing=()=>fields.findIndex(id=>!by(id).value.trim());
  const saved=()=>m.text===m.lastSavedText&&!m.pendingSave&&!m.conflict;
  const tip=()=>{
    if(problem)return problem;
    if(!state)return 'Đang lấy số lượt còn lại…';
    if(state.pending)return 'Đang tự kiểm bản vừa lưu. Em vẫn có thể viết tiếp.';
    if(working)return 'Đang đồng bộ…';
    if(state.revision!==m.baseRevision)return 'Bản nháp đã thay đổi. Em cập nhật trạng thái nhé.';
    if(!saved())return 'Hãy lưu thay đổi để kiểm tra điều kiện nộp.';
    if(missing()>=0)return 'Em còn thiếu '+Object.values(labels)[missing()]+'. '+(state.remaining===1&&!state.current?'Dành lượt cuối cho bài đủ bốn phần.':'');
    if(!state.current)return 'Nhấn “Tự kiểm bài ngay” để kiểm cả bài.';
    if(state.ready)return 'Đã đủ điều kiện. Em có thể nộp bài.';
    if(!state.results.find(r=>r.id===state.current)?.seen)return 'Em hãy xem đủ các nhận xét của lần kiểm toàn bài mới nhất.';
    return (state.remaining?'':'Đã dùng 3/3 lượt. ')+'Em hãy sửa nội dung sau khi xem góp ý rồi lưu để nộp. Không cần Tự kiểm lại.';
  };
  function refresh(){
    if(!active())return;
    const pending=working||state?.pending;
    submit.disabled=!!(busy()||problem||pending||!state?.ready||state.revision!==m.baseRevision||!saved()||missing()>=0);
    const index=missing();
    jump.hidden=index<0;
    if(index>=0)jump.textContent='Đến '+Object.values(labels)[index];
    retry.hidden=!problem&&(!state||state.revision===m.baseRevision);
    retry.disabled=working;
    start.disabled=!!(!state||problem||state.revision!==m.baseRevision||pending||state?.remaining===0||!m.text.trim()||state?.remaining===1&&!state.current&&missing()>=0);
    // Mirror the existing controls. Only refresh() above decides availability.
    const first=!state?.current;
    const checking=!!state&&first&&!pending&&retry.hidden;
    const failed=state?.failed&&!pending&&retry.hidden;
    const message=tip();
    const seen=state?.results.find(r=>r.id===state.current)?.seen;
    const heading=!submit.disabled?'Bài đã sẵn sàng để nộp'
      :checking?'Em cần tự kiểm bài trước khi nộp':'Tự kiểm trước khi nộp';
    by('young-title').textContent=heading;
    by('young-guide').hidden=!checking||failed||index>=0;
    by('young-rules').hidden=!first;
    by('young-limit').hidden=!first;
    by('young-count').textContent=state?'Còn '+state.remaining+'/3 lượt tự kiểm':'';
    start.textContent=first?'Tự kiểm bài ngay':'Tự kiểm lại';
    start.classList.toggle('primary',checking&&index<0&&!start.disabled);
    show.classList.toggle('primary',!!state?.current&&!state.ready&&!seen&&retry.hidden&&!pending);
    panel.classList.toggle('needs-edit',!!seen&&!state.ready&&retry.hidden&&!pending);
    retry.classList.add('primary');
    status.textContent=failed
      ? 'Chưa tự kiểm thành công. Không trừ lượt. '+(!first||start.disabled?message:'Kiểm tra lại nội dung rồi nhấn “'+start.textContent+'”.')+' Nếu vẫn lỗi, báo giáo viên mã '+(law?'TK15.':'TK13.')
      : !submit.disabled||checking&&index<0&&saved()?'':message;
    if(hint)hint.textContent=!submit.disabled?'Đã đủ điều kiện. Nhấn “Nộp bài” để gửi.'
      :!retry.hidden?'Chưa thể nộp. Hãy đọc lại trạng thái tự kiểm.'
      :checking&&index<0&&saved()?'Chưa thể nộp. Em cần tự kiểm cả bài.'
      :state?.current&&saved()&&!pending&&!state.ready&&index<0
        ?seen?'Sửa bài và lưu nháp để mở nút nộp.':'Xem hết góp ý để tiếp tục.'
        :message;
  }
  function render(){
    const rows=[...state.results].reverse().sort((a,b)=>Number(b.id===state.current&&!b.seen)-Number(a.id===state.current&&!a.seen));
    const key=rows.map(r=>r.id+String(r.seen)).join();
    if(rendered===key)return;
    rendered=key;observer?.disconnect();panel.replaceChildren();read.textContent='';
    show.hidden=!rows.length;
    const required=[];
    for(const [i,r] of rows.entries()){
      const box=document.createElement(i?'details':'article');
      panel.append(box);
      const line=(tag,value)=>{const el=document.createElement(tag);el.textContent=value;box.append(el);return el;};
      const clear=r.result.verdict==='all_clear',partial=r.result.coverage==='partial';
      const title=line(i?'summary':'h4','Bản '+r.revision+' · '+(clear?'Đạt 7/7 tiêu chí':partial?'Chỉ nhận xét phần đã viết':'Góp ý toàn bài'));
      if(!i&&r.id===state.current&&!r.seen)required.push(title);
      if(law){
        const criteria={introduction:'Mở bài',topic:'Câu chủ đề',discussion:'Hai quan điểm và lựa chọn',reasoning:'Lập luận',clarity:'Độ rõ nghĩa',objectivity:'Tính khách quan',conclusion:'Kết bài'};
        const summary=document.createElement('details');
        const heading=document.createElement('summary');
        heading.textContent='Xem 7 tiêu chí';
        summary.append(heading);
        for(const [key,label] of Object.entries(criteria)){
          const row=document.createElement('p');
          row.textContent=label+' · '+({pass:'Đạt',revise:'Cần sửa',unknown:'Chưa đủ dữ liệu'}[r.result.checks[key]]);
          summary.append(row);
        }
        box.append(summary);
        if(partial&&!r.result.feedback.length)line('p','Chưa có góp ý cho phần đã viết. Em hoàn thành các phần còn thiếu rồi Tự kiểm cả bài nhé.');
      }
      const items=clear?[r.result.strength]:r.result.feedback;
      for(const f of items){
        const nodes=[line('strong',labels[f.section]),line('blockquote',f.quote),line('p',f.observation)];
        if(f.question)nodes.push(line('p',f.question));
        if(!i&&r.id===state.current&&!r.seen)required.push(...nodes);
        const go=line('button','Về '+labels[f.section]);go.type='button';
        if(r.id===state.current&&!clear&&!partial){
          go.classList.add('edit-section');
          go.textContent='Quay lại sửa bài · '+labels[f.section];
        }
        go.onclick=()=>moveTo(by(fields[Object.keys(labels).indexOf(f.section)]),f.quote,go);
      }
    }
    if(!required.length)return;
    // Keep every part readable even with large text or a short mobile viewport.
    const chunks=[];
    for(const el of required){
      if(!['P','BLOCKQUOTE'].includes(el.tagName))continue;
      const parts=el.textContent.match(/(?:\S+\s*){1,12}/gu)||[];
      if(parts.length<2)continue;
      el.replaceChildren();
      for(const part of parts){
        const span=document.createElement('span');
        span.textContent=part;el.append(span);chunks.push(span);
      }
    }
    const remaining=new Set([...required.filter(el=>!el.children.length),...chunks]),id=state.current;
    read.textContent='Cuộn để xem đủ nội dung nhận xét.';
    const track=()=>{
      if(!active()){clean();return;}
      if(rendered!==key||document.hidden||!document.hasFocus())return;
      for(const el of remaining){
        const screen=window.visualViewport;
        const top=screen?.offsetTop||0,end=top+(screen?.height||innerHeight);
        const boxes=[...el.getClientRects()].filter(b=>b.width&&b.height);
        if(boxes.length&&boxes.every(b=>{
          const x=(b.left+b.right)/2;
          return b.top>=top&&b.bottom<=end&&[b.top+2,b.bottom-2].every(y=>el.contains(document.elementFromPoint(x,y)));
        }))remaining.delete(el);
      }
      if(!remaining.size&&working){setTimeout(track,250);return;}
      if(!remaining.size&&!working){
        clean();read.textContent='';
        void run('seen',{id,items:rows[0].result.feedback.length?rows[0].result.feedback.map((_,i)=>i):[0]});
      }
    };
    observer=new IntersectionObserver(track,{threshold:[0,0.5,1]});
    required.forEach(el=>observer.observe(el));
    const monitored=observer;
    const clean=()=>{document.removeEventListener('scroll',track,true);window.removeEventListener('resize',track);window.removeEventListener('focus',track);window.removeEventListener('scroll',track);monitored.disconnect();};
    m.stopCheck?.();m.stopCheck=clean;
    document.addEventListener('scroll',track,true);window.addEventListener('resize',track);
    window.addEventListener('focus',track);window.addEventListener('scroll',track,{passive:true});
    requestAnimationFrame(track);
  }
  async function run(action='state',data={}){
    if(!active()||working)return;
    working=true;problem='';refresh();clearTimeout(timer);
    const seq=++version;
    try{
      if(action!=='state'){
        await saveDraft();
        if(!active()||!saved())throw Error('Em lưu lại thay đổi rồi thử lại nhé.');
      }
      const result=await call(action,data);
      if(!active()||version!==seq)return;
      state=result;
      if(result.revision!==m.baseRevision&&saved()&&!result.pending)problem='Có bản lưu mới hơn. Em hãy cập nhật trạng thái.';
      if(state.pending)timer=setTimeout(()=>run(),2200);
      else{
        render();
        if(requested){
          requested=false;
          if(!show.hidden&&(document.activeElement===start||document.activeElement===document.body))show.click();
        }
      }
    }catch(error){
      requested=false;
      problem=(error.message||'Chưa xác nhận được kết quả.')+(law?' Nếu vẫn gặp lỗi, em báo GV mã TK15.':' Nếu vẫn gặp lỗi, em báo GV mã TK13.');
      if(action==='seen')rendered='';
      if(action!=='state'||state?.pending)timer=setTimeout(()=>run(),3500);
    }finally{working=false;refresh();}
  }
  show.onclick=()=>{
    if(show.hidden)return;
    panel.focus({preventScroll:true});
    panel.scrollIntoView({block:'start'});
  };
  start.onclick=()=>{requested=true;void run('start');};
  m.checkChanged=()=>{requested=false;refresh();};
  m.checkSaved=()=>{refresh();if(!working&&!state?.pending)void run();};
  m.checkRefresh=refresh;
  void run();
}
