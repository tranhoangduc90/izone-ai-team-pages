import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {setImmediate as settle} from 'node:timers/promises';

const src=readFileSync(new URL('../writing-handouts/js/task1-ui.js',import.meta.url),'utf8');
const body=src.slice(src.indexOf('const legacyCache='),src.indexOf('export function preserveView')).replace('export function','function');
function setup(){
 const calls=[],draws=[];
 let view;
 const el=(_,cls,text)=>{
  const node={dataset:{},append(){},textContent:text,isConnected:true};
  if(cls==='lms-inline-result')view=node;
  return node;
 };
 const render=runInNewContext(body+'\nrenderTimeline',{el,queueMicrotask,snapshotFields:()=>null,appendMarkdown(){},safeLmsUrl:x=>x,
  renderLmsDraftResult(node,data){draws.push([node,data]);}});
 const api={draftResult(ref){return new Promise((resolve,reject)=>calls.push({ref,resolve,reject}));}};
 function show(ref='one',url='fixture'){
  if(view)view.isConnected=false;
  render({replaceChildren(){},append(){}},[{artifacts:{lmsUrl:url}}],{api,sessionRef:ref,section:'draft'});
  return view;
 }
 return {show,calls,draws};
}

test('Only the current timeline receives the shared result after a draft update',async()=>{
 const {show,calls,draws}=setup();
 show();await settle();
 show();await settle();
 const current=show();await settle();
 assert.equal(calls.length,1);
 assert.match(current.textContent,/Đang đọc/);
 calls[0].resolve({data:{result:'first'}});
 await settle();
 assert.deepEqual(draws,[[current,'first']]);
 const next=show();await settle();
 assert.equal(calls.length,1);
 assert.deepEqual(draws,[[current,'first'],[next,'first']]);
});

test('A replaced pending timeline receives an error without retrying',async()=>{
 const {show,calls,draws}=setup();
 show();await settle();
 const current=show();await settle();
 calls[0].reject(Error('fixture'));await settle();
 assert.match(current.textContent,/Chưa đọc được/);
 assert.equal(calls.length,1);
 assert.equal(draws.length,0);
});

test('A new reference or URL keeps its own result when the previous read completes late',async()=>{
 const {show,calls,draws}=setup();
 show();await settle();
 show('two');await settle();
 const current=show('two','other');await settle();
 assert.deepEqual(calls.map(c=>c.ref),['one','two','two']);
 calls[2].resolve({data:{result:'latest'}});
 calls[1].reject(Error('fixture'));
 calls[0].resolve({data:{result:'old'}});
 await settle();
 assert.deepEqual(draws,[[current,'latest']]);
});
