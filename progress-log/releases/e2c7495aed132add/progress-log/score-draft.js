// Only draft recovery may contain {draftInput}. A request always uses the
// checked snapshot, including when the last valid number was zero.
export function scoreInput(raw, config) {
  if (raw === '') return undefined;
  const {min = 0, max, step = 1} = config;
  const n = Number(raw);
  const steps = (n - min) / step;
  if (!/^\d+$/.test(raw) || !Number.isSafeInteger(n) || n < min || n > max
      || !Number.isFinite(steps) || Math.abs(steps - Math.round(steps)) > 1e-8) {
    return {draftInput:raw};
  }
  return {correct:n,total:max};
}

export function scoreText(value) {
  return String(value?.draftInput ?? value?.correct ?? value ?? '');
}

export function draftSnapshot(items, responses, base) {
  const invalid = [];
  const wire = {...responses};
  for (const item of items) {
    if (item.interactionType !== 'number_score') continue;
    const id = item.itemVersionId;
    if (!Object.hasOwn(responses,id)) continue;
    const value = responses[id];
    const checked = scoreInput(scoreText(value),item.interactionConfig);
    if (checked && Number.isInteger(checked.correct) && checked.total === value?.total
        && checked.correct === value.correct && value.draftInput === undefined) {
      wire[id] = checked;
      continue;
    }
    invalid.push(id);
    if (Object.hasOwn(base,id)) wire[id] = base[id];
    else delete wire[id];
  }
  return {wire,invalid};
}

// PostgreSQL JSONB may return keys in another order.
export function sameResponses(a,b) {
  if (a === b) return true;
  if (!a || !b || typeof a !== 'object' || typeof b !== 'object' || Array.isArray(a) !== Array.isArray(b)) return false;
  const keys = Object.keys(a);
  return keys.length === Object.keys(b).length && keys.every(k => Object.hasOwn(b,k) && sameResponses(a[k],b[k]));
}

export function reconcileDraft(pending, current, base) {
  if (current.draftRevision === pending.revision && sameResponses(current.draft,pending.responses)) return 'accepted';
  if (current.draftRevision === pending.revision-1 && sameResponses(current.draft,base)) return 'unwritten';
  return 'conflict';
}

export function renderScoreInput(item, value, required, onChange) {
  const {min = 0,max,step = 1,unit} = item.interactionConfig;
  const wrapper = document.createElement('div');
  const row = document.createElement('div');
  row.className = 'number-score';
  const input = document.createElement('input');
  // Native number inputs turn partial or pasted text into an empty string.
  input.type = 'text';
  input.inputMode = 'numeric';
  input.required = required;
  input.value = scoreText(value);
  input.dataset.scoreItem = item.itemVersionId;
  input.setAttribute('role','spinbutton');
  input.setAttribute('aria-label',item.prompt);
  input.setAttribute('aria-valuemin',String(min));
  input.setAttribute('aria-valuemax',String(max));
  const hint = document.createElement('p');
  hint.className = 'number-score-error';
  hint.id = 'score-error-'+item.itemVersionId;
  hint.setAttribute('role','status');
  input.setAttribute('aria-describedby',hint.id);
  function show(next) {
    const invalid = next?.draftInput !== undefined;
    input.setAttribute('aria-invalid',String(invalid));
    if (Number.isInteger(next?.correct)) input.setAttribute('aria-valuenow',String(next.correct));
    else input.removeAttribute('aria-valuenow');
    hint.hidden = !invalid;
    hint.textContent = invalid ? 'Nhập số câu đúng từ '+min+' đến '+max+(step!==1?', mỗi bước '+step:'')+'.' : '';
    input.setCustomValidity(hint.textContent);
    row.classList.toggle('invalid-score',invalid);
  }
  function changed() {
    const next = scoreInput(input.value,item.interactionConfig);
    show(next);
    onChange(next);
  }
  input.addEventListener('input',changed);
  function adjust(direction) {
    if (input.disabled || input.readOnly) return;
    const current = scoreInput(input.value,item.interactionConfig);
    if (current?.draftInput !== undefined) { input.focus(); return; }
    const next = current === undefined ? min : current.correct + direction * step;
    if (next < min || next > max || !Number.isInteger(next)) return;
    input.value = String(next);
    changed();
    input.focus();
  }
  input.addEventListener('keydown',event=>{
    if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return;
    event.preventDefault();
    adjust(event.key === 'ArrowUp' ? 1 : -1);
  });
  const total = document.createElement('b');
  total.textContent = ('/ '+max+' '+(unit || '')).trim();
  row.append(input,total);
  for (const [label,direction] of [['Giảm',-1],['Tăng',1]]) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'score-step';
    button.setAttribute('aria-label',label+' số câu đúng');
    button.textContent = direction === 1 ? '+' : '−';
    button.addEventListener('click',()=>adjust(direction));
    row.append(button);
  }
  wrapper.append(row,hint);
  show(scoreInput(input.value,item.interactionConfig));
  return wrapper;
}
