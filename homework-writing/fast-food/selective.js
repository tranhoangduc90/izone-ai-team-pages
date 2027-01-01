'use strict';

// A pure, explicit field selector. It never changes the supplied records.
const own = (object, key) => Object.prototype.hasOwnProperty.call(object, key);
const clone = value => structuredClone(value);
const show = value => value === undefined ? '' : typeof value === 'string' ? value : JSON.stringify(value);
const safe = value => typeof value === 'string' && /^[a-zA-Z0-9-]{1,50}$/.test(value);

function check(current, source, L) {
  if (L !== 1 && L !== 2) throw new TypeError('Lesson must be 1 or 2');
  for (const record of [current, source]) {
    if (!record || typeof record !== 'object' || Array.isArray(record)) throw new TypeError('Invalid record');
    for (const field of ['v', 'p', 'marks', 'groups']) {
      if (!record[field] || typeof record[field] !== 'object' || Array.isArray(record[field])) throw new TypeError('Invalid ' + field);
    }
  }
}

function inventory(current, source, L) {
  check(current, source, L);
  const out = [];
  const add = (key, label, before, after, positions) => {
    if (JSON.stringify(before) === JSON.stringify(after)) return;
    const item = {key, label, before: show(before), after: show(after)};
    if (positions) item.positions = positions;
    out.push(item);
  };
  const fields = L === 1 ? ['p', 'v', 'marks'] : ['v', 'selected', 'seen'];
  for (const field of fields) {
    if (field === 'selected') {
      add('selected', 'Ý đã chọn', current.selected || [], source.selected || []);
      continue;
    }
    const from = source[field] || {}, to = current[field] || {};
    for (const key of Object.keys(from)) {
      if (!safe(key)) continue;
      add(field + '.' + key, field + ' · ' + key, to[key], from[key]);
    }
  }
  if (L === 2) {
    for (const kind of ['c', 'a', 't']) {
      const sourceGroups = source.groups[kind] || [];
      const currentGroups = current.groups[kind] || [];
      for (const group of sourceGroups) {
        if (!safe(group.id)) continue;
        const existing = currentGroups.find(item => item.id === group.id);
        if (!existing) {
          add(`groups.${kind}.${group.id}`, `Khôi phục nhóm ${group.id}`, undefined, group);
          continue;
        }
        if (kind === 't') continue;
        for (const node of group.nodes || []) {
          if (!safe(node) || (existing.nodes || []).includes(node)) continue;
          const positions = Array.from({length: existing.nodes.length + 1}, (_, index) => ({value: String(index), label: `Vị trí ${index + 1}`}));
          add(`groups.${kind}.${group.id}.nodes.${node}`, `Khôi phục mắt xích ${node}`, undefined, node, positions);
        }
      }
    }
  }
  return out;
}

function apply(current, source, L, choices) {
  const options = inventory(current, source, L);
  if (!Array.isArray(choices)) throw new TypeError('Choices must be an array');
  const available = new Map(options.map(item => [item.key, item]));
  const seen = new Set();
  for (const choice of choices) {
    if (!choice || typeof choice.key !== 'string' || !available.has(choice.key) || seen.has(choice.key)) throw new TypeError('Invalid or repeated choice');
    seen.add(choice.key);
    const item = available.get(choice.key);
    if (item.positions) {
      if (typeof choice.position !== 'string' || !item.positions.some(pos => pos.value === choice.position)) throw new TypeError('Invalid position');
    } else if (choice.position !== undefined) throw new TypeError('Unexpected position');
  }
  const result = clone(current);
  for (const choice of choices) {
    const [field, kind, id, segment, node] = choice.key.split('.');
    if (field !== 'groups') {
      if (field === 'selected') result.selected = clone(source.selected || []);
      else (result[field] ??= {})[kind] = clone(source[field][kind]);
      continue;
    }
    const from = source.groups[kind].find(group => group.id === id);
    if (segment !== 'nodes') {
      (result.groups[kind] ??= []).push(clone(from));
      restoreValues(result, source, kind, from, null);
    } else {
      const target = result.groups[kind].find(group => group.id === id);
      target.nodes.splice(Number(choice.position), 0, node);
      restoreValues(result, source, kind, from, node);
    }
  }
  return result;
}

function restoreValues(target, source, kind, group, node) {
  const nodes = node ? [node] : kind === 't' ? [] : group.nodes;
  const keys = kind === 'c'
    ? [...nodes, ...nodes.map(n => 'against' + group.id + n)]
    : kind === 'a' ? [...nodes] : [];
  if (!node) {
    keys.push(group.id);
    if (kind === 'c') keys.push('possible' + group.id, 'against' + group.id + 'end');
    if (kind === 't') keys.push(group.id + 'harm');
  }
  for (const key of keys) if (!own(target.v, key) && own(source.v, key)) target.v[key] = clone(source.v[key]);
  // The incoming edge can change when the removed node is inserted. Restore it
  // only if the current answer is absent; a newly written answer has priority.
  if (node && kind === 'c') {
    const index = group.nodes.indexOf(node);
    const preceding = index ? group.nodes[index - 1] : null;
    if (preceding) {
      const key = 'against' + group.id + preceding;
      if (!own(target.v, key) && own(source.v, key)) target.v[key] = clone(source.v[key]);
    }
  }
}

const Selective = {list: inventory, apply};
if (typeof window !== 'undefined') window.Selective = Selective;
if (typeof module !== 'undefined' && module.exports) module.exports = Selective;
