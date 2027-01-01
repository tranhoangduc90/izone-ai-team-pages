// Quy tắc của một câu theo mã phương án. Chỉ thứ tự HIỂN THỊ đổi khi chuyển vị trí.
const letter = (n) => n < 26 ? String.fromCharCode(65 + n) : String(n + 1);
export function selectionSummary(item) {
  const config = item.interactionConfig || {};
  const survey = item.graderType === 'none';
  const parts = [survey ? 'Khảo sát' : 'Bài tập'];
  if (item.layoutType === 'multiple_choice_cards') {
    parts.push(config.maxSelections ? 'tối đa ' + config.maxSelections : 'tùy ý');
    if (config.exclusiveOptionId) {
      const index = item.options.findIndex(option => option.id === config.exclusiveOptionId);
      parts.push(index < 0 ? 'cần chọn lại phương án đứng riêng' : letter(index) + ' đứng riêng');
    }
  }
  parts.push(survey ? 'không chấm' : 'có chấm');
  return parts.join(' · ');
}

export function renderSelectionRules(parent, item, field, readonly = false) {
  const config = item.interactionConfig;
  const wrapper = document.createElement('div');
  wrapper.className = 'field-grid selection-rules';
  wrapper.style.minWidth = '0';
  const summary = document.createElement('p');
  summary.dataset.selectionSummary = '';
  summary.setAttribute('role', 'status');
  parent.append(wrapper, summary);
  const limit = field(wrapper, 'Số lựa chọn tối đa', config.maxSelections ?? '', value => {
    if (value) config.maxSelections = Number(value);
    else delete config.maxSelections;
    refresh();
  }, {disabled: readonly, options: [['', 'Tùy ý'], ...item.options.map((_, n) => [n + 1, String(n + 1)])]});
  const exclusive = field(wrapper, 'Phương án đứng riêng', config.exclusiveOptionId ?? '', value => {
    if (value) config.exclusiveOptionId = value;
    else delete config.exclusiveOptionId;
    refresh();
  }, {disabled: readonly, options: [['', 'Không có'], ...item.options.map(o => [o.id, o.label])]});
  for (const element of [limit, exclusive]) {
    element.style.maxWidth = '100%';
    element.style.minWidth = element.parentElement.style.minWidth = '0';
  }
  function refresh() {
    item.options.forEach((option, i) => {
      const row = exclusive.options[i + 1];
      row.value = option.id;
      row.textContent = letter(i) + ' · ' + (option.label || 'Chưa nhập nội dung');
    });
    exclusive.value = config.exclusiveOptionId ?? '';
    summary.textContent = selectionSummary(item);
  }
  refresh();
  return refresh;
}

export function removeOptionWarning(item, option) {
  const config = item.interactionConfig;
  if (config.exclusiveOptionId === option.id) return 'Hãy đổi hoặc bỏ quy tắc đứng riêng trước khi xóa phương án này.';
  if (item.graderType === 'none' && config.maxSelections >= item.options.length)
    return 'Hãy giảm số lựa chọn tối đa trước khi xóa phương án.';
  return '';
}

const sorted = value => Array.isArray(value) ? value.map(sorted)
  : value && typeof value === 'object' ? Object.fromEntries(Object.keys(value).sort().map(k=>[k, sorted(value[k])])) : value;
const equal = (left,right) => JSON.stringify(sorted(left)) === JSON.stringify(sorted(right));
export function sameDraftContent(local, remote) {
  return Boolean(remote) && equal(local.definition,remote.definition) && equal(local.gradingKey,remote.gradingKey)
    && (local.sessionNumber == null || local.sessionNumber === remote.sessionNumber);
}

// Không ghép theo số câu. Chỉ chấp nhận các câu cũ ở đúng phần và bảo toàn toàn bộ khóa riêng.
export function checkedImport(draft, preview, {targetId, operationId}={}) {
  if (!preview?.payload || preview.baseRevision !== draft.revision || preview.errors?.length)
    throw Error((preview?.errors || []).map(e=>e.message).join(' ') || 'Kết quả chưa hợp lệ. Bản nháp chưa thay đổi.');
  if (preview.requestId && operationId && operationId !== preview.requestId ||
      preview.targetBlockId && preview.targetBlockId !== targetId)
    throw Error('Kết quả thuộc lần nhập hoặc phần khác. Chưa thêm câu nào.');
  const next = structuredClone(preview.payload);
  const before = draft.definition.blocks;
  const blocks = next.definition.blocks;
  const all = blocks.flatMap(b => b.items);
  const oldIds = new Set(before.flatMap(b => b.items.map(i => i.itemVersionId)));
  const added = all.filter(i => !oldIds.has(i.itemVersionId));
  if (!added.length || new Set(all.map(i=>i.itemVersionId)).size !== all.length ||
      new Set(blocks.map(b=>b.blockId)).size !== blocks.length ||
      (preview.rows?.length && preview.rows.length !== added.length))
    throw Error('Số lượng hoặc mã câu chưa khớp. Chưa thêm câu nào.');
  if (all.length > 100) throw Error('Phiếu còn chỗ cho ' + (100-oldIds.size) + ' câu. Hãy chia lại nội dung.');
  for (const old of before) {
    const kept = blocks.find(b=>b.blockId === old.blockId)?.items.filter(i=>oldIds.has(i.itemVersionId));
    const normalize = values => values?.map(item=>({...item,position:0}));
    if (!equal(normalize(kept),normalize(old.items))) throw Error('Kết quả làm đổi câu đã có. Giữ nguyên nháp để đối chiếu.');
  }
  for (const [field,map] of Object.entries(draft.gradingKey)) {
    if (!map || typeof map !== 'object') continue;
    for (const id of oldIds) {
      if (!equal(map[id],next.gradingKey[field]?.[id])) throw Error('Đáp án hoặc nội dung riêng của câu đã có bị thay đổi. Chưa thêm câu nào.');
    }
  }
  if (targetId) {
    const target = before.find(b=>b.blockId === targetId);
    if (!target) throw Error('Phần nhận không còn trong nháp.');
    if (target.items.length + added.length > 40)
      throw Error('Chỉ còn chỗ cho ' + (40-target.items.length) + ' câu trong phần này. Hãy chia lại nội dung.');
    for (const item of added) {
      if (!['exercise','survey'].includes(item.kind)) throw Error('Chưa xác định được cách chấm của từng câu.');
      if (!item.skillCodes?.length) item.skillCodes = ['general'];
    }
    // Chỉ thay phần đã chọn. Các phiên bản cũ có thể gửi một phần tạm riêng.
    next.definition = structuredClone(draft.definition);
    next.definition.blocks.find(b=>b.blockId === targetId).items.push(...added);
    next.definition.blocks.flatMap(b=>b.items).forEach((item,i)=>{item.position = i + 1;});
  }
  if (next.definition.blocks.some(b=>b.items.length>40) || next.definition.blocks.length>20)
    throw Error('Mỗi phần chứa tối đa 40 câu, mỗi phiếu có tối đa 20 phần. Hãy chia lại nội dung.');
  return {next, added};
}
