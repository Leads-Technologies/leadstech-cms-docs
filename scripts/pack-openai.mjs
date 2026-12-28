import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {strToU8,zipSync} from 'fflate';

// Only package these public, reviewed lessons and their synthetic handbook.
// The generated examples never run during a website build.
const lessons = {
  prompt:'fundamentals/llm-and-prompt',
  extract:'fundamentals/structured-output',
  function:'fundamentals/function-calling',
  agent:'technology/openai-agents-sdk',
  'index-guide':'rag/vector-database',
  retrieve:'rag/retrieval-and-search',
  answer:'rag/rag-workflow',
};
const suffix = {
  extract:`const model=process.env.OPENAI_MODEL;
if(!model) throw new Error('請設定 OPENAI_MODEL');
const proposal=await extract('請建立 About Us 頁面', model);
console.log(proposal, review(proposal));`,
  retrieve:`const storeId=process.env.TRAINING_STORE_ID;
const fileId=process.env.TRAINING_FILE_ID;
if(!storeId || !fileId) throw new Error('請設定教學 Store 和 File ID');
const hits=await retrieve({
  storeId,tenant:'demo',site:'training',audience:'editor',revision:'v3',language:'zh-HK',
},'新增英文版之前要先做甚麼？');
if(hits.some(hit=>hit.file_id!==fileId)) throw new Error('來源不符');
console.log(JSON.stringify(hits,null,2));`,
  answer:`const storeId=process.env.TRAINING_STORE_ID;
const fileId=process.env.TRAINING_FILE_ID;
const model=process.env.OPENAI_MODEL;
if(!storeId || !fileId || !model) throw new Error('請設定教學 Store、File ID 及模型');
console.log(await answer('新增英文版之前要先做甚麼？',{storeId,fileId,model}));`,
};
const files = {};
const commands = {};
for (const [name,id] of Object.entries(lessons)) {
  const text=await readFile('docs/'+id+'.mdx','utf8');
  const blocks=[...text.matchAll(/^```ts(?: [^\n]*)?\n([\s\S]*?)\n```/gm)].map(m=>m[1]);
  if(blocks.length!==(name==='extract'?2:1)) throw new Error('請核對 TypeScript 範例 '+id);
  const file=(name==='agent'?'draft-agent':name)+'.ts';
  commands[name]='tsx '+file;
  const entry=suffix[name]?'\n\n// 教學 CLI 呼叫範例\n'+suffix[name]:'';
  files['openai-practice/'+file]=strToU8('// '+id+'.mdx\n'+blocks.join('\n\n')+entry+'\n');
}
files['openai-practice/contract.test.mjs']=await readFile('examples/openai-practice/contract.test.mjs');
files['openai-practice/README.md']=await readFile('examples/openai-practice/README.md');
files['openai-practice/editor-guide.md']=await readFile('static/samples/editor-guide.md');
const manifest=await readFile('examples/openai-practice/package.json');
for (const [key,command] of Object.entries(commands)) {
  if (JSON.parse(manifest).scripts[key]!==command) throw new Error('練習指令與打包清單不符 '+key);
}
files['openai-practice/package.json']=manifest;
files['openai-practice/package-lock.json']=await readFile('examples/openai-practice/package-lock.json');
await mkdir('static/samples',{recursive:true});
await writeFile('static/samples/openai-practice.zip',zipSync(files,{mtime:new Date(2026,0,1)}));
