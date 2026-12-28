import {randomUUID} from 'node:crypto';
import {closeSync, lstatSync, mkdirSync, openSync} from 'node:fs';
import {join} from 'node:path';
import {DatabaseSync} from 'node:sqlite';
import {z} from 'zod';
import type {Item, Outcome} from '../../packages/contracts/task.ts';

const file=(root:string,id:string)=>join(root,z.uuid().parse(id)+'.sqlite');

// One trusted, local exercise and one batch per database. Never save the
// file, draft body, authorisation grant or API key. No database before approval.
export function journal(root='.lab-data') {
  const id=randomUUID();
  let db:DatabaseSync|undefined;
  function plan(items:readonly Item[]) {
    if (db || !items.length || items.length>10) throw Error('無效的批次');
    mkdirSync(root,{recursive:true,mode:0o700});
    if (!lstatSync(root).isDirectory()) throw Error('練習目錄不符');
    const path=file(root,id);
    closeSync(openSync(path,'wx',0o600));
    db=new DatabaseSync(path);
    db.exec(`BEGIN IMMEDIATE;
      CREATE TABLE plan (op TEXT PRIMARY KEY, line INTEGER UNIQUE NOT NULL) STRICT;
      CREATE TABLE ledger (op TEXT PRIMARY KEY REFERENCES plan(op), page_id TEXT UNIQUE) STRICT;`);
    try {
      const put=db.prepare('INSERT INTO plan (op, line) VALUES (?, ?)');
      for (const item of items) put.run(item.itemKey,item.line);
      db.exec('COMMIT');
    } catch (error) {
      db.exec('ROLLBACK');
      throw error;
    }
    console.log('跨程序核對指令　npm run case:3 -- --recover '+id);
  }
  function record(itemKey:string,pageId:string|null) {
    if (!db) throw Error('尚未批准');
    // Null is an explicit conflict. No matching row means no known result.
    db.prepare('INSERT INTO ledger (op, page_id) VALUES (?, ?)').run(itemKey,pageId);
  }
  return {id,plan,record,close:()=>db?.close()};
}

const entries=z.array(z.object({line:z.number().int().positive(),seen:z.union([z.literal(0),z.literal(1)]),
  pageId:z.string().regex(/^pg-\d+$/).nullable()})).min(1).max(10);

// Read-only recovery. This process has no MCP Client, CMS API or credentials.
export function recover(id:string,root='.lab-data') {
  const path=file(root,id);
  if (!lstatSync(root).isDirectory() || !lstatSync(path).isFile()) throw Error('找不到練習紀錄');
  const db=new DatabaseSync(path,{readOnly:true});
  try {
    const rows=entries.parse(db.prepare(`SELECT p.line, l.op IS NOT NULL AS seen, l.page_id AS pageId
      FROM plan p LEFT JOIN ledger l ON l.op=p.op ORDER BY p.line`).all());
    const results:Outcome[]=rows.map(({line,seen,pageId}):Outcome=>{
      if (!seen) return {line,status:'unknown',code:'UNKNOWN'};
      if (!pageId) return {line,status:'failed',code:'CONFLICT'};
      return {line,status:'succeeded',pageId};
    });
    const count=(status:Outcome['status'])=>results.filter(r=>r.status===status).length;
    return {succeeded:count('succeeded'),failed:count('failed'),unknown:count('unknown'),results};
  } finally { db.close(); }
}
