import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
test('chi phí theo khóa, ngày và tháng, thông báo thiếu số liệu',()=>{
  const html=readFileSync(new URL('../ai-gateway-dashboard/index.html',import.meta.url),'utf8');
  const js=readFileSync(new URL('../ai-gateway-dashboard/app.js',import.meta.url),'utf8');
  assert.ok(html.includes('Chi phí token ước tính'));
  assert.doesNotMatch(html,/Credit còn lại|VND|₫|Google Cloud|Gemini/i);
  const money=vm.runInNewContext(js.match(/const money = (.*);/)[1]);
  assert.equal(money(null),'—');
  assert.equal(money(0),'0,00 USD');
  assert.equal(money(0.0000001),'<0,000001 USD');
  assert.equal(money(1.234567),'1,234567 USD');
  for(const key of ['k.today','k.month','k.events','k.probes','k.missing','accounts.failures']) assert.ok(js.includes(key));
});
