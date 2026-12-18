import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {runInNewContext} from 'node:vm';

const read = path => readFile(new URL('../term-tests/'+path,import.meta.url),'utf8');
test('Full lobby presents a static sequence without an order selector', async () => {
  const ui = await read('substitute-shared/native-exam-ui-fixed-order-v1.mjs');
  assert.match(ui,/01\. Listening → 02\. Reading → 03\. Writing/);
  assert.doesNotMatch(ui,/id="bootstrapOrder"|readingFirstEnabled/);
});
for (const variant of ['1-k56','2-k56','1-k67','2-k67']) {
  for (const loader of ['bootstrap','bootstrap-prior']) {
    test(variant+' '+loader+' keeps started attempts and drops lobby preferences', async () => {
      const dir = 'substitute-test-'+variant+'-computer-based/';
      const code = await read(dir+loader+'-preview-recovery-v5.js');
      assert.doesNotMatch(code,/elements\.bootstrapOrder\b|readingFirstEnabled/);
      const policy = code.slice(code.indexOf('function applyExamOrder('),code.indexOf('  applyExamOrder(state);'));
      const apply = runInNewContext('('+policy+')');
      const old = {examOrder:'reading-first',identityConfirmed:true,clientRunId:'fixture',previewHeard:true};
      for (const state of [{},old,{...old,clientRunId:'retake'}]) {
        assert.deepEqual(apply({...state}),{...state,examOrder:'listening-first'});
      }
      for (const started of [{readingStartedAt:1},{examSessionId:'session'},{readingStartedAt:1,listeningStartedAt:2}]) {
        const state = {...old,...started,readingDeadlineAt:42,answers:['a']};
        assert.deepEqual(apply({...state}),state);
      }
      assert.equal(apply({listeningStartedAt:1}).examOrder,'listening-first');
      assert.equal(await read(dir+'index.html'),await read(dir+'index-preview-recovery-v5.html'));
    });
  }
}
