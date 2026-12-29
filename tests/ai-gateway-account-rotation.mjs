import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read = name => readFileSync(new URL('../ai-gateway-dashboard/'+name, import.meta.url),'utf8');
test('OpenAI dashboard isolates provider activity and preserves operator login',()=>{
  const app=read('app.js'), html=read('index.html');
  assert.doesNotMatch(app+html,/gemini|bigquery|\/credentials|\/workers|\/billing\/google/i);
  assert.match(app,/view:'openai'/);
  assert.match(app,/a.provider==='openai'/);
  assert.match(app,/accounts.google.com\/gsi\/client/);
  for(const field of ['k.calls','k.state','k.weight','accounts.since','k.resumeAt']) assert.ok(app.includes(field));
});
