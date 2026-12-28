import {McpServer} from '@modelcontextprotocol/server';
import {serveStdio} from '@modelcontextprotocol/server/stdio';
import {z} from 'zod';
import {Page} from '../../packages/contracts/page.ts';
import {createPage} from '../../packages/integration/create-page.ts';

// Obtained from the trusted process launcher, never from the model or a file.
const origin=process.env.TRAINING_ORIGIN;
const scope=process.env.TRAINING_SCOPE;
if (!origin || !/^http:\/\/127\.0\.0\.1:\d+$/.test(origin) || !scope) throw Error('缺少本機執行範圍');
const grantSchema=z.strictObject({
  tenant:z.string(),site:z.string(),actor:z.string(),action:z.literal('create_page'),
  expiresAt:z.number(),itemKey:z.string(),approvedPage:Page,cmsToken:z.string(),
});
async function authorize() {
  const response=await fetch(new URL('/internal/grant',origin),{
    headers:{Authorization:'Bearer '+scope},redirect:'error',signal:AbortSignal.timeout(3000),
  });
  return response.ok?grantSchema.parse(await response.json()):null;
}

await serveStdio(()=>{
  const server=new McpServer({name:'cms-draft-lab',version:'1.0.0'});
  server.registerTool('create_page',{
    description:'只建立當前獲批准的單一草稿。',inputSchema:Page,
  },async page=>{
    const outcome=await createPage(page,{
      authorize,endpoint:new URL('/cms/pages',origin),send:request=>fetch(request),
    });
    return {isError:!outcome.ok,content:[{type:'text' as const,text:JSON.stringify(outcome)}]};
  });
  return server;
});
