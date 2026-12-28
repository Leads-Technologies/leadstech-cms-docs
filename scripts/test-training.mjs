import {execFileSync,spawnSync} from 'node:child_process';
import {tmpdir} from 'node:os';
import {mkdir,mkdtemp,readFile,writeFile,rm} from 'node:fs/promises';
import {join,dirname} from 'node:path';
import assert from 'node:assert/strict';
import {unzipSync} from 'fflate';

const work=await mkdtemp(join(tmpdir(),'cms-learning-'));
const env={...process.env};
for(const key of Object.keys(env)) if(key.startsWith('OPENAI_') || key.startsWith('TRAINING_')) delete env[key];
env.OPENAI_AGENTS_DISABLE_TRACING='1';
const npm=process.env.npm_execpath;
if (!npm) throw Error('請使用 npm run test:training');
function run(cwd,args,options={}) {
  return execFileSync(process.execPath,args,{env,cwd,timeout:180_000,stdio:'inherit',...options});
}
async function extract(name) {
  const files=unzipSync(await readFile('static/samples/'+name+'.zip'));
  const list=JSON.parse(await readFile('examples/public-files.json','utf8'))[name];
  assert.deepEqual(Object.keys(files).sort(),list.map(path=>name+'/'+path).sort());
  for (const [path,body] of Object.entries(files)) {
    assert(path.startsWith(name+'/') && /^[\w./-]+$/.test(path) && !path.includes('..'));
    assert(!path.endsWith('/.env') && !/node_modules|\.sqlite/.test(path));
    assert.deepEqual(Buffer.from(body),await readFile('examples/'+path));
    const dest=join(work,path);
    await mkdir(dirname(dest),{recursive:true});
    await writeFile(dest,body,{flag:'wx'});
  }
  const root=join(work,name);
  run(root,[npm,'ci','--no-fund','--no-audit','--prefer-offline']);
  run(root,[npm,'run','typecheck']);
  run(root,[npm,'test']);
  return root;
}

async function checkSnippets(root) {
  const course=JSON.parse(await readFile('course.json','utf8'));
  const lookup={'mcp/build-mcp-server':'lookup-server','mcp/build-mcp-client':'lookup-client','mcp/testing-mcp':'lookup-http'};
  let count=0;
  for (const id of course.flatMap(s=>s.docs)) {
    const mdx=await readFile('docs/'+id+'.mdx','utf8');
    const blocks=Array.from(mdx.matchAll(/^```ts(?: [^\n]*)?\n([\s\S]*?)\n```/gm),m=>m[1]);
    if (!blocks.length) continue;
    const destination=join(root,'apps','ai-agent-service',(lookup[id]??'lesson-'+id.replaceAll('/','-'))+'.ts');
    await writeFile(destination,blocks.join('\n\n')+'\nexport {};\n',{flag:'wx'});
    count+=blocks.length;
  }
  run(root,[npm,'run','typecheck']);
  for (const name of ['lesson-fundamentals-context-window-and-tokens','lesson-tool-calling-function-calling',
    'lookup-client','lookup-http','lesson-evaluation-testing-strategy','lesson-case-studies-unified-cms-ai-assistant']) {
    run(root,['--import','tsx','apps/ai-agent-service/'+name+'.ts']);
  }
  console.log('更新描述的純函式、固定版本及錯誤 ID 測試通過，沒有執行更新。');
  console.log('MDX 程式區塊通過獨立專案的 strict 型別檢查，共 '+count+' 段。');
}

function cases(root) {
  const invoke=(n,args=[],input='',expected=0)=>{
    const result=spawnSync(process.execPath,[npm,'run','case:'+n,'--',...args],
      {cwd:root,input,env,encoding:'utf8',timeout:90_000});
    assert.equal(result.status,expected,(result.error?.message??'')+result.stderr+result.stdout);
    return result.stdout;
  };
  assert.match(invoke(0),/"job":"index-guide","result":"failed","seconds":12/);
  assert.match(invoke(0,['--busy'],'',1),/RATE_LIMIT/);
  const qa=invoke(1,['--evaluate']);
  assert.match(qa,/Hit@1 5\/5 Hit@2 5\/5 MRR@2 1\.000/);
  assert.match(qa,/正確引用 5\/5 合理拒答 2\/2 QA 7\/7/);
  invoke(1,['--evaluate','--denied'],'',1);
  assert.match(invoke(1,['--denied','How to create a page?']),/insufficient/);
  assert.match(invoke(2,[],'Meet our team.\nAPPROVE v1\n'),/"confirmation":"verified"/);
  assert.match(invoke(2,[],'Meet our team.\nCANCEL\n'),/"status":"cancelled"/);
  assert.match(invoke(3,['--text'],'APPROVE v1\n'),/"succeeded": 2/);
  assert.match(invoke(3,['--conflict'],'APPROVE v1\n'),/cmsRequests: 10, commits: 9/);
  const lost=invoke(3,['--lost-receipt','--checkpoint'],'APPROVE v1\n\n');
  assert.match(lost,/needs_reconciliation/);
  const id=lost.match(/--recover ([0-9a-f-]{36})/)?.[1];
  assert(id);
  const results=invoke(3,['--recover',id]);
  assert.match(results,/"succeeded": 10/);
  assert.doesNotMatch(results,/APPROVE|create_page/);
  const chat=invoke(4,[],'如何建立多語言頁面？\nCreate an English About Us page.\nContent: Meet our team.\nAPPROVE v1\n:excel\nAPPROVE v1\n:metrics\n:quit\n');
  assert.match(chat,/cmsRequests: 11, commits: 11, tasks: 2, tools: 11/);
  assert.match(chat,/"clarification_completed": 1/);
  assert.match(chat,/"tools_discovered": 2/);
  assert.match(chat,/"finished": 2/);
  const trace=run(root,[npm,'run','--silent','trace','--','read','bulk','--json'],{stdio:'pipe',encoding:'utf8'});
  const reports=JSON.parse(trace);
  assert.deepEqual(reports.map(t=>t.id),['read','bulk']);
  assert.deepEqual(reports[1].frames.at(-1).counters,{discoveries:1,tools:10,requests:10,commits:10});
  console.log('Case 0 至 4 離線命令、失敗路徑及跨程序核對均通過。');
}

function workshop(root) {
  const trial=(lines,...flags)=>run(root,['--import','tsx','apps/ai-agent-service/chat.ts',...flags],
    {input:lines.join('\n')+'\n:quit\n',stdio:['pipe','pipe','inherit'],encoding:'utf8',timeout:90000});
  const input='建立一個 About Us 頁面，語言 en，內容：Meet our team.';
  const approve='APPROVE v1';
  const log=trial(['如何建立一個新頁面？','圖片容量上限是多少？','如何建頁，再幫我建一頁？',
    '請建立 About Us 頁面',input,'CANCEL',input,approve,':text',approve,':excel',approve,':text',approve]);
  assert.deepEqual(Array.from(log.matchAll(/commits: (\d+)/g),m=>Number(m[1])),[0,0,0,0,0,1,3,13,13]);
  assert.deepEqual(Array.from(log.matchAll(/tools: (\d+)/g),m=>Number(m[1])),[0,0,0,0,0,1,3,13,15]);
  for(const word of ['answered','insufficient','clarify','needs_input','cancelled','pg-1001','CONFLICT']) {
    assert(log.includes(word),word);
  }
  const lost=trial([':excel',approve,'CHECK'],'--lost-receipt');
  assert.match(lost,/needs_reconciliation/);assert.match(lost,/"succeeded": 10/);
  assert.match(lost,/cmsRequests: 10, commits: 10, tasks: 1, tools: 10/);
  console.log('終端工作坊九步及遺失回執後核對通過。');
}
try {
  const root=await extract('cms-ai-agent');
  run(root,[npm,'run','evaluate']);
  run(root,[npm,'run','evaluate','--','--suite=assistant']);
  cases(root);
  await checkSnippets(root);
  workshop(root);
  if (process.argv.includes('--web')) run(process.cwd(),['--import','tsx','scripts/test-workshop.mjs',root]);
  await extract('openai-practice');
} finally {
  await rm(work,{recursive:true,force:true});
}
