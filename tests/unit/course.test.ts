import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {createHash} from 'node:crypto';
import ts from 'typescript';
import Ajv from 'ajv';
import course from '../../course.json';
import {checks} from '../../src/learning/checks';
import {sections,retrieveLesson} from '../../src/lab/knowledge';
import schema from '../../static/samples/preview.schema.json';
import {example,parseInstruction,pageOf,report,simulate} from '../../src/lab/workflow';

const read=(p:string)=>readFileSync(p,'utf8').trim();
const lessons=course.flatMap(s=>s.docs);
const files=lessons.map(id=>({id, text:read('docs/'+id+'.mdx')}));
const blocks=(text:string,lang:string)=>[...text.matchAll(
  new RegExp('```'+lang+'(?: [^\\n]*)?\\n([\\s\\S]*?)\\n```','g')
)].map(m=>m[1]);

test('十章所有文章都能從側欄到達，有目標、練習內容、注意事項與延伸閱讀',()=>{
  assert.equal(course.length,10);
  assert.equal(lessons.length,68);
  const actual=readdirSync('docs',{recursive:true,encoding:'utf8'})
    .filter(path=>path.endsWith('.mdx')).map(path=>path.replaceAll('\\','/').slice(0,-4));
  assert.deepEqual(actual.sort(),[...lessons].sort());
  const titles=new Set<string>();
  for(const {id,text} of files) {
    const title=text.match(/^title: "(.+)"/m)?.[1];
    assert(title && !titles.has(title),id);
    titles.add(title);
    assert.match(text,/^sidebar_label: ".+"/m,id);
    assert.match(text,/^description: ".+"/m,id);
    assert.match(text,/## 學習目標[\s\S]+scope-note[\s\S]+## 常見錯誤與注意事項[\s\S]+## 本章總結[\s\S]+## 延伸閱讀\n\n- \[/,id);
    assert(!/```[a-z]+\s*```|@[a-z]+@|\bTODO\b|\bTBD\b/.test(text),id);
  }
});

test('章末自測逐章對應，有唯一選項及可到達的重溫文章',()=>{
  const last=course.map(s=>s.docs.at(-1));
  assert.deepEqual(Object.keys(checks),last);
  for(const [page,quiz] of Object.entries(checks)) {
    assert(read('docs/'+page+'.mdx').includes('<ChapterCheck />'));
    assert.equal(quiz.length,2);
    for(const item of quiz) {
      assert(lessons.includes(item.review));
      assert.equal(new Set(item.options).size,3);
      assert(item.options[item.correct] && item.why);
    }
  }
});

test('本機檢索逐段對照手冊，先核權並分辨命中與可回答',()=>{
  const guide=read('static/samples/editor-guide.md');
  for (const section of sections) {
    assert(guide.includes('## '+section.label+'\n\n'+section.text));
  }
  for (const question of ['如何建立新頁面？','如何新增一個頁面？','怎樣新增英文版？','可上傳哪些圖片？','Media Library 接受哪些格式？']) {
    assert.equal(retrieveLesson(question,true).insufficient,false,question);
    assert.equal(retrieveLesson(question,false).hits.length,0);
  }
  for(const question of ['圖片容量上限是多少？','如何刪除圖片？','上傳圖片要付多少錢？','如何變更英文版的權限？']) {
    const result=retrieveLesson(question,true);
    assert(result.hits.length>0 && result.insufficient);
  }
});

test('每個 JSON 區塊皆可解析，TypeScript 教學片段無語法錯誤',()=>{
  for(const {id,text} of files) {
    for(const value of blocks(text,'json')) assert.doesNotThrow(()=>JSON.parse(value),id);
    for(const value of blocks(text,'ts')){
      const {diagnostics=[]}=ts.transpileModule(value,{reportDiagnostics:true,
        compilerOptions:{target:ts.ScriptTarget.ES2023,module:ts.ModuleKind.ESNext}});
      assert.deepEqual(diagnostics.map(d=>d.messageText),[],id);
    }
  }
});

test('建頁實戰的輸入與輸出和模擬器一致，拒絕額外權限及超量資料',()=>{
  const text=read('docs/workflow/bulk-page-creation.mdx');
  const [input,output]=blocks(text,'json').map(s=>JSON.parse(s));
  const [page]=parseInstruction(example);
  assert.deepEqual(input,{site:'training',version:1,
    items:[{line:page.line,tool:'create_page',arguments:pageOf(page)}]});
  assert.deepEqual(output,report([simulate(page,0,1,1,'normal')]));
  const valid=new Ajv().compile(schema);
  const item=input.items[0];
  assert(valid(input));
  assert(!valid({...input,admin:true}));
  assert(!valid({...input,items:[{...item,tool:'update_page'}]}));
  assert(!valid({...input,items:Array(11).fill(item)}));
  assert(!valid({...input,items:[{...item,arguments:{...item.arguments,token:'invalid'}}]}));
});

test('MCP Server 及 HTTP 適配器全文與下載版相同',()=>{
  for (const [doc,file] of [['mcp-server','server'],['cms-mcp-implementation','create-page']]) {
    const source=read('examples/cms-ai-agent/apps/cms-mcp-server/'+file+'.ts');
    const article=read('docs/mcp/'+doc+'.mdx');
    assert(blocks(article,'ts').includes(source),doc);
  }
});

test('官方參考頁包含所有文章引用的技術網址',()=>{
  const links=(text:string)=>Array.from(text.matchAll(/\]\((https?:\/\/[^)]+)\)/g),m=>m[1]);
  const refs=new Set(links(read('docs/references/official-documentation.mdx')));
  const official=['developers.openai.com','openai.github.io/openai-agents-js','modelcontextprotocol.io',
    'ts.sdk.modelcontextprotocol.io','docs.langchain.com','github.com/pgvector/pgvector','github.com/openai/openai-node','genai.owasp.org',
    'cheatsheetseries.owasp.org','developer.mozilla.org','ajv.js.org','nodejs.org','www.typescriptlang.org',
    'docs.python.org','docs.spring.io','docusaurus.io','mermaid.js.org'];
  for (const {id,text} of files) {
    for(const url of links(text)) {
      assert(refs.has(url),id+' 的連結未收錄 '+url);
      assert(official.some(prefix=>url==='https://'+prefix || url.startsWith('https://'+prefix+'/')),url);
    }
  }
});

test('本機 Mermaid 發行檔與記錄的雜湊一致',()=>{
  const data=readFileSync('vendor/mermaid-13.0.0/mermaid.min.js');
  const sha=createHash('sha256').update(data).digest('hex');
  assert(read('vendor/README.md').includes(sha));
});
