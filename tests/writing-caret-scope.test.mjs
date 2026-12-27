import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const code=readFileSync(new URL('../shared/learner-field-view.js',import.meta.url),'utf8');
const home='.student-layout:is(:not(.lesson3-student-layout),[data-tablet-writing]) .editor-card textarea.writing-area:read-write';
const hand='#workspace textarea[data-field]:read-write';
function check({direct=false,embedded=false,active=true,match=true,view=true,mark=true,width=1001,height=340,scale=1,disabled=false,readOnly=false,hidden=false,absent=false,caret=3}={}){
 const steps=[],queue=[],listeners={};
 const vv={height,scale,offsetTop:0,addEventListener(k,fn){listeners['vv'+k]=fn}};
 const field={value:'abc',selectionStart:caret,selectionEnd:caret,selectionDirection:'none',_y:0,set scrollTop(y){this._y=Math.min(90,y)},get scrollTop(){return this._y},
  clientHeight:80,scrollHeight:170,offsetWidth:hidden?0:300,clientTop:0,disabled,readOnly,
  matches(s){if(s===home||s===hand)return match&&s===(direct?hand:home);return s.startsWith('textarea,')||(!direct&&s==='textarea.writing-area')},
  getBoundingClientRect:()=>({top:510,height:80,bottom:590}),closest(s){if(s==='.editor-card')return {scrollHeight:300,clientHeight:300,querySelector:()=>null,getBoundingClientRect:()=>({bottom:620})};return null},
  style:{setProperty(){steps.push('height')}}};
 const win={scrollBy({top}){steps.push(top)},addEventListener(k,f){listeners[k]=f},visualViewport:absent?null:vv};
 win.top=embedded?{}:win;
 const document={currentScript:mark===null?null:{hasAttribute:n=>mark&&n===(direct?'data-handout9-caret':'data-writing-caret')},
  body:{matches:s=>view&&s==='[data-activity="lesson9"][data-view="student"]'},activeElement:active?field:null,
  querySelector:()=>null,querySelectorAll:()=>[],addEventListener(k,f){listeners[k]=f}};
 vm.runInNewContext(code,{process:{env:{__STRYKER_ACTIVE_MUTANT__:process.env.__STRYKER_ACTIVE_MUTANT__}},document,window:win,scrollY:0,innerWidth:width,innerHeight:800,requestAnimationFrame:f=>queue.push(f),cancelAnimationFrame(){},getComputedStyle:()=>({paddingBottom:'0px',lineHeight:'20px'})});
 listeners.focusin();while(queue.length)queue.shift()();
 assert.equal(field.value,'abc');assert.equal(field.selectionEnd,caret);return [field.scrollTop,...steps];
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
