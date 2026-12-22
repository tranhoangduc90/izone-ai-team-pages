// A learner view only. The server controls all sample and evidence rights.
window.readingCompressionCoach = (item, id) => {
  const hint = document.createElement('div');
  if (id) hint.id = id;
  const data = item.coaching;
  hint.className = 'compression-coach';
  if (!data) {
    hint.textContent = item.reason;
    return hint;
  }
  if (item.kind === 'correct') {
    const detail = document.createElement('details');
    const title = document.createElement('summary');
    title.textContent = 'Vì sao em làm đúng?';
    detail.append(title, document.createTextNode(data.good));
    hint.append(detail);
    return hint;
  }
  hint.classList.add(item.kind === 'partial' ? 'some' : 'retry');
  for (const [key, label] of [['good','Em đã làm đúng'], ['issue','Chỗ cần xem lại'], ['read','Đọc lại'], ['ask','Gợi ý sửa bài']]) {
    if (!data[key]) continue;
    const title = document.createElement('strong');
    title.textContent = label;
    const text = document.createElement('p');
    text.append(title, document.createTextNode(data[key]));
    hint.append(text);
  }
  return hint;
};