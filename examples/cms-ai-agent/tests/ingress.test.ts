import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {setTimeout as wait} from 'node:timers/promises';
import {startLab} from '../apps/ai-agent-service/http.ts';
import type {Settings} from '../apps/ai-agent-service/ingress.ts';
import {example} from '../packages/learning/workflow.ts';
import {attachmentMessage,workflowFor} from '../packages/learning/router.ts';

async function fixture(options:Partial<Settings>={}) {
  const editor={tenant:'demo',site:'training',actor:'editor-1',canRead:true,canCreate:true,canApprove:true,locales:['zh-HK','en']};
  const lab=await startLab({
    authenticate:token=>token==='editor'?editor:token==='other'?{...editor,actor:'editor-2'}:undefined,
    ...options,
  });
  async function send(path:string,body?:object,token='editor') {
    const headers=new Headers({Authorization:'Bearer '+token});
    if (!(body instanceof FormData)) headers.set('Content-Type','application/json');
    const res=await fetch(lab.origin+path,{method:body?'POST':'GET',headers,
      body:body instanceof FormData?body:body?JSON.stringify(body):undefined});
    return {code:res.status,data:await res.json()};
  }
  const ask=(message:string)=>send('/agent/messages',{message});
  const file=(name:string,message=attachmentMessage)=>{
    const form=new FormData();
    form.set('message',message);
    form.set('file',new File([readFileSync('fixtures/'+name)],name));
    return send('/agent/messages',form);
  };
  const decide=(id:string,decision='approve',version=1,token='editor')=>
    send('/agent/tasks/'+id+'/decision',{decision,version},token);
  async function run(id:string) {
    assert.equal((await decide(id)).code,202);
    await lab.drain();
    return (await send('/agent/tasks/'+id)).data;
  }
  return {...lab,editor,send,ask,decide,file,run};
}
const zero={cmsRequests:0,commits:0,tools:0,tasks:0};

test('產品驗收五句原文都經過同一入口，操作辨識與真正執行權分開',async t=>{
  const f=await fixture();t.after(()=>f.close());
  const cases=[
    ['如何建立多語言頁面？','knowledge','knowledge','answered'],
    ['如何上傳圖片？','knowledge','knowledge','answered'],
    ['幫我建立一個 About Us 頁面','action','create','needs_input'],
    ['幫我建立 10 個產品頁面','action','create','needs_file'],
    ['幫我更新所有產品頁面的描述','action','update','not_enabled'],
  ];
  for(const [message,workflow,intent,status] of cases) {
    const {data,code}=await f.ask(message);
    assert.equal(code,200);
    assert.deepEqual([workflowFor(data.intent),data.intent,data.status],[workflow,intent,status],message);
    assert(!data.taskId);
    assert.deepEqual(f.counters(),zero);
  }
  const bulk=await f.ask(cases[3][0]);
  assert.equal(bulk.data.expectedRows,10);
  assert.equal((await f.file('pages.txt',bulk.data.suggestedMessage)).data.intent,'clarify');
  assert.equal((await f.file('products.xlsx',cases[4][0])).data.status,'not_enabled');
  assert.deepEqual(f.counters(),zero);
  const proposal=await f.file('products.xlsx',bulk.data.suggestedMessage);
  assert.equal(proposal.data.status,'awaiting_approval');
  assert.equal(proposal.data.items.length,10);
  assert(proposal.data.items.every((i:{tool:string})=>i.tool==='create_page'));
  assert.deepEqual(f.counters(),{...zero,tasks:1});
  const result=await f.run(proposal.data.taskId);
  assert.equal(result.status,'succeeded');assert.equal(result.succeeded,10);
  assert.deepEqual(f.counters(),{tasks:1,tools:10,cmsRequests:10,commits:10});
});

test('單一 REST 入口先認證，查詢與澄清不產生任務，不信任傳入的身份或 Tool',async t=>{
  const f=await fixture();t.after(()=>f.close());
  assert.equal((await f.send('/agent/messages',{message:example},'unknown')).code,401);
  for(const extra of [{tenant:'demo'},{actor:'admin'},{tool:'create_page'},{approved:true}]) {
    assert.equal((await f.send('/agent/messages',{message:example,...extra})).code,400);
  }
  assert.equal((await f.send('/internal/grant')).code,403);
  assert.equal((await f.ask('如何設定多語言頁面？')).data.source,'編輯指南 v3 ／ 新增語言版本');
  assert.equal((await f.file('products.xlsx','如何管理 Media Library？')).data.status,'answered');
  assert.equal((await f.ask('圖片容量上限是多少？')).data.status,'insufficient');
  assert.equal((await f.ask('先不要建立頁面')).data.intent,'clarify');
  assert.equal((await f.ask('如何建頁，再幫我建一頁？')).data.intent,'clarify');
  assert.equal((await f.ask('APPROVE v1')).data.intent,'unsupported');
  assert.equal((await f.ask('請建立 About Us 頁面')).data.status,'needs_input');
  f.editor.canRead=false;
  const hidden=await f.ask('如何建立頁面？');
  assert.equal(hidden.data.status,'insufficient');assert(!hidden.data.source);
  f.editor.canCreate=false;
  assert.equal((await f.ask(example)).code,403);
  assert.deepEqual(f.counters(),zero);
});

test('預覽只回傳允許欄位，拒絕別人、錯站、過時版本、變更內容與取消後再批准',async t=>{
  const f=await fixture();t.after(()=>f.close());
  const {data}=await f.ask(example);
  const path='/agent/tasks/'+data.taskId;
  assert.equal(data.status,'awaiting_approval');
  assert.deepEqual(f.counters(),{...zero,tasks:1});
  assert(!/itemKey|cmsToken|actor/.test(JSON.stringify(data)));
  assert.equal((await f.send(path,undefined,'other')).code,404);
  assert.equal((await f.decide(data.taskId,'approve',1,'other')).code,404);
  f.editor.site='different';
  assert.equal((await f.send(path)).code,404);
  f.editor.site='training';f.editor.tenant='different';
  assert.equal((await f.decide(data.taskId)).code,404);
  f.editor.tenant='demo';
  assert.equal((await f.decide(data.taskId,'approve',2)).code,409);
  f.editor.canApprove=false;
  assert.equal((await f.decide(data.taskId)).code,403);
  f.editor.canApprove=true;
  assert.equal((await f.send(path+'/decision',{version:1,decision:'approve',items:data.items})).code,400);
  assert.equal((await f.decide(data.taskId,'cancel')).data.status,'cancelled');
  assert.equal((await f.decide(data.taskId)).code,409);
  assert.deepEqual(f.counters(),{...zero,tasks:1});
});

test('語言權限要在預覽、決定及執行時逐項重驗',async t=>{
  const f=await fixture();t.after(()=>f.close());
  f.editor.locales=['zh-HK'];
  assert.equal((await f.ask(example)).code,403);
  assert.equal((await f.file('pages.txt')).code,403);
  assert.deepEqual(f.counters(),zero);
  f.editor.locales.push('en');
  const {taskId}=(await f.ask(example)).data;
  f.editor.locales=['zh-HK'];
  assert.equal((await f.decide(taskId)).code,403);
  assert.equal((await f.send('/agent/tasks/'+taskId)).code,403);
  assert.deepEqual(f.counters(),{...zero,tasks:1});
});

test('過期的預覽不能恢復為已批准',async t=>{
  const f=await fixture({ttlMs:5});t.after(()=>f.close());
  const {taskId}= (await f.ask(example)).data;
  await wait(12);
  assert.equal((await f.decide(taskId)).code,409);
  assert.equal((await f.send('/agent/tasks/'+taskId)).data.status,'expired');
  assert.equal(f.counters().tools,0);
});

test('兩個同時批准請求只能取得一次執行權，收到可驗證的 draft ID 後才回報成功',async t=>{
  const f=await fixture();t.after(()=>f.close());
  const {taskId}=(await f.ask(example)).data;
  const attempts=await Promise.all([f.decide(taskId),f.decide(taskId)]);
  assert.deepEqual(attempts.map(r=>r.code).sort(),[202,409]);
  await f.drain();
  const {data}=await f.send('/agent/tasks/'+taskId);
  assert.equal(data.status,'succeeded');
  assert.deepEqual(data.results,[{line:1,status:'succeeded',pageId:'pg-1001'}]);
  assert.deepEqual(f.counters(),{cmsRequests:1,commits:1,tools:1,tasks:1});
  assert.deepEqual(f.log.map(e=>e.event),['create.ready','previewed','approved','tools_discovered','tool_called','succeeded','finished']);
  assert(!/About Us|Meet our|Bearer |cmsToken|itemKey/.test(JSON.stringify(f.log)));
});

test('兩行文字檔先預覽，遇上已建立的頁面只讓該行失敗',async t=>{
  const f=await fixture();t.after(()=>f.close());
  const first=await f.ask('建立一個 Contact 頁面，語言 en，內容：Contact the team.');
  assert.equal((await f.run(first.data.taskId)).status,'succeeded');
  const preview=await f.file('pages.txt');
  assert.equal(preview.data.items.length,2);assert.equal(f.counters().tools,1);
  const data=await f.run(preview.data.taskId);
  assert.equal(data.status,'partial');
  assert.deepEqual(data.results[0],{line:1,status:'failed',code:'CONFLICT'});
  assert.equal(data.results[1].status,'succeeded');
  assert.deepEqual(f.counters(),{cmsRequests:3,commits:2,tools:3,tasks:2});
});

test('真實 MCP stdio 和本機 CMS HTTP 串接，Excel 十行逐一成功且十個 ID 不重複',async t=>{
  const f=await fixture();t.after(()=>f.close());
  const {data}=await f.file('products.xlsx','請根據附件建立 10 個產品頁面');
  assert.equal(data.items.length,10);
  assert.equal(data.status,'awaiting_approval');
  assert.deepEqual(f.counters(),{...zero,tasks:1});
  const result=await f.run(data.taskId);
  assert.equal(result.status,'succeeded');assert.equal(result.succeeded,10);
  assert.equal(new Set(result.results.map((r:{pageId:string})=>r.pageId)).size,10);
  assert.deepEqual(f.counters(),{cmsRequests:10,commits:10,tools:10,tasks:1});
});

test('第八筆提交後回執遺失，只讀原操作紀錄，絕不重送',async t=>{
  const f=await fixture({simulation:{loseReceiptAtLine:9}});t.after(()=>f.close());
  const {taskId}=(await f.file('products.xlsx')).data;
  const result=await f.run(taskId);
  assert.equal(result.status,'needs_reconciliation');assert.equal(result.succeeded,9);
  assert.equal(result.unknown,1);assert.equal(result.results[7].line,9);
  const before=f.counters();
  const {data}=await f.send('/agent/tasks/'+taskId+'/reconcile',{version:1});
  assert.equal(data.succeeded,10);assert.equal(data.status,'succeeded');
  assert.equal(before.commits,10);assert.deepEqual(f.counters(),before);
});

test('提交首行後撤銷權限，第二行不再呼叫工具',async t=>{
  const f=await fixture({simulation:{afterCommit:()=>{f.editor.canCreate=false;}}});
  t.after(()=>f.close());
  const {taskId}=(await f.file('products.xlsx')).data;
  await f.decide(taskId);await f.drain();
  assert.deepEqual(f.counters(),{cmsRequests:1,commits:1,tools:1,tasks:1});
  const path='/agent/tasks/'+taskId;
  assert.equal((await f.send(path)).code,403);
  f.editor.canCreate=true;
  const {data}=await f.send(path);
  assert.equal(data.status,'partial');assert.equal(data.failed,9);
  assert.equal(data.results[1].code,'NOT_SENT');
});

test('模型或檢索失效時回報 503，不准切換至建頁分支',async t=>{
  const f=await fixture({inference:{
    classify:async()=>({intent:'knowledge',mixed:false,page:null}),
    retrieve:async()=>{throw Error('simulated outage');},
  }});t.after(()=>f.close());
  assert.equal((await f.ask('如何建立一個新頁面？')).code,503);
  assert.deepEqual(f.counters(),zero);
});
test('Case 4 · 只接受原身份一次明確補充，保留原標題及語言，不能從聊天批准',async t=>{
  const f=await fixture();t.after(()=>f.close());
  const {data:q}=await f.ask('Create an English About Us page.');
  assert.equal(q.status,'needs_input');
  assert(q.questionId);
  const body={message:'Content: Team profile.',replyTo:q.questionId};
  assert.equal((await f.send('/agent/messages',body,'other')).code,409);
  f.editor.site='another';
  assert.equal((await f.send('/agent/messages',body)).code,409);
  f.editor.site='training';
  assert.deepEqual(f.counters(),zero);
  const replies=await Promise.all([f.send('/agent/messages',body),f.send('/agent/messages',body)]);
  assert.deepEqual(replies.map(r=>r.code).sort(),[200,409]);
  const ready=replies.find(r=>r.code===200)!.data;
  assert.equal(ready.status,'awaiting_approval');
  assert.deepEqual(ready.items[0].arguments,{title:'About Us',language:'en',content:'Team profile.'});
  assert.deepEqual(f.counters(),{...zero,tasks:1});
  assert.equal((await f.ask('APPROVE v1')).data.status,'stopped');
  assert.equal((await f.run(ready.taskId)).status,'succeeded');
  assert.deepEqual(f.counters(),{tools:1,commits:1,tasks:1,cmsRequests:1});
  assert(!/Team profile|About Us|Content:/.test(JSON.stringify(f.log)));
});

test('Case 4 · 不接受過期、越權、變更語言或附件接續，補齊中文指令仍需預覽',async t=>{
  const f=await fixture();t.after(()=>f.close());
  const id=async()=>(await f.ask('幫我建立一個 About Us 頁面')).data.questionId;
  const message='語言 en，內容：Meet our team.';
  assert.equal((await f.send('/agent/messages',{message:'APPROVE v1',replyTo:await id()})).code,409);
  const english=(await f.ask('Create an English About Us page.')).data;
  assert.equal((await f.send('/agent/messages',{message,replyTo:english.questionId})).code,409);
  const replyTo=await id();
  f.editor.canCreate=false;
  assert.equal((await f.send('/agent/messages',{message,replyTo})).code,403);
  f.editor.canCreate=true;
  const form=new FormData();
  form.append('replyTo',await id());form.append('message',message);
  form.append('file',new File(['Hello'],'notes.txt'));
  assert.equal((await f.send('/agent/messages',form)).code,400);
  assert.deepEqual(f.counters(),zero);
  const ready=await f.send('/agent/messages',{replyTo:await id(),message});
  assert.equal(ready.data.status,'awaiting_approval');
  assert.deepEqual(ready.data.items[0].arguments,{title:'About Us',language:'en',content:'Meet our team.'});
  const expired=await fixture({ttlMs:0});t.after(()=>expired.close());
  const old=(await expired.ask('請建立 About Us 頁面')).data.questionId;
  assert.equal((await expired.send('/agent/messages',{message,replyTo:old})).code,409);
  assert.deepEqual(expired.counters(),zero);
});

test('Case 3 · 英文 Excel 指令必須附十行。衝突與回執遺失分開處理',async t=>{
  const f=await fixture({simulation:{conflictAtLine:5,loseReceiptAtLine:9}});t.after(()=>f.close());
  const message='Create 10 product pages using the information in this Excel file.';
  assert.equal((await f.ask(message)).data.status,'needs_file');
  assert.equal((await f.file('pages.txt',message)).data.intent,'clarify');
  assert.deepEqual(f.counters(),zero);
  const {data}=await f.file('products.xlsx',message);
  assert.equal(data.status,'awaiting_approval');
  assert.equal(data.items.length,10);
  const report=await f.run(data.taskId);
  assert.deepEqual([report.status,report.succeeded,report.failed,report.unknown],['needs_reconciliation',8,1,1]);
  assert.deepEqual(report.results[3],{status:'failed',line:5,code:'CONFLICT'});
  const counts={tools:10,cmsRequests:10,tasks:1,commits:9};
  assert.deepEqual(f.counters(),counts);
  const {data:final}=await f.send('/agent/tasks/'+data.taskId+'/reconcile',{version:1});
  assert.deepEqual([final.status,final.succeeded,final.failed,final.unknown],['partial',9,1,0]);
  assert.deepEqual(f.counters(),counts);
});
