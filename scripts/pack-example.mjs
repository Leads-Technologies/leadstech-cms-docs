import {readFile, mkdir, writeFile} from 'node:fs/promises';
import {zipSync} from 'fflate';

// Only the reviewed sources and synthetic data enter this public download.
const demoFiles = [
  'package.json','package-lock.json','tsconfig.json','README.md',
  'tests/transport.test.ts','tests/evaluation.test.ts','tests/stdio.test.ts','tests/ingress.test.ts','tests/router.test.ts','tests/openai.test.ts',
  'fixtures/products.xlsx','fixtures/editor-guide.md','fixtures/pages.txt','fixtures/intents.json',
  'packages/contracts/page.ts','packages/contracts/task.ts',
  'packages/learning/workflow.ts','packages/learning/workbook.ts',
  'packages/learning/router.ts','packages/learning/knowledge.ts',
  'apps/ai-agent-service/client.ts','apps/cms-mcp-server/server.ts',
  'apps/ai-agent-service/http.ts','apps/ai-agent-service/ingress.ts','apps/ai-agent-service/chat.ts',
  'packages/learning/evaluation.ts','apps/ai-agent-service/evaluate.ts',
  'apps/ai-agent-service/execute.ts','apps/ai-agent-service/openai.ts',
  'apps/cms-frontend/bridge.ts','apps/cms-frontend/serve.ts','apps/cms-frontend/main.ts',
  'apps/cms-frontend/index.html','apps/cms-frontend/style.css','tests/web.test.ts',
  'apps/cms-backend/training.ts','apps/cms-mcp-server/approved.ts',
  'apps/cms-mcp-server/create-page.ts','apps/cms-mcp-server/demo-cms.ts',
];
const archive = {};
for (const file of demoFiles) {
  archive['cms-ai-agent/'+file] = await readFile('examples/cms-ai-agent/'+file);
}
for(const [name,path] of Object.entries({
  'editor-guide.md':'samples/editor-guide.md','pages.txt':'samples/pages.txt',
  'products.xlsx':'outputs/cms-agent-lab/products.xlsx',
})) {
  if (!archive['cms-ai-agent/fixtures/'+name].equals(await readFile('static/'+path))) {
    throw Error(name+' 與網站練習不一致');
  }
}
await mkdir('static/samples',{recursive:true});
await writeFile('static/samples/cms-ai-agent.zip',zipSync(archive,{mtime:new Date(2026,0,1)}));
