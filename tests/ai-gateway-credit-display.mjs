import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
test('credit is explicitly unavailable and links to OpenAI rather than showing a fabricated balance',()=>{
  const html=readFileSync(new URL('../ai-gateway-dashboard/index.html',import.meta.url),'utf8');
  assert.ok(html.includes('https://platform.openai.com/settings/organization/billing/credit-grants'));
  assert.match(html,/Credit còn lại.*Chưa đồng bộ/);
  assert.doesNotMatch(html,/VND|₫|Google Cloud|Gemini/i);
});
