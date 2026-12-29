import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {indexArticle} from '../../plugins/localSearch.ts';
import {renderDiagram} from '../../plugins/diagrams.ts';
import {normalize,prepareSearch,search} from '../../src/search.ts';
import {filterRows} from '../../src/reference.ts';
import routes from '../../data/routes.json';
import groups from '../../navigation.json';
import http from '../../data/http.json';
import graphql from '../../data/graphql.json';
import resources from '../../data/resources.json';
import tools from '../../data/mcp.json';
import proposals from '../../data/proposals.json';
import models from '../../data/models.json';

const docs = groups.flatMap(g=>g.docs);
const read = (id:string) => readFileSync('docs/'+id+'.mdx','utf8');
const articles = groups.flatMap(g=>g.docs.map(id=>indexArticle(id,g.name,read(id))));
const unique = (keys:string[]) => assert.equal(new Set(keys).size,keys.length,'Keys must be unique');

test('Navigation is complete and each source has a title, label and description',()=>{
  unique(docs);
  unique(articles.map(a=>a.title));
  const files = readdirSync('docs',{recursive:true,encoding:'utf8'}).filter(f=>f.endsWith('.mdx'));
  assert.deepEqual(files.sort(),docs.map(id=>id+'.mdx').sort());
  for (const a of articles) {
    assert.ok(a.title && a.label && a.sections.length,a.id);
    assert.match(read(a.id),/^description: ".+"$/m);
    assert.ok(a.sections.some(s=>s.text.length>10),a.id);
    unique(a.sections.map(s=>s.anchor||''));
    for (const [,payload] of read(a.id).matchAll(/^```json\n([\s\S]+?)\n```/gm)) {
      assert.doesNotThrow(()=>JSON.parse(payload),a.id);
    }
  }
});

test('Every diagram is accessible, anchored, searchable and renderable without the browser',async ()=>{
  const titles:string[]=[];
  for (const article of articles) {
    const captions = article.sections.filter(s=>s.diagram);
    const graphs = [...read(article.id).matchAll(/^```mermaid\n([\s\S]*?)\n```/gm)];
    assert.equal(captions.length,graphs.length);
    for (const [i,source] of graphs.entries()) {
      const {diagram,anchor} = captions[i];
      assert.ok(anchor && diagram?.summary && diagram?.title);
      titles.push(diagram.title);
      const svg = await renderDiagram(source[1]);
      assert.ok(svg.includes('role="img"') && svg.includes(diagram.title) && svg.includes(diagram.summary));
      assert.doesNotMatch(svg,/<(?:foreignObject|script|image)\b/i);
    }
  }
  unique(titles);
  assert.equal(titles.length,68);
});

test('A missing diagram caption stops indexing instead of silently dropping the diagram',()=>{
  const mdx='---\ntitle: "test"\n---\n## Example\n```mermaid\nflowchart LR\nA-->B\n```\n';
  assert.throws(()=>indexArticle('demo','架構',mdx),/標題及說明/);
});

test('Search normalizes width and case, links to Chinese anchors and ranks exact matches',()=>{
  assert.equal(normalize('  ＭＣＰ　 服務  '),'mcp 服務');
  const index=prepareSearch(articles);
  assert.equal(search(index,'架構圖集')[0].id,'architecture/atlas');
  assert.equal(search(index,'  live  COPY ')[0].id,'content/locales');
  assert.ok(search(index,'平台元件與資料邊界').some(m=>decodeURIComponent(m.path).endsWith('#系統全景')));
  assert.deepEqual(search(index,'   '),[]);
  const names=['PATCH /api/pages/:id','POST /api/pages','GET /api/pages'];
  const paths=prepareSearch(names.map(title=>({title,path:title,label:'HTTP',category:'技術索引',
    sections:[{heading:title,text:'說明'}],id:'http-'+title})));
  assert.equal(search(paths,'/api/pages')[0].title,'GET /api/pages');
  assert.equal(search(paths,'POST /api/pages')[0].title,'POST /api/pages');
});

test('HTTP pairs are deduplicated across both sources and GraphQL operations are distinct',()=>{
  unique(http.map(h=>h.method+' '+h.path));
  assert.equal(http.length,992);
  assert.equal(new Set(http.map(h=>h.path)).size,603);
  assert.equal(http.filter(h=>h.restLine).length,976);
  assert.equal(http.filter(h=>h.nextLine).length,19);
  assert.equal(http.filter(h=>h.nextLine && h.restLine).length,3);
  assert.ok(http.every(h=>h.purpose && (h.restLine||h.nextLine)));
  unique(graphql.map(g=>g.operation+' '+g.field));
  assert.equal(graphql.filter(g=>g.operation==='Mutation').length,264);
  assert.equal(graphql.filter(g=>g.operation==='Query').length,283);
  assert.equal(graphql.length,547);
  assert.ok(graphql.every(g=>g.field && g.type && g.args && g.line>1));
});

test('Resource table and field dictionary distinguish internal collections from REST resources',()=>{
  unique(resources.map(r=>r.slug));
  unique(models.map(r=>r.slug));
  assert.equal(resources.filter(r=>r.kind==='Collection').length,59);
  assert.equal(resources.filter(r=>r.kind==='Global').length,9);
  assert.equal(models.length,75);
  assert.equal(models.filter(m=>m.internal).length,7);
  assert.equal(models.flatMap(m=>m.fields).length,935);
  for (const model of models) {
    unique(model.fields.map(f=>f.field));
    const row=resources.find(r=>r.slug===model.slug);
    assert.equal(!row,model.internal);
    if (row) assert.equal(row.kind,model.kind);
    for (const f of model.fields) {
      assert.ok(f.type && f.line>model.line);
      for (const slug of f.links) assert.ok(models.some(m=>m.slug===slug),slug);
    }
  }
  const root=models.find(m=>m.slug==='pages')?.fields.find(f=>f.field==='root');
  assert.deepEqual(root?.links,['site-roots']);
});

test('Existing MCP tools, proposals and HTTP references resolve both ways',()=>{
  unique(tools.map(t=>t.name));
  unique(tools.map(t=>t.permission));
  unique(proposals.map(t=>t.name));
  assert.equal(tools.length,23);
  assert.equal(tools.flatMap(t=>t.parameters).length,365);
  assert.equal(proposals.filter(t=>t.kind==='新增').length,16);
  assert.equal(proposals.filter(t=>t.kind==='擴充').length,1);
  for (const t of tools) {
    unique(t.parameters.map(p=>p.name));
    assert.equal(t.parameters.length,t.count);
    assert.ok(t.evidence && t.parameters.every(p=>p.name && p.description && p.type));
  }
  for (const p of proposals) assert.equal(tools.some(t=>t.name===p.name),p.kind==='擴充');
  for (const [pool,key] of [[tools,'mcp'],[proposals,'proposed']] as const) {
    for (const t of pool) for (const route of t.http.split('、')) {
      const row=http.find(h=>h.method+' '+h.path===route);
      assert.ok(row?.[key].split('、').includes(t.name),t.name+' '+route);
    }
    for (const h of http) if (h[key]!=='—') for (const name of h[key].split('、')) {
      assert.ok(pool.some(t=>t.name===name && t.http.split('、').includes(h.method+' '+h.path)),name);
    }
  }
});

test('Filters combine method, group and text and place exact endpoints first',()=>{
  const rows=http.map(h=>({tag:h.method,name:h.path,description:h.purpose,group:h.group}));
  assert.equal(filterRows(rows,'get /api/pages','','')[0].name,'/api/pages');
  assert.equal(filterRows(rows,'/api/pages','GET','網站與頁面')[0].name,'/api/pages');
  assert.equal(filterRows(rows,'/api/pages','GET','商店').length,0);
  assert.equal(filterRows(rows,'','','').length,992);
});

test('Application routes distinguish framework files, generic dispatch and admin views',()=>{
  unique(routes.map(r=>r.label+' '+r.pattern));
  assert.equal(routes.filter(r=>r.label==='檢視').length,22);
  assert.equal(routes.filter(r=>r.label==='頁面').length,34);
  assert.equal(routes.filter(r=>r.label==='版面').length,8);
  assert.equal(routes.filter(r=>r.label==='404').length,3);
  assert.equal(routes.filter(r=>r.label==='處理器').length,24);
  for (const row of routes) {
    if (!row.pattern.startsWith('/api/') || row.pattern.includes('...')) continue;
    const path = row.pattern.replace(/\[(\w+)\]/g,':$1');
    for (const method of row.methods.split(' · ')) {
      assert.ok(http.some(h=>h.path===path && h.method===method && h.nextLine),row.pattern);
    }
  }
});
