const create = (tag,text='',className='') => Object.assign(document.createElement(tag),{textContent:text,className});
const action = (text,className,click) => {
 const node=create('button',text,className);
 node.type='button';node.addEventListener('click',click);
 return node;
};
const format = value => 'Từ vựng '+(value.correctVocabulary||0)+'/6 · Bài luyện '+(value.correctPractice||0)+'/4';

export function createPreHomeworkUi({request,app,identity}) {
 const css = document.createElement('link');
 css.rel='stylesheet';css.href='../reading-skills67/materials-beyond-concrete/materials-learning-support.css?v=20261211-gloss';
 document.head.append(css);
 const extra=document.createElement('link');
 extra.rel='stylesheet';extra.href='reading-pre-homework.css?v=1';document.head.append(extra);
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
 function scope(){
  const next=identity()?.bindingId||'';
  if(next!==activeBinding){
   activeBinding=next;entryPassed=false;saved=null;requestInFlight=null;closeTooltip();
   sessionGeneration++;dialog?.close();
  }
  return activeBinding;
 }
 function lessonState(refresh=false){
  scope();
  if(!refresh&&saved)return Promise.resolve(saved);
  if(requestInFlight)return requestInFlight;
  const generation=sessionGeneration;
  requestInFlight=request('/pre-homework').catch(error=>{
   if(error.status===404&&!error.code)return {needsSupport:false};
   throw error;
  }).then(data=>{
   if(generation!==sessionGeneration)return null;
   saved=data;
   return data;
  }).finally(()=>{if(generation===sessionGeneration)requestInFlight=null;});
  return requestInFlight;
 }
 function progressKey(data){return 'reading-practice-pre:'+JSON.stringify([scope(),data.version]);}
 function beginLesson(data,go){
  if(!data.done||data!==saved)return;
  entryPassed=true;dialog?.close();go();
 }
 function dialogFor(data,go,origin){
  if(dialog?.open)return;
  const key=progressKey(data),generation=sessionGeneration;
  let local=null;
  try{local=JSON.parse(localStorage.getItem(key));}catch{/* Progress remains server-backed. */}
  const channel=crypto.randomUUID();
  const frame=create('iframe');
  frame.title='Ôn từ vựng và luyện cô đọng thông tin';
  frame.setAttribute('sandbox','allow-scripts');frame.referrerPolicy='no-referrer';
  const setup=JSON.stringify({channel,progress:local,reviewing:false,version:data.version,
   confirmed:data.completed,solutions:data.solutions}).replaceAll('<','\\u003c');
  frame.srcdoc=data.document.replace('__MATERIALS_PRE_SETUP__',()=>setup);
  dialog=create('dialog','','materials-pre-dialog');
  dialog.setAttribute('aria-labelledby','deep-sea-pre-title');
  const top=create('div','','materials-pre-top'),title=create('h2','Pre-homework Deep Sea Mining');
  title.id='deep-sea-pre-title';title.tabIndex=-1;
  const status=create('p',format(data));status.setAttribute('role','status');
  const intro=create('div');intro.append(title,status);
  const footer=create('div','','materials-pre-actions');
  const box=dialog;
  footer.append(action('Đóng','secondary',()=>box.close()));
  top.append(intro,footer);box.append(top,frame);document.body.append(box);
  const listener=async event=>{
   if(!box.open||event.source!==frame.contentWindow||event.origin!=='null'||event.data?.channel!==channel||generation!==sessionGeneration)return;
   const input=event.data;
   if(input.type==='close')box.close();
   if(input.type==='homework'&&saved?.done)beginLesson(saved,go);
   if(input.type==='save'&&JSON.stringify(input.progress).length<65536) {
    try{localStorage.setItem(key,JSON.stringify(input.progress));}catch{/* Progress remains server-backed. */}
   }
   if(input.type!=='answer')return;
   try{
    const {version,item,answer,evidence}=input;
    const result=await request('/pre-homework/answer',{version,item,answer,evidence});
    if(!box.open||generation!==sessionGeneration)return;
    saved={...saved,...result};status.textContent=format(saved);
    frame.contentWindow.postMessage({channel,type:'answer-result',id:input.id,value:result},'*');
   }catch(error){
    if(box.open&&generation===sessionGeneration)frame.contentWindow.postMessage({channel,type:'answer-result',id:input.id,error:error.message},'*');
   }
  };
  window.addEventListener('message',listener);
  box.addEventListener('close',()=>{
   window.removeEventListener('message',listener);
   box.remove();if(dialog===box)dialog=null;
   if(phaseRoot?.isConnected)renderIntroduction(saved,go);else origin?.focus({preventScroll:true});
  },{once:true});
  box.showModal();title.focus();
 }
 function renderIntroduction(data,go){
  const section=create('section','','materials-pre-entry materials-intro');
  const title=create('h1','Chuẩn bị trước khi làm Deep Sea Mining');
  section.append(title);
  const steps=create('div','','materials-intro-steps');
  const first=create('section','','materials-intro-step'),second=create('section','','materials-intro-step');
  first.append(create('h2','Bước 1 · Pre-homework'),create('p','Ôn 6 nhóm từ rồi luyện cách cô đọng và tìm câu chứa thông tin.'));
  second.append(create('h2','Bước 2 · Homework chính'),create('p',
   data.done?'Bài Reading thực chiến có chú giải từ vựng. Đồng hồ bắt đầu khi em bấm Bắt đầu.':'Hoàn thành Bước 1 để mở bài chính.'));
  steps.append(first,second);section.append(steps);
  const progress=create('p',format(data),'materials-intro-reminder');progress.setAttribute('role','status');section.append(progress);
  const buttons=create('div','','materials-pre-actions');
  if(data.done)buttons.append(action('Vào Homework chính','primary',()=>beginLesson(data,go)));
  buttons.append(action(data.done?'Ôn lại Pre-homework':Object.keys(data.completed||{}).length?'Tiếp tục Pre-homework':'Bắt đầu Pre-homework',
   data.done?'secondary':'primary',event=>dialogFor(data,go,event.currentTarget)));
  section.append(buttons);phaseRoot=section;app.replaceChildren(section);
 }
 function mounted(go,{force=false}={}){
  const binding=scope();
  if(!binding)return false;
  if(!force&&entryPassed)return false;
  if(!force&&saved?.needsSupport===false)return false;
  const generation=++mountGeneration;
  const loading=create('section','Đang kiểm tra phần chuẩn bị…','materials-pre-entry');
  app.replaceChildren(loading);
  lessonState(force).then(data=>{
   if(!loading.isConnected||generation!==mountGeneration||scope()!==binding||!data)return;
   if(!data.needsSupport){entryPassed=true;go();return;}
   renderIntroduction(data,go);
  }).catch(error=>{
   if(!loading.isConnected||generation!==mountGeneration)return;
   loading.replaceChildren(create('p',error.message),action('Thử lại','primary',()=>mounted(go,{force:true})));
  });
  return true;
 }
 function decorate(){
  const target=app.querySelector('#passage-scroll');
  if(!target)return;
  const binding=scope();
  lessonState().then(data=>{
   if(!target.isConnected||scope()!==binding||!data?.needsSupport||!data.glossary)return;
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
  }).catch(()=>{/* Access to an existing attempt survives a transient support reader failure. */});
 }
 return {mounted,decorate};
}
