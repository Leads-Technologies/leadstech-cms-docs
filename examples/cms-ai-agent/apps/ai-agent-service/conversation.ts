import {randomUUID} from 'node:crypto';
import {owns,type Owner,type Principal} from '../../packages/contracts/task.ts';
import {validateRows,type Row} from '../../packages/learning/workflow.ts';

type Pending = {owner:Owner; row:Row; expiresAt:number};

// An explicit continuation of one incomplete draft, never chat history as
// authority. A file or a second command cannot supply the missing fields.
export function conversation(ttlMs=300_000) {
  const pending=new Map<string,Pending>();
  function expire() {
    const now=Date.now();
    for (const [id,p] of pending) if (now>=p.expiresAt) pending.delete(id);
  }
  function begin(owner:Owner,rows:Row[]) {
    expire();
    if (pending.size>=64 || rows.length!==1) return;
    const [row]=rows;
    if (row.content || validateRows([{...row,language:row.language||'en',content:'x'}]).length) return;
    const questionId=randomUUID();
    const expiresAt=Date.now()+ttlMs;
    pending.set(questionId,{owner,row:{...row},expiresAt});
    const hint=row.language?'Content: Meet our team.':'語言 en，內容：Meet our team.';
    return {questionId,expiresAt,hint};
  }
  function complete(replyTo:string,who:Principal,text:string) {
    expire();
    const p=pending.get(replyTo);
    if (!p || !owns(p.owner,who)) return;
    // Claim and consume synchronously, including a malformed answer.
    pending.delete(replyTo);
    const fill=p.row.language
      ? text.trim().match(/^(?:Content|內容)\s*[:：]\s*(.+)$/iu)
      : text.trim().match(/^語言\s+(en|zh-HK)\s*[,，]\s*內容\s*[:：]\s*(.+)$/u);
    if (!fill) return;
    const row={...p.row,language:p.row.language||fill[1],content:fill.at(-1)!.trim()};
    if (validateRows([row]).length) return;
    return {intent:'create' as const,status:'ready' as const,rows:[row],message:'核對補充後的完整草稿。',issues:[]};
  }
  return {begin,complete};
}
