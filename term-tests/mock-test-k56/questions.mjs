export function node(tag, text = '', className = '') {
  const element = document.createElement(tag);
  element.textContent = text;
  if (className) element.className = className;
  return element;
}

function tagged(number) {
  const tag = node('span', String(number), 'q-number');
  tag.dataset.question = number;
  return tag;
}

const listeningNoteHeadings = new Map([
  [7, {
    sections: ['General information about hostel accommodation'],
  }],
  [27, {
    sections: ['Executive summary', 'Problems', 'Implementation', 'Conclusion'],
  }],
  [31, {
    sections: ['13th—16th centuries', '17th century', '18th century'],
    groups: new Map([
      ['Their use was mainly to do with:', false],
      ['Scientists were interested in using ideas from fireworks displays:', false],
      ['London:', true],
      ['St Petersburg:', true],
      ['Paris:', true],
    ]),
  }],
]);

function appendChronology(note, lines, headings, textWithGaps) {
  let points;
  let details;
  for (const line of lines) {
    if (headings.sections.includes(line)) {
      const period = node('section', '', 'listening-note-section');
      points = node('ul', '', 'listening-note-points');
      period.append(node('h5', line), points);
      note.append(period);
      details = null;
      continue;
    }
    const item = node('li');
    if (headings.groups.has(line)) {
      item.append(headings.groups.get(line) ? node('h6', line) : textWithGaps(line));
      details = node('ul', '', 'listening-note-details');
      item.append(details);
      points.append(item);
    } else {
      item.append(textWithGaps(line));
      (details ?? points).append(item);
    }
  }
}

function renderListeningNotes(lines, headings, textWithGaps) {
  const [title, ...body] = lines;
  const note = node('div', '', 'note listening-notes');
  note.append(node('h4', title, 'listening-title'));
  if (headings.groups) {
    note.classList.add('listening-chronology');
    appendChronology(note, body, headings, textWithGaps);
    return note;
  }
  let section = note;
  for (const line of body) {
    if (headings.sections.includes(line)) {
      section = node('section', '', 'listening-note-section');
      section.append(node('h5', line));
      note.append(section);
    } else {
      section.append(textWithGaps(line));
    }
  }
  return note;
}

const readingMatchSides = new Map([[19, 'right'], [27, 'left'], [33, 'left']]);

function readingReference(lines, roman) {
  const [title, ...entries] = lines;
  const reference = node('div', '', 'reading-reference');
  const list = node('ul');
  for (const line of entries) {
    const parts = line.match(roman ? /^([ivxlcdm]+)\s+(.+)$/i : /^([A-Z]\.)\s+(.+)$/);
    const item = node('li');
    if (parts) {
      const label = roman ? parts[1].toUpperCase() + ' -' : parts[1];
      item.append(node('strong', label), node('span', ' ' + parts[2]));
    } else {
      item.textContent = line;
    }
    list.append(item);
  }
  reference.append(node('h4', title), list);
  return reference;
}

export function renderPart({ part, questions, passage, state, onChange, onFocus, onFlag }) {
  const isListening = !part.passageTitle;
  const fragment = document.createDocumentFragment();
  const gapPattern = /(\d+)\.\s*(\$?)_+/g;
  const flagButton = number => {
    const button = node('button', '⚑', 'inline-flag');
    button.type = 'button';
    button.dataset.flag = number;
    button.setAttribute('aria-label', 'Đánh dấu câu ' + number);
    button.addEventListener('click', () => onFlag(number));
    return button;
  };
  const textWithGaps = text => {
    const paragraph = node('p');
    let end = 0;
    for (const match of text.matchAll(gapPattern)) {
      const number = Number(match[1]);
      paragraph.append(text.slice(end, match.index));
      const wrapper = node('label', '', 'gap');
      wrapper.append(tagged(number), match[2]);
      const input = node('input');
      input.type = 'text';
      input.maxLength = 120;
      input.autocomplete = 'off';
      input.spellcheck = false;
      input.value = state.answers[number] ?? '';
      input.setAttribute('aria-label', 'Câu ' + number);
      input.addEventListener('focus', () => onFocus(number));
      input.addEventListener('input', () => onChange(number, input.value));
      wrapper.append(input);
      paragraph.append(wrapper, flagButton(number));
      end = match.index + match[0].length;
    }
    paragraph.append(text.slice(end));
    return paragraph;
  };
  const addQuestion = block => {
    const number = block.numbers[0];
    const container = node('div', '', 'question');
    const heading = node('p');
    heading.append(...block.numbers.map(tagged), '. ', block.prompt);
    if (block.numbers.length === 2) heading.children[0].after('–');
    const title = node('div', '', 'question-title');
    title.append(heading, ...block.numbers.map(flagButton));
    container.append(title);
    if (typeof block.options[0] === 'string') {
      const select = node('select');
      select.setAttribute('aria-label', 'Câu ' + number);
      select.add(new Option('Nhấn để chọn', ''));
      const roman = !isListening && block.options[0] === 'i';
      for (const option of block.options) select.add(new Option(roman ? option.toUpperCase() : option, option));
      select.value = state.answers[number] ?? '';
      select.addEventListener('focus', () => onFocus(number));
      select.addEventListener('change', () => onChange(number, select.value));
      container.append(select);
      return container;
    }
    const multiple = block.numbers.length === 2;
    const inputs = [];
    for (const { value, label } of block.options) {
      const option = node('label');
      const input = node('input');
      input.type = multiple ? 'checkbox' : 'radio';
      input.name = 'question-' + number;
      input.value = value;
      input.checked = block.numbers.some(i => state.answers[i] === value);
      input.addEventListener('focus', () => onFocus(number));
      input.addEventListener('change', () => {
        if (!multiple) {
          onChange(number, value);
          return;
        }
        const picked = inputs.filter(item => item.checked).map(item => item.value);
        if (picked.length > 2) {
          input.checked = false;
          return;
        }
        for (const [i, n] of block.numbers.entries()) onChange(n, picked[i] ?? '');
      });
      inputs.push(input);
      option.append(input, value + '. ' + label);
      container.append(option);
    }
    return container;
  };

  const addFigure = block => {
    const figure = node('figure');
    const image = node('img');
    image.alt = block.alt;
    image.src = state.mapUrl ?? '/api/map?studentId=' + encodeURIComponent(state.studentId);
    figure.append(image);
    return figure;
  };
  for (const group of part.groups) {
    const section = node('section', '', 'group');
    const start = group.numbers[0];
    const last = group.numbers.at(-1);
    const intro = node('header', '', 'group-intro');
    intro.append(node('h3', start === last ? 'Question ' + start : 'Questions ' + start + '–' + last));
    const truthList = node('ul', '', 'reading-truth-list');
    for (const line of group.instructions) {
      const definition = !isListening && start === 1 && line.match(/^(TRUE|FALSE|NOT GIVEN)\s+(.*)$/);
      if (definition) {
        const item = node('li');
        item.append(node('strong', definition[1]), ' ' + definition[2]);
        truthList.append(item);
      } else {
        intro.append(node('p', line));
      }
    }
    if (truthList.childElementCount) intro.append(truthList);
    section.append(intro);
    fragment.append(section);
    const [first, ...remaining] = group.blocks;
    const referenceSide = !isListening && readingMatchSides.get(start);
    if (referenceSide && first?.type === 'notes' && remaining.length && remaining.every(block => block.type === 'question')) {
      const layout = node('div', '', 'reading-match reading-reference-' + referenceSide);
      layout.classList.toggle('reading-headings', start === 27);
      const reference = readingReference(first.lines, start === 27);
      const answers = node('div', '', 'reading-match-answers');
      answers.append(...remaining.map(addQuestion));
      layout.append(...(referenceSide === 'right' ? [answers, reference] : [reference, answers]));
      section.append(layout);
      continue;
    }
    if (isListening && first?.type === 'image' && remaining.length && remaining.every(block => block.type === 'question')) {
      const layout = node('div', '', 'listening-map-layout');
      const answers = node('div', '', 'listening-map-answers');
      answers.append(...remaining.map(addQuestion));
      layout.append(addFigure(first), answers);
      section.append(layout);
      continue;
    }
    for (const block of group.blocks) {
      switch (block.type) {
        case 'text':
          section.append(isListening
            ? node('h4', block.text, 'listening-title listening-topic')
            : node('p', block.text));
          break;
        case 'question': section.append(addQuestion(block)); break;
        case 'notes': {
          const headings = isListening && listeningNoteHeadings.get(start);
          if (headings) {
            section.append(renderListeningNotes(block.lines, headings, textWithGaps));
          } else if (!isListening && start === 14) {
            const [title, ...lines] = block.lines;
            const note = node('div', '', 'note reading-task-notes');
            const list = node('ul');
            for (const line of lines) {
              const item = node('li');
              item.append(textWithGaps(line.replace(/^•\s*/, '')));
              list.append(item);
            }
            note.append(node('h4', title), list);
            section.append(note);
          } else {
            const note = node('div', '', 'note');
            note.append(...block.lines.map(textWithGaps));
            section.append(note);
          }
          break;
        }
        case 'image': section.append(addFigure(block)); break;
        case 'table': {
          const table = node('table');
          for (const [index, row] of block.rows.entries()) {
            const tr = table.insertRow();
            if (index === 0 && row.slice(1).every(cell => !cell.length)) {
              const title = row[0].join(' ');
              const th = node('th');
              if (isListening) th.append(node('h4', title, 'listening-title listening-table-title'));
              else th.textContent = title;
              th.colSpan = row.length;
              tr.append(th);
              continue;
            }
            for (const cell of row) tr.insertCell().append(...cell.map(textWithGaps));
          }
          section.append(table);
          break;
        }
      }
    }
  }
  questions.replaceChildren(fragment);
  passage.replaceChildren();
  if (part.passageTitle) {
    const header = node('header', '', 'passage-title');
    header.append(node('p', part.title), node('h2', part.passageTitle));
    const article = node('div', '', 'passage-text');
    article.append(...part.passage.map(paragraph => {
      const marker = /^[a-z]\.(?=\s)/i.exec(paragraph);
      if (!marker) return node('p', paragraph);
      const paragraphNode = node('p');
      paragraphNode.append(node('strong', marker[0].toUpperCase()), paragraph.slice(marker[0].length));
      return paragraphNode;
    }));
    passage.append(header);
    if (part.intro) passage.append(node('p', part.intro, 'passage-instruction'));
    passage.append(article);
  }
}
