import test from 'node:test';
import assert from 'node:assert/strict';
import {tabCopy} from '../homework-writing/timer-tab.mjs';
test('reload isolates unsaved content by verified scope within one tab',()=>{
 const data=new Map();
 const storage={getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)};
 const a=tabCopy('a',storage);
 a.remember('abc','def');
 assert.deepEqual(tabCopy('a',storage).read(),{essay:'abc',outline:'def'});
 assert(data.has('writing-timer/a'));
 const b=tabCopy('b',storage);
 assert.equal(b.read(),null);
 b.remember('','');
 assert.deepEqual(b.read(),{essay:'',outline:''});
 a.clear();
 assert.equal(a.read(),null);
 for(const value of [{essay:1,outline:''},{essay:'',outline:4}]){b.remember(value.essay,value.outline);assert.equal(b.read(),null)}
});
