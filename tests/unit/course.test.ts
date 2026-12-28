import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {createHash} from 'node:crypto';
import ts from 'typescript';
import Ajv from 'ajv';
import course from '../../course.json';
import sidebars from '../../sidebars';
import migration from '../../curriculum/migration.json';
import published from '../../examples/public-files.json';
import {readProgress} from '../../src/learning/progress';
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

test('十二部分依主線排列，文章 ID、目錄、側欄、內文下一篇完全一致',()=>{
  assert.deepEqual(course.map(part=>part.docs[0].split('/')[0]),[
    'overview','fundamentals','tool-calling','rag','tools','orchestration',
    'security','architecture','case-studies','technology','faq','references',
  ]);
  assert.equal(lessons.length,154);
  assert.equal(new Set(lessons).size,lessons.length);
  const flatten=(items:unknown[]):string[]=>items.flatMap(item=>typeof item==='string'
    ? [item] : flatten((item as {items:unknown[]}).items));
  assert.deepEqual(flatten(sidebars.learning as unknown[]),lessons);
  for (const part of course) assert(part.goal && part.prereq && part.outcome && part.stage,part.name);
  const actual=readdirSync('docs',{recursive:true,encoding:'utf8'})
    .filter(path=>path.endsWith('.mdx')).map(path=>path.replaceAll('\\','/').slice(0,-4));
  assert.deepEqual(actual.sort(),[...lessons].sort());
  const titles=new Set<string>();
  const bodies=new Set<string>();
  for(const [i,{id,text}] of files.entries()) {
    const title=text.match(/^title: "(.+)"/m)?.[1];
    assert(title && !titles.has(title),id);
    titles.add(title);
    assert.match(text,/^sidebar_label: ".+"/m,id);
    assert.match(text,/^description: ".+"/m,id);
    const body=text.split('\n---\n')[1].split('## 本章總結')[0].trim();
    assert(body && !bodies.has(body),id);
    bodies.add(body);
    assert(text.includes('## 本章總結'),id);
    const next=text.match(/^- 主線下一篇　\[.+?\]\(\.\.\/(.+?)\.mdx\)/m)?.[1];
    assert.equal(next,lessons[i+1],id);
    assert.doesNotMatch(text,/Project Workspace|create_work_item/i,id);
    if (!id.startsWith('case-studies/')) {
      assert(!/\bcms\b|create_page|\/cms\/pages/i.test(text.replace(/\]\([^)]+\)/g,']')),id);
      assert(text.includes('## 先修與下一步'),id);
      if(!id.startsWith('references/')&&!id.startsWith('faq/')) {
        assert.match(text,/## 學習目標[\s\S]+## 動手驗證[\s\S]+查看驗收條件[\s\S]+## 本章總結/,id);
      }
    }
    assert(!/```[a-z]+\s*```|@[a-z]+@|\bTODO\b|\bTBD\b/.test(text),id);
  }
});

test('每篇舊文章有主要落點，進度合併、拆分和更換版本時不多算',()=>{
  const old=new Set(migration.map(m=>m.fromId));
  assert.equal(old.size,68);
  assert.equal(migration.length,old.size);
  assert.equal(migration.filter(m=>m.to!==m.fromId).length,56);
  for(const {to,fromId,related,action,note} of migration) {
    assert(note && action && lessons.includes(to) && related.every(id=>lessons.includes(id)),fromId);
    if (to!==fromId) assert(!lessons.includes(fromId),fromId);
  }
  const legacy = ['introduction/overview','fundamentals/what-is-ai-agent','introduction/project-background','missing/id'];
  const store=(current:string|null)=>({getItem:(key:string)=>key.endsWith('.v1')?JSON.stringify(legacy):current});
  assert.deepEqual(readProgress(store(null)),course[0].docs.slice(0,2));
  assert.deepEqual(readProgress(store('[]')),[]);
  assert.deepEqual(readProgress(store(JSON.stringify([lessons[5],lessons[1],lessons[5]]))),[lessons[1],lessons[5]]);
});

test('七組 FAQ 每題回到正式課程，十類術語逐項有定義與教學連結',()=>{
  let questions=0;
  for (const id of course[10].docs) {
    const blocks=read('docs/'+id+'.mdx').split('## 本章總結')[0].split(/^## /m).slice(1);
    assert.equal(blocks.length,6,id);
    for (const block of blocks) {
      assert.match(block,/^.+？\n/,id);
      assert.match(block,/\]\(\.\.\/(?!faq|references)[\w/-]+\.mdx\)/,id);
      questions++;
    }
  }
  assert.equal(questions,42);
  const glossary=read('docs/references/glossary.mdx').split('## 本章總結')[0];
  assert.equal(glossary.match(/^## /gm)?.length,10);
  const terms=Array.from(glossary.matchAll(/^\| \[(.+?)\]\(\.\.\/(.+?)\.mdx\) \| (.+?) \|$/gm));
  assert.equal(terms.length,87);
  assert.equal(new Set(terms.map(m=>m[1])).size,terms.length);
  assert(terms.every(m=>lessons.includes(m[2]) && m[3].length>8));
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
  const text=read('docs/case-studies/cms-mcp-bulk-page-creation.mdx');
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

test('五個實戰的十五個教學環節依序出現，程式來自受測練習包',()=>{
  const topics=['問題定義','學習目標','先修要求','預期架構','Sequence Diagram','專案結構',
    '實作步驟','完整 TypeScript 程式碼','環境設定','執行方式','測試方式','預期輸出','常見錯誤','延伸練習','完成檢查'];
  const [guide,...cases]=course[8].docs;
  assert.equal(guide,'case-studies/hybrid-cms-agent-architecture');
  assert.equal(cases.length,5);
  for (const [n,id] of cases.entries()) {
    const article=read('docs/'+id+'.mdx');
    assert(article.includes('title: "Case '+n+'　'),id);
    assert(article.includes('../'+guide+'.mdx'),id);
    assert.match(article,/```mermaid\nsequenceDiagram\n/,id);
    const headers=article.split(/\n## /).slice(1).map(s=>s.split('\n')[0]);
    let previous=-1;
    for (const topic of topics) {
      const position=headers.findIndex(h=>h.includes(topic));
      assert(position>previous,id+' '+topic);
      previous=position;
    }
    if(n) assert.match(article,/虛構/,id);
    const examples=blocks(article,'example');
    assert(examples.length>0 && examples.every(src=>published['cms-ai-agent'].includes(src)),id);
    if(n===2)assert(examples.includes('packages/integration/create-page.ts'));
    if(n===3)assert(examples.includes('apps/cms-mcp-server/approved.ts'));
    if(n===4)assert(examples.includes('apps/cms-frontend/main.ts'));
  }
});

test('混合型助手的元件、時序、部署與實測重播均能追溯至共用練習包',()=>{
  const [guide,...cases]=course[8].docs;
  const content=read('docs/'+guide+'.mdx');
  for(const id of cases)assert(content.includes('../'+id+'.mdx'),id);
  for(const name of ['CMS Frontend','AI Agent Service','CMS MCP Server','CMS Backend']) {
    assert(content.includes('| '+name+' |'),name);
  }
  assert.deepEqual(blocks(content,'mermaid').map(b=>b.split('\n')[0]),
    ['flowchart TB','sequenceDiagram','flowchart TB']);
  assert(content.includes('<CmsTrace />'));
  assert(blocks(content,'example').includes('apps/cms-frontend/bridge.ts'));
  const root='examples/cms-ai-agent/';
  const commands=JSON.parse(read(root+'package.json')).scripts;
  const reports=JSON.parse(read(root+'fixtures/architecture.json')) as {id:string}[];
  const ids=blocks(content,'bash').flatMap(source=>[...source.matchAll(/^npm run trace -- (.+)$/gm)]
    .flatMap(match=>match[1].split(' ')));
  assert.equal(ids.length,7);
  assert.deepEqual(ids,reports.map(t=>t.id));
  assert.match(commands.trace,/apps\/cases\/trace\.ts$/);
  for(const path of ['fixtures/architecture.json','apps/cases/trace.ts','tests/architecture.test.ts']) {
    assert(published['cms-ai-agent'].includes(path),path);
  }
});

test('所有外部連結均由有核實日期的官方資料或論文清單收錄',()=>{
  const links=(text:string)=>Array.from(text.matchAll(/\]\((https?:\/\/[^)]+)\)/g),m=>m[1]);
  const refs=new Set<string>();
  for(const id of ['official-documentation','research-papers']) {
    const source=read('docs/references/'+id+'.mdx');
    assert.match(source,/最後核實於 \d{4}-\d{2}-\d{2}/);
    for(const url of links(source)) {
      assert.equal(new URL(url).protocol,'https:');
      if (id==='research-papers') assert.match(url,/^https:\/\/arxiv.org\/abs\//);
      refs.add(url);
    }
  }
  assert.equal(refs.size,140);
  for (const {id,text} of files) {
    for(const url of links(text)) {
      assert(refs.has(url),id+' 的連結未收錄 '+url);
    }
  }
});

test('本機 Mermaid 發行檔與記錄的雜湊一致',()=>{
  const data=readFileSync('vendor/mermaid-13.0.0/mermaid.min.js');
  const sha=createHash('sha256').update(data).digest('hex');
  assert(read('vendor/README.md').includes(sha));
});

test('圖表清單逐一對應新課文的圖名及原有二十二張圖',()=>{
  const expected=files.flatMap(({id,text})=>blocks(text,'mermaid').map(source=>{
    const title=source.match(/^\s*accTitle:\s*(.+)$/m)?.[1];
    assert(title && /^\s*accDescr:\s*.+$/m.test(source),id);
    return {title,id};
  }));
  const [list,audit]=read('curriculum/diagrams.md').split('## 原有圖表盤點');
  const rows=Array.from(list.matchAll(/\[([^\]]+)\]\(\.\.\/docs\/(.+?)\.mdx\) \| \S+ \| (\S+) \|/g));
  assert.deepEqual(rows.map(([,title,id])=>({title,id})),expected);
  assert.equal(rows.filter(row=>row[3]==='新增').length,10);
  const old=Array.from(audit.matchAll(/^\| (\d+) \| `([^`]+)` \|/gm));
  assert.equal(old.length,22);
  assert(old.every(([,n,id],i)=>Number(n)===i+1 && migration.some(row=>row.fromId===id)));
  const mapped=new Set(rows.flatMap(row=>row[3]==='新增'?[]:row[3].split('、')));
  assert.deepEqual(mapped,new Set(old.map(row=>row[1])));
});

test('每個嵌入程式碼的課文都追蹤檔案變更，未公開的路徑不能插入',()=>{
  const include: (this: {addDependency: (path: string)=>void}, text: string)=>string =
    require('../../plugins/example-source.cjs');
  for(const {id,text} of files.filter(file=>file.id.startsWith('case-studies/'))) {
    const tracked:string[]=[];
    const output=include.call({addDependency:path=>tracked.push(path.replaceAll('\\','/'))},text);
    assert(tracked[0].endsWith('/examples/public-files.json'));
    assert(!output.includes('```example'));
    for(const file of blocks(text,'example')) {
      assert(tracked.some(path=>path.endsWith('/examples/cms-ai-agent/'+file)),id+' '+file);
      assert(output.includes(read('examples/cms-ai-agent/'+file)),id+' '+file);
    }
  }
  for(const file of ['.env','../docusaurus.config.ts','apps/unknown.ts']) {
    assert.throws(()=>include.call({addDependency:()=>{}},'```example\n'+file+'\n```'),/未列入練習包/);
  }
});
