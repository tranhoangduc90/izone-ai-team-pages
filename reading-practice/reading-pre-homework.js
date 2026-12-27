import {show14,gloss14} from './lesson14.js?v=2612p&retry=2712a';
const create = (tag,text='',className='') => Object.assign(document.createElement(tag),{textContent:text,className});
const action = (text,className,click) => {
 const node=create('button',text,className);
 node.type='button';node.addEventListener('click',click);
 return node;
};
const format = value => 'Từ vựng '+(value.correctVocabulary||0)+'/6 · Bài luyện '+(value.correctPractice||0)+'/4';

export function createPreHomeworkUi({request,app,identity,assigned=()=>'',frozen=()=>false}) {
 const control=(text,style,click)=>action(text,frozen()?(style==='primary'?'button':'button outline'):style,click);
 const css = document.createElement('link');
 css.rel='stylesheet';css.href='../reading-skills67/materials-beyond-concrete/materials-learning-support.css?v=20261211-gloss';
 document.head.append(css);
 const extra=document.createElement('link');
 extra.rel='stylesheet';extra.href='reading-pre-homework.css?v=20261217-1';document.head.append(extra);
 let sessionGeneration=0,mountGeneration=0,activeBinding='',saved,entryPassed=false,dialog,phaseRoot,requestInFlight;
 let lastGloss=null;
 const tooltip=create('span');tooltip.id='deep-sea-support-tooltip';tooltip.hidden=true;
 tooltip.setAttribute('role','tooltip');document.body.append(tooltip);
 function closeTooltip(){lastGloss?.removeAttribute('aria-describedby');lastGloss=null;tooltip.hidden=true;}
 function showTooltip(term){
  closeTooltip();const rect=term.getClientRects()[0];if(!rect)return;
  lastGloss=term;tooltip.textContent=term.dataset.meaning;tooltip.hidden=false;
  term.setAttribute('aria-describedby',tooltip.id);
  const top=rect.top-tooltip.offsetHeight-5;
  tooltip.style.top=(top<8?rect.bottom+5:top)+'px';
  tooltip.style.left=Math.max(8,Math.min(rect.left,window.innerWidth-tooltip.offsetWidth-8))+'px';
 }
 document.addEventListener('scroll',closeTooltip,true);
 document.addEventListener('keydown',event=>{if(event.key==='Escape')closeTooltip();});
 document.addEventListener('pointerdown',event=>{if(!event.target.closest('[data-deep-sea-gloss]'))closeTooltip();});
 window.addEventListener('resize',closeTooltip);
 function clear(){
  sessionGeneration++;mountGeneration++;
  activeBinding='';entryPassed=false;saved=null;phaseRoot=null;requestInFlight=null;
  closeTooltip();dialog?.close();
 }
 function scope(){
  const who=identity();
  const next=who?.bindingId?JSON.stringify([who.bindingId,who.studentRef,who.assignmentId,who.code,who.attemptId]):'';
  if(next!==activeBinding){clear();activeBinding=next;}
  return next;
 }
 function lessonState(refresh=false){
  const binding=scope();
  if(!binding)return Promise.resolve(null);
  if(!refresh&&saved)return Promise.resolve(saved);
  if(!refresh&&requestInFlight)return requestInFlight;
  const generation=sessionGeneration;
  const pending=request('/pre-homework').catch(error=>{
   if(identity()?.code!=='67-practice-reading_c21_t1_full_test'&&!frozen()&&error.status===404&&!error.code)return {needsSupport:false};
   throw error;
  }).then(data=>{
   if(scope()!==binding||generation!==sessionGeneration||pending!==requestInFlight)return null;
   saved=data;return data;
  }).finally(()=>{if(requestInFlight===pending)requestInFlight=null;});
  requestInFlight=pending;return pending;
 }
 function progressKey(data){return 'reading-practice-pre:'+JSON.stringify([identity().bindingId,data.version]);}
 function beginLesson(data,go){
  if(!scope()||!data?.done||data!==saved)return;
  entryPassed=true;dialog?.close();go();
 }
 function dialogFor(data,go,origin,force){
  if(dialog?.open||!scope()||data!==saved)return;
  const key=progressKey(data),generation=sessionGeneration,binding=activeBinding;
  let local=null;
  try{local=JSON.parse(localStorage.getItem(key));}catch{/* Progress remains server-backed. */}
  const channel=crypto.randomUUID(),food=frozen();
  const frame=create('iframe');
  frame.title=food?'Ôn từ vựng, điền một từ và phân biệt T/F/NG':'Ôn từ vựng và luyện cô đọng thông tin';
  frame.setAttribute('sandbox','allow-scripts');frame.referrerPolicy='no-referrer';
  const setup=JSON.stringify({channel,progress:local,reviewing:food&&data.done,version:data.version,
   confirmed:data.completed,solutions:data.solutions}).replaceAll('<','\\u003c');
  frame.srcdoc=data.document.replace('__MATERIALS_PRE_SETUP__',()=>setup);
  const box=dialog=create('dialog','','materials-pre-dialog');
  box.setAttribute('aria-labelledby','reading-pre-title');
  const top=create('div','','materials-pre-top'),title=create('h2','Pre-homework '+(food?'Frozen Food':'Deep Sea Mining'));
  title.id='reading-pre-title';title.tabIndex=-1;
  const status=create('p',format(data));status.setAttribute('role','status');
  const intro=create('div');intro.append(title,status);
  const footer=create('div','','materials-pre-actions');
  footer.append(control('Đóng','secondary',()=>box.close()));
  top.append(intro,footer);box.append(top,frame);document.body.append(box);
  const current=()=>scope()===binding&&sessionGeneration===generation;
  let saving=false;
  const listener=async event=>{
   if(!box.open||event.source!==frame.contentWindow||event.origin!=='null'||event.data?.channel!==channel||!current())return;
   const input=event.data;
   if(input.type==='close')box.close();
   if(input.type==='homework'&&saved?.done)beginLesson(saved,go);
   if(input.type==='save'&&input.progress){
    try{
     const raw=JSON.stringify(input.progress);
     if(raw.length<65536)localStorage.setItem(key,raw);
    }catch{/* Progress remains server-backed. */}
   }
   if(input.type!=='answer'||saving||input.version!==data.version)return;
   const {version,item,answer,evidence}=input;
   const reply=payload=>{
    if(box.open&&current())frame.contentWindow.postMessage({channel,type:'answer-result',id:input.id,...payload},'*');
   };
   saving=true;
   try{
    const value=await request('/pre-homework/answer',{version,item,answer,evidence});
    if(!current()||saved?.version!==version)return;
    saved={...saved,...value};status.textContent=format(saved);reply({value});
   }catch(error){
    if(!current())return;
    // A write may already have committed. Read once before prompting for a retry.
    const state=await lessonState(true).catch(()=>null);
    if(!current())return;
    if(state&&(!state.needsSupport||state.version!==version)){
     box.close();return;
    }
    if(state?.completed?.[item]){
     status.textContent=format(state);
     reply({value:{...state,document:undefined,correct:true,solution:state.solutions[item]}});
    }else reply({error:error.code==='NETWORK'?'Chưa kiểm tra được tiến độ. Em hãy nối mạng rồi thử lại.':error.message});
   }finally{
    saving=false;
    if(!box.open&&current()&&phaseRoot?.isConnected&&dialog===null)showSaved(go,force,true);
   }
  };
  window.addEventListener('message',listener);
  box.addEventListener('close',()=>{
   window.removeEventListener('message',listener);
   box.remove();if(dialog===box)dialog=null;
   if(!current())return;
   if(phaseRoot?.isConnected&&!entryPassed){
    if(saving){origin.disabled=true;origin.textContent='Đang kiểm tra tiến độ…';}
    else showSaved(go,force,true);
   }else if(origin.isConnected)origin.focus({preventScroll:true});
  },{once:true});
  box.showModal();title.focus();
 }
 function showSaved(go,force,focus=false){
  if(!saved?.needsSupport){entryPassed=true;go();return;}
  if(saved.lesson14){
   const binding=scope(),generation=sessionGeneration;
   show14({app,data:saved,assigned:assigned(),request,active:()=>binding===scope()&&generation===sessionGeneration,
    save:v=>saved=v,go:()=>beginLesson(saved,go),back:force&&identity()?.attemptId?go:null});return;
  }
  renderIntroduction(saved,go,force,focus);
 }
 function renderIntroduction(data,go,force,focus=false){
  const food=frozen();
  const section=create('section','','materials-pre-entry materials-intro');
  const title=create('h1','Chuẩn bị trước khi làm '+(food?'Frozen Food':'Deep Sea Mining'));
  section.append(title);
  const steps=create('div','','materials-intro-steps');
  const first=create('section','','materials-intro-step'),second=create('section','','materials-intro-step');
  first.append(create('h2','Bước 1 · Pre-homework'),create('p',food?
   'Ôn 6 cụm từ trong câu, luyện điền một từ và phân biệt TRUE, FALSE, NOT GIVEN.':
   'Ôn 6 nhóm từ rồi luyện cách cô đọng và tìm câu chứa thông tin.'));
  second.append(create('h2',food?'Bước 2 · Bài chính Frozen Food':'Bước 2 · Homework chính'),create('p',
   assigned()?assigned()+(/phút/.test(assigned())?'':' · 20 phút')+'. Chạm vào một số từ trong bài đọc để xem nghĩa. Đồng hồ bắt đầu khi em bấm Bắt đầu.':data.done?'Bài Reading thực chiến có chú giải từ vựng. Đồng hồ bắt đầu khi em bấm Bắt đầu.':'Hoàn thành Bước 1 để mở bài chính.'));
  steps.append(first,second);section.append(steps);
  const progress=create('p',format(data),'materials-intro-reminder');progress.setAttribute('role','status');section.append(progress);
  const buttons=create('div','','materials-pre-actions');
  if(data.done)buttons.append(control(food?'Vào bài chính':'Vào Homework chính','primary',()=>beginLesson(data,go)));
  let draft=false;
  if(food)try{draft=!!localStorage.getItem(progressKey(data));}catch{/* no local draft */}
  const open=control(data.done?'Ôn lại Pre-homework':draft||Object.keys(data.completed||{}).length?'Tiếp tục Pre-homework':'Bắt đầu Pre-homework',
   data.done?'secondary':'primary',event=>dialogFor(data,go,event.currentTarget,force));
  buttons.append(open);
  if(force&&identity()?.attemptId)buttons.append(control('Quay lại lần làm hiện tại','secondary',go));
  section.append(buttons);phaseRoot=section;app.replaceChildren(section);
  if(focus)open.focus({preventScroll:true});
 }
 function mounted(go,{force=false}={}){
  const binding=scope();
  if(!binding)return false;
  if(!force&&entryPassed)return false;
  if(!force&&saved?.needsSupport===false)return false;
  if(force){entryPassed=false;saved=null;}
  const generation=++mountGeneration;
  const loading=create('section','Đang kiểm tra phần chuẩn bị…','materials-pre-entry');
  app.replaceChildren(loading);
  lessonState(force).then(data=>{
   if(!loading.isConnected||generation!==mountGeneration||scope()!==binding||!data)return;
   showSaved(go,force);
  }).catch(error=>{
   if(!loading.isConnected||generation!==mountGeneration||scope()!==binding)return;
   loading.replaceChildren(create('p',error.message),control('Thử lại','primary',()=>mounted(go,{force:true})));
   if(force&&identity()?.attemptId)loading.append(control('Quay lại lần làm hiện tại','secondary',go));
  });
  return true;
 }
 function decorate(){
  const target=app.querySelector('#passage-scroll');
  if(!target)return;
  const binding=scope();
  lessonState().then(data=>{
   if(!target.isConnected||!binding||scope()!==binding||!data?.needsSupport||!data.glossary)return;
   if(data.lesson14)return gloss14(app,data.glossary,showTooltip,closeTooltip);
   const entries=Object.entries(data.glossary);
   if(!entries.length)return;
   for(const paragraph of target.querySelectorAll('.cbt-passage-paragraph p')){
    if(paragraph.dataset.deepSeaGlossReady)continue;
    paragraph.dataset.deepSeaGlossReady='true';
    for(const node of Array.from(paragraph.childNodes)){
     if(node.nodeType!==Node.TEXT_NODE)continue;
     const lower=node.data.toLowerCase(),matches=[];
     for(const [name,meaning] of entries){
      let start=0;
      while((start=lower.indexOf(name,start))>=0){
       const end=start+name.length;
       if(!/\w/.test(lower[start-1]||'')&&!/\w/.test(lower[end]||''))matches.push({start,end,meaning});
       start=end;
      }
     }
     if(!matches.length)continue;
     matches.sort((a,b)=>a.start-b.start||b.end-a.end);
     const fragment=document.createDocumentFragment();let start=0;
     for(const match of matches){
      if(match.start<start)continue;
      const term=create('span',node.data.slice(match.start,match.end));
      term.dataset.deepSeaGloss='';term.dataset.meaning=match.meaning;term.tabIndex=0;
      term.addEventListener('pointerenter',event=>{if(event.pointerType==='mouse')showTooltip(term);});
      term.addEventListener('pointerleave',event=>{if(event.pointerType==='mouse')closeTooltip();});
      term.addEventListener('focus',()=>showTooltip(term));term.addEventListener('blur',closeTooltip);
      term.addEventListener('click',()=>{if(window.getSelection()?.isCollapsed)showTooltip(term);});
      fragment.append(node.data.slice(start,match.start),term);start=match.end;
     }
     fragment.append(node.data.slice(start));node.replaceWith(fragment);
    }
   }
  }).catch(()=>{
   if(!target.isConnected||!binding||scope()!==binding||identity()?.code!=='67-practice-reading_c21_t1_full_test'||target.querySelector('.retry14'))return;
   const retry=control('Thử tải lại chú giải','secondary',()=>{retry.remove();decorate()});
   retry.classList.add('retry14');target.prepend(retry);
  });
 }
 return {mounted,decorate,clear};
}
