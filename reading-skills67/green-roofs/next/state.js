/* Luật bài, hồ sơ mẫu và kho cục bộ chỉ dành cho Green roofs DEMO. */
(() => {
  const lesson = window.GreenRoofsLesson;
  const demo = document.body.dataset.mode === 'demo';
  const useSamples = !window.ReadingBackend && demo && new URLSearchParams(location.search).get('case') === 'sample';
  const range = { characters: 20, minimum: 12, total: 14 };
  const paragraphIds = lesson.paragraphs.map(({ id }) => id);
  const choiceParagraphs = lesson.groups.map(({ paragraph }) => paragraph);
  const sampleLearners = [
    { id: '01', description: 'Bắt đầu từ bài đọc' },
    { id: '02', description: 'Nháp 11/14 mục' },
    { id: '03', description: 'Có bài đang chờ chấm' },
    { id: '04', description: 'Có hai lượt phản hồi' },
  ];
  const learnerList = useSamples ? sampleLearners : sampleLearners.map(({ id }) => ({ id }));
  const prefix = useSamples ? 'izone.green-roofs.local.v1' : 'izone.green-roofs.local.v1.fresh';
  const segmenter = new Intl.Segmenter('vi', { granularity: 'grapheme' });
  const ignoredCharacters = /[\p{White_Space}\p{Default_Ignorable_Code_Point}\p{Cc}]/gu;
  const blankEntries = new Set(['', '...', 'nhấn để chọn']);

  function countCharacters(text) {
    const visible = text.normalize('NFC').replace(ignoredCharacters, '');
    return Array.from(segmenter.segment(visible)).length;
  }

  function compression(notes) {
    const counts = notes.map(countCharacters);
    const first = counts[0] >= range.characters;
    const second = first && counts[1] >= range.characters;
    return { counts, first, second };
  }

  function hasCompressionText(text) {
    const cleaned = text.normalize('NFKC').replace(/\s+/g, ' ').trim().toLowerCase();
    return !blankEntries.has(cleaned) && Boolean(cleaned.replace(ignoredCharacters, ''));
  }

  function progress(draft) {
    const byParagraph = Object.fromEntries(paragraphIds.map(id => {
      const notes = draft.notes[id];
      const levels = compression(notes);
      const filled = demo ? notes.filter(window.ReadingBackend?.isFilled || hasCompressionText).length : Number(levels.first) + Number(levels.second);
      return [id, { ...levels, filled }];
    }));
    const picks = Object.fromEntries(choiceParagraphs.map(id => [id, demo || byParagraph[id].second ? draft.picks[id] : []]));
    const pairs = Object.fromEntries(Object.entries(picks).map(([id, choices]) => [id, choices.length]));
    const filled = Object.values(byParagraph).reduce((total, levels) => total + levels.filled, 0)
      + Object.values(pairs).reduce((total, count) => total + count, 0);
    const missing = choiceParagraphs.filter(id => pairs[id] !== 2);
    return { filled, byParagraph, pairs, picks, missing, canSubmit: filled >= range.minimum && (demo || missing.length === 0) };
  }

  function blankDraft() {
    return {
      started: false, active: 'C', expanded: {},
      notes: Object.fromEntries(paragraphIds.map(id => [id, ['', '']])),
      picks: Object.fromEntries(choiceParagraphs.map(id => [id, []])),
      flags: [], generalNote: '', split: 52,
    };
  }

  const sampleNotes = {
    A: ['Mái xanh có nhiều lợi ích và được các thành phố quan tâm.', 'Mái xanh phát triển nhờ những ích lợi trong đô thị.'],
    B: ['Các chính sách khuyến khích đưa mái xanh vào nhiều công trình.', 'Chính sách giúp việc áp dụng mái xanh lan rộng.'],
    C: ['Công trình mới chịu tải tốt hơn, giúp giữ nước và dùng lớp đất sâu hơn.', 'Sức chịu tải của nhà mới tạo điều kiện trồng cây trên mái.'],
    D: ['Việc mở rộng mái xanh còn phụ thuộc vào nhiều điều kiện.', 'Mở rộng mô hình cần cân nhắc tính khả thi.'],
    E: ['Có tiêu chuẩn và biến thể giữ nước, lắp pin, tăng đa dạng sinh học.', 'Tiến bộ kỹ thuật mở rộng các công dụng của mái xanh.'],
  };
  // Tóm lược mẫu nén trong tab Đáp án HW 2. Dữ liệu nháp mẫu giữ riêng ở trên.

  const { modelCompression = {}, expected = {}, compressionChecks = {}, resultNotes = {} } = window.GreenRoofsDemoFeedback || {};

  function assessNote(answers, id, level) {
    const { concepts, hints } = compressionChecks[id];
    return window.ReadingReview.assessCompression(answers.notes[id][level], concepts, hints[level],
      [modelCompression[id][level]]);
  }

  function snapshot(draft) {
    return structuredClone({ notes: draft.notes, picks: progress(draft).picks, annotations: draft.annotations ?? [] });
  }

  function initialRecord(id) {
    const draft = blankDraft();
    const attempts = [];
    const now = Date.now();
    if (useSamples && id !== '01') {
      draft.started = true;
      draft.expanded = { C: true, E: true, A: true, B: true };
      for (const paragraph of ['A', 'B', 'C', 'E']) draft.notes[paragraph] = [...sampleNotes[paragraph]];
      draft.picks = { C: ['B', 'D'], E: ['A', 'D'] };
      if (id === '02') draft.notes.B[1] = '';
      if (id === '03') attempts.push({ number: 1, sentAt: now, readyAt: now + 22000, answers: snapshot(draft) });
      if (id === '04') {
        attempts.push({ number: 1, sentAt: now - 240000, readyAt: now - 220000, answers: snapshot(draft) });
        draft.picks.C = [...expected.C];
        attempts.push({ number: 2, sentAt: now - 120000, readyAt: now - 100000, answers: snapshot(draft) });
      }
    }
    return { draft, attempts };
  }

  function recordKey(id) {
    return `${prefix}.learner.${id}`;
  }

  function readRecord(id) {
    const raw = localStorage.getItem(recordKey(id));
    return { raw, record: raw ? JSON.parse(raw) : initialRecord(id) };
  }

  function writeRecord(id, record, previousRaw) {
    const key = recordKey(id);
    if (localStorage.getItem(key) !== previousRaw) return null;
    const raw = JSON.stringify(record);
    localStorage.setItem(key, raw);
    return raw;
  }

  window.GreenRoofsState = {
    range, learnerList, expected, resultNotes, modelCompression, countCharacters, compression, progress,
    initialRecord, snapshot, readRecord, writeRecord, recordKey, assessNote, activeKey: `${prefix}.active`,
  };
})();
