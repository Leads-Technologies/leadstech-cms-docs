// Optional, read-only cross-check. No checkout, network access or CMS credentials are required by the Pages build.
import {describeRoutes} from './routes.mjs';
import {describeModels} from './schema.mjs';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readFileSync, readdirSync, statSync} from 'node:fs';
import {join, resolve} from 'node:path';

const read = path => readFileSync(path, 'utf8').replace(/\r\n/g, '\n');
const data = name => JSON.parse(read('data/' + name + '.json'));
const core = resolve(process.argv[2] || '../leadstech-cms-core');
const file = name => read(join(core, name));
const revision = execFileSync('git', ['-C', core, 'rev-parse', 'HEAD'], {encoding: 'utf8'}).trim();
const content = read('docs/operations/reference.mdx');
assert.match(content, new RegExp(revision), 'Use the core revision documented in operations/reference');
const cms = JSON.parse(file('apps/cms/package.json'));
for (const pkg of ['payload','next','react','@puckeditor/core','@payloadcms/plugin-mcp'])
  assert.ok(content.includes(cms.dependencies[pkg]), pkg + ' version mismatch');
const migrationCount = (file('apps/cms/src/migrations/index.ts').match(/\bname:/g) || []).length;
assert.ok(content.includes(migrationCount + ' 項已登記遷移'));

const layouts = describeRoutes(core);
assert.deepEqual(data('routes'),layouts,'Review changes to the application route index');
console.log(layouts.length,'framework entries and admin views');
const models = describeModels(core);
assert.deepEqual(data('models'),models,'Review changes to the field dictionary');
console.log(models.length,'models ·',models.flatMap(m=>m.fields).length,'top-level field types');
const articles = JSON.parse(read('navigation.json')).flatMap(group => group.docs);
const paths = new Set();
for (const id of articles) {
  const section = read('docs/' + id + '.mdx').split('## 原始碼索引')[1] || '';
  for (const [,path] of section.matchAll(/^- `([^`]+)`/gm)) paths.add(path);
}
for (const proposal of data('proposals')) for (const path of proposal.source.split('、')) paths.add('apps/cms/' + path);
for (const path of paths) {
  assert.ok(!path.startsWith('/') && !path.split('/').includes('..'), path);
  assert.ok(statSync(join(core,path)).isFile(), path);
}
console.log('Core', revision, '·', paths.size, 'source references ·', migrationCount, 'migrations');

const rest = file('docs/api/REST.md').split('\n');
const routeRows = new Map();
const entities = new Map();
let section = '';
let entity;
for (const [i, line] of rest.entries()) {
  if (line.startsWith('## ')) { section = line.slice(3); entity = undefined; }
  const heading = line.match(/^### `([^`]+)`(?: \((\w+)\))?$/);
  if (heading) {
    const [,slug,flag] = heading;
    entity = {
      slug, kind: section === 'Collections' ? 'Collection' : 'Global', line:i+1,
      flag: ({drafts:'有草稿',auth:'帳戶認證',upload:'檔案上傳'})[flag] ?? '一般',
    };
    entities.set(slug,entity);
  }
  const role = line.match(/^\| (anonymous|admin|reviewer|editor|viewer) \|/);
  if (entity && role) {
    const ops = entity.kind === 'Collection' ? ['讀','建','改','刪'] : ['讀','改'];
    const cells = line.split('|').slice(2,-1).map(v => v.trim());
    assert.equal(cells.length,ops.length);
    entity[role[1]] = cells.map((value,p) => {
      assert.ok(['yes','filtered','—','?'].includes(value), 'Unrecognised permission marker on line ' + (i+1));
      return value === '—' ? '' : ops[p] + (value === 'filtered' ? '*' : value === '?' ? '?' : '');
    }).filter(Boolean).join(' ') || '無';
  }
  if (line.startsWith('| `') || (section === 'Globals' && line.startsWith('`GET '))) {
    for (const [,key] of line.matchAll(/`((?:GET|POST|PUT|PATCH|DELETE|OPTIONS|HEAD) \/api\/[^\s`]+)`/g)) {
      assert.ok(!routeRows.has(key),key);
      routeRows.set(key,{restLine:i+1,nextLine:null});
    }
  }
}
const resources = data('resources');
assert.equal(resources.length,entities.size);
for (const row of resources) {
  const {name,group,mcp,...actual} = row;
  assert.deepEqual(actual,entities.get(row.slug),row.slug);
}
const routes = 'apps/cms/src/app/(payload)/api/';
for (const path of readdirSync(join(core,routes),{recursive:true})) {
  if (!path.endsWith('/route.ts') || path.includes('[...slug]')) continue;
  const url = '/api/' + path.slice(0,-9).replace(/\[([^\]]+)\]/g, ':$1');
  for (const [i, line] of file(routes+path).split('\n').entries()) {
    const method = line.match(/^export (?:const |(?:async )?function )(POST|PUT|PATCH|OPTIONS|GET|DELETE|HEAD)\b/);
    if (!method) continue;
    const key = method[1]+' '+url;
    assert.ok(!routeRows.get(key)?.nextLine, key);
    routeRows.set(key,{restLine:routeRows.get(key)?.restLine ?? null,nextLine:i+1});
  }
}
const http = data('http');
assert.equal(routeRows.size,http.length);
for (const {method,path,restLine,nextLine,source} of http) {
  const key = method+' '+path;
  assert.deepEqual({restLine,nextLine},routeRows.get(key),key);
  assert.equal(source,[restLine && 'REST.md',nextLine && 'Next.js'].filter(Boolean).join(' + '),key);
}
const fields = [];
let operation;
for (const [i,line] of file('docs/api/schema.graphql').split('\n').entries()) {
  const root = line.match(/^type (Query|Mutation) \{$/);
  if (root) {operation = root[1]; continue;}
  if (line === '}') operation = undefined;
  if (!operation || !line.trim()) continue;
  const match = line.match(/^  (\w+)(?:\((.*)\))?: (.+)$/);
  assert.ok(match, 'Unrecognised GraphQL field at line ' + (i+1));
  fields.push({operation,field:match[1],args:match[2]||'無',type:match[3],line:i+1});
}
assert.deepEqual(data('graphql').map(({purpose,...field}) => field),fields);
console.log(http.length,'HTTP method + path pairs ·',fields.length,'GraphQL signatures ·',resources.length,'resource access rows');

const tools = data('mcp');
const registrations = file('apps/cms/src/ai/mcp.ts').split('\n');
const keys = file('apps/cms/src/payload-types.ts').split('export interface PayloadMcpApiKey {')[1].split('\n}')[0];
const switches = [];
for (const [,group,body] of keys.matchAll(/^  '?([\w-]+)'?\?: \{([\s\S]*?)^  \};/gm)) {
  for (const [,key] of body.matchAll(/^    (\w+)\?: boolean/gm)) switches.push(group+'.'+key);
}
assert.deepEqual(switches.sort(), tools.map(t=>t.permission).sort());
for (const t of tools) {
  const group = t.permission.split('.')[0];
  const value = group === 'payload-mcp-tool' ? "name: '"+t.name+"'" : group === 'mediaTags' ? "'media-tags':" : group+':';
  assert.ok(registrations[t.line-1].includes(value), t.name + ' registration');
}
console.log(tools.length,'registered tools and permission switches');

function typeOf(p) {
  if (p.const !== undefined) return '固定 '+JSON.stringify(p.const);
  if (p.type) return Array.isArray(p.type)?p.type.join(' / '):p.type;
  return (p.anyOf || []).map(typeOf).join(' / ');
}
// Optional SDK response stays outside the documentation repository.
if (process.argv[3]) {
  const listed = JSON.parse(read(process.argv[3])).tools;
  assert.deepEqual(listed.map(t=>t.name).sort(),tools.map(t=>t.name).sort());
  for (const t of tools) {
    const schema = listed.find(v=>v.name === t.name).inputSchema;
    assert.deepEqual(Object.keys(schema.properties).sort(),t.parameters.map(p=>p.name).sort(),t.name);
    for (const p of t.parameters) {
      const prop = schema.properties[p.name];
      const def = prop.$ref ? schema.properties[prop.$ref.split('/').at(-1)] : prop;
      const label = t.name+'.'+p.name;
      assert.equal(p.presence, schema.required?.includes(p.name) ? '必填':'選填',label);
      assert.equal(p.type,typeOf(def),label);
      if (def.default !== undefined && !p.fallback.endsWith('（服務）')) assert.equal(p.fallback,String(def.default),label);
    }
  }
  console.log(tools.reduce((n,t)=>n+t.count,0),'top-level parameters checked against tools/list');
}
