import {z} from 'zod';
import {Page,Receipt} from './page.ts';

export const Message = z.strictObject({message:z.string().max(55000),replyTo:z.uuid().optional()});
export const Decision = z.strictObject({
  version:z.number().int().positive(), decision:z.enum(['approve','cancel']),
});
export type Principal = {
  tenant:string; site:string; actor:string;
  canRead:boolean; canCreate:boolean; canApprove:boolean; locales:readonly string[];
};
export type Owner = Pick<Principal,'tenant'|'site'|'actor'>;
export function owns(owner:Owner, who:Principal) {
  return who.tenant===owner.tenant && who.site===owner.site && who.actor===owner.actor;
}
export type Item = {line:number; itemKey:string; page:Page};
export const ToolResult = z.discriminatedUnion('ok',[
  z.strictObject({ok:z.literal(true),receipt:Receipt}),
  z.strictObject({ok:z.literal(false),code:z.enum(['UNKNOWN','FORBIDDEN','CONFLICT','INVALID_INPUT'])}),
]);
type Failure = 'FORBIDDEN'|'CONFLICT'|'INVALID_INPUT'|'NOT_SENT';
export type Outcome =
  | {line:number;status:'succeeded';pageId:string}
  | {line:number;status:'failed';code:Failure}
  | {line:number;status:'unknown';code:'UNKNOWN'};
export type Task = {
  id:string; owner:Owner; version:number; expiresAt:number;
  status:'awaiting_approval'|'running'|'cancelled'|'expired'|'succeeded'|'needs_reconciliation'|'partial'|'failed';
  items:Item[]; results:Outcome[];
};
export function finish(task:Task) {
  if (task.results.length!==task.items.length ||
      task.items.some((item,i)=>item.line!==task.results[i]?.line)) throw Error('逐行紀錄不完整');
  const successes=task.results.filter(r=>r.status==='succeeded');
  if (task.results.some(r=>r.status==='unknown')) task.status='needs_reconciliation';
  else if (!successes.length) task.status='failed';
  else task.status=successes.length===task.items.length?'succeeded':'partial';
}

export function view(task:Task) {
  const {id,version,status,owner,expiresAt,results}=task;
  return {intent:'create',taskId:id,version,site:owner.site,expiresAt,status,
    items:task.items.map(({line,page})=>({line,tool:'create_page',arguments:page})),
    succeeded:results.filter(r=>r.status==='succeeded').length,
    failed:results.filter(r=>r.status==='failed').length,
    unknown:results.filter(r=>r.status==='unknown').length,
    remaining:task.items.length-results.length,results};
}
