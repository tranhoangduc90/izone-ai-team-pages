// Practice resultTable from listening-practice/app.js · 1dd14957. Only sample data, no classroom session.

const escape=value=>String(value).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const KEY={},answers={},rows=[],entries={};
const attempt={id:'sample',status:'submitted',answers,result:{rows}};
const data={key:KEY,explanations:{entries}};
const resultCache=new Map([[attempt.id,data]]);
const total=()=>rows.length;
function add(number,answer,picked){
 KEY[number]=[answer];answers[number]=picked;
 rows.push({number,state:picked===answer?'correct':'incorrect'});
}
function mount(){
 const app=document.querySelector('#app');
 app.innerHTML=resultTable(attempt);
 app.addEventListener('click',event=>{
  const trigger=event.target.closest('[data-action="explanation-toggle"]');
  if(trigger)openDetail(+trigger.dataset.question,trigger);
 });
}
function resultTable(a) {
    const data=resultCache.get(a.id)?.explanations;
    return `<section class="card section answer-explanations" data-attempt-id="${escape(a.id)}" aria-labelledby="explanations-title"><div class="section-heading"><h2 id="explanations-title">Đáp án và giải thích</h2><span class="pill">${total()} câu</span></div><div class="table-wrap detail-table-wrap"><table class="result-table detail-table"><thead><tr><th scope="col">Câu</th><th scope="col">Bài làm</th><th scope="col">Đáp án đúng</th><th scope="col">Kết quả</th><th scope="col">Giải thích</th></tr></thead><tbody>${Object.keys(KEY).map(n=>{
      const row=a.result.rows.find(r=>r.number===+n),correct=row.state==='correct',blank=row.state==='blank';
      const state=correct?'correct':blank?'blank':'incorrect';
      const answers=resultCache.get(a.id).key[n];const key=LESSON?answers.join(' / '):n>=21&&n<=23?answers[0].toUpperCase():answers.join(' / ');
      return `<tr class="detail-row detail-row-${state}" data-result-question="${n}"><td>${String(n).padStart(2,'0')}.</td><td data-label="Bài làm">${escape(a.answers[n]||'—')}</td><td data-label="Đáp án đúng">${key}</td><td class="${correct?'mark-good':blank?'muted':'mark-bad'}"><span class="detail-result-cell result-${state}"><span class="detail-result-icon" aria-hidden="true">${correct?'✓':blank?'–':'✕'}</span>${correct?'Đúng':blank?'Bỏ trống':'Sai'}</span></td><td><button type="button" class="explanation-button" data-action="explanation-toggle" data-question="${n}" aria-haspopup="dialog">Xem giải thích</button></td></tr><tr class="inline-explanation-row" id="explanation-${n}" hidden><td colspan="5">${explanationContent(data?.entries?.[n])}</td></tr>`;
    }).join('')}</tbody></table></div></section>`;
  }

function explanationRuns(runs) {
    return runs.map(run=>{
      let text=escape(run.text.replace(/\n$/, ''));
      if(run.bold)text=`<strong>${text}</strong>`;
      // Mã RGB nguồn giữ riêng nền/chữ; chỉ cho phép mã hex trước khi dựng CSS.
      const color=value=>/^#[0-9a-f]{6}$/i.test(value||'')?value:null;
      const background=color(run.background),foreground=color(run.foreground);
      if(background||foreground){
        const tag=background&&background!=='#ffffff'?'mark':'span';
        const style=[background?`background-color:${background}`:'',foreground?`color:${foreground}`:''].filter(Boolean).join(';');
        text=`<${tag} data-source-background="${background||''}" data-source-foreground="${foreground||''}" style="${style}">${text}</${tag}>`;
      }
      return text;
    }).join('');
  }

function explanationParagraphs(paragraphs) {
    return paragraphs.map(p=>`<p class="${p.bullet?'explanation-bullet':''}">${explanationRuns(p.runs)}</p>`).join('');
  }
  // Lời giải nằm ngay dưới hàng kết quả, giữ mọi đoạn chữ và màu từ Docs.

function explanationContent(e) {
 if(LESSON?.authored)return AuthoredUI.analysisHtml(e,explanationParagraphs);
    if(!e)return '<p class="note warning">Chưa tải được phần giải thích. Hãy tải lại trang.</p>';
    const n=e.number,answer=e.answer.join(' / ');
      let analysis='',evidence=e.evidence;
      if(e.kind==='mcq'){
        evidence=e.options.find(o=>o.correct).evidence;
        analysis=`<h4>Đối chiếu từng phương án</h4><div class="explanation-options">${e.options.map(o=>{
          const optionText=MCQ.find(q=>q.n===n).options['ABCD'.indexOf(o.letter)];
          return `<section class="explanation-option ${o.correct?'is-correct':''}" data-option="${o.letter}"><header><span class="cbt-choice-letter">${o.letter}</span><strong>${o.label?explanationRuns(o.label.runs):escape(optionText)}</strong><span class="option-verdict">${o.correct?'Đáp án đúng':'Loại'}</span></header><div class="explanation-option-body"><span class="explanation-reason-label">${o.verdict}</span>${explanationParagraphs(o.reason)}${!o.correct&&o.evidence.length?`<details class="explanation-option-evidence"><summary>Xem trích dẫn</summary><blockquote>${explanationParagraphs(o.evidence)}</blockquote></details>`:''}</div></section>`;
        }).join('')}</div>`;
      }else{
        analysis=`<h4>${e.kind==='headings'?`Vì sao chọn heading ${answer}?`:'Từ loại và ý nghĩa cần điền'}</h4>${e.heading?`<div class="explanation-heading-text">${explanationParagraphs([e.heading])}</div>`:''}${explanationParagraphs(e.reason)}${e.kind==='summary'?'<p class="explanation-word-limit">Giới hạn: <strong>ONE WORD AND/OR A NUMBER</strong>.</p>':''}`;
      }
    return `<article class="explanation-question evidence" data-explanation-question="${n}" aria-label="Giải thích câu ${n}">${e.prompt?`<div class="explanation-prompt">${explanationRuns(e.prompt.runs)}</div>`:''}<div class="explanation-body"><section class="explanation-analysis">${analysis}</section><aside class="explanation-evidence"><h4>Bằng chứng · ${e.paragraph}</h4><blockquote>${explanationParagraphs(evidence)}</blockquote><p class="explanation-evidence-hint">Từ cùng màu liên kết ý trong câu hỏi với bằng chứng; chữ đỏ giữ phần đối chiếu trong tài liệu.</p></aside></div></article>`;
  }

const parts=[
 [7,'What does Beth suggest James should do about the Icelandic sagas?','Find more books on the topic.','Leave the topic for another time.','Why not leave that for another time?', 'James muốn viết về các saga Iceland. Beth nói nhiều người đã chọn đề tài này nên khó tìm sách. Câu hỏi yêu cầu lời khuyên, vì vậy cần nghe tiếp sau phần nêu khó khăn.','Cấu trúc “Why not…?” diễn đạt lời đề nghị. “Another time” chỉ việc hoãn lại.'],
 [2,'What will happen to the current Scandinavian literature course?','It will continue unchanged.','It will be replaced by more specialised courses.','will be replaced by more specialised courses','“That’ll continue” ở đầu câu nói về khóa điện ảnh Thụy Điển vừa nhắc đến. Sau “but”, Beth chuyển sang khóa văn học Scandinavia và nói rõ thay đổi.','Xác định danh từ mà “that” thay thế trước khi chọn đáp án.'],
 [3,'When will the course on Danish television programmes start?','Next term.','The term after next.','the term after next','Beth nhắc tới khóa học về truyền hình Đan Mạch. Cụm “after next” đẩy thời điểm bắt đầu thêm một học kỳ so với “next term”.','Nghe hết cụm thời gian. Nếu đang ở kỳ 1, mốc được nói tới là kỳ 3.'],
 [6,'Which subject is James initially most interested in?','The Icelandic sagas.','The Icelandic sagas.','the Icelandic sagas','James dùng “my first choice” để nói lựa chọn ban đầu. Việc James thay đổi ý định về sau không làm thay đổi câu trả lời.','Từ “initially” giới hạn câu hỏi ở thời điểm đầu cuộc trao đổi.'],
 [10,'Why does James welcome the suggestion of studying playwrights?','He has already read or seen translated plays.','He has already read or seen translated plays.','read or seen several plays in translation','James nói mình đã đọc hoặc xem một số vở kịch qua bản dịch. Đây là lý do anh đồng ý với gợi ý về các nhà viết kịch.','Cụm “so that would be a good idea” nối trải nghiệm trước đó với quyết định hiện tại.']
];

import {cues} from './data.js';
const LESSON={title:'Scandinavian Studies',lesson:'Demo',groups:[{start:1,end:5,label:'Multiple Choice'}],questionIds:[1,2,3,4,5]};
const sha256='55ba7cb1a65490cde404a36eca6e654040f91d98882d4628528037c0bdb1a30f';
window.LISTENING_CONFIG={apiBase:new URL('../listening-homework/audio-assets/',location.href).href};
const words=[],segments=cues.map(({id,text,speaker,start,end})=>{
 const wordStart=words.length;
 words.push({word:speaker+': '},...text.match(/\S+\s*/g).map(word=>({word})));
 return {id,start,end,wordStart,wordEnd:words.length};
});
const review={audioSha256:sha256,contentVersion:'demo',audioDurationMs:430707,words,segments,questions:{}};
Object.assign(data,{lesson:LESSON,definition:{audio:{sha256}},review,reviewAudioUrl:'scandinavian-studies-55ba7cb1a65490cd.mp3',contentVersion:'demo'});
const MCQ=[];
const distractors=[
 ['Write about the topic immediately.','Beth nêu khó khăn khi tìm sách.','Beth đề nghị hoãn việc này.'],
 ['It will be cancelled without a replacement.','Khóa tiếp tục là khóa điện ảnh.','Các khóa chuyên sâu sẽ thay thế khóa này.'],
 ['This term.','“After next” muộn hơn kỳ tới một kỳ.','Khóa học chưa bắt đầu trong kỳ hiện tại.'],
 ['Modern novels.','Nineteenth-century playwrights.','Đây là đề xuất sau đó của Beth.','James chỉ đồng ý với ý này sau khi nghe gợi ý.'],
 ['He speaks Danish fluently.','He owns several original manuscripts.','James nhắc tới các bản dịch, không nói về khả năng nói tiếng Đan Mạch.','James nói đã đọc hoặc xem kịch, không nói đến bản thảo.']
];
const para=(text,background)=>({runs:[{text,background}]});
parts.forEach(([id,q,given,expected,phrase,reason,tip],i)=>{
 const n=i+1,seg=segments[id],cue=cues[id],d=distractors[i],correct=[1,2,0,2,1][i];
 const options=given===expected?d.slice(0,2):[given,d[0]],notes=d.slice(-2);
 options.splice(correct,0,expected);notes.splice(correct,0,reason+' '+tip);
 MCQ.push({n,options});
 const answer='ABC'[correct],color='#fff49a';
 add(n,answer,'ABC'[options.indexOf(given)]);
 const pos=cue.text.toLowerCase().indexOf(phrase.toLowerCase());
 if(pos<0)throw Error('Transcript mismatch '+n);
 const excerpt={runs:[{text:cue.text.slice(0,pos)},{text:cue.text.slice(pos,pos+phrase.length),background:color},{text:cue.text.slice(pos+phrase.length)}]};
 const marks={};let offset=0;
 for(let w=seg.wordStart+1;w<seg.wordEnd;w++){
  const end=offset+words[w].word.length;
  if(end>pos&&offset<pos+phrase.length)marks[w]={background:color};
  offset=end;
 }
 const clip={id:'cue'+n,startMs:Math.round(seg.start*1000),endMs:Math.round(seg.end*1000),wordStart:seg.wordStart,wordEnd:seg.wordEnd,marks,paragraphs:[excerpt]};
 review.questions[n]={replay:[clip],optionReplay:{}};
 entries[n]={number:n,answer:[answer],prompt:para(q),kind:'mcq',options:options.map((text,j)=>({
  letter:'ABC'[j],label:para(text,j===correct?color:null),correct:j===correct,verdict:j===correct?'Đúng':'Sai',reason:[para(notes[j])],evidence:[excerpt]
 }))};
});
const context={attempt,data,owner:'sample',role:'student',renderParagraphs:explanationParagraphs,renderContent:explanationContent};
function openDetail(number,trigger){window.ListeningReview.open({...context,number,trigger});}
mount();
window.ListeningReview.warm(context);
