import test from 'node:test';
import assert from 'node:assert/strict';
import * as shops from '../shops-writing/writing-handouts/js/lms-draft-result.js';
import * as sw from '../sw-task2-writing/writing-handouts/js/lms-draft-result.js';

function node(tag) {
  return {
    tag, dataset: {}, children: [], ownerDocument: doc,
    replaceChildren(...items) { this.children = items; },
    append(...items) { this.children.push(...items); },
    setAttribute(name, value) { this[name] = value; },
    addEventListener(name, fn) { this[name] = fn; },
  };
}
const doc = {createElement: node, createTextNode: text => ({textContent: text})};
const flatten = el => [el, ...(el.children ?? []).flatMap(flatten)];

test('both products import the same card and page logic', () => {
  for (const key of ['normalizeLmsDraftPayload', 'proseMirrorBlocks', 'draftPagerState']) {
    assert.equal(typeof shops[key], 'function');
    assert.equal(shops[key], sw[key]);
  }
});

for (const [name, app] of Object.entries({shops, sw})) {
  test(name + ' distinguishes verified empty results from missing cards', () => {
    const empty = node('div');
    assert.equal(app.renderLmsDraftResult(empty, null).count, 0);
    assert.equal(empty.children[0].textContent, 'Chưa có thẻ nhận xét từng câu.');
    for (const noCorrections of [true, false, 1, undefined]) {
      for (const readbackOk of [true, false, 1, undefined]) {
        const root = node('div');
        assert.equal(app.renderLmsDraftResult(root, {essays: [], noCorrections, readbackOk}).count, 0);
        assert.equal(root.children[0].textContent, noCorrections === true && readbackOk === true
          ? 'Đã chấm xong. Không có câu nào cần chỉnh sửa trong lần chấm này.'
          : 'Chưa có thẻ nhận xét từng câu.');
      }
    }
  });

  test(name + ' keeps both highlights, page and product markdown', t => {
    const old = globalThis.document;
    globalThis.document = doc;
    t.after(() => { if (old === undefined) delete globalThis.document; else globalThis.document = old; });
    const content = text => ({type:'doc', content:[{type:'paragraph', content:[
      {type:'text', text, marks:[{type:'highlight'}]},
    ]}]});
    const essays = [{index:2}, {index:1, content:content('old'), suggestedContent:content('replacement'), comments:['**Review**']}];
    for (const reviewCaseCount of [undefined, 0, -1, 1, 1.5, 2]) {
      const root = node('div'), pages = [];
      const result = app.renderLmsDraftResult(root, {essays, reviewCaseCount}, {initialIndex:1, onPageChange:i=>pages.push(i)});
      const all = flatten(root);
      assert.deepEqual(all.filter(el=>el.tag==='mark').map(el=>el.textContent), ['old','replacement']);
      assert.ok(all.some(el=>el.tag==='strong' && el.textContent==='Review'));
      const notice = all.find(el=>el.className==='draft-result-message');
      if (notice) assert.equal(notice.tag, 'p');
      assert.equal(notice?.textContent, [1,2].includes(reviewCaseCount)
        ? reviewCaseCount + ' mục cần giảng viên xem thêm trước khi chốt.' : undefined);
      assert.equal(result.count, 2);
      assert.deepEqual(all.filter(el=>el.tag==='article').map(el=>el.hidden), [true,false]);
      result.showPage(-1);
      result.showPage(3);
      assert.deepEqual(pages,[1,0,1]);
    }
  });
}
