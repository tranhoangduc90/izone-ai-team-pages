const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const source=fs.readFileSync('homework-writing/tablet-editor.js','utf8');
function setup({width=820,visual=true,footer=true}={}) {
  const events={},pending=[];
  const listen=target=>(name,fn)=>{events[target+name]=fn;};
  const viewport={height:740,scale:1,addEventListener:listen('v')};
  const document={activeElement:null,addEventListener:listen('d')};
  const context={process:{env:{__STRYKER_ACTIVE_MUTANT__:process.env.__STRYKER_ACTIVE_MUTANT__}},document,innerWidth:width,innerHeight:740,
    window:{visualViewport:visual?viewport:undefined,addEventListener:listen('w')},
    queueMicrotask:fn=>pending.push(fn)};
  const style={
    setProperty(k,v){assert.equal(k,'--writing-occluded');this.inset=v;},
    removeProperty(k){assert.equal(k,'--writing-occluded');delete this.inset;}
  };
  const field={offsetHeight:480,attrs:new Set(),value:'synthetic Fast Food',
    selectionStart:3,selectionEnd:8,selectionDirection:'backward',scrollTop:91,
    matches(selector){assert.equal(selector,'.student-layout:is(:not(.lesson3-student-layout),[data-tablet-writing]) .editor-card textarea.writing-area:read-write');return !this.locked&&!this.lesson3;},
    closest(selector){assert.equal(selector,'.editor-card');return {style,querySelector:s=>{assert.equal(s,'.editor-bottom');return footer?{offsetHeight:65}:null;}};},
    setAttribute(k,v){assert.equal(v,'');this.attrs.add(k);},removeAttribute(k){this.attrs.delete(k);}};
  vm.runInNewContext(source,context);
  const emit=(target,name)=>events[target+name]();
  const focus=()=>{document.activeElement=field;emit('d','focusin');};
  const resize=(height,layout=false)=>{if(layout||!visual)context.innerHeight=height;if(visual)viewport.height=height;emit(visual?'v':'w','resize');};
  const marked=()=>field.attrs.has('data-writing-reduced');
  return {style,context,document,viewport,field,emit,focus,resize,marked,pending};
}
test('width boundary and height equality, restoration, stable selection',()=>{
  for(const width of [800,801,820,999,1000,1001]) {
    const h=setup({width});h.focus();assert.equal(h.marked(),false);
    const original=[h.field.value,h.field.selectionStart,h.field.selectionEnd,h.field.selectionDirection,h.field.scrollTop];
    h.resize(545,true);assert.equal(h.marked(),false);
    h.resize(544,true);assert.equal(h.marked(),width>800&&width<=1000);
    h.resize(340);h.emit('w','resize');assert.equal(h.marked(),width>800&&width<=1000);
    h.resize(740);assert.equal(h.marked(),false);
    assert.deepEqual([h.field.value,h.field.selectionStart,h.field.selectionEnd,h.field.selectionDirection,h.field.scrollTop],original);
  }
});
test('locked and Fast Food lesson3 exclusions',()=>{
  for(const mode of ['locked','lesson3']) {const h=setup();h.field[mode]=true;h.focus();h.resize(340);assert.equal(h.marked(),false);}
});
test('blur is deferred and restores attribute; field switch restores previous',()=>{
  const h=setup();h.focus();h.resize(340);assert.equal(h.marked(),true);
  const old=h.field;const attrs=new Set();h.document.activeElement={...old,attrs};h.emit('d','focusin');
  assert.equal(old.attrs.size,0);assert.equal(attrs.has('data-writing-reduced'),true);
  h.document.activeElement=null;h.emit('d','focusout');assert.equal(attrs.size,1);
  h.pending.splice(0).forEach(fn=>fn());assert.equal(attrs.size,0);
});
test('visual and layout reduction, no viewport, footer fallback, zoom',()=>{
  for(const visual of [true,false]) {const h=setup({visual,footer:false});h.focus();h.resize(480,true);assert.equal(h.marked(),false);h.resize(479,true);assert.equal(h.marked(),true);h.resize(740,true);assert.equal(h.marked(),false);}
  const h=setup();h.focus();h.viewport.scale=1.1;h.resize(340);assert.equal(h.marked(),false);
  h.viewport.scale=1;h.emit('v','resize');assert.equal(h.marked(),true);
  h.context.innerWidth=1001;h.emit('w','resize');assert.equal(h.marked(),false);
});
test('refocusing after blur at the reduced layout height',()=>{
  const h=setup(); h.focus(); h.resize(340,true);
  h.document.activeElement=null; h.emit('d','focusout');
  h.pending.splice(0).forEach(fn=>fn());
  assert.equal(h.marked(),false);
  h.focus(); assert.equal(h.marked(),true);
  h.resize(740,true); assert.equal(h.marked(),false);
});
test('an initially short layout is not a keyboard reduction',()=>{
  const h=setup(); h.context.innerWidth=801; h.resize(340,true);
  h.focus(); assert.equal(h.marked(),false);
  h.resize(339.6); assert.equal(h.marked(),false);
  h.resize(339.4); assert.equal(h.marked(),true);
});
test('scroll room tracks visual-only reduction, even if the active field stays the same',()=>{
  const h=setup();h.focus();h.resize(340);
  assert.equal(h.style.inset,'400px');
  h.resize(410);assert.equal(h.style.inset,'330px');
  h.resize(410,true);assert.equal(h.style.inset,'0px');
  h.resize(740,true);assert.equal(h.style.inset,undefined);
});

test('remember full height after expanding at the same width',()=>{
  const h=setup();
  h.context.innerWidth=801; h.resize(340,true); h.focus();
  assert.equal(h.marked(),false);
  h.resize(740,true); h.resize(400,true);
  assert.equal(h.marked(),true);
});
test('unchanged viewport events do not remeasure a compact field or toggle its attribute',()=>{
  const h=setup(); h.focus(); h.resize(340,true);
  assert.equal(h.marked(),true);
  h.field.offsetHeight=221;
  let writes=0;
  for (const name of ['setAttribute','removeAttribute']) {
    const original=h.field[name];
    h.field[name]=function(...args){writes++;return original.apply(this,args);};
  }
  for(let i=0;i<3;i++) h.resize(340,true);
  assert.equal(h.marked(),true);
  assert.equal(writes,0);
});
test('visual keyboard can cover a shorter final field when page scroll is exhausted',()=>{
  const h=setup(); h.field.offsetHeight=170; h.focus();
  h.resize(340); assert.equal(h.style.inset,'400px');
  h.resize(340,true); assert.equal(h.style.inset,undefined);
});
