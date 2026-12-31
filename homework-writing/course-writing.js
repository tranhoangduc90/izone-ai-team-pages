import {practiceTimer} from './timed-writing.js?v=20261225b';
// Personal Docs, teacher, receipt and handoff URLs keep their original entry path.
export function courseRoute(q){
  if(q.get('workspace')!=='k67'||!['student',null].includes(q.get('mode'))||
     [...q.keys()].some(k=>!['workspace','mode','lesson','cta','fresh'].includes(k)))return false;
  return true;
}

export async function mountCourse(root,base){
  const node=(tag,text,props={})=>Object.assign(document.createElement(tag),{textContent:text},props);
  const btn=(text,onclick)=>node('button',text,{type:'button',onclick});
  const status=node('p','Đang tải danh sách bài…',{role:'status'});
  const card=node('section','',{className:'course-writing'});
  root.replaceChildren(card);
  const header=node('h1','Tự luyện Writing · Khóa 67');
  card.append(header,status);
  document.title=header.textContent+' · IZONE';
  let epoch=0,dirty=false;
  window.addEventListener('beforeunload',e=>{if(dirty){e.preventDefault();e.returnValue=true;}});
  window.addEventListener('pagehide',()=>{epoch++;root.replaceChildren()});
  window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()});
  async function call(path,body,ticket){
    const r=await fetch(base+'/access/'+path,{method:body?'POST':'GET',cache:'no-store',credentials:'include',redirect:'error',
      headers:{'Content-Type':'application/json','X-HW-Access':'1','X-HW-Csrf':'1',...(ticket?{Authorization:'Bearer '+ticket}:{})},
      signal:AbortSignal.timeout(14000),...(body?{body:JSON.stringify(body)}:{})});
    const value=await r.json();
    if(!r.ok)throw Object.assign(Error(value.message),{status:r.status});
    return value;
  }
  const reload=btn('Tải lại',()=>location.reload());
  const back=node('a','Chọn bài khác',{href:'?workspace=k67'});
  function failure(e){
    status.textContent=e.status&&e.message?e.message:'Chưa kết nối được. Kiểm tra mạng rồi thử lại.';
    card.replaceChildren(header,status,reload,back);
  }
  function link(item,code){
    const a=node('a',item.title,{href:'?workspace=k67&cta='+encodeURIComponent(code)});
    return a;
  }
  function editor({ticket,code,name,classRef},{item,draft,copies,outline,timer,scope}){
    const who=node('p',name+' · '+classRef);
    header.textContent=item.title;
    const reset=btn('Đổi tài khoản',()=>{location.replace('?workspace=k67&fresh=1&cta='+encodeURIComponent(code))});
    card.replaceChildren(header,who,reset);
    if(copies.length){
      card.append(node('h2','Bài được giao'));
      copies.forEach((copy,i)=>{
        const url=new URL('./',location.href);
        url.search=new URLSearchParams({mode:'student',workspace:'k67',assignment:copy.id,documentId:copy.document_id});
        const label=copies.length===1?'Mở bài cá nhân để làm hoặc nộp':'Bản '+(i+1)+' · mã bài '+copy.id.split('-').at(-1)+' · phiên bản '+copy.content_version;
        card.append(node('a',label,{href:url.href}));
      });
      card.append(node('h2','Tự luyện riêng'));
    }
    if(item.activity)card.append(node('p',item.question));
    if(item.timed){
      if(timer)practiceTimer({card,timer,scope,node,btn,code,markDirty:value=>{dirty=value},
        request:(action,data)=>call('student/writing/timed',{code,action,...data},ticket)});
      else card.append(node('p','Chưa kết nối được đồng hồ. Hãy tải lại trang.'),reload);
    }
    if(item.activity){
      const handout=node('a','Mở Handout '+item.activity.slice(6)+' ↗',{href:'../writing-handouts/'+item.activity+'/',target:'_blank',rel:'noopener'});
      if(!item.draft)handout.textContent='Làm phần tìm ý ↗';
      if(item.draft&&!outline.approved){
        card.append(node('p','Hãy hoàn tất dàn ý trong Handout để mở phần viết. Sau đó quay lại đây và kiểm tra lại.'),handout,btn('Kiểm tra lại dàn ý',()=>location.reload()));
      }else card.append(handout);
    }
    if(item.draft&&(outline.approved||draft.revision)){
      let revision=draft.revision,baseline=draft.body;
      const label=node('label',item.part+' · Nháp tự luyện',{htmlFor:'course-text'});
      const area=node('textarea','',{id:'course-text',value:draft.body,readOnly:!outline.approved,rows:9});
      status.textContent=outline.approved?'Nháp lưu riêng, không tự nộp hay chuyển sang bài được giao.':'Nháp cũ được giữ ở chế độ chỉ đọc.';
      card.append(label,status,area);
      if(outline.approved){
        let saving=false,timer,conflict=false,uncertain=null;
        async function reconcile(){
          if(!uncertain||saving)return;
          saving=true;save.disabled=true;
          status.textContent='Đang đối chiếu với bản đã lưu…';
          try{
            const check=await call('student/writing/read',{code},ticket);
            if(!check.outline?.approved){status.textContent='Dàn ý chưa đạt. Hãy giữ phần đang viết và kiểm tra lại Handout.';return}
            const stored=check.draft;
            if(stored.revision===revision+1&&stored.body===uncertain.body){
              baseline=stored.body;revision=stored.revision;
            }else if(stored.revision!==revision||stored.body!==baseline){
              status.textContent='Đã có bản khác. Hãy giữ phần đang viết và so sánh ở tab mới.';
              return;
            }
            dirty=area.value!==baseline;
            conflict=false;uncertain=null;save.textContent='Lưu nháp';
            status.textContent=dirty?'Đã đối chiếu. Nhấn Lưu nháp để lưu phần còn thiếu.':'Đã kiểm tra lại. Nháp đã lưu.';
          }catch(e){
            if([401,403].includes(e.status)){
              card.replaceChildren(header,node('p','Phiên đã thay đổi. Hãy xác minh lại để đọc bản đã lưu.'),reload);
              return;
            }
            status.textContent='Chưa kết nối được. Giữ cửa sổ này và kiểm tra lại khi có mạng.';
          }finally{saving=false;save.disabled=false}
        }
        window.addEventListener('online',reconcile);
        const save=btn('Lưu nháp',()=>uncertain?reconcile():persist());
        async function persist(){
          clearTimeout(timer);
          if(saving||!dirty||conflict)return;
          const body=area.value;
          saving=true;save.disabled=true;status.textContent='Đang lưu…';
          try{
            const result=await call('student/writing/save',{code,body,revision},ticket);
            baseline=body;revision=result.revision;
            dirty=area.value!==body;
            status.textContent=dirty?'Đang chờ lưu phần mới…':'Đã lưu nháp tự luyện.';
            if(dirty)timer=setTimeout(persist,900);
          }catch(e){
            if([401,403].includes(e.status)){
              card.replaceChildren(header,node('p','Phiên đã thay đổi. Hãy xác minh lại để đọc bản đã lưu.'),reload);
              return;
            }
            clearTimeout(timer);
            conflict=true;
            status.textContent=e.status===409?e.message:'Đang kiểm tra bản đã lưu. Phần đang viết vẫn ở đây.';
            if(e.status!==409){
              try{
                const check=await call('student/writing/read',{code},ticket);
                if(check.draft.revision===revision+1&&check.draft.body===body){
                  baseline=body;revision=check.draft.revision;dirty=area.value!==body;
                  conflict=false;
                  status.textContent=dirty?'Đã xác nhận bản trước. Phần mới đang chờ lưu.':'Đã kiểm tra lại. Nháp đã lưu.';
                  if(dirty)timer=setTimeout(persist,900);
                  return;
                }
              }catch{}
              uncertain={body};
              save.textContent='Kiểm tra bản đã lưu';
              status.textContent='Chưa xác nhận đã lưu. Giữ cửa sổ này và kiểm tra lại khi có mạng.';
            }
            if(!card.querySelector('.compare')){
              const compare=link({title:'Xem bản đã lưu ở tab mới'},code);
              Object.assign(compare,{className:'compare',target:'_blank',rel:'noopener'});card.append(compare);
            }
          }finally{saving=false;save.disabled=conflict&&!uncertain}
        }
        area.oninput=()=>{
          dirty=true;clearTimeout(timer);
          if(!conflict){status.textContent='Chưa lưu phần mới.';timer=setTimeout(persist,900)}
        };
        card.insertBefore(save,area);
      }
    }
    card.append(back);
  }
  try{
    const {items}=await call('writing/catalog');
    const q=new URLSearchParams(location.search);
    const values=[...q.getAll('lesson'),...q.getAll('cta')];
    const item=values.length===1&&items.find(x=>x.code===values[0]||x.aliases.includes(values[0]));
    if(!item){
      status.textContent=values.length?'Chưa xác định được bài. Hãy chọn lại.':'Chọn bài để tự luyện hoặc mở bản cá nhân đã giao.';
      const list=node('nav','');list.setAttribute('aria-label','Bài Writing');
      for(const x of items)list.append(link(x,x.code));
      card.append(list,node('a','Vào danh sách bài đã giao',{href:'?workspace=k67&mode=student&view=assignments'}));return;
    }
    header.textContent=item.title;
    document.title=item.title+' · IZONE';
    const {classes}=await call('handout9/classes');
    if(!classes.length)throw Error('empty');
    const select=node('select','',{id:'course-class'});
    select.append(new Option('Chọn lớp của bạn',''),...classes.map(c=>new Option(c,c)));
    const code=item.code;
    const baseNodes=[header,node('label','Lớp',{htmlFor:select.id}),select,status];
    function choose(force){
      const seq=++epoch;select.disabled=false;
      const go=btn(force?'Đăng nhập bằng Google':'Xác minh tài khoản',async()=>{
        if(!select.value){select.focus();status.textContent='Hãy chọn lớp trước.';return}
        const classRef=select.value;
        select.disabled=true;go.disabled=true;status.textContent='Đang xác minh…';
        const change=btn('Chọn lại lớp',()=>choose(false));
        const google=btn('Đổi tài khoản Google',()=>choose(true));
        async function enter(credential,challengeProof){
          const session=await call('student/writing',{code,classRef,credential,challengeProof});
          if(seq!==epoch)return;
          if(session.code!==code||session.classRef!==classRef||!session.name||!session.ticket)throw Error('scope');
          status.textContent=session.name+' · '+classRef;
          const open=btn('Vào bài →',async()=>{
            open.disabled=true;status.textContent='Đang mở bài…';
            try{
              const value=await call('student/writing/read',{code},session.ticket);
              if(seq===epoch){epoch++;editor(session,value)}
            }catch(e){if(seq===epoch)failure(e)}
          });
          card.replaceChildren(...baseNodes,open,change,google);
        }
        try{
          if(!force)try{await enter();return}catch(e){if(![401,403].includes(e.status))throw e}
          const [config,challenge]=await Promise.all([call('config'),call('student/challenge',{challengeMode:'tab-v1',purpose:'writing'})]);
          if(!window.google?.accounts?.id)await new Promise((ok,no)=>{
            const script=node('script','',{src:'https://accounts.google.com/gsi/client',onload:ok,onerror:no});document.head.append(script);
          });
          if(seq!==epoch)return;
          const host=node('div','');let used=false;
          status.textContent='Dùng tài khoản Google của lớp để xác minh.';
          card.replaceChildren(...baseNodes,host,change);
          window.google.accounts.id.initialize({client_id:config.googleClientId,nonce:challenge.nonce,callback:result=>{
            if(used||seq!==epoch)return;
            used=true;host.hidden=true;status.textContent='Đang xác minh…';
            enter(result.credential,challenge.challengeProof).catch(e=>{if(seq===epoch){status.textContent=e.message||'Chưa xác minh được.';card.replaceChildren(...baseNodes,google,change)}});
          }});
          window.google.accounts.id.renderButton(host,{theme:'outline',size:'large',text:'signin_with'});
        }catch(e){if(seq===epoch)failure(e)}
      });
      status.textContent='Xác minh bằng tài khoản của lớp để mở đúng nháp.';
      card.replaceChildren(...baseNodes,go,back);
    }
    choose(q.get('fresh')==='1');
  }catch(e){failure(e)}
}
