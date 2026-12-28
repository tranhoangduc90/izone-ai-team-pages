import test from 'node:test';
import assert from 'node:assert/strict';
import {matches} from './review-match.mjs';

function fixture(){
  const essay='Rose slowly. It was higher.', status='review_required';
  const examId='mock-test-k56-future', imageSha='b'.repeat(64);
  const s={id:'A',classId:'C',studentId:'S',phase:'complete',
    sections:{writing:{answers:{essay},result:{status}}},
    writingReview:{reason:'short_high',additional:null,criteria:[]},
    reviewAccess:{examId,accountKey:'a'.repeat(64),imageSha,enabled:true}};
  const p={examId,classId:'C',studentId:'S',attemptId:'A',status,essay,
    wordCount:5,imageSha,receipt:'abcd1234-5678-4abc-8def-0123456789ab',
    snapshot:'c'.repeat(64),additional:{reason:null,criteria:[]},
    candidate:{band:6,criteria:['TA','CC','LR','GRA'].map(code=>
      ({code,band:6,feedback:'Example'}))}};
  return {s,p};
}
function check(name,edit,want=false){
  test(name,()=>{
    const {s,p}=fixture();
    edit(s,p);
    assert.equal(matches(s,p),want);
  });
}
check('owner match',()=>{},true);
check('trim state and count whitespace runs',(s,p)=>{
  p.essay='Rose  slowly.\tIt was higher.';
  s.sections.writing.answers.essay=' \n'+p.essay+'  ';
},true);
check('floor 5.875 to 5.5',(s,p)=>p.candidate.criteria[0].band=p.candidate.band=5.5,true);
check('band endpoints and UUID variant b',(s,p)=>{
  p.candidate.criteria.forEach((r,i)=>r.band=i?9:0);
  p.candidate.band=6.5;
  p.receipt=p.receipt.replace('-8def','-bdef');
},true);

for(const [path,value] of [
  ['s.reviewAccess.enabled',false],['s.reviewAccess.enabled',1],
  ['s.reviewAccess.accountKey','A'.repeat(64)],['s.reviewAccess.accountKey','a'.repeat(63)],
  ['s.phase','open'],['s.sections.writing.result.status','ready'],
  ['s.writingReview.reason','legacy'],['s.writingReview.additional','repeated'],
  ['s.writingReview.criteria',['TA']],['p.status','ready'],
  ['p.examId','mock-test-k56-other'],['p.classId','D'],['p.studentId','T'],
  ['p.attemptId','a'],['p.imageSha','d'.repeat(64)],
  ['p.essay','rose slowly. It was higher.'],['p.essay',' Rose slowly. It was higher. '],
  ['p.wordCount',4],['p.wordCount','5'],['p.additional',null],
  ['p.additional.reason','repeated'],['p.additional.reason','support'],
  ['p.additional.reason','scope'],['p.additional.reason','rationale'],
  ['p.additional.criteria',['LR']],['p.additional.criteria',null],
  ['p.receipt','ABCD1234-5678-4ABC-8DEF-0123456789AB'],
  ['p.receipt','abcd1234-5678-3abc-8def-0123456789ab'],
  ['p.receipt','abcd1234-5678-4abc-7def-0123456789ab'],
  ['p.receipt','abcd1234-5678-4abc-8def-0123456789a'],
  ['p.snapshot','C'.repeat(64)],['p.snapshot','c'.repeat(63)],
  ['p.snapshot','c'.repeat(65)],['p.snapshot','g'.repeat(64)],
  ['p.candidate',null],['p.candidate.criteria',null],
  ['p.candidate.criteria.1.code','TA'],['p.candidate.criteria.0.code','ta'],
  ['p.candidate.band',6.5],['p.candidate.band','6']
]){
  check(path+' = '+String(value),(s,p)=>{
    const keys=path.split('.'),key=keys.pop();
    keys.reduce((o,k)=>o[k],{s,p})[key]=value;
  });
}
check('non-owner',s=>delete s.reviewAccess);
check('no review metadata',s=>delete s.writingReview);
check('missing snapshot',(s,p)=>delete p.snapshot);
check('legacy exam on both sides',(s,p)=>s.reviewAccess.examId=p.examId='legacy');
check('wrong family on both sides',(s,p)=>s.reviewAccess.examId=p.examId='mock-test-k67-x');
check('empty student on both sides',(s,p)=>s.studentId=p.studentId='');
check('matching malformed image',(s,p)=>s.reviewAccess.imageSha=p.imageSha='bad');
check('reordered rows',(s,p)=>p.candidate.criteria.reverse());
check('missing row',(s,p)=>p.candidate.criteria.pop());
check('extra row',(s,p)=>p.candidate.criteria.push({...p.candidate.criteria[0]}));
check('wrong rounding',(s,p)=>p.candidate.criteria[0].band=5.5);
for(const x of [-0.5,9.5,6.25,'6',null,NaN,Infinity]){
  check('criterion '+String(x),(s,p)=>{
    p.candidate.criteria[0].band=x;
    p.candidate.band=Math.floor((18+Number(x))/2)/2;
  });
  check('overall '+String(x),(s,p)=>p.candidate.band=x);
}
check('blank feedback',(s,p)=>p.candidate.criteria[0].feedback='  ');
check('empty feedback',(s,p)=>p.candidate.criteria[0].feedback='');
test('null state',()=>assert.equal(matches(null,fixture().p),false));
test('null preview',()=>assert.equal(matches(fixture().s,null),false));
check('no sections',s=>delete s.sections);
check('no writing',s=>delete s.sections.writing);
check('no result',s=>delete s.sections.writing.result);
check('no answers',s=>delete s.sections.writing.answers);
check('null essay',s=>s.sections.writing.answers.essay=null);
for(const x of ['xmock-test-k56-x','mock-test-k56-x!'])
  check(x,(s,p)=>s.reviewAccess.examId=p.examId=x);
check('receipt prefix',(s,p)=>p.receipt='0'+p.receipt);
check('receipt suffix',(s,p)=>p.receipt+='0');
check('three rows with matching aggregate',(s,p)=>{
  p.candidate.criteria.pop();
  p.candidate.band=4.5;
});
check('null row',(s,p)=>p.candidate.criteria[2]=null);
check('all below six',(s,p)=>{
  p.candidate.band=5.5;
  p.candidate.criteria.forEach(r=>r.band=5.5);
});
check('only last reaches six',(s,p)=>{
  p.candidate.band=5.5;
  p.candidate.criteria.forEach((r,i)=>r.band=i===3?6:5.5);
},true);
