import {contrast} from './comparison.mjs?v=1';
// Mỗi lần mở phần ôn có trình phát và hàng đợi riêng. Máy chủ giữ bước, chấm và giới hạn thời gian.
export function mountPreparation({listen,app,hero,identityBar,footer,ui,request,clip,clock,ready,notify,cancel}){
 const esc=ui.esc;
 const button=(t,k,cls='',disabled=false)=>`<button type="button" class="button ${cls}" data-study="${k}" ${disabled?'disabled':''}>${t}</button>`;
 const link=(t,k)=>`<button type="button" class="text-button" data-study="${k}">${t}</button>`;
 const row=(left,right)=>`<div class="study-line">${left}${right}</div>`;
 const heading=(n,t)=>`<div class="section-heading"><h2><span class="step-number">${n}</span>${t}</h2></div>`;
 const norm=t=>t.toLowerCase().replace(/[-.,!? ]+/g,' ').trim();
 const guard=new AbortController(),signal=guard.signal;
 let s=null,deadline=0,expiryPending=false,player=null,cut=0,blobUrl='',mediaVersion=0;
 let queue=Promise.resolve(),draftTimer,clockTimer,blocking=false,lastSeek=0;
 const live=()=>!signal.aborted;
 const q=selector=>app.querySelector(selector);
 const halt=()=>{player?.pause();cut=0;};
 function stop(){
  halt();mediaVersion++;if(player){player.removeAttribute('src');player.load();player=null;}
  if(blobUrl)URL.revokeObjectURL(blobUrl);blobUrl='';
 }
 function close(){
  if(!live())return;
  guard.abort();clearInterval(clockTimer);clearTimeout(draftTimer);stop();
 }
 const show=(body,title,subtitle,kicker='PRE-HOMEWORK')=>{
  app.innerHTML=hero(kicker,title,subtitle)+identityBar()+`<div class="listening-study">${body}${cancel?'<div class="study-exit">'+link('Quay lại lượt cũ','cancel')+'</div>':''}</div>`+footer();
 };
 const countDown=()=>`<span>Còn <strong data-study-clock>${clock(s.remainingMs)}</strong></span>`;
 const msg=()=>'<p class="small" data-study-notice role="status"></p>';
 function updateTime(){
  if(!live()||!s||!deadline||!q('[data-study-clock]'))return;
  const ms=Math.max(0,deadline-performance.now());
  q('[data-study-clock]').textContent=clock(ms);
  if(!ms&&!(s.stage==='mini'&&s.complete)&&!expiryPending){
   halt();expiryPending=true;
   requestStep('inspect').finally(()=>{expiryPending=false;});
  }
 }
 function showError(e){
  if(!live())return;
  const message=e?.code==='NETWORK'?'Kết nối bị gián đoạn. Hãy thử lại để xem bước đã lưu.':e.message;
  const target=q('[data-study-notice]');
  if(target)target.innerHTML=esc(message)+' '+link('Thử lại','retry');
  else show('<section class="card card-pad">'+button('Thử lại','retry')+'</section>','Chuẩn bị bài nghe',esc(message),'LISTENING THỰC CHIẾN');
 }
 function requestStep(action,payload={},quiet=false){
  if(!live()||blocking&&action!=='inspect')return Promise.resolve();
  const stage=s?.stage,index=s?.index;
  if(!quiet){clearTimeout(draftTimer);halt();blocking=true;}
  async function send(){
   if(!live()||action!=='inspect'&&(stage!==s?.stage||index!==s?.index))return;
   const started=performance.now();
   const data=await request({action,...(s?{revision:s.revision}:{}),...payload},signal);
   if(!live())return;
   const moved=s?.stage!==data.stage||s?.index!==data.index;
   s=data;
   if(data.stage==='ready'){close();ready(data);return;}
   deadline=performance.now()+data.remainingMs-Math.min(400,(performance.now()-started)/2);
   if(data.resynced)notify('Tiến độ vừa được cập nhật. Đã mở bước gần nhất.');
   if(quiet&&!moved&&!data.resynced){
    if(action==='heard')heardUpdate();
    return;
   }
   if(!moved&&data.stage==='mini'&&['check','ack'].includes(action)&&!data.resynced){
    if(!q('[data-current]'))display();else miniFeedback();
    const heading=q('[data-current]');
    heading.focus({preventScroll:true});
    q('.guided').scrollIntoView({block:'start'});
    return;
   }
   display();
   if(moved){
    if(action==='inspect'&&q('[data-retry-step]'))q('.guided').scrollIntoView({block:'start'});
    else window.scrollTo(0,0);
   }
   if(action==='pick')(q('[data-study="next"]')||q('[data-result]'))?.scrollIntoView({block:'nearest'});
  }
  queue=queue.then(send).catch(showError).finally(()=>{if(!quiet)blocking=false;});
  return queue;
 }
 function heardUpdate(){
  if(!s.heard)return;
  q('[data-unlock]')?.remove();
  const play=q('[data-study="play"]');if(play)play.textContent='▶ Nghe lại';
  const bar=q('[data-after-play]');
  if(!bar)return;
  if(s.stage==='fill'){
    bar.innerHTML=button('Đối chiếu','compare')+link('Chưa nghe ra','miss');
    q('[data-word]')?.focus({preventScroll:true});
  }
  if(s.stage==='compare')bar.innerHTML=button('Kiểm tra nghĩa →','meaning');
 }
 function onPlaybackEnd(){
  if(!live()||s.stage==='mini')return;
  if(!s.heard)void requestStep('heard',{},true);else heardUpdate();
 }
 function attachPlayer(){
   const version=++mediaVersion,audio=s.audio,p=new Audio();player=p;
   const ok=()=>live()&&version===mediaVersion&&player===p;
   const mini=s.stage==='mini';
   p.controls=mini;p.preload='auto';p.setAttribute('aria-label',mini?'Hội thoại về xe đạp':'Cụm từ');
   if(mini){
     q('[data-track]').append(p);
     p.onseeking=()=>{if(cut&&(p.currentTime<cut[0]-.01||p.currentTime>=cut[1]))cut=0;};
     p.ontimeupdate=()=>{
       if(!ok())return;
       listenStatus();
       if(cut&&p.currentTime>=cut[1]-.05)halt();
       if(Math.abs(p.currentTime-lastSeek)>2.5){lastSeek=p.currentTime;scheduleDraft();}
     };
     p.onpause=()=>{if(ok()){listenStatus();scheduleDraft();}};
     p.onplay=()=>{if(ok())listenStatus();if(ok()&&!s.heard)void requestStep('heard',{},true);};
   }
   function hint(text){
     if(!ok())return;
     const el=q('[data-unlock]');if(el)el.textContent=text;
   }
   p.onplaying=()=>hint('Đang phát… Nghe hết để mở Đối chiếu.');
   p.onwaiting=()=>hint('Đang tải… Nghe hết để mở Đối chiếu.');
   p.onended=()=>{if(ok()){hint('Đang mở Đối chiếu…');onPlaybackEnd();}};
   let fallback=false;
   function showFailure(){
     if(ok()&&playLabel)playLabel.textContent='Audio chưa sẵn sàng';
     hint('Nghe hết để mở Đối chiếu. Chọn Thử lại bên dưới.');
     if(!ok())return;
     q('[data-study-notice]').innerHTML='Chưa tải được audio. '+link('Thử lại','reload-audio');
   }
   const playLabel=q('[data-study="play"]');
   if(playLabel)playLabel.dataset.readyLabel ??= playLabel.textContent;
   async function load(backup){
    if(playLabel)playLabel.textContent='Đang tải audio…';
    fallback=backup;
    try{
      const bytes=await clip(audio.id,backup,signal);
      if(!ok())return;
      const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),v=>v.toString(16).padStart(2,'0')).join('');
      if(digest!==audio.sha256)throw Error('AUDIO_VERSION_MISMATCH');
      if(!ok())return;
      if(blobUrl)URL.revokeObjectURL(blobUrl);
      blobUrl=URL.createObjectURL(new Blob([bytes],{type:'audio/wav'}));
      p.onloadedmetadata=()=>{
        if(!ok())return;
        if(mini&&s.seek>0)p.currentTime=Math.min(s.seek,p.duration);
        const note=q('[data-study-notice]');if(note)note.textContent='';
        const play=q('[data-study="play"]');if(play){play.disabled=false;play.textContent=play.dataset.readyLabel;}
      };
      p.src=blobUrl;
    }catch(error){
     if(!ok())return;
     if(!backup&&![401,403,409].includes(error.status))return load(true);
     showFailure();
    }
   }
   p.onerror=()=>{if(ok()){if(!fallback)void load(true);else showFailure();}};
   void load(false);
 }
 function play(i){
   if(!player?.src)return notify('Vui lòng đợi audio tải xong.');
   halt();
   if(i!==undefined)cut=s.edges.slice(i,i+2);
   player.currentTime=cut?cut[0]:0;
   const btn=q('[data-study="play"]');if(btn)btn.textContent='↻ Nghe lại từ đầu';
   player.play().catch(e=>{if(live()&&e.name!=='AbortError')notify('Chưa phát được. Hãy thử nghe lại.');});
 }
 function intro(){
   const body=`<section class="card study-card">${heading('01','Ôn tập · Dự kiến 8–10 phút')}<div class="jump"><p class="prep-limit"><strong>Tối đa 15 phút</strong> cho cả hai vòng ôn.<br>Không tính vào điểm bài chính.</p>${button('Bắt đầu ôn →','start')}</div><div class="method-grid">
    <section><h3>Vòng 1 · Học từng cụm</h3><p>Nghe và điền 4 cụm từ. Đối chiếu rồi chọn cách hiểu đúng bằng tiếng Việt.</p></section>
    <section><h3>Vòng 2 · Mini Listening</h3><p>Nghe một đoạn hội thoại và ghép 4 tài liệu với nhận xét. Bạn có thể nghe lại và tua tùy ý.</p></section>
   </div>
   ${button('Bắt đầu ôn →','start')}${msg()}</section>
   <section class="card study-card section">${heading('02','Homework chính · Part 3 và Part 4')}
   <p>20 câu · Khoảng 16 phút 40 giây. Bạn có thêm 30 giây đọc Part 3 trước khi nghe.</p></section>`;
   show(body,'Cambridge 21 · Test 1 · Listening','Nghe và học 4 cụm từ trước khi làm bài Listening.','BUỔI 15 · CHUẨN BỊ LÀM BÀI');
 }
 function card(){
   const playButton=button(s.heard?'▶ Nghe lại':s.stage==='compare'?'▶ Nghe lại để mở kiểm tra nghĩa':'▶ Nghe audio','play','',true);
   let body=row(`<strong>Cụm ${s.index+1}/4</strong>`,countDown())+`<progress value="${s.index}" max="4" aria-label="Tiến độ vòng 1"></progress>`;
   if(s.stage==='fill'){
    body+=`<p class="study-en">${esc(s.prompt)}</p><p>Điền ${s.wordCount} từ.${s.index===1?' Từ có dấu gạch nối tính là một từ.':''}</p>
     ${playButton}<span role="status" data-unlock>Nghe hết để mở Đối chiếu.</span><input data-word class="study-word" maxlength="140" autocomplete="off" spellcheck="false" aria-label="Cụm nghe được" placeholder="Nhập cụm bạn nghe được" value="${esc(s.typed)}">
     <div data-after-play class="study-line">${button('Đối chiếu','compare','',true)}</div>`;
   }else if(s.stage==='compare'){
    const exact=norm(s.typed)===norm(s.phrase), attempted=!!s.typed.trim();
    const [given,expected]=exact||!attempted?[esc(s.typed),esc(s.phrase)]:contrast(s.typed,s.phrase,esc);
    body+=`<p role="status"><strong>${exact?'✓ Chính xác':attempted?'Chưa khớp. Xem phần được tô sáng.':'Cùng nghe lại cụm này nhé.'}</strong></p>
     ${attempted?'<p class="prep-given">Bạn nhập <b>'+given+'</b></p>':''}
     <div class="study-tip">Cụm đúng<br><strong class="study-en">${expected}</strong><p>${esc(s.translation)}</p>${esc(s.note)}</div>
     <p class="study-en">${esc(s.prompt.replace('_____',s.phrase))}</p>${row(playButton,'<span data-after-play>Nghe và nhìn cụm in đậm.</span>')}`;
   }else{
    body+=`<h3>Chọn cách hiểu đúng</h3><p>${esc(s.question)}</p>${playButton}`+
     s.choices.map((choice,i)=>`<button type="button" class="study-choice ${s.chosen===i?s.correct?'is-right':'is-wrong':''}" data-study="pick${i}" ${s.correct?'disabled':''}><strong>${'ABC'[i]}.</strong> ${esc(choice)}</button>`).join('')+
     (s.chosen==null?'':`<div data-result role="status" class="study-tip ${s.correct?'is-right':'is-wrong'}"><strong>${s.correct?'✓ Chính xác':'Chưa đúng · Thử lại nhé'}</strong><p>${esc(s.hint)}</p>${s.correct?'':'Bạn có thể nghe lại rồi chọn đáp án khác.'}</div>`)+
     (s.correct?button(s.index===3?'Xem lại vòng 1 →':'Cụm tiếp theo →','next'):'');
   }
   show('<section class="card study-card">'+body+msg()+'</section>','Học từng cụm','Nghe thử, đối chiếu và kiểm tra cách hiểu của bạn.','PRE-HOMEWORK · VÒNG 1');
   heardUpdate();attachPlayer();
 }
 const selections=()=>{
   if(s.checks){
    const values=[...s.answers],pick=q('#retry-choice');
    if(pick)values[s.feedback.findIndex(x=>!x.ok&&!x.seen)]=pick.value;
    return values;
   }
   return Array.from(app.querySelectorAll('.study-exam select'),e=>e.value);
 };
 function saveDraft(){
  if(!live()||!s||blocking)return;
  if(s.stage==='fill'&&q('[data-word]'))return requestStep('draft',{text:q('[data-word]').value},true);
  if(s.stage==='mini'&&!s.complete&&selections().length===4)return requestStep('draft',{answers:selections(),seek:player?.currentTime||0},true);
 }
 function scheduleDraft(){
  clearTimeout(draftTimer);draftTimer=setTimeout(saveDraft,350);
 }
 const quotes=[
  ['I wanted some useful tips, but it was just ','.'],
  ['It gave a rather ','. I agree. They only talked to cyclists.'],
  ['I tried, but the maths was ','.'],
  ['I found it ', ', but the examples really helped. In the end, I understood it quite well.']
 ];
 function listenStatus(){
  if(!player||s.checks)return;
  const ranges=player.played;
  for(let j=0;j<ranges.length;j++)listen.add(ranges.start(j),ranges.end(j));
  const ready=listen.done(),answered=selections().filter(Boolean).length;
  const gap=q('[data-study="gap"]');
  gap.hidden=ready||!player.paused;
  gap.textContent=listen.next()>0?'▶ Nghe tiếp từ '+clock(Math.floor(listen.next())*1000):'▶ Nghe từ đầu';
  q('[data-progress]').textContent=(ready?'✓ Đã nghe đủ': 'Đã nghe '+listen.percent()+'%')+' · Đã chọn '+answered+'/4';
  q('[data-guide]').textContent=!ready?'Nghe đủ hội thoại để mở kiểm tra. Bạn có thể tạm dừng và tua lại.':
    answered===4?'Đã sẵn sàng kiểm tra.':'Chọn nhận xét cho câu '+(selections().indexOf('')+1)+'.';
  q('[data-study="check"]').disabled=!ready||answered!==4;
 }
 function miniFeedback(){
  if(!s.checks)return;
  const finished=[],remaining=[];
  s.feedback.forEach((item,i)=>(item.ok||item.seen?finished:remaining).push(i));
  const i=remaining[0],item=s.feedback[i];
  const more=finished.map(j=>{
   const f=s.feedback[j];
   return `<article class="study-tip"><strong>${j+1}. ${esc(s.group.questions[j].text)} · ${f.outcome}</strong>
    <p>${esc(f.answer)}</p><p>${esc(f.message)}</p>${link('▶ Nghe lại đoạn này','snippet'+j)}</article>`;
  }).join('');
  const title=s.complete?'Hoàn thành Mini Listening':'Còn '+remaining.length+' câu · '+remaining.map(j=>j+1).join(', ');
  let body='';
  if(item){
   const solution=item.misses===3;
   const quote=item.misses>=2?`<p lang="en">“${quotes[i][0]}<strong>${esc(item.phrase)}</strong>${quotes[i][1]}”</p><p>${esc(item.phrase)} · ${esc(item.translation)}</p>`:'';
   const options=s.group.options.map(o=>`<option value="${o.value}">${o.value} · ${esc(o.text)}</option>`).join('');
   const retryLabel=item.misses===2?
    `<strong>Em đã thử sai 2 lần.</strong> Nếu lần tới vẫn chưa đúng, em sẽ được xem lời giải.<br>Lần trước em chọn ${esc(s.checked[i])}. <strong data-retry-step></strong>`:
    `Bạn đã chọn ${esc(s.checked[i])}. Chọn lại cho câu ${i+1}`;
   body=`<article class="study-tip repair ${solution?'':'is-wrong'}">
    <h3>Câu ${i+1} · ${esc(s.group.questions[i].text)}</h3>
    <strong>${solution?'Cùng xem lời giải':'Gợi ý '+item.misses+' · '+(item.misses===1?'Nghe lại':'Nghe và đọc')}</strong>
    ${quote}${solution?'<p><b>Đáp án '+esc(item.answer)+'</b></p>':''}<p>${esc(item.message)}</p>
    ${link('▶ Nghe lại đoạn này','snippet'+i)}
    ${solution?button('Em đã hiểu · Câu '+(i+1),'ack'+i):
     `<label for="retry-choice" class="${item.misses===2?'retry-note':''}">${retryLabel}</label>
      <div class="retry-field">
       <select id="retry-choice">${options}</select>
       <span aria-hidden="true" data-choice></span>
      </div>
      ${button('Kiểm tra lại câu '+(i+1),'check','',true)}`}</article>`;
  }
  const result=button('Xem kết quả →','summary');
  q('[data-feedback]').innerHTML=`<h3 tabindex="-1" data-current>${title}</h3>
   ${s.complete?result:body}
   ${more?`<details ${s.complete?'open':''}><summary>Đã xong ${finished.length}/4 · Xem giải thích</summary>${more}${s.complete?result:''}</details>`:''}`;
  const pick=q('#retry-choice');
  if(pick){
   pick.value=s.answers[i];
   const update=()=>{
    const label=pick.selectedOptions[0].textContent;
    q('[data-choice]').textContent=label;
    q('[data-study="check"]').disabled=pick.value===s.checked[i];
    const step=q('[data-retry-step]');
    if(step)step.textContent=pick.value===s.checked[i]?
     'Hãy chọn đáp án khác để kiểm tra lại.':'Bấm Kiểm tra lại câu '+(i+1)+'.';
   };
   pick.oninput=()=>{update();scheduleDraft()};update();
  }
 }
 function mini(){
  const html=s.checks?'':ui.groupsHtml([s.group],{answers:Object.fromEntries(s.answers.map((v,i)=>[i+1,v]))},()=>'',{practiceLayout:true});
  show(`<section class="card study-card study-exam guided">
    <div class="listen-bar">${row(s.checks?'<strong>Chữa bài</strong>':'<strong data-progress></strong>',countDown())}
    <div data-track></div>${s.checks?'':link('▶ Nghe từ đầu','gap')}</div>${msg()}
    ${s.checks?'':`<div class="study-matching">${html}</div><p data-guide></p>${button('Kiểm tra đáp án','check','',true)}`}
    <div data-feedback></div></section>`,
    'Mini Listening · Cycling in cities',s.checks?'Xem phản hồi từng câu. Bạn có thể nghe lại bất cứ lúc nào.':'Nghe đủ một lượt và ghép mỗi tài liệu với một nhận xét.','PRE-HOMEWORK · VÒNG 2');
  app.querySelectorAll('.study-exam select').forEach((el,i)=>{
   for(const opt of el.options){
    const match=s.group.options.find(o=>o.value===opt.value);
    if(match)opt.textContent=match.value+' · '+match.text;
   }
   el.value=s.answers[i];
   const caption=document.createElement('div');
   caption.style.cssText='font-size:15px;line-height:1.4;margin-top:5px';
   el.closest('.authored-matching-answer').after(caption);
   const selected=()=>{
    const label=el.selectedOptions[0]?.textContent||'';
    caption.textContent=el.value&&label.length*7.8+40>el.clientWidth?label:'';
   };
   selected();
   el.oninput=()=>{selected();listenStatus();scheduleDraft()};
  });
  miniFeedback();attachPlayer();listenStatus();
 }
 function summary(){
  const last=s.stage==='summary';
  const focus=s.cards.filter(c=>['Đúng sau gợi ý','Đã xem giải thích'].includes(c.outcome)).map(c=>c.phrase);
  const copy=last?(s.expired?'Bạn có thể chuyển sang bài chính.':'Em đã luyện tập cả 4 cụm từ trong bài nghe.')+
    (focus.length?' Khi nghe bài chính, chú ý thêm '+esc(focus.join(', '))+'.':'')+' Bạn có thể đánh dấu tối đa hai cụm chưa chắc (không bắt buộc).':
    'Đúng 4/4 cụm. Ở vòng tiếp theo, hãy vận dụng những cụm này trong một cuộc hội thoại ngắn.';
  const rows=s.cards.map((c,i)=>{
   const marked=s.marks.includes(i);
   const detail=!c.learned?'Chưa hoàn thành vòng 1':c.outcome;
   return `<article class="study-tip"><strong class="study-en">${esc(c.phrase)}</strong><p>${esc(c.translation)}</p>
     ${last?row('<span>'+detail+'</span>',`<button type="button" class="text-button" aria-pressed="${marked}" data-study="mark${i}">${marked?'★ Đã đánh dấu':'☆ Chưa chắc'}</button>`):esc(c.note)}</article>`;
  }).join('');
  show(`<section class="card study-card">${last?'':row('<strong>Vòng 1</strong>',countDown())}<div class="jump">${last?button('Tiếp tục đến Homework →','finish'):button('Sang vòng 2 →','mini')}</div>${rows}
    ${last?button('Tiếp tục đến Homework →','finish'):button('Sang vòng 2 →','mini')}${msg()}</section>`,
    last?(s.expired?'Đã hết thời gian ôn':'Hoàn thành Mini Listening!'):'Đối chiếu vòng 1',copy);
 }
 function display(){
   stop();clearTimeout(draftTimer);
   if(s.stage==='intro')intro();
   else if(s.stage==='mini')mini();
   else if(['summary','review'].includes(s.stage))summary();
   else card();
 }
 function onClick(ev){
  const key=ev.target.closest('[data-study]')?.dataset.study;if(!key||!live())return;
  ev.preventDefault();ev.stopPropagation();
  const n=Number(key.slice(-1));
  if(key==='cancel'){close();cancel?.();return;}
  if(key==='gap'){
    if(!player?.src)return notify('Đang tải âm thanh…');
    player.currentTime=Math.max(0,listen.next()-.15);
    player.play().catch(()=>notify('Hãy nhấn phát trên thanh nghe.'));
    return;
  }
  if(key==='play'){play();return;}
  if(key.startsWith('snippet')){play(n);return;}
  if(key==='reload-audio'){stop();attachPlayer();return;}
  if(blocking)return;
  if(key==='retry'){void requestStep('inspect');return;}
  if(key==='compare'||key==='miss'){void requestStep('compare',{text:key==='miss'?'':q('[data-word]').value});return;}
  if(key.startsWith('pick')){void requestStep('pick',{choice:n});return;}
  if(key.startsWith('mark')){
    const marks=s.marks.includes(n)?s.marks.filter(i=>i!==n):[...s.marks,n];
    if(marks.length>2){notify('Bạn đã chọn hai cụm. Bỏ một dấu trước khi chọn thêm.');return;}
    void requestStep('mark',{marks});return;
  }
  if(key==='finish'){void requestStep(key,{marks:s.marks});return;}
  if(key.startsWith('ack')){void requestStep('ack',{item:n,answers:selections(),seek:player?.currentTime||0});return;}
  if(key==='check'){void requestStep(key,{answers:selections(),seek:player?.currentTime||0});return;}
  void requestStep(key);
 }
 app.addEventListener('click',onClick,{signal});
 app.addEventListener('input',e=>{if(e.target.matches('[data-word]'))scheduleDraft();},{signal});
 document.addEventListener('visibilitychange',()=>{if(document.hidden){halt();void saveDraft();}else updateTime();},{signal});
 window.addEventListener('pagehide',()=>{halt();void saveDraft();},{signal});
 clockTimer=setInterval(updateTime,200);
 app.innerHTML='<section class="card card-pad" role="status">Đang mở phần chuẩn bị…</section>';
 void requestStep('inspect');
 return close;
}
