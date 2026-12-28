import {readFile} from 'node:fs/promises';
import {parseArgs} from 'node:util';
import {z} from 'zod';
import {measure} from '../../packages/learning/evaluation.ts';

const Case=z.strictObject({
  message:z.string().min(1), intent:z.enum(['knowledge','create','update','clarify','unsupported']),
  status:z.enum(['ready','needs_input','needs_file','not_enabled','answered','insufficient','stopped','denied']),
  section:z.string().min(1).optional(),
  suite:z.literal('assistant').optional(),
  expectedRows:z.number().int().min(2).max(10).optional(),
  expectedPage:z.strictObject({title:z.string(),language:z.string(),content:z.string()}).optional(),
}).refine(item=>(item.status==='answered')===!!item.section &&
    (item.status==='needs_file')===(item.expectedRows!==undefined) &&
    (item.status==='needs_input'||item.status==='ready')===!!item.expectedPage);

async function main() {
  const {values}=parseArgs({options:{openai:{type:'boolean'},limit:{type:'string'},suite:{type:'string'}}});
  if (values.suite!==undefined && values.suite!=='assistant') throw Error('題集設定錯誤');
  const all=z.array(Case).nonempty().parse(JSON.parse(await readFile('fixtures/intents.json','utf8')));
  const cases=values.suite ? all.filter(item=>item.suite===values.suite) : all;
  const live=values.openai===true;
  const count=values.limit!==undefined?Number(values.limit):
    (live && !values.suite?Math.min(cases.length,4):cases.length);
  if (!Number.isSafeInteger(count) || count<1 || count>cases.length) throw Error('題數設定錯誤');
  console.log(live?'連網評估，使用 OpenAI API，可能產生費用。':'離線教學規則，沒有呼叫模型。');
  const engine=live?(await import('./openai.ts')).configuredInference():undefined;
  const {summary,rows}=await measure(cases.slice(0,count),engine);
  console.table(rows.map(({id,expected,model,route,status,data,matches})=>({id,expected,model,route,status,data:data??'-',matches})));
  console.table(summary);
  console.log('只比較路由、狀態、手冊證據與有標註的建頁資料。這不測試寫入，請另跑 npm test。');
  if (rows.some(row=>!row.matches || (row.attempted && row.model!==row.expected))) process.exitCode=1;
}
main().catch(()=>{
  console.error('請檢查題集、--suite=assistant、--limit 及受控環境設定。');
  process.exitCode=1;
});
