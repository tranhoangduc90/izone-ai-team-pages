import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const code=readFileSync(new URL('../shared/learner-field-view.js',import.meta.url),'utf8');
const home='.student-layout:is(:not(.lesson3-student-layout),[data-tablet-writing]) .editor-card textarea.writing-area:read-write';
const hand='#workspace textarea[data-field]:read-write';
function check({direct=false,embedded=false,active=true,match=true,view=true,mark=true,width=1001,height=340,scale=1,disabled=false,readOnly=false,hidden=false,absent=false,caret=3,backward=false,short=false,padding=0,offset=0,cardTop=0,boxTop=0,pageTop=0,limit=null,sticky=false}={}){
 const steps=[],queue=[],listeners={};
 const vv={height,scale,offsetTop:offset,addEventListener(k,fn){listeners['vv'+k]=fn}};
 let recovered=0;
 const field={value:'abc',selectionStart:caret,selectionEnd:backward?3:caret,selectionDirection:backward?'backward':'none',_y:0,set scrollTop(y){this._y=Math.min(90,y)},get scrollTop(){return this._y},
  clientHeight:80,scrollHeight:short?80:170,offsetWidth:hidden?0:300,clientTop:0,disabled,readOnly,
  matches(s){if(s===home||s===hand)return match&&s===(direct?hand:home);return s.startsWith('textarea,')||(!direct&&s==='textarea.writing-area')},
  getBoundingClientRect:()=>({top:510+recovered,height:80,bottom:590+recovered}),closest(s){if(s==='.editor-card')return {scrollTop:cardTop,scrollBy({top,behavior}){assert.equal(behavior,"instant");steps.push(top);recovered-=top},scrollHeight:300,clientHeight:300,querySelector:()=>null,getBoundingClientRect:()=>({top:boxTop,bottom:620})};return null},
  style:{setProperty(){steps.push('height')}}};
 const win={scrollBy({top,behavior}){if(top<0)assert.equal(behavior,"instant");steps.push(top)},addEventListener(k,f){listeners[k]=f},visualViewport:absent?null:vv};
 win.top=embedded?{}:win;
 const document={currentScript:mark===null?null:{hasAttribute:n=>mark&&n===(direct?'data-handout9-caret':'data-writing-caret')},
  body:{matches:s=>view&&s==='[data-activity="lesson9"][data-view="student"]'},activeElement:active?field:null,
  querySelector:()=>null,querySelectorAll:()=>[],addEventListener(k,f){listeners[k]=f}};
 if(caret!==3||short){
  document.body.append=()=>{};
  document.createElement=tag=>tag==='span'?{getClientRects:()=>[{top:40}]}:
    {style:{},append(){},remove(){},getBoundingClientRect:()=>({top:0})};
 }
 let count=0,extra=0,top=510;
 if(limit!==null){
  document.scrollingElement={get scrollHeight(){return 1000+extra}};
  document.createElement=tag=>{assert.equal(tag,'div');return {style:{set top(px){assert.match(px,/px$/);extra=parseFloat(px)-999}},
    setAttribute(k,v){assert.equal(k,'aria-hidden');assert.equal(v,'true')},remove(){count--;extra=0}}};
  document.body.append=node=>{assert.match(node.style.cssText,/visibility:hidden/);count++};
  field.getBoundingClientRect=()=>({top,height:80,bottom:top+80});
  win.scrollBy=({top:dy,behavior})=>{assert.equal(behavior,'instant');top-=Math.min(dy,limit+extra-(510-top))};
 }
 if(sticky){
  const card={clientHeight:300,get scrollHeight(){return 1000+extra},querySelector:()=>null,
    getBoundingClientRect:()=>({bottom:620}),append:document.body.append,
    scrollBy({top:dy,behavior}){assert.equal(behavior,'instant');top-=Math.min(dy,limit+extra-(510-top))}};
  document.body.append=()=>assert.fail('must scroll card');
  win.scrollBy=()=>{};
  field.closest=s=>s==='.editor-card'?card:null;
 }
 const sandbox={process:{env:{__STRYKER_ACTIVE_MUTANT__:process.env.__STRYKER_ACTIVE_MUTANT__}},document,window:win,scrollY:pageTop,innerWidth:width,innerHeight:800,requestAnimationFrame:f=>queue.push(f),cancelAnimationFrame(){},getComputedStyle:()=>({paddingBottom:padding+'px',lineHeight:'20px'})};
 if(sticky==='moving')win.scrollBy=()=>{sandbox.scrollY=1;};
 vm.runInNewContext(code,sandbox);
 listeners.focusin();while(queue.length)queue.shift()();
 if(limit!==null){
  const snap=()=>[top+80,count,extra];
  const first=snap();
  if(sticky==='moving'||sticky==='tablet')return first;
  if(sticky==='rotate'){
   sandbox.innerWidth=1000;
   listeners.vvresize();while(queue.length)queue.shift()();
   assert.equal(count,0);assert.equal(extra,0);
   return first;
  }
  if(!direct&&!sticky){assert.equal(listeners.focusout,undefined);return first;}
  if(limit===570){
   top=-60;vv.height=20;listeners.vvresize();while(queue.length)queue.shift()();
   return snap();
  }
  listeners.vvresize();while(queue.length)queue.shift()();
  assert.deepEqual(snap(),first);
  if(count){
   vv.height=300;listeners.vvresize();while(queue.length)queue.shift()();
   assert.deepEqual(snap(),[first[0]-40,1,first[2]+40]);
   vv.height=340;
  }
  listeners.focusout();assert.equal(count,0);assert.equal(extra,0);
  top=510;listeners.focusin();while(queue.length)queue.shift()();
  assert.deepEqual(snap(),first);
  vv.height=800;listeners.vvresize();while(queue.length)queue.shift()();
  assert.equal(count,0);assert.equal(extra,0);return first;
 }
 assert.equal(field.value,'abc');assert.equal(field.selectionEnd,backward?3:caret);assert.equal(field.selectionStart,caret);return [field.scrollTop,...steps];
}
for(const direct of [true,false]){
 const name=direct?'Handout':'Homework';
 test(name+' keyboard',()=>assert.deepEqual(check({direct}),direct?[90,522]:[90,256]));
 for(const opt of [{height:800},{height:860},{scale:2},{match:false},{embedded:true},{active:false},{mark:false},{readOnly:true},{hidden:true},{disabled:true},{absent:true}]){
  test(name+JSON.stringify(opt),()=>assert.deepEqual(check({direct,...opt}),[0]));
 }
}
test('Handout wrong view',()=>assert.deepEqual(check({direct:true,view:false}),[0]));
test('Handout no shrink phone',()=>assert.deepEqual(check({direct:true,width:390,height:800}),[0]));
test('Handout phone',()=>assert.deepEqual(check({direct:true,width:390}),[90,522]));
test('no current script',()=>assert.deepEqual(check({mark:null}),[0]));
for(const width of [999,1000]){
 test('old tablet path '+width,()=>assert.deepEqual(check({width,mark:false}),[90,'height',462]));
 test('opted tablet path '+width,()=>assert.deepEqual(check({width}),[90,'height',462,256]));
}

test('direct page runs out of room',()=>assert.deepEqual(check({direct:true,limit:220.5}),[333.5,1,36]));
test('direct page ends exactly at margin',()=>assert.deepEqual(check({direct:true,limit:256}),[334,0,0]));
test('direct page already has room',()=>assert.deepEqual(check({direct:true,limit:600}),[68,0,0]));

test('unmarked phone gets no extra scrolling space',()=>assert.deepEqual(check({mark:false,width:390,limit:220}),[370,0,0]));
test('a viewport one line high does not keep extending',()=>assert.deepEqual(check({direct:true,limit:570}),[20,0,0]));

test('sticky Writing conclusion at both scroll limits',()=>assert.deepEqual(check({sticky:true,limit:220.5}),[333.5,1,36]));
test('sticky Writing conclusion with sufficient space',()=>assert.deepEqual(check({sticky:true,limit:300}),[334,0,0]));

test('remove extra space when rotating to width 1000',()=>assert.deepEqual(check({sticky:'rotate',limit:220.5}),[333.5,1,36]));
test('page still moving: wait for frame before extending',()=>assert.deepEqual(check({sticky:'moving',limit:220.5}),[369.5,0,0]));
test('width 1000 keeps tablet editor in control',()=>assert.deepEqual(check({width:1000,sticky:'tablet',limit:220.5}),[369.5,0,0]));

test('active line in the middle of an essay',()=>assert.deepEqual(check({caret:1}),[0,236]));
test('backward selection uses the active start',()=>assert.deepEqual(check({caret:1,backward:true}),[0,236]));
test('short conclusion with a hidden second line',()=>assert.deepEqual(check({short:true}),[0,236]));
test('short conclusion on the original tablet path',()=>assert.deepEqual(check({short:true,width:1000}),[0,'height',462]));

test('old tablet mid-essay stays on its original path',()=>assert.deepEqual(check({width:1000,caret:1}),[0,'height',462]));
test('tablet bottom accounts for padding',()=>assert.deepEqual(check({width:1000,padding:8}),[90,'height',462,248]));
test('clipped top of a scrolled editor',()=>assert.deepEqual(check({short:true,offset:570,cardTop:100}),[0,-26]));
test('clipped top of a scrolled document',()=>assert.deepEqual(check({short:true,offset:570,pageTop:100}),[0,-26]));
test('no available reverse scroll',()=>assert.deepEqual(check({short:true,offset:570}),[0]));

test('card edge can clip even above viewport origin',()=>assert.deepEqual(check({short:true,boxTop:570,cardTop:100}),[0,-26]));
test('no scroll at exactly six pixels of clearance',()=>assert.deepEqual(check({short:true,offset:544,cardTop:100,pageTop:100}),[0]));
test('do not scroll page after editor cleared line',()=>assert.deepEqual(check({short:true,offset:570,cardTop:100,pageTop:100}),[0,-26]));
test('scroll page only for the unhandled distance',()=>assert.deepEqual(check({short:true,offset:570,cardTop:10,pageTop:100}),[0,-10,-16]));
