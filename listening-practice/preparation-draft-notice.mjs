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
 for(const [source,title,action] of [['local','Trên thiết bị này','Lưu bản đang gõ'],['saved','Trên máy chủ','Dùng bản đã lưu']]){
  const box=document.createElement('section');
  box.className='study-tip';
  const label=document.createElement('strong'),text=document.createElement('p'),button=document.createElement('button');
  label.textContent=title;
  const value=pair[source];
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

export function createPreparationResolver({app,signal,q,selections,draftNotice,clearDraft,adopt,active,display,saveDraft,inspect}){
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
    if(data.stage==='fill'){
     q('[data-word]').value=pair.saved;
     draftNotice.saved(draftNotice.capture());
    }else{display();draftNotice.saved(draftNotice.capture());}
   }else void saveDraft();
   restore();
  });
  return true;
 }
 function inspectFailedDraft(){
  if(comparing)return;
  clearDraft();
  comparing=true;
  inspect();
 }

 return {guard,compareReply,inspectFailedDraft,busy:()=>comparing,reset(){comparing=false;}};
}

// A retry button can disappear on confirmation. Remember the edited answer
// before opening the dialog, including selects recreated by Mini Listening.
export function preparationAnswerFocus(app,signal){
 const selector='[data-word],.study-exam select';
 let last;
 app.addEventListener('input',event=>{
  if(event.target.matches(selector))last=event.target;
 },{capture:true,signal});
 return ()=>{
  const index=Array.from(app.querySelectorAll(selector)).indexOf(last);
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
