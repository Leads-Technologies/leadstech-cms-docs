import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import OpenAI from 'openai';
import {prepareQA, questions, scoreQA} from '../apps/cases/knowledge.ts';
import {textReply} from '../apps/cases/model.ts';
import {approvedChunks, retrieveLesson} from '../packages/learning/knowledge.ts';
import {embed, embedChunk, indexGuide, parseGuide} from '../packages/learning/vectors.ts';

const guide = readFileSync('fixtures/editor-guide.md', 'utf8');
const chunks = approvedChunks(guide);

test('Case 1 · 解析、切塊、向量及文件信任邊界', () => {
  assert.deepEqual(parseGuide('\uFEFF' + guide.replaceAll('\n', '\r\n')), chunks);
  assert.deepEqual(chunks.map(c => c.line), [5, 9, 13, 17]);
  assert.throws(() => approvedChunks(guide.replace('PNG', 'other')));
  assert.throws(() => parseGuide(guide + '\n## Media Library\nDuplicate'));
  assert.throws(() => indexGuide(chunks, [[1], [1, 2], [1], [1]]));
  const store = indexGuide(chunks, chunks.map(embedChunk));
  assert.throws(() => store.search([1, 2], true));
  assert.throws(() => store.search(Array(8).fill(NaN), true));
  assert.deepEqual(store.search(embed('圖片'), false), []);
  assert.deepEqual(store.search(embed('not in vocabulary'), true), []);
  assert.equal(store.search(embed('How to configure a multilingual page?'), true)[0].label, '新增語言版本');
});
test('Case 1 · 四個英文場景、中文、拒答及靜態練習共用同一套證據', async () => {
  const qa = await prepareQA(guide);
  assert.equal(qa.dimensions, 8);
  for (const [q, label] of questions) {
    const r = await qa.ask(q, () => true);
    const widget = retrieveLesson(q, true);
    assert.equal(widget.insufficient, !label);
    if (label) {
      assert(r.status === 'answered');
      const expected = chunks.find(c => c.label === label)!;
      assert.equal(widget.hits[0].label, label);
      assert.equal(r.answer, expected.text);
      assert.equal(r.line, expected.line);
      assert.equal(r.ranked[0].id, expected.id);
      assert.equal(r.source, '編輯指南 v3 ／ ' + label);
    } else assert.equal(r.status, 'insufficient');
  }
  const hidden = await qa.ask(questions[0][0], () => false);
  assert.equal(hidden.status, 'insufficient');
  assert.deepEqual(hidden.ranked, []);
  await assert.rejects(qa.ask('  ', () => true));
});
test('Case 1 · 排名、答案與拒答使用獨立分母，不把檢索命中當作正確答案', async () => {
  const qa = await prepareQA(guide);
  const [q, label] = questions[0];
  const good = await qa.ask(q, () => true);
  const refused = await qa.ask('圖片容量上限是多少？', () => true);
  assert(good.status === 'answered' && refused.status === 'insufficient');
  const other = {id: chunks[1].id, score: 1};
  const {rows, summary} = scoreQA([
    {label, result: {...good, ranked: [other, good.ranked[0]]}},
    {label, result: {...good, answer: '無依據'}},
    {label, result: {...refused, ranked: [other]}},
    {label: null, result: refused},
    {label: null, result: good},
  ]);
  assert.deepEqual(rows.map(r => r.rank), [2, 1, 0, null, null]);
  assert.deepEqual(summary, {
    hit1: '1/3', hit2: '2/3', mrr2: '0.500', citation: '1/3', refusal: '1/2', qa: '2/5',
  });
  assert.equal(scoreQA([{label: null, result: refused}]).summary.mrr2, 'N/A');
  assert.equal(scoreQA([{label, result: good}]).summary.refusal, 'N/A');
  assert.throws(() => scoreQA([{label: '缺失的來源', result: good}]));
});
test('Case 1 · 真 SDK 反序嵌入、越界來源、錯誤引文和中途撤權，所有 HTTP 由本機攔截', async () => {
  let revoke = false;
  let calls = 0;
  let pick = {sourceId: chunks[0].id, quote: chunks[0].text};
  const api = new OpenAI({
    apiKey: 'test', baseURL: 'http://127.0.0.1:1/v1', maxRetries: 0,
    fetch: async (input, init) => {
      const req = new Request(input, init);
      const body = await req.json();
      calls++;
      if (req.url.endsWith('/embeddings')) {
        assert.equal(body.model, 'encoder-1');
        assert.equal(body.encoding_format, 'float');
        const data = (body.input as string[]).map((_, index) => ({
          index, embedding: index === 0 ? [1, 0] : [0, 1], object: 'embedding',
        }));
        return Response.json({data: data.reverse(), model: body.model, object: 'list'});
      }
      assert(req.url.endsWith('/responses'));
      assert.equal(body.store, false);
      assert(!body.tools?.length);
      assert.deepEqual(JSON.parse(body.input).passages, [{id: chunks[0].id, text: chunks[0].text}]);
      if (revoke) allowed = false;
      return textReply(pick);
    },
  });
  let allowed = true;
  const qa = await prepareQA(guide, {api, model: 'select-1', encoder: 'encoder-1'});
  const ask = () => qa.ask('How to create a page?', () => allowed);
  assert.equal((await ask()).status, 'answered');
  assert.equal(calls, 3);
  pick = {sourceId: chunks[1].id, quote: chunks[1].text};
  assert.equal((await ask()).status, 'insufficient');
  pick = {sourceId: chunks[0].id, quote: 'not in the guide'};
  assert.equal((await ask()).status, 'insufficient');
  pick = {sourceId: chunks[0].id, quote: chunks[0].text};
  revoke = true;
  assert.deepEqual((await ask()).ranked, []);
  const before = calls;
  assert.equal((await ask()).status, 'insufficient');
  assert.equal(calls, before);
});
