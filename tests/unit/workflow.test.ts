import test from 'node:test';
import assert from 'node:assert/strict';
import {example, parseInstruction, validateRows, checkReceipt, simulate, report} from '../../src/lab/workflow';

const [page] = parseInstruction(example);
const batch=Array.from({length:10},(_,i)=>({...page,line:i+2,title:'Product '+(i+1)}));

test('指令只擷取使用者明示的值',()=>{
  assert.deepEqual(page,{line:1,title:'About Us',language:'en',content:'Meet our team.'});
  const partial=parseInstruction('請幫我建立一個 About Us 頁面。');
  assert.equal(partial[0].title,'About Us');
  assert.equal(validateRows(partial).length,2);
  assert.throws(()=>parseInstruction('如何建立 About Us 頁面？'));
  assert.throws(()=>parseInstruction('刪除產品'));
  assert.throws(()=>parseInstruction('建立 10 個產品頁面'),/請列明/);
  assert.throws(()=>parseInstruction('新增十個產品頁面'),/請列明/);
  assert.equal(parseInstruction('建立一個頁面。')[0].title,'');
  assert.equal(parseInstruction('\n\n'+example)[0].line,3);
  assert.throws(()=>parseInstruction(Array(11).fill(example).join('\n')));
});
test('批次數量、標題、內容與語言驗證',()=>{
  assert.deepEqual(validateRows(batch),[]);
  assert.equal(validateRows([]).length,1);
  assert.equal(validateRows([page],['en:about us']).length,1);
  assert.equal(validateRows([page],['zh-HK:about us']).length,0);
  assert.equal(report([]).status,'pending');
  assert.equal(validateRows([...batch,page]).length,1);
  assert.equal(validateRows([page,{...page,title:' ABOUT us '}]).length,1);
  assert.deepEqual(validateRows([page,{...page,language:'zh-HK'}]),[]);
  assert.equal(validateRows([{...page,language:'fr',content:' ',title:''}]).length,3);
});
test('每筆收到有效 ID 才能累計成功',()=>{
  assert.equal(checkReceipt(page,{status:'draft',pageId:'x'}).status,'unknown');
  const rows=batch.map((row,i)=>simulate(row,i,batch.length,1,'normal'));
  assert.equal(report(rows).succeeded,10);
  assert.equal(new Set(rows.map(r=>r.status==='succeeded' && r.pageId)).size,10);
});
test('第四筆衝突對應 Excel 第五行，第八筆逾時對應第九行',()=>{
  const handle=(mode:'conflict'|'timeout')=>report(batch.map((row,i)=>simulate(row,i,batch.length,1,mode)));
  const conflict=handle('conflict');
  assert.equal(conflict.status,'partial');
  assert.equal(conflict.failed,1);
  assert.equal(conflict.results[3].line,5);
  assert.equal(conflict.results[3].status,'failed');
  const timeout=handle('timeout');
  assert.equal(timeout.unknown,1);
  assert.equal(timeout.failed,0);
  assert.equal(timeout.results[7].line,9);
  assert.equal(timeout.results[7].status,'unknown');
  assert.equal(timeout.status,'needs_reconciliation');
});
