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
  action.onclick();
  assert.equal(!!repair,change==='valid');
  assert.equal(h.calls.length,1);
  if(repair){assert.equal(repair.current(),true);c.state.version++;assert.equal(repair.current(),false);}
 });
}
