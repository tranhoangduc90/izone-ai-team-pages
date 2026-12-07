import assert from 'node:assert/strict';
import test from 'node:test';
import * as ui from '../shared/lesson7-transfer-ui.mjs';

function element(tagName) {
  return {
    tagName, children: [], events: {}, dataset: {}, attributes: {},
    append(...nodes) { this.children.push(...nodes); },
    replaceChildren(...nodes) { this.children = nodes; },
    setAttribute(name, value) { this.attributes[name] = value; },
    addEventListener(type, fn) { this.events[type] = fn; },
  };
}

globalThis.document = {
  createElement: element, body: element('body'),
  addEventListener() {}, querySelector() { return null; },
};
document.body.classList = { toggle() {} };
globalThis.window = { visualViewport: null };
globalThis.matchMedia = () => ({ matches: false, addEventListener() {} });
globalThis.ResizeObserver = class { observe() {} };

test('Lesson 7 offers one fixed button only after completion and permission', async () => {
  const workspace = element('main');
  let transfers = 0;
  const update = ui.mountLesson7Transfer(workspace, async () => { transfers++; });
  const bar = workspace.children[0];
  assert.equal(bar.className, 'lesson7-writing-bar');
  update({ eligible: false, version: 7 }, false, 7);
  assert.equal(bar.hidden, true, 'even an ineligible server offer must hide the whole region');
  const offer = { eligible: true, version: 7 };
  update(offer, false, 7);
  assert.equal(bar.hidden, true, 'an offer cannot replace confirmation');
  update(offer, true, 6);
  assert.equal(bar.hidden, true, 'offer must match the current version');
  update({ ...offer, suspended: true }, true, 7);
  assert.equal(bar.hidden, true);
  update(offer, true, 7);
  assert.equal(bar.hidden, false);
  const button = bar.children[0].children.find(node => node.tagName === 'button');
  assert.equal(button.textContent, 'Luyện tập với Handout Lesson 7 →');
  assert.equal(document.body.children.length, 0, 'no extra mobile shortcut');
  const first = button.events.click();
  await button.events.click();
  await first;
  assert.equal(transfers, 1);
  update(offer, false, 7);
  await button.events.click();
  assert.equal(bar.hidden, true);
  assert.equal(transfers, 1);
});

test('confirmed, current server state shows a text-only completion notice', () => {
  const accepted = {
    completed: true, practice: { status: 'accepted' },
    steps: { body1_topic: { status: 'passed' }, body2_topic: { status: 'passed' } },
  };
  assert.equal(ui.lesson6CompletionConfirmed(accepted, false), true);
  assert.equal(ui.lesson6CompletionConfirmed(accepted, true), false);
  assert.equal(ui.lesson6CompletionConfirmed({ ...accepted, completed: false }, false), false);
  assert.equal(ui.lesson6CompletionConfirmed({ ...accepted, practice: { status: 'pending' } }, false), false);
  const container = element('div');
  ui.mountLesson6Completion(container);
  assert.deepEqual(container.children[0].children.map(child => child.tagName), ['h2', 'p']);
  assert.match(container.children[0].children[1].textContent, /Bạn có thể đóng trang này/);
});

test('Lesson 9 keeps the same bar across reads and clears a previous session error', async () => {
  const workspace = element('main');
  let resume;
  const update = ui.mountLesson9Transfer(workspace, () => new Promise((_, reject) => { resume = reject; }));
  update({eligible:false,version:8},true,8,'source-a');
  const bar = workspace.children[0];
  assert.equal(bar.hidden,true);
  update({eligible:true,version:8},true,8,'source-a');
  const button = bar.children[0].children[1];
  assert.equal(button.textContent,'Luyện tập với Handout Lesson 9 →');
  const description = bar.children[0].children[0].children[1];
  const status = description.children.find(child => child.attributes.role === 'status');
  const request = button.events.click();
  assert.notEqual(status.textContent, '');
  update({eligible:true,version:8},true,8,'source-b');
  resume(Error('STALE_FIXTURE'));
  await request;
  assert.equal(status.textContent,'');
  assert.deepEqual(workspace.children,[bar]);
});
