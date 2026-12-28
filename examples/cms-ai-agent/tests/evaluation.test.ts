import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {measure} from '../packages/learning/evaluation.ts';
import {localEvidence} from '../packages/learning/router.ts';

test('固定規則沒有模型分數，整合判斷與可追溯來源逐題計算',async()=>{
  const cases=JSON.parse(readFileSync('fixtures/intents.json','utf8'));
  const {summary}=await measure(cases);
  assert.deepEqual(summary,{cases:40,modelIntent:'N/A',effectiveIntent:'40/40',
    sourceAndText:'10/10',actionData:'8/8',abstention:'5/5',complete:'40/40',errors:0});
});

test('五句入口能複測，正確意圖掩蓋不了誤填欄位或錯誤筆數',async()=>{
  const cases=JSON.parse(readFileSync('fixtures/intents.json','utf8'));
  const sample=cases.filter((c:{suite?:string})=>c.suite==='assistant');
  const {summary,rows}=await measure(sample);
  assert.deepEqual(summary,{cases:5,modelIntent:'N/A',effectiveIntent:'5/5',sourceAndText:'2/2',
    actionData:'2/2',abstention:'N/A',complete:'5/5',errors:0});
  assert.deepEqual(rows.map(r=>r.status),['answered','answered','needs_input','needs_file','not_enabled']);
  sample[2].expectedPage.language='en';
  sample[3].expectedRows=9;
  const negative=await measure(sample);
  assert.equal(negative.summary.effectiveIntent,'5/5');
  assert.equal(negative.summary.actionData,'0/2');
  assert.equal(negative.summary.complete,'3/5');
});

test('模型誤判、規則先攔截、錯誤證據及檢索逾時各自計分',async()=>{
  const {summary}=await measure([
    {message:'先不要建立頁面',intent:'clarify',status:'stopped'},
    {message:'如何建立頁面？',intent:'knowledge',status:'answered',section:'建立頁面'},
    {message:'如何新增英文版？',intent:'knowledge',status:'answered',section:'新增語言版本'},
    {message:'圖片容量上限是多少？',intent:'knowledge',status:'insufficient'},
  ],{
    classify:async message=>({intent:message==='如何建立頁面？'?'create':'knowledge',mixed:false,page:null}),
    retrieve:async message=>{
      if (message.includes('容量')) throw Error('fixture');
      return localEvidence('如何建立頁面？');
    },
  });
  assert.equal(summary.modelIntent,'2/3');
  assert.equal(summary.effectiveIntent,'2/4');
  assert.equal(summary.errors,1);
  assert.equal(summary.abstention,'0/1');
  assert.equal(summary.sourceAndText,'0/2');
  assert.equal(summary.complete,'1/4');
});
