import OpenAI from 'openai';
import { toResponseInputItems } from 'openai/lib/responses/ResponseInputItems';
import { z } from 'zod';

const api = new OpenAI();
const model = process.env.OPENAI_MODEL;
if (!model) throw new Error('缺少 OPENAI_MODEL');
const tools = [{
  type: 'function' as const,
  name: 'measure_title',
  description: '計算標題包含多少個 Unicode 碼點，不寫入 CMS。',
  parameters: {
    type: 'object',
    properties: {title: {type: 'string'}},
    required: ['title'],
    additionalProperties: false,
  },
  strict: true,
}];
const input = [{role: 'user' as const, content: '量度 About Us 的長度，包含空格'}];
const first = await api.responses.create({
  model, input, tools, store: false,
  tool_choice: 'required', parallel_tool_calls: false,
});
const calls = first.output.filter(item => item.type === 'function_call');
if (first.status !== 'completed' || calls.length !== 1 || calls[0].name !== 'measure_title') {
  throw new Error('未取得單一預期呼叫');
}
const call = calls[0];
const data = z.strictObject({title: z.literal('About Us')}).parse(JSON.parse(call.arguments));
const output = JSON.stringify({count: Array.from(data.title).length});
const final = await api.responses.create({
  model, store: false,
  input: [...input, ...toResponseInputItems(first.output),
    {type:'function_call_output', call_id:call.call_id, output}],
});
if (final.status !== 'completed' || !final.output_text.trim()) {
  throw new Error('已取得函式結果，但模型沒有交回可用說明');
}
console.log(output, final.output_text);
