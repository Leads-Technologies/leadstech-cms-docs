// Review-only export. Neither the source checkout nor Docs is a staging area.
// No private schema, discovery document or candidate is copied into Pages.
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {mkdirSync,readFileSync,realpathSync,writeFileSync} from 'node:fs'
import {basename,dirname,join,resolve,relative} from 'node:path'
import {parse,print} from 'graphql'
import {compareCSV,hash,splitRecord} from './csv.mjs'
import {renderTables} from './references.mjs'
import {inspectDiscovery} from './discovery.mjs'
import {describeHttp,graphql} from '../src/contracts.ts'
import {describeModels} from './schema.mjs'
import {articles,updatedReferences} from './downloads.mjs'

assert.equal(process.argv.length,5,'Pass <isolated Core> <tools/list JSON with capture> <new private directory>')
assert.ok(!process.env.GITHUB_ACTIONS,'Never load private inputs in public CI')
const core=realpathSync(process.argv[2])
const sdk=realpathSync(process.argv[3])
const output=join(realpathSync(dirname(resolve(process.argv[4]))),basename(resolve(process.argv[4])))
const outside=(base,file)=>relative(base,file).startsWith('..'+'/')
for(const input of [core,sdk,output])assert.ok(outside(realpathSync('.'),input),'Choose a location outside Docs')
assert.ok(outside(core,output)&&outside(core,sdk),'Store the export and discovery outside Core')
process.umask(0o077)
mkdirSync(output,{mode:0o700})
const read=file=>readFileSync(file,'utf8')
const staged=file=>JSON.parse(read(join(output,file+'.json')))
const data=file=>JSON.parse(read('data/'+file+'.json'))
const save=(file,obj)=>writeFileSync(join(output,file+'.json'),JSON.stringify(obj,null,2)+'\n',{flag:'wx'})
const git=(...args)=>execFileSync('git',['-C',core,...args],{encoding:'utf8'}).trim()
const sha=git('rev-parse','HEAD')
const revision=sha.slice(0,8)
const sample=JSON.parse(read(sdk))
const capture=inspectDiscovery(sample,sha,git('rev-parse','HEAD^{tree}'),Date.now())
const bin=resolve(core,'node_modules/.bin')
execFileSync(resolve(bin,'node'),['--import','tsx',resolve('scripts/inspect-core.mjs'),'--stage',output],{
  cwd:join(core,'apps/cms'),env:{HOME:process.env.HOME,PATH:bin+':/usr/bin:/bin:/usr/sbin:/sbin'},stdio:'inherit',
})
assert.equal(git('status','--porcelain','--untracked-files=all'),'','Private checkout changed during inspection')
const reg=staged('registration')
assert.equal(reg.core,sha)
const baseline=data('registration')
const key=row=>row.method+' '+row.path
const known=new Map(data('http').map(h=>[key(h),h]))
const operations=staged('operations')
const pending=new Set(operations.map(op=>op.key))
const sourceRows=new Map()
let inGlobals=false
for(const [i,line] of read(join(output,'REST.md')).split('\n').entries()){
  if(line.startsWith('## '))inGlobals=line.slice(3)==='Globals'
  if(!line.startsWith('| \x60')&&!(inGlobals&&line.startsWith('\x60GET ')))continue
  for (const [,k] of line.matchAll(/\x60((?:GET|POST|PUT|PATCH|DELETE|OPTIONS|HEAD) \/api\/[^\s\x60]+)\x60/g)){
    assert.ok(!sourceRows.has(k),'Duplicate REST row '+k)
    sourceRows.set(k,{restLine:i+1,nextLine:null})
  }
}
const origins=staged('origins')
for(const [k,records] of Object.entries(origins)){
  const next=records.find(r=>r.type==='Next.js')
  if(next)sourceRows.set(k,{restLine:sourceRows.get(k)?.restLine??null,nextLine:Number(next.matches[0].handler.split(':').at(-1))})
}
const unresolved=[]
const listed=[]
const extra=[]
for(const k of Object.keys(origins)){
  const info=sourceRows.get(k)
  if(!info){extra.push(k);continue}
  const [method,path]=k.split(' ')
  const row=known.get(k)??{method,path,purpose:'待審',group:'待審',scope:'待審',note:'待審'}
  const source=[info.restLine&&'REST.md',info.nextLine&&'Next.js'].filter(Boolean).join(' + ')
  listed.push({...row,...info,source})
}
for(const k of sourceRows.keys())if(!origins[k])unresolved.push('Unregistered source row '+k)
const inventory=describeHttp(reg.flags,listed,extra).map(h=>pending.has(key(h))?
  {...h,state:'待判讀',condition:'核對來源、權限與行為後才可納入公開版本。'}:h)
const knownRoots=new Map(graphql.map(g=>[g.operation+'.'+g.field,g]))
const roots=[]
for(const def of parse(read(join(core,'docs/api/schema.graphql'))).definitions){
  if(def.kind!=='ObjectTypeDefinition'||!['Query','Mutation'].includes(def.name.value))continue
  const operation=def.name.value
  for(const node of def.fields){
    const field=node.name.value
    const name=operation+'.'+field
    const g=knownRoots.get(name)
    const args=node.arguments.map(arg=>print(arg)).join(', ')||'無'
    const type=print(node.type)
    const line=node.loc.startToken.line
    if(!g||args!==g.args||type!==g.type)unresolved.push('Review '+name)
    roots.push({...g,operation,field,args,type,line})
    knownRoots.delete(name)
  }
}
for(const name of knownRoots.keys())unresolved.push('Removed '+name)
const tools=data('mcp')
const discovered=new Map(sample.tools.map(t=>[t.name,t]))
for(const tool of tools){
  const match=discovered.get(tool.name)
  assert.ok(match,'Review removed MCP tool '+tool.name)
  const first=Object.keys(match.inputSchema.properties??{}).sort()
  assert.deepEqual(first,tool.parameters.map(p=>p.name).sort(),'Review MCP parameters for '+tool.name)
  discovered.delete(tool.name)
}
assert.equal(discovered.size,0,'Review new MCP tools: '+[...discovered.keys()].join(', '))
assert.equal(capture.discovery,data('review').discovery,'Review MCP type/constraint changes before carrying forward the descriptions')
const {counts,tables}=renderTables({operations:inventory,roots,tools,extras:extra})
tables.fields=read(join(output,'fields.csv'))
const fields=bytes=>new Map(bytes.trimEnd().split('\n').slice(1).map(line=>{
  const [resource,path,...rest]=splitRecord(line)
  return [resource+'.'+path,JSON.stringify(rest)]
}))
const newer=fields(tables.fields)
const previous=fields(read('static/reference/fields-'+baseline.core.slice(0,8)+'.csv'))
function changes(a,b){
  const result={added:[],removed:[],changed:[]}
  for(const name of new Set([...a.keys(),...b.keys()])){
    if(!a.has(name))result.added.push(name)
    else if(!b.has(name))result.removed.push(name)
    else if(a.get(name)!==b.get(name))result.changed.push(name)
  }
  return result
}
const models=describeModels(core)
save('models',models)
const fieldLines=items=>new Map(items.flatMap(m=>m.fields.map(f=>[m.slug+'.'+f.field,f.line])))
const before=fieldLines(data('models')),after=fieldLines(models)
const movement=changes(before,after).changed.map(key=>({key,from:before.get(key),to:after.get(key)}))
save('source-lines',movement)
save('field-changes',changes(previous,newer))
const blockPaths=tables.fields.trimEnd().split('\n').filter(line=>line.endsWith(',True')).length
const countsForReview={core:sha,...counts,paths:newer.size,blockPaths}
save('counts-for-review',countsForReview)
const destination=join(output,'reference')
mkdirSync(destination)
const names={}
for(const [kind,bytes] of Object.entries(tables)){
  const name=kind+'-'+revision+'.csv'
  compareCSV(join(destination,name),bytes,true)
  names[name]=hash(bytes)
}
assert.equal(Object.keys(names).length,5)
const labels=updatedReferences(articles(),sha,'0'.repeat(40))
const links=[...labels.values()].flatMap(source=>[...source.matchAll(/\]\(([^)\s]+\.csv)\)/g)].map(m=>m[1]))
assert.ok(links.every(href=>Object.hasOwn(names,basename(href)))&&links.length===17,'Review release links')
if(sha!==baseline.core)unresolved.push('Candidate requires manual review, new private verification and an immutable Docs asset commit')
if(reg.rest.lines.length)unresolved.push('REST.md differs from generator')
if(JSON.stringify(reg.schema.difference)!==JSON.stringify(baseline.schema.difference))unresolved.push('Review changed SDL differences')
save('review',{status:'PRIVATE REVIEW ONLY',core:sha,...capture,tables:names,counts:countsForReview,
  linksChecked:links.length,changedSourceLines:movement.length,operationDecisions:operations.length,unresolved})
console.log('Private draft only. No reference was promoted.',revision,countsForReview)
