import {createServer} from 'node:http';
import {once} from 'node:events';
import {readFile} from 'node:fs/promises';
import {prepareQA} from '../cases/knowledge.ts';
import {createIngress,type Settings} from './ingress.ts';

// Only local traffic. This server deliberately has no CORS, public binding,
// login form or persistent credentials. Never expose it on the network.
export async function startLab(settings:Settings) {
  const qa = settings.inference || settings.retrieve ? null :
    await prepareQA(await readFile(new URL('../../fixtures/editor-guide.md', import.meta.url), 'utf8'));
  const ingress = createIngress({
    ...settings,
    retrieve: qa ? async (query, canRead) => {
      const r = await qa.ask(query, canRead);
      return r.status === 'answered' ? {text: r.answer, source: r.source} : null;
    } : settings.retrieve,
  });
  let origin:string;
  const server=createServer(async(req,res)=>{
    const end=(status:number)=>{res.writeHead(status,{'Cache-Control':'no-store'});res.end();};
    try {
      const path=req.url??'';
      if (req.headers.host!==new URL(origin).host || !/^\/[a-zA-Z0-9_/-]+$/.test(path) ||
          req.headers.origin || !['GET','POST'].includes(req.method??'')) return end(400);
      const headers=new Headers();
      for (const name of ['content-type','authorization','idempotency-key']) {
        const value=req.headers[name];
        if (typeof value==='string') headers.set(name,value);
      }
      const chunks:Buffer[]=[];
      let bytes=0;
      for await (const chunk of req) {
        bytes+=chunk.length;
        if (bytes>768*1024) return end(413);
        chunks.push(chunk);
      }
      const request=new Request(origin+path,{headers,method:req.method,
        body:req.method==='POST'?Buffer.concat(chunks):undefined});
      const result=await ingress.handle(request,origin);
      res.writeHead(result.status,Object.fromEntries(result.headers));
      res.end(Buffer.from(await result.arrayBuffer()));
    } catch { if (!res.headersSent) end(500);else res.end(); }
  });
  server.listen(0,'127.0.0.1');
  await once(server,'listening');
  const address=server.address();
  if (!address || typeof address==='string') throw Error('無法啟動本機測試服務');
  origin='http://127.0.0.1:'+address.port;
  return {
    origin,log:ingress.log,counters:ingress.counters,drain:ingress.drain,
    async close() {
      await ingress.drain();
      await new Promise<void>(resolve=>server.close(()=>resolve()));
    },
  };
}
