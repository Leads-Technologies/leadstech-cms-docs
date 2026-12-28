import {readFile, mkdir, writeFile, lstat} from 'node:fs/promises';
import {zipSync} from 'fflate';

// Only reviewed paths, never the working directory, secrets or checkpoints.
const files=JSON.parse(await readFile('examples/public-files.json','utf8'));
const mirrored={
  'editor-guide.md':'samples/editor-guide.md','pages.txt':'samples/pages.txt',
  'products.xlsx':'outputs/cms-agent-lab/products.xlsx',
};
await mkdir('static/samples',{recursive:true});
for(const [name,paths] of Object.entries(files)){
  const archive={};
  for(const file of paths) {
    const key=name+'/'+file;
    if (!/^[a-z-]+$/.test(name) || archive[key] || (file!=='.env.example' &&
        !/^(?:[a-z-]+\/)*[a-zA-Z][\w.-]*\.(?:ts|mjs|html|css|json|md|txt|xlsx)$/.test(file))) {
      throw Error('練習包清單有重複或非教材項目 '+key);
    }
    if (!(await lstat('examples/'+key)).isFile()) throw Error('請只列出實體檔案 '+key);
    const body=await readFile('examples/'+key);
    const mirror=mirrored[file.split('/').at(-1)];
    if (mirror && !body.equals(await readFile('static/'+mirror))) throw Error(key+' 與網站練習不一致');
    if (file==='.env.example' && /^(?:OPENAI_API_KEY|TRAINING_\w+)=\S+/m.test(body.toString())) {
      throw Error('請勿在範本填入憑證或資料識別碼');
    }
    archive[key]=body;
  }
  await writeFile('static/samples/'+name+'.zip',zipSync(archive,{mtime:new Date(2026,0,1)}));
}
