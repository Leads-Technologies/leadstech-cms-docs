import test from 'node:test';
import assert from 'node:assert/strict';
import {dialogue, summarise} from '../apps/cases/basic.ts';
import {modelFor, responseWith, textReply} from '../apps/cases/model.ts';

const data = {job: 'index-guide', result: 'failed', seconds: 12};
test('Case 0 · Responses SDK 保留三則相關訊息及明確的 JSON Schema', async () => {
  const model = modelFor(false, body => {
    assert.deepEqual(body.input, dialogue);
    assert.equal((body.text as {format: {type: string}}).format.type, 'json_schema');
    assert(!JSON.stringify(body).includes('irrelevant'));
    assert.equal(body.tools, undefined);
    return textReply(data);
  });
  assert.deepEqual(await summarise(model, [{role: 'user', content: 'irrelevant'}, ...dialogue]), {ok: true, data});
  assert.deepEqual(await summarise(model, []), {ok: false, code: 'INVALID_DATA'});
  assert.deepEqual(await summarise(model, dialogue.slice(0, 2)), {ok: false, code: 'EXPECTED_USER'});
});
test('Case 0 · 限流、截斷、拒答、欄位無效及額外資料都不當成成功', async () => {
  const ask = (reply: Response) => summarise(modelFor(false, () => reply), dialogue);
  const refusal = responseWith([{
    type: 'message', id: 'r', role: 'assistant', status: 'completed',
    content: [{type: 'refusal', refusal: 'rejected'}],
  }]);
  for (const [reply, code] of [
    [Response.json({error: {message: 'internal'}}, {status: 429}), 'RATE_LIMIT'],
    [Response.json({error: {message: 'internal'}}, {status: 500}), 'API_ERROR'],
    [responseWith([], 'incomplete'), 'INCOMPLETE'],
    [refusal, 'NO_REPORT'],
    [textReply({...data, result: 5}), 'INVALID_DATA'],
    [textReply({...data, result: 'succeeded'}), 'UNSUPPORTED_VALUE'],
    [textReply({...data, job: 'guide'}), 'UNSUPPORTED_VALUE'],
    [textReply({...data, job: 'another'}), 'UNSUPPORTED_VALUE'],
    [textReply({...data, seconds: 13}), 'UNSUPPORTED_VALUE'],
    [textReply({...data, seconds: -1}), 'UNSUPPORTED_VALUE'],
    [textReply({...data, credit: 1}), 'INVALID_DATA'],
  ] as const) {
    assert.deepEqual(await ask(reply), {ok: false, code});
  }
});

test('Case 0 · 不從負數、小數、助理訊息或另一個工作推斷結果', async () => {
  const model = modelFor(false, () => textReply(data));
  for (const content of ['Failed after -12 seconds.', 'Failed after 0.12 seconds.',
    'Not failed after 12 seconds.', 'Job: beta\nFailed after 12 seconds.']) {
    const input = [dialogue[0], {role: 'assistant', content: 'Failed after 12 seconds.'}, {role: 'user', content}];
    assert.deepEqual(await summarise(model, input), {ok: false, code: 'UNSUPPORTED_VALUE'}, content);
  }
  const incomplete = {job: 'index-guide', result: 'unknown', seconds: null};
  assert.deepEqual(await summarise(modelFor(false, () => textReply(incomplete)), dialogue.slice(0, 1)),
    {ok: true, data: incomplete});
});
