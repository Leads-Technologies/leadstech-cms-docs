import {test} from 'node:test';
import assert from 'node:assert/strict';
import {setTimeout as wait} from 'node:timers/promises';
import {startWorkshop} from '../apps/cms-frontend/bridge.ts';
import {example} from '../packages/learning/workflow.ts';

test('網頁只代理練習路由，拒絕非同源、缺少自訂標頭、外加身份和不符的內容類型',async t=>{
  const app=await startWorkshop();
  t.after(()=>app.close());
  const home=await fetch(app.origin);
  assert.match(home.headers.get('Content-Security-Policy')??'',/frame-ancestors 'none'/);
  assert.match(await home.text(),/本機整合工作坊/);
  const code=await (await fetch(app.origin+'/main.js')).text();
  assert(!/Bearer |OPENAI_API_KEY|cmsToken|\/internal\/grant/.test(code));
  for(const route of ['/cms/pages','/internal/grant','/package.json','/agent/messages?x=1']) {
    assert.equal((await fetch(app.origin+route)).status,404);
  }
  const bad=[
    [{},403], [{Origin:app.origin},403], [{'X-Lab-Request':'1'},403],
    [{Origin:'https://invalid.example','X-Lab-Request':'1'},403],
    [{Origin:app.origin,'X-Lab-Request':'1',Authorization:'Bearer training'},403],
    [{Origin:app.origin,'X-Lab-Request':'1','Content-Type':'text/plain'},415],
  ] as const;
  for(const [headers,status] of bad) {
    const res=await fetch(app.origin+'/agent/messages',{method:'POST',headers,body:'{}'});
    assert.equal(res.status,status);
    assert(!res.headers.has('Access-Control-Allow-Origin'));
  }
  assert.deepEqual(app.counters(),{cmsRequests:0,commits:0,tasks:0,tools:0});
});

test('網頁先問答再預覽，批准時只提交決定，重讀原任務不會重送 MCP',async t=>{
  const app=await startWorkshop();
  t.after(()=>app.close());
  const post=(path:string,body:object)=>fetch(app.origin+path,{
    method:'POST',headers:{Origin:app.origin,'X-Lab-Request':'1','Content-Type':'application/json'},
    body:JSON.stringify(body),
  });
  const q=await post('/agent/messages',{message:'如何建立一個新頁面？'});
  assert.equal((await q.json()).status,'answered');
  assert.equal(q.headers.get('X-Lab-Tools'),'0');
  const preview=await (await post('/agent/messages',{message:example})).json();
  assert.equal(preview.status,'awaiting_approval');
  const path='/agent/tasks/'+preview.taskId;
  assert.equal((await post(path+'/decision',{decision:'approve',version:1,items:[]})).status,400);
  assert.equal(app.counters().tools,0);
  const approve={decision:'approve',version:1};
  assert.equal((await post(path+'/decision',approve)).status,202);
  assert.equal((await post(path+'/decision',approve)).status,409);
  const read=()=>fetch(app.origin+path,{headers:{'X-Lab-Request':'1'}});
  for (let i=0;i<100 && (await (await read()).json()).status==='running';i++) await wait(100);
  const final=await read();
  assert.equal((await final.json()).results[0].pageId,'pg-1001');
  for(const count of ['Tools','Requests','Commits']) assert.equal(final.headers.get('X-Lab-'+count),'1');
  assert.deepEqual(app.counters(),{cmsRequests:1,commits:1,tasks:1,tools:1});
});
