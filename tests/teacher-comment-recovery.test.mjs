import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createCommentRecovery} from '../writing-handouts/js/teacher-comment-recovery.mjs';

const learner={studentRef:'S1',classRef:'C1',sessionRef:'attempt1'};
const selection={start:2,end:4,quote:'cd'};
function setup(){
  const recovery=createCommentRecovery();
  let applied=null;
  const note={value:' original '},reply={value:'reply'};
  const root={querySelectorAll:s=>{
    assert.equal(s,'.teacher-comment-composer textarea, .teacher-comment-reply textarea');
    return [note,reply];
  }};
  const bind=(section='intro',field='sentence',text='abcdef',range=selection,thread='r1')=>{
    recovery.register(note,section,field,text,()=>range,value=>{applied=value;});
    recovery.register(reply,section,[field,thread],text,()=>thread,()=>{});
  };
  bind();
  const keep=()=>recovery.keep(root,'A','act',learner);
  const restore=(teacher='A',activity='act',student=learner)=>recovery.recover(root,teacher,activity,student);
  const clear=()=>{note.value=reply.value='';};
  return {note,reply,root,bind,keep,restore,clear,recovery,applied:()=>applied};
}
test('restore once to correct recipient without trimming',()=>{
  const h=setup(); assert.equal(h.keep(),true);h.clear();
  assert.equal(h.restore(),true);
  assert.equal(h.note.value,' original ');assert.equal(h.reply.value,'reply');
  assert.deepEqual(h.applied(),selection);h.clear();assert.equal(h.restore(),false);
});
test('different owner, class, activity, student or attempt cannot consume the original',()=>{
  const h=setup();h.keep();h.clear();
  for(const args of [['B'],['A','other'],[' '],['A','act',null],
    ...Object.keys(learner).flatMap(k=>['other','',' ',1].map(v=>['A','act',{...learner,[k]:v}])),
    ['A','act',{...learner,readOnly:true}]]) {
    assert.equal(h.restore(...args),false);assert.equal(h.applied(),null);
    assert.equal(h.reply.value,'');assert.equal(h.note.value,'');
  }
  assert.ok(h.restore());
});
test('never move a quote to a changed passage, section, field or reply thread',()=>{
  const h=setup();h.keep();h.clear();
  for (const args of [['body'],['intro','next'],['intro','sentence','changed']]){
    h.bind(...args);assert.equal(h.restore(),false);
  }
  h.bind('intro','sentence','abcdef',selection,'r2');
  assert.ok(h.restore());assert.equal(h.reply.value,'');
  h.bind();assert.ok(h.restore());assert.equal(h.reply.value,'reply');
});
test('skip unavailable inputs, absent selection and blank values',()=>{
  for(const prop of ['disabled','readOnly']){
    const h=setup();h.note[prop]=h.reply[prop]=true;assert.equal(h.keep(),false);
    h.clear();assert.equal(h.restore(),false);
  }
  const h=setup();h.bind('intro','sentence','abcdef',null);h.reply.value='  ';
  assert.equal(h.keep(),false);
  h.bind();h.note.value=' ';h.bind('intro','sentence','abcdef',selection,null);h.reply.value='unknown';
  assert.equal(h.keep(),false);
});
test('keep local edits and keep the tab boundary',()=>{
  const h=setup();h.keep();h.note.value=h.reply.value='new';
  assert.equal(h.restore(),false);assert.equal(h.note.value,'new');
  h.clear();assert.equal(createCommentRecovery().recover(h.root,'A','act',learner),false);
  assert.equal(h.restore(),true);
});

test('never cache drafts for an unverified, incomplete or read-only owner',()=>{
  const h=setup();
  for(const args of [['','act',learner],['  ','act',learner],['A','',learner],
    ['A','act',{...learner,readOnly:true}],['','',{classRef:'',studentRef:'',sessionRef:''}],
    ...Object.keys(learner).map(k=>['A','act',{...learner,[k]:null}])]){
    assert.equal(h.recovery.keep(h.root,...args),false);
  }
});
test('thread references cannot collide with section and field identifiers',()=>{
  const h=setup();
  h.bind('intro','sentence','abcdef',selection,'["intro","sentence"]');
  assert.equal(h.keep(),true);h.clear();
  assert.equal(h.restore(),true);
  assert.equal(h.note.value,' original ');assert.equal(h.reply.value,'reply');
});
test('remove the session key once the last draft is recovered',t=>{
  const h=setup();h.keep();h.clear();
  const remove=t.mock.method(Map.prototype,'delete');
  try {
    assert.equal(h.restore(),true);
    const ids=remove.mock.calls.map(c=>c.arguments[0]);
    assert.ok(ids.includes(JSON.stringify(['A','C1','act','S1','attempt1'])));
  } finally {remove.mock.restore();}
});

test('ignore unbound inputs even when they claim to belong to a thread',()=>{
  const h=setup();
  const root={querySelectorAll:()=>[{value:'unsent',closest:()=>({dataset:{threadRef:'r1'}})}]};
  assert.equal(h.recovery.keep(root,'A','act',learner),false);
});

test('polling keeps only detached replies, keyed by the original text across multiple edits',()=>{
  const h=setup();
  const root={querySelectorAll:selector=>{
    assert.equal(selector,'.teacher-comment-reply textarea');
    return [h.reply];
  }};
  const before=()=>h.recovery.beforeRefresh(root,'A','act',learner);
  h.reply.isConnected=true;
  assert.equal(before()(),false);
  const save=before();
  h.reply.isConnected=false;
  assert.equal(save(),true);
  h.clear();
  h.bind('intro','sentence','changed');
  assert.equal(h.restore(),false);
  h.reply.value='second';
  assert.equal(before()(),true);
  h.clear();h.bind();assert.equal(h.restore(),true);
  assert.equal(h.reply.value,'reply');assert.equal(h.note.value,'');
  h.clear();h.bind('intro','sentence','changed');assert.equal(h.restore(),true);
  assert.equal(h.reply.value,'second');
  h.reply.readOnly=true;assert.equal(before()(),false);
});
