import {examples,passage,cues} from './data.js';
const $=s=>document.querySelector(s);
const review=$('#review'),student=$('#student'),teacher=$('#teacher');
const parts=[
 [7,'What does Beth suggest James should do about the Icelandic sagas?','Find more books on the topic.','Leave the topic for another time.','Why not leave that for another time?', 'James muốn viết về các saga Iceland. Beth nói nhiều người đã chọn đề tài này nên khó tìm sách. Câu hỏi yêu cầu lời khuyên, vì vậy cần nghe tiếp sau phần nêu khó khăn.','Cấu trúc “Why not…?” diễn đạt lời đề nghị. “Another time” chỉ việc hoãn lại.'],
 [2,'What will happen to the current Scandinavian literature course?','It will continue unchanged.','It will be replaced by more specialised courses.','will be replaced by more specialised courses','“That’ll continue” ở đầu câu nói về khóa điện ảnh Thụy Điển vừa nhắc đến. Sau “but”, Beth chuyển sang khóa văn học Scandinavia và nói rõ thay đổi.','Xác định danh từ mà “that” thay thế trước khi chọn đáp án.'],
 [3,'When will the course on Danish television programmes start?','Next term.','The term after next.','the term after next','Beth nhắc tới khóa học về truyền hình Đan Mạch. Cụm “after next” đẩy thời điểm bắt đầu thêm một học kỳ so với “next term”.','Nghe hết cụm thời gian. Nếu đang ở kỳ 1, mốc được nói tới là kỳ 3.'],
 [6,'Which subject is James initially most interested in?','The Icelandic sagas.','The Icelandic sagas.','the Icelandic sagas','James dùng “my first choice” để nói lựa chọn ban đầu. Việc James thay đổi ý định về sau không làm thay đổi câu trả lời.','Từ “initially” giới hạn câu hỏi ở thời điểm đầu cuộc trao đổi.'],
 [10,'Why does James welcome the suggestion of studying playwrights?','He has already read or seen translated plays.','He has already read or seen translated plays.','read or seen several plays in translation','James nói mình đã đọc hoặc xem một số vở kịch qua bản dịch. Đây là lý do anh đồng ý với gợi ý về các nhà viết kịch.','Cụm “so that would be a good idea” nối trải nghiệm trước đó với quyết định hiện tại.']
];
let mode,li=0,ri=1,dirty=false;
const label=x=>({T:'TRUE',F:'FALSE',N:'NOT GIVEN'})[x];
const mark=(t,m)=>t.replace(m,'<mark>'+m+'</mark>');
const answer=(name,value,style='')=>'<div class="answer '+style+'"><b>'+name+'</b>'+value+'</div>';
const time=x=>String(Math.floor(x/60)).padStart(2,'0')+':'+String(Math.floor(x%60)).padStart(2,'0');
function show(){
 const listen=mode==='listening',index=listen?li:ri,rows=listen?parts:examples;
 const options=rows.map((_,i)=>'<button aria-pressed="'+(index===i)+'" data-n="'+i+'">Câu '+(i+1)+'</button>').join('');
 const title=listen?'Scandinavian Studies':'Butterflies in Britain';
 const [id,q,given,expected,phrase,reason,tip]=parts[li],cue=cues[id-1];
 const [chunks,pattern,,,needs,evidence,why]=examples[ri];
 const para=[0,1,2,3,4,6][ri],focus=['around two thirds','neither too hot nor too cold','roughly 0.5°C','130 species','more likely','often described as Britain’s most endangered butterfly'][ri];
 const correct=label(pattern.includes('F')?'F':pattern.includes('N')?'N':'T');
 const picked=['TRUE','TRUE','FALSE','TRUE','FALSE','NOT GIVEN'][ri];
 const ok=listen?given===expected:correct===picked;
 const source=listen?
 '<h2>Lời thoại · '+time(cue.start)+' – '+time(cue.end)+'</h2><p class="muted">'+cues[id-2].speaker+' · '+cues[id-2].text+'</p><p class="quote"><b>'+cue.speaker+'</b> · '+mark(cue.text,phrase)+'</p><audio controls preload="metadata" src="../listening-homework/audio-assets/scandinavian-studies-55ba7cb1a65490cd.mp3"></audio><div class="row"><button class="action" id="play">Nghe lại dẫn chứng</button><select aria-label="Tốc độ nghe"><option value=".75">0,75×</option><option selected value="1">1×</option><option value="1.25">1,25×</option></select></div><p role="status" id="sound"></p>':
 '<h2>Dẫn chứng · Đoạn '+(para+1)+'</h2><p class="quote">'+mark(passage[para],focus)+'</p><details><summary>Xem toàn bài đọc</summary>'+passage.map((p,i)=>'<p><b>'+(i+1)+'.</b> '+p+'</p>').join('')+'</details>';
 const detail=listen?'<p>'+reason+'</p><p class="muted">'+tip+'</p>':'<p>'+why+'</p><h2>Đối chiếu ba mảnh</h2>'+chunks.map((v,i)=>answer('Mảnh '+(i+1)+' · '+label(pattern[i]),'<strong>'+v+'</strong><br>'+needs[i]+'<br><em>'+evidence[i]+'</em>')).join('');
 review.innerHTML='<div class="wrap"><div class="row"><div><p class="kicker">'+mode+' · Đáp án và giải thích</p><h1>'+title+'</h1></div><small>Bài minh họa · '+(listen?'2/5':'4/6')+' câu đúng</small></div><div class="switches">'+options+'</div><div class="grid"><article>'+source+'</article><article><div class="row"><h2>Câu '+(index+1)+'</h2><span class="flag '+(ok?'ok':'')+'">'+(ok?'Đúng':'Cần xem lại')+'</span></div><p class="quote"><b>'+(listen?q:chunks.join(' '))+'</b></p>'+answer('Câu trả lời mẫu của học viên',listen?given:picked,ok?'':'bad')+answer('Đáp án',listen?expected:correct,'good')+'<h2>Vì sao?</h2>'+detail+'</article></div></div>';
 review.scrollTop=0;
 for(const b of review.querySelectorAll('[data-n]'))b.onclick=()=>{if(listen)li=+b.dataset.n;else ri=+b.dataset.n;show()};
 if(!listen)return;
 const audio=$('audio');
 $('select').onchange=e=>audio.playbackRate=Number(e.target.value);
 let segment=false;
 $('audio').onloadedmetadata=()=>audio.currentTime=cue.start;
 $('#play').onclick=async()=>{
   segment=true;audio.currentTime=cue.start;
   try{await audio.play();$('#sound').textContent='Đang phát đoạn '+time(cue.start)+' – '+time(cue.end)}
   catch{$('#sound').textContent='Chưa phát được. Hãy thử nút phát trên thanh âm thanh.'}
 };
 audio.ontimeupdate=()=>{if(segment&&audio.currentTime>=cue.end){audio.pause();segment=false}};
 audio.onpause=()=>$('#sound').textContent='';
}
function route(){
 const hash=location.hash.slice(1);
 mode=['reading','student','teacher','listening'].includes(hash)?hash:'listening';
 for(const a of document.querySelectorAll('nav a')){if(a.hash==='#'+mode)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current')}
 $('audio')?.pause();
 review.hidden=['student','teacher'].includes(mode);
 for(const frame of [student,teacher]){
  frame.hidden=mode!==frame.id;
  if(!frame.hidden&&(!frame.hasAttribute('src')||(frame===student&&dirty))){
   frame.src='writing/'+mode+'.html';
   if(frame===student)dirty=false;
  }
 }
 if(!review.hidden)show();
}
window.addEventListener('message',e=>{if(e.origin===location.origin&&e.source===teacher.contentWindow&&e.data==='fashion-approved')dirty=true});
window.addEventListener('hashchange',route);
route();
