// A late answer must not dismiss an unrelated retry action or claim that
// edits typed after this draft left the device have already been saved.
export function preparationDraftNotice(findNotice) {
 let revision=0,failedButton=null;
 return {
  changed(){revision++;},
  capture(){return revision;},
  failed(){
   failedButton=findNotice()?.querySelector('[data-study="retry"]')??null;
  },
  saved(sent){
   if(!failedButton||sent!==revision)return;
   const notice=findNotice();
   if(notice?.querySelector('[data-study="retry"]')!==failedButton)return;
   notice.textContent='Đã lưu tiến độ.';
   failedButton=null;
  }
 };
}
