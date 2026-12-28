import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import Ajv from 'ajv';
import {strFromU8,unzipSync} from 'fflate';
import {routeMessage} from '../../src/lab/router';
import {measure,type Case} from '../../examples/cms-ai-agent/packages/learning/evaluation.ts';
import {example,parseInstruction,validateRows} from '../../src/lab/workflow';
import {Page,Receipt,demoPage} from '../../examples/cms-ai-agent/packages/contracts/page.ts';
import {Decision} from '../../examples/cms-ai-agent/packages/contracts/task.ts';
import preview from '../../static/samples/preview.schema.json';

const doc=(id:string)=>readFileSync('docs/'+id+'.mdx','utf8');
const json=(id:string)=>Array.from(doc(id).matchAll(/^```json\n([\s\S]+?)\n```/gm),m=>JSON.parse(m[1]));
const access={canRead:()=>true,canCreate:()=>true};

test('意圖驗收表逐句重播，評分的分母與整合包題庫同步',async()=>{
  const cases:Case[]=JSON.parse(readFileSync('examples/cms-ai-agent/fixtures/intents.json','utf8'));
  const five=cases.filter(c=>c.suite==='assistant');
  const acceptance=doc('workflow/unified-entry');
  const lesson=doc('testing/agent-evaluation');
  assert.equal(five.length,5);
  let previous=-1;
  for(const item of five) {
    const line=acceptance.split('\n').find(s=>s.startsWith('| '+item.message+' |'));
    assert(line && line.includes(item.intent+' / '+item.status),item.message);
    const position=acceptance.indexOf(line);
    assert(position>previous,'驗收表順序與 --suite=assistant 必須一致');
    previous=position;
  }
  const {summary}=await measure(cases);
  const n=(score:string)=>score.split('/')[1];
  assert(lesson.includes('有標註答案的 '+n(summary.sourceAndText)+' 題'));
  assert(lesson.includes('文件不足的 '+n(summary.abstention)+' 題'));
  assert(lesson.includes('有建頁資料標註的 '+n(summary.actionData)+' 題'));
  assert(lesson.includes('中的 '+summary.cases+' 則訊息'));
  for(const group of [summary,(await measure(five)).summary]) {
    for(const metric of ['complete','sourceAndText','actionData','abstention'] as const) {
      const score=group[metric];
      if(score==='N/A') continue;
      assert(lesson.includes(score),metric+' 實際為 '+score);
      assert.equal(score.split('/')[0],n(score),metric+' 離線回歸失敗');
    }
  }
});

test('入口與服務文章的 JSON 和實際分類結果逐欄一致，批准只能提交兩欄',async()=>{
  const [request,answer,decision]=json('workflow/unified-entry');
  assert.deepEqual(await routeMessage(request.message,undefined,access),answer);
  assert.deepEqual(await routeMessage('請建立 About Us 頁面',undefined,access),json('architecture/ai-agent-service')[0]);
  assert.deepEqual(Decision.parse(decision),decision);
  assert(!Decision.safeParse({...decision,items:[]}).success);
  assert(!Decision.safeParse({...decision,version:0}).success);
  assert(!Decision.safeParse({...decision,actor:'editor-1'}).success);
  assert(!Decision.safeParse({...decision,approved:true}).success);
  assert.equal((await routeMessage(example,undefined,access)).status,'ready');
});

test('教材的典型查詢、能力詢問及明確不支援命令不會走向建頁',async()=>{
  const cases=[
    ['如何建立 About Us 頁面？','knowledge','answered'],
    ['如何建立一個 About Us 頁面？','knowledge','answered'],
    ['如何為頁面新增英文版？','knowledge','answered'],
    ['如何設定多語言頁面？','knowledge','answered'],
    ['如何設定用戶權限？','knowledge','answered'],
    ['可以上傳甚麼圖片？','knowledge','answered'],
    ['如何管理 Media Library？','knowledge','answered'],
    ['如何在 Media Library 上傳圖片？','knowledge','answered'],
    ['英文頁會自動發佈嗎？','knowledge','insufficient'],
    ['上傳圖片的容量上限是多少？','knowledge','insufficient'],
    ['可以建立英文頁嗎？','clarify','stopped'],
    ['建立並即時上架','unsupported','stopped'],
    ['請發佈所有草稿','unsupported','stopped'],
    ['先告訴我如何建立頁面，再替我建立一頁。','clarify','stopped'],
    ['只產生產品頁文案','unsupported','stopped'],
  ];
  for(const [q,intent,status] of cases) {
    const route=await routeMessage(q,undefined,access);
    assert.deepEqual([route.intent,route.status],[intent,status],q);
    assert(!('rows' in route));
  }
});

test('MCP 參數、CMS 回執和跨章示例未偷偷改寫三個欄位',()=>{
  const [tool]=json('mcp/what-is-mcp');
  const [backend]=json('architecture/cms-backend');
  const [preview]=json('workflow/bulk-page-creation');
  assert.equal(tool.name,'create_page');
  assert.deepEqual(Page.parse(tool.arguments),demoPage);
  assert.deepEqual(tool.arguments,preview.items[0].arguments);
  assert.deepEqual(Receipt.parse(backend),{pageId:'pg-1001',title:demoPage.title,language:demoPage.language,status:'draft'});
  const raw=doc('architecture/cms-backend').match(/Idempotency-Key:[^\n]+\n\n([^\n]+)/)?.[1];
  assert(raw);
  assert.deepEqual(JSON.parse(raw),demoPage);
});

test('工作坊 Excel、任務計劃及批量教學逐一對照原始行號與標題',()=>{
  const workbook=readFileSync('static/outputs/cms-agent-lab/products.xlsx');
  const xml=strFromU8(unzipSync(workbook)['xl/worksheets/sheet1.xml']);
  const rows=Array.from(xml.matchAll(/<x:row r="(\d+)"[^>]*>([\s\S]*?)<\/x:row>/g),m=>{
    const [title,language,content]=Array.from(m[2].matchAll(/<x:v>([^<]*)<\/x:v>/g),cell=>cell[1]);
    return {line:Number(m[1]),title,language,content};
  }).slice(1);
  assert.equal(rows.length,10);
  assert.deepEqual(validateRows(rows),[]);
  for(const row of rows) {
    assert(doc('workflow/bulk-page-creation').includes('| '+row.line+' | '+row.title+' | '+row.language+' |'));
  }
  const plan=json('workflow/task-planning')[0];
  for(const item of plan.items) {
    const {line,...page}=rows[item.line-2];
    assert.equal(line,item.line);
    assert.deepEqual(item.arguments,page);
  }
});

test('JSON Schema、Zod 和瀏覽器對非基本平面字元採用相同長度上限',()=>{
  const [row]=parseInstruction(example);
  const title='🌱'.repeat(51);
  const args={...demoPage,title};
  const valid=new Ajv().compile(preview);
  assert.equal(Array.from(title).length,51);
  assert.equal(title.length,102);
  assert(valid({version:1,site:'training',items:[{line:1,tool:'create_page',arguments:args}]}));
  for (const [field,limit] of [['title',100],['content',5000]] as const) {
    for (const n of [51,limit,limit+1]) {
      const page={...demoPage,[field]:'🌱'.repeat(n)};
      const good=n<=limit;
      assert.equal(valid({version:1,site:'training',items:[{line:1,tool:'create_page',arguments:page}]}),good);
      assert.equal(Page.safeParse(page).success,good);
      assert.equal(validateRows([{...row,...page}]).length===0,good);
    }
  }
});

test('代管索引、兩種檢索以及操作練習使用同一組五個範圍欄位',()=>{
  const [meta]=json('rag/document-processing');
  for(const key of ['tenant','site','audience','revision','language']) {
    assert(meta[key]);
    assert(doc('rag/vector-database').includes(key+":'"+meta[key]+"'"));
    assert(doc('rag/retrieval-and-search').includes(key+': field'));
    assert(doc('rag/rag-workflow').includes("key:'"+key+"', value:'"+meta[key]+"'"));
  }
  assert(readFileSync('static/samples/editor-guide.md','utf8').includes(meta.text));
});
