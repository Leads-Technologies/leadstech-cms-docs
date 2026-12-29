import {readFileSync,statSync} from 'node:fs'
import {join} from 'node:path'
import {execFileSync} from 'node:child_process'
import assert from 'node:assert/strict'
const read = p => readFileSync(p, 'utf8').replace(/\r\n/g,'\n')
const data = k => JSON.parse(read('data/' + k + '.json'))
export function sourceIndex() {
  const core = new Set()
  const docs = new Set()
  const articles = JSON.parse(read('navigation.json')).flatMap(group => group.docs)
  for (const id of articles) {
    const section = read('docs/' + id + '.mdx').split('## 原始碼索引')[1]
    assert.ok(section, 'Missing source section: ' + id)
    const destination = id === 'architecture/atlas' ? docs : core
    const size = [...section.matchAll(/^- (?:\*\*[^*]+\*\*\s*)?\x60([^\x60]+)\x60/gm)]
    assert.ok(size.length, 'Missing references: ' + id)
    for (const [,path] of size) {
      assert.ok(!path.startsWith('/') && !path.split('/').includes('..'), id)
      destination.add(path)
    }
  }
  for (const proposal of data('proposals')) for (const path of proposal.source.split('、')) core.add('apps/cms/' + path)
  for (const path of docs) assert.ok(statSync(path).isFile(), path)
  assert.deepEqual([...docs].sort(), ['plugins/diagrams.ts','plugins/localSearch.ts','src/components/Atlas.tsx'])
  return {core:[...core].sort(), docs:[...docs].sort()}
}

export function checkEnvironment(root) {
  const article = read('docs/architecture/configuration.mdx')
  const template = read(join(root,'.env.example'))
  const templateKeys = [...template.matchAll(/^#?[ \t]*([A-Z_0-9]+)[ \t]*=/gm)].map(m=>m[1]).sort()
  assert.equal(new Set(templateKeys).size,56,'Review .env.example and update key coverage')
  const files = execFileSync('git',['-C',root,'ls-files','apps/cms/src','apps/central/src','apps/publish',
    'apps/code-host/src','packages/ai-gateway/src','scripts/eds'],{encoding:'utf8'}).split('\n')
  const reads = new Map()
  const computed = []
  for (const file of files) {
    if (!/\.(?:[tj]sx?|mjs)$/.test(file) || /\b(?:migrations|spec|test|tests)\b|\.d\.ts$/.test(file)) continue
    const body = read(join(root,file))
    const names = [...body.matchAll(/\b(?:process\.)?env\.([A-Z][A-Z_0-9]*)\b/g)].map(m=>m[1])
    for (const [,block] of body.matchAll(/\b(?:const|let)\s*\{([^{}]+)\}\s*=\s*(?:process\.)?env\b/g))
      for (const part of block.split(',')) {
        const key = part.trim().match(/^[A-Z][A-Z_0-9]*\b/)?.[0]
        if(key) names.push(key)
      }
    for (const key of new Set(names)) {
      if(!reads.has(key)) reads.set(key,[])
      reads.get(key).push(file)
    }
    for (const match of body.matchAll(/\b(?:process\.)?env\[[^\]\n]+\]/g))
      computed.push(file + ':' + body.slice(0,match.index).split('\n').length)
  }
  for (const key of new Set([...templateKeys,...reads.keys()])) {
    const token = String.fromCharCode(96) + key + String.fromCharCode(96)
    assert.ok(article.includes(token), 'Undocumented setting: '+key+' in '+(reads.get(key)?.[0]||'.env.example'))
  }
  for (const key of ['COMMERCE_ACCESS_AUDIENCE_<HOST_KEY>','COMMERCE_STRIPE_<PROFILE>','AI_<NAME>_KEY'])
    assert.ok(article.includes(key), 'Missing dynamic key '+key)
  assert.equal(computed.length,6,'Review computed environment keys: '+computed.join(', '))
  console.log(templateKeys.length,'template keys,',reads.size,'literal names,',computed.length,'computed references')
  return {templateKeys,reads:Object.fromEntries([...reads].sort(([a],[b])=>a<b?-1:a>b?1:0)),computed}
}
