import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync,mkdtempSync,readFileSync,rmSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {journal,recover} from '../apps/cases/journal.ts';
import {createIngress} from '../apps/ai-agent-service/ingress.ts';
import {demoPage} from '../packages/contracts/page.ts';
import {example} from '../packages/learning/workflow.ts';

test('Case 3 · 跨程序紀錄區分快照缺漏、明確衝突與已提交，不會在核對時更改',t=>{
  const root=mkdtempSync(join(tmpdir(),'operator-'));
  t.after(()=>rmSync(root,{recursive:true,force:true}));
  const log=journal(root);
  const path=join(root,log.id+'.sqlite');
  assert(!existsSync(path));
  const plan=[1,2,3].map(line=>({line,itemKey:'op-'+line,page:demoPage}));
  log.plan(plan);
  log.record('op-1','pg-1001');
  log.record('op-2',null);
  assert.throws(()=>log.record('op-1','pg-1002'));
  assert.throws(()=>log.record('op-4','pg-1003'));
  log.close();
  const before=readFileSync(path);
  assert(!before.includes(demoPage.content) && !before.includes(demoPage.title));
  assert.deepEqual(recover(log.id,root),{succeeded:1,failed:1,unknown:1,results:[
    {line:1,status:'succeeded',pageId:'pg-1001'},
    {line:2,status:'failed',code:'CONFLICT'},
    {line:3,status:'unknown',code:'UNKNOWN'},
  ]});
  assert.throws(()=>recover('../file',root));
  assert.deepEqual(readFileSync(path),before);
});

test('Case 3 · 寫入已批計劃失敗時終止，不會啟動 MCP',async()=>{
  const lab=createIngress({
    authenticate:()=>({actor:'editor',site:'training',tenant:'demo',
      canCreate:true,canRead:true,canApprove:true,locales:['en']}),
    simulation:{journal:{plan:()=>{throw Error('disk');},record:()=>assert.fail()}},
  });
  const origin='http://127.0.0.1:1';
  const post=(path:string,body:object)=>lab.handle(new Request(origin+path,{
    headers:{Authorization:'Bearer editor','Content-Type':'application/json'},method:'POST',body:JSON.stringify(body),
  }),origin);
  const {taskId}=await (await post('/agent/messages',{message:example})).json();
  const failed=await post('/agent/tasks/'+taskId+'/decision',{decision:'approve',version:1});
  assert.equal(failed.status,503);
  assert.equal((await failed.json()).error,'CHECKPOINT_FAILED');
  assert.deepEqual(lab.counters(),{tools:0,commits:0,tasks:1,cmsRequests:0});
});
