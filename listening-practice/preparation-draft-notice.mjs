// A late answer must not dismiss an unrelated retry action or claim that
// edits typed after this draft left the device have already been saved.
export function preparationDraftNotice(findNotice) {
 let revision=0,failedButton=null,confirmation=null;
 return {
  changed(){
   revision++;
   if(!confirmation)return;
   const notice=findNotice();
   // Keep the line box while editing, without announcing an unconfirmed save.
   if(notice?.firstChild===confirmation){
    notice.textContent='\u00a0';
    confirmation=notice.firstChild;
   }else confirmation=null;
  },
  isRetry(button){return !!failedButton&&button===failedButton;},
  capture(){return revision;},
  failed(){
   confirmation=null;
   failedButton=findNotice()?.querySelector('[data-study="retry"]')??null;
  },
  saved(sent){
   if(sent!==revision||(!failedButton&&!confirmation))return;
   const notice=findNotice();
   if(confirmation){
    if(notice?.firstChild!==confirmation)return;
   }else if(notice?.querySelector('[data-study="retry"]')!==failedButton)return;
   // A shorter confirmation must not shift the field under the caret.
   const height=notice.getBoundingClientRect().height;
   notice.style.minHeight=height+'px';
   notice.textContent='Đã lưu tiến độ.';
   confirmation=notice.firstChild;
   failedButton=null;
  }
 };
}

// Audio and draft replies arrive independently. Neither owns the other retry.
export function preparationNoticeMarkup(){
 return '<p class="small" data-study-notice role="status"></p><p class="small" data-study-audio role="status" hidden></p>';
}
export function showPreparationAudioFailure(q,link){
 const audio=q('[data-study-audio]');
 if(!audio)return;
 audio.innerHTML='Chưa tải được audio. '+link('Thử lại','reload-audio');
 audio.hidden=false;
}
export function clearPreparationAudioFailure(q){
 const audio=q('[data-study-audio]');
 if(!audio)return;
 audio.hidden=true;
 audio.textContent='';
}

// Only compare answers from the same editable step. Recheck revision on save.
export function comparePreparationDraft(before,remote,local){
 if(before.stage!==remote.stage||before.index!==remote.index||
    !!before.guided!==!!remote.guided||before.audio?.id!==remote.audio?.id)return null;
 if(!Number.isSafeInteger(remote.revision)||remote.revision<before.revision)throw Error('Chưa đọc được phiên bản mới. Hãy thử lại.');
 let saved;
 if(remote.stage==='fill'){
  if(typeof remote.typed!=='string'||typeof local!=='string')throw Error('Chưa đọc được cụm đã lưu. Hãy thử lại.');
  saved=remote.typed;
 }else if(remote.stage==='mini'){
  if(remote.complete||remote.score===4||remote.checks!==before.checks||
     JSON.stringify(remote.checked)!==JSON.stringify(before.checked))return null;
  const valid=a=>Array.isArray(a)&&a.length===4&&a.every(v=>typeof v==='string'&&/^[A-F]?$/.test(v));
  if(!valid(local)||!valid(remote.answers))throw Error('Chưa đọc đủ bốn câu. Hãy thử lại.');
  saved=remote.answers;
 }else return null;
 return {saved,local,same:JSON.stringify(saved)===JSON.stringify(local)};
}

export function choosePreparationDraft(app,pair,signal,choose){
 const dialog=document.createElement('dialog');
 dialog.className='card card-pad study-card';
 dialog.style.cssText='width:min(92vw,32rem);max-height:80dvh;overflow:auto;margin:auto;overflow-wrap:anywhere';
 dialog.setAttribute('aria-label','Đối chiếu bản nháp');
 const heading=document.createElement('h2');
 heading.tabIndex=-1;heading.autofocus=true;
 heading.textContent='Bạn muốn dùng bản nào?';
 const note=document.createElement('p');
 note.textContent='Hai bản khác nhau. Bài đang tạm dừng lưu cho đến khi bạn chọn.';
 dialog.append(heading,note);
 const finish=()=>{dialog.close();dialog.remove();signal.removeEventListener('abort',finish);};
 const options=pair.alternatives?pair.alternatives.map((value,i)=>[i,'Nháp trên thiết bị'+(pair.alternatives.length>1?' '+(i+1):''),'Dùng và lưu nháp này',value]):
  [['local','Trên thiết bị này','Lưu bản đang gõ',pair.local]];
 options.push(['saved','Trên máy chủ','Dùng bản đã lưu',pair.saved]);
 for(const [source,title,action,value] of options){
  const box=document.createElement('section');
  box.className='study-tip';
  const label=document.createElement('strong'),text=document.createElement('p'),button=document.createElement('button');
  label.textContent=title;
  text.style.whiteSpace='pre-wrap';
  text.textContent=Array.isArray(value)?value.map((v,i)=>(i+1)+'. '+(v||'Chưa chọn')).join(' · '):value||'Chưa nhập';
  button.type='button';button.className='study-choice';button.textContent=action;
  button.onclick=()=>{if(!dialog.open||signal.aborted)return;finish();choose(source);};
  box.append(label,text,button);dialog.append(box);
 }
 dialog.addEventListener('cancel',event=>event.preventDefault());
 signal.addEventListener('abort',finish,{once:true});
 app.append(dialog);dialog.showModal();
}

export function createPreparationResolver({app,signal,q,selections,draftNotice,clearDraft,adopt,active,display,saveDraft,inspect,device,notify}){
 const remember=preparationAnswerFocus(app,signal);
 let comparing=false,batch={};
 // A queued answer belongs to the state that produced it. Never let an
 // intermediate answer borrow the revision returned by a later inspection.
 function guard(action){
  const captured=batch;
  return ()=>action!=='draft'||captured===batch;
 }
 function compareReply(before,data){
  const local=before.stage==='fill'?q('[data-word]')?.value:selections();
  const pair=comparePreparationDraft(before,data,local);
  if(!pair){comparing=false;return false;}
  batch={};
  clearDraft();
  adopt(data);
  if(pair.same){
   device?.confirm(data);
   comparing=false;
   draftNotice.saved(draftNotice.capture());
   return true;
  }
  comparing=true;
  const restore=remember();
  choosePreparationDraft(app,pair,signal,source=>{
   if(!active(data))return;
   comparing=false;
   clearDraft();
   if(source==='saved'){
    device?.forgetCurrent(data);
    if(data.stage==='fill'){
     q('[data-word]').value=pair.saved;
     draftNotice.saved(draftNotice.capture());
    }else{display();draftNotice.saved(draftNotice.capture());}
   }else void saveDraft();
   restore();
  });
  return true;
 }
 function offerRecovery(data){
  const records=device.read(data);
  if(!records.length)return;
  const choices=[];
  for(const {value} of records)if(!choices.some(item=>JSON.stringify(item)===JSON.stringify(value)))choices.push(value);
  comparing=true;
  batch={};
  clearDraft();
  const pair={saved:data.stage==='fill'?data.typed:data.answers,alternatives:choices};
  choosePreparationDraft(app,pair,signal,source=>{
   if(!active(data))return;
   comparing=false;
   clearDraft();
   // A newly opened tab has no input history. Return to the answer
   // the learner just compared, with the existing enabled-field fallback.
   const compared=source==='saved'?choices[0]:choices[source];
   const restore=remember(data.stage==='fill'?0:compared.findIndex((value,i)=>value!==pair.saved[i]));
   if(source==='saved'){
    device.discard(records);
    notify('Đã dùng bản trên máy chủ.');
    restore();
    return;
   }
   const value=choices[source];
   if(data.stage==='fill')q('[data-word]').value=value;
   else display({...data,answers:value});
   device.remember(data,value,records);
   draftNotice.changed();
   restore();
   void saveDraft();
  });
 }
 function inspectFailedDraft(){
  if(comparing)return;
  clearDraft();
  comparing=true;
  inspect();
 }

 return {offerRecovery,guard,compareReply,inspectFailedDraft,busy:()=>comparing,reset(){comparing=false;}};
}

// A retry button can disappear on confirmation. Remember the edited answer
// before opening the dialog, including selects recreated by Mini Listening.
export function preparationAnswerFocus(app,signal){
 const selector='[data-word],.study-exam select';
 let last;
 app.addEventListener('input',event=>{
  if(event.target.matches(selector))last=event.target;
 },{capture:true,signal});
 return preferred=>{
  const index=preferred??Array.from(app.querySelectorAll(selector)).indexOf(last);
  return ()=>{
   if(signal.aborted)return;
   const fields=Array.from(app.querySelectorAll(selector));
   const target=fields[index]&&!fields[index].disabled?fields[index]:fields.find(field=>!field.disabled);
   if(!target)return;
   target.focus({preventScroll:true});
   const rect=target.getBoundingClientRect();
   const viewport=target.ownerDocument.defaultView;
   const top=viewport.visualViewport?.offsetTop??0;
   if(rect.top<top||rect.bottom>top+(viewport.visualViewport?.height??viewport.innerHeight))
    target.scrollIntoView({block:'nearest'});
  };
 };
}

export function sameHiddenDraft(state,payload,listened){
 if(state.stage==='fill')return typeof payload.text==='string'&&payload.text===state.typed;
 if(state.stage!=='mini'||!Array.isArray(payload.answers)||payload.answers.length!==4)return false;
 return payload.seek===(state.seek??0)&&JSON.stringify(payload.answers)===JSON.stringify(state.answers)&&
  (listened===undefined||JSON.stringify(listened)===JSON.stringify(state.listened??[]));
}

// Applying an answer must not restart audio or rebuild the exercise.
export function updateMiniSelections(app,data,refresh){
 const fields=Array.from(app.querySelectorAll('.study-exam select'));
 if(fields.length===1&&data.guided&&data.checks){
  const i=data.feedback.findIndex(item=>!item.ok&&!item.seen);
  if(i>=0){fields[0].value=data.answers[i];fields[0].refreshLabel?.();return;}
 }
 if(fields.length===4){
  fields.forEach((field,i)=>{
   field.value=data.answers[i];
   field.refreshLabel?.();
  });
 }
 refresh();
}

// A player without usable metadata reports zero even if the lesson has
// a saved position. Only a ready player can intentionally seek to zero.
export function preparationSeek(player,state){
 if(player?.readyState>0&&!player.error)return player.currentTime;
 return state.seek??0;
}

// A page writes only its own slot. Keep older slots until the learner
// compares them after a successful inspection for this exact owner and step.
export function preparationKey(owner,s){
 if(!owner||!s||!['fill','mini'].includes(s.stage))return null;
 const parts=[owner.binding,owner.student,owner.classCode,owner.lesson,owner.attempt,s.audio?.sha256];
 if(!parts.every(v=>typeof v==='string'&&v.trim()))return null;
 if(!Number.isSafeInteger(s.index)||s.index<0||!Number.isSafeInteger(s.revision)||s.revision<0)return null;
 if(s.stage==='mini'&&(s.complete||s.score===4||!Number.isSafeInteger(s.checks)||s.checks<0))return null;
 return 'listening:preparation:v1:'+JSON.stringify([...parts,owner.assignment??null,s.stage,s.index,!!s.guided,s.checks??0,s.checked??[]])+':';
}

function usable(s,value){
 if(s.stage==='fill')return typeof value==='string'&&value.length<=140;
 if(!Array.isArray(value)||value.length!==4)return false;
 const focus=s.feedback?.findIndex(x=>!x.ok&&!x.seen);
 return value.every((v,i)=>{
  if(typeof v!=='string'||!/^[A-F]?$/.test(v))return false;
  if(!s.checks)return true;
  const locked=s.guided?i!==focus:!!s.feedback?.[i]?.ok;
  return !locked||v===s.answers[i];
 });
}
const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
export function preparationDeviceDraft(owner,notify,storage=()=>window.localStorage){
 let warned=false;
 function warn(){
  if(warned)return;
  warned=true;
  notify('Không giữ được nháp trên thiết bị. Hãy giữ thẻ mở cho đến khi lưu xong.');
 }
 function slot(s){
  const key=preparationKey(owner,s);
  return key&&typeof owner.tab==='string'&&owner.tab.trim()?key+owner.tab:null;
 }
 // Other tabs remain recoverable until this choice is acknowledged.
 const pending=new Map();
 function remember(s,value,alternatives){
  try{
   const id=slot(s);
   if(!id||!usable(s,value))return warn();
   if(alternatives)pending.set(id,alternatives);
   storage().setItem(id,JSON.stringify({id,value,revision:s.revision}));
   return true;
  }catch{warn();}
 }
 function discard(items){
  try{
   const store=storage();
   for(const {key,raw} of items)if(store.getItem(key)===raw)store.removeItem(key);
  }catch{warn();}
 }
 function retire(key,raw){
  discard([{key,raw},...(pending.get(key)??[])]);
  pending.delete(key);
 }
 function confirm(s){
  try{
   const key=slot(s);
   if(!key)return;
   const raw=storage().getItem(key);
   if(!raw)return;
   const entry=JSON.parse(raw);
   if(entry.id===key&&entry.revision<=s.revision&&equal(entry.value,s.stage==='fill'?s.typed:s.answers))retire(key,raw);
  }catch{warn();}
 }
 function read(s){
  const found=[],confirmed=[];
  try{
   const prefix=preparationKey(owner,s);
   if(!prefix||!slot(s))return found;
   const store=storage();
   for(let i=0;i<store.length;i++){
    const key=store.key(i);
    if(!key?.startsWith(prefix))continue;
    const raw=store.getItem(key);
    let entry;
    try{entry=JSON.parse(raw);}catch{continue;}
    if(entry?.id!==key||!Number.isSafeInteger(entry.revision)||entry.revision<0||
       entry.revision>s.revision||!usable(s,entry.value))continue;
    if(!equal(entry.value,s.stage==='fill'?s.typed:s.answers))found.push({key,raw,value:entry.value});
    else confirmed.push({key,raw});
   }
  }catch{warn();}
  if(confirmed.length)discard(confirmed);
  return found;
 }
 function forgetCurrent(s){
  try{
   const key=slot(s);
   if(key)retire(key,storage().getItem(key));
  }catch{warn();}
 }
 return {remember,confirm,read,discard,forgetCurrent};
}
