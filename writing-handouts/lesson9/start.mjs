import {copiedPracticeLink} from './copied-link.mjs?v=1';
import {lesson9Entry} from '../shared/lesson9-context.mjs?v=20261225-classroom-fashion';
import {classroomGuidedLesson} from '../../homework-writing/fast-food-dev-entry.js?v=20261205-classroom-guided';

const query=new URLSearchParams(location.search);
const protectedEntry=query.get('from')==='lesson8'||query.get('mode')==='student'&&query.get('workspace')==='k67'&&
 (/^hw-k67-writing-lesson9-[1-9]\d{0,17}$/.test(query.get('assignment')||'')||
  classroomGuidedLesson(query.get('assignment'),query.get('documentId'))==='lesson9');
const copied=copiedPracticeLink(query,lesson9Entry());
if(!protectedEntry&&(query.has('documentId')||query.has('assignment'))){
 const card=document.getElementById('lesson-access');
 card.hidden=false;
 document.getElementById('lesson-loading').hidden=true;
 const root=document.getElementById('lesson-access-body');
 const practice=document.createElement('a');
 practice.href='./';
 practice.textContent='Mở Handout 9 bằng tài khoản của bạn';
 root.replaceChildren('Liên kết cá nhân chưa đủ hoặc không khớp bài. Hãy kiểm tra lại liên kết. ',practice);
}else if(protectedEntry&&!copied){
 const accessStyle=document.createElement('link');
 accessStyle.id='lesson-access-style';
 accessStyle.rel='stylesheet';
 accessStyle.href=new URL('../../homework-writing/workspace.css',import.meta.url).href;
 document.head.append(accessStyle);
 document.getElementById('lesson-access').hidden=false;
 document.getElementById('lesson-loading').hidden=true;
 void import('../lesson4/start.mjs?v=20261211-writing-private-profile&ideas=20261215-ideas&picker=20261217c&fashion=20261225&save9=5&verifyBuild=3112c');
}else{
 void import('./direct.mjs?v=20261231-verify2&verifyBuild=3112c');
}
