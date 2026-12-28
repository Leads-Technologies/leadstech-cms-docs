import {execFileSync} from 'node:child_process';
import {tmpdir} from 'node:os';
import {mkdir,mkdtemp,readFile,writeFile,rm} from 'node:fs/promises';
import {join,dirname} from 'node:path';
import assert from 'node:assert/strict';
import {unzipSync} from 'fflate';

const work=await mkdtemp(join(tmpdir(),'cms-learning-'));
const env={...process.env,OPENAI_AGENTS_DISABLE_TRACING:'1'};
for(const key of Object.keys(env)) if(key.startsWith('OPENAI_') || key.startsWith('TRAINING_')) delete env[key];
const npm=process.env.npm_execpath;
if (!npm) throw Error('請使用 npm run test:training');
function run(cwd,args,options={}) {
  return execFileSync(process.execPath,args,{env,cwd,timeout:180_000,stdio:'inherit',...options});
}
async function extract(name) {
  const files=unzipSync(await readFile('static/samples/'+name+'.zip'));
  for (const [path,body] of Object.entries(files)) {
    assert(path.startsWith(name+'/') && /^[\w./-]+$/.test(path) && !path.includes('..'));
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
  let count=0;
  for (const id of course.flatMap(s=>s.docs)) {
    const mdx=await readFile('docs/'+id+'.mdx','utf8');
    const blocks=Array.from(mdx.matchAll(/^```ts(?: [^\n]*)?\n([\s\S]*?)\n```/gm),m=>m[1]);
    if (!blocks.length) continue;
    const folder=id==='mcp/mcp-server'?'cms-mcp-server':'ai-agent-service';
    const destination=join(root,'apps',folder,'lesson-'+id.replaceAll('/','-')+'.ts');
    await writeFile(destination,blocks.join('\n\n')+'\nexport {};\n',{flag:'wx'});
    count+=blocks.length;
  }
  run(root,[npm,'run','typecheck']);
  run(root,['--import','tsx','apps/ai-agent-service/lesson-testing-agent-testing.ts']);
  run(root,['--import','tsx','apps/ai-agent-service/lesson-workflow-unified-entry.ts']);
  console.log('更新描述的純函式、固定版本及錯誤 ID 測試通過，沒有執行更新。');
  console.log('MDX 程式區塊通過獨立專案的 strict 型別檢查，共 '+count+' 段。');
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
  await checkSnippets(root);
  workshop(root);
  if (process.argv.includes('--web')) run(process.cwd(),['--import','tsx','scripts/test-workshop.mjs',root]);
  await extract('openai-practice');
} finally {
  await rm(work,{recursive:true,force:true});
}
