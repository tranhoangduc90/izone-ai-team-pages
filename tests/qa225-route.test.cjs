const test=require('node:test'), assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path')
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8')
for(const [product,lesson] of Object.entries({reading:'67-practice-reading_c20_t3_p1_frozen_food',listening:'67-practice-listening_c21_t1_full_test'})){
 test(product+' separate entry and storage',async()=>{
  const source=read(product+'-practice/app.js')
  new vm.Script(source)
  const adapter=source.slice(source.indexOf('const courseIdentity=qa225?'),source.indexOf('}:createCourseStudentIdentity(')+1)
  const identity=vm.runInNewContext(adapter+':null;courseIdentity',{qa225:true})
  for(const [,name] of source.matchAll(/courseIdentity\.(\w+)\(/g))assert.equal(typeof identity[name],'function',name)
  assert.equal(identity.read().status,'empty')
  assert.equal((await identity.resolve()).status,'empty')
  const start=source.indexOf('const qa225=')
  const init=source.slice(start,source.indexOf(';',source.indexOf('const MEMORY=',start))+1)
  for(const [query,hash,ok] of [['','',false],['&qa225=1','',true],['&qa225=1&documentId=x','',false],['&qa225=1','#classroom=x',false]]){
    const {API,MEMORY}=vm.runInNewContext(init+';({API,MEMORY})',{URLSearchParams,window:{[product.toUpperCase()+'_CONFIG']:{apiBase:'https://normal/'}},location:{pathname:'/'+product+'-practice/',search:'?lesson='+lesson+query,hash}})
    assert.equal(API,ok?'https://ducizone.ddns.net/qa225-journey/'+product+'/api':'https://normal')
    assert.equal(MEMORY,ok?'qa225:'+product:product+'-practice67-identity')
  }
 })
}
test('writing only lesson 15',async()=>{
 const s=read('writing-handouts/shared/course-direct.mjs')
 for(const [activity,query,qa] of [['lesson15','?qa225=1',true],['lesson15','',false],['lesson13','?qa225=1',false]]){
 const base=vm.runInNewContext(s.slice(s.indexOf('const qa225='),s.indexOf('const activity='))+';base',{document:{body:{dataset:{activity}}},location:{search:query},URLSearchParams})
 assert.equal(base,qa?'https://ducizone.ddns.net/qa225-journey/writing/api':'https://ducizone.ddns.net/homework-writing67-api/api')
 }
})
