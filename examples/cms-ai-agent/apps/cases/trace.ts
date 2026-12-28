import assert from 'node:assert/strict';
import {setTimeout as wait} from 'node:timers/promises';
import {pathToFileURL} from 'node:url';
import {z} from 'zod';
import {Decision,Message} from '../../packages/contracts/task.ts';
import {startWorkshop} from '../cms-frontend/bridge.ts';

// Fixed, fictional inputs only. The CLI acts as the browser, using the same
// HTTP bridge as main.ts. It never receives the grant or the backend token.
const scenarios = {
  read: '如何建立多語言頁面？',
  single: 'Create an English About Us page.',
  bulk: '幫我建立 10 個產品頁面',
  mixed: '如何建立頁面？再幫我建立 About Us 頁面。',
  cancel: '建立一個 About Us 頁面，語言 en，內容：Meet our team.',
  lost: '請根據附件建立 10 個產品頁面',
  conflict: '建立一個 About Us 頁面，語言 en，內容：Meet our team.',
} as const;
export type Scenario = keyof typeof scenarios;
const replySchema = z.object({
  intent:z.enum(['knowledge','create','clarify']),
  status:z.enum(['answered','needs_input','needs_file','stopped','awaiting_approval',
    'cancelled','running','succeeded','needs_reconciliation','failed']),
  questionId:z.uuid().optional(), taskId:z.uuid().optional(), version:z.literal(1).optional(),
  source:z.string().optional(), suggestedMessage:z.string().optional(),
  succeeded:z.number().int().optional(), failed:z.number().int().optional(), unknown:z.number().int().optional(),
  items:z.array(z.object({line:z.number().int()})).optional(),
});
type Step = 'ask'|'reply'|'file'|'approve'|'cancel'|'read'|'reconcile';
// Only the fixed lab input may be published. Keep random identifiers, files,
// headers and server-only fields out of the documentation snapshots.
function sampleBody(step:Step,body?:object) {
  if (step==='read') return null;
  if (step==='file') {
    assert(body instanceof FormData);
    const file=body.get('file');
    assert(file instanceof File && file.name==='products.xlsx');
    return {message:z.string().parse(body.get('message')),file:file.name};
  }
  if (step==='ask'||step==='reply') {
    const input=Message.parse(body);
    return input.replyTo?{message:input.message,replyTo:'…'}:{message:input.message};
  }
  if (step==='reconcile') return z.strictObject({version:z.literal(1)}).parse(body);
  return Decision.parse(body);
}
type Frame = {
  step:Step; body:ReturnType<typeof sampleBody>; http:number; intent:string; status:string; count?:number; source?:string;
  result?:{succeeded:number;failed:number;unknown:number};
  counters?:{discoveries:number;tools:number;requests:number;commits:number};
};

export async function traceScenario(id:Scenario) {
  const app=await startWorkshop(id==='lost');
  const frames:Frame[]=[];
  const message=scenarios[id];
  try {
    async function request(step:Step,path:string,body?:object) {
      const headers=new Headers({'X-Lab-Request':'1',Origin:app.origin});
      if (body && !(body instanceof FormData)) headers.set('Content-Type','application/json');
      const res=await fetch(app.origin+path,{
        headers,method:body?'POST':'GET',body:body instanceof FormData?body:JSON.stringify(body),
        redirect:'error',signal:AbortSignal.timeout(18000),
      });
      assert(res.ok,step+' HTTP '+res.status);
      const data=replySchema.parse(await res.json());
      const {intent,status,items,succeeded,failed,unknown,source}=data;
      // Polling frequency and the worker's progress at HTTP 202 are variable.
      // Record the acceptance, then just the final observed snapshot.
      if (step==='read' && status==='running') return data;
      const frame:Frame={step,body:sampleBody(step,body),http:res.status,intent,status};
      if (source) frame.source=source;
      if (items) frame.count=items.length;
      if (status!=='running') {
        const counter=(name:string)=>{
          const value=res.headers.get('X-Lab-'+name);
          assert(value!==null && /^\d+$/.test(value));
          return Number(value);
        };
        frame.counters={discoveries:counter('Discoveries'),tools:counter('Tools'),
          requests:counter('Requests'),commits:counter('Commits')};
        if (succeeded!==undefined && failed!==undefined && unknown!==undefined && succeeded+failed+unknown) {
          frame.result={succeeded,failed,unknown};
        }
      }
      frames.push(frame);
      return data;
    }
    const submit=(text:string)=>request('ask','/agent/messages',{message:text});
    async function attach(text:string) {
      const file=await fetch(app.origin+'/products.xlsx');
      assert(file.ok);
      const form=new FormData();
      form.set('message',text);
      form.set('file',await file.blob(),'products.xlsx');
      return request('file','/agent/messages',form);
    }
    async function decide(preview:z.infer<typeof replySchema>,decision:'approve'|'cancel') {
      assert(preview.status==='awaiting_approval' && preview.taskId && preview.version);
      const path='/agent/tasks/'+preview.taskId;
      const version=preview.version;
      const accepted=await request(decision,path+'/decision',{version,decision});
      if (decision==='cancel') return;
      assert.equal(accepted.status,'running');
      const deadline=Date.now()+60000;
      while (Date.now()<deadline) {
        await wait(100);
        const snapshot=await request('read',path);
        if (snapshot.status==='running') continue;
        if (snapshot.status==='needs_reconciliation') await request('reconcile',path+'/reconcile',{version});
        return;
      }
      throw Error('讀取任務逾時，停止追蹤。');
    }
    let response=id==='lost'?await attach(message):await submit(message);
    if (id==='single') {
      assert(response.questionId);
      response=await request('reply','/agent/messages',{replyTo:response.questionId,message:'Content: Meet our team.'});
    }
    if (id==='bulk') {
      assert(response.suggestedMessage);
      response=await attach(response.suggestedMessage);
    }
    // Approval is scripted for these self-contained test fixtures only.
    if (id!=='read' && id!=='mixed') await decide(response,id==='cancel'?'cancel':'approve');
    if (id==='conflict') await decide(await submit(message),'approve');
    return {id,message,frames};
  } finally {await app.close();}
}

if (process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) {
  const args=process.argv.slice(2);
  const keys=Object.keys(scenarios) as Scenario[];
  const names=args.filter(arg=>arg!=='--json');
  assert(names.every(name=>Object.hasOwn(scenarios,name)),'可選情境為 '+keys.join(', '));
  const reports=[];
  for (const key of keys.filter(id=>!names.length||names.includes(id))) {
    const report=await traceScenario(key);
    if (args.includes('--json')) reports.push(report);
    else {
      console.log(key+'　'+report.message);
      console.table(report.frames.map(({step,http,intent,status,counters,result})=>({
        step,http,intent,status,...counters,...result,
      })));
    }
  }
  if (args.includes('--json')) console.log(JSON.stringify(reports,null,2));
}
