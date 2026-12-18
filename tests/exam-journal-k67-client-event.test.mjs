// Reading may have only its exam-session ID when the offline clock starts.
import assert from 'node:assert/strict';
import {readFileSync, readdirSync} from 'node:fs';
import {test} from 'node:test';
import {runInNewContext} from 'node:vm';

const shared = new URL('../term-tests/shared/',import.meta.url);
const bundles = readdirSync(shared).filter(name => /^app-(term[12]|mini).*k67.*-jr1\.js$/.test(name));
test('the six K67 journeys are covered',()=>assert.equal(bundles.length,6));
for(const bundle of bundles) {
  test(bundle+' uses a verifiable credential at each Reading phase',()=>{
    const source = readFileSync(new URL(bundle,shared),'utf8');
    const start = source.indexOf('function sendClientEvent(');
    const end = source.indexOf('\n  function ',start+1);
    assert.ok(start > 0 && end > start);
    const out = [];
    const state = {examSessionToken:'session',attemptToken:'session'};
    const env = {
      state, miniJourney:true, navigator:{onLine:true}, clientBuild:'test',
      appConfig:{API_BASE_URL:''}, testConfig:{slug:'term-test-2'},
      fetch:async(url,opts)=>{
        out.push({url,opts,body:JSON.parse(opts.body)});
        throw new Error('telemetry unavailable');
      }
    };
    const send = runInNewContext('('+source.slice(start,end).trim()+')',env,{timeout:1000});
    for(const [section,attempt,journey,key,value] of [
      ['listening','attempt',true,'examSessionToken','session'],
      ['reading','session',true,'examSessionToken','session'],
      ['reading','attempt',true,'attemptToken','attempt'],
      ['reading','attempt',false,'attemptToken','attempt'],
      ['reading','session',false,'attemptToken','session'],
      ['writing','attempt',true,'attemptToken','attempt']
    ]) {
      state.attemptToken=attempt;env.miniJourney=journey;
      send('deadline_guard_started',section);
      assert.equal(out.length,1);
      const {url,opts,body}=out.pop();
      assert.equal(url,'/api/term-tests/term-test-2/client-event');
      assert.equal(opts.method,'POST');
      assert.equal(opts.keepalive,true);
      assert.equal(body.section,section);
      assert.equal(body[key],value);
      assert.deepEqual(Object.keys(body).filter(k=>k.endsWith('Token')),[key]);
    }
    state.examSessionToken=state.attemptToken=null;
    send('submit_started','reading');
    assert.equal(out.length,0);
  });
}
