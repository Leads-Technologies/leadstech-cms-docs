import test from 'node:test';
import assert from 'node:assert/strict';
import OpenAI from 'openai';
import {inference} from '../apps/ai-agent-service/openai.ts';
import {routeMessage,attachmentMessage,type Candidate} from '../packages/learning/router.ts';
import {sections} from '../packages/learning/knowledge.ts';
import {example} from '../packages/learning/workflow.ts';
import {startLab} from '../apps/ai-agent-service/http.ts';

const config={model:'fixture',storeId:'vs_demo',fileId:'file-guide'};
const attributes={tenant:'demo',site:'training',language:'zh-HK',audience:'editor',revision:'v3'};
const knowledge:Candidate={intent:'knowledge',mixed:false,page:null};
const allow={canRead:()=>true,canCreate:()=>true};
function stub(candidate:Candidate,scenario='normal') {
  const requests:string[]=[];
  const api=new OpenAI({apiKey:'synthetic',maxRetries:0,baseURL:'http://127.0.0.1:1/v1',fetch:async(input,init)=>{
    const req=new Request(input,init);
    const body=await req.json();
    requests.push(JSON.stringify(body));
    if (req.url.endsWith('/vector_stores/vs_demo/search')) {
      assert.equal(body.filters.type,'and');
      assert.deepEqual(Object.fromEntries(body.filters.filters.map((f:{key:string;value:string})=>[f.key,f.value])),attributes);
      return Response.json({data:[{
        file_id:scenario==='wrong-file'?'unauthorised':config.fileId,
        attributes:scenario==='wrong-site'?{...attributes,site:'other'}:attributes,
        content:[{type:'text',text:scenario==='unknown'?'不屬於任何完整段落':sections[1].text}],
      }],has_more:false});
    }
    assert(req.url.endsWith('/responses'));
    assert.equal(body.store,false);
    assert(!body.tools?.length);
    assert.equal(body.text.format.type,'json_schema');
    const output=body.text.format.name==='supporting_passage'
      ? {source:scenario==='wrong-reference'?'S99':'S1'}:candidate;
    return Response.json({id:'resp_1',object:'response',status:'completed',created_at:1,model:'fixture',
      output:[{id:'msg_1',type:'message',status:'completed',role:'assistant',
        content:[{type:'output_text',text:JSON.stringify(output),annotations:[]}]}],
      usage:{input_tokens:1,output_tokens:1,total_tokens:2},
    });
  }});
  return {requests,inference:inference(api,config)};
}
test('真實 Agents SDK 分流、Vector Store 檢索及 Responses API 選段，攔截全部網路請求',async()=>{
  const agent=stub(knowledge);
  const route=await routeMessage('如何加入英文版？',undefined,{...allow,...agent});
  assert.equal(route.status,'answered');assert.equal(route.message,sections[1].text);
  assert.equal(agent.requests.length,3);
  const hidden=stub(knowledge);
  const denied=await routeMessage('如何建立頁面？',undefined,{...allow,...hidden,canRead:()=>false});
  assert.equal(denied.status,'insufficient');assert.equal(hidden.requests.length,1);
});

test('同一 HTTP 入口由 Agents SDK 接到手冊證據及實際 MCP，只有批准才觸發寫入',async t=>{
  const candidate:Candidate={...knowledge};
  const agent=stub(candidate);
  const lab=await startLab({
    authenticate:token=>token==='training-user'?{tenant:'demo',site:'training',actor:'test-editor',
      canRead:true,canCreate:true,canApprove:true,locales:['zh-HK','en']}:undefined,
    inference:agent.inference,
  });
  t.after(()=>lab.close());
  const request=async(path:string,body?:object,status=200)=>{
    const res=await fetch(lab.origin+path,{method:body?'POST':'GET',
      headers:{Authorization:'Bearer training-user','Content-Type':'application/json'},
      body:body?JSON.stringify(body):undefined});
    assert.equal(res.status,status);
    return res.json();
  };
  const messages='/agent/messages';
  const answer=await request(messages,{message:'如何建立多語言頁面？'});
  assert.equal(answer.source,'編輯指南 v3 ／ 新增語言版本');
  assert.equal(answer.message,sections[1].text);
  assert.equal(agent.requests.length,3);
  // This free-form message cannot be parsed by the fixed-format teaching
  // parser. Only the SDK response fixture supplies the three candidate fields.
  const message='我要新增頁面 About Us，en，正文是 Meet our team.';
  assert.equal((await routeMessage(message,undefined,allow)).status,'stopped');
  candidate.intent='create';
  candidate.page={title:'About Us',language:'en',content:'Meet our team.'};
  const preview=await request(messages,{message});
  assert.equal(preview.status,'awaiting_approval');
  assert.deepEqual(preview.items,[{line:1,tool:'create_page',arguments:candidate.page}]);
  assert.equal(agent.requests.length,4);
  assert.deepEqual(lab.counters(),{tools:0,commits:0,cmsRequests:0,tasks:1});
  const task='/agent/tasks/'+preview.taskId;
  await request(task+'/decision',{decision:'approve',version:preview.version},202);
  await lab.drain();
  const result=await request(task);
  assert.equal(result.status,'succeeded');
  assert.deepEqual(result.results,[{line:1,status:'succeeded',pageId:'pg-1001'}]);
  assert.deepEqual(lab.counters(),{tools:1,commits:1,cmsRequests:1,tasks:1});
  assert.equal(agent.requests.length,4);
  assert(!/training-user|Bearer |pg-1001|itemKey/.test(agent.requests.join('')));
});
test('File ID 或站點不符時，禁止把片段傳給下一輪模型',async()=>{
  for(const scenario of ['wrong-file','wrong-site']) {
    const agent=stub(knowledge,scenario);
    await assert.rejects(agent.inference.retrieve('如何新增英文版？',()=>true),/授權/);
    assert.equal(agent.requests.length,1);
  }
  for(const scenario of ['unknown','wrong-reference']) {
    const {inference}=stub(knowledge,scenario);
    assert.equal(await inference.retrieve('如何新增英文版？',()=>true),null);
  }
});
test('只用模型抽取明示的單頁欄位，附件原文不進分類請求',async()=>{
  const agent=stub({intent:'create',mixed:false,page:{title:'About Us',language:'en',content:'Meet our team.'}});
  const route=await routeMessage('我要新增頁面 About Us，en，正文是 Meet our team.',undefined,{...allow,...agent});
  assert.equal(route.status,'ready');
  const body=await routeMessage(attachmentMessage,new File([example],'pages.txt'),{...allow,...agent});
  assert.equal(body.status,'ready');assert.equal(agent.requests.length,2);
  assert(!agent.requests[1].includes('About Us'));
  const madeUp=stub({intent:'create',mixed:false,page:{title:'About Us',language:'en',content:'invented'}});
  const invalid=await routeMessage('我要建立頁面 About Us，語系另給',undefined,{...allow,...madeUp});
  assert.equal(invalid.status,'stopped');
});
