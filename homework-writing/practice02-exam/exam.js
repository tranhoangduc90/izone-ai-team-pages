import {wordCount as countWords} from '../../shared/writing/word-count-v1.mjs';
const el=id=>document.getElementById(id);
const fields=['w-essay','w-outline'];
const textOf=row=>row?.value?.[0]??'';
const split=document.querySelector('.writing-split');
const handle=split.querySelector('.writing-separator');
function resize(value){
  const width=Math.min(70,Math.max(28,Math.round(value)));
  handle.setAttribute('aria-valuenow',String(width));
  split.style.setProperty('--writing-left',width+'%');
}
handle.onpointerdown=e=>handle.setPointerCapture(e.pointerId);
handle.onpointermove=e=>{
  if(!handle.hasPointerCapture(e.pointerId))return;
  const box=split.getBoundingClientRect();
  resize((e.clientX-box.left)*100/box.width);
};
handle.onkeydown=e=>{
  if(['ArrowLeft','ArrowRight','Home','End'].includes(e.key)){
    e.preventDefault();
    const n=Number(handle.getAttribute('aria-valuenow'));
    resize(({ArrowLeft:n-2,ArrowRight:n+2,Home:28,End:70})[e.key]);
  }
};

window.openWritingTask=({name,subject=false,resume,request,finish})=>{
  const duration=subject?1800000:2700000;
  const minimumWords=subject?150:250;
  const writingSeconds=subject?1500:2100;
  if(subject){
    document.title='Subject Choices · Writing Task 1';
    document.querySelector('.topbar h1').textContent='Writing thực chiến · Subject Choices · Lượt 1';
    document.body.classList.add('subject-choices');
    for(const node of document.querySelectorAll('body *')){
      if(['SCRIPT','STYLE'].includes(node.tagName))continue;
      for(const child of node.childNodes)if(child.nodeType===3)
        child.textContent=child.textContent.replaceAll('Task 2','Task 1').replace('45:00','30:00')
          .replace('45 minutes','30 minutes').replace('250 words','150 words');
      for(const attr of ['aria-label','data-writing-task','data-writing-outline'])if(node.hasAttribute(attr))
        node.setAttribute(attr,node.getAttribute(attr).replace('Task 2','Task 1').replace('task2','task1'));
    }
    const items=document.querySelectorAll('.writing-prep-list li');
    items[0].textContent='Em có 30 phút để mô tả bảng bằng tiếng Anh, tối thiểu 150 từ.';
    items[1].textContent='Trong 5 phút đầu em có thể lập dàn ý. Sau đó em vẫn xem được dàn ý. Chỉ ô Bài làm được chấm.';
  }
  let attemptId,deadline=0,started=false,done=false,submitting=false,expired=false,checking=false;
  let saving,reading,delay,pulse,poll,autosave,choice;
  const saved={},versions={},unconfirmed={};
  const message=(id,value)=>{if(el(id).textContent!==value)el(id).textContent=value;};
  const note=(s,retry=false)=>{message('notice',s);el('retry').hidden=!retry;};
  const outlineLocked=()=>subject&&started&&remaining()<=1500000;
  const modified=id=>el(id).value!==saved[id]||Boolean(unconfirmed[id]);
  const dirty=id=>!(id==='w-outline'&&outlineLocked())&&modified(id);
  const pending=()=>fields.some(dirty);
  const remaining=()=>Math.max(0,deadline-performance.now());
  const localKey=()=>(subject?'subject-writing:':'living-writing:')+attemptId;
  const wordCount=()=>countWords(el('w-essay').value);
  function refresh(){
    for(const id of fields)el(id).readOnly=(id==='w-outline'&&outlineLocked())||expired||submitting||Boolean(choice)||done||checking;
    el('submitWriting').disabled=expired||submitting||Boolean(choice)||done||checking;
    message('words',wordCount()+' từ');
    message('outlineState',outlineLocked()?(modified('w-outline')?'Hết 5 phút. Phần nháp chưa lưu chỉ còn trên máy này. Em tiếp tục viết bài.':'Hết 5 phút. Em có thể xem dàn ý và tiếp tục viết bài.'):dirty('w-outline')?'Dàn ý đang chờ lưu':saved['w-outline']?'Đã lưu dàn ý':'Ghi nháp tại đây nếu cần.');
  }
  function cache(){
    if(!started||done)return;
    try{
      const data={};
      for(const id of fields)if(modified(id))data[id]={text:el(id).value,base:versions[id]};
      if(Object.keys(data).length)sessionStorage.setItem(localKey(),JSON.stringify(data));
      else sessionStorage.removeItem(localKey());
    }catch{/* Server save remains authoritative even without tab storage. */}
  }
  function stopDialog(){for(const id of ['confirm','conflict'])if(el(id).open)el(id).close();}
  async function consume(state){
    if(done)return true;
    if(!state?.attemptId||attemptId&&attemptId!==state.attemptId)throw Error('attempt');
    attemptId=state.attemptId;
    const s=state.section;
    if(['submitted','auto_collected'].includes(s?.status)&&s.receipt?.receiptId){
      done=true;
      clearTimeout(delay);clearInterval(pulse);clearInterval(poll);clearInterval(autosave);
      stopDialog();refresh();
      try{sessionStorage.removeItem(localKey());}catch{}
      note('Đã nhận bài lượt 1. Em còn lượt 2 bắt buộc.');
      await finish();
      return true;
    }
    if(s?.status!=='in_progress'||!Number.isFinite(s.remainingMs)||s.remainingMs<0||s.remainingMs>duration||
       Date.parse(s.deadlineAt)-Date.parse(s.startedAt)!==duration)throw Error('clock');
    deadline=performance.now()+s.remainingMs;
    return false;
  }
  function choose(rows){
    if(!rows.length||done||expired)return;
    choice=rows;
    el('compare').replaceChildren();
    for(const row of rows){
      const id=row.partId;
      const title=document.createElement('h3');
      title.textContent=id==='w-essay'?'Bài làm':'Dàn ý';
      el('compare').append(title);
      for(const [label,text] of [['Trên hệ thống',textOf(row)],['Trên máy',el(id).value]]){
        const heading=document.createElement('strong'),p=document.createElement('p');
        heading.textContent=label;p.textContent=text||'(Trống)';
        el('compare').append(heading,p);
      }
    }
    stopDialog();
    el('conflict').showModal();
    note('Em cần chọn bản muốn dùng trước khi tiếp tục.');
    refresh();
  }
  function resolve(local){
    if(!choice||done||expired)return;
    for(const row of choice){
      const id=row.partId;
      if(!local)el(id).value=textOf(row);
      saved[id]=textOf(row);versions[id]=row.version;
      delete unconfirmed[id];
    }
    choice=null;el('conflict').close();
    cache();refresh();note('');
    void flush();
  }
  el('server').onclick=()=>resolve(false);
  el('local').onclick=()=>resolve(true);
  el('conflict').oncancel=e=>e.preventDefault();
  async function send(){
    const answers=fields.filter(dirty).map(partId=>({partId,baseVersion:versions[partId],text:el(partId).value}));
    if(!answers.length){message('save','Đã lưu');return;}
    message('save','Đang lưu…');
    const result=await request('save',{attemptId,answers});
    if(done)return;
    const conflicts=[];
    for(const answer of answers){
      const {partId:id,text}=answer;
      const ack=result.savedAnswers?.find(r=>r.partId===id);
      const row=result.skippedAnswers?.find(r=>r.partId===id);
      if(ack){
        versions[id]=ack.version;saved[id]=text;
      }else if(row&&[text,unconfirmed[id],el(id).value].some(v=>typeof v==='string'&&v.normalize('NFC')===textOf(row))){
        versions[id]=row.version;
        saved[id]=textOf(row)===el(id).value.normalize('NFC')?el(id).value:textOf(row);
      }else if(row)conflicts.push(row);
      else throw Error('missing-save');
      delete unconfirmed[id];
    }
    cache();refresh();
    if(conflicts.length){choose(conflicts);return;}
    if(!checking&&!submitting&&!expired)note('');
    message('save',pending()?'Đang chờ lưu':'Đã lưu');
  }
  let lastSaveAt=-Infinity;
  async function flush(){
    clearTimeout(delay);
    if(!started||done||choice||expired||checking)return false;
    if(saving)return saving;
    const snapshot=Object.fromEntries(fields.filter(dirty).map(id=>[id,el(id).value]));
    lastSaveAt=performance.now();
    saving=send().then(()=>!pending()&&!choice).catch(()=>{
      for(const [id,text] of Object.entries(snapshot))unconfirmed[id]=text;
      if(!done&&!expired){
        cache();message('save','Chưa xác nhận lưu');
        note('Chưa lưu được lên hệ thống. Giữ trang này mở để tự thử lại.',true);
      }
      return false;
    }).finally(()=>{saving=null;});
    return saving;
  }
  function tick(){
    if(done||!started)return;
    const seconds=Math.ceil(remaining()/1000);
    const format=n=>String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0');
    message('clock',format(seconds));
    el('clock').classList.toggle('late',seconds<=300);
    message('planClock',seconds>writingSeconds?'Lập dàn ý · '+format(seconds-writingSeconds):'Viết bài');
    if(subject&&seconds<=writingSeconds&&!el('w-outline').readOnly)refresh();
    if(subject&&seconds>writingSeconds&&seconds<=writingSeconds+5&&dirty('w-outline')&&!saving&&!submitting&&performance.now()-lastSaveAt>=900)void flush();
    if(seconds<=0&&!expired){
      expired=true;
      stopDialog();refresh();
      note('Đã hết giờ. Đang xác nhận hệ thống tự thu bản đã lưu…');
      void read();
    }
    if(seconds>0&&seconds<=10&&pending()&&!saving&&!submitting&&!checking&&(!subject||performance.now()-lastSaveAt>=900))void flush();
  }

  async function read(){
    if(done||!started)return;
    if(reading)return reading;
    reading=(async()=>{
      if(await consume(await request('read',{attemptId})))return;
      if(checking){
        checking=false;
        await reload();
        if(!done&&!choice&&!expired)note('Hệ thống chưa ghi nhận lượt nộp. Em kiểm tra bài rồi xác nhận nộp lại.',true);
      }
      if(remaining()>0&&expired){expired=false;note('');}
      tick();refresh();
    })().catch(()=>{
      if(!done)note(checking||expired?'Đang chờ xác nhận biên nhận. Hệ thống sẽ tự kiểm tra lại.':'Chưa đồng bộ được thời gian. Hệ thống sẽ tự kết nối lại.',true);
    }).finally(()=>{reading=null;});
    return reading;
  }
  function restore(state,initial){
    let cached={};
    if(initial)try{cached=JSON.parse(sessionStorage.getItem(localKey())||'{}')||{};}catch{}
    const conflicts=[];
    for(const id of fields){
      const row=state.answers.find(a=>a.partId===id)??{partId:id,value:[],version:0};
      const text=textOf(row);
      const old=initial?cached[id]:{base:versions[id],text:el(id).value};
      const recover=typeof old?.text==='string'&&old.text!==text&&old.text.length<=el(id).maxLength;
      if(recover&&old.base!==row.version&&!(id==='w-outline'&&outlineLocked())){
        el(id).value=old.text;
        conflicts.push(row);
        saved[id]=text;versions[id]=old.base;
      }else{
        saved[id]=text;versions[id]=row.version;
        const value=recover?old.text:text;
        if(el(id).value!==value)el(id).value=value;
      }
    }
    choose(conflicts);
    refresh();cache();
  }
  async function reload(){
    const state=await request('resume',{});
    if(!await consume(state))restore(state,false);
  }
  async function begin(continuing){
    el('start').disabled=true;
    message('boot',continuing?'Đang mở lại bài và đồng bộ thời gian…':'Đang xác nhận giờ bắt đầu…');
    try{
      const state=await request(continuing?'resume':'start',{});
      if(await consume(state))return;
      if(subject){
        if(!Array.isArray(state.answers)||state.minimumWords!==150||!Array.isArray(state.table)||state.table.length!==6||
          state.table.some(row=>!Array.isArray(row)||row.length!==5))throw Error('content');
        message('prompt',state.question);
        message('question','Summarise the information by selecting and reporting the main features, and make comparisons where relevant.');
        const table=document.createElement('table');
        table.className='subject-table';
        table.setAttribute('aria-label',state.question);
        for(const [i,values] of state.table.entries()){
          const row=table.insertRow();
          for(const [j,value] of values.entries()){
            const cell=document.createElement(i&&j?'td':'th');
            if(!i||!j)cell.scope=i?'row':'col';
            cell.textContent=String(value);row.append(cell);
          }
        }
        el('prompt').after(table);
      }else{
      const [prompt,questions]=state.question.split(' What are the reasons');
      if(!questions||!Array.isArray(state.answers))throw Error('content');
      message('prompt',prompt);
      message('question','What are the reasons'+questions.replace('? Do you','?\n\nDo you'));
      }
      el('prepare').hidden=true;
      el('writingView').hidden=false;
      document.body.classList.add('writing-active');
      started=true;
      restore(state,true);
      tick();
      pulse=setInterval(tick,240);
      let n=0;
      poll=setInterval(()=>{if(!submitting&&(expired||checking||++n%10===0))void read();},2500);
      autosave=setInterval(()=>{if(pending()&&!submitting)void flush();},4600);
      if(pending())void flush();
    }catch{
      el('start').disabled=false;
      message('start','Thử mở lại bài');
      message('boot','Chưa mở được bài. Nếu đồng hồ đã bắt đầu, em sẽ vào lại đúng lượt và thời gian còn lại.');
    }
  }
  for(const id of fields)el(id).addEventListener('input',()=>{
    if(done||choice||submitting||expired||checking)return;
    cache();refresh();message('save','Đang chờ lưu');
    clearTimeout(delay);delay=setTimeout(flush,remaining()<15000?120:780);
  });
  el('writingView').onsubmit=e=>{
    e.preventDefault();
    if(done||choice||submitting||checking||expired||!started||el('confirm').open)return;
    const total=wordCount();
    message('count','Em đã viết '+total+' từ.'+(total<minimumWords?' Đề yêu cầu tối thiểu '+minimumWords+' từ.':''));
    el('confirm').showModal();
  };
  el('cancel').onclick=()=>el('confirm').close();
  el('send').onclick=async()=>{
    if(!el('confirm').open||done||choice||submitting||expired||checking)return;
    el('confirm').close();submitting=true;refresh();
    try{
      note('Đang lưu và xác nhận nộp bài…');
      if(saving)await saving;
      if(!await flush()||choice||done||expired)return;
      if(reading)await reading;
      if(done||expired||pending())return;
      checking=true;
      const receipt=await request('submit',{attemptId,versions:{...versions}});
      if(!await consume(receipt))await read();
    }catch{
      checking=true;note('Đang kiểm tra biên nhận nộp bài…');
      await read();
    }finally{
      submitting=false;
      if(!done)refresh();
    }
  };
  el('retry').onclick=async()=>{await read();if(pending())await flush();};
  window.addEventListener('online',async()=>{await read();if(pending())await flush();});
  document.addEventListener('visibilitychange',()=>{
    if(!started||done)return;
    if(document.hidden){cache();if(pending()&&!submitting)void flush();}
    else void read();
  });
  window.addEventListener('pagehide',cache);
  window.addEventListener('pageshow',event=>{if(event.persisted)void read();});
  window.addEventListener('beforeunload',event=>{
    if(started&&!done&&!expired&&pending()){cache();event.preventDefault();event.returnValue=true;}
  });
  message('student',name);
  message('boot','');
  el('start').disabled=false;
  el('start').onclick=()=>begin(resume);
  if(resume)void begin(true);
};
