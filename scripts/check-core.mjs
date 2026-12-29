// Optional, read-only cross-check. No checkout, network access or CMS credentials are required by the Pages build.
import {namedHandlers} from './handlers.mjs';
import {sourceIndex, checkEnvironment} from './sources.mjs';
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
assert.equal(data('registration').core, revision, 'Core must match the runtime snapshot');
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
const {core:paths,docs:docPaths} = sourceIndex();
checkEnvironment(core);
for(const rule of [...Object.values(data('access').closed),...Object.values(data('access').versions)]){
  const [name,ranges]=rule.source.split(':');
  const n=file('apps/cms/src/'+name).split('\n').length;
  assert.ok(ranges.split(/[,–]/).every(x=>Number(x)>=1 && Number(x)<=n),rule.source);
}
for (const path of paths) {
  assert.ok(!path.startsWith('/') && !path.split('/').includes('..'), path);
  assert.ok(statSync(join(core,path)).isFile(), path);
}
console.log('Core', revision, '·', paths.length, 'Core paths ·', docPaths.length, 'Docs paths ·', migrationCount, 'migrations');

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
for (const [key,{nextLine}] of namedHandlers(core)) {
  routeRows.set(key,{restLine:routeRows.get(key)?.restLine??null,nextLine});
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
  const native=/^(find|create|update)([A-Z]\w+)$/.exec(t.name);
  if(group==='payload-mcp-tool') assert.equal(t.permission,group+'.'+t.name,t.name+' permission');
  else {
    assert.ok(native,t.name);
    assert.equal(t.permission,native[2][0].toLowerCase()+native[2].slice(1)+'.'+native[1],t.name+' permission');
  }
  const value = group === 'payload-mcp-tool' ? "name: '"+t.name+"'" : group === 'mediaTags' ? "'media-tags':" : group+':';
  assert.ok(registrations[t.line-1].includes(value), t.name + ' registration');
}
console.log(tools.length,'registered tools and permission switches');

function constraint(def) {
  if(def.const === true) return '只接受 true'
  if(def.enum) return def.enum.join('、')
  if(def.items?.anyOf) return '可接受 '+def.items.anyOf.length+' 種結構'
  if(def.items?.enum) return '陣列元素只接受 '+def.items.enum.join('、')+'。'
  if(def.items?.type) return '元素 '+def.items.type
  if(def.required?.length) return '物件必要欄位 '+def.required.join('、')
  if(def.exclusiveMinimum === 0 && def.type==='integer' && def.maximum===Number.MAX_SAFE_INTEGER)
    return '安全正整數，最大 9,007,199,254,740,991。'
  const limits = []
  for(const [key,label] of [['minimum','最小'],['maximum','最大'],['minLength','最短'],['maxLength','最長']]) {
    if(def[key] !== undefined) limits.push(label+' '+def[key])
  }
  if(def.pattern) limits.push(def.pattern)
  return limits.join('，') || '—'
}

function typeOf(p) {
  if (p.const !== undefined) return '固定 '+JSON.stringify(p.const);
  if (p.type) return Array.isArray(p.type)?p.type.join(' / '):p.type;
  return (p.anyOf || []).map(typeOf).join(' / ');
}
// Optional SDK response stays outside the documentation repository.
if (process.argv[3]) {
  const listed = JSON.parse(read(process.argv[3])).tools;
  assert.ok(listed.every(t=>t.outputSchema===undefined),'New MCP output contract requires review');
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
      assert.equal(p.rule,constraint(def),label+' rule');
      if (def.default !== undefined && !p.fallback.endsWith('（服務）')) assert.equal(p.fallback,String(def.default),label);
    }
  }
  console.log(tools.reduce((n,t)=>n+t.count,0),'top-level parameters checked against tools/list');
}
