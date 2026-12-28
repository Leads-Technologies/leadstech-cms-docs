import {randomUUID} from 'node:crypto';
import {createServer} from 'node:http';
import {once} from 'node:events';
import {Page, demoPage, samePage} from '../../packages/contracts/page.ts';
import type {Grant} from '../../packages/integration/create-page.ts';

// Test double for ONE pre-approved synthetic operation. Never use it to
// authenticate users. It neither connects to nor modifies a real CMS.
export function demoGrant(): Grant {
  return {
    actor:'editor-01', tenant:'demo', site:'training', action:'create_page',
    expiresAt:Date.now()+60_000, itemKey:'t-42.v2.row-1',
    approvedPage:demoPage, cmsToken:randomUUID(),
  };
}

export function demoHandler(grant: Grant) {
  let created = false;
  return async function handle(request: Request): Promise<Response> {
    if (request.method !== 'POST' || new URL(request.url).pathname !== '/cms/pages') {
      return new Response(null,{status:404});
    }
    if (grant.actor !== 'editor-01' || grant.tenant !== 'demo' ||
        grant.site !== 'training' || grant.action !== 'create_page' ||
        grant.expiresAt <= Date.now() ||
        request.headers.get('Authorization') !== 'Bearer ' + grant.cmsToken ||
        request.headers.get('Idempotency-Key') !== grant.itemKey) {
      return new Response(null,{status:403});
    }
    const page = Page.safeParse(await request.json().catch(() => null));
    if (!page.success) return new Response(null,{status:422});
    if (!samePage(page.data, grant.approvedPage)) {
      return new Response(null,{status:created ? 409 : 403});
    }
    // A fixed ID models an idempotent replay of the single allowed item.
    created = true;
    return Response.json({
      pageId:'pg-1001', status:'draft', title:page.data.title, language:page.data.language,
    }, {status:201});
  };
}

// Shared by Case 2 and the optional single-page MCP lab. Loopback only.
export async function startDemoCms(grant: Grant) {
  const handle = demoHandler(grant);
  const server = createServer(async (req,res) => {
    try {
      if (req.method !== 'POST' || req.url !== '/cms/pages') {
        res.writeHead(404).end(); return;
      }
      if (req.headers.authorization !== 'Bearer ' + grant.cmsToken) {
        res.writeHead(403).end(); return;
      }
      const chunks: Buffer[] = [];
      let bytes = 0;
      for await (const chunk of req) {
        bytes += chunk.length;
        if (bytes > 32768) { res.writeHead(413).end(); return; }
        chunks.push(chunk);
      }
      const result = await handle(new Request('http://127.0.0.1/cms/pages', {
        method:'POST',
        headers:{
          authorization:req.headers.authorization,
          'idempotency-key':String(req.headers['idempotency-key'] ?? ''),
        },
        body:Buffer.concat(chunks).toString('utf8'),
      }));
      res.writeHead(result.status, {'Content-Type':'application/json'}).end(await result.text());
    } catch { res.writeHead(500).end(); }
  });
  server.listen(0,'127.0.0.1');
  await once(server,'listening');
  const address = server.address();
  if (!address || typeof address === 'string') throw new Error('測試服務未就緒');
  return {
    endpoint: new URL(`http://127.0.0.1:${address.port}/cms/pages`),
    close: () => server.close(),
  };
}
