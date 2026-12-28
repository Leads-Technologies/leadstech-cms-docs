import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import Ajv from 'ajv';
import {strFromU8,unzipSync} from 'fflate';
import {routeMessage} from '../../src/lab/router';
import {measure,type Case} from '../../examples/cms-ai-agent/packages/learning/evaluation.ts';
import {example,parseInstruction,validateRows} from '../../src/lab/workflow';
import {Page,Receipt,demoPage} from '../../examples/cms-ai-agent/packages/contracts/page.ts';
import {Decision,Message,view} from '../../examples/cms-ai-agent/packages/contracts/task.ts';
import {conversation} from '../../examples/cms-ai-agent/apps/ai-agent-service/conversation.ts';
import preview from '../../static/samples/preview.schema.json';

const doc=(id:string)=>readFileSync('docs/'+id+'.mdx','utf8');
const json=(id:string)=>Array.from(doc(id).matchAll(/^```json\n([\s\S]+?)\n```/gm),m=>JSON.parse(m[1]));
const access={canRead:()=>true,canCreate:()=>true};
const unified='case-studies/unified-cms-ai-assistant';
const bulk='case-studies/cms-mcp-bulk-page-creation';
const owner={tenant:'demo',actor:'editor',site:'training'};

test('意圖驗收表逐句重播，評分的分母與整合包題庫同步',async()=>{
  const cases:Case[]=JSON.parse(readFileSync('examples/cms-ai-agent/fixtures/intents.json','utf8'));
  const five=cases.filter(c=>c.suite==='assistant');
  const acceptance=doc(unified);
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
  const subset=(await measure(five)).summary;
  for(const metric of ['modelIntent','effectiveIntent','complete','sourceAndText','actionData','abstention'] as const) {
    const line=acceptance.split('\n').find(s=>s.startsWith('| `'+metric+'` |'));
    assert(line && line.includes('| '+subset[metric]+' | '+summary[metric]+' |'),metric);
    for(const group of [summary,subset]) {
      const score=group[metric];
      if(score==='N/A') continue;
      assert.equal(score.split('/')[0],score.split('/')[1],metric+' 離線回歸失敗');
    }
  }
});

test('入口的 JSON 和分類、一次補答逐欄一致，批准只能提交兩欄',async()=>{
  const [request,answer,incomplete,followUp,decision]=json(unified);
  assert.deepEqual(Message.parse(request),request);
  assert.deepEqual(await routeMessage(request.message,undefined,access),answer);
  assert.deepEqual(await routeMessage('Create an English About Us page.',undefined,access),incomplete);
  assert.deepEqual(Message.parse(followUp),followUp);
  const session=conversation();
  const q=session.begin(owner,incomplete.rows);
  const who={...owner,canRead:true,canCreate:true,canApprove:true,locales:['en']};
  assert(q);
  assert.deepEqual(session.complete(q.questionId,who,followUp.message)?.rows,[{line:1,...demoPage}]);
  assert.equal(session.complete(q.questionId,who,followUp.message),undefined);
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

test('單頁函式、CMS 回執與 MCP 預覽共用合約',()=>{
  const [proposal,result]=json('case-studies/cms-page-creation-agent');
  const [plan]=json(bulk);
  assert.equal(plan.items[0].tool,'create_page');
  assert.deepEqual(Page.parse(proposal),demoPage);
  assert.deepEqual(proposal,plan.items[0].arguments);
  assert.equal(result.status,'succeeded');
  assert.deepEqual(Receipt.parse(result.receipt),{pageId:'pg-1001',title:demoPage.title,language:demoPage.language,status:'draft'});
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
    assert(doc(bulk).includes('| '+row.line+' | '+row.title+' | '+row.language+' |'));
  }
  const plan=view({id:'T1',version:1,expiresAt:1,status:'awaiting_approval',owner,results:[],
    items:rows.map(({line,...page})=>({line,itemKey:'private-'+line,page:Page.parse(page)}))});
  assert.equal(plan.remaining,10);
  assert.equal(plan.items.length,10);
  assert(!JSON.stringify(plan).includes('private-'));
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

test('代管索引、兩種檢索及整合服務使用相同的五個範圍欄位',()=>{
  const scope={tenant:'demo',site:'training',audience:'editor',revision:'v3',language:'zh-HK'};
  const source=(file:string)=>readFileSync('examples/'+file+'.ts','utf8').replace(/\s/g,'');
  for(const [key,value] of Object.entries(scope)) {
    for(const file of ['openai-practice/index-guide','openai-practice/retrieve','cms-ai-agent/apps/ai-agent-service/openai']) {
      assert(source(file).includes(key+":'"+value+"'"),file+' '+key);
    }
    assert(source('openai-practice/retrieve').includes(key+':field'));
    assert(source('openai-practice/answer').includes("key:'"+key+"',value:'"+value+"'"));
    assert(doc(unified).includes(key));
  }
});
