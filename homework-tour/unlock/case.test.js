const test=require('node:test')
const equal=require('node:assert/strict').equal
const advance=require('./case.js')
for(const [stage,expected] of Object.entries({
 locked:['open','locked','locked','locked'],
 retry:['open','retry','retry','retry'],
 open:['open','done','retry','open'],
 done:['done','done','done','done'],
 unknown:['unknown','unknown','unknown','unknown']
})) ['grant','both','one',''].forEach((action,i)=>test(stage+' '+action,()=>equal(advance(stage,action),expected[i])))
test('classic browser script without CommonJS',()=>{
 const ctx={__stryker__:globalThis.__stryker__,process}
 require('node:vm').runInNewContext(require('node:fs').readFileSync('case.js','utf8'),ctx)
 equal(ctx.advance('locked','grant'),'open')
})
