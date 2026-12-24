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
