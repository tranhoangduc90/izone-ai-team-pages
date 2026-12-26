/* UI adapter for Butterflies only. The Homework engine still owns all 42 fields. */
(function(){
 'use strict';
 const one=selector=>document.querySelector(selector);
 const all=selector=>[...document.querySelectorAll(selector)];
 const make=(tag,cls,text)=>{
   const item=document.createElement(tag);
   if(cls)item.className=cls;
   if(text)item.textContent=text;
   return item;
 };
 const action=(text,click,cls)=>{
   const item=make('button',cls,text);
   item.type='button';item.addEventListener('click',click);
   return item;
 };
 const tree=window.ButterfliesTree,pre=window.ButterfliesPreparation;
 const T='TRUE',F='FALSE',N='NOT GIVEN';
 const currentVersion='butterflies-tfng-l12-20261216-v2';
 const mobile=()=>matchMedia('(max-width:800px), (max-width:1000px) and (max-height:500px)').matches;
 let active=false,engine,flow,view,post,viewKey,restoring=false,writing=false,queued=false,conflict=false;
 let timer,tip,lastControl,helping=false,firstRender=true,draftBookmark,resumeView=false;
 function errorMessage(error){
   const code=error?.code||error?.message;
   if(code==='BUTTERFLIES_CLASSIFICATION_UNAVAILABLE')
     return 'Chưa kiểm tra được thông tin lớp để mở bài. Bài đã lưu của em vẫn được giữ. Hãy tải lại trang sau ít phút.';
   if(code==='BUTTERFLIES_PRE_REQUIRED')return 'Em cần hoàn thành Pre-homework trước khi vào bài chính. Hãy mở lại bài từ nút Reading trong Docs.';
   if(code==='LESSON_VERSION_CHANGED')return 'Bài đang mở đã có phiên bản mới. Hãy giữ lại nội dung chưa lưu và tải lại trang.';
   if(code?.startsWith?.('BUTTERFLIES_'))return 'Chưa lấy được phiên bản bài học của em. Hãy tải lại để thử lại.';
   return error.message;
 }
 const canSaveView=()=>active&&flow&&!engine.teacher&&engine.current().state.status==='draft'&&!pre.isOpen;
 function saveView() {
   if(!canSaveView()||restoring||conflict)return;
   try{localStorage.setItem(viewKey,JSON.stringify({revision:flow.viewRevision,view}))}catch{}
   clearTimeout(timer); queued=true;
   timer=setTimeout(sendView,800);
 }
 async function sendView(){
   if(!queued||writing||conflict||!post||!flow)return;
   queued=false;writing=true;
   const sent=JSON.stringify(draftBookmark||view);
   try{
     const result=await post({action:'view',view:JSON.parse(sent),revision:flow.viewRevision,runNo:flow.runNo,requestId:crypto.randomUUID()});
     flow.viewRevision=result.revision;
     if(sent===JSON.stringify(draftBookmark||view)){
       try{localStorage.removeItem(viewKey)}catch{}
     }else saveView();
   }catch(error){
     if(error.status===409){
       conflict=true;
       engine.toast('Vị trí đọc đã thay đổi ở tab khác. Tải lại để đồng bộ vị trí.');
     }else queued=true;
   }finally{writing=false}
 }
 function page(q,remember=true) {
   if(!active||!Number.isInteger(q)||q<1||q>6)return;
   const previous=view.page;
   view.page=q;
   const label=one('#app .bf-location');
   if(label)label.textContent='Câu '+q+'/6';
   all('#app .tfng-question').forEach((el,i)=>{el.hidden=i+1!==q});
   all('#app [data-question]').forEach(b=>{
     if(+b.dataset.question===q)b.setAttribute('aria-current','step');
     else b.removeAttribute('aria-current');
   });
   const summary=one('#app .result-summary');
   if(summary)summary.hidden=q!==1;
   let bar=one('#pages');
   if(!bar){
     bar=make('nav');bar.id='pages';bar.setAttribute('aria-label','Làm từng câu');
     one('#pane-questions').append(bar);
   }
   const n=make('span',null,'Câu '+q+' / 6');
   n.setAttribute('aria-live','polite');bar.replaceChildren(n);
   if(q>1)bar.append(action('← Trước',()=>engine.jump(q-1)));
   bar.append(q===6?action('Rà soát',engine.review,'go'):action('Next →',()=>engine.jump(q+1),'go'));
   if(remember){
     if(q!==previous){view.questions=0;delete view.focus}
     one('#scroll-questions').scrollTop=0;
     view.pane='questions';
     saveView();
   }
   all('#question-'+q+' textarea').forEach(engine.grow);
 }
 function help(i) {
   const {content,state}=engine.current(),q=content.questions[Math.floor(i/3)],m=q.chunks[i%3];
   const input=one('[data-target="'+m.labelTarget+'"]');
   // Dismissing help returns to the same fragment. A deliberate switch to the
   // passage or the evidence workflow has its own destination.
   const origin=lastControl;
   const dialog=one('#pop');
   let navigating=false;
   if(dialog&&canSaveView()&&origin?.isConnected&&
       [m.labelTarget,m.evidenceTarget].includes(origin.dataset.target)){
     dialog.addEventListener('close',()=>{
       if(navigating||dialog.open||!origin.isConnected||!origin.offsetWidth||
          !canSaveView()||engine.current().state!==state)return;
       if(document.activeElement===document.body||document.activeElement.matches('.assist')){
         origin.focus({preventScroll:true});
       }
     },{once:true});
   }
   tree.show({fragment:m.text,title:'Câu '+q.number+' · Mảnh '+m.number,
     need:m.informationNeed,stop:content.questions[q.number]?.leader,
     path:state.status==='draft'?view.paths[i]||'':'',locked:!engine.writable(),
     change:({path,value})=>{
       if(!engine.writable()||!input.isConnected||engine.current().state!==state)return;
       view.paths[i]=path;
       if(value){
         helping=true;
         try{input.value=value;input.dispatchEvent(new Event('change',{bubbles:true}))}
         finally{helping=false}
         refresh();
       }
       saveView();
     },
     back:()=>{navigating=true;engine.locate(m.evidenceTarget)},
     read:()=>{navigating=true;engine.pane('passage');const passage=one('#scroll-passage');passage.tabIndex=-1;passage.focus({preventScroll:true});engine.toast('Dò tiếp rồi mở lại sơ đồ ở mảnh đang làm.')}
   });
 }
 function warning(q,state){
   const labels=q.chunks.map(m=>state.answers[m.labelTarget]),answer=state.answers[q.targets.conclusion];
   if(labels.includes(F)&&labels.includes(N))return 'Có cả F và NG. Hãy kiểm tra lại chức năng từng mảnh.';
   if(labels.every(Boolean)&&answer&&answer!==(labels.includes(F)?F:labels.includes(N)?N:T))return 'Kết luận chưa khớp với ba nhãn.';
   if(!labels.every(Boolean)&&answer)return 'Hãy kiểm đủ ba mảnh trước khi kết luận.';
   return '';
 }
 function refresh(){
   if(!active||!engine||!one('#pages'))return;
   const {content,state}=engine.current(),v2=content.version===currentVersion;
   for(const q of content.questions){
     const section=one('#question-'+q.number);
     if(!section)continue;
     const flag=one('#app [data-question="'+q.number+'"]');
     flag?.classList.toggle('doneQ',Object.values(q.targets).every(id=>state.answers[id]?.trim()));
     const logic=section.querySelector('.logic');
     if(logic){
       const text=v2&&engine.writable()?warning(q,state):'';
       if(logic.textContent!==text)logic.textContent=text;
       logic.hidden=!text;
     }
     for(const m of q.chunks){
       const label=state.answers[m.labelTarget],textarea=section.querySelector('[data-target="'+m.evidenceTarget+'"]');
       const note=textarea?.parentElement.querySelector('.bf-hint');
       if(!note)continue;
       const hint=v2?tree.prompts[[T,F,N].indexOf(label)+1]:tree.prompts[0];
       if(textarea.placeholder!==hint)textarea.placeholder=hint;
       if(note.textContent!==hint)note.textContent=hint;
       note.hidden=!v2||!engine.writable()||![F,N].includes(label)||!textarea.value;
     }
   }
 }
 function dismissTip(){
   if(tip){tip.remove();tip=null}
 }
 function meaning(word,text){
   if(window.getSelection()?.toString())return;
   dismissTip();tip=make('span','bf-definition',text);tip.setAttribute('role','tooltip');
   document.body.append(tip);
   const a=word.getBoundingClientRect(),r=tip.getBoundingClientRect();
   tip.style.left=Math.max(6,Math.min(innerWidth-r.width-6,a.left+(a.width-r.width)/2))+'px';
   tip.style.top=Math.max(4,a.top>r.height+12?a.top-r.height-6:a.bottom+6)+'px';
 }
 function glossary(dictionary){
   if(!dictionary||engine.teacher)return;
   const group=Object.keys(dictionary).sort((a,b)=>b.length-a.length).map(t=>t.replace(/[.*+?^$()|[\]\\]/g,'\\$&')).join('|');
   if(!group)return;
   const pattern=new RegExp('\\b('+group+')\\b','gi');
   for(const p of all('#scroll-passage .passage-text p')){
     const value=p.textContent,parts=value.split(pattern);
     if(parts.length===1)continue;
     p.replaceChildren();
     parts.forEach((text,index)=>{
       const gloss=index%2?dictionary[text.toLowerCase()]:null;
       if(!gloss){p.append(document.createTextNode(text));return}
       const word=make('span','bf-word',text);
       word.tabIndex=0;
       word.setAttribute('aria-label',text+' · '+gloss);
       word.addEventListener('pointerenter',ev=>{if(ev.pointerType==='mouse'&&!ev.buttons)meaning(word,gloss)});
       word.addEventListener('pointerleave',ev=>{if(ev.pointerType==='mouse')dismissTip()});
       word.addEventListener('focus',()=>meaning(word,gloss));
       word.addEventListener('blur',dismissTip);
       word.addEventListener('click',()=>meaning(word,gloss));
       word.addEventListener('keydown',e=>{if(['Enter',' '].includes(e.key)){e.preventDefault();meaning(word,gloss)}});
       p.append(word);
     });
   }
 }
 function bind(data,actions) {
   engine=actions;flow=data.butterflies;
   active=!!flow||!!(data.teacher&&data.content?.questions?.[0]?.chunks?.[0]?.informationNeed);
   if(!active)return;
   // The shared notes panel already calls this hook before scrolling to its mark.
   // With pagination, reveal the annotated question first. Passage notes keep the current question.
   if(window.ReadingInteractionBridge)window.ReadingInteractionBridge.revealAnnotation=note=>{
     const match=/^tfng-question-([1-6])$/.exec(note.rootKey);
     if(active&&match)engine.jump(Number(match[1]));
   };
   viewKey=['reading67-butterflies-view',data.identity.ownerId,data.identity.courseId,data.content.code,flow?.runNo].join(':');
   view={page:1,paths:[],reading:0,questions:0,pane:'questions',...flow?.view};
   try{
     const local=JSON.parse(localStorage.getItem(viewKey)||'null');
     if(local&&flow&&local.revision===flow.viewRevision&&Array.isArray(local.view?.paths)&&
        Number.isInteger(local.view.page)&&local.view.page>0&&local.view.page<=6){view=local.view;resumeView=true}
   }catch{}
   engine.active(view.page);
 }
 function follow(side,element){
   element.addEventListener('scroll',()=>{
     dismissTip();
     if(!canSaveView()||restoring||!element.offsetWidth)return;
     view[side]=Math.max(0,Math.round(element.scrollTop));
     saveView();
   },{passive:true});
 }
 function decorate(){
   if(!active||!one('#app .tfng-question'))return;
   const {content,state}=engine.current();
   const v2=content.version===currentVersion;
   const boot=firstRender;firstRender=false;restoring=true;
   // Reviewing a saved attempt should never overwrite the location of the editable draft.
   if(state.status!=='draft'&&!draftBookmark){
     draftBookmark=view;
     view=structuredClone(view);
   }else if(state.status==='draft'&&draftBookmark){
     view=draftBookmark;draftBookmark=null;engine.active(view.page);
   }
   all('#app .tfng-chunk').forEach((box,i)=>{
     const textarea=box.querySelector('textarea'),hint=make('div','hint bf-hint');
     hint.hidden=true;textarea.after(hint);
     const ask=action('Khó chọn T/F/NG? Bấm vào đây',()=>help(i),'assist');
     ask.setAttribute('aria-haspopup','dialog');box.append(ask);
     box.querySelector('select').addEventListener('change',()=>{
       if(!helping&&engine.writable()){view.paths[i]='';saveView()}
     });
   });
   all('#app .tfng-conclusion').forEach(box=>{const hint=make('div','logic hint warn');hint.hidden=true;box.append(hint)});
   const meta=one('#app .lesson-meta');
   meta?.append(make('span','bf-criteria',v2?'Tiêu chí mới · So chức năng và nội dung':'Lượt cũ · Giữ tiêu chí chấm trước đây'));
   if(!engine.teacher&&state.status==='draft'&&meta){
     const details=make('details','bf-info');
     const title=one('#app .lesson-head h1');
     const toggle=make('summary',null,'Bài '+content.lesson+' · Butterflies · Thông tin');
     title.before(details);
     details.append(toggle,title,meta);
     const label=one('#pane-questions .pane-heading h2');
     label.classList.add('bf-location');
     label.textContent='Câu '+view.page+'/6';
   }
   if(flow?.pre&&!engine.teacher){
     const review=action('Ôn lại Pre-homework',async()=>{
       lastControl=lastControl?.isConnected?lastControl:null;
       await sendView();
       if(!await pre.review('vocab'))engine.toast('Hãy lưu xong bản nháp trước khi mở lại phần ôn tập.');
     },'quiet bf-review');
     one('#pane-passage .pane-heading>div')?.append(review);
     const small=one('#pane-passage .pane-heading small');
     if(small)small.textContent=flow.assignedGloss?'Chạm vào một số từ trong bài đọc để xem nghĩa.':'Rê chuột hoặc chạm vào cụm có gạch chấm để xem nghĩa.';
     glossary(flow.glossary);
   }
   page(view.page,false);
   refresh();
   const left=one('#scroll-passage'),right=one('#scroll-questions');
   follow('reading',left);follow('questions',right);
   if(boot&&mobile())engine.pane(view.pane==='reading'?'passage':'questions');
   requestAnimationFrame(()=>{
     if(!left.isConnected)return;
     if(state.status==='draft'){
       left.scrollTop=view.reading;right.scrollTop=view.questions;
       if(boot&&mobile())scrollTo({top:view.pane==='reading'?view.reading:view.questions,behavior:'instant'});
       if(boot&&view.focus&&content.targets.some(t=>t.id===view.focus&&t.question===view.page)){
         const input=all('#app [data-target]').find(el=>el.dataset.target===view.focus);
         if(input?.offsetWidth)input.focus({preventScroll:true});
       }
     }
     restoring=false;
     if(resumeView&&canSaveView()){resumeView=false;saveView()}
   });
 }
 function validate(){
   if(!active)return true;
   const {content,state}=engine.current();
   if(content.version!==currentVersion)return true;
   const bad=content.questions.find(q=>warning(q,state));
   if(!bad)return true;
   engine.locate(bad.targets.conclusion);
   engine.toast('Câu '+bad.number+' · '+warning(bad,state));
   return false;
 }
 function guide(){
   if(!active)return false;
   const {content}=engine.current();
   const p=make('p',null,content.version===currentVersion?content.instruction:
     'Lượt này giữ tiêu chí trước đây. Em có thể mở sơ đồ ở từng mảnh để kiểm ý nghĩa và chức năng thông tin.');
   engine.modal('Cách làm T/F/NG',p.outerHTML);
   if(flow?.pre&&!engine.teacher){
     const btn=action('Xem 3 ví dụ',async()=>{engine.close();if(!await pre.review('models'))engine.toast('Hãy lưu xong bản nháp rồi thử lại.')},'primary');
     (one('#modal .modal-body')||one('#modal')).append(btn);
   }
   return true;
 }
 document.addEventListener('change',e=>{if(active&&e.target.matches('[data-target]'))refresh()});
 document.addEventListener('input',e=>{if(active&&e.target.matches('[data-target]'))queueMicrotask(refresh)});
 // Scroll only a newly focused field, after the browser's own Tab handling.
 function showField(field){
   if(!field||!one('#app .bf-info'))return;
   const part=field.closest('.tfng-chunk');
   const label=one('#app .bf-location');
   const parts=all('#question-'+view.page+' .tfng-chunk');
   if(label)label.textContent='Câu '+view.page+'/6'+(parts.includes(part)?' · Mảnh '+(parts.indexOf(part)+1)+'/3':'');
   requestAnimationFrame(()=>{
     if(document.activeElement!==field||!field.offsetWidth)return;
     const area=one('#scroll-questions');
     const top=one('#pane-questions .pane-heading').getBoundingClientRect().bottom+8;
     const bottom=Math.min(innerHeight,one('.study-footer').getBoundingClientRect().top,
       area.getBoundingClientRect().bottom)-8;
     if(bottom<=top)return;
     const rect=field.getBoundingClientRect();
     const dy=rect.top<top||rect.height>bottom-top?rect.top-top:Math.max(0,rect.bottom-bottom);
     if(Math.abs(dy)>0.5)(mobile()?window:area).scrollBy({top:dy,behavior:'instant'});
   });
 }
 document.addEventListener('focusin',e=>{
   if(!canSaveView()||!e.target.matches('[data-target]'))return;
   showField(e.target);
   view.focus=e.target.dataset.target;lastControl=e.target;saveView();
 });
 document.addEventListener('keydown',e=>{if(e.key==='Escape')dismissTip()});
 document.addEventListener('pointerdown',e=>{if(!e.target.closest('.bf-word'))dismissTip()});
 window.addEventListener('scroll',()=>{
   dismissTip();
   if(!canSaveView()||restoring||!mobile())return;
   view[view.pane]=Math.max(0,Math.round(scrollY));saveView();
 },{passive:true});
 document.addEventListener('visibilitychange',()=>{if(document.hidden)sendView()});
 window.addEventListener('online',sendView);
 window.addEventListener('butterflies:return',()=>{
   if(canSaveView()&&lastControl?.isConnected&&lastControl.offsetWidth)lastControl.focus({preventScroll:true});
 });
 window.ButterfliesUI={
   get active(){return active},
   bind,decorate,page,refresh,validate,guide,errorMessage,
   pane(name){if(canSaveView()&&!restoring){view.pane=name==='passage'?'reading':'questions';saveView()}},
   async load(lesson,save,read){
     post=save;
     return pre.resolve(lesson,save,read);
   },
   versionLabel(version){
     return active&&version?' · '+(version===currentVersion?'So chức năng và nội dung':'Tiêu chí cũ'):'';
   },
   clear(){active=false;flow=null;clearTimeout(timer);pre.stop();tree.close();dismissTip()}
 };
}());
