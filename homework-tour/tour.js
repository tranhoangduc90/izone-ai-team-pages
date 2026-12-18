const $=s=>document.querySelector(s);
const student=$('#student'),teacher=$('#teacher');
let mode,dirty=false;
function route(){
 const hash=location.hash.slice(1);
 mode=['reading','student','teacher','listening'].includes(hash)?hash:'listening';
 for(const a of document.querySelectorAll('nav a')){if(a.hash==='#'+mode)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current')}
 for(const frame of document.querySelectorAll('iframe')){
  if(frame.id==='listening' && mode!=='listening')frame.contentWindow.ListeningReview?.close();
  frame.hidden=mode!==frame.id;
  if(!frame.hidden&&(!frame.hasAttribute('src')||(frame===student&&dirty))){
   frame.src=([teacher,student].includes(frame)?'writing/':'')+mode+'.html';
   if(frame===student)dirty=false;
  }
 }

}
window.addEventListener('message',e=>{if(e.origin===location.origin&&e.source===teacher.contentWindow&&e.data==='fashion-approved')dirty=true});
window.addEventListener('hashchange',route);
route();
