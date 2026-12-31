import {nameFields} from '../../shared/verified-name-picker.mjs?v=20261217-1';
import runtime from '../../homework-writing/runtime-config.js?v=20261111-ic2363';
import {frontendConfiguration,createOnlineAccess} from '../../homework-writing/online-access.js?v=20261211-writing-private-profile&picker=20261217c&verifyBuild=3112c';
import {classroomGuidedLesson} from '../../homework-writing/fast-food-dev-entry.js?v=20261205-classroom-guided';

import {lesson5Entry} from '../shared/lesson5-context.mjs?v=20261230';

const query=new URLSearchParams(location.search);
const assignment=query.get('assignment');
const fromLesson4=query.get('from')==='lesson4';
const docsContext=lesson5Entry(query);
const documentId=docsContext?.documentId||query.get('documentId');
const loadEditor=()=>import('../shared/loader.mjs?v=20261203-fixed-handoff-l4&startup=20261026-v2&ideas=20261215-ideas');

if(query.get('workspace')==='k67'&&query.get('mode')==='student'&&(fromLesson4||/^hw-k67-writing-lesson5-[1-9]\d{0,17}$/.test(assignment||'')||classroomGuidedLesson(assignment,documentId)==='lesson5')){
  const opening=document.querySelector('#lesson-loading');
  const card=document.createElement('section');
  card.className='login-shell';
  opening.before(card);
  card.append(opening);
  const accessStyle=document.createElement('link');
  accessStyle.rel='stylesheet';
  accessStyle.href=new URL('../../homework-writing/workspace.css',import.meta.url).href;
  document.head.append(accessStyle);
  const writingUrl=new URL('../../homework-writing/',import.meta.url);
  writingUrl.search=new URLSearchParams({mode:'student',assignment,...(documentId?{documentId}:{}),workspace:'k67'});
  const config=frontendConfiguration(runtime);

  function showOpeningError(root,error,retry){
    if(error.stale)return;
    const denied=[401,403].includes(error.status);
    if(fromLesson4&&denied){
      const status=document.createElement('p');
      status.setAttribute('role','alert');
      status.textContent='Hãy mở Homework Lesson 4 từ Docs cá nhân rồi bấm Đưa ý sang Lesson 5.';
      root.replaceChildren(status);
      return;
    }
    const status=document.createElement('p');
    status.setAttribute('role','alert');
    status.textContent=denied?'Chưa xác minh được người học cho dàn ý này. Hãy vào lại bằng tài khoản của em.':'Chưa mở được dàn ý. Em có thể thử lại.';
    const button=document.createElement(denied?'a':'button');
    button.className='primary';
    button.textContent=denied?'Về cửa vào Writing':'Thử lại';
    if(denied)button.href=writingUrl.href;
    else{button.type='button';button.onclick=retry;}
    root.replaceChildren(status,button); nameFields(root);
  }

  const access=createOnlineAccess(config,{onReady:enter,compactStudentEntry:true,docsContext});
  async function enter(session){
    const studentRef=documentId?access.verifiedDocsOwner():access.verifiedStudent();
    if(fromLesson4&&!docsContext)throw Object.assign(Error('WRITING_ENTRY_REQUIRED'),{status:403});
    if(session.person?.role!=='student'||!studentRef)throw Object.assign(Error('WRITING_ENTRY_REQUIRED'),{status:403});
    const stamp=access.stamp();
    const apiBase=config.apiBase+'/student/assignments/'+encodeURIComponent(assignment)+'/handout-editor'+(fromLesson4?'/lesson5':'');
    function request(input,options={}){
      const url=new URL(input);
      if(!url.href.startsWith(apiBase+'/'))throw Error('HANDOUT_PATH_MISMATCH');
      if(!access.isCurrent(stamp))throw Object.assign(Error('ACCOUNT_CHANGED'),{status:401});
      const headers=new Headers(options.headers);
      const native=headers.get('Authorization');
      if(native)headers.set('X-HW-Handout',native);
      for(const [name,value] of Object.entries(access.headers()))headers.set(name,value);
      headers.set('X-HW-Csrf',session.csrf);
      return fetch(url,{...options,headers,credentials:'include'});
    }
    globalThis.handout67WritingHandoff=Object.freeze({
      apiBase,request,verifiedDocsStudent:studentRef,writingUrl:writingUrl.href,openingHost:card,showOpeningError,
      ...(fromLesson4?{isCurrent:()=>access.isCurrent(stamp)}:{fixedWritingBar:true,reviewOutline:query.get('outline')==='review'}),
      finishOpening(){card.hidden=true;accessStyle.remove();}
    });
    await loadEditor();
  }
  const boot=()=>access.open(card).then(enter).catch(error=>showOpeningError(card,error,boot));
  if(fromLesson4&&!docsContext)showOpeningError(card,{status:403});
  else void boot();
}else{
  void loadEditor();
}
