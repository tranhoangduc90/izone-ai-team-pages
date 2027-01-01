import {nameFields} from '../../shared/verified-name-picker.mjs?v=20261217-1';
import runtime from '../../homework-writing/runtime-config.js?v=20261111-ic2363';
import {frontendConfiguration,createOnlineAccess} from '../../homework-writing/online-access.js?v=20261211-writing-private-profile&picker=20261217c&verifyBuild=3112c';
import {rememberApprovedOutline} from '../../homework-writing/fast-food-dev-entry.js?v=20261111-ic2363';

const root=document.getElementById('lesson-access');
const config=frontendConfiguration(runtime);
const query=new URLSearchParams(location.search);
const assignment=query.get('assignment'),documentId=query.get('documentId');
const chain=query.getAll('ffChain').length===1&&query.get('ffChain')==='1'&&
  ['assignment','documentId','mode','workspace'].every(key=>query.getAll(key).length===1);
const fastFoodAssignment=/^hw-(?:k67-fast-food-intro-[0-9]+|classroom-fast-food-intro-[1-9][0-9]{0,19}-[1-9][0-9]{0,19})$/;
const writing=new URL('../../homework-writing/',import.meta.url);
writing.search=new URLSearchParams({mode:'student',assignment,documentId,workspace:'k67'}).toString();

async function boot(){
  if(query.get('mode')!=='student'||query.get('workspace')!=='k67'||!fastFoodAssignment.test(assignment||'')||
      !/^[\w-]{20,200}$/.test(documentId||''))throw Error('Mở Handout từ nút Writing trong Docs của em.');
  const access=createOnlineAccess(config,{onReady:enter});
  async function enter(session){
    const studentRef=access.verifiedDocsOwner(),stamp=access.stamp();
    if(session.person?.role!=='student'||!studentRef)throw Error('Link này dùng cho học viên đã xác minh.');
    const base=config.apiBase+'/student/assignments/'+encodeURIComponent(assignment);
    const apiBase=base+'/handout-editor';
    let revoked=false,dispose,editor;
    const current=()=>!revoked&&access.isCurrent(stamp);
    const denied=()=>Object.assign(Error('SESSION'),{status:403});
    function revoke(){
      if(revoked)return;
      revoked=true;
      dispose?.();
      editor?.stop();
      if(editor){
        const host=document.createElement('main');
        document.body.replaceChildren(host);
        showOpeningError(host,denied());
      }
    }
    const request=async(input,options={})=>{
      const url=new URL(input);
      if(!url.href.startsWith(apiBase+'/')&&!(chain&&url.href===base+'/brainstorm'&&options.method==='POST'))
        throw Error('Đường dẫn Handout chưa khớp bài.');
      if(!current()){if(chain)revoke();throw denied();}
      const headers=new Headers(options.headers);
      const native=headers.get('Authorization');
      if(native)headers.set('X-HW-Handout',native);
      for(const [name,value]of Object.entries(access.headers()))headers.set(name,value);
      headers.set('X-HW-Csrf',session.csrf);
      const response=await fetch(url,{...options,headers});
      if(chain&&(!current()||[401,403].includes(response.status))){
        revoke();
        throw denied();
      }
      return response;
    };
    let integration={};
    if(chain){
      const {mountBrainstorm}=await import('./brainstorm.mjs?v=20270101ff1');
      if(!current())throw denied();
      const css=document.createElement('link');
      css.rel='stylesheet';
      css.href=new URL('./brainstorm.css?v=20270101ff1',import.meta.url).href;
      document.head.append(css);
      const resume=()=>{if(!current())revoke();else if(!document.hidden)void dispose?.refresh();};
      document.addEventListener('visibilitychange',resume);
      window.addEventListener('pageshow',resume);
      integration={isCurrent:current,refresh:()=>dispose?.refresh(),attach(next){
        if(!current()){next.stop();return;}
        dispose?.();
        editor=next;
        const panel=document.createElement('div');
        panel.id='brainstorm';
        document.getElementById('prompt').after(panel);
        dispose=mountBrainstorm(panel,{
          async call(body){
            if(!current()){revoke();throw denied();}
            const write=body.op!=='read';
            if(write)next.lock(body.version);
            try{
              const response=await request(base+'/brainstorm',{method:'POST',cache:'no-store',
                credentials:'include',redirect:'error',signal:AbortSignal.timeout(15000),
                headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
              const result=await response.json();
              if(!current()){revoke();throw denied();}
              if(!response.ok||result?.ok===false)throw Error(result?.code||result?.error||'HTTP_'+response.status);
              if(!result?.ref||result.ref!==next.ref){revoke();throw denied();}
              return result;
            }finally{
              if(write&&current())next.unlock();
            }
          },
          onChange:snapshot=>next.update(snapshot),
          onIntro(version){
            if(!current()){revoke();return;}
            if(!next.canLeave(version))return;
            const reference=new URL(writing);
            reference.searchParams.set('ffChain','1');
            location.assign(reference.href);
          }
        });
      }};
    }
    globalThis.handout67WritingHandoff=Object.freeze({
      ...integration,
      apiBase,request,writingUrl:writing.href,verifiedDocsStudent:studentRef,showOpeningError,
      fixedWritingBar:true,
      rememberVersion:version=>rememberApprovedOutline(documentId,version)
    });
    await import('../shared/loader.mjs?v=20261202-lesson3-fixed-cta&ideas=20261215-ideas&chain=20270101ff1');
  }
  await enter(await access.open(root));
}

function showOpeningError(host,error,retry){
  if(error.stale)return;
  const denied=error.status===401||error.status===403;
  const status=document.createElement('p');
  status.setAttribute('role','alert');
  status.textContent=denied?'Chưa xác minh được quyền mở dàn ý. Hãy mở lại từ Docs cá nhân của bạn.':
    'Chưa mở được dàn ý. Bài đã lưu vẫn được giữ.';
  const action=document.createElement(denied?'a':'button');
  action.className='primary';
  action.textContent=denied?'Về cửa vào Writing':'Thử lại';
  if(denied)action.href=writing.href;
  else {action.type='button';action.onclick=retry;}
  host.replaceChildren(status,action); nameFields(host);
  // Diagnostic stage and HTTP status only; do not log a Docs link, identity or session.
  console.warn('Lesson 3: không mở được dàn ý',denied?'access-denied':'open-failed',error.status||0);
}
const start=()=>boot().catch(error=>showOpeningError(root,error,start));
void start();
