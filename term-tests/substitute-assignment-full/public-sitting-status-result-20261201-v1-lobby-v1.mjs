import { assignmentClient } from './assignment-browser.mjs?v=sitting-release-20261122';

const notice=document.querySelector('[data-substitute-sitting]');
const api=assignmentClient('https://ducizone.ddns.net/substitute-teacher-api/assignments/v1/');
const testId=notice?.dataset.substituteSitting;
let timer,failures=0,checking=false;

async function check() {
  clearTimeout(timer);
  if(!notice?.isConnected)return;
  if(document.hidden){timer=setTimeout(check,10000);return;}
  if(checking)return;
  checking=true;
  try{
    const state=await api('student/sitting',{query:{testId}});
    failures=0;
    notice.dataset.sittingState = state.enabled ? state.state : 'unmanaged';
    if(typeof state.opensAt==='string'&&Number.isFinite(Date.parse(state.opensAt)))notice.dataset.sittingOpensAt=state.opensAt;
    else delete notice.dataset.sittingOpensAt;
    if(!state.enabled){notice.hidden=true;return;}
    notice.hidden=state.state==='open';
    notice.textContent='Ngoài giờ thi · Ca đang dừng nhận lượt mới.';
  }catch(error){
    if(error.message==='NOT_FOUND'){
      if(document.body.dataset.substituteLobby)notice.dataset.sittingState='unmanaged';
      return;
    }
    if(document.body.dataset.substituteLobby)notice.dataset.sittingState='unavailable';
    else delete notice.dataset.sittingState;
    delete notice.dataset.sittingOpensAt;
    failures++;
    notice.hidden=false;
    notice.textContent='Chưa kiểm tra được giờ mở ca. Trang sẽ thử lại.';
  }finally{checking=false;}
  timer=setTimeout(check,Math.min(30000,7000 * 2 ** failures)+Math.floor(Math.random()*1500));
}

notice?.addEventListener('substitute-lobby-recheck',check);
void check();
