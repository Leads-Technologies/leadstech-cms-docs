import assert from 'node:assert/strict';
import {existsSync, readFileSync} from 'node:fs';
import {join} from 'node:path';
import {load} from 'cheerio';
import ts from 'typescript';
import {unzipSync} from 'fflate';

const base = process.env.BASE_URL || '/';
const origin = new URL(process.env.SITE_URL || 'http://127.0.0.1:3280').origin;
const read = name => readFileSync(name,'utf8');
const ids = JSON.parse(read('course.json')).flatMap(s=>s.docs);
const articles = JSON.parse(read('.docusaurus/cms-search/default/articles.json'));
const refId = 'references/official-documentation';
const reference = load(read('build/docs/'+refId+'.html'));
const official = new Set(reference('article a[href^="https://"]').map((_,a)=>a.attribs.href).get());
const pages = ['', 'lab', 'assistant', ...ids.map(id=>'docs/'+id)];
const routes = new Set(pages.map(path=>base+path));
const assets = new Set();
let diagrams = 0, pagination = 0, anchors = 0, highlighted = 0;

assert.deepEqual(articles.map(a=>a.id),ids,'搜尋索引順序或篇數與側欄不符');
assert(articles.every(a=>a.label && a.title && a.sections.length>0));
assert(official.size, '官方文件頁欠缺外部連結');
for (const route of pages) {
  const $ = load(read(join('build',(route||'index')+'.html')));
  const isDoc=route.startsWith('docs/');
  const canonical = new URL(base+route, origin).href;
  assert.equal($('link[rel="canonical"]').attr('href'), canonical, route+' 正式網址不符');
  assert.equal($('meta[property="og:url"]').attr('content'), canonical, route+' 分享網址不符');
  assert.equal($('h1').length,1,route+' 主標題');
  assert.equal($('html').attr('lang'),'zh-Hant');
  assert.equal($('script[src^="http"],link[rel="stylesheet"][href^="http"]').length,0);
  const localIds = new Set($('[id]').map((_,el)=>el.attribs.id).get());
  for (const a of $('a[href],script[src],img[src],link[rel="stylesheet"],link[rel="icon"]').toArray()) {
    const href=a.attribs.href??a.attribs.src;
    if (href.startsWith('https://')) {
      assert(official.has(href), route+' 的外部連結未列入官方資料頁 '+href);
      continue;
    }
    if (href.startsWith('data:')) continue;
    if (href.startsWith('#')) {
      assert(localIds.has(decodeURIComponent(href.slice(1))),route+' 失效錨點 '+href);
      anchors++;
      continue;
    }
    assert(href.startsWith(base),route+' 連結未使用部署前綴 '+href);
    const pathname = decodeURIComponent(href.split(/[?#]/)[0]);
    if (routes.has(pathname)) continue;
    assert(existsSync(join('build',pathname.slice(base.length))),route+' 找不到 '+href);
    assets.add(pathname);
  }
  if (!isDoc) continue;
  const id=route.slice(5);
  const i=ids.indexOf(id);
  const mdx=read('docs/'+id+'.mdx');
  assert.equal($('h1').text(),articles[i].title,id+' 標題不一致');
  for (const [name,adjacent] of [['prev',ids[i-1]],['next',ids[i+1]]]) {
    const expected=adjacent?base+'docs/'+adjacent:undefined;
    assert.equal($('a.pagination-nav__link--'+name).attr('href'),expected,id+' '+name);
    if (expected) pagination++;
  }
  const pictures=$('.diagram-body svg.mermaid');
  assert.equal(pictures.length,(mdx.match(/^```mermaid$/gm)||[]).length,route+' 遺漏圖表');
  const captions=articles[i].sections.filter(section=>section.diagram);
  assert.equal(captions.length,pictures.length,route+' 搜尋索引缺少圖表');
  for (const {diagram,text} of captions) {
    assert(localIds.has(diagram.anchor),route+' 圖表搜尋錨點無效 '+diagram.anchor);
    assert(text.includes(diagram.title) && pictures.find('title').text().includes(diagram.title),
      route+' 圖表索引與實際標題不同');
  }
  for (const svg of pictures.toArray()) {
    const dims=$(svg).attr('viewBox')?.split(' ').map(Number);
    assert(dims?.length===4 && dims[2]>0 && dims[3]>0 && $(svg).find('text').length,route+' 空白圖表');
    assert.equal($(svg).find('script').length,0);
    assert($(svg).find('title').text().trim() && $(svg).find('desc').text().trim(),route+' 圖表缺少文字說明');
    assert(localIds.has($(svg).attr('aria-labelledby')) && localIds.has($(svg).attr('aria-describedby')),route+' 圖表描述未連結');
    diagrams++;
  }
  if (id==='architecture/component-communication') {
    const roles = new Set($('svg.mermaid-sequence text').map((_,el)=>$(el).text().replace(/\s/g,'')).get());
    for(const role of ['User','CMSFrontend','AIAgentService','LLM','MCPClient','CMSMCPServer','CMSBackend','Database']) {
      assert(roles.has(role),'時序圖缺少 '+role);
    }
  }
  const blocks=$('.theme-code-block');
  for(const el of blocks.toArray()) {
    if ($(el).hasClass('language-text')) continue;
    assert($(el).find('span.token').length,route+' 程式碼未高亮');
    highlighted++;
  }
}
for (const path of ['samples/editor-guide.md','samples/pages.txt','samples/preview.schema.json','samples/evaluation.json',
  'samples/cms-ai-agent.zip','samples/openai-practice.zip','outputs/cms-agent-lab/products.xlsx']) {
  assert.deepEqual(readFileSync('build/'+path),readFileSync('static/'+path),path);
}
function syntax(name,text){
  const result=ts.transpileModule(text,{reportDiagnostics:true,
    compilerOptions:{target:ts.ScriptTarget.ES2023,module:ts.ModuleKind.ESNext}});
  assert.deepEqual(result.diagnostics?.map(d=>d.messageText)??[],[],name);
}
const files=unzipSync(readFileSync('build/samples/cms-ai-agent.zip'));
for (const [name,content] of Object.entries(files)) {
  assert.match(name,/^cms-ai-agent\/[\w./-]+$/);
  assert(!name.includes('..') && !name.includes('node_modules'));
  assert.deepEqual(Buffer.from(content),readFileSync('examples/'+name),name+' 與原始檔不符');
  if (name.endsWith('.ts')) syntax(name,Buffer.from(content).toString());
}
const practice=unzipSync(readFileSync('build/samples/openai-practice.zip'));
const manifest=JSON.parse(Buffer.from(practice['openai-practice/package.json']).toString());
const commands=Object.values(manifest.scripts).filter(cmd=>cmd.startsWith('tsx '));
assert(manifest.scripts.typecheck && practice['openai-practice/package-lock.json']);
assert.equal(commands.length,7);
for (const command of commands) {
  const path='openai-practice/'+command.split(' ')[1];
  const file=Buffer.from(practice[path]).toString();
  syntax(path,file);
  const source=file.match(/^\/\/ (.+\.mdx)/)?.[1];
  assert(source && ids.includes(source.slice(0,-4)));
  for(const match of read('docs/'+source).matchAll(/^```ts(?: [^\n]*)?\n([\s\S]*?)\n```/gm)){
    assert(file.includes(match[1]),path+' 與文章不符');
  }
}
console.log('靜態網站檢查通過');
console.table({文章及搜尋項目:ids.length,分頁連結:pagination,頁內錨點:anchors,本機資源:assets.size,
  Mermaid圖表:diagrams,語法高亮:highlighted,官方參考清單:official.size,MCP範例檔案:Object.keys(files).length,OpenAI練習:commands.length});
console.log('外部網址只與人工核對的參考頁比對，本檢查不發送網路請求。');
