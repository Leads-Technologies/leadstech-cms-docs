import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {sourceIndex} from './sources.mjs'
import {hash} from './csv.mjs'
import {checkPins} from './downloads.mjs'
import {http,graphql} from '../src/contracts.ts'

const read = path => readFileSync(path,'utf8').replace(/\r\n/g,'\n')
const load = name => JSON.parse(read('data/'+name+'.json'))
const digest = value => hash(JSON.stringify(value))
const byKey = entries => {
  const pairs = entries.map(([key,value])=>[key,digest(value)])
  assert.equal(new Set(pairs.map(([k])=>k)).size,pairs.length,'Duplicate contract identifier')
  return Object.fromEntries(pairs.sort(([a],[b])=>a<b?-1:a>b?1:0))
}
function group(snapshot, name, rows, identify) {
  const entries=rows.map(r=>[identify(r),r])
  snapshot[name]=byKey(entries)
  const keys=[...new Set(rows.flatMap(r=>Object.keys(r)))]
  snapshot[name+' columns']=byKey(keys.map(field=>[field,
    entries.map(([k,r])=>[k,r[field]]).sort(([a],[b])=>a<b?-1:a>b?1:0)]))
}

function checkSupplement(extra) {
  const text=read('docs/api/registrations.mdx')
  const rows=[...text.matchAll(/^\| \x60(\/api\/[^\x60]+)\x60 \| ([^|]+)\| (.+) \|$/gm)]
  const pairs = rows.flatMap(([,path,methods,condition]) =>
    [...methods.matchAll(/\x60([A-Z]+)\x60/g)].map(([,method])=>[method+' '+path,condition]))
  const known=pairs.map(([key])=>key)
  const delta=[...extra.filter(k=>!known.includes(k)),...known.filter(k=>!extra.includes(k))]
  assert.ok(!delta.length,'Review docs/api/registrations.mdx vs registration.extra: '+delta.join(', '))
  assert.equal(pairs.length, extra.length,'Documentation duplicate')
  return byKey(pairs)
}

export const fontSources = {
  'inter-OFL.txt':'@fontsource-variable/inter',
  'jetbrains-mono-OFL.txt':'@fontsource-variable/jetbrains-mono',
}
export function fonts(directory) {
  return Object.fromEntries(Object.entries(fontSources).map(([file,pkg])=>{
    const bytes=readFileSync(directory+'/'+file)
    assert.ok(bytes.equals(readFileSync('node_modules/'+pkg+'/LICENSE')),file+' does not match the installed licence')
    return [file,hash(bytes)]
  }))
}

export function snapshot() {
  const reg=load('registration')
  const revision=reg.core.slice(0,8)
  const handbook=read('docs/operations/reference.mdx')
  assert.match(reg.core,/^[0-9a-f]{40}$/)
  assert.equal(handbook.match(/Core Git commit\s*\|\s*\x60([a-f0-9]{40})\x60/)?.[1],reg.core,'operations/reference: Core Git commit')
  const home=read('src/pages/index.tsx')
  assert.match(home,/const version\s*=\s*registration\.core\.slice\(0,\s*8\)/,'Homepage must use the reviewed Core')
  assert.match(home,/CMS CORE\s*<span>\{version\}<\/span>/,'Homepage version binding')
  assert.ok(home.includes('<b>Core {version} 操作提示</b>'),'Homepage notice revision binding');
  assert.match(read('docusaurus.config.ts'),/registration\.core\.slice\(0,\s*8\)/,'Footer version binding')
  const keys=http.map(h=>h.method+' '+h.path).sort()
  assert.equal(new Set(keys).size,keys.length,'Duplicate HTTP operation')
  assert.ok(!keys.includes('GET /api/demo-page-state'),'Demo endpoint must stay private')
  const articles=JSON.parse(read('navigation.json')).flatMap(g=>g.docs)
  const references=sourceIndex()
  const tools=load('mcp')
  for(const row of tools){
    const custom=row.permission.startsWith('payload-mcp-tool.')
    const match=/^(find|create|update)([A-Z]\w+)$/.exec(row.name)
    if(custom) assert.equal(row.permission,'payload-mcp-tool.'+row.name,row.name+' permission')
    else {
      assert.ok(match,row.name+' native operation')
      const [,op,resource]=match
      assert.equal(row.permission,resource[0].toLowerCase()+resource.slice(1)+'.'+op,row.name+' permission')
    }
    assert.equal(row.count,row.parameters.length,row.name+' parameter count')
    for(const key of ['prerequisite','boundary','boundaryResult','readback','evidence','review'])
      assert.ok(row[key]?.trim(),row.name+' '+key)
    for (const p of row.parameters) assert.ok(p.description.trim(),row.name+'.'+p.name+' description')
  }
  const state = {}
  group(state,'http.json',http,h=>h.method+' '+h.path)
  group(state,'graphql.json',graphql,g=>g.operation+'.'+g.field)
  group(state,'mcp.json',tools.map(({parameters,...t})=>t),t=>t.name)
  group(state,'mcp.json inputs',tools.flatMap(t=>t.parameters.map(p=>({...p,tool:t.name}))),p=>p.tool+'.'+p.name)
  group(state,'resources.json',load('resources'),r=>r.slug)
  group(state,'proposals.json',load('proposals'),p=>p.name)
  group(state,'routes.json',load('routes'),r=>r.label+' '+r.pattern)
  group(state,'models.json',load('models'),m=>m.slug)
  for (const name of ['fieldRules','access','registration','figureAliases','approvedCounts']) state[name+'.json']=byKey(Object.entries(load(name)))
  const operations=load('operationDigests')
  const registered=new Set(Object.keys(operations))
  const actual=new Set(keys)
  const missing=[...registered].filter(key=>!actual.has(key))
  const added=keys.filter(key=>!registered.has(key))
  if(missing.length||added.length)throw Error('http.json / operationDigests.json mismatch: '+[...missing,...added].join(' / '))
  state['operationDigests.json']=byKey(Object.entries(operations))
  state['registration.json / customSources']=byKey(Object.entries(reg.customSources))
  state['registrations.mdx']=checkSupplement(reg.extra)
  state['sources']=byKey(Object.entries(references))
  state['links and navigation']=byKey(['home','retiredSections'].map(k=>[k,load(k)]))
  state['licences']=fonts('static/licenses')
  state['diagrams']=byKey(articles.flatMap(id=>{
    const content=read('docs/'+id+'.mdx')
    assert.equal(content.split('sidebar_label:').length,2,'Duplicate front matter: '+id)
    let inFence=false
    for (const line of content.split('\n')) {
      if (line.startsWith(String.fromCharCode(96).repeat(3))) inFence=!inFence
      else if(!inFence) assert.equal(line.split(String.fromCharCode(96)).length%2,1,'Unbalanced inline code: '+id)
    }
    assert.ok(!inFence,'Unclosed code block: '+id)
    return [...content.matchAll(/^\x60{3}mermaid\n([\s\S]*?)\n\x60{3}/gm)].map(([,body],i)=>[id+'#'+(i+1),body])
  }))
  state['source lists']=byKey(articles.map(id=>[id,read('docs/'+id+'.mdx').split('## 原始碼索引')[1].trim()]))
  assert.equal(Object.keys(state.diagrams).length,68)
  // Keep the reviewed decision text independent of totals and diagram checks.
  const decisions=[
    ['content/sites','移除站點與封存'],
    ['content/entries','只改屬性時仍要傳完整欄位'],
    ['ai/assistant','圖片建議與批次寫入'],
    ['api/registrations','使用者偏好'],
    ['operations/known-issues','四項應先暫停的操作'],
    ['operations/known-issues','Core 修復清單'],
    ['ai/mcp','以 Codex 接入'],
    ['ai/validation','23 個工具的獨立驗收表'],
  ]
  state['operation guidance']=byKey(decisions.map(([id,heading])=>{
    const text=read('docs/'+id+'.mdx').split('\n## '+heading+'\n')
    assert.equal(text.length,2,'Check critical section '+id+' / '+heading)
    return [id+' / '+heading,text[1].split('\n## ')[0].trim()]
  }))

  // Capture figure captions, adjacent instructions, examples and interactive
  // flow text as well as the exact Mermaid source and selected decisions.
  state['reviewed guidance']=byKey(articles.map(id=>[id,read('docs/'+id+'.mdx')]));
  state['interactive guidance']=byKey(['src/components/RequestMap.tsx','src/pages/index.tsx',
    'plugins/transcript.ts','plugins/diagrams.ts','scripts/verify-vendor.cjs','vendor/README.md'].map(p=>[p,read(p)]));
  state['versions']=byKey(articles.flatMap(id=>{
    const matches=[...read('docs/'+id+'.mdx').matchAll(/\b[0-9a-f]{8}(?:[0-9a-f]{32})?\b/g)].map(m=>m[0])
    return matches.length?[[id,matches]]:[]
  }))
  return {core:reg.core, revision, state, downloadsCommit:checkPins(reg.core), keys, expectedUnion:reg.unionDigest, sources:references}
}

export function verifySnapshot(current, recorded) {
  assert.equal(recorded.format,1,'Unsupported contract format')
  assert.equal(current.core,recorded.core,'Core SHA does not match review.json')
  assert.equal(current.downloadsCommit,recorded.downloadsCommit,'Wrong immutable CSV download commit')
  const stamp=Date.parse(recorded.reviewedAt)
  assert.ok(Number.isFinite(stamp) && stamp <= Date.now()+300000 && stamp >= Date.now()-90*86400000,
    'Core evidence expired or has a future timestamp. Recheck the frozen revision in a private workspace.')
  const diff=[]
  for (const key of new Set([...Object.keys(current.state),...Object.keys(recorded.state)])) {
    const now=current.state[key]??{}
    const then=recorded.state[key]??{}
    for (const name of new Set([...Object.keys(now),...Object.keys(then)])) {
      if(now[name]!==then[name]) diff.push(key+' / '+name+' '+(now[name]===undefined?'removed':then[name]===undefined?'added':'changed'))
    }
  }
  assert.ok(!diff.length,'Review against Core before publishing:\n'+diff.slice(0,25).join('\n'))
  assert.equal(hash(current.keys.join('\n')),current.expectedUnion,'Core route union digest')
}
