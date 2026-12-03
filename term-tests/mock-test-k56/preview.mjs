import { node, renderPart } from './questions.mjs';
import { renderResult } from './result.mjs';

const $ = id => document.getElementById(id);
const screens = new Map([
  ['lobby', 'Phòng chờ'],
  ['listening', 'Listening'],
  ['reading', 'Reading'],
  ['writing', 'Writing'],
  ['result', 'Kết quả mẫu'],
]);
const sampleName = 'Học viên minh họa';
const sampleClass = 'Lớp K56 minh họa';
const tabs = new Map();
const parts = {
  listening: { title: 'Listening sample', groups: [{
    numbers: [1, 2, 3], instructions: ['Complete the notes below.', 'Write ONE WORD ONLY for each answer.'],
    blocks: [{ type: 'notes', lines: ['Community library', 'Opening day: 1. _____', 'Bring a 2. _____', 'Ask for the 3. _____ at reception.'] }],
  }] },
  reading: { title: 'Reading passage · Sample', passageTitle: 'A library for everyone',
    intro: 'Read the sample passage and consider the questions below.',
    passage: [
      'A. The community library opened in a former railway building. Volunteers catalogued the first books over the summer. Local groups can now reserve a room for meetings.',
      'B. A monthly repair club helps residents share tools and learn how to maintain everyday objects. The group is open to beginners.',
    ], groups: [{ numbers: [1, 2], instructions: ['Do the statements agree with the information given?'],
      blocks: [
        { type: 'question', numbers: [1], prompt: 'The library occupies a former railway building.', options: ['TRUE', 'FALSE', 'NOT GIVEN'] },
        { type: 'question', numbers: [2], prompt: 'The repair club meets every week.', options: ['TRUE', 'FALSE', 'NOT GIVEN'] },
      ],
    }],
  },
};

function sampleWriting() {
  const heading = text => {
    const header = node('header', '', 'writing-pane-title');
    header.append(node('h2', text));
    return header;
  };
  const chart = node('div', '', 'sample-chart');
  chart.setAttribute('role', 'img');
  chart.setAttribute('aria-label', 'Sample chart. Library 50 percent, park 30 percent, museum 20 percent.');
  chart.append(...['Library 50%', 'Park 30%', 'Museum 20%'].map(label => node('span', label)));
  const prompt = node('div', '', 'writing-prompt-body');
  prompt.append(node('p', 'The chart below shows how a group of residents chose to spend a free afternoon.'),
    node('p', 'Summarise the information by selecting and reporting the main features, and make comparisons where relevant.', 'writing-follow-up'),
    chart, node('p', 'Write at least 150 words.', 'writing-minimum'));
  const outline = node('section', '', 'writing-outline');
  const label = node('label', 'Dàn ý mẫu');
  label.htmlFor = 'writing-outline';
  const notes = node('textarea');
  notes.id = 'writing-outline';
  notes.readOnly = true;
  outline.append(label, notes);
  prompt.append(outline);
  const essay = node('textarea');
  essay.id = 'writing-essay';
  essay.readOnly = true;
  essay.setAttribute('aria-label', 'Ô bài viết minh họa');
  $('passage').replaceChildren(heading('Đề bài'), prompt);
  $('questions').replaceChildren(heading('Bài làm của bạn'), essay, node('footer', '0 từ', 'writing-word-count'));
}

function show(key) {
  if (!screens.has(key)) return;
  for (const [id, button] of tabs) button.setAttribute('aria-pressed', String(id === key));
  $('lobby').hidden = key !== 'lobby';
  $('result').hidden = key !== 'result';
  const exam = ['reading', 'listening', 'writing'].includes(key);
  $('exam').hidden = !exam;
  $('header-actions').hidden = !exam;
  if (!exam) return;
  const writing = key === 'writing';
  const listening = key === 'listening';
  $('skill-name').textContent = writing ? 'Writing Task 1' : screens.get(key) + ' · Câu hỏi minh họa';
  $('submit').textContent = 'Nộp bài ' + screens.get(key);
  $('answered-count').hidden = writing;
  $('answered-count').textContent = '0/' + (parts[key]?.groups[0].numbers.length ?? 0) + ' đã nhập';
  $('columns').classList.toggle('reading', key === 'reading');
  $('columns').classList.toggle('writing', writing);
  $('passage').hidden = listening;
  $('open-notes').hidden = writing;
  $('exam-volume-label').hidden = !listening;
  $('writing-divider').hidden = !writing;
  $('navigation').hidden = writing;
  $('clock').textContent = writing ? '30:00' : listening ? '29:15' : '60:00';
  [...$('exam-steps').children].forEach((step, index) => {
    step.classList.toggle('active', ['listening', 'reading', 'writing'][index] === key);
    step.hidden = false;
  });
  $('exam-steps').classList.add('has-writing');
  $('result-step').textContent = '4. Kết quả';
  const tab = node('button', writing ? 'Task 1' : listening ? 'Part 1 mẫu' : 'Passage 1 mẫu', 'button');
  tab.setAttribute('aria-pressed', 'true');
  tab.disabled = true;
  $('part-navigation').replaceChildren(tab);
  if (writing) {
    sampleWriting();
  } else {
    renderPart({ part: parts[key], questions: $('questions'), passage: $('passage'),
      state: { answers: {} }, onChange() {}, onFocus() {}, onFlag() {} });
    $('navigation').replaceChildren(...parts[key].groups[0].numbers.map(number => node('button', String(number))));
  }
  for (const input of $('exam').querySelectorAll('button, input, select')) input.disabled = true;
}

for (const [key, label] of screens) {
  const button = node('button', label, 'button');
  button.type = 'button';
  button.addEventListener('click', () => show(key));
  tabs.set(key, button);
  $('preview-screens').append(button);
}

for (const [id, value] of [['class', sampleClass], ['student', sampleName]]) {
  $(id).replaceChildren(new Option(value, 'demo'));
  $(id).disabled = true;
}
$('download').textContent = 'Audio sẽ được kiểm khi bài thi mở.';
$('preview-state').textContent = 'Bản xem trước không phát audio.';
$('start').disabled = true;
const receipt = { id: 'minh-hoa' };
const rows = [
  { number: 1, answer: 'A', expected: 'A', outcome: 'correct' },
  { number: 2, answer: 'C', expected: 'B', outcome: 'incorrect' },
  { number: 3, answer: '', expected: 'D', outcome: 'blank' },
];
const sampleSection = type => ({ rows, stats: [{ type, correct: 1, total: 3 }] });
renderResult({
  identity: { student: sampleName, className: sampleClass },
  sections: {
    listening: { result: { correct: 26, max: 40, band: 6 }, receipt },
    reading: { result: { correct: 30, max: 40, band: 7 }, receipt },
    writing: { result: { status: 'submitted' }, receipt },
  },
  review: { listening: sampleSection('Điền ghi chú'), reading: sampleSection('True / False / Not Given') },
});
$('result').querySelector('.result-completion').textContent = 'Đây là kết quả minh họa.';
show('lobby');
