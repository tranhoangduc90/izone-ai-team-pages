import fs from 'node:fs';
import vm from 'node:vm';
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';

const slugs = ['substitute-test-1-k56', 'substitute-test-2-k56', 'substitute-test-1-k67', 'substitute-test-2-k67'];
const submitted = 'term-test:listening-submitted';

function listenerSource(slug) {
  const file = `term-tests/${slug}-computer-based/enhance.js`;
  const source = process.env.REGRESSION_BASE
    ? execFileSync('git', ['show', process.env.REGRESSION_BASE + ':' + file], { encoding: 'utf8' })
    : fs.readFileSync(new URL('../' + file, import.meta.url), 'utf8');
  const blocks = [...source.matchAll(/    listeningForm.form.addEventListener\('(submit|term-test:listening-submitted)', \(\) => \{[\s\S]*?\r?\n    \}\);/g)];
  assert.equal(blocks.length, 1);
  return blocks[0][0];
}

function prepare(source, continuity) {
  const effects = [];
  const listeners = new Map();
  const form = { addEventListener(event, handler) { listeners.set(event, handler); } };
  const context = vm.createContext({
    continuity,
    listeningForm: { form },
    audio: { pause() { effects.push('pause'); } },
    allowPause: false,
    audioWatchdog: 1,
    examStarted: true,
    rememberActualHeardPosition(force) { effects.push(['position', force]); },
    window: { clearInterval(id) { effects.push(['watchdog', id]); } },
  });
  vm.runInContext(source, context);
  const dispatch = (event) => listeners.get(event)?.();
  return { context, dispatch, effects };
}

for (const slug of slugs) {
  test(slug + ': hủy/lưu lỗi giữ audio, chỉ biên nhận nộp thành công mới dừng', () => {
    const { context, dispatch, effects } = prepare(listenerSource(slug), false);
    // Hủy hoặc mất phản hồi chưa phát sự kiện xác nhận lưu.
    dispatch('submit');
    assert.deepEqual(effects, [], 'Chưa xác nhận lưu thì audio và watchdog giữ nguyên');
    assert.equal(context.allowPause, false);

    dispatch(submitted);
    assert.deepEqual(effects, [['watchdog', 1], 'pause', ['position', true]]);
    assert.equal(context.allowPause, true);
  });

  test(slug + ': biên nhận ở tuyến continuity không dừng player từ handler tương thích', () => {
    const { context, dispatch, effects } = prepare(listenerSource(slug), true);
    dispatch('submit');
    assert.deepEqual(effects, []);
    assert.equal(context.allowPause, false);

    dispatch(submitted);
    assert.deepEqual(effects, [['watchdog', 1]]);
    assert.equal(context.allowPause, true);
  });
}

for(const slug of slugs) for(const continuity of [false,true]) for(const retries of [0,1,4,12]){
 test(slug+' receipts '+continuity+' after '+retries+' submits',()=>{
  const {dispatch,effects}=prepare(listenerSource(slug),continuity);
  for(let i=0;i<retries;i++)dispatch('submit');
  assert.deepEqual(effects,[]);
  dispatch(submitted);
  assert.deepEqual(effects,continuity?[['watchdog',1]]:[['watchdog',1],'pause',['position',true]]);
 });
}
