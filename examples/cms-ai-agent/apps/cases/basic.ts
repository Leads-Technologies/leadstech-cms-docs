import {z} from 'zod';
import {zodTextFormat} from 'openai/helpers/zod';
import {errorCode, modelFor, runMain, textReply, type Model} from './model.ts';

const Message = z.strictObject({
  role: z.enum(['user', 'assistant']),
  content: z.string().trim().min(1).max(300),
});
const Report = z.strictObject({
  job: z.string().nullable(),
  result: z.enum(['succeeded', 'failed', 'unknown']),
  seconds: z.number().int().nullable(),
});
export const dialogue = [
  {role: 'user', content: 'Job: index-guide'},
  {role: 'assistant', content: 'What was the result?'},
  {role: 'user', content: 'Failed after 12 seconds.'},
];

// This exercise has one named job and one result line. Check whole fields:
// "guide" is not the job "index-guide", and "-12" is not twelve seconds.
function hasEvidence(data: z.infer<typeof Report>, lines: string[]) {
  const jobs = lines.map(s => /^Job:\s*([a-z0-9][a-z0-9._-]*)$/i.exec(s)).filter(m => m !== null);
  const runs = lines.map(s =>
    /^(failed|succeeded)(?: after (0|[1-9]\d*) seconds?)?[.!]?$/i.exec(s),
  ).filter(m => m !== null);
  if (jobs.length > 1 || runs.length > 1) return false;
  const seconds = runs[0]?.[2];
  return data.job === (jobs[0]?.[1] ?? null)
    && data.result === (runs[0]?.[1].toLowerCase() ?? 'unknown')
    && (seconds === undefined ? data.seconds === null :
      Number.isSafeInteger(data.seconds) && String(data.seconds) === seconds);
}

export async function summarise({api, model}: Model, history: unknown) {
  try {
    // This task only needs the last three short messages. Never silently crop a field.
    const input = z.array(Message).min(1).max(12).parse(history).slice(-3);
    if (input.at(-1)?.role !== 'user') return {ok: false, code: 'EXPECTED_USER'} as const;
    const reply = await api.responses.parse({
      model, store: false, max_output_tokens: 512,
      instructions: [
        '只從目前對話的 user 訊息抽取一個建置工作的摘要。',
        '照錄 Job 名稱。秒數只取明示的非負整數。缺少欄位填 null，未確認結果用 unknown。',
      ].join('\n'),
      input, text: {format: zodTextFormat(Report, 'job_report')},
    });
    if (reply.status !== 'completed') return {ok: false, code: 'INCOMPLETE'} as const;
    if (!reply.output_parsed) return {ok: false, code: 'NO_REPORT'} as const;
    const data = Report.parse(reply.output_parsed);
    const lines = input.filter(m => m.role === 'user')
      .flatMap(m => m.content.split('\n').map(s => s.trim()));
    if (!hasEvidence(data, lines)) {
      return {ok: false, code: 'UNSUPPORTED_VALUE'} as const;
    }
    return {ok: true, data} as const;
  } catch (error) {
    return {ok: false, code: errorCode(error)} as const;
  }
}

runMain(import.meta.url, async () => {
  const busy = process.argv.includes('--busy');
  const model = modelFor(!busy && process.argv.includes('--live'), () => busy
    ? Response.json({error: {message: 'synthetic'}}, {status: 429})
    : textReply({job: 'index-guide', result: 'failed', seconds: 12}));
  const result = await summarise(model, dialogue);
  console.log(JSON.stringify(result));
  if (!result.ok) process.exitCode = 1;
});
