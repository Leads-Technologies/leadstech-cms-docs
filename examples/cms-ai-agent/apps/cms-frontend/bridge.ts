import {randomUUID} from 'node:crypto';
import {once} from 'node:events';
import {readFile} from 'node:fs/promises';
import {createServer} from 'node:http';
import ts from 'typescript';
import {startLab} from '../ai-agent-service/http.ts';

// Single-user, offline training only. A production CMS already has an
// authenticated web tier. Never give the browser the agent or CMS credentials.
export async function startWorkshop(lostReceipt=false) {
  const read=(path:string)=>readFile(new URL(path,import.meta.url));
  const js=ts.transpileModule((await read('main.ts')).toString(),{
    compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ES2022},
  }).outputText;
  const assets=new Map<string,[string,string|Buffer]>([
    ['/', ['text/html; charset=utf-8',await read('index.html')]],
    ['/main.js',['text/javascript; charset=utf-8',js]],
    ['/style.css',['text/css; charset=utf-8',await read('style.css')]],
    ['/guide',['text/plain; charset=utf-8',await read('../../fixtures/editor-guide.md')]],
    ['/pages.txt',['text/plain; charset=utf-8',await read('../../fixtures/pages.txt')]],
    ['/products.xlsx',['application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',await read('../../fixtures/products.xlsx')]],
  ]);
  const token=randomUUID();
  const lab=await startLab({
    authenticate:key=>key===token?{tenant:'demo',site:'training',actor:'editor-1',
      canRead:true,canCreate:true,canApprove:true,locales:['zh-HK','en']}:undefined,
    simulation:lostReceipt?{loseReceiptAtLine:9}:undefined,
  });
  let origin:string;
  const server=createServer(async(req,res)=>{
    const end=(status:number)=>{res.writeHead(status);res.end();};
    res.setHeader('Cache-Control','no-store');
    res.setHeader('Content-Security-Policy',"default-src 'none'; style-src 'self'; script-src 'self'; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'");
    res.setHeader('X-Content-Type-Options','nosniff');
    res.setHeader('Cross-Origin-Resource-Policy','same-origin');
    res.setHeader('Referrer-Policy','same-origin');
    try {
      if (req.headers.host!==new URL(origin).host || req.headers.authorization ||
          (req.headers.origin && req.headers.origin!==origin)) return end(403);
      const path=req.url??'';
      const asset=assets.get(path);
      if (asset && req.method==='GET') {
        res.writeHead(200,{'Content-Type':asset[0]});
        return res.end(asset[1]);
      }
      // Never proxy a user-selected URL or expose the internal grant and CMS routes.
      const task=path.match(/^\/agent\/tasks\/[a-f0-9-]{36}(?:\/(decision|reconcile))?$/);
      if (!task && path!=='/agent/messages') return end(404);
      const post=!task || !!task[1];
      if (req.method!==(post?'POST':'GET')) return end(405);
      if (req.headers['x-lab-request']!=='1' || (post && req.headers.origin!==origin) ||
          (req.headers['sec-fetch-site'] && req.headers['sec-fetch-site']!=='same-origin')) return end(403);
      const headers=new Headers({Authorization:'Bearer '+token});
      let body:Buffer<ArrayBuffer>|undefined;
      if (post) {
        const type=req.headers['content-type']??'';
        const json=/^application\/json(?:\s*;|$)/i.test(type);
        const form=/^multipart\/form-data\s*;/i.test(type);
        if (!json && !(form && !task)) return end(415);
        headers.set('Content-Type',type);
        const chunks:Buffer[]=[];
        let size=0;
        for await (const chunk of req) {
          size+=chunk.length;
          if (size>768*1024) return end(413);
          chunks.push(chunk);
        }
        body=Buffer.concat(chunks);
      }
      const reply=await fetch(lab.origin+path,{
        method:req.method,headers,body,redirect:'error',signal:AbortSignal.timeout(15000),
      });
      const data=await reply.text();
      const {tools,cmsRequests,commits}=lab.counters();
      const discoveries=lab.log.filter(event=>event.event==='tools_discovered').length;
      res.writeHead(reply.status,{
        'Content-Type':'application/json; charset=utf-8',
        'X-Lab-Discoveries':discoveries,
        'X-Lab-Tools':tools,'X-Lab-Requests':cmsRequests,'X-Lab-Commits':commits,
      });
      res.end(data);
    } catch { if (!res.headersSent) end(502); else res.end(); }
  });
  try {
    server.listen(0,'127.0.0.1');
    await once(server,'listening');
    const address=server.address();
    if (!address || typeof address==='string') throw Error('無法啟動本機網頁');
    origin='http://127.0.0.1:'+address.port;
  } catch(error) {server.close();await lab.close();throw error;}
  return {
    origin, counters:lab.counters,
    async close(){
      await new Promise<void>(resolve=>server.close(()=>resolve()));
      await lab.close();
    },
  };
}
