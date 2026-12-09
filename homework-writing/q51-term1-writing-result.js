// Writing component from the published Term Test 1 K67 CBT Pages bundle (99caaf3b).
function countWords(value) {
  const normalized = String(value || '').trim();
  return normalized ? normalized.split(/\s+/u).length : 0;
}

function formatBand(value) {
  const band = Number(value);
  return Number.isFinite(band) ? String(band) : '—';
}

function criterionTitle(code, taskNumber) {
  return {
    TA: 'Task Achievement',
    TR: 'Task Response',
    CC: 'Coherence & Cohesion',
    LR: 'Lexical Resource',
    GRA: 'Grammatical Range & Accuracy'
  }[code] || `${taskNumber === 1 ? 'Task 1' : 'Task 2'} · ${code}`;
}

function cleanWritingFeedback(value) {
  return String(value || '')
    .replace(/\r/g, '')
    .replace(/^.*\]\(https:\/\/(?:docs|drive)\.google\.com\/[^)]+\).*$/gim, '')
    .replace(/https:\/\/(?:docs|drive)\.google\.com\/\S+/gi, '')
    // Link do bộ chấm sinh có thể mã hóa # thành %23; nút mở chi tiết đã có riêng.
    .replace(/\[\s*\(?\s*Xem phân tích chi tiết[^\]]*\]\(\s*\*?(?:\.\/)?(?:ensuremath:)?(?:#|%23)[a-z0-9_-]+\*?\s*\)/gi, '')
    .replace(/^\s*\(?\s*Xem phân tích chi tiết[^\n]*\)?\s*$/gim, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function writingReportSummary(value) {
  const cleaned = cleanWritingFeedback(value);
  const markerIndex = cleaned.search(/Nhận xét từng tiêu chí/iu);
  if (markerIndex < 0) return cleaned;
  const separatorIndex = cleaned.lastIndexOf('---', markerIndex);
  const headingIndex = cleaned.lastIndexOf('#', markerIndex);
  const cutIndex = separatorIndex >= 0
    ? separatorIndex
    : headingIndex >= 0
      ? headingIndex
      : markerIndex;
  return cleaned.slice(0, cutIndex).trim();
}

function looksLikeWritingHtml(value) {
  return /<\/?[a-z][a-z0-9-]*(?:\s[^>]*)?>/i.test(String(value || ''));
}

function appendSanitizedWritingHtml(target, value) {
  const allowedTags = new Set([
    'p', 'div', 'span', 'strong', 'b', 'em', 'i', 'ul', 'ol', 'li', 'br',
    'blockquote', 'table', 'thead', 'tbody', 'tfoot', 'tr', 'th', 'td'
  ]);
  const blockedTags = new Set([
    'script', 'style', 'template', 'iframe', 'object', 'embed', 'svg', 'math',
    'form', 'input', 'button', 'textarea', 'select', 'option', 'link', 'meta'
  ]);
  // Giao diện không dùng thuộc tính HTML nguồn: bỏ trước khi parse để không kích hoạt style/tài nguyên.
  // Đây chỉ là tiền xử lý; danh sách node an toàn bên dưới vẫn là cổng lọc cuối cùng.
  const inertHtml = String(value || '')
    .replace(/<style\b[^>]*>[\s\S]*?<\/style\s*>/gi, '')
    .replace(/<([a-z][a-z0-9-]*)(?:\s+(?:[^"'<>]|"[^"]*"|'[^']*')*)?\s*\/?>/gi, '<$1>');
  const parsed = new DOMParser().parseFromString(inertHtml, 'text/html');

  const cloneSafeNode = node => {
    if (node.nodeType === 3) return document.createTextNode(node.textContent || '');
    if (node.nodeType !== 1) return null;
    const sourceTag = String(node.tagName || '').toLowerCase();
    if (blockedTags.has(sourceTag)) return null;
    const outputTag = /^h[1-6]$/.test(sourceTag)
      ? 'h5'
      : sourceTag === 'b'
        ? 'strong'
        : sourceTag === 'i'
          ? 'em'
          : allowedTags.has(sourceTag)
            ? sourceTag
            : null;
    const output = outputTag ? document.createElement(outputTag) : document.createDocumentFragment();
    for (const child of Array.from(node.childNodes || [])) {
      const safeChild = cloneSafeNode(child);
      if (safeChild) output.append(safeChild);
    }
    return output;
  };

  for (const child of Array.from(parsed.body.childNodes || [])) {
    const safeChild = cloneSafeNode(child);
    if (safeChild) target.append(safeChild);
  }
}

function appendSafeWritingFeedback(target, value) {
  const appendInline = (parent, source) => {
    const text = String(source || '');
    const tokenPattern = /\*\*([^*]+)\*\*|\*([^*]+)\*|\[([^\]]+)\]\((https:\/\/[^)\s]+)\)/g;
    let cursor = 0;
    for (const match of text.matchAll(tokenPattern)) {
      if (match.index > cursor) parent.append(document.createTextNode(text.slice(cursor, match.index)));
      if (match[1]) {
        const strong = document.createElement('strong');
        strong.textContent = match[1];
        parent.append(strong);
      } else if (match[2]) {
        const emphasis = document.createElement('em');
        emphasis.textContent = match[2];
        parent.append(emphasis);
      } else {
        const link = document.createElement('a');
        link.href = match[4];
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        link.referrerPolicy = 'no-referrer';
        link.textContent = match[3];
        parent.append(link);
      }
      cursor = match.index + match[0].length;
    }
    if (cursor < text.length) parent.append(document.createTextNode(text.slice(cursor)));
  };

  const cleaned = cleanWritingFeedback(value || 'Chưa có nhận xét tổng hợp.');
  if (looksLikeWritingHtml(cleaned)) {
    appendSanitizedWritingHtml(target, cleaned);
    return;
  }

  const normalized = cleaned
    .replace(/[ \t]+(?=#{2,4}\s+\*\*)/g, '\n');
  const lines = normalized.split('\n');
  let index = 0;
  while (index < lines.length) {
    const rawLine = lines[index];
    const line = rawLine.trim();
    if (!line) {
      index += 1;
      continue;
    }
    const heading = line.match(/^(#{1,5})\s+(?:\*\*([^*]+)\*\*|([^#]+?))(?:\s+([\s\S]*))?$/);
    if (heading) {
      const title = document.createElement('h5');
      title.textContent = String(heading[2] || heading[3] || '').trim();
      target.append(title);
      if (heading[4]) {
        const paragraph = document.createElement('p');
        appendInline(paragraph, heading[4]);
        target.append(paragraph);
      }
      index += 1;
      continue;
    }

    const listItem = line.match(/^(?:([-*])|(\d+)\.)\s+(.+)$/);
    if (listItem) {
      const ordered = Boolean(listItem[2]);
      const list = document.createElement(ordered ? 'ol' : 'ul');
      while (index < lines.length) {
        const candidate = lines[index].trim().match(/^(?:([-*])|(\d+)\.)\s+(.+)$/);
        if (!candidate || Boolean(candidate[2]) !== ordered) break;
        const item = document.createElement('li');
        appendInline(item, candidate[3]);
        list.append(item);
        index += 1;
      }
      target.append(list);
      continue;
    }

    const paragraphLines = [line];
    index += 1;
    while (index < lines.length) {
      const candidate = lines[index].trim();
      if (!candidate) break;
      if (/^#{1,5}\s+/.test(candidate) || /^(?:[-*]|\d+\.)\s+/.test(candidate)) break;
      paragraphLines.push(candidate);
      index += 1;
    }
    const paragraph = document.createElement('p');
    appendInline(paragraph, paragraphLines.join(' '));
    target.append(paragraph);
  }
}

function writingCriterionSections(value) {
  const text = cleanWritingFeedback(value);
  if (!text) return [];
  const sections = [];
  let current = null;
  for (const rawLine of text.split('\n')) {
    const line = rawLine.trim();
    const heading = line.match(/^#{2,5}\s+(?:\*\*)?(.+?)(?:\*\*)?\s*$/);
    const title = String(heading?.[1] || '').replace(/\*\*/g, '').trim();
    if (heading && /^\d+\.\s+/.test(title)) {
      if (current) sections.push({ title: current.title, body: current.body.join('\n').trim() });
      current = { title, body: [] };
      continue;
    }
    if (heading && /KẾT LUẬN/i.test(title)) {
      if (current) sections.push({ title: current.title, body: current.body.join('\n').trim() });
      current = null;
      break;
    }
    if (current) current.body.push(rawLine);
  }
  if (current) sections.push({ title: current.title, body: current.body.join('\n').trim() });
  return sections;
}

function writingCriterionFallbackSummary(value) {
  const cleaned = cleanWritingFeedback(value);
  const beforeConclusion = cleaned.split(/^#{2,5}\s+(?:\*\*)?KẾT LUẬN/im)[0];
  return beforeConclusion
    .replace(/^#{1,5}\s+.*$/gm, '')
    .replace(/^\s*\*\*[^\n]*Band[^\n]*\*\*\s*$/gim, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

// Nhận nhận xét gốc; giữ nguyên phần giải thích giới hạn điểm thay vì bỏ khi tách khía cạnh.
// Không tính lại điểm ở trình duyệt. Nếu không có kết luận riêng thì không thêm nội dung giả.
function writingCriterionConclusion(value) {
  const cleaned = cleanWritingFeedback(value);
  const marker = /^#{2,5}\s+(?:\*\*)?KẾT LUẬN(?:\*\*)?\s*$/im.exec(cleaned);
  return marker ? cleaned.slice(marker.index + marker[0].length).trim() : '';
}

function appendWritingComponent(parent, component, section, index, criterionCode, taskNumber) {
  const aspect = document.createElement('section');
  aspect.className = 'writing-component';
  const title = document.createElement('h5');
  title.textContent = section?.title || `${index + 1}. ${component?.label || component?.code || 'Khía cạnh'}`;
  aspect.append(title);

  const summaryValue = cleanWritingFeedback(component?.summary || section?.body || '');
  if (summaryValue) {
    const summary = document.createElement('div');
    summary.className = 'writing-component-summary writing-feedback-richtext';
    appendSafeWritingFeedback(summary, summaryValue);
    aspect.append(summary);
  }

  const detailValue = cleanWritingFeedback(component?.feedback || '');
  if (detailValue) {
    const detailId = `writingDetail${taskNumber}${criterionCode}${index}`;
    const toggle = document.createElement('button');
    toggle.type = 'button';
    toggle.className = 'writing-component-toggle';
    toggle.setAttribute('aria-expanded', 'false');
    toggle.setAttribute('aria-controls', detailId);
    toggle.textContent = 'Xem phân tích chi tiết và cách cải thiện';
    const detail = document.createElement('div');
    detail.id = detailId;
    detail.className = 'writing-component-detail writing-feedback-richtext';
    detail.hidden = true;
    appendSafeWritingFeedback(detail, detailValue);
    toggle.addEventListener('click', () => {
      const willOpen = detail.hidden;
      detail.hidden = !willOpen;
      toggle.setAttribute('aria-expanded', String(willOpen));
      toggle.textContent = willOpen
        ? 'Thu gọn phân tích chi tiết'
        : 'Xem phân tích chi tiết và cách cải thiện';
    });
    aspect.append(toggle, detail);
  }
  parent.append(aspect);
}

export function openWritingFeedback(taskResult, task, essayValue) {
  const taskNumber = Number(taskResult.taskNumber);
  const isTermK67 = true;
  const dialog = document.createElement('dialog');
  dialog.className = 'writing-feedback-dialog';
  dialog.setAttribute('aria-labelledby', `writingFeedbackTitle${taskNumber}`);

  const shell = document.createElement('div');
  shell.className = 'writing-feedback-shell';
  const header = document.createElement('header');
  header.className = 'writing-feedback-header';
  const headerCopy = document.createElement('div');
  const eyebrow = document.createElement('span');
  eyebrow.textContent = `Kết quả ${task.label}`;
  const title = document.createElement('h2');
  title.id = `writingFeedbackTitle${taskNumber}`;
  title.textContent = `${task.label} · Band ${formatBand(taskResult.taskScore)}`;
  const meta = document.createElement('p');
  meta.textContent = `${Number(taskResult.wordCount || countWords(essayValue))} từ · ${taskResult.gradingMethod==='blank_rule'?'Điểm theo quy tắc bài trắng':'Chấm theo 4 tiêu chí IELTS'}`;
  headerCopy.append(eyebrow, title, meta);
  const closeButton = document.createElement('button');
  closeButton.type = 'button';
  closeButton.className = 'writing-feedback-close';
  closeButton.setAttribute('aria-label', 'Đóng bài chấm Writing');
  closeButton.textContent = '×';
  closeButton.addEventListener('click', () => dialog.close());
  header.append(headerCopy, closeButton);

  const layout = document.createElement('div');
  layout.className = 'writing-feedback-layout';
  const sourcePane = document.createElement('section');
  sourcePane.className = 'writing-feedback-source';
  const promptTitle = document.createElement('h3');
  promptTitle.textContent = 'Đề bài';
  const prompt = document.createElement('p');
  prompt.className = 'writing-feedback-prompt';
  prompt.textContent = task.prompt || '';
  sourcePane.append(promptTitle, prompt);
  if (task.followUp) {
    const followUp = document.createElement('p');
    followUp.className = 'writing-feedback-prompt';
    followUp.textContent = task.followUp;
    sourcePane.append(followUp);
  }
  // Chỉ Task 1 có hình đề; Task 2 bỏ hoàn toàn phần ảnh, kể cả dữ liệu cũ có giá trị.
  if (taskNumber === 1 && (typeof task.image === 'object' ? task.image?.src : task.image)) {
    const image = document.createElement('img');
    image.src = typeof task.image === 'object' ? task.image.src : task.image;
    image.alt = typeof task.image === 'object' && task.image.alt
      ? task.image.alt
      : `Hình minh họa ${task.label}`;
    image.className = 'writing-feedback-image';
    sourcePane.append(image);
  }
  const reportSummary = writingReportSummary(taskResult.report);
  if (reportSummary) {
    const reportTitle = document.createElement('h3');
    reportTitle.textContent = 'Nhận xét tổng hợp';
    const report = document.createElement('div');
    report.className = 'writing-feedback-text writing-feedback-richtext';
    appendSafeWritingFeedback(report, isTermK67
      ? reportSummary.replace(/>\s+</g, '><')
      : reportSummary);
    sourcePane.append(reportTitle, report);
  }
  const essayTitle = document.createElement('h3');
  essayTitle.textContent = 'Bài viết của học viên';
  const essay = document.createElement('div');
  essay.className = `writing-feedback-essay${essayValue.trim() ? '' : ' is-empty'}`;
  essay.lang = 'en';
  essay.textContent = essayValue.trim() || 'Chưa có nội dung bài viết.';
  sourcePane.append(essayTitle, essay);
  const scorePane = document.createElement('section');
  scorePane.className = 'writing-feedback-scores';
  const scoreTitle = document.createElement('h3');
  scoreTitle.textContent = taskResult.gradingMethod==='blank_rule'?'Quy tắc tính điểm':'Nhận xét theo tiêu chí';
  scorePane.append(scoreTitle);
  if (taskResult.gradingMethod==='blank_rule') {
    const explanation=document.createElement('p');
    explanation.textContent='Không có nội dung bài làm. Task bắt buộc đã nộp nhận Band 0; điểm này vẫn được tính vào Writing tổng. Không sử dụng AI để nhận xét bài trắng.';
    scorePane.append(explanation);
  }
  for (const criterion of Array.from(taskResult.criteria || [])) {
    const card = document.createElement('article');
    card.className = 'writing-criterion-card';
    const criterionHeader = document.createElement('header');
    const criterionName = document.createElement('h4');
    criterionName.textContent = criterion.name || criterionTitle(criterion.code, taskNumber);
    const criterionScore = document.createElement('strong');
    criterionScore.textContent = `Band ${formatBand(criterion.bandScore)}`;
    criterionHeader.append(criterionName, criterionScore);
    card.append(criterionHeader);
    const components = Array.from(criterion.components || []);
    const sections = writingCriterionSections(criterion.feedback);
    const componentCount = Math.max(components.length, sections.length);
    if (componentCount) {
      const componentList = document.createElement('div');
      componentList.className = 'writing-component-list';
      for (let index = 0; index < componentCount; index += 1) {
        const section = sections[index] || (isTermK67 && components.length === 1
          ? { body: writingCriterionFallbackSummary(criterion.feedback) }
          : null);
        appendWritingComponent(componentList, components[index], section, index, criterion.code, taskNumber);
      }
      card.append(componentList);
    } else {
      const feedback = document.createElement('div');
      feedback.className = 'writing-feedback-text writing-feedback-richtext';
      appendSafeWritingFeedback(feedback, writingCriterionFallbackSummary(criterion.feedback));
      card.append(feedback);
    }
    if (isTermK67) {
      const conclusion = writingCriterionConclusion(criterion.feedback);
      if (conclusion) {
        const conclusionBlock = document.createElement('div');
        conclusionBlock.className = 'writing-feedback-text writing-feedback-richtext';
        const conclusionTitle = document.createElement('h5');
        conclusionTitle.textContent = 'Kết luận và giới hạn điểm';
        conclusionBlock.append(conclusionTitle);
        appendSafeWritingFeedback(conclusionBlock, conclusion);
        card.append(conclusionBlock);
      }
    }
    scorePane.append(card);
  }
  layout.append(sourcePane, scorePane);
  shell.append(header, layout);
  dialog.append(shell);
  dialog.addEventListener('click', event => {
    if (event.target === dialog) dialog.close();
  });
  dialog.addEventListener('close', () => dialog.remove(), { once: true });
  document.body.append(dialog);
  dialog.showModal();
  return dialog;
}


const criteria = [
  ['taskResponse', 'TR'],
  ['coherenceCohesion', 'CC'],
  ['lexicalResource', 'LR'],
  ['grammaticalRange', 'GRA'],
];

export function practice01WritingPresentation(roundOne, prompt) {
  const grade = roundOne.score?.writingGrade;
  if (!grade) return null;
  const essay = roundOne.writingText ?? '';
  return {
    essay,
    task: { label: 'Task 2', prompt },
    result: {
      taskNumber: 2,
      taskScore: roundOne.band,
      wordCount: countWords(essay),
      report: grade.feedback,
      criteria: criteria.filter(([key]) => Number.isFinite(grade.criteria?.[key])).map(([key, code]) => ({
        code,
        bandScore: grade.criteria[key],
        feedback: grade.criterionFeedback?.[key]?.feedback,
        components: grade.criterionFeedback?.[key]?.aspects ?? [],
      })),
    },
  };
}

export function practice01WritingCard(view, {openDetail = false} = {}) {
  const grid = document.createElement('div');
  grid.className = 'writing-score-grid';
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'writing-score-card is-action';
  const title = document.createElement('span');
  title.textContent = view.task.label;
  const band = document.createElement('strong');
  band.textContent = 'Band '+formatBand(view.result.taskScore);
  const caption = document.createElement('small');
  caption.textContent = 'Xem bài chấm';
  button.append(title, band, caption);
  const open = () => {
    const dialog = openWritingFeedback(view.result, view.task, view.essay);
    dialog.addEventListener('close', () => {
      if (button.isConnected) button.focus();
    }, {once:true});
    return dialog;
  };
  button.addEventListener('click', open);
  grid.append(button);
  if (openDetail) queueMicrotask(() => {
    if (grid.isConnected) open();
  });
  return grid;
}
