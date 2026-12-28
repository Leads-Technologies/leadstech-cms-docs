import test from 'node:test';
import assert from 'node:assert/strict';
import {Client,StreamableHTTPClientTransport} from '@modelcontextprotocol/client';
import {McpServer,createMcpHandler} from '@modelcontextprotocol/server';
import {Page,demoPage} from '../packages/contracts/page.ts';
import {demoGrant,demoHandler} from '../apps/cms-mcp-server/demo-cms.ts';
import {createPage} from '../apps/cms-mcp-server/create-page.ts';

// Local Fetch Request/Response boundary. No listening socket, token verification,
// network, proxy or real CMS: this only verifies transport and application data.
function wired(modern:boolean,mode:'json'|'sse') {
  const grant=demoGrant();
  const cms=demoHandler(grant);
  const requests:{method:string;revision:string|undefined;contentType:string|null}[]=[];
  let approved=true,posts=0;
  const handler=createMcpHandler(({era})=>{
    assert.equal(era,modern?'modern':'legacy');
    const server=new McpServer({name:'training-http',version:'1.0.0'});
    server.registerTool('create_page',{inputSchema:Page},async page=>{
      const result=await createPage(page,{
        endpoint:new URL('http://127.0.0.1:1/cms/pages'),
        authorize:async()=>approved?grant:null,
        send:req=>{posts++;return cms(req);},
      });
      return {isError:!result.ok,content:[{type:'text' as const,text:JSON.stringify(result)}]};
    });
    return server;
  },{legacy:modern?'reject':'stateless',responseMode:mode});
  const transport=new StreamableHTTPClientTransport(new URL('http://127.0.0.1:1/mcp'),{
    fetch:async(input,init)=>{
      const req=new Request(input,init);
      const data=req.method==='POST'?await req.clone().json():null;
      const response=await handler.fetch(req);
      if (data) requests.push({method:data.method,contentType:response.headers.get('content-type'),
        revision:data.params?._meta?.['io.modelcontextprotocol/protocolVersion']??data.params?.protocolVersion});
      return response;
    },
  });
  const client=new Client({name:'training-http-client',version:'1.0.0'},modern?
    {versionNegotiation:{mode:{pin:'2026-07-28'}}}:undefined);
  return {client,transport,requests,revoke:()=>{approved=false;},posts:()=>posts,
    close:async()=>{await client.close();await handler.close();}};
}

for (const mode of ['json','sse'] as const) {
  test('Streamable HTTP '+mode+' 支援明確版本的發現、清單、呼叫與撤權',async t=>{
    const x=wired(true,mode);t.after(x.close);
    await x.client.connect(x.transport);
    assert.equal(x.client.getProtocolEra(),'modern');
    const {tools}=await x.client.listTools();
    assert.deepEqual(tools.map(tool=>tool.name),['create_page']);
    assert.deepEqual(tools[0].inputSchema.required,['title','language','content']);
    assert.equal(tools[0].inputSchema.additionalProperties,false);
    const call=()=>x.client.callTool({name:'create_page',arguments:demoPage});
    const success=await call();
    assert(!success.isError);
    assert(success.content[0].type==='text' && JSON.parse(success.content[0].text).receipt.pageId==='pg-1001');
    x.revoke();
    assert.equal((await call()).isError,true);
    assert.equal(x.posts(),1);
    assert.deepEqual(x.requests.map(r=>r.method),['server/discover','tools/list','tools/call','tools/call']);
    assert(x.requests.every(r=>r.revision==='2026-07-28'));
    assert(x.requests.filter(r=>r.method==='tools/call').every(r=>
      r.contentType?.includes(mode==='json'?'application/json':'text/event-stream')));
  });
}

test('對照 SDK 預設的舊版初始化，避免誤以為 v2 自動選擇新協議',async t=>{
  const x=wired(false,'json');t.after(x.close);
  await x.client.connect(x.transport);
  assert.equal(x.client.getProtocolEra(),'legacy');
  assert.equal(x.requests[0].method,'initialize');
  assert.equal(x.requests[0].revision,'2025-11-25');
  assert.equal((await x.client.listTools()).tools[0].name,'create_page');
  assert.equal(x.posts(),0);
});
