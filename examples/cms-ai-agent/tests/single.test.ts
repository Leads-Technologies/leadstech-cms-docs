import test from 'node:test';
import assert from 'node:assert/strict';
import {createSingle, proposal, singleFixture, tool} from '../apps/cases/single.ts';
import {modelFor, responseWith, textReply} from '../apps/cases/model.ts';
import {demoPage, type Page} from '../packages/contracts/page.ts';
import {createPage} from '../packages/integration/create-page.ts';
import {demoGrant} from '../apps/cms-backend/demo-cms.ts';

const incomplete = 'Create an English About Us page.';
const message = incomplete + ' Content: Meet our team.';
const receipt = {pageId: 'pg-1001', status: 'draft', title: 'About Us', language: 'en'} as const;
const yes = async () => true;

test('Case 2 · SDK 提案經確認走真正的本機 HTTP，再以原 call_id 回報受限回執', async () => {
  const requests: Record<string, unknown>[] = [];
  const model = modelFor(false, body => {
    requests.push(body);
    return singleFixture(demoPage)(body);
  });
  let approvals = 0;
  const result = await createSingle(model, message, async page => {
    assert.deepEqual(page, demoPage);
    assert(Object.isFrozen(page));
    approvals++;
    return true;
  });
  assert.equal(approvals, 1);
  assert.deepEqual(result, {status: 'succeeded', receipt, confirmation: 'verified'});
  assert.equal(requests.length, 2);
  assert.deepEqual(requests[0].tools, [tool]);
  assert.equal(requests[0].parallel_tool_calls, false);
  assert.equal(requests[1].tools, undefined);
  const input = requests[1].input as Record<string, unknown>[];
  assert.equal(input[1].type, 'function_call');
  const last = input.at(-1)!;
  assert.equal(last.type, 'function_call_output');
  assert.equal(last.call_id, input[1].call_id);
  assert.deepEqual(JSON.parse(String(last.output)), {pageId: 'pg-1001', status: 'draft'});
  assert(!/Bearer|cmsToken|itemKey|approvedPage/.test(JSON.stringify(requests)));
});
test('Case 2 · 缺內文、錯誤工具、無效或多份提案、非原文和取消，均無提交', async () => {
  let posts = 0;
  const submit = async () => {posts++; return {ok: true, receipt} as const;};
  const p = proposal(demoPage);
  for (const calls of [[], [p, p], [{...p, name: 'publish'}], [{...p, arguments: '{'}],
    [proposal({...demoPage, admin: true})], [proposal({...demoPage, title: 'Other'})],
    [proposal({...demoPage, language: 'fr'})], [proposal({...demoPage, content: ''})]]) {
    const model = modelFor(false, () => responseWith(calls));
    assert.equal((await createSingle(model, message, yes, submit)).status, 'invalid');
  }
  const model = modelFor(false, singleFixture(demoPage));
  assert.equal((await createSingle(model, incomplete, yes, submit)).status, 'needs_input');
  assert.equal((await createSingle(model, 'How to create a page?', yes, submit)).status, 'invalid');
  assert.equal((await createSingle(model, message, async () => false, submit)).status, 'cancelled');
  assert.equal(posts, 0);
});
test('Case 2 · 回執失去或不符時停下，生成確認失敗時沿用權威回執，不重送', async () => {
  let posts = 0;
  const model = modelFor(false, body => body.tools
    ? responseWith([proposal(demoPage)]) : textReply({status: 'draft', pageId: 'fake'}));
  function submit(page: Page) {
    return createPage(page, {
      authorize: async () => demoGrant(), endpoint: new URL('http://127.0.0.1:1/cms/pages'),
      send: async req => {
        assert.equal(req.method, 'POST');
        assert.equal(req.headers.get('Idempotency-Key'), 't-42.v2.row-1');
        assert.deepEqual(await req.json(), demoPage);
        posts++;
        return Response.json({...receipt, title: 'Other'}, {status: 201});
      },
    });
  }
  const uncertain = await createSingle(model, message, yes, submit);
  assert.equal(uncertain.status, 'needs_reconciliation');
  assert.equal(posts, 1);
  const saved = await createSingle(model, message, yes, async () => {
    posts++;
    return {ok: true, receipt} as const;
  });
  assert.deepEqual(saved, {status: 'succeeded', confirmation: 'receipt_only', receipt});
  assert.equal(posts, 2);
  const rejected = await createSingle(model, message, yes, async () => ({ok: false, code: 'CONFLICT'}));
  assert.deepEqual(rejected, {status: 'rejected', code: 'CONFLICT'});
});
