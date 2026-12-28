import OpenAI from 'openai';
import {z} from 'zod';

const field = z.string().trim().min(1);
const Scope = z.strictObject({
  storeId: field, tenant: field, site: field, audience: field, revision: field, language: field,
});
export async function retrieve(scope: unknown, query: string) {
  const {storeId, ...attributes} = Scope.parse(scope);
  const result = await new OpenAI().vectorStores.search(storeId, {
    query: field.parse(query),
    max_num_results: 5,
    filters: {
      type: 'and',
      filters: Object.entries(attributes).map(([key, value]) => ({
        type: 'eq' as const, key, value,
      })),
    },
  });
  return result.data.map(({file_id, score, content}) => ({file_id, score, content}));
}

// 教學 CLI 呼叫範例
const storeId=process.env.TRAINING_STORE_ID;
const fileId=process.env.TRAINING_FILE_ID;
if(!storeId || !fileId) throw new Error('請設定教學 Store 和 File ID');
const hits=await retrieve({
  storeId,tenant:'demo',site:'training',audience:'editor',revision:'v3',language:'zh-HK',
},'新增英文版之前要先做甚麼？');
if(hits.some(hit=>hit.file_id!==fileId)) throw new Error('來源不符');
console.log(JSON.stringify(hits,null,2));
