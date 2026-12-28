import assert from 'node:assert/strict';
import {existsSync, readFileSync} from 'node:fs';
import {join} from 'node:path';
import {load} from 'cheerio';
import ts from 'typescript';
import {unzipSync} from 'fflate';

const base = process.env.BASE_URL || '/';
const origin = new URL(process.env.SITE_URL || 'http://127.0.0.1:3280').origin;
const read = name => readFileSync(name, 'utf8');
const course = JSON.parse(read('course.json'));
const ids = course.flatMap(s => s.docs);
const entries = JSON.parse(read('.docusaurus/course-search/default/articles.json'));
const redirects = JSON.parse(read('curriculum/migration.json')).filter(row => row.fromId !== row.to);
const labels = course.map((part, i) => String(i).padStart(2, '0') + '. ' + part.name);
const official = new Set(['official-documentation', 'research-papers'].flatMap(page => {
  const $ = load(read('build/docs/references/' + page + '.html'));
  return $('article a[href^="https://"]').map((_, a) => a.attribs.href).get();
}));
const pages = ['', 'lab', 'assistant', ...ids.map(id => 'docs/' + id)];
const routes = new Set(pages.map(path => base + path));
const assets = new Set();
const anchorsByRoute = new Map();
const links = [];
const figures = [];
let diagrams = 0, pagination = 0, highlighted = 0, embedded = 0, searchAnchors = 0;
assert.deepEqual(entries.slice(0, ids.length).map(a => a.id), ids, '搜尋索引順序與側欄不符');
assert.deepEqual(entries.map(e => base + e.path.slice(1)).sort(), [...routes].sort(), '搜尋索引缺頁或重複');
assert(entries.every(a => a.label && a.title && a.sections.length > 0));
assert(official.size, '參考頁欠缺外部連結');

for (const route of pages) {
  const $ = load(read(join('build', (route || 'index') + '.html')));
  const canonical = new URL(base + route, origin).href;
  assert.equal($('link[rel="canonical"]').attr('href'), canonical, route + ' 正式網址不符');
  assert.equal($('meta[property="og:url"]').attr('content'), canonical, route + ' 分享網址不符');
  assert.equal($('h1').length, 1, route + ' 主標題');
  assert.equal($('html').attr('lang'), 'zh-Hant');
  assert.equal($('script[src^="http"],link[rel="stylesheet"][href^="http"]').length, 0);
  const localIds = new Set($('[id]').map((_, el) => el.attribs.id).get());
  anchorsByRoute.set(base + route, localIds);
  for (const a of $('a[href],script[src],img[src],link[rel="stylesheet"],link[rel="icon"]').toArray()) {
    const href = a.attribs.href ?? a.attribs.src;
    if (href.startsWith('https://')) {
      assert(official.has(href), route + ' 的外部連結未列入參考頁 ' + href);
      continue;
    }
    if (href.startsWith('data:')) continue;
    assert(href.startsWith('#') || href.startsWith(base), route + ' 連結未使用部署前綴 ' + href);
    const url = new URL(href, canonical);
    assert.equal(url.origin, origin, href);
    const path = decodeURIComponent(url.pathname);
    if (routes.has(path)) {
      if (url.hash) links.push({route, path, target: decodeURIComponent(url.hash.slice(1))});
    } else {
      assert(existsSync(join('build', path.slice(base.length))), route + ' 找不到 ' + href);
      assert(!path.startsWith(base + 'docs/'), route + ' 仍連結到舊文章 ' + href);
      assets.add(path);
    }
  }
  if (!route.startsWith('docs/')) continue;
  const id = route.slice(5);
  const i = ids.indexOf(id);
  const mdx = read('docs/' + id + '.mdx');
  assert.equal($('h1').text(), entries[i].title, id + ' 標題不一致');
  const nav = $('.theme-doc-sidebar-menu > li').map((_, li) => $(li).find('a').first().text()).get();
  assert.deepEqual(nav, labels, id + ' 側欄次序');
  for (const [name, adjacent] of [['prev', ids[i-1]], ['next', ids[i+1]]]) {
    const expected = adjacent ? base + 'docs/' + adjacent : undefined;
    assert.equal($('a.pagination-nav__link--' + name).attr('href'), expected, id + ' ' + name);
    if (expected) pagination++;
  }
  const pictures = $('.diagram-body svg.mermaid');
  assert.equal(pictures.length, (mdx.match(/^```mermaid$/gm) || []).length, id + ' 遺漏圖表');
  const captions = entries[i].sections.filter(section => section.diagram);
  assert.equal(captions.length, pictures.length, id + ' 搜尋索引缺少圖表');
  for (const {diagram, text, anchor} of entries[i].sections) {
    if (anchor) {
      assert(localIds.has(anchor), id + ' 搜尋錨點無效 ' + anchor);
      searchAnchors++;
    }
    if (!diagram) continue;
    if (diagram.number) figures.push(Number(diagram.number));
    assert(anchor && text.includes(diagram.title) && pictures.find('title').text().includes(diagram.title),
      id + ' 圖表索引與實際標題不同');
  }
  for (const svg of pictures.toArray()) {
    const dims = $(svg).attr('viewBox')?.split(' ').map(Number);
    assert(dims?.length === 4 && dims[2] > 0 && dims[3] > 0 && $(svg).find('text').length, id + ' 空白圖表');
    assert.equal($(svg).find('script').length, 0);
    assert($(svg).find('title').text().trim() && $(svg).find('desc').text().trim(), id + ' 圖表缺少文字說明');
    assert(localIds.has($(svg).attr('aria-labelledby')) && localIds.has($(svg).attr('aria-describedby')), id + ' 圖表描述未連結');
    diagrams++;
  }
  if (id.startsWith('case-studies/')) {
    assert.equal($('svg.mermaid-sequence').length, 1, id + ' 缺少端到端時序圖');
  }
  for (const el of $('.theme-code-block').toArray()) {
    if ($(el).hasClass('language-text')) continue;
    assert($(el).find('span.token').length, id + ' 程式碼未高亮');
    highlighted++;
  }
  for (const [, file] of mdx.matchAll(/^```example\n([^\n]+)\n```$/gm)) {
    const block = $('.theme-code-block.language-ts').filter((_, el) => $(el).children().first().text() === file);
    assert.equal(block.length, 1, id + ' 缺少 ' + file);
    const code = block.find('.token-line').toArray().map(line => $(line).text()).join('\n');
    assert.equal(code.trimEnd(), read('examples/cms-ai-agent/' + file).trimEnd(), id + ' 範例已變更 ' + file);
    embedded++;
  }
}

for (const {route, path, target} of links) {
  assert(anchorsByRoute.get(path)?.has(target), route + ' 失效錨點 ' + path + '#' + target);
}
assert.deepEqual(figures, Array.from({length: 17}, (_, i) => i + 1), '圖號應唯一並依閱讀順序增加');
for (const {fromId, to} of redirects) {
  const $ = load(read('build/docs/' + fromId + '/index.html'));
  const expected = base + 'docs/' + to;
  assert(routes.has(expected), fromId + ' 的目標不存在');
  assert.equal($('link[rel="canonical"]').attr('href'), expected, fromId);
  assert.equal($('meta[http-equiv="refresh"]').attr('content'), '0; url=' + expected, fromId);
  assert($('script').text().includes("'" + expected + "' + window.location.search + window.location.hash"), fromId);
}
for (const path of ['samples/editor-guide.md', 'samples/pages.txt', 'samples/preview.schema.json',
  'samples/engineering-review.md', 'samples/evaluation.json', 'samples/cms-ai-agent.zip',
  'samples/openai-practice.zip', 'outputs/cms-agent-lab/products.xlsx']) {
  assert(assets.has(base + path), '缺少下載入口 ' + path);
  assert.deepEqual(readFileSync('build/' + path), readFileSync('static/' + path), path);
}

let archived = 0;
for (const [project, manifest] of Object.entries(JSON.parse(read('examples/public-files.json')))) {
  const files = unzipSync(readFileSync('build/samples/' + project + '.zip'));
  assert.deepEqual(Object.keys(files).sort(), manifest.map(file => project + '/' + file).sort());
  assert(manifest.includes('package-lock.json') && manifest.includes('.env.example'));
  for (const [file, content] of Object.entries(files)) {
    assert(!file.includes('..') && !file.includes('node_modules') && !file.endsWith('/.env'));
    assert.deepEqual(Buffer.from(content), readFileSync('examples/' + file), file + ' 與原始檔不符');
    archived++;
    if (!file.endsWith('.ts')) continue;
    const result = ts.transpileModule(Buffer.from(content).toString(), {reportDiagnostics: true,
      compilerOptions: {target: ts.ScriptTarget.ES2023, module: ts.ModuleKind.ESNext}});
    assert.deepEqual(result.diagnostics?.map(d => d.messageText) ?? [], [], file);
  }
}
console.log('靜態網站檢查通過');
console.table({文章: ids.length, 搜尋頁面: entries.length, 搜尋段落: searchAnchors, 分頁連結: pagination,
  頁內及跨頁錨點: links.length, 舊址轉向: redirects.length, 本機資源: assets.size, Mermaid圖表: diagrams,
  語法高亮: highlighted, 外部參考: official.size, 嵌入原始檔: embedded, 下載包檔案: archived});
console.log('外部網址與官方資料及論文清單比對。本檢查不發送網絡請求。');
