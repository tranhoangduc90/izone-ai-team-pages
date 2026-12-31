'use strict';
// Giảng viên chỉ xem. Trang này không có nút nào ghi vào bài của học viên.
window.namesTeacher=(S,{root,remote,esc})=>{
 const L='ABCDEFGH',{people,questions,title,groups,answerIds}=S.lesson,paragraphs=S.lesson.paragraphs.map(p=>p.text),sp=S.historySpeeches,d=S.draft;
 const time=t=>t?new Date(t).toLocaleString('vi-VN'):'chưa lưu';
 const ids=[...groups.speech,...groups.question];
 const place=id=>{const i=ids.indexOf(id);return i<5?`${L[sp[i].person]} · Lời ở đoạn ${L[sp[i].p]}`:'Câu '+questions[i-5].number};
 const source=id=>{const i=ids.indexOf(id);return i<5?paragraphs[sp[i].p].slice(sp[i].start,sp[i].end):questions[i-5].text};
 const words={correct:['passed','Đạt'],partial:['partial','Còn thiếu ý'],incorrect:['needs','Chưa đạt'],pending:['waiting','Chờ kiểm'],running:['waiting','Đang kiểm']};
 const tone=k=>{const [c,t]=words[k]||words.pending;return `<b class="${c}">${t}</b>`};
 const note=c=>{const x=c.coaching||{};return [x.good,x.issue].filter(Boolean).map(t=>`<p class="src">${esc(t)}</p>`).join('')};
 const who=x=>x?`${x} · ${esc(people[L.indexOf(x)])}`:'chưa chọn';
 const docs={none:'Chưa có',queued:'Đang chờ cập nhật',verified:'Đã cập nhật',review:'Cần kiểm tra'}[S.docs]||'Chưa có';
 const stepNames=['Đọc tên','Tìm & highlight','Nén lời nói','Nén câu 9–13','So sánh & nối'];
 const cell=(id,value,kind,extra='')=>`<div class="cell compressionPart"><header><strong>${place(id)}</strong>${kind?tone(kind):''}</header><p class="src" lang="en">${esc(source(id))}</p><p>${value?esc(value):'<span class="src">Chưa viết</span>'}</p>${extra}</div>`;
 const attempt=(a,j)=>`<details ${j?'':'open'}><summary>Lượt ${a.no}${a.runNo>1?' · Lần làm '+a.runNo:''} · ${a.score}/5 đúng · ${esc(time(a.at))}</summary>
 ${a.answers.map(x=>`<div class="cell compressionPart"><header><strong>Câu ${x.number}</strong><b class="${x.correct?'passed':'needs'}">${x.correct?'Đúng':'Sai'}</b></header><p class="src" lang="en">${esc(questions.find(q=>q.number===x.number).text)}</p><p>Đã chọn ${who(x.chosen)}</p>${x.correct?'':`<p>Đáp án đúng ${who(x.answer)}</p><p class="src">${esc(x.reason)}</p>`}</div>`).join('')}
 <details><summary>10 bản nén khi nộp</summary>${a.cells.map(c=>cell(c.id,c.value,c.kind,note(c)+(c.sample?`<p class="src"><strong>Bản mẫu:</strong> ${esc(c.sample)}</p>`:''))).join('')}</details>
 ${a.flags.length?`<p>Câu đánh dấu: ${a.flags.join(', ')}</p>`:''}${a.notes?`<p>Ghi chú: ${esc(a.notes)}</p>`:''}</details>`;
 const rounds=(S.checkHistory||[]).map(c=>`<div class="round"><strong>${{speech:'Lời nhân vật',question:'Câu hỏi',submit:'Ô sửa trước khi nộp'}[c.group]||''} · Lượt ${c.round}${c.runNo>1?' · Lần làm '+c.runNo:''}</strong> <span class="src">${esc(time(c.at||c.startedAt))}</span>${(c.cells||[]).map(x=>cell(x.id,x.value,x.kind,note(x))).join('')}</div>`).join('');
 root.innerHTML=`<div class="gv"><header class="syncHead"><img src="logo.png" alt="IZONE"><strong>${esc(title)}</strong><small>Giảng viên · Chỉ xem</small></header>
 <h1>${esc(remote.name)}</h1>
 <section><h2>Tình trạng bài</h2><ul class="facts"><li>Đang ở bước: <b>${stepNames[(d.step||2)-1]}</b></li><li>Đã tìm <b>${d.marks.length}/${d.marks.length+d.missing.reduce((a,b)=>a+b,0)}</b> lượt nhắc tên</li><li>Đã nộp <b>${S.submissions.used}/${S.submissions.limit}</b> lượt</li><li>Lưu lần cuối: <b>${esc(time(d.savedAt))}</b></li><li>Homework trên Google Docs: <b>${docs}</b></li></ul></section>
 <section><h2>Các lượt đã nộp</h2>${S.history.map(attempt).join('')||'<p>Học viên chưa nộp lượt nào.</p>'}</section>
 <section><h2>Bài đang làm</h2><p>${answerIds.map((id,i)=>`<span class="pair">Câu ${questions[i].number}: <b>${d.fields[id]||'–'}</b></span>`).join(' ')}</p><details ${S.history.length?'':'open'}><summary>10 bản nén hiện tại</summary>${ids.map(id=>cell(id,d.fields[id])).join('')}</details>
 ${d.flags.length?`<p>Câu đánh dấu: ${d.flags.join(', ')}</p>`:''}${d.notes?`<p>Ghi chú riêng: ${esc(d.notes)}</p>`:''}
 ${d.annotations.length?`<details><summary>${d.annotations.length} chỗ tô và ghi chú trong bài đọc</summary>${d.annotations.map(a=>`<div class="cell"><strong>Đoạn ${esc(a.paragraph)}</strong><p lang="en">${esc(paragraphs[L.indexOf(a.paragraph)].slice(a.start,a.end))}</p>${a.note?`<p class="src">${esc(a.note)}</p>`:''}</div>`).join('')}</details>`:''}</section>
 <section><h2>Các lượt kiểm bản nén</h2>${rounds?`<details><summary>Xem ${S.checkHistory.length} lượt kiểm</summary>${rounds}</details>`:'<p>Chưa có lượt kiểm nào.</p>'}</section></div>`;
 void parent.ReadingServerClient?.compressionPanel?.(root.querySelector('.gv')||root);
};
