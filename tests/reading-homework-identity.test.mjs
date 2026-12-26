import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const src=readFileSync(new URL('../reading-skills67/access.js',import.meta.url),'utf8');
const start=src.indexOf(' function waitForEntry(');
assert.notEqual(start,-1);
const waitForEntry=Function(src.slice(start,src.indexOf('\n }',start)+3)+';return waitForEntry')();
for(const [fixedClass,fixedStudent] of [[false,false],[true,false],[true,true]]){
 test('Reading selection during verification '+[fixedClass,fixedStudent],async()=>{
  const classInput={value:'C',disabled:fixedClass},studentInput={value:'A',disabled:fixedStudent};
  const button={disabled:true},error={textContent:'old'},classes=[{id:'C'}],calls=[];
  let accept,reject;
  const opened=waitForEntry({classInput,studentInput,button,error,classes,confirm:(...args)=>{
   calls.push(args);
   return new Promise((ok,fail)=>{accept=ok;reject=fail;});
  }});
  const blocked=button.onclick();
  assert.equal(calls.length,0);
  await blocked;
  studentInput.onchange();
  const first=button.onclick();
  assert.equal(error.textContent,'');
  assert.deepEqual([classInput.disabled,studentInput.disabled,button.disabled],[true,true,true]);
  studentInput.onchange();
  assert.equal(button.disabled,true);
  button.disabled=false;
  const repeated=button.onclick();
  assert.deepEqual(calls,[['C','A',null,classes]]);
  await repeated;
  reject(new Error('Verify again'));
  await first;
  assert.equal(error.textContent,'Verify again');
  assert.deepEqual([classInput.disabled,studentInput.disabled,button.disabled],[fixedClass,fixedStudent,false]);
  if(!fixedStudent){
   studentInput.value='';studentInput.onchange();assert.equal(button.disabled,true);
   studentInput.value='B';studentInput.onchange();
  }
  const retry=button.onclick();
  assert.equal(calls.length,2);
  assert.deepEqual(calls[1],['C',fixedStudent?'A':'B',null,classes]);
  accept();await retry;await opened;
  assert.deepEqual([classInput.disabled,studentInput.disabled,button.disabled],[true,true,true]);
 });
}
