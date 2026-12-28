import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {traceScenario,type Scenario} from '../apps/cases/trace.ts';

const zero={discoveries:0,tools:0,requests:0,commits:0};
const batch={discoveries:1,tools:10,requests:10,commits:10};
const outcomes:Record<Scenario,[string,typeof zero]>={
  read:['answered',zero],
  single:['succeeded',{discoveries:1,tools:1,requests:1,commits:1}],
  bulk:['succeeded',batch],
  mixed:['stopped',zero],
  cancel:['cancelled',zero],
  lost:['succeeded',batch],
  conflict:['failed',{discoveries:2,tools:2,requests:2,commits:1}],
};

test('導讀的七組快照可從零重播，HTTP、MCP 和 CMS 計數逐步一致',async()=>{
  const snapshots=JSON.parse(await readFile(new URL('../fixtures/architecture.json',import.meta.url),'utf8'));
  const reports=[];
  for (const id of Object.keys(outcomes) as Scenario[]) {
    const report=await traceScenario(id);
    const {frames}=report;
    const end=frames.at(-1)!;
    assert.deepEqual([end.status,end.counters],outcomes[id],id);
    assert.deepEqual(frames[0].counters,zero,id);
    assert(frames.every(f=>f.http===(f.status==='running'?202:200)));
    assert(frames.every(f=>f.status==='running'?!f.counters:!!f.counters));
    for (const {step,body} of frames) {
      if (step==='read') assert.equal(body,null);
      if (step==='approve'||step==='cancel') assert.deepEqual(body,{version:1,decision:step});
      if (step==='reply') assert.deepEqual(body,{replyTo:'…',message:'Content: Meet our team.'});
      if (step==='file') assert.deepEqual(body,{file:'products.xlsx',message:'請根據附件建立 10 個產品頁面'});
    }
    if (id==='lost') {
      const before=frames.at(-2)!;
      assert.equal(before.status,'needs_reconciliation');
      assert.deepEqual(before.result,{succeeded:9,failed:0,unknown:1});
      assert.deepEqual(end.result,{succeeded:10,failed:0,unknown:0});
      assert.deepEqual(before.counters,end.counters);
    }
    reports.push(report);
  }
  assert(!/Bearer |cmsToken|taskId|questionId|itemKey|actor|tenant|approvedPage|localhost|127\.0\.0\.1/i.test(JSON.stringify(reports)));
  assert.deepEqual(reports,snapshots);
});
