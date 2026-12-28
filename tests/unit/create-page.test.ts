import test from 'node:test';
import assert from 'node:assert/strict';
import {createPage, type Adapter} from '../../examples/cms-ai-agent/apps/cms-mcp-server/create-page.ts';
import {demoGrant, demoHandler} from '../../examples/cms-ai-agent/apps/cms-mcp-server/demo-cms.ts';
import {demoPage} from '../../examples/cms-ai-agent/packages/contracts/page.ts';

function setup() {
  const grant = demoGrant();
  const calls:Request[] = [];
  const handle = demoHandler(grant);
  const adapter:Adapter = {
    endpoint:new URL('http://127.0.0.1/cms/pages'),
    authorize:async ()=>grant,
    send:async req => {calls.push(req.clone());return handle(req);},
  };
  return {grant, adapter, calls,handle};
}

test('已批准資料只提交三個公開欄位，同一鍵重播取得相同 ID',async()=>{
  const {adapter,calls} = setup();
  const expected = {ok:true,receipt:{pageId:'pg-1001',status:'draft',title:'About Us',language:'en'}};
  assert.deepEqual(await createPage(demoPage,adapter),expected);
  assert.deepEqual(await createPage(demoPage,adapter),expected);
  assert.equal(calls.length,2);
  for (const req of calls) {
    assert.deepEqual(await req.json(),demoPage);
    assert.equal(req.method,'POST');
    assert.equal(req.headers.get('Idempotency-Key'),'t-42.v2.row-1');
    assert.equal(req.redirect,'error');
  }
});
test('格式錯誤和越權參數不得送往 CMS',async()=>{
  const {adapter,calls} = setup();
  for (const page of [
    {}, {...demoPage,title:' '}, {...demoPage,content:''}, {...demoPage,language:'fr'},
    {...demoPage,role:'admin'}, {...demoPage,title:'A'.repeat(101)}, {...demoPage,publish:true},
  ]) assert.deepEqual(await createPage(page,adapter),{ok:false,code:'INVALID_INPUT'});
  assert.equal(calls.length,0);
});
test('每次檢查授權、批准內容與時效',async()=>{
  const {adapter,calls,grant} = setup();
  const denied = {ok:false,code:'FORBIDDEN'};
  assert.deepEqual(await createPage({...demoPage,title:'Help'},adapter),denied);
  assert.deepEqual(await createPage(demoPage,{...adapter,authorize:async()=>null}),denied);
  grant.expiresAt=Date.now()-10;
  assert.deepEqual(await createPage(demoPage,adapter),denied);
  assert.equal(calls.length,0);
});
test('Backend 獨立拒絕無效身份、錯站與改寫同一操作',async()=>{
  const {adapter,grant,calls,handle}=setup();
  await createPage(demoPage,adapter);
  const request=calls[0];
  assert.equal((await handle(new Request(request.url,{method:'POST'}))).status,403);
  const tampered=new Request(request.url,{method:'POST',headers:request.headers,body:JSON.stringify({...demoPage,content:'changed'})});
  assert.equal((await handle(tampered)).status,409);
  grant.site='elsewhere';
  assert.deepEqual(await createPage(demoPage,adapter),{ok:false,code:'FORBIDDEN'});
});
test('逾時、缺 ID、錯語言、錯誤狀態或非 JSON 都不能宣告成功',async()=>{
  const {adapter}=setup();
  const valid={pageId:'pg-1001',language:'en',title:'About Us',status:'draft'};
  for(const send of [
    async()=>{throw new Error('timeout');},
    async()=>new Response('bad',{status:201}),
    async()=>Response.json({...valid,pageId:''},{status:201}),
    async()=>Response.json({...valid,language:'zh-HK'},{status:201}),
    async()=>Response.json({...valid,title:'Unexpected'},{status:201}),
    async()=>Response.json({...valid,status:'published'},{status:201}),
    async()=>Response.json(valid,{status:202}),
    async()=>new Response(null,{status:500}),
  ]) assert.deepEqual(await createPage(demoPage,{...adapter,send}),{ok:false,code:'UNKNOWN'});
});
test('已知業務拒絕保留安全錯誤碼',async()=>{
  const {adapter}=setup();
  for(const [status,code] of [[403,'FORBIDDEN'],[409,'CONFLICT'],[422,'INVALID_INPUT']] as const) {
    const send=async()=>new Response('internal detail',{status});
    assert.deepEqual(await createPage(demoPage,{...adapter,send}),{ok:false,code});
  }
});
