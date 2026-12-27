import { node } from './questions.mjs';

const labels = { listening: 'Listening', reading: 'Reading' };
const outcomes = { correct: 'Đúng', incorrect: 'Sai', blank: 'Bỏ trống' };
const rate = item => item.correct / item.total;
const percent = item => Math.round(rate(item) * 100) + '%';
const scoreText = ({ correct, max, band }) => correct + '/' + max + ' câu đúng · Band ' + band;
const receiptText = ({ id }) => 'Mã biên nhận: ' + id;

function makeTable(headers, className) {
  const table = node('table', '', className);
  const head = table.createTHead().insertRow();
  for (const label of headers) {
    const cell = node('th', label);
    cell.scope = 'col';
    head.append(cell);
  }
  return table;
}

function makeDetails(label, details) {
  const block = node('details', '', 'detail-block');
  block.append(node('summary', label + ' · xem chi tiết ' + details.length + ' câu'));
  const wrap = node('div', '', 'detail-table-wrap');
  const table = makeTable(['Câu', 'Bài làm', 'Đáp án đúng', 'Kết quả'], 'detail-table');
  const body = table.createTBody();
  for (const { number, answer, expected, outcome } of details) {
    const row = body.insertRow();
    row.className = 'detail-row-' + outcome;
    row.append(node('td', String(number).padStart(2, '0') + '.'), node('td', answer.trim() ? answer : '—'),
      node('td', expected), node('td', outcomes[outcome], 'result-' + outcome));
  }
  wrap.append(table);
  block.append(wrap);
  return block;
}

function makeAnalysisCard(title, className, items, empty) {
  const card = node('article', '', 'analysis-card ' + className);
  const list = node('ul', '', 'analysis-list');
  list.append(...(items.length ? items.map(item => node('li',
    `${item.type}: ${item.correct}/${item.total} (${percent(item)})`)) : [node('li', empty)]));
  card.append(node('h4', title), list);
  return card;
}

function makePerformance(label, score, stats) {
  const panel = node('section', '', 'skill-performance-section');
  const heading = node('header', '', 'skill-performance-heading');
  const title = node('div');
  title.append(node('span', 'Phân tích riêng'), node('h3', label));
  heading.append(title, node('strong', scoreText(score)));

  const sorted = [...stats].sort((left, right) => rate(right) - rate(left) || left.type.localeCompare(right.type, 'vi'));
  const best = rate(sorted[0]);
  const worst = rate(sorted.at(-1));
  const analysis = node('div', '', 'analysis-grid');
  analysis.append(makeAnalysisCard('Dạng làm tốt nhất', 'best', sorted.filter(item => rate(item) === best), ''),
    makeAnalysisCard('Dạng cần cải thiện', 'improve', best === worst ? [] : sorted.filter(item => rate(item) === worst),
      'Các dạng đang có kết quả ngang nhau.'));

  const wrap = node('div', '', 'detail-table-wrap');
  const table = makeTable(['Dạng bài', 'Đúng', 'Tổng', 'Tỷ lệ'], 'performance-table');
  const body = table.createTBody();
  for (const item of stats) {
    body.insertRow().append(...[item.type, item.correct, item.total, percent(item)].map(value => node('td', String(value))));
  }
  wrap.append(table);
  panel.append(heading, analysis, wrap);
  return panel;
}

// Read only the review attached to this returned grading. Legacy reports have no figureReview.
function renderFigureReview(criterion, review, essay) {
  const verified = review?.status === 'reference' && review.revision === 'figure-1' &&
    review.imageSha256 === '66f945553c514fd40faf5b5009cfcddfecf8effb758338970c7b701f2ce8f598' &&
    review.unit === '%' && review.precision === 'estimate' &&
    Array.isArray(review.matches) && typeof review.message === 'string' && review.message.trim();
  const card = node('div', '', 'writing-feedback');
  card.append(node('strong', verified ? 'Đối chiếu biểu đồ' : 'Chưa xác minh được số liệu'));
  card.append(node('p', verified ? review.message :
    'Chưa xác minh được biểu đồ hoặc dữ kiện của lượt này. Cần đối chiếu đề gốc trước khi kết luận về số liệu.'));
  criterion.append(card);
  if (!verified) return false;
  const crossing = review.matches.find(item => item?.kind === 'crossing');
  if (!crossing) return true;
  const [start, end] = Array.isArray(crossing.range) ? crossing.range : [];
  if (typeof essay === 'string' && Number.isSafeInteger(start) && Number.isSafeInteger(end) &&
      start >= 0 && end > start && end <= essay.trim().length) {
    const excerpt = node('blockquote', essay.trim().slice(start, end));
    excerpt.lang = 'en';
    card.append(node('p', 'Trong bài của bạn'), excerpt);
  }
  card.append(node('p', 'Mốc B đạt 50% khác thời điểm hai đường gặp nhau. Hãy phân biệt hai mốc khi đọc biểu đồ.'));
  return false;
}

export function renderWritingResult(writing) {
  const writingPanel = document.getElementById('result-writing');
  writingPanel.replaceChildren();
  if (!writing) return;
  const panel = node('section', '', 'writing-result-section');
  const header = node('header', '', 'writing-result-heading');
  const title = node('div');
  const status = writing.result.status;
  const grading = writing.result.grading;
  const label = status === 'ready' ? 'Band ' + grading.band :
    status === 'review_required' ? 'Đã nộp · Cần kiểm tra kết quả' :
    ['queued', 'grading'].includes(status) ? 'Đã nộp · Đang chấm' : 'Đã nộp · Chưa chấm';
  title.append(node('span', 'Writing Task 1'), node('h3', label));
  header.append(title, node('p', receiptText(writing.receipt)));
  panel.append(header);
  if (writing.receipt.late) panel.append(node('p', 'Đã dùng bản nháp máy chủ lưu trước khi hết giờ.'));
  if (grading?.blank) panel.append(node('p', 'Bài viết bỏ trống.'));
  if (grading?.criteria?.length) {
    const detail = node('details', '', 'detail-block');
    const names = { TA: 'Task Achievement', CC: 'Coherence and Cohesion', LR: 'Lexical Resource', GRA: 'Grammatical Range and Accuracy' };
    detail.append(node('summary', 'Xem bài viết và nhận xét chi tiết'));
    detail.append(node('div', writing.answers.essay, 'writing-feedback analysis-card'));
    for (const { code, band, feedback, components = [] } of grading.criteria) {
      const criterion = node('article', '', 'analysis-card');
      criterion.append(node('h4', names[code] + ' · Band ' + band));
      const check = code === 'TA' && status === 'ready' && Object.hasOwn(grading, 'figureReview');
      const showData = !check || renderFigureReview(criterion, grading.figureReview, writing.answers.essay);
      if (check && !showData) {
        const alert = node('p', '', 'writing-feedback');
        alert.append(node('strong', 'Số liệu trong bài cần đối chiếu. '),
          document.createTextNode('Band trên phiếu vẫn là điểm đã trả. Ghi chú này không tự đổi điểm. Mở phần chi tiết để xem lý do. Nếu cần kiểm tra lại, gửi mã biên nhận cho giáo viên. Không cần nộp lại.'));
        header.after(alert);
      }
      if (showData) criterion.append(node('p', feedback, 'writing-feedback'));
      for (const component of components) {
        if (!showData && component.label !== 'Đặc điểm chính và tổng quan') continue;
        criterion.append(node('h5', component.label), node('p', component.feedback, 'writing-feedback'));
      }
      detail.append(criterion);
    }
    panel.append(detail);
  }
  writingPanel.append(panel);
}

export function renderResult({ identity, review, sections, studentId, classId }) {
  const byId = id => document.getElementById(id);
  const skills = Object.keys(labels);
  const writing = sections.writing;
  const progress = byId('result-progress');
  const steps = [...skills.map(skill => labels[skill]), ...(writing ? ['Writing'] : []), 'Kết quả'];
  progress.classList.toggle('has-writing', Boolean(writing));
  progress.replaceChildren(...steps.map((label, index) =>
    node('li', index + 1 + '. ' + label, index === steps.length - 1 ? 'active' : 'done')));
  progress.lastElementChild.setAttribute('aria-current', 'step');
  byId('result-student').textContent = identity?.student ?? studentId;
  byId('result-meta').textContent = (identity?.className ?? classId) + ' · Mock Test · Khóa 56';
  byId('scores').replaceChildren(...skills.map(skill => {
    const { result, receipt } = sections[skill];
    const card = node('article', '', 'summary-card');
    card.append(node('span', labels[skill]), node('strong', scoreText(result)),
      node('small', receiptText(receipt)));
    if (receipt.late) card.append(node('small', 'Điểm tính theo bản nháp đã lưu trước khi hết giờ.'));
    return card;
  }));
  byId('result-status').textContent = 'Listening và Reading được phân tích riêng.';
  renderWritingResult(writing);
  byId('result-details').replaceChildren(...skills.filter(skill => review?.[skill]?.rows.length)
    .map(skill => makeDetails(labels[skill], review[skill].rows)));
  byId('result-performance').replaceChildren(...skills.filter(skill => review?.[skill]?.stats.length)
    .map(skill => makePerformance(labels[skill], sections[skill].result, review[skill].stats)));
}
