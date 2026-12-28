import {randomUUID} from 'node:crypto';
import {createInterface} from 'node:readline';
import {parseArgs} from 'node:util';
import {zodTextFormat} from 'openai/helpers/zod';
import {toResponseInputItems} from 'openai/lib/responses/ResponseInputItems';
import {z} from 'zod';
import {Page, samePage} from '../../packages/contracts/page.ts';
import {createPage} from '../../packages/integration/create-page.ts';
import {parseInstruction, pageOf} from '../../packages/learning/workflow.ts';
import {demoGrant, startDemoCms} from '../cms-backend/demo-cms.ts';
import {errorCode, modelFor, responseWith, runMain, textReply, type Model} from './model.ts';

export const tool = {
  type: 'function' as const, name: 'create_page', strict: true,
  description: '提議建立一份新草稿。只使用指定內容，English 對應 en。模型不能批准或發佈。',
  parameters: {
    type: 'object', additionalProperties: false,
    required: ['title', 'language', 'content'],
    properties: {
      title: {type: 'string'}, language: {type: 'string', enum: ['en', 'zh-HK']},
      content: {type: 'string'},
    },
  },
};
const Acknowledgement = z.strictObject({pageId: z.string(), status: z.literal('draft')});
type Approval = (page: Readonly<Page>) => Promise<boolean>;

// The backend is a real local HTTP server, scoped to this one approved draft.
async function saveDraft(page: Page) {
  const grant = {...demoGrant(), approvedPage: page, itemKey: randomUUID()};
  const server = await startDemoCms(grant);
  try {
    return await createPage(page, {
      authorize: async () => grant, endpoint: server.endpoint, send: request => fetch(request),
    });
  } finally {
    server.close();
  }
}

export async function createSingle(
  {api, model}: Model, message: string, approve: Approval, submit = saveDraft,
) {
  // A small teaching grammar gives us independent evidence for all three fields.
  let rows;
  try { rows = parseInstruction(message); } catch { return {status: 'invalid'} as const; }
  if (rows.length !== 1) return {status: 'invalid'} as const;
  const expected = Page.safeParse(pageOf(rows[0]));
  if (!expected.success) return {status: 'needs_input'} as const;
  const input = [{role: 'user' as const, content: message}];
  const first = await api.responses.create({
    model, input, store: false, tools: [tool], tool_choice: 'required',
    parallel_tool_calls: false, include: ['reasoning.encrypted_content'],
  });
  const calls = first.output.filter(item => item.type === 'function_call');
  const call = calls[0];
  if (first.status !== 'completed' || calls.length !== 1 || call?.name !== tool.name ||
      !call.call_id?.trim()) return {status: 'invalid'} as const;
  let args: unknown;
  try { args = JSON.parse(call.arguments); } catch { return {status: 'invalid'} as const; }
  const parsed = Page.safeParse(args);
  if (!parsed.success || !samePage(parsed.data, expected.data)) return {status: 'invalid'} as const;
  const page = Object.freeze(parsed.data);
  if (!await approve(page)) return {status: 'cancelled'} as const;

  // Once dispatched, a missing receipt must never cause an automatic second POST.
  const outcome = await submit(page).catch(() => null);
  if (!outcome || (!outcome.ok && outcome.code === 'UNKNOWN')) {
    return {status: 'needs_reconciliation'} as const;
  }
  if (!outcome.ok) return {status: 'rejected', code: outcome.code} as const;
  const receipt = outcome.receipt;
  const safe = {pageId: receipt.pageId, status: receipt.status};
  try {
    const final = await api.responses.parse({
      model, store: false, instructions: '只按工具回執回傳原有 pageId 和 status。',
      input: [...input, ...toResponseInputItems(first.output),
        {type: 'function_call_output', call_id: call.call_id, output: JSON.stringify(safe)}],
      text: {format: zodTextFormat(Acknowledgement, 'draft_receipt')},
    });
    const ack = Acknowledgement.safeParse(final.output_parsed);
    if (final.status === 'completed' && ack.success && ack.data.pageId === receipt.pageId &&
        ack.data.status === receipt.status) {
      return {status: 'succeeded', receipt, confirmation: 'verified'} as const;
    }
  } catch (error) {
    console.error('確認回覆未能完成', errorCode(error));
  }
  return {status: 'succeeded', receipt, confirmation: 'receipt_only'} as const;
}

// A fixture for both rounds. The second response echoes the actual tool result.
export function proposal(page: unknown) {
  return {
    type: 'function_call', name: tool.name, call_id: 'call_demo', id: 'fc_demo',
    status: 'completed', arguments: JSON.stringify(page),
  };
}
export function singleFixture(page: unknown) {
  return (body: Record<string, unknown>) => {
    const last = z.array(z.unknown()).parse(body.input).at(-1);
    const result = z.object({type: z.literal('function_call_output'),
      call_id: z.literal('call_demo'), output: z.string()}).safeParse(last);
    return result.success ? textReply(JSON.parse(result.data.output)) : responseWith([proposal(page)]);
  };
}

runMain(import.meta.url, async () => {
  const {values} = parseArgs({options: {live: {type: 'boolean'}, message: {type: 'string'}}});
  let message = values.message ?? 'Create an English About Us page.';
  const reader = createInterface({input: process.stdin, terminal: !!process.stdin.isTTY});
  const lines = reader[Symbol.asyncIterator]();
  const ask = async (prompt: string) => {
    process.stdout.write(prompt);
    return (await lines.next()).value?.trim() ?? '';
  };
  try {
    console.log('虛構教學站 training，僅建立本機草稿。', message);
    const rows = parseInstruction(message);
    if (rows.length !== 1) throw Error('Expected one page');
    if (!rows[0].content) {
      const content = await ask('請提供草稿內文，留空停止 > ');
      message += /^create |^please create /i.test(message) ? ' Content: ' + content : '，內容：' + content;
    }
    const page = pageOf(parseInstruction(message)[0]);
    const result = await createSingle(modelFor(!!values.live, singleFixture(page)), message, async preview => {
      console.log('預覽 v1', JSON.stringify(preview));
      return await ask('輸入 APPROVE v1 建立這份草稿，其他輸入取消 > ') === 'APPROVE v1';
    });
    console.log(JSON.stringify(result));
  } finally {
    reader.close();
  }
});
