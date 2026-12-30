import {parse,print} from 'graphql'
import {hash} from './csv.mjs'
import assert from 'node:assert/strict'

const byName=(a,b)=>a.name.value.localeCompare(b.name.value,'en')
const canonical=node=>{
  if(!node || typeof node!=='object')return node
  if(Array.isArray(node))return node.map(canonical)
  const copy={}
  for(const [k,v] of Object.entries(node)){
    const next=canonical(v)
    // Argument order and implemented interfaces have no effect here. Preserve
    // list values and repeated directives in their authored order.
    if(Array.isArray(next)&&['arguments','interfaces'].includes(k))next.sort(byName)
    if(Array.isArray(next)&&k==='fields'&&node.kind==='ObjectValue')next.sort(byName)
    copy[k]=next
  }
  return copy
}

// Keep the definition itself as well as its members. A type, enum, union,
// directive, interface or schema declaration with no fields must not disappear.
export function declarations(sdl){
  const entries=new Map()
  function insert(key,value){
    assert.ok(!entries.has(key),'Duplicate schema entry: '+key)
    entries.set(key,value)
  }
  let extension=0
  for(const item of parse(sdl,{noLocation:true}).definitions){
    const {fields,types,values,operationTypes,...header}=canonical(item)
    const name=(item.kind.startsWith('Directive')?'@':'')+(item.name?.value??'$schema')
    const id=name+(item.kind.endsWith('Extension')?'#extension'+(++extension):'')
    insert(id,print(header))
    for(const member of fields??[])insert(id+'.'+member.name.value,print(member))
    for(const member of types??[])insert(id+' | '+member.name.value,print(member))
    for(const member of values??[])insert(id+'.'+member.name.value,print(member))
    for(const member of operationTypes??[])insert(id+'.'+member.operation,print(member))
  }
  return entries
}

export function diffDeclarations(before,after){
  return [...new Set([...before.keys(),...after.keys()])].sort()
    .filter(key=>before.get(key)!==after.get(key))
    .map(key=>({key,committed:before.get(key)??null,reconstructed:after.get(key)??null}))
}
export const digestDeclarations=entries=>hash(JSON.stringify([...entries].sort(([a],[b])=>a<b?-1:a>b?1:0)))

export function requireReviewedSchema(expected,actual) {
  const byKey=rows=>new Map(rows.map(r=>[r.key,r]))
  const known=byKey(expected), found=byKey(actual)
  const failures=[]
  for(const key of new Set([...known.keys(),...found.keys()])) {
    if(JSON.stringify(known.get(key))===JSON.stringify(found.get(key)))continue
    const entry=found.get(key)??known.get(key)
    failures.push(key+' / '+(found.has(key)?'actual':'previously reviewed, now absent')+' / '+
      (entry.committed??'∅')+' → '+(entry.reconstructed??'∅'))
  }
  if(failures.length)throw Error('Unreviewed GraphQL SDL changes:\n'+failures.join('\n'))
}
