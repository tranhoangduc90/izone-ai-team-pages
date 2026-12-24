// Mỗi lần mở phần ôn có trình phát và hàng đợi riêng. Máy chủ giữ bước, chấm và giới hạn thời gian.
import {preparationDeviceDraft,preparationSeek,sameHiddenDraft,updateMiniSelections,createPreparationResolver,preparationDraftNotice,preparationNoticeMarkup,showPreparationAudioFailure,clearPreparationAudioFailure} from './preparation-draft-notice.mjs?v=10';
export function mountPreparation({owner,app,hero,identityBar,footer,ui,request,clip,clock,ready,notify,cancel}){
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
 const msg=preparationNoticeMarkup;
 function updateTime(){
  if(!live()||!s||!deadline||!q('[data-study-clock]'))return;
  const ms=Math.max(0,deadline-performance.now());
  q('[data-study-clock]').textContent=clock(ms);
  if(!ms&&!(s.stage==='mini'&&s.score===4)&&!expiryPending){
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
 const draftNotice=preparationDraftNotice(()=>q('[data-study-notice]'));
 const device=preparationDeviceDraft(owner,notify);
 const resolver=createPreparationResolver({
  device,notify,
  app,signal,q,selections:()=>selections(),draftNotice,saveDraft,
  display:(value=s)=>updateMiniSelections(app,value,()=>miniFeedback()),
  clearDraft:()=>clearTimeout(draftTimer),adopt:data=>{s=data;},
  active:data=>live()&&s===data,inspect:()=>void requestStep('inspect',{},true,true)
 });
 app.addEventListener('input',event=>{
  if(!live()||!s)return;
  if(event.target.matches('[data-word]'))device.remember(s,event.target.value);
  else if(event.target.matches('.study-exam select'))device.remember(s,selections());
 },{capture:true,signal});
 function requestStep(action,payload={},quiet=false,retryDraft=false,onHide=false){
  if(resolver.busy()&&!retryDraft&&action!=='inspect')return Promise.resolve();
  const sent=draftNotice.capture(),canSend=resolver.guard(action);
  if(!live()||blocking&&action!=='inspect')return Promise.resolve();
  const stage=s?.stage,index=s?.index;
  if(!quiet){clearTimeout(draftTimer);halt();blocking=true;}
  async function send(){
   if(!canSend())return;
   if(onHide&&sameHiddenDraft(s,payload))return;
   if(resolver.busy()&&!retryDraft&&action!=='inspect')return;
   if(!live()||action!=='inspect'&&(stage!==s?.stage||index!==s?.index))return;
   const started=performance.now();
   const data=await request({action,...(s?{revision:s.revision}:{}),...payload},signal);
   if(!live())return;
   const moved=s?.stage!==data.stage||s?.index!==data.index;
   if(!moved&&(retryDraft||action==='draft'&&data.resynced)){
    deadline=performance.now()+data.remainingMs-Math.min(400,(performance.now()-started)/2);
    if(resolver.compareReply(s,data))return;
   }
   if(retryDraft)resolver.reset();
   s=data;
   if(data.stage==='ready'){close();ready(data);return;}
   deadline=performance.now()+data.remainingMs-Math.min(400,(performance.now()-started)/2);
   if(data.resynced)notify('Tiến độ vừa được cập nhật. Đã mở bước gần nhất.');
   if(quiet&&!moved&&!data.resynced){
    if(action==='heard')heardUpdate();
    if(action==='draft'){
     if(sent===draftNotice.capture())device.confirm(data);
     draftNotice.saved(sent);
    }
    return;
   }
   if(!moved&&data.stage==='mini'&&action==='check'&&!data.resynced){
    bindAnswers();miniFeedback();q('[data-feedback]')?.scrollIntoView({block:'nearest'});return;
   }
   display();
   if(moved)window.scrollTo(0,0);
   if(moved&&action==='inspect')resolver.offerRecovery(data);
   if(action==='pick')(q('[data-study="next"]')||q('[data-result]'))?.scrollIntoView({block:'nearest'});
  }
  queue=queue.then(send).catch(error=>{
   if(retryDraft)resolver.reset();
   showError(error);
   if(live()&&(action==='draft'||retryDraft))draftNotice.failed();
  }).finally(()=>{if(!quiet)blocking=false;});
  return queue;
 }
 function heardUpdate(){
  if(!s.heard)return;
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
     q('[data-track]').replaceChildren(p);
     p.onseeking=()=>{if(cut&&(p.currentTime<cut[0]-.01||p.currentTime>=cut[1]))cut=0;};
     p.ontimeupdate=()=>{
       if(!ok())return;
       if(cut&&p.currentTime>=cut[1]-.05)halt();
       if(Math.abs(p.currentTime-lastSeek)>2.5){lastSeek=p.currentTime;scheduleDraft();}
     };
     p.onpause=()=>{if(ok())scheduleDraft();};
     p.onplay=()=>{if(ok()&&!s.heard)void requestStep('heard',{},true);};
   }
   p.onended=()=>{if(ok())onPlaybackEnd();};
   let fallback=false;
   function showFailure(){
     if(!ok())return;
     showPreparationAudioFailure(q,link);
   }
   async function load(backup){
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
        clearPreparationAudioFailure(q);
        const play=q('[data-study="play"]');if(play)play.disabled=false;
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
   const body=`<section class="card study-card">${heading('01','Pre-homework · 8–10 phút')}<div class="method-grid">
    <section><h3>Vòng 1 · Học từng cụm</h3><p>Nghe và điền 4 cụm từ. Đối chiếu rồi chọn cách hiểu đúng bằng tiếng Việt.</p></section>
    <section><h3>Vòng 2 · Mini Listening</h3><p>Nghe một đoạn hội thoại và ghép 4 tài liệu với nhận xét. Bạn có thể nghe lại và tua tùy ý.</p></section>
   </div><p class="muted">Bạn có tối đa 15 phút cho cả hai vòng. Phần ôn không tính vào điểm bài chính.</p>
   ${button('Bắt đầu ôn →','start')}${msg()}</section>
   <section class="card study-card section">${heading('02','Homework chính · Part 3 và Part 4')}
   <p>20 câu · Khoảng 16 phút 40 giây. Bạn có thêm 30 giây đọc Part 3 trước khi nghe.</p></section>`;
   show(body,'Cambridge 21 · Test 1 · Listening','Nghe và học 4 cụm từ trước khi làm bài Listening.','BUỔI 15 · CHUẨN BỊ LÀM BÀI');
 }
 function card(){
   const playButton=button(s.heard?'▶ Nghe lại':'▶ Nghe audio','play','',true);
   let body=row(`<strong>Cụm ${s.index+1}/4</strong>`,countDown())+`<progress value="${s.index}" max="4" aria-label="Tiến độ vòng 1"></progress>`;
   if(s.stage==='fill'){
    body+=`<p class="study-en">${esc(s.prompt)}</p><p>Điền ${s.wordCount} từ.${s.index===1?' Từ có dấu gạch nối tính là một từ.':''}</p>
     ${playButton}<input data-word class="study-word" maxlength="140" autocomplete="off" spellcheck="false" aria-label="Cụm nghe được" placeholder="Nhập cụm bạn nghe được" value="${esc(s.typed)}">
     <div data-after-play class="study-line">${button('Đối chiếu','compare','',true)}</div>`;
   }else if(s.stage==='compare'){
    body+=`<p><strong>${norm(s.typed)===norm(s.phrase)?'✓ Chính xác':'Đối chiếu với cụm bên dưới'}</strong></p>
     <p>Bạn nghe được <b>${esc(s.typed||'Chưa nghe ra')}</b></p>
     <div class="study-tip"><strong class="study-en">${esc(s.phrase)}</strong><p>${esc(s.translation)}</p>${esc(s.note)}</div>
     <p class="study-en">${esc(s.prompt.replace('_____',s.phrase))}</p>${row(playButton,'<span data-after-play>Nghe lại khi nhìn thấy mặt chữ.</span>')}`;
   }else{
    body+=`<h3>Chọn cách hiểu đúng</h3><p>${esc(s.question)}</p>${playButton}`+
     s.choices.map((choice,i)=>`<button type="button" class="study-choice ${s.chosen===i?s.correct?'is-right':'is-wrong':''}" data-study="pick${i}" ${s.correct?'disabled':''}><strong>${'ABC'[i]}.</strong> ${esc(choice)}</button>`).join('')+
     (s.chosen==null?'':`<div data-result role="status" class="study-tip ${s.correct?'is-right':'is-wrong'}"><strong>${s.correct?'✓ Chính xác':'Chưa đúng · Thử lại nhé'}</strong><p>${esc(s.hint)}</p>${s.correct?'':'Bạn có thể nghe lại rồi chọn đáp án khác.'}</div>`)+
     (s.correct?button(s.index===3?'Xem lại vòng 1 →':'Cụm tiếp theo →','next'):'');
   }
   show('<section class="card study-card">'+body+msg()+'</section>','Học từng cụm','Nghe thử, đối chiếu và kiểm tra cách hiểu của bạn.','PRE-HOMEWORK · VÒNG 1');
   heardUpdate();attachPlayer();
 }
 const selections=()=>Array.from(app.querySelectorAll('.study-exam select'),e=>e.value);
 function saveDraft(onHide=false){
  if(!live()||!s||blocking)return;
  if(s.stage==='fill'&&q('[data-word]'))return requestStep('draft',{text:q('[data-word]').value},true,false,onHide);
  if(s.stage==='mini'&&s.score<4&&selections().length===4)return requestStep('draft',{answers:selections(),seek:preparationSeek(player,s)},true,false,onHide);
 }
 function scheduleDraft(){
  draftNotice.changed();
  clearTimeout(draftTimer);draftTimer=setTimeout(saveDraft,350);
 }
 function miniFeedback(){
  const answers=selections(),changed=answers.every(Boolean)&&answers.some((a,i)=>s.checked[i]!==a);
  q('[data-feedback]').innerHTML=(s.score===4?button('Xem kết quả →','summary'):
    button(s.checks?'Kiểm tra lại':'Kiểm tra đáp án','check','',!changed))+
   (s.checks?`<h3>Đúng ${s.score}/4 · ${s.score===4?'Hoàn thành':'Nghe lại và sửa các câu chưa đúng'}</h3>`+
   s.feedback.map((item,i)=>`<div class="study-tip ${item.ok?'is-right':'is-wrong'}"><strong>${i+1}. ${esc(s.group.questions[i].text)} · ${esc(s.checked[i])} · ${item.ok?'Chính xác':'Chưa đúng'}</strong><p>${esc(item.message)}</p>${link('▶ Nghe lại đoạn này','snippet'+i)}</div>`).join(''):'');
 }
 function bindAnswers(){
  app.querySelectorAll('.study-exam select').forEach((el,i)=>{
   el.value=s.answers[i];el.disabled=!!s.feedback[i]?.ok;
   el.oninput=e=>{e.stopPropagation();scheduleDraft();miniFeedback();};
  });
 }
 function mini(){
  const html=ui.groupsHtml([s.group],{answers:Object.fromEntries(s.answers.map((v,i)=>[i+1,v]))},()=>'',{practiceLayout:true});
  show(`<section class="card study-card study-exam">${row('<strong>Nghe và tua tùy ý</strong>',countDown())}
    <div data-track></div>${msg()}<div class="study-matching">${html}</div><div data-feedback role="status"></div></section>`,
    'Mini Listening · Cycling in cities','Nghe hai sinh viên nhận xét về bốn tài liệu. Ghép mỗi tài liệu với một nhận xét.','PRE-HOMEWORK · VÒNG 2');
  bindAnswers();miniFeedback();attachPlayer();
 }
 function summary(){
  const last=s.stage==='summary';
  const copy=last?`Đã học đúng ${s.learned}/4 cụm · Mini Listening ${s.score}/4. Đánh dấu tối đa hai cụm còn chưa chắc.`:
    'Đúng 4/4 cụm. Ở vòng tiếp theo, hãy vận dụng những cụm này trong một cuộc hội thoại ngắn.';
  const rows=s.cards.map((c,i)=>{
   const marked=s.marks.includes(i);
   const detail=!c.learned?'Chưa hoàn thành vòng 1':c.applied===null?'Chưa kiểm tra trong hội thoại':c.applied?'Đã vận dụng đúng':'Chưa trả lời đúng trong hội thoại';
   return `<article class="study-tip"><strong class="study-en">${esc(c.phrase)}</strong><p>${esc(c.translation)}</p>
     ${last?row('<span>'+detail+'</span>',`<button type="button" class="text-button" aria-pressed="${marked}" data-study="mark${i}">${marked?'★ Đã đánh dấu':'☆ Chưa chắc'}</button>`):esc(c.note)}</article>`;
  }).join('');
  show(`<section class="card study-card">${last?'':row('<strong>Vòng 1</strong>',countDown())}${rows}
    ${last?button('Sang phần chuẩn bị →','finish'):button('Sang vòng 2 →','mini')}${msg()}</section>`,
    last?(s.expired?'Đã hết thời gian ôn':'Kết quả Mini Listening'):'Đối chiếu vòng 1',copy);
 }
 function display(){
   resolver.reset();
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
  if(key==='play'){play();return;}
  if(key.startsWith('snippet')){play(n);return;}
  if(key==='reload-audio'){stop();attachPlayer();return;}
  if(blocking)return;
  if(key==='retry'&&draftNotice.isRetry(ev.target.closest('[data-study]'))){
   resolver.inspectFailedDraft();return;
  }
  if(key==='retry'){void requestStep('inspect');return;}
  if(key==='compare'||key==='miss'){void requestStep('compare',{text:key==='miss'?'':q('[data-word]').value});return;}
  if(key.startsWith('pick')){void requestStep('pick',{choice:n});return;}
  if(key.startsWith('mark')){
    const marks=s.marks.includes(n)?s.marks.filter(i=>i!==n):[...s.marks,n];
    if(marks.length>2){notify('Bạn đã chọn hai cụm. Bỏ một dấu trước khi chọn thêm.');return;}
    void requestStep('mark',{marks});return;
  }
  if(key==='finish'){void requestStep(key,{marks:s.marks});return;}
  if(key==='check'){void requestStep(key,{answers:selections(),seek:preparationSeek(player,s)});return;}
  void requestStep(key);
 }
 app.addEventListener('click',onClick,{signal});
 app.addEventListener('input',e=>{if(e.target.matches('[data-word]'))scheduleDraft();},{signal});
 document.addEventListener('visibilitychange',()=>{if(document.hidden){halt();clearTimeout(draftTimer);void saveDraft(true);}else updateTime();},{signal});
 window.addEventListener('pagehide',()=>{halt();clearTimeout(draftTimer);void saveDraft(true);},{signal});
 clockTimer=setInterval(updateTime,200);
 app.innerHTML='<section class="card card-pad" role="status">Đang mở phần chuẩn bị…</section>';
 void requestStep('inspect');
 return close;
}
