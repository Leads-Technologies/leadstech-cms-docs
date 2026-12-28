import OpenAI from 'openai';

const client = new OpenAI();
const model = process.env.OPENAI_MODEL;
if (!model) throw new Error('請先設定已獲准的模型');

const response = await client.responses.create({
  store: false,
  model,
  instructions: [
    '你是 CMS 草稿助理。辨別查詢與建立草稿，其他操作先說明限制。',
    '只整理原文提供的資料。缺少標題、語言或內文時先追問。',
    '這個步驟沒有寫入功能，不能宣稱已建立頁面。',
  ].join('\n'),
  input: '請替我建立一個 About Us 頁面。',
});
if (response.status !== 'completed' || !response.output_text.trim()) {
  throw new Error('未取得可用的理解結果');
}
console.log(response.output_text);
