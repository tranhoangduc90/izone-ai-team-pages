import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFile} from 'node:fs/promises';
const source=name=>readFile(new URL('../writing-handouts/lesson5-thu/'+name,import.meta.url),'utf8');
const app=await source('app.js'),client=await source('client.mjs');
const handoff=app.slice(app.indexOf('async function continueLesson5Writing()'),app.indexOf('function outlineWritingReady()'));
const factory=client.slice(client.indexOf('export function createClient')).replace('export function','function');
const missing='Em đã chọn “Đồng ý một phần”. Hãy điền ô “Giới hạn hoặc điều kiện” trong dàn ý rồi xác nhận lại.';
const changed='Dàn ý đã thay đổi. Em hãy kiểm và xác nhận lại bản hiện tại.';
const generic='Chưa mở được màn viết. Hãy bấm lại để thử.';
for(const [name,alter,expected] of [
 ['matched',()=>{},missing],
 ['other field',c=>c.reply.details.missingField='other',changed],
 ['other source',c=>c.reply.details.baseVersion=9,changed],
 ['no field',c=>delete c.reply.details,changed],
 ['local version',c=>c.state.version++,changed],
 ['editing',c=>c.mutationVersion++,changed],
 ['dirty',c=>c.dirty.a='edit',changed],
 ['conflict',c=>c.conflict=true,changed],
 ['lost access',c=>c.outlineWritingAccessLost=true,changed],
 ['account',c=>c.generation++,''],
 ['session',c=>c.state.ref='other',''],
 ['old frame',c=>c.writingHandoff.isCurrent=()=>false,''],
 ['different lesson',c=>c.lesson.activity='lesson11',generic],
 ['other response',c=>c.reply.code='OTHER',generic],
 ['other status',c=>c.http=500,generic],
 ['retry',c=>c.reply={},generic],
 ['old client',c=>c.trafficHandoff=false,generic]
])test('Young Leaders actual client and handoff / '+name,async()=>{
 const output={textContent:''},calls=[];
 const ctx={state:{ref:'test',version:8},lesson:{activity:'lesson13'},trafficHandoff:true,fixedWritingBar:true,
  generation:1,mutationVersion:0,dirty:{},conflict:false,outlineWritingAccessLost:false,lesson9:false,
  writingHandoffInFlight:false,writingOutlineReady:()=>true,flush:async()=>true,writingHandoff:{isCurrent:()=>true},
  http:409,reply:{code:'LESSON13_OUTLINE_NOT_CONFIRMED',details:{baseVersion:8,missingField:'positionLimit'}},
  $:id=>id==='lesson5-writing-error'?output:null,bodyIndexOf:()=>null,AbortSignal,
  fake:async(url,options)=>{calls.push([url,options.method]);alter(ctx);return Response.json(ctx.reply,{status:ctx.http});}};
 await vm.runInNewContext(factory+'\nconst api=createClient("",fake);\n'+handoff+'\ncontinueLesson5Writing()',ctx);
 assert.deepEqual(calls,[['/sessions/test/continue-writing','POST']]);
 assert.equal(output.textContent,expected);
 assert.equal(ctx.writingHandoffInFlight,false);
});
