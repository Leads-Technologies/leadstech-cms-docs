import assert from 'node:assert/strict'
import {load} from 'cheerio'
import {readFileSync} from 'node:fs'
import {normalize,prepareSearch,search} from '../src/search.ts'
const input=name=>JSON.parse(readFileSync('data/'+name+'.json','utf8'))

export function verifySearch(entries, atlas, previews) {
  const tools=input('mcp')
  const fields=input('graphql')
  const index=prepareSearch(entries)
  const queries=[
    ...tools.flatMap(t=>t.parameters.map(p=>['mcp-'+t.name,t.name+' '+p.name])),
    ...fields.flatMap(f=>f.args==='無'?[]:f.args.split(', ').map(a=>['graphql-'+f.field,f.field+' '+a.split(':')[0]]))
  ]
  assert.equal(queries.length,2619)
  const checks=[...entries.map(e=>[e.id,e.title]),...queries]
  const misses=[]
  for(const [id,text] of checks) if(!search(index,text).slice(0,14).some(e=>e.id===id)) misses.push(id+' '+text)
  assert.ok(!misses.length,'Missing top-14 results: '+misses.slice(0,20).join(', '))
  assert.deepEqual(search(index,'overrideLock').slice(0,4).map(e=>e.id).sort(),
    ['mcp-updateEvents','mcp-updateNews','mcp-updatePages','mcp-updatePosts'])
  const aliases=input('figureAliases')
  for(const name of Object.keys(aliases)) assert.equal(atlas.filter(f=>f.title===name).length,1,'Orphan diagram alias: '+name)
  const seen=new Set()
  const routes=new Map()
  const find=text=>{
    const key=normalize(text)
    if(!routes.has(key))routes.set(key,search(index,text).map(e=>e.path))
    return routes.get(key)
  }
  for(const figure of atlas) {
    const {title,path,labels,category,summary,article}=figure
    const $=load(previews[path],{xmlMode:true})
    const groups=new Set()
    $('text').each((_,element)=>{
      const parts=$(element).find('tspan').toArray().map(n=>$(n).text())
      for(const s of [$(element).text(),parts.join(' ')]) if(s.trim())groups.add(s)
    })
    const text=normalize([title,summary,labels,category,article].join(' '))
    for(const word of [...groups,title,...(aliases[title]??[])]) {
      assert.ok(normalize(word).split(' ').every(term=>text.includes(term)),title+' / '+word)
      assert.ok(find(word).includes(path),'Wrong diagram section for '+word+' in '+title+' / '+path)
      seen.add(path+' '+word)
    }
    for(const name of [title,...(aliases[title]??[])]){
      assert.ok(find(name).slice(0,14).includes(path),'Missing top-14 diagram route: '+name+' / '+path)
    }
  }
  assert.equal(new Set(atlas.map(f=>f.category)).size,8)
  console.log('Top 14:',entries.length,'exact titles,',queries.length,'qualified arguments.')
  console.log('Verified',seen.size,'diagram term and section pairs, including every historical alias.')
}
