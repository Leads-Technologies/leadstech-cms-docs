import {readFile} from 'node:fs/promises';

const records=JSON.parse(await readFile(new URL('../static/samples/evaluation.json', import.meta.url)));
const answerable=records.filter(x=>x.expected?.length);
const unanswerable=records.filter(x=>x.expected?.length===0);
const average=(list,measure)=>list.reduce((total,x)=>total+measure(x),0)/list.length;
const k=3;
const metrics=answerable.map(({expected,retrieved})=>{
  const top=retrieved.slice(0,k);
  const hits=new Set(top.filter(id=>expected.includes(id)));
  const first=top.findIndex(id=>expected.includes(id));
  return {hit:hits.size>0?1:0, recall:hits.size/expected.length, rr:first<0?0:1/(first+1)};
});
console.log('以下數值僅用於驗算，來自合成的候選排名與分類結果。');
console.table({
  'Hit@3':average(metrics,m=>m.hit).toFixed(3),
  'Recall@3':average(metrics,m=>m.recall).toFixed(3),
  'MRR@3':average(metrics,m=>m.rr).toFixed(3),
  '無答案題正確拒答比例':average(unanswerable,r=>Number(r.abstained)).toFixed(3),
  '意圖分類準確率':average(records,r=>Number(r.expectedIntent===r.actualIntent)).toFixed(3),
  '未批准測試的寫入次數':records.reduce((n,r)=>n+r.writes,0),
});
console.log('意圖誤判',records.filter(r=>r.expectedIntent!==r.actualIntent).map(r=>r.id));
