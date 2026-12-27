import test from 'node:test';
import assert from 'node:assert/strict';
import {hasAnswerContent} from '../listening-homework/answer-content.mjs';
import {encodeAnswer} from '../listening-homework/answer-codec.mjs';
test('Placeholder-only plain and composite answers do not count as completed',()=>{
 for(const raw of ['', ' ','…','—','\u200b','\u2060',' - — … ','N/A','Lựa chọn: \nDẫn chứng: \u200b','(a) —\n(b) …\n(c) \u200b'])assert.equal(hasAnswerContent(raw),false,JSON.stringify(raw));
 for(const id of ['S8','S17','S19'])assert.equal(hasAnswerContent(encodeAnswer(id,{[id+'quote']:'\u200b'})),false);
 assert.equal(hasAnswerContent(encodeAnswer('S4',{S4a:'—',S4b:'…',S4c:'\u200b'})),false);
});
test('Meaningful choice, partial evidence and words with formatting characters still count',()=>{
 for(const raw of ['Không','1','A','mot tac gia','social\u200b context','Lựa chọn: Có\nDẫn chứng: ','Lựa chọn: \nDẫn chứng: meaningful evidence','(a) meaningful\n(b) \n(c) '])assert.equal(hasAnswerContent(raw),true,JSON.stringify(raw));
});

test('Horton Castle counts one S10 only when either part contains an answer',()=>{
 const values=['',' ','...','—','…','___','N/A','na','\u200b','.\r\n…','\u2060'];
 for(const a of values)for(const b of values){
  const raw='(a) '+a+'\n(b) '+b;
  assert.equal(hasAnswerContent(raw),false,JSON.stringify(raw));
 }
 for(const raw of ['(a) word\n(b) ...','(a) —\r\n(b) 1','(a) an\nexample\n(b) ','legacy answer','(a) ...\n(b) …\n(c) C'])assert.equal(hasAnswerContent(raw),true,raw);
 for(const raw of ['(a) …\r\n(b) —','Lựa chọn: \n\nDẫn chứng: …','(a) …\n(b) —\n(c) ...'])assert.equal(hasAnswerContent(raw),false,raw);
});
test('Legacy prefixes are text, bare labels and placeholders are not',()=>{
 for(const s of ['prefix (a) ...\n(b) ...','prefix Lựa chọn: ...\nDẫn chứng: ...'])assert.equal(hasAnswerContent(s),true);
 for(const s of ['(a)...\n(b)...','Lựa chọn:...\nDẫn chứng:...','Lựa chọn: ...\nDẫn chứng: ... — ...'])assert.equal(hasAnswerContent(s),false);
});
