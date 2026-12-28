import { Agent, Runner } from '@openai/agents';
import { z } from 'zod';

const model = process.env.OPENAI_MODEL;
if (!model) throw new Error('請設定 OPENAI_MODEL');
const Proposal = z.object({
  intent: z.enum(['knowledge','create','update','clarify','unsupported']),
  title: z.string().nullable(),
  language: z.string().nullable(),
  content: z.string().nullable(),
});
const assistant = new Agent({
  name: 'CMS draft planner',
  model,
  modelSettings: {store:false},
  instructions: [
    '只抽取明示的頁面欄位。缺漏填 null，要求操作教學時選 knowledge。',
    '新草稿選 create，修改既有頁面選 update，歧義選 clarify。發佈及刪除選 unsupported。不執行工具。',
  ].join('\n'),
  outputType: Proposal,
});
const runner = new Runner({tracingDisabled:true});
const result = await runner.run(assistant, '請建立 About Us 頁面', {maxTurns: 2});
const checked = Proposal.safeParse(result.finalOutput);
if (!checked.success) throw new Error('模型沒有提供可用計劃');
console.log(checked.data);
