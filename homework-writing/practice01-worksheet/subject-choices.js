(() => {
const parts=['reading','choices'];
const keys=['sheet','overview','body1','body2'];
const titles={sheet:'Phiếu tự chốt',overview:'Overview',body1:'Thân bài 1',body2:'Thân bài 2'};
const prompts={
  sheet:'Từ phần em vừa chọn, ghi lại ý bao quát, cách chia hai đoạn và lý do giữ các mốc chính. Em có thể đổi cách chia.',
  overview:'Viết Overview hoàn chỉnh bằng tiếng Việt hoặc tiếng Anh. Nêu những nét lớn để người đọc hình dung cả bảng.',
  body1:'Viết dàn ý chi tiết bằng tiếng Việt. Mỗi dòng là một câu dự định viết, có đối tượng, so sánh và số liệu em cần.',
  body2:'Mỗi dòng là một câu dự định viết. Cho thấy quan hệ với đoạn trước và các mốc chứng minh ý em chọn.'
};
const labels={decoding:'Cách đọc bảng',changes:'Điểm thay đổi',overview:'Ý bao quát',grouping:'Cách chia',body1:'Thân bài 1',body2:'Thân bài 2',evidence:'Mốc cần giữ'};
const starts={reading:'https://chatgpt.com/share/6b2ab9aa-9d10-83ec-8410-6d19c5a7d512',choices:'https://chatgpt.com/share/6b2ab9f6-c560-83ec-9239-99d015c18067'};
const $=id=>document.getElementById(id);
const say=(id,value)=>{if($(id).textContent!==value)$(id).textContent=value;};
const node=(tag,text)=>{const el=document.createElement(tag);el.textContent=text;return el;};
const table=[["Subjects","2005","2010","2015","% Change 2005–2015"],["Information Technology (IT)",410,550,620,"+51%"],["Spanish",210,200,220,"+5%"],["History",90,70,70,"−22%"],["Fashion studies",90,100,120,"+33%"],["Business studies",110,210,225,"+105%"]];
const row=(data,i)=>'<tr>'+data.map((v,j)=>i&&j?'<td>'+v+'</td>':'<th scope="'+(i?'row':'col')+'">'+v+'</th>').join('')+'</tr>';
const chat=(part,i)=>`<article class="card stack"><h3>Đoạn ${i+1} · ${i?'Chọn ý và chia đoạn':'Đọc bảng'}</h3>
<p>${i?'Chọn điều đáng đưa vào Overview và giải thích cách chia hai thân bài.':'Đọc từng hàng, so giữa các môn và giải thích cột phần trăm.'}</p>
<a class="primary" id="go-${part}" target="_blank" rel="noopener noreferrer">Mở Đoạn ${i+1} ↗</a>
<label for="${part}">Link chia sẻ Đoạn ${i+1} của em</label>
<textarea rows="2" id="${part}" placeholder="https://chatgpt.com/share/…" spellcheck="false"></textarea>
<details><summary>Chat bị ngắt giữa chừng?</summary><p>Dán link em đã làm vào ô trên. Nếu đã nối một lần, giữ cả hai link, mỗi dòng một link theo thứ tự.</p>
<button class="secondary" id="resume-${part}">Tạo tin nối Đoạn ${i+1}</button>
<div hidden id="continuation-${part}"><label>Tin để dán vào chat mới<textarea rows="4" readonly id="text-${part}"></textarea></label>
<button id="copy-${part}">Sao chép tin nối</button><p>Gửi tin trên trong chat mới. Khi xong, thêm link mới ở dòng cuối của ô link bên trên.</p></div></details></article>`;
const field=k=>`<div class="stack"><label for="${k}"><strong>${titles[k]}</strong></label><p id="hint-${k}">${prompts[k]}</p>
<textarea rows="${k==='overview'?4:6}" id="${k}" maxlength="5000" aria-describedby="hint-${k}"></textarea><small id="saved-${k}" role="status"></small></div>`;
const action=(k,t)=>`<div class="stack"><button class="primary" id="do-${k}">${t}</button><p id="result-${k}" role="status"></p></div>`;
window.mountSubjectWorksheet=({initial,request,openHomework,preserveReadingPosition})=>{
 let s=initial.session,delay,working=false,stale=false,alive=true;
 const storeKey='subject-draft:'+s.ref;
 $('app').innerHTML=`
 <div class="practice stack subject"><div class="guide-banner lesson-title"><div><div class="small muted">Writing thực chiến · Subject Choices · Lượt 2</div><h1>Đọc bảng và chốt dàn ý</h1></div></div>
 <section class="card task-prompt stack"><h2>Đề bài</h2><p lang="en">The table shows how many students chose each of five subjects in the UK in three different years, together with the percentage change over the period.</p><table lang="en">${table.map(row).join('')}</table><p lang="en">Summarise the information by selecting and reporting the main features, and make comparisons where relevant.</p></section>
 <section class="stack"><h2>1. Phân tích cùng ChatGPT</h2><p>Làm lần lượt hai đoạn. Mỗi lần xong, chọn Chia sẻ trong cuộc trò chuyện của em rồi sao chép liên kết và dán vào đúng ô. Đừng dùng link mở bài.</p>
 <div class="two">${parts.map(chat).join('')}</div>${action('share','Kiểm tra hai đoạn chat')}</section>
 <div id="work" class="stack" hidden><section class="card stack"><h2>2. Chốt cách làm của em</h2><details open><summary>Lời em trong hai đoạn chat</summary><div id="evidence"></div></details>${field('sheet')}</section>
 <div class="compare-work">
 <aside class="card stack reference"><h2>Đối chiếu khi viết</h2><table lang="en">${table.map(row).join('')}</table>
 <details open><summary>Phiếu tự chốt của em</summary><p id="reference-sheet"></p></details></aside>
 <div class="stack"><section class="card stack"><h2>3. Viết phần tổng quan</h2>${field('overview')}${action('overview','Check Overview')}</section>
 <section class="card stack" id="outline-box"><h2>4. Lập dàn ý từng câu</h2>${field('body1')}${field('body2')}${action('outline','Check Outline')}</section>
 </div></div><section class="card stack" id="vocab-box"><h2>5. Từ vựng theo dàn ý</h2>${action('vocabulary','Chuẩn bị từ vựng')}<div id="words"></div>${action('write','Chuyển sang viết lại cả bài')}</section></div>
 <div id="sync" class="notice" role="status" hidden></div><button id="retry-subject" hidden>Đọc lại bản đã lưu</button></div>`;
 const urls=k=>$(k).value.split(/\s+/).filter(Boolean);
 const links=()=>Object.fromEntries(parts.map(k=>[k,urls(k)]));
 const responses=()=>Object.fromEntries(keys.map(k=>[k,$(k).value]));
 const dirty=()=>keys.some(k=>$(k).value!==s.responses[k]);
 const changed=()=>parts.some(k=>JSON.stringify(urls(k))!==JSON.stringify(s.links?.[k]||[]));
 const busy=()=>['processing','queued'].includes(s.practice?.status);
 const saveLocal=()=>{try{sessionStorage.setItem(storeKey,JSON.stringify({version:s.version,links:links(),responses:responses()}));}catch{}};
 let draft;
 try{draft=JSON.parse(sessionStorage.getItem(storeKey));}catch{}
 for(const k of keys)$(k).value=(draft?.version===s.version?draft.responses[k]:s.responses[k])||'';
 for(const k of parts){
   $(k).value=((draft?.version===s.version?draft.links[k]:s.links?.[k])||[]).join('\n');
   $('go-'+k).href=starts[k];
   $('resume-'+k).onclick=()=>execute('share',async()=>{
     if(!urls(k).length||urls(k).length>2)throw Error('Em cần một hoặc hai link đã làm để nối tiếp.');
     const result=await request('ideas/resume',{ref:s.ref,part:k,urls:urls(k)});
     $('text-'+k).value=result.message;
     $('continuation-'+k).hidden=false;
   });
   $('copy-'+k).onclick=async()=>{
     try{await navigator.clipboard.writeText($('text-'+k).value);say('copy-'+k,'Đã sao chép');}
     catch{$('text-'+k).select();say('copy-'+k,'Em sao chép phần đã chọn');}
   };
 }
 let lastEvidence,lastWords;
 function display(){
   const canContinue=urls('reading').some(url=>/^https:\/\/chatgpt\.com\/share\/[a-f0-9-]{36}/i.test(url)&&!Object.values(starts).some(v=>url.startsWith(v)));
   if(canContinue)$('go-choices').href=starts.choices;
   else $('go-choices').removeAttribute('href');
   say('go-choices',canContinue?'Mở Đoạn 2 ↗':'Dán link em đã làm ở Đoạn 1 để mở Đoạn 2');
   const ok=Boolean(s.evidence),same=!changed(),pending=busy(),checks=s.checks||{};
   $('work').hidden=!ok;
   say('reference-sheet',$('sheet').value||'Điền phiếu ở bước 2 để đối chiếu.');
   const matches=k=>$(k).value===s.responses[k];
   const passed=checks.overview?.passed&&matches('sheet')&&matches('overview');
   const outlined=passed&&checks.outline?.passed&&!dirty();
   const reasons={
     share:parts.some(k=>!urls(k).length)?'Dán đủ hai link để kiểm tra.':'',
     overview:!$('sheet').value.trim()?'Em hãy chốt cách làm ở phiếu trên.':!$('overview').value.trim()?'Em hãy viết Overview để kiểm tra.':'',
     outline:!passed?'Check Overview đạt để kiểm tra hai thân bài.':!$('body1').value.trim()&&!$('body2').value.trim()?'Em hãy viết dàn ý từng câu.':'',
     vocabulary:!outlined?'Check Outline đạt để chuẩn bị từ vựng.':'',
     write:!outlined||!s.canWrite?'Hoàn thành các bước và chuẩn bị từ vựng trước khi viết.':''
   };
   for(const [key,reason] of Object.entries(reasons)){
     const linked=key!=='share'&&!same;
     const waiting=pending&&s.practice.stage===key;
     const edited=key==='overview'?!matches('sheet')||!matches('overview'):key!=='share'&&dirty();
     const previous=s.practice?.stage===key&&s.practice.status!=='accepted'&&s.practice.status!=='rejected'?s.practice.message:'';
     const message=stale?'Có bản mới hơn. Đọc lại trước khi tiếp tục.':linked?'Em đã đổi link. Kiểm tra lại hai đoạn chat.':
       waiting?'Đã nhận, đang kiểm tra…':reason||((key==='share'&&ok&&same)?'Đã nhận đủ hai đoạn. Em tiếp tục ở phiếu tự chốt.':
       (edited?'Đã chỉnh sửa. Kiểm tra lại sau khi lưu.':checks[key]?.message||previous||(key==='share'&&same?s.practice?.message:'')||''));
     $('do-'+key).disabled=working||stale||linked||Boolean(reason)||(pending&&(key!=='share'||same));
     say('result-'+key,message);
   }
   for(const k of keys)say('saved-'+k,!matches(k)?(!same?'Đã giữ trên máy. Kiểm tra lại hai đoạn chat để đồng bộ.':'Đang chờ lưu…'):s.responses[k]?'Đã lưu':'');
   const evidence=JSON.stringify(s.evidence);
   if(evidence!==lastEvidence){
     lastEvidence=evidence;$('evidence').replaceChildren();
     for(const k of Object.keys(labels)){
       const items=s.evidence?.[k];if(!items)continue;
       const p=node('p','');p.append(node('strong',labels[k]+' · '),items.map(x=>x.quote).join(' / '));$('evidence').append(p);
     }
   }
   const groups=outlined&&checks.vocabulary?.groups;
   if(JSON.stringify(groups)!==lastWords){
     lastWords=JSON.stringify(groups);$('words').replaceChildren();
     for(const [k,items] of Object.entries(groups||{})){
       $('words').append(node('h3',titles[k]));
       for(const item of items){const p=node('p',item.vi+' · ');p.append(node('strong',item.en),' — '+item.note);$('words').append(p);}
     }
   }
 }
 function accept(data){
   const next=data?.session;
   if(!next||next.ref!==s.ref||next.activity!==s.activity||next.version<s.version)throw Error('Em hãy mở lại bài từ Docs để kiểm tra đúng lượt.');
   s=next;saveLocal();
 }
 async function edit(action,payload){
   const result=await request('ideas/'+action,{ref:s.ref,version:s.version,requestId:crypto.randomUUID(),...payload});
   accept(result);
 }
 async function sync(){
   const next=await request('ideas/read',{ref:s.ref});
   if(next.session.version===s.version&&next.session.practice?.status===s.practice?.status)return;
   const before=s;
   const differs=keys.some(k=>next.session.responses[k]!==before.responses[k]&&next.session.responses[k]!==$(k).value)||
     parts.some(k=>{const value=JSON.stringify(next.session.links?.[k]||[]);
       return value!==JSON.stringify(before.links?.[k]||[])&&value!==JSON.stringify(urls(k));});
   if(differs){
     stale=true;throw Error('Một tab khác đã lưu thay đổi. Hãy giữ bản em đang viết và đối chiếu trước khi tải lại.');
   }
   accept(next);
 }
 async function flush(){if(s.evidence&&dirty()&&!stale&&!changed())await edit('save',{responses:responses()});}
 async function execute(key,task){
   if(working||!alive||stale&&key)return;
   working=true;display();
   let failed=false;
   try{
     if(await task()==='compare')return;
     $('sync').hidden=true;$('retry-subject').hidden=true;
   }catch(error){
     failed=true;
     if(error.code==='SUBJECT_VERSION_CHANGED')stale=true;
     const msg=error.message||'Chưa kết nối được. Em hãy kiểm tra lại.';
     $('sync').hidden=false;$('retry-subject').hidden=false;
     say('sync',msg);
     if(key)say('result-'+key,msg);
     for(const k of keys)if($(k).value!==s.responses[k])say('saved-'+k,'Chưa xác nhận lưu. Giữ tab này và đọc lại bản đã lưu.');
   }finally{
     working=false;
     if(!failed)preserveReadingPosition([...document.querySelectorAll('.subject section')],display);
     else {
       const message=key&&$('result-'+key).textContent;
       display();
       if(key)say('result-'+key,message);
       for(const k of keys)if($(k).value!==s.responses[k])say('saved-'+k,'Chưa xác nhận lưu. Giữ tab này và đọc lại bản đã lưu.');
     }
     if(!failed&&dirty()&&s.evidence&&!stale&&!changed())schedule();
   }
 }
 function schedule(){
   clearTimeout(delay);
   delay=setTimeout(()=>execute('',flush),800);
 }
 for(const k of [...keys,...parts])$(k).oninput=()=>{saveLocal();display();if(keys.includes(k))schedule();};
 $('do-share').onclick=()=>execute('share',async()=>{
   if(parts.some(k=>urls(k).some(url=>Object.values(starts).some(seed=>url.split(/[?#]/)[0]===seed))))
     throw Error('Đây là link mở bài. Em hãy chọn Chia sẻ trong cuộc trò chuyện có câu trả lời của mình.');
   if(parts.some(k=>urls(k).length>3)||new Set([...urls('reading'),...urls('choices')]).size!==urls('reading').length+urls('choices').length)
     throw Error('Mỗi đoạn có tối đa ba link, không dùng trùng link.');
   if(s.evidence&&dirty())await edit('save',{responses:responses()});await edit('share',{links:links()});
 });
 for(const section of ['overview','outline','vocabulary'])$('do-'+section).onclick=()=>execute(section,async()=>{
   await flush();
   if(!dirty()&&!changed())await edit('check',{section});
 });
 $('do-write').onclick=()=>execute('write',async()=>{
   if(!s.canWrite||dirty()||changed())return;
   const data=await request('homework/open',{ref:s.ref,version:s.version});
   if(!dirty()&&!changed())openHomework(data.href);
 });
 $('retry-subject').onclick=()=>execute('',async()=>{
   if(stale){
     const latest=await request('ideas/read',{ref:s.ref});
     const box=$('sync');box.hidden=false;box.replaceChildren(node('p','Bản trên hệ thống'));
     for(const k of parts)box.append(node('p',(k==='reading'?'Đoạn 1':'Đoạn 2')+' · '+(latest.session.links?.[k]||[]).join(' ')));
     for(const k of keys)box.append(node('p',titles[k]+' · '+latest.session.responses[k]));
     const button=node('button','Dùng bản trên hệ thống');
     button.onclick=()=>{
       for(const k of keys)$(k).value=latest.session.responses[k];
       for(const k of parts)$(k).value=(latest.session.links?.[k]||[]).join('\n');
       accept(latest);stale=false;box.hidden=true;$('retry-subject').hidden=true;display();
     };
     const keep=node('button','Giữ bản trên máy để tiếp tục sửa');
     keep.onclick=()=>{
       accept(latest);stale=false;box.hidden=true;$('retry-subject').hidden=true;display();
       if(!changed()&&s.evidence&&dirty())schedule();
     };
     box.append(button,keep);return 'compare';
   }
   await sync();await flush();
 });
 const timer=setInterval(()=>{if(busy()&&!working&&!stale)void execute(s.practice.stage,sync);},3500);
 window.addEventListener('pagehide',()=>{alive=false;clearInterval(timer);clearTimeout(delay);saveLocal();},{once:true});
 display();if(dirty()&&s.evidence)schedule();
};
})();
