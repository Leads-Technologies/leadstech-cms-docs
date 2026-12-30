// Run with the isolated CMS workspace's pinned Node and tsx. Do not load application .env files.
import {declarations,diffDeclarations,digestDeclarations,requireReviewedSchema} from './schema-diff.mjs';
import {rebuildRest} from './rebuild-rest.mjs';
import {collectOrigins,operationDigests,operationChanges,originLabel,requireReviewedOperations} from './operation-sources.mjs';
import {namedHandlers} from './handlers.mjs';
import {compareCSV,table} from './csv.mjs';
import {createRequire} from 'node:module';
import {execFileSync} from 'node:child_process';
import {readFileSync,existsSync,writeFileSync,readdirSync} from 'node:fs';
import {resolve,join,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {randomBytes,createHash} from 'node:crypto';
import assert from 'node:assert/strict';

const staging=process.argv[2]==='--stage'?process.argv[3]:null;
const delta=process.argv.includes('--delta') || !!staging;
assert.ok(process.argv.length===2||['--write','--delta'].includes(process.argv[2])||staging,'Choose --write, --delta, --stage or no arguments');
const stage=(name,value)=>{
  if(staging)writeFileSync(join(staging,name),typeof value==='string'?value:JSON.stringify(value,null,2)+'\n',{flag:'wx'});
};
assert.ok(!(delta && process.argv.includes('--write')),'The delta report cannot overwrite the baseline');
const docs=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const cwd=process.cwd();
const root=resolve(cwd,'../..');
const load=p=>JSON.parse(readFileSync(join(docs,'data',p+'.json'),'utf8'));
const data=(file,value)=>{
  if(delta) return stage(file+'.json',value);
  const dest=join(docs,'data',file+'.json');
  if(process.argv.includes('--write')) writeFileSync(dest,JSON.stringify(value,null,2)+'\n');
  else assert.deepEqual(load(file),value,'Refresh '+file+' after checking the pinned configuration in a private checkout.');
};
const fingerprint=s=>createHash('sha256').update(s).digest('hex');
assert.ok(existsSync('src/payload.config.ts'),'Run from the isolated Core apps/cms directory.');
for (const dir of [root,cwd]) {
  assert.ok(!readdirSync(dir).some(n=>/^\.env($|\.)/.test(n)&&!n.endsWith('.example')),'Use a clean demo copy without .env files.');
}
assert.ok(!process.env.DATABASE_URL && !process.env.PAYLOAD_SECRET && !process.env.CUSTOMER_MODULE_SITES,'Use a clean environment.');
const git=(...args)=>execFileSync('git',args,{cwd:root,encoding:'utf8'}).trim();
const core=git('rev-parse','HEAD');
if(process.argv.includes('--write'))assert.equal(core,load('approvedCounts').core,'Review Core SHA before synchronizing a snapshot');
assert.equal(git('status','--porcelain','--untracked-files=normal'),'','Core must match its checkout.');
const require=createRequire(join(cwd,'package.json'));
const {printSchema,validateSchema}=require('graphql');
process.env.PAYLOAD_SECRET=randomBytes(32).toString('hex');
process.env.JOBS_AUTORUN='off';
// Only assemble configuration and schema. No getPayload(), database initialization, or server.
const config=await (await import(join(cwd,'src/payload.config.ts'))).default;
const {configToSchema}=await import(join(cwd,'node_modules/@payloadcms/graphql/dist/index.js'));
const {schema}=configToSchema(config);
assert.deepEqual(validateSchema(schema),[]);
const sdl=printSchema(schema);
const checked=readFileSync(join(root,'docs/api/schema.graphql'),'utf8');
const previous=declarations(checked),live=declarations(sdl);
const difference=diffDeclarations(previous,live);
const {rendered:rest,report:restSummary}=await rebuildRest();
stage('REST.md',rest);
stage('schema.graphql',sdl);
const origins=collectOrigins(root,config);
stage('origins.json',origins);
const keyHashes=operationDigests(origins);
const oldHashes=existsSync(join(docs,'data','operationDigests.json'))?load('operationDigests'):{};
const earlier=load('registration');
const knownSources=earlier.customSources??{};
const edits=operationChanges(oldHashes,keyHashes,origins);
for(const e of edits){
  if(e.state==='removed'&&knownSources[e.key])e.source=knownSources[e.key];
}
stage('operations.json',edits);
if(!process.argv.includes('--write')){
  if(delta){
    for(const edit of edits)console.log('Pending',edit.state,edit.key,edit.source);
    for(const diff of difference)console.log('SDL',diff.key,diff.committed??'∅','→',diff.reconstructed??'∅');
    console.log('REST lines differing from committed file:',restSummary.lines);
  }else{
    requireReviewedOperations(edits);
    requireReviewedSchema(earlier.schema.difference,difference);
    assert.deepEqual(restSummary,earlier.rest,'Unexpected Core REST.md generation result');
  }
}
data('operationDigests',keyHashes);
const defs=(r,prefix)=>(r.endpoints||[]).map(e=>e.method.toUpperCase()+' '+prefix+(e.path==='/'?'':e.path));
const allRoutes=[...defs(config,'/api'),...config.collections.flatMap(c=>defs(c,'/api/'+c.slug)),...config.globals.flatMap(g=>defs(g,'/api/globals/'+g.slug))];
const routes=[...new Set(allRoutes)].sort();
const http=load('http');
const old=new Set(http.map(r=>r.method+' '+r.path));
const next=[...namedHandlers(root).keys()];
const union=[...new Set([...routes,...next])].sort();
assert.deepEqual(Object.keys(origins),union,'Handler-level provenance and route keys disagree');
if(!delta) assert.deepEqual([...old].filter(k=>!union.includes(k)),[],'Stale HTTP operations');
const extra=union.filter(k=>!old.has(k));
const changes=[
  ...extra.filter(k=>!load('registration').extra.includes(k)).map(k=>'Added '+k),
  ...load('registration').extra.filter(k=>!extra.includes(k)).map(k=>'Removed '+k),
];
if(!delta && changes.length && !process.argv.includes('--write')) {
  throw new Error(changes.join('\n')+'\nReview endpoints in the corresponding collection, global or Payload configuration.');
}
// Reproduce the method-first match in Payload's handleEndpoints without invoking an endpoint.
const {match}=createRequire(require.resolve('payload'))('path-to-regexp');
const preferences=config.collections.find(c=>c.slug==='payload-preferences').endpoints;
const examples=[
  ['post','/access','/:key'],['post','/access/37','/access/:id?'],
  ['get','/count','/:key'],['get','/versions','/:key'],['get','/37','/:key'],
  ['delete','/37','/:key'],['patch','/37','/:id'],['get','/versions/37','/versions/:id'],
];
for(const [method,path,expected] of examples){
  const first=preferences.find(e=>e.method===method && match(e.path,{decode:decodeURIComponent})(path));
  assert.equal(first?.path,expected,'payload-preferences '+method+' '+path+' handler precedence');
}
console.log('Matched',examples.length,'preference routing cases without reading or writing preferences.');

const resources=[...config.collections,...config.globals];
const flags=resources.map(c=>({slug:c.slug,versions:!!c.versions,drafts:!!c.versions?.drafts,graphQL:c.graphQL!==false,verify:!!c.auth?.verify}));
data('registration',{core,registrations:routes.length,routeDigest:fingerprint(routes.join('\n')),unionDigest:fingerprint(union.join('\n')),extra,flags,
  customSources:Object.fromEntries(extra.filter(k=>origins[k].some(r=>r.matches.length)).map(k=>[k,originLabel(origins[k])])),
  rest:restSummary,
  schema:{committed:fingerprint(checked),reconstructed:fingerprint(sdl),
    committedAST:digestDeclarations(previous),reconstructedAST:digestDeclarations(live),difference}});
function fields(list,prefix='') {
  return list.flatMap(f=>{
    if(f.type==='tabs')return f.tabs.flatMap(t=>fields(t.fields||[],prefix+(t.name?t.name+'.':'')));
    if(!f.name)return fields(f.fields||[],prefix);
    if(f.type==='ui')return [];
    const name=prefix+f.name;
    const info={name,kind:f.type};
    for (const key of ['required','hasMany','localized','unique','virtual']) if(f[key])info[key]=true;
    if(f.relationTo)info.to=f.relationTo;
    if(f.admin?.readOnly)info.readOnly=true;
    const access=Object.keys(f.access||{}).sort();
    if(access.length)info.access=access;
    if(f.defaultValue!==undefined)info.defaultKind=typeof f.defaultValue;
    if(f.type==='blocks')info.blocks=(f.blocks||[]).map(b=>b.slug);
    return [info,...fields(f.fields||[],name+(f.type==='array'?'[]':'')+'.')];
  });
}
data('fieldRules',Object.fromEntries(resources.map(c=>[c.slug,fields(c.fields)])));
const rows=new Map()

const csv=(value)=>Array.isArray(value)?value.join(','):value??""
const bool=(value)=>!!value
function visit(resource,fields=[],parents=[],inside=false) {
  for(const f of fields) {
    const named=typeof f.name==='string' && f.name.length
    let path=named?[...parents,f.name]:parents
    if(named && f.type!=='ui') {
       const row={resource,path:path.join('.'),type:f.type,requiredFlag:bool(f.required),defaultKind:typeof f.defaultValue,relationTo:csv(f.relationTo),hasMany:bool(f.hasMany),localized:bool(f.localized),validation:typeof f.validate==='function',access:Object.keys(f.access||{}).sort().join(','),hidden:bool(f.hidden),virtual:bool(f.virtual),inBlock:inside}
       const key=resource+':'+row.path
       if(rows.has(key) && JSON.stringify(row)!==JSON.stringify(rows.get(key))) throw Error('Ambiguous field path: '+key)
       rows.set(key,row)
    }
    if(f.fields)visit(resource,f.fields,path,inside)
    if(f.tabs) for(const tab of f.tabs)visit(resource,tab.fields,tab.name?[...path,tab.name]:path,inside)
    if(f.blocks) for(const block of f.blocks)visit(resource,block.fields,[...path,'['+block.slug+']'],true)
  }
}
for (const r of [...config.collections,...config.globals])visit(r.slug,r.fields)

const fieldsHeader='resource path type requiredFlag defaultKind relationTo hasMany localized validation access hidden virtual inBlock';
const rendered=table(fieldsHeader,[...rows.values()].map(row=>fieldsHeader.split(' ').map(k=>row[k])));
if(delta){
  stage('fields.csv',rendered);
  const known=new Set([...old,...load('registration').extra]);
  const summary=(label,before,after)=>{
    const added=[...after].filter(k=>!before.has(k));
    const removed=[...before].filter(k=>!after.has(k));
    console.log(label, before.size, '->',after.size);
    for (const value of added) console.log('+',value);
    for (const value of removed) console.log('-',value);
  };
  console.log('Private comparison, no baseline files changed:',core);
  summary('HTTP',known,new Set(union));
  const roots=new Set([...live.keys()].filter(k=>/^(Query|Mutation)\./.test(k)));
  summary('GraphQL',new Set(load('graphql').map(g=>g.operation+'.'+g.field)),roots);
  const paths=readFileSync(join(docs,'static/reference/fields-'+load('registration').core.slice(0,8)+'.csv'),'utf8')
    .trimEnd().split('\n').slice(1).map(line=>line.split(',').slice(0,2).join(':'));
  summary('Field paths',new Set(paths),new Set(rows.keys()));
  const beforeFlags=load('registration').flags;
  console.log('Registration flags changed:',flags.filter(f=>JSON.stringify(f)!==JSON.stringify(beforeFlags.find(r=>r.slug===f.slug))).map(f=>f.slug));
  console.log('Reconstructed SDL differs from baseline:',fingerprint(sdl)!==load('registration').schema.reconstructed);
}else{
  assert.equal(rows.size,load('approvedCounts').paths,'Review recursive field paths');
  assert.equal([...rows.values()].filter(r=>r.inBlock).length,load('approvedCounts').blockPaths,'Review field paths inside blocks');
  compareCSV(join(docs,'static/reference/fields-'+core.slice(0,8)+'.csv'),rendered,process.argv.includes('--write'));
  console.log('Validated',rows.size,'recursive field paths including block fields.');
  console.log('Validated',core,routes.length,'Payload registrations,',union.length,'including named HTTP handlers,',extra.length,'additional entries,',difference.length,'SDL field differences.');
}
