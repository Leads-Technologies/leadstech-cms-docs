import test from 'node:test';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {Client} from '@modelcontextprotocol/client';
import {StdioClientTransport} from '@modelcontextprotocol/client/stdio';
import {demoPage} from '../packages/contracts/page.ts';

const entry=fileURLToPath(new URL('../apps/cms-mcp-server/server.ts',import.meta.url));
async function withServer(approved:boolean,check:(client:Client)=>Promise<void>){
  const client=new Client({name:'cms-lab-test',version:'1.0.0'},{
    versionNegotiation:{mode:{pin:'2026-07-28'}},
  });
  const transport=new StdioClientTransport({
    command:process.execPath,
    args:['--import','tsx',entry,...(approved?['--approved-demo']:[])],
  });
  try {
    await client.connect(transport);
    if (client.getProtocolEra()!=='modern') throw Error('協議版本不符');
    await check(client);
  } finally {
    await client.close();
  }
}

test('沒有示範批准時拒絕寫入',async()=>{
  await withServer(false,async client=>{
    const result=await client.callTool({name:'create_page',arguments:demoPage});
    assert.equal(result.isError,true);
    const first=result.content[0];
    assert(first?.type==='text');
    assert.deepEqual(JSON.parse(first.text),{ok:false,code:'FORBIDDEN'});
  });
});

test('列舉唯一工具，拒絕改稿與額外欄位，重播沿用回執',async()=>{
  await withServer(true,async client=>{
    const list=await client.listTools();
    assert.deepEqual(list.tools.map(t=>t.name),['create_page']);
    assert(!list.nextCursor);
    for(const invalid of [{...demoPage,title:'Wrong page'},{...demoPage,publish:true}]) {
      const result=await client.callTool({name:'create_page',arguments:invalid});
      assert.equal(result.isError,true);
    }
    for(let i=0;i<2;i++){
      const result=await client.callTool({name:'create_page',arguments:demoPage});
      assert(!result.isError);
      const first=result.content[0];
      assert(first?.type==='text');
      assert.deepEqual(JSON.parse(first.text),{
        ok:true, receipt:{pageId:'pg-1001', status:'draft',title:'About Us',language:'en'},
      });
    }
  });
});
