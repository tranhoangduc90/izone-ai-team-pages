import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {installOptionalPlayer,playerScripts} from '../term-tests/k67-shared/optional-player-v1.mjs';

function fixture(){
  let handler;
  const items=new Map();
  const base='https://fixture.invalid/term-tests/term-test-1-computer-based/';
  const scope={
    registration:{scope:base},location:{href:base+'worker.js'},crypto,
    addEventListener(type,fn){assert.equal(type,'fetch');handler=fn;},
    caches:{
      async open(name){return {put:async(req,res)=>items.set(name+req.url,res)};},
      async match(req,{cacheName}){return items.get(cacheName+req.url);}
    }
  };
  installOptionalPlayer(scope);
  function dispatch(url,overrides={}){
    let response,done;
    handler({request:{url,destination:'script',method:'GET',headers:new Headers(),...overrides},
      respondWith(p){response=p;},waitUntil(p){done=p;}});
    return {response,done};
  }
  return {scope,items,base,dispatch};
}
function reply(url,data,properties={},headers={}){
  const result=new Response(data,{headers:{'content-type':'application/javascript; charset=utf-8',...headers}});
  return Object.assign(Object.create(null),{url,status:200,redirected:false,headers:result.headers,
    clone:()=>reply(url,data,properties,headers),arrayBuffer:()=>result.arrayBuffer()},properties);
}
const offline=async()=>{throw Error('network');};
for(const [path] of playerScripts)test('Exact script only '+path.split('?')[0],async()=>{
  const {scope,items,base,dispatch}=fixture();
  const url=new URL(path,base).href;
  const bytes=await readFile(new URL('../term-tests/term-test-1-computer-based/'+path,import.meta.url));
  for(const other of [url+'&v=2',url.split('?')[0],url.replace('fixture.invalid','example.org'),base+'session/audio-access',base+'audio.mp3'])
    assert.deepEqual(dispatch(other),{response:undefined,done:undefined});
  for(const extra of [{method:'POST'},{destination:'document'},{cache:'no-store'},
      {headers:new Headers({Range:'bytes=0-1'})},{headers:new Headers({Authorization:'test'})}])
    assert.equal(dispatch(url,extra).response,undefined);
  scope.fetch=offline;
  await assert.rejects(dispatch(url).response,/network/);
  for(const bad of [reply(url,'wrong'),reply(url,bytes,{status:403}),reply(url,bytes,{redirected:true}),
    reply(url+'x',bytes),reply(url,bytes,{}, {'cache-control':'no-store'}),
    reply(url,bytes,{}, {'cache-control':'private'}),reply(url,bytes,{}, {'content-type':'text/html'}),
    reply(url,bytes,{}, {'content-type':'application/javascriptx'}),
    reply(url,bytes,{}, {'content-type':'xtext/javascript'}),
    reply(url,bytes,{}, {'content-type':'application/ecmascript'})]){
    scope.fetch=async()=>bad;
    const {response,done}=dispatch(url);
    assert.equal(await response,bad);
    await done;
    assert.equal(items.size,0);
  }
  const good=reply(url,bytes,{}, {'content-type':'TEXT/JAVASCRIPT'});
  scope.fetch=async()=>good;
  const {response,done}=dispatch(url);
  assert.equal(await response,good);
  await done;
  assert.equal(items.size,1);
  assert.deepEqual([...items.keys()],['k67-player-v1:'+base+url]);
  const denied=reply(url,'denied',{status:403});
  scope.fetch=async()=>denied;
  assert.equal(await dispatch(url).response,denied);
  scope.fetch=offline;
  const hit=await dispatch(url).response;
  assert.deepEqual(Buffer.from(await hit.arrayBuffer()),bytes);
  items.set(items.keys().next().value,reply(url,'invalid'));
  await assert.rejects(dispatch(url).response,/network/);
  scope.caches.match=offline;
  await assert.rejects(dispatch(url).response,/network/);
  scope.caches.open=offline;
  scope.fetch=async()=>good;
  const retry=dispatch(url);
  assert.equal(await retry.response,good);
  await retry.done;
});
