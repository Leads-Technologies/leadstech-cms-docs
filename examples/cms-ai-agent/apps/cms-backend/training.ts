import {randomUUID} from 'node:crypto';
import {Page, Receipt, samePage} from '../../packages/contracts/page.ts';
import type {Item, Owner} from '../../packages/contracts/task.ts';
import type {Grant} from '../../packages/integration/create-page.ts';

type RecordEntry = {page:Page;receipt:ReturnType<typeof Receipt.parse>};
type Validation = {grant:Grant; authorised:()=>boolean};
export type Simulation = {
  loseReceiptAtLine?:number;
  conflictAtLine?:number;
  afterCommit?:()=>void;
  journal?:{plan(items:readonly Item[]):void;record(itemKey:string,pageId:string|null):void};
};

// The maps stand in for a policy service and a CMS with atomic transactions.
// Only the optional CLI journal retains anonymous operation receipts.
export function trainingBackend(simulation:Simulation={}) {
  const operations=new Map<string,RecordEntry>();
  const titles=new Set<string>();
  const scopes=new Map<string,Validation>();
  const tokens=new Map<string,Validation>();
  const key=(o:Owner,itemKey:string)=>JSON.stringify([o.tenant,o.site,o.actor,'create_page',itemKey]);
  const json=(status:number,body:unknown)=>Response.json(body,{status,headers:{'Cache-Control':'no-store'}});
  const deny=()=>json(403,{error:'FORBIDDEN'});
  const current=(v:Validation|undefined):v is Validation=>!!v && v.authorised() && v.grant.expiresAt>Date.now();
  const lineNumbers=new Map<string,number>();
  let attempts=0;
  return {
    // Called only by the trusted workflow, before each authorised item. In a
    // deployment this is an authenticated policy lookup, not an Agent tool.
    activate(scope:string,owner:Owner,item:Item,expiresAt:number,authorised:()=>boolean) {
      const grant:Grant={...owner,action:'create_page',approvedPage:item.page,
        itemKey:item.itemKey,expiresAt,cmsToken:randomUUID()};
      const value={grant,authorised};
      scopes.set(scope,value);
      tokens.set(grant.cmsToken,value);
      lineNumbers.set(grant.cmsToken,item.line);
      return ()=>{
        scopes.delete(scope);
        tokens.delete(grant.cmsToken);
        lineNumbers.delete(grant.cmsToken);
      };
    },
    async handle(request:Request,path:string) {
      const token=request.headers.get('Authorization')?.match(/^Bearer ([\w-]+)$/)?.[1]??'';
      if (request.method==='GET' && path==='/internal/grant') {
        const value=scopes.get(token);
        return current(value)?json(200,value.grant):deny();
      }
      if (request.method!=='POST' || path!=='/cms/pages') return json(404,{error:'NOT_FOUND'});
      attempts++;
      const parsed=Page.safeParse(await request.json().catch(()=>null));
      const value=tokens.get(token);
      // No await between final checks and the write. Use a database transaction
      // with a scoped uniqueness constraint for real concurrent CMS workers.
      if (!current(value)) return deny();
      const grant=value.grant;
      if (!parsed.success) return json(422,{error:'INVALID_INPUT'});
      const page=parsed.data;
      if (request.headers.get('Idempotency-Key')!==grant.itemKey ||
          grant.action!=='create_page' || !samePage(grant.approvedPage,page)) return deny();
      const op=key(grant,grant.itemKey);
      const saved=operations.get(op);
      if (saved) return samePage(saved.page,page)?json(201,saved.receipt):json(409,{error:'CONFLICT'});
      const name=JSON.stringify([grant.tenant,grant.site,page.language,page.title.normalize('NFKC').toLowerCase()]);
      if (titles.has(name) || (simulation.conflictAtLine !== undefined &&
          simulation.conflictAtLine === lineNumbers.get(token))) {
        simulation.journal?.record(grant.itemKey,null);
        return json(409,{error:'CONFLICT'});
      }
      const receipt=Receipt.parse({pageId:'pg-'+(1001+operations.size),status:'draft',title:page.title,language:page.language});
      simulation.journal?.record(grant.itemKey,receipt.pageId);
      operations.set(op,{page,receipt});
      titles.add(name);
      simulation.afterCommit?.();
      if (simulation.loseReceiptAtLine===lineNumbers.get(token)) return json(503,{error:'UNKNOWN'});
      return json(201,receipt);
    },
    // Stand-in for an independently authorised operation ledger, not a tool.
    lookup(owner:Owner,item:Item) {
      const found=operations.get(key(owner,item.itemKey));
      return found && samePage(found.page,item.page)?found.receipt:undefined;
    },
    counters:()=>({cmsRequests:attempts,commits:operations.size}),
  };
}
