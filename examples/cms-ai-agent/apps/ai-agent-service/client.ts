import {Client} from '@modelcontextprotocol/client';
import {StdioClientTransport} from '@modelcontextprotocol/client/stdio';
import {createInterface} from 'node:readline/promises';
import {fileURLToPath} from 'node:url';
import {z} from 'zod';
import {demoPage, Receipt} from '../../packages/contracts/page.ts';

async function runDemo() {
  // Deterministic fixture replaces the LLM so no OpenAI account is needed.
  console.log('教學站 training，僅建立草稿。預覽 v2',demoPage);
  const prompt = createInterface({input:process.stdin,output:process.stdout});
  let choice: string;
  try { choice = await prompt.question('輸入 CREATE 批准一次本機模擬，其他輸入均取消。 '); }
  finally { prompt.close(); }
  if (choice !== 'CREATE') { console.log('已取消，零次呼叫'); return; }

  const client = new Client({name:'training-agent',version:'1.0.0'},{
    versionNegotiation:{mode:{pin:'2026-07-28'}},
  });
  const entry = fileURLToPath(new URL('../cms-mcp-server/server.ts',import.meta.url));
  const transport = new StdioClientTransport({
    command:process.execPath, args:['--import','tsx',entry,'--approved-demo'],
  });
  try {
    await client.connect(transport);
    if (client.getProtocolEra()!=='modern') throw Error('協議版本不符');
    const {tools, nextCursor} = await client.listTools();
    if (nextCursor || tools.length !== 1 || tools[0].name !== 'create_page') {
      throw new Error('工具清單不符');
    }
    const result = await client.callTool({name:'create_page',arguments:demoPage});
    const block = result.content[0];
    if (result.isError || result.content.length !== 1 || block?.type !== 'text') {
      throw new Error('工具未返回成功結果');
    }
    const data = z.strictObject({ok:z.literal(true),receipt:Receipt}).parse(JSON.parse(block.text));
    if (data.receipt.title !== demoPage.title || data.receipt.language !== demoPage.language) {
      throw new Error('草稿不符，請先核對');
    }
    console.log('教學 CMS 已確認',data.receipt);
  } finally { await client.close(); }
}
runDemo().catch(() => {
  console.error('沒有取得有效回執，請先核對，切勿盲目重送。');
  process.exitCode = 1;
});
