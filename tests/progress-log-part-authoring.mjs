import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {changeQuestionKind} from '../progress-log/authoring-answers.js';
import {checkedImport,selectionSummary,removeOptionWarning} from '../progress-log/selection-authoring.js';
import {insertBlank,removeBlank,PART_TYPES,selectedLimit,missingSkills} from '../progress-log/authoring-parts.js';
test('R25: bôi chọn đúng chuỗi trùng, Unicode; thêm/bỏ ô giữ ID, đáp án và nguyên văn xung quanh',()=>{
  const id=randomUUID(),item={itemVersionId:id,prompt:'Thủy thích đọc và Thủy thích viết.',layoutType:'plain_prompt',interactionType:'short_text',interactionConfig:{},skillCodes:['reading']},key={items:{}};
  const start=item.prompt.lastIndexOf('Thủy');
  const first=insertBlank(item,key,{start,end:start+4});
  assert.deepEqual(item.interactionConfig.sentenceLines[0].parts,['Thủy thích đọc và ',' thích viết.']);
  assert.deepEqual(key.items[id].acceptedBySlot,[['Thủy']]);
  key.items[id].acceptedBySlot[0].push('Thuỷ');
  const second=insertBlank(item,key,{start:0,end:4,lineIndex:0,partIndex:0});
  assert.deepEqual(item.interactionConfig.blankIds,[second,first]);
  assert.deepEqual(key.items[id].acceptedBySlot,[['Thủy'],['Thủy','Thuỷ']]);
  removeBlank(item,key,{lineIndex:0,partIndex:0});
  assert.deepEqual(item.interactionConfig.blankIds,[first]);assert.deepEqual(key.items[id].acceptedBySlot,[['Thủy','Thuỷ']]);
  removeBlank(item,key,{lineIndex:0,partIndex:0});assert.equal(item.prompt,'Thủy thích đọc và Thủy thích viết.');
  assert.equal(item.layoutType,'plain_prompt');assert.equal(key.items[id],undefined);
});
test('R19/R21/R24: danh mục bốn/sáu dạng, Chung chủ động và phân biệt trần bài có chấm với khảo sát',()=>{
  assert.equal(PART_TYPES.exercise.length,4);assert.equal(PART_TYPES.survey.length,6);
  const item={position:1,skillCodes:[],layoutType:'multiple_choice_cards',interactionConfig:{}};
  assert.deepEqual(missingSkills({blocks:[{items:[item]}]}),[1]);item.skillCodes=['general'];
  assert.deepEqual(missingSkills({blocks:[{items:[item]}]}),[]);
  selectedLimit(item,{expectedOptionIds:['A','B','C']},'exercise');assert.equal(item.interactionConfig.maxSelections,3);
  selectedLimit(item,null,'survey');assert.equal(item.interactionConfig.maxSelections,3);
  item.interactionConfig={};selectedLimit(item,null,'survey');assert.equal('maxSelections'in item.interactionConfig,false);
});

test('Đổi chế độ và thứ tự giữ mã đứng riêng và khôi phục trần riêng của khảo sát',()=>{
 const id=randomUUID(),key={items:{}};
 const item={itemVersionId:id,kind:'survey',layoutType:'multiple_choice_cards',prompt:'Chọn tối đa 2',graderType:'none',maxScore:0,
  interactionConfig:{maxSelections:2,exclusiveOptionId:'z'},options:['x','y','z'].map(id=>({id,label:'Mục '+id}))};
 assert.equal(selectionSummary(item),'Khảo sát · tối đa 2 · C đứng riêng · không chấm');
 assert.ok(removeOptionWarning(item,item.options[2]));
 changeQuestionKind(item,key,'exercise','multi');
 assert.equal(item.interactionConfig.maxSelections,1);assert.equal(key.items[id],undefined);
 key.items[id]={graderType:'exact_option_set',expectedOptionIds:['x']};
 changeQuestionKind(item,key,'survey','multi');
 assert.equal(item.interactionConfig.maxSelections,2);assert.equal(item.maxScore,0);assert.equal(key.items[id],undefined);
 item.options.reverse();assert.equal(item.interactionConfig.exclusiveOptionId,'z');
 assert.match(selectionSummary(item),/A đứng riêng/u);
 changeQuestionKind(item,key,'exercise','multi');assert.equal(key.items[id],undefined);
 changeQuestionKind(item,key,'survey','multi');assert.equal(item.interactionConfig.maxSelections,2);
 delete item.interactionConfig.maxSelections;
 changeQuestionKind(item,key,'exercise','multi');changeQuestionKind(item,key,'survey','multi');
 assert.ok(!('maxSelections' in item.interactionConfig));
});
test('Ghép đúng phần, không đổi khóa cũ, không ghép lặp hay nhầm thao tác',()=>{
 const a=randomUUID(),b=randomUUID(),id=randomUUID(),operationId=randomUUID();
 const draft={revision:4,definition:{blocks:[{blockId:a,items:[]},{blockId:b,items:[{itemVersionId:id,position:1}]}]},
  gradingKey:{items:{[id]:{expectedOptionId:'A'}},explanations:{[id]:'Giữ nội dung cũ'}}};
 const preview={baseRevision:4,requestId:operationId,targetBlockId:a,payload:structuredClone(draft),rows:[{}]};
 preview.payload.definition.blocks[1].items[0].position=2;
 const simple={itemVersionId:randomUUID(),position:1,kind:'survey'};
 preview.payload.definition.blocks[0].items.push(simple);
 const merged=()=>checkedImport(draft,preview,{targetId:a,operationId});
 assert.equal(merged().added.length,1);assert.deepEqual(merged().next.definition.blocks[0].items[0].skillCodes,['general']);
 assert.throws(()=>checkedImport(draft,preview,{targetId:b,operationId}));
 assert.throws(()=>checkedImport(draft,preview,{targetId:a,operationId:randomUUID()}));
 preview.payload.gradingKey.items[id].expectedOptionId='B';assert.throws(merged);
 preview.payload.gradingKey.items[id].expectedOptionId='A';preview.payload.definition.blocks[0].items.push(simple);
 assert.throws(merged);assert.equal(draft.definition.blocks[0].items.length,0);
});
