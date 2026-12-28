import {randomUUID} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {isDeepStrictEqual} from 'node:util';
import {z} from 'zod';
import {Page} from '../../packages/contracts/page.ts';
import {Client} from '@modelcontextprotocol/client';
import {StdioClientTransport} from '@modelcontextprotocol/client/stdio';
import {ToolResult, finish, type Item, type Outcome, type Task} from '../../packages/contracts/task.ts';
import type {trainingBackend} from '../cms-backend/training.ts';

const entry=fileURLToPath(new URL('../cms-mcp-server/approved.ts',import.meta.url));
const unknown=(line:number):Outcome=>({line,status:'unknown',code:'UNKNOWN'});

async function submit(client:Client,{line,page}:Item,known:Set<string>):Promise<Outcome> {
  try {
    const reply=await client.callTool({name:'create_page',arguments:page});
    const block=reply.content[0];
    if (reply.content.length!==1 || block?.type!=='text') return unknown(line);
    const parsed=ToolResult.parse(JSON.parse(block.text));
    if (Boolean(reply.isError)===parsed.ok) return unknown(line);
    if (!parsed.ok) return parsed.code==='UNKNOWN'?unknown(line):{line,status:'failed',code:parsed.code};
    const {pageId,title,language}=parsed.receipt;
    if (title!==page.title || language!==page.language || known.has(pageId)) return unknown(line);
    known.add(pageId);
    return {line,status:'succeeded',pageId};
  } catch { return unknown(line); }
}

// One client and one stdio server per approved task. No model receives a tool,
// a credential, a policy decision or a CMS response.
export async function execute(task:Task, origin:string, backend:ReturnType<typeof trainingBackend>,
  authorised:()=>boolean, audit:(event:string,line?:number)=>void) {
  const client=new Client({name:'training-agent',version:'1.0.0'},{
    versionNegotiation:{mode:{pin:'2026-07-28'}},
  });
  const scope=randomUUID();
  const transport=new StdioClientTransport({
    command:process.execPath,args:['--import','tsx',entry],
    env:{TRAINING_ORIGIN:origin,TRAINING_SCOPE:scope},
  });
  const known=new Set<string>();
  try {
    await client.connect(transport);
    if (client.getProtocolEra()!=='modern') throw Error('協議版本不符');
    const {tools,nextCursor}=await client.listTools();
    // A pinned client and server share one versioned contract in this lab.
    if (nextCursor || tools.length!==1 || tools[0].name!=='create_page' ||
        !isDeepStrictEqual(tools[0].inputSchema,z.toJSONSchema(Page,{io:'input'}))) {
      throw Error('工具清單或合約不符');
    }
    audit('tools_discovered');
    for (const item of task.items) {
      if (!authorised()) break;
      const release=backend.activate(scope,task.owner,item,task.expiresAt,authorised);
      try {
        audit('tool_called',item.line);
        const outcome=await submit(client,item,known);
        task.results.push(outcome);
        audit(outcome.status,item.line);
        if (outcome.status==='failed' && outcome.code==='FORBIDDEN') break;
      } finally { release(); }
    }
  } catch {
    audit('transport_failed');
  } finally {
    // Distinguish items never attempted from ambiguous results after dispatch.
    for (const item of task.items.slice(task.results.length)) {
      task.results.push({line:item.line,status:'failed',code:'NOT_SENT'});
      audit('not_sent',item.line);
    }
    finish(task);
    await client.close().catch(()=>audit('transport_close_error'));
  }
}
