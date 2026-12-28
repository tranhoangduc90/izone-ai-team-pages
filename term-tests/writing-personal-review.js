const valid = x => typeof x === "string" && x.trim().length > 0;

export function transition(state, event) {
  const { phase } = state;
  const { type, attempt, receipt, requestId } = event;
  const same = valid(attempt) && attempt === state.attempt;
  const match = same && valid(receipt) && receipt === state.receipt;
  const move = phase => ({ ...state, phase });

  if (phase === "unknown" || phase === "submitting") {
    if (!match) return state;
    if (phase === "submitting" && type === "changed") return { phase: "changed", attempt, receipt: null };
    if (type === "found") return move("confirmed");
    if (phase === "submitting" && (type === "lost" || type === "absent"))
      return move("unknown");
    return state;
  }

  if (type === "close")
    return { phase: "idle", attempt: null, receipt: null };

  if (type === "open" && valid(attempt) && valid(requestId))
    return { phase: "loading", attempt, receipt: null, requestId };

  if (!same) return state;
  if (phase === "loading" && requestId === state.requestId && valid(requestId)) {
    if (type === "preview" && valid(receipt))
      return { phase: "ready", attempt, receipt };
    if (type === "changed")
      return { phase: "changed", attempt, receipt: null };
  }

  if (phase === "ready" && match) {
    if (type === "confirm") return move("submitting");
    if (type === "changed") return { phase: "changed", attempt, receipt: null };
  }
  return state;
}

function id(value) {
  if (typeof value !== "string" || !/^[A-Za-z0-9_-]{1,128}$/.test(value))
    throw new TypeError("Invalid ID");
  return value;
}

export function createPending(storage, family, reviewerKey) {
  if (family !== "k56" && family !== "k67")
    throw new TypeError("Invalid family");
  const prefix = `pending859:${family}:${id(reviewerKey)}:`;
  const key = attempt => prefix + id(attempt);

  function lookup(attempt) {
    const value = storage.getItem(key(attempt));
    return value === null ? null : id(value);
  }

  return {
    remember(attempt, receipt) {
      id(receipt);
      const old = lookup(attempt);
      if (old === receipt) return false;
      if (old !== null) throw new Error("Pending conflict");
      storage.setItem(key(attempt), receipt);
      if (lookup(attempt) !== receipt) throw new Error("Write failed");
      return true;
    },
    lookup,
    clear(attempt, receipt) {
      id(receipt);
      if (lookup(attempt) !== receipt) return false;
      storage.removeItem(key(attempt));
      if (lookup(attempt) !== null) throw new Error("Removal failed");
      return true;
    }
  };
}

export function renderReview(root, doc) {
  const { snapshot: s, items } = doc;
  const make = (tag, name, value) => {
    const el = root.ownerDocument.createElement(tag);
    el.className = "wr-" + name;
    if (value != null) el.textContent = value;
    return el;
  };
  const panel = make("section", "review");
  panel.lang = "vi";
  panel.setAttribute("aria-label", "Rà soát bài viết");
  const line = (name, value) => {
    const p = make("p", name, value);
    p.style.whiteSpace = "pre-wrap";
    p.style.overflowWrap = "anywhere";
    return p;
  };
  const show = x => x ?? "Chưa có";
  panel.append(
    make("h2", "title", "Rà điểm Writing trước khi công bố"),
    line("ids", `Mã lớp: ${show(s.class)} · Mã học viên: ${show(s.student)}`),
    line("writing", `Điểm Writing đề xuất: ${show(s.writing)}`)
  );
  const held = Object.keys(s.tasks).filter(k => s.tasks[k].held);
  if (!held.length) panel.append(line("hold", "Không có bài bị giữ lại."));
  for (const k of held) {
    panel.append(line("hold", `Task ${k} dưới ${k === '1' ? 75 : 125} từ và có điểm Task hoặc tiêu chí từ 6,0. Hãy đối chiếu dẫn chứng trước khi xác nhận.`));
  }
  for (const i of items) {
    const task = make("section", "task");
    task.append(
      make("h3", "number", `Task ${i.task}`),
      line("summary", `Số từ: ${show(i.words)} · Điểm đề xuất: ${show(i.score)}`)
    );
    for (const c of i.criteria) {
      task.append(
        make("h4", "criterion", `${c.code}: ${show(c.bandScore)}`),
        line("feedback", c.feedback || "Chưa có nhận xét")
      );
    }
    task.append(
      make("h4", "label", "Đề bài"),
      line("prompt", show(i.prompt)),
      make("h4", "label", "Bài viết của học viên"),
      line("essay", i.essay == null ? "Thiếu dữ liệu bài viết" :
        i.essay === "" && i.words === 0 && i.score === 0 && !i.criteria.length ? "Đã nộp bài trắng, điểm 0." : i.essay.trim() ? i.essay : "Cần kiểm tra dữ liệu bài viết")
    );
    panel.append(task);
  }
  root.replaceChildren(panel);
}

const uuid=x=>typeof x==='string'&&/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/.test(x);
const band=x=>typeof x==='number'&&Number.isInteger(x*2)&&x>=0&&x<=9;
export function validPreview(doc,attempt,family) {
  const s=doc?.snapshot;
  if(doc?.ok!==true||!uuid(doc.receipt)||!uuid(attempt)||s?.attempt!==attempt||
    typeof s.slug!=='string'||!s.tasks||Array.isArray(s.tasks)||!Array.isArray(doc.items)||!band(s.writing))return false;
  const tasks=family==='k67'?{'term-test-1':[2],'term-test-2':[1,2]}:
    family==='k56'?{'term-test-1-k56':[2],'term-test-2-k56':[1]}:null;
  const required=tasks&&Object.hasOwn(tasks,s.slug)&&tasks[s.slug];
  if(!required||required.length!==doc.items.length||
    Object.keys(s.tasks).length!==required.length)return false;
  const runs=new Set();
  let held=false,total=0,weight=0;
  for(const [index,n] of required.entries()){
    const item=doc.items[index],t=s.tasks[n];
    if(item?.task!==n||!t||!uuid(t.run)||runs.has(t.run)||
      typeof t.fingerprint!=='string'||!(/^[0-9a-f]{64}$/).test(t.fingerprint)||
      !band(t.score)||item.score!==t.score||
      typeof item.essay!=='string'||!Number.isSafeInteger(item.words)||item.words<0||
      !Array.isArray(item.criteria))return false;
    runs.add(t.run);
    weight+=n;
    if(item.words===0){
      if(required.length!==2||item.essay!==''||item.score!==0||item.criteria.length||t.held!==false)return false;
      continue;
    }
    const normalized=item.essay.replace(/\p{Default_Ignorable_Code_Point}/gu,'').trim();
    if(!normalized||normalized.split(/\s+/u).length!==item.words||typeof item.prompt!=='string'||!item.prompt.trim())return false;
    const expected=new Set([n===1?'TA':'TR','CC','LR','GRA']);
    let sum=0,high=false;
    for(const c of item.criteria){
      if(!expected.delete(c?.code)||!band(c.bandScore))return false;
      sum+=c.bandScore;
      high ||= c.bandScore>=6;
    }
    if(expected.size||Math.floor(sum/2)/2!==item.score)return false;
    const needs=item.words<(n===1?75:125)&&(high||item.score>=6);
    if(needs!==t.held)return false;
    held ||= needs;
    total+=sum*n;
  }
  return held&&Math.round(total/(2*weight))/2===s.writing;
}

export function reviewHost(pending,transition,request,render,validate) {
  // One instance per signed-in reviewer and family. Discard on account change.
  const confirmed=new Map();
  let current;
  const show = (s,error) => {
    if(current===s)render(s.state,s.doc,error);
  };
  const advance = (s,type,receipt=s.state.receipt) => {
    s.state=transition(s.state,{type,attempt:s.state.attempt,requestId:s.state.requestId,receipt});
  };
  function close(){current=null;render({phase:'idle'},null);}
  async function open(attempt){
    const s=current={state:{phase:'loading',attempt,requestId:crypto.randomUUID()},doc:null};
    show(s);
    try {
      if(confirmed.has(attempt)){
        s.state={phase:'confirmed',attempt,receipt:confirmed.get(attempt)};
        show(s);
        return;
      }
      const receipt=pending.lookup(attempt);
      if(receipt){
        s.state={phase:'unknown',attempt,receipt};
      }else{
        const doc=await request('preview',{attempt});
        if(current!==s)return;
        if(doc?.ok===false){
          show(s,doc.status===403?'signin':doc.status===409?'reopen':'unavailable');
          return;
        }
        if(doc?.status!==200||!validate(doc,attempt))throw Error();
        s.doc=doc;
        advance(s,'preview',doc.receipt);
      }
      show(s);
    }catch{show(s,'unavailable');}
  }
  async function submit(readOnly){
    const s=current;
    if(!s||s.busy||s.state.phase!==(readOnly?'unknown':'ready'))return;
    const {attempt,receipt}=s.state;
    s.busy=true;
    try {
      if(readOnly){
        const local=pending.lookup(attempt);
        if(local!==null&&local!==receipt){
          s.state={phase:'changed',attempt,receipt:null};
          s.doc=null;
          show(s,'reopen');
          return;
        }
      }else{
        if(!pending.remember(attempt,receipt))throw Error();
        advance(s,'confirm');
      }
      const body=readOnly?{attempt,receipt}:{attempt,receipt,snapshot:s.doc.snapshot};
      const operation=request(readOnly?'receipt':'confirm',body);
      if(!readOnly)show(s);
      const response=await operation;
      const refused=!readOnly && response?.ok===false &&
        Object.keys(response).length===3 &&
        ((response.status===409&&response.error==='REOPEN_REVIEW')||
         (response.status===403&&response.error==='PERSONAL_SESSION_REQUIRED'));
      if(s!==current){
        if(refused)pending.clear(attempt,receipt);
        return;
      }
      if(refused){
        advance(s,'changed');
        s.doc=null;
        let cleared=false;
        try{cleared=pending.clear(attempt,receipt);}catch{}
        show(s,!cleared?'cleanup':response.status===403?'signin':'reopen');
        return;
      }
      if(response?.status!==200||response.ok!==true||
         (Object.hasOwn(response,'attempt')&&response.attempt!==attempt)||
         response.receipt!==receipt||response.state!=='confirmed')throw Error();
      confirmed.set(attempt,receipt);
      advance(s,'found');
      let cleared=false;
      try{cleared=pending.clear(attempt,receipt)||pending.lookup(attempt)===null;}catch{/* Authoritative confirmation stands. */}
      show(s,cleared?undefined:'cleanup');
    }catch{
      if(current!==s)return;
      if(s.state.phase==='ready'){
        s.state={phase:'changed',attempt,receipt:null};
        show(s,'reopen');
        return;
      }
      advance(s,'lost');
      show(s,'check');
    }finally{s.busy=false;}
  }
  return {open,close,confirm:()=>submit(false),lookup:()=>submit(true)};
}

const reviewer=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const mountedReviews=new WeakMap();
export function attachReview({dialog,pane,writing,family,base,options,context,pending,host,requestTransition,preview,view}){
  mountedReviews.get(pane)?.();
  const access=writing.personalReview;
  if(!access||!reviewer(access.reviewerKey)||!Number.isSafeInteger(access.class)||access.class<=0||
    !Number.isSafeInteger(access.student)||access.student===0||access.family!==family||writing.status!=='review_required'||writing.reviewReason!=='short_high')return;
  const controls=document.createElement('div');
  const content=document.createElement('div');
  const notice=document.createElement('p');
  notice.setAttribute('role','status');
  pane.append(content,notice,controls);
  let live=true;
  const active=()=>live&&dialog.isConnected&&dialog.open&&dialog.contains(pane)&&controls.parentNode===pane;
  function dispose(){
    if(!live)return;
    live=false;
    mountedReviews.delete(pane);
    control?.close();
    controls.remove();
    notice.remove();
    content.remove();
  }
  mountedReviews.set(pane,dispose);
  dialog.addEventListener('close',dispose,{once:true});
  const action=(label,handler)=>{
    const b=document.createElement('button');
    b.type='button';
    b.textContent=label;
    b.addEventListener('click',()=>{if(active()&&b.parentNode===controls)handler();});
    controls.replaceChildren(b);
  };
  const request=async (kind,body)=>{
    const response=await fetch(base+'/api/term-tests/teacher/writing/first-review/'+kind,
      options({method:'POST',headers:{'Content-Type':'application/json','x-izone-csrf':'1'},
        cache:'no-store',signal:AbortSignal.timeout(15000),body:JSON.stringify(body)}));
    return {...await response.json(),status:response.status};
  };
  const open=()=>control.open(access.attempt);
  const render=(state,doc,error)=>{
    if(!active())return;
    controls.replaceChildren();
    if(!doc)content.replaceChildren();
    if(doc&&state.phase==='ready'){
      view(content,doc);
      if(context?.label){const name=document.createElement('strong');name.textContent=context.label;content.prepend(name);}
    }
    if(state.phase==='confirmed')context?.confirmed?.();
    const message={
      loading:'Đang đối chiếu bài và điểm…',
      ready:'Hãy đọc đủ bài và từng tiêu chí trước khi xác nhận.',
      submitting:'Đang ghi nhận. Không gửi lại.',
      confirmed:'Đã xác nhận điểm Writing. Tải lại bảng điểm để xem kết quả.',
      unknown:'Chưa rõ kết quả. Chỉ tra biên nhận, không gửi lại.',
      changed:'Dữ liệu đã thay đổi. Mở lại bài trước khi quyết định.'
    };
    const errors={
      unavailable:'Chưa thể kiểm tra phiên hoặc dữ liệu. Hãy mở lại bài.',
      signin:'Phiên không có quyền duyệt. Đăng nhập lại đúng tài khoản.',
      cleanup:state.phase==='confirmed'?'Đã xác nhận. Chưa dọn được biên nhận trên máy.':'Chưa xử lý được biên nhận trên máy. Mở lại bài để kiểm tra.',
      reopen:'Cần đối chiếu phiên mới. Hãy mở lại bài.'
    };
    notice.textContent=errors[error]||message[state.phase]||'';
    if(state.phase==='unknown')action('Tra biên nhận',()=>control.lookup());
    else if(state.phase==='ready'){
      const ready=()=>action('Tôi đã đối chiếu bài và điểm',()=>{
        notice.textContent='Giữ điểm Writing '+doc.snapshot.writing+' cho '+(context?.label||('học viên '+doc.snapshot.student+' lớp '+doc.snapshot.class))+'?';
        action('Xác nhận giữ điểm và công bố',()=>control.confirm());
        const cancel=document.createElement('button');
        cancel.type='button';
        cancel.textContent='Xem lại bài';
        cancel.addEventListener('click',()=>{
          if(!active()||cancel.parentNode!==controls)return;
          notice.textContent=message.ready;
          ready();
          content.scrollIntoView({block:'nearest'});
        });
        controls.append(cancel);
        controls.scrollIntoView({block:'nearest'});
      });
      ready();
    }
    else if(error==='reopen'||error==='unavailable')action('Mở lại bài',open);
    if(state.phase==='ready')content.scrollIntoView({block:'start'});
    else notice.scrollIntoView({block:'nearest'});
  };
  let control;
  try{
    control=host(pending(localStorage,family,access.reviewerKey),requestTransition,request,render,
      (doc,id)=>preview(doc,id,family)&&doc.snapshot.class===access.class&&
        doc.snapshot.student===access.student&&doc.snapshot.slug===access.slug&&doc.items.some(i=>i.task===writing.taskNumber&&
        i.essay===writing.essay&&i.prompt===writing.prompt&&i.words===writing.wordCount&&doc.snapshot.tasks[i.task].held));
  }catch{
    notice.textContent='Chưa mở được phần duyệt. Kiểm tra quyền lưu biên nhận trên máy rồi mở lại bài.';
    return;
  }
  action('Đối chiếu điểm trước khi duyệt',open);
}
export function mountReview(dialog,pane,writing,family,base,options,context) {
  return attachReview({dialog,pane,writing,family,base,options,context,pending:createPending,
    host:reviewHost,requestTransition:transition,preview:validPreview,view:renderReview});
}

export function showReceipt(pane,writing,family,pending=createPending) {
  const info=writing?.personalReceipt;
  if(!info||!reviewer(info.reviewerKey)||info.family!==family||(family!=='k56'&&family!=='k67')||
     (Object.hasOwn(writing,'status')&&writing.status!=='ready')||
     writing.personalReview||writing.reviewUnavailable||
     (Object.hasOwn(info,'state')&&info.state!=='confirmed')||
     (Object.hasOwn(writing,'attempt')&&writing.attempt!==info.attempt)||
     !uuid(info.attempt)||!uuid(info.receipt))return;
  const note=document.createElement('p');
  note.setAttribute('role','status');
  note.textContent='Đức đã xác nhận điểm Writing lần đầu.';
  pane.prepend(note);
  try{
    const store=pending(localStorage,family,info.reviewerKey);
    const ref=store.lookup(info.attempt);
    if(!ref)return;
    if(ref!==info.receipt){
      note.textContent+=' Biên nhận trên máy khác lần đã công bố. Giữ lại để đối chiếu.';
      return;
    }
    if(!store.clear(info.attempt,ref))throw Error();
    note.textContent+=' Đã đối chiếu đúng biên nhận đang chờ.';
  }catch{
    note.textContent+=' Chưa đối chiếu được bộ nhớ trên máy. Không gửi lại.';
  }
}
