import {randomUUID} from 'node:crypto';
import {DOMParser} from '@xmldom/xmldom';
import {z} from 'zod';
import {Page} from '../../packages/contracts/page.ts';
import {Decision,Message,finish,owns,view,type Principal,type Task} from '../../packages/contracts/task.ts';
import {routeMessage,type Inference} from '../../packages/learning/router.ts';
import {pageOf,validateRows} from '../../packages/learning/workflow.ts';
import {trainingBackend,type Simulation} from '../cms-backend/training.ts';
import {execute} from './execute.ts';
import {conversation} from './conversation.ts';

type Event = {at:number;event:string;actor:string;tenant:string;site:string;taskId?:string;version?:number;line?:number};
export type Settings = {
  authenticate:(token:string)=>Principal|undefined;
  inference?:Inference; retrieve?:Inference['retrieve']; simulation?:Simulation; ttlMs?:number;
};
const json=(status:number,body:unknown)=>Response.json(body,{status,headers:{'Cache-Control':'no-store'}});
const fail=(status:number,error:string)=>json(status,{error});
const parseXml=(text:string)=>new DOMParser({
  onError:()=>{throw Error('工作簿 XML 格式錯誤。');},
}).parseFromString(text,'application/xml');

async function parseInput(req:Request) {
  const type=req.headers.get('Content-Type')??'';
  if (/^application\/json\b/i.test(type)) return {...Message.parse(await req.json()),file:undefined};
  if (!/^multipart\/form-data\b/i.test(type)) throw Error();
  const form=await req.formData();
  if ([...form.keys()].some(k=>!['file','message'].includes(k)) ||
      form.getAll('message').length!==1 || form.getAll('file').length!==1) throw Error();
  const file=form.get('file');
  if (!(file instanceof File) || file.size>512*1024) throw Error();
  return {...Message.parse({message:form.get('message')}),file};
}

export function createIngress(settings:Settings) {
  const tasks=new Map<string,Task>();
  const turns=conversation(settings.ttlMs);
  const backend=trainingBackend(settings.simulation);
  const log:Event[]=[];
  const working=new Set<Promise<void>>();

  async function handle(req:Request,origin:string) {
    const path=new URL(req.url).pathname;
    if (!path.startsWith('/agent/')) return backend.handle(req,path);
    const token=req.headers.get('Authorization')?.match(/^Bearer ([\w-]+)$/)?.[1];
    if (!token) return fail(401,'UNAUTHENTICATED');
    const initial=settings.authenticate(token);
    if (!initial || !initial.actor || !initial.tenant || !initial.site) return fail(401,'UNAUTHENTICATED');
    const owner={actor:initial.actor,tenant:initial.tenant,site:initial.site};
    // Re-resolve the principal. A changed tenant, site, actor or permission
    // invalidates the earlier snapshot, even while work is in progress.
    const current=()=>{
      const who=settings.authenticate(token);
      return who && owns(owner,who)?who:undefined;
    };
    const canRead=()=>current()?.canRead===true && owner.tenant==='demo' && owner.site==='training';
    const canCreate=()=>current()?.canCreate===true;
    const mayWrite=(language:string)=>{
      const who=current();
      return who?.canCreate===true && Array.isArray(who.locales) && who.locales.includes(language);
    };
    const audit=(event:string,task?:Task,line?:number)=>log.push({
      event,...owner,at:Date.now(),taskId:task?.id,version:task?.version,line,
    });

    if (req.method==='POST' && path==='/agent/messages') {
      const input=await parseInput(req).catch(()=>null);
      if (!input) return fail(400,'INVALID_MESSAGE');
      let route;
      if (input.replyTo) {
        route=turns.complete(input.replyTo,initial,input.message);
        if (!route) return fail(409,'INVALID_FOLLOWUP');
        audit('clarification_completed');
      } else {
        try {
          route=await routeMessage(input.message,input.file,{
            canRead,canCreate,inference:settings.inference,retrieve:settings.retrieve,parseXml,
          });
        } catch {
          audit('inference_unavailable');
          return fail(503,'INFERENCE_UNAVAILABLE');
        }
      }
      if (!current()) return fail(403,'FORBIDDEN');
      audit(route.intent+'.'+route.status);
      if (!input.file && route.status==='needs_input' && canCreate()) {
        return json(200,{...route,...turns.begin(owner,route.rows)});
      }
      if (route.status!=='ready') return json(route.status==='denied'?403:200,route);
      if (!canCreate()) return fail(403,'FORBIDDEN');
      if (!route.rows.every(row=>mayWrite(row.language))) return fail(403,'FORBIDDEN');
      if (validateRows(route.rows).length) return fail(422,'INVALID_ROWS');
      const task:Task={
        id:randomUUID(),owner,version:1,status:'awaiting_approval',expiresAt:Date.now()+(settings.ttlMs??300000),
        items:route.rows.map(row=>({line:row.line,itemKey:randomUUID(),page:Page.parse(pageOf(row))})),results:[],
      };
      tasks.set(task.id,task);
      audit('previewed',task);
      return json(200,view(task));
    }

    const match=path.match(/^\/agent\/tasks\/([\w-]+)(?:\/(decision|reconcile))?$/);
    if (!match) return fail(404,'NOT_FOUND');
    const task=tasks.get(match[1]);
    if (!task || !owns(task.owner,initial)) return fail(404,'NOT_FOUND');
    const canUseTask=()=>task.items.every(item=>mayWrite(item.page.language));
    if (!canUseTask()) return fail(403,'FORBIDDEN');
    const expire=()=>{
      if (task.status==='awaiting_approval' && Date.now()>=task.expiresAt) {
        task.status='expired';audit('expired',task);
      }
    };
    expire();
    if (req.method==='GET' && !match[2]) return json(200,view(task));
    if (req.method!=='POST' || !match[2]) return fail(405,'METHOD_NOT_ALLOWED');
    if (!/^application\/json\b/i.test(req.headers.get('Content-Type')??'')) return fail(415,'EXPECTED_JSON');
    const body=await req.json().catch(()=>null);
    if (!canUseTask() || !current()?.canApprove) return fail(403,'FORBIDDEN');
    expire();
    if (match[2]==='reconcile') {
      if (!z.strictObject({version:z.literal(task.version)}).safeParse(body).success ||
          task.status!=='needs_reconciliation') return fail(409,'STALE');
      const used=new Set(task.results.filter(r=>r.status==='succeeded').map(r=>r.pageId));
      for (const [index,result] of task.results.entries()) {
        if (result.status!=='unknown') continue;
        const receipt=backend.lookup(task.owner,task.items[index]);
        if (receipt && !used.has(receipt.pageId)) {
          task.results[index]={line:result.line,status:'succeeded',pageId:receipt.pageId};
          used.add(receipt.pageId);
        }
      }
      finish(task);audit('reconciled',task);
      return json(200,view(task));
    }
    const input=Decision.safeParse(body);
    if (!input.success) return fail(400,'INVALID_DECISION');
    if (input.data.version!==task.version || task.status!=='awaiting_approval') return fail(409,'STALE');
    if (input.data.decision==='cancel') {
      task.status='cancelled';audit('cancelled',task);
      return json(200,view(task));
    }
    // No await in this claim. Across processes/hosts replace this critical
    // section with a checked DB transition, approval record and durable job.
    try {settings.simulation?.journal?.plan(task.items);}
    catch {
      task.status='cancelled';audit('checkpoint_failed',task);
      return fail(503,'CHECKPOINT_FAILED');
    }
    task.status='running';
    audit('approved',task);
    const active=()=>task.status==='running' && Date.now()<task.expiresAt &&
      canUseTask() && current()?.canApprove===true;
    const job=execute(task,origin,backend,active,(event,line)=>audit(event,task,line))
      .then(()=>{audit('finished',task);})
      .catch(()=>{audit('worker_interrupted',task);})
      .finally(()=>{working.delete(job);});
    working.add(job);
    return json(202,view(task));
  }
  return {
    handle,log,
    drain:()=>Promise.all([...working]),
    counters:()=>({...backend.counters(),tasks:tasks.size,tools:log.filter(e=>e.event==='tool_called').length}),
  };
}
