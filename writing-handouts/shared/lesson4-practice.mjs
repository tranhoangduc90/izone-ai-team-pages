function ideaGuide(number){
  if(number===4)return '<p>Mỗi thân bài cần 2 ý khác nhau. Chốt hai nguyên nhân và hai ý đánh giá.</p>';
  const guide=number===6
    ?'Thân bài 1 cần một hoặc hai ý. Thân bài 2 cần hai ý khác nhau để em luyện viết ở Bài 7.'
    :'Thân bài 1 cần hai nguyên nhân khác nhau. Thân bài 2 cần một hoặc hai ý đánh giá theo hướng tích cực hoặc tiêu cực em đã chọn.';
  return '<p>'+guide+'</p><details><summary>Nếu chatbot yêu cầu thêm Ý 2 ở thân không bắt buộc</summary>'+
    '<p>Em có thể gửi lời nhắn sau trong cuộc trò chuyện đang làm.</p>'+
    '<p class="instruction">Hãy giúp tôi chốt ý theo yêu cầu này. '+guide+
    ' Hãy để tôi tự chọn ý, hỏi nếu chưa rõ và tổng kết đúng những ý tôi đã chốt cùng quan điểm của tôi.</p></details>';
}
const card = (number,starter) => `<section class="share-practice" aria-labelledby="practice-title">
  <div><p class="headings-kicker">TRƯỚC KHI VIẾT</p><h2 id="practice-title">Thực hiện đoạn chat “Writing Lesson ${number}”</h2>
    <p>Luyện đến khi chatbot kết thúc bài, rồi gửi link chia sẻ cả hội thoại.</p>${ideaGuide(number)}</div>
  <a class="primary practice-open" href="${starter}" target="_blank" rel="noopener">Mở bài luyện ↗</a>
  <details><summary>Cách lấy link chia sẻ</summary><ol>
    <li>Mở bài luyện, nhấn tiếp tục hội thoại và trả lời câu hỏi đầu tiên.</li>
    <li>Luyện theo hướng dẫn. Khi chatbot kết thúc bài, chọn Chia sẻ → Tạo liên kết → Sao chép liên kết.</li>
    <li>Dán link dạng chatgpt.com/share/… vào ô dưới. Nếu luyện tiếp, cập nhật link chia sẻ trước khi kiểm lại.</li>
  </ol><p>Chia sẻ cả cuộc hội thoại để hệ thống đọc được bài luyện.</p></details>
  <label for="practice-share">Link chia sẻ hội thoại</label>
  <div class="share-practice-input"><input id="practice-share" type="url" inputmode="url" autocomplete="off" placeholder="https://chatgpt.com/share/…">
    <button class="secondary" type="button" id="practice-check">Kiểm tra link</button></div>
  <p id="practice-status" role="status" aria-live="polite">Đang đọc trạng thái luyện tập…</p>
</section>`;

export function mountLesson4Practice(workspace, client, activity = 'lesson4') {
  const number = activity === 'lesson8' ? 8 : activity === 'lesson6' ? 6 : 4;
  const starter = 'https://ducizone.short.gy/writing_lesson_' + number;
  if (!workspace.querySelector('.reading-practice-gate')) {
    const layout = workspace.querySelector('.layout');
    const title = layout.querySelector('.page-title');
    title.classList.add('lesson4-page-title');
    layout.before(title);
    layout.insertAdjacentHTML('beforebegin', card(number,starter) + `<div class="reading-practice-gate" data-locked="true">
      <div class="reading-practice-overlay"><section class="reading-practice-lock-notice" role="status" aria-labelledby="practice-lock-title">
        <h2 id="practice-lock-title">Hoàn thành luyện ChatGPT để mở bài viết</h2>
        <p>Gửi link chia sẻ ở trên. Bài viết sẽ mở khi hệ thống xác nhận bạn đã luyện xong.</p>
        <button class="primary" type="button" id="practice-gate-jump">Tới phần luyện ChatGPT ↑</button>
      </section></div></div>`);
    layout.classList.add('reading-practice-content');
    layout.inert = true;
    workspace.querySelector('.reading-practice-gate').append(layout);
  }
  window.ReadingSharePractice.bind({
    content: { practice: true, code: 'writing67-lesson'+number+'-ideas', version: 'v1' },
    client: { ...client, identity: { ownerId: client.ref, courseId: 'handout67' } },
  });
}
