import OpenAI from 'openai';
import { zodTextFormat } from 'openai/helpers/zod';
import { z } from 'zod';

const Candidate = z.object({
  intent: z.enum(['knowledge','create','update','clarify','unsupported']),
  title: z.string().nullable(),
  language: z.string().nullable(),
  content: z.string().nullable(),
});

export async function extract(input: string, model: string) {
  const reply = await new OpenAI().responses.parse({
    store: false,
    model,
    instructions: '只抽取明示資料，缺值用 null。問方法屬 knowledge。新增用 create，改舊頁用 update，歧義用 clarify，刪除及發佈用 unsupported。',
    input,
    text: {format: zodTextFormat(Candidate, 'cms_candidate')},
  });
  if (reply.status !== 'completed' || !reply.output_parsed) {
    throw new Error('無可用候選資料，停止後續操作');
  }
  return reply.output_parsed;
}

const Page = z.strictObject({
  title: z.string().trim().min(1).max(100),
  language: z.enum(['zh-HK', 'en']),
  content: z.string().trim().min(1).max(5000),
});

function review(candidate: z.infer<typeof Candidate>) {
  const {intent, ...fields} = candidate;
  if (intent === 'update') return {route: 'not_enabled'};
  if (intent !== 'create') return {route: intent};
  const checked = Page.safeParse(fields);
  if (!checked.success) {
    return {route: 'needs_input', fields: checked.error.issues.map(i => i.path[0])};
  }
  return {route: 'ready', page: checked.data};
}

// 教學 CLI 呼叫範例
const model=process.env.OPENAI_MODEL;
if(!model) throw new Error('請設定 OPENAI_MODEL');
const proposal=await extract('請建立 About Us 頁面', model);
console.log(proposal, review(proposal));
