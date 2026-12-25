import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

const read = n => readFileSync(
  new URL('../writing-handouts/lesson5-thu/' + n, import.meta.url), 'utf8'
);
const app = read('app.js'), client = read('client.mjs');
const code = client.slice(client.indexOf('export function createClient'))
  .replace('export function', 'function') +
  '\nconst api=createClient("",fake);\n' +
  app.slice(app.indexOf('async function continueLesson5Writing()'),
            app.indexOf('function outlineWritingReady()'));
const generic = 'Chưa mở được màn viết. Hãy bấm lại để thử.';

function harness(status = 409, reply = {
  code: 'LESSON13_OUTLINE_NOT_CONFIRMED',
  details: {baseVersion: 8, missingField: 'positionLimit'}
}) {
  const log = [], calls = [], opened = [], output = {};
  let text = '', flight = false, display;
  Object.defineProperty(output, 'textContent', {
    get: () => text, set: v => { text = v; log.push('text:' + v); }
  });
  const detail = {
    dataset: {}, classList: {contains: n => n === 'lesson7-writing-detail'},
    style: {
      setProperty: () => { display = 'none'; log.push('hide'); },
      removeProperty: () => { display = undefined; log.push('show'); }
    }
  };
  output.previousElementSibling = detail;
  const c = {
    state: {ref: 'synthetic', version: 8}, lesson: {activity: 'lesson13'},
    trafficHandoff: true, fixedWritingBar: true, generation: 1,
    mutationVersion: 0, dirty: {}, conflict: false,
    outlineWritingAccessLost: false, lesson9: false,
    writingOutlineReady: () => true, flush: async () => true,
    writingHandoff: {
      isCurrent: () => true, writingUrl: '/writing',
      openWriting: u => { opened.push(u); log.push('open'); }
    },
    location: {assign: u => { opened.push(u); log.push('assign'); }},
    $: id => id === 'lesson5-writing-error' ? output : null,
    bodyIndexOf: () => null, AbortSignal, status, reply,
    syncFixedWritingBar: v => log.push('bar:' + v),
    updateProgress: () => log.push('progress'),
    fake: async (_, o) => {
      calls.push(JSON.parse(o.body)); log.push('request');
      await c.alter?.(c); log.push('response');
      return Response.json(c.reply, {status: c.status});
    }
  };
  Object.defineProperty(c, 'writingHandoffInFlight', {
    get: () => flight, set: v => { flight = v; log.push('flight:' + v); }
  });
  vm.runInNewContext(code, c);
  return {
    c, log, calls, opened, output, detail, display: () => display,
    run: () => c.continueLesson5Writing(),
    call: s => vm.runInNewContext(s, c)
  };
}

for (const status of [401, 403])
for (const change of ['generation', 'session', 'frame'])
test(`stale ${status} / ${change}`, async () => {
  const h = harness(status, {ok: false, error: 'DENIED'});
  h.output.textContent = 'current screen'; h.log.length = 0;
  h.c.alter = c => {
    h.log.push('change');
    if (change === 'generation') c.generation++;
    if (change === 'session') c.state.ref = 'new';
    if (change === 'frame') c.writingHandoff.isCurrent = () => false;
  };
  await h.run();
  assert.equal(h.c.outlineWritingAccessLost, false);
  assert.equal(h.output.textContent, 'current screen');
  assert.equal(h.calls.length, 1);
  assert.deepEqual(h.log, [
    'flight:true', 'request', 'change', 'response', 'flight:false'
  ]);
});

for (const status of [401, 403])
test(`current ${status} revokes after response`, async () => {
  const h = harness(status, {ok: false, error: 'DENIED'});
  await h.run();
  assert.equal(h.c.outlineWritingAccessLost, true);
  assert.equal(h.log.filter(x => x === 'bar:false').length, 1);
  assert.equal(h.log.filter(x => x === 'progress').length, 1);
  assert.ok(h.log.indexOf('response') < h.log.indexOf('bar:false'));
  assert.ok(h.log.indexOf('progress') < h.log.indexOf('flight:false'));
  assert.equal(h.c.writingHandoffInFlight, false);
});

for (const status of [409, 403])
test(`null JSON ${status} keeps typed status`, async () => {
  const h = harness(status, null);
  await assert.rejects(
    h.call('api.handoff("synthetic",{baseVersion:8})'),
    e => e.message === 'TECHNICAL_FAILURE' && e.status === status
  );
  await h.run();
  assert.equal(h.c.outlineWritingAccessLost, status === 403);
  assert.equal(h.output.textContent, status === 409 ? generic : '');
  assert.equal(h.c.writingHandoffInFlight, false);
});

test('stale null 403 cannot revoke new identity', async () => {
  const h = harness(403, null);
  h.c.alter = c => { c.generation++; c.state.ref = 'new'; };
  await h.run();
  assert.equal(h.c.outlineWritingAccessLost, false);
  assert.equal(h.output.textContent, '');
  assert.equal(h.c.writingHandoffInFlight, false);
});

for (const change of [
  'generation', 'session', 'version', 'mutation',
  'dirty', 'conflict', 'access', 'frame'
])
test('stale success / ' + change, async () => {
  const h = harness(200, {ok: true, url: '/writing'});
  h.c.alter = c => {
    if (change === 'generation') c.generation++;
    if (change === 'session') c.state.ref = 'new';
    if (change === 'version') c.state.version++;
    if (change === 'mutation') c.mutationVersion++;
    if (change === 'dirty') c.dirty.a = 'edit';
    if (change === 'conflict') c.conflict = true;
    if (change === 'access') c.outlineWritingAccessLost = true;
    if (change === 'frame') c.writingHandoff.isCurrent = () => false;
  };
  await h.run();
  assert.deepEqual(h.opened, []);
  assert.deepEqual(h.calls, [{baseVersion: 8}]);
  assert.equal(h.c.writingHandoffInFlight, false);
});

test('success without isCurrent still opens once', async () => {
  const h = harness(200, {ok: true, url: '/writing'});
  delete h.c.writingHandoff.isCurrent;
  await h.run();
  assert.deepEqual(h.opened, ['/writing']);
  assert.deepEqual(h.calls, [{baseVersion: 8}]);
});

test('wrong success target never navigates', async () => {
  const h = harness(200, {ok: true, url: '/wrong'});
  await h.run();
  assert.deepEqual(h.opened, []);
  assert.equal(h.output.textContent, generic);
});

test('non-traffic success uses navigation once', async () => {
  const h = harness(200, {ok: true, url: '/writing'});
  h.c.trafficHandoff = false;
  await h.run();
  assert.deepEqual(h.opened, ['/writing']);
  assert.ok(h.log.includes('assign'));
});

for (const status of [409, 500])
test(`generic ${status} restores hidden detail before message`, async () => {
  const h = harness();
  await h.run();
  assert.equal(h.display(), 'none');
  h.log.length = 0;
  h.c.status = status; h.c.reply = {ok: false, error: 'OTHER'};
  await h.run();
  assert.equal(h.display(), undefined);
  assert.equal(h.detail.dataset.positionHint, undefined);
  assert.equal(h.output.textContent, generic);
  assert.ok(h.log.indexOf('show') < h.log.indexOf('text:' + generic));
});

test('stale generic failure leaves current feedback untouched', async () => {
  const h = harness(500, {ok: false, error: 'OTHER'});
  h.output.textContent = 'current screen';
  h.detail.dataset.positionHint = '1';
  h.c.alter = c => { c.generation++; };
  await h.run();
  assert.equal(h.output.textContent, 'current screen');
  assert.equal(h.detail.dataset.positionHint, '1');
  assert.ok(!h.log.includes('show'));
});

test('restore helper accepts absent error node', () => {
  const h = harness();
  assert.doesNotThrow(() => h.call('restoreWritingDetail(null)'));
});

test('restore helper clears hint without a following overwrite', () => {
  const h = harness();
  h.output.textContent = 'old hint'; h.detail.dataset.positionHint = '1';
  h.call('restoreWritingDetail($("lesson5-writing-error"))');
  assert.equal(h.output.textContent, '');
  assert.equal(h.detail.dataset.positionHint, undefined);
});

for(const change of ['valid','full','nonempty','frame','version','ref','generation','dirty','offline','replaced','enabled']){
 test('position repair / '+change,async()=>{
  const h=harness(),c=h.c;
  c.AGREEMENT_LEVELS=['yes','no','partial'];
  c.state.responses={agreementLevel:'partial',positionLimit:''};
  c.busy=c.editingLocked=false;
  const field={disabled:true,isConnected:true,closest:()=>({after(){}})};
  const el=()=>({dataset:{},style:{},append(){},querySelector:()=>true,isConnected:true});
  c.document={createElement:el,querySelector:()=>null};
  let action,repair;
  h.output.ownerDocument=c.document;h.output.replaceChildren=a=>action=a;
  c.$=id=>id==='field-positionLimit'?field:id==='lesson5-writing-error'?h.output:null;
  c.openInline=(button,options)=>{assert.equal(button.dataset.edit,'positionLimit');repair=options};
  if(change==='full')c.state.responses.agreementLevel='yes';
  if(change==='nonempty')c.state.responses.positionLimit='done';
  if(change==='enabled')field.disabled=false;
  await h.run();
  if(['full','nonempty','enabled'].includes(change)){assert.equal(action,undefined);return;}
  assert.ok(action);
  if(change==='frame')c.writingHandoff.isCurrent=()=>false;
  if(change==='version')c.state.version++;
  if(change==='ref')c.state.ref='other';
  if(change==='generation')c.generation++;
  if(change==='dirty')c.dirty.plan='edit';
  if(change==='offline')c.outlineWritingAccessLost=true;
  if(change==='replaced')field.isConnected=false;
  let stopped=0;
  action.onclick({stopPropagation(){stopped++;}});
  assert.equal(stopped,1,'the opening click must not trigger the workspace warning');
  assert.equal(!!repair,change==='valid');
  assert.equal(h.calls.length,1);
  if(repair){assert.equal(repair.current(),true);c.state.version++;assert.equal(repair.current(),false);}
 });
}

const key='positionLimit';
const editText='synthetic condition';
const {equal, deepEqual, ok}=assert;
async function editorFixture() {
  const h=harness(), c=h.c, roots=[], events=[];
  const control=(field, tag, disabled)=>({dataset: {field}, tag, disabled});
  const field=control(key, 'textarea', true);
  const editable=control('other-open', 'textarea', false);
  const locked=control('other-locked', 'select', true);
  let visible=[field, editable, locked], form, action, requestSerial=0;
  const details=['inner', 'outer'].map(name=>{
    let open=false;
    return Object.defineProperty({}, 'open', {
      get: ()=>open,
      set: value=>{ open=value; events.push(['open', name, value]); }
    });
  });
  details[0].parentElement={closest: selector=>selector==='details' ? details[1] : null};
  details[1].parentElement=null;
  const node=tag=>({
    dataset: {}, style: {}, children: [], isConnected: true,
    append(...children) { children.forEach(n=>{ n.parent=this; this.children.push(n); }); },
    remove() { this.isConnected=false; },
    focus() { this.focused=true; },
    closest(selector) {
      return selector==='details' ? details[0] :
        selector==='.' + this.parent?.className ? this.parent : null;
    },
    querySelector(selector) {
      return this.children.find(n=>'.' + n.className===selector) || null;
    },
    addEventListener(type, callback) { this[type]=callback; }
  });
  const document={
    createElement(tag) {
      const n=node(tag);
      if (tag!=='form') return n;
      form=n;
      n.input={value: '', focus: options=>events.push(['focus', options])};
      n.buttons=[{disabled: false}, {disabled: false}];
      n.status={textContent: ''}; n.cancel=node('button');
      n.querySelector=selector=>({
        textarea: n.input, footer: {before() {}},
        '[role="status"]': n.status, '[data-cancel-inline]': n.cancel
      })[selector] || null;
      n.querySelectorAll=()=>n.buttons;
      n.addEventListener=(type, callback)=>{ n['on' + type]=callback; };
      n.scrollIntoView=options=>events.push(['scroll', options]);
      return n;
    },
    querySelector: ()=>roots.find(n=>n.isConnected)?.querySelector('.inline-edit-box') || null,
    querySelectorAll: selector=>visible.filter(n=>selector.startsWith(n.tag + '['))
  };
  field.isConnected=true;
  field.closest=()=>({after: root=>roots.push(root)});
  const error=new Proxy(h.output, {set(target, key, value) {
    if (key==='textContent' && action) action.isConnected=false;
    target[key]=value; return true;
  }});
  error.ownerDocument=document;
  error.replaceChildren=button=>{ h.output.textContent=button.textContent; action=button; };
  c.document=document;
  c.$=id=>id==='field-positionLimit' ? field : id==='lesson5-writing-error' ? error :
    id==='workspace' ? document : id==='lesson5-continue-writing' ?
      {focus: ()=>{ h.fallbackFocused=true; }} : null;
  Object.assign(c, {
    AGREEMENT_LEVELS: ['yes', 'no', 'partial'], busy: false, editingLocked: false,
    ORDER: ['outline'], FIELDS: {outline: [key]}, outline: true,
    labels: {[key]: 'Condition'}, isPrepared: ()=>false,
    entryCurrent: ()=>true, canChangeField: name=>name==='other-open',
    crypto: {randomUUID: ()=>++requestSerial===1 ? 'synthetic-edit' : 'synthetic-edit-'+requestSerial},
    apply: session=>{ h.applied=session; c.state=session; },
    note() {}, message() {}, schedulePoll() {}
  });
  c.state.responses={agreementLevel: 'partial', [key]: ''};
  h.call(app.slice(app.indexOf('const escape'), app.indexOf('const writingHandoff')) +
    '\n' + app.slice(app.indexOf('function openInline(')));
  await h.run();
  return Object.assign(h, {
    error, roots, events, editable, locked, action: ()=>action,
    open: ()=>action.onclick({stopPropagation(){}}), form: ()=>form,
    submit: ()=>form.onsubmit({preventDefault() {}}),
    hold(status=200) {
      c.status=status;
      c.reply=status===200 ? {ok: true, session: {ref: c.state.ref, version: 9,
        responses: {agreementLevel: 'partial', [key]: editText}}} : {error: 'unavailable'};
      let release;
      c.alter=()=>new Promise(resolve=>{ release=resolve; });
      return ()=>release();
    },
    replaceControls: controls=>{ visible=controls; }
  });
}

test('Edit opens ancestors before focus/scroll; no Check', async ()=>{
  const h=await editorFixture(); let flushes=0;
  h.c.flush=async ()=>{ flushes++; return true; };
  h.open();
  deepEqual(JSON.parse(JSON.stringify(h.events)), [
    ['open', 'inner', true], ['open', 'outer', true],
    ['focus', {preventScroll: true}], ['scroll', {behavior: 'auto', block: 'center'}]
  ]);
  equal(flushes, 0);
  equal(h.c.mutationVersion, 0);
  h.form().cancel.click();
  equal(h.roots[0].isConnected, false); equal(h.action().focused, true);
  equal(h.c.state.responses[key], ''); equal(h.calls.length, 1);
});
test('Save locks other controls; cancel waits for reply', async ()=>{
  const h=await editorFixture(); h.open(); h.form().input.value=editText;
  h.form().oninput();
  equal(h.detail.dataset.positionHint, undefined); equal(h.display(), undefined);
  equal(h.c.state.responses[key], '');
  const release=h.hold(503), pending=h.submit();
  await new Promise(setImmediate);
  equal(h.editable.disabled, true); equal(h.locked.disabled, true);
  equal(h.c.busy, true); equal(h.c.editingLocked, true);
  ok(h.form().buttons.every(b=>b.disabled));
  h.form().cancel.click(); equal(h.roots[0].isConnected, true);
  release(); await pending;
  equal(h.editable.disabled, false); equal(h.locked.disabled, true);
  equal(h.form().input.value, editText); equal(h.applied, undefined);
  equal(h.c.busy, false); equal(h.c.editingLocked, false);
  h.form().cancel.click(); equal(h.roots[0].isConnected, false);
  equal(h.fallbackFocused, true); equal(h.calls.length, 2);
});
for (const change of ['account', 'version', 'dirty']) {
  test('Late reply is ignored after ' + change, async ()=>{
    const h=await editorFixture(); h.open(); h.form().input.value=editText;
    const release=h.hold(), pending=h.submit(); await new Promise(setImmediate);
    const writes=[], next={tag: 'textarea', dataset: {field: 'other-open'}};
    Object.defineProperty(next, 'disabled', {get: ()=>true, set: value=>writes.push(value)});
    if (change==='account') {
      h.c.generation++; h.c.state={ref: 'other-account', version: 1, responses: {}};
      h.replaceControls([next]);
    } else if (change==='version') h.c.state.version++;
    else h.c.dirty.plan='new outline';
    h.error.textContent='Current feedback'; release(); await pending;
    equal(h.applied, undefined); equal(h.error.textContent, 'Current feedback');
    equal(h.form().input.value, editText); equal(h.calls.length, 2);
    if (change==='account') {
      deepEqual(writes, []); h.form().oninput();
      equal(h.error.textContent, 'Current feedback');
    }
  });
}
test('Current reply applies without handoff or Check', async ()=>{
  const h=await editorFixture(); h.open(); h.form().input.value=editText;
  const release=h.hold(), pending=h.submit(); await new Promise(setImmediate); release(); await pending;
  equal(h.applied.version, 9);
  deepEqual(h.calls[1], {field: key, value: editText,
    baseVersion: 8, requestId: 'synthetic-edit'});
  equal(h.calls.length, 2); deepEqual(h.opened, []);
});

async function replyToEdit(h, status=200, changeReply=()=>{}) {
  const release=h.hold(status);
  changeReply(h.c.reply);
  const pending=h.submit();
  await new Promise(setImmediate);
  release(); await pending;
}
for (const shape of ['missing', 'null', 'foreign']) {
  test('Edit rejects a ' + shape + ' reply session without losing input', async ()=>{
    const h=await editorFixture(); h.open(); h.form().input.value=editText;
    await replyToEdit(h, 200, reply=>{
      if (shape==='missing') delete reply.session;
      if (shape==='null') reply.session=null;
      if (shape==='foreign') reply.session.ref='foreign-session';
    });
    equal(h.applied, undefined); equal(h.form().input.value, editText);
    equal(h.calls.length, 2); equal(h.c.busy, false); equal(h.c.editingLocked, false);
    equal(h.editable.disabled, false); equal(h.locked.disabled, true);
  });
}
for (const mismatch of ['old version', 'other field', 'missing details']) {
  test('Repair offer rejects server details: ' + mismatch, async ()=>{
    const h=await editorFixture(); h.error.textContent='';
    if (mismatch==='old version') h.c.reply.details.baseVersion=7;
    if (mismatch==='other field') h.c.reply.details.missingField='other';
    if (mismatch==='missing details') delete h.c.reply.details;
    await h.run();
    equal(h.action().isConnected, false); equal(h.form(), undefined);
    assert.match(h.error.textContent, /Dàn ý đã thay đổi/);
    equal(h.calls.length, 2);
  });
}
test('Connected replacement field cannot use an earlier repair action', async ()=>{
  const h=await editorFixture(), lookup=h.c.$;
  const replacement={...lookup('field-positionLimit')};
  h.c.$=id=>id==='field-positionLimit' ? replacement : lookup(id);
  h.open();
  equal(h.form(), undefined); equal(h.roots.length, 0); equal(h.calls.length, 1);
});
test('Empty and whitespace Save never dispatch an edit', async ()=>{
  const h=await editorFixture(); h.open();
  for (const value of ['', '   ']) {
    h.form().input.value=value; await h.submit();
    equal(h.calls.length, 1); equal(h.applied, undefined);
    equal(h.c.busy, false); equal(h.c.editingLocked, false);
  }
});
for (const change of ['failed flush', 'entry lost', 'version changed']) {
  test('Save rechecks state during flush: ' + change, async ()=>{
    const h=await editorFixture(); h.open(); h.form().input.value=editText;
    h.c.flush=async ()=>{
      if (change==='entry lost') h.c.entryCurrent=()=>false;
      if (change==='version changed') h.c.state.version++;
      return change!=='failed flush';
    };
    await h.submit();
    equal(h.calls.length, 1); equal(h.applied, undefined);
    equal(h.form().input.value, editText);
    assert.match(h.form().status.textContent, /Chưa lưu được|Phiên hoặc dàn ý/);
    equal(h.c.busy, false); equal(h.c.editingLocked, false);
    equal(h.editable.disabled, false); equal(h.locked.disabled, true);
  });
}
test('Lost reply retries exact bytes; changed text creates a new request ID', async ()=>{
  const h=await editorFixture(); h.open(); h.form().input.value=editText;
  await replyToEdit(h, 503); await replyToEdit(h, 503);
  deepEqual(h.calls[2], h.calls[1]);
  h.form().input.value='different synthetic condition';
  await replyToEdit(h, 503);
  const first=h.calls[1], changed=h.calls[3];
  equal(first.requestId, 'synthetic-edit');
  assert.notEqual(changed.requestId, first.requestId);
  equal(changed.field, key); equal(changed.baseVersion, first.baseVersion);
  equal(changed.value, 'different synthetic condition');
  equal(h.calls.length, 4); equal(h.applied, undefined);
});
for (const change of ['generation', 'ref']) {
  test('Old input cannot clear feedback after only ' + change + ' changes', async ()=>{
    const h=await editorFixture(); h.open(); h.form().input.value=editText;
    h.error.textContent='Current feedback';
    if (change==='generation') h.c.generation++;
    else h.c.state.ref='new-session';
    h.form().oninput();
    equal(h.error.textContent, 'Current feedback');
    equal(h.detail.dataset.positionHint, '1');
    equal(h.form().input.value, editText); equal(h.calls.length, 1);
  });
}

// P1489: isolated contracts for the seven P1487 surviving mutations.
for(const variant of ['other-lesson','no-handoff','no-current-hook','no-responses','whitespace-limit','missing-limit','existing-inline']){
 test('position repair targeted / '+variant,()=>{
  const h=harness(),c=h.c;
  Object.assign(c,{AGREEMENT_LEVELS:['yes','no','partial'],busy:false,editingLocked:false});
  c.state.responses={agreementLevel:'partial',positionLimit:''};
  const field={disabled:true,isConnected:true,closest:()=>({after(){}})};
  let action,opened=0,stopped=0;
  const element=()=>({dataset:{},style:{},append(){},querySelector:()=>true,isConnected:true});
  c.document={createElement:element,querySelector:selector=>variant==='existing-inline'&&selector==='.inline-edit-box'?{}:null};
  h.output.ownerDocument=c.document;h.output.replaceChildren=value=>action=value;
  c.$=id=>id==='field-positionLimit'?field:id==='lesson5-writing-error'?h.output:null;
  c.openInline=()=>opened++;
  if(variant==='other-lesson')c.lesson.activity='lesson11';
  if(variant==='no-handoff')c.writingHandoff=undefined;
  if(variant==='no-current-hook')delete c.writingHandoff.isCurrent;
  if(variant==='no-responses')c.state.responses=undefined;
  if(variant==='whitespace-limit')c.state.responses.positionLimit='   ';
  if(variant==='missing-limit')delete c.state.responses.positionLimit;
  assert.doesNotThrow(()=>h.call('offerPositionRepair($("lesson5-writing-error"),generation,state.ref,state.version)'));
  if(['other-lesson','no-responses'].includes(variant)){assert.equal(action,undefined);return;}
  assert.ok(action);
  action.onclick({stopPropagation(){stopped++;}});
  assert.equal(stopped,1);
  assert.equal(opened,variant==='existing-inline'?0:1);
 });
}
