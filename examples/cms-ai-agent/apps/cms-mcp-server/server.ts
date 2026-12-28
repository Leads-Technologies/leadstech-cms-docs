import {McpServer} from '@modelcontextprotocol/server';
import {serveStdio} from '@modelcontextprotocol/server/stdio';
import {Page} from '../../packages/contracts/page.ts';
import {createPage} from '../../packages/integration/create-page.ts';
import {demoGrant, startDemoCms} from '../cms-backend/demo-cms.ts';

// A CLI flag only controls the fictional lab. Production uses a verified
// principal, a versioned approval record and a CMS-scoped credential.
const grant = demoGrant();
const cms = await startDemoCms(grant);
const approved = process.argv.includes('--approved-demo');

function createServer() {
  const server = new McpServer({name:'training-cms',version:'1.0.0'});
  server.registerTool('create_page', {
    description:'在教學站建立一份已批准的頁面草稿，不發佈。',
    inputSchema:Page,
  }, async page => {
    const outcome = await createPage(page, {
      authorize:async () => approved ? grant : null,
      endpoint:cms.endpoint,
      send:request => fetch(request),
    });
    return {
      isError:!outcome.ok,
      content:[{type:'text' as const, text:JSON.stringify(outcome)}],
    };
  });
  return server;
}
process.stdin.once('end', () => cms.close());
await serveStdio(createServer);
