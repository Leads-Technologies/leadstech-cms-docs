import {randomUUID} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import OpenAI from 'openai';
import {z} from 'zod';

export type Model = {api: OpenAI; model: string};
type Mock = (body: Record<string, unknown>) => Response;

// The same SDK serialises both paths. In offline mode no request leaves this process.
export function modelFor(live: boolean, mock: Mock): Model {
  if (!live) {
    const api = new OpenAI({
      apiKey: randomUUID(), baseURL: 'http://127.0.0.1:1/v1', maxRetries: 0,
      fetch: async (input, init) => {
        const req = new Request(input, init);
        if (req.method !== 'POST' || new URL(req.url).pathname !== '/v1/responses') {
          throw Error('Unexpected request');
        }
        const body = await req.json();
        if (body.store !== false) throw Error('Unexpected persistence');
        return mock(body);
      },
    });
    return {api, model: 'offline-fixture'};
  }
  const {OPENAI_API_KEY, OPENAI_MODEL} = process.env;
  if (!OPENAI_API_KEY?.trim() || !OPENAI_MODEL?.trim()) throw Error('CONFIG');
  console.error('選修連網模式會把本次教學資料送往 OpenAI API，可能產生費用。');
  return {
    api: new OpenAI({apiKey: OPENAI_API_KEY, timeout: 30_000, maxRetries: 0}),
    model: OPENAI_MODEL.trim(),
  };
}

// Minimal synthetic wire responses for the SDK, never presented as actual inference.
export function responseWith(output: unknown[], status = 'completed') {
  return Response.json({
    object: 'response', id: 'resp_' + randomUUID(), status, created_at: 1,
    model: 'offline-fixture', output,
  });
}
export function textReply(value: unknown) {
  return responseWith([{
    type: 'message', status: 'completed', id: 'msg_demo', role: 'assistant',
    content: [{type: 'output_text', text: JSON.stringify(value), annotations: []}],
  }]);
}
export function errorCode(e: unknown) {
  if (e instanceof OpenAI.APIConnectionTimeoutError) return 'TIMEOUT';
  if (e instanceof OpenAI.APIError) return e.status === 429 ? 'RATE_LIMIT' : 'API_ERROR';
  if (e instanceof z.ZodError || e instanceof SyntaxError) return 'INVALID_DATA';
  if (e instanceof Error && e.message === 'CONFIG') return 'CONFIG';
  return 'UNAVAILABLE';
}

// Importable lessons for tests. Do not print secrets or provider error bodies.
export function runMain(url: string, main: () => Promise<void>) {
  if (!process.argv[1] || url !== pathToFileURL(process.argv[1]).href) return;
  main().catch(error => {
    console.error(errorCode(error));
    process.exitCode = 1;
  });
}
