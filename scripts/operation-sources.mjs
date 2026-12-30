// Source positions are review aids. Never invoke a handler. A dynamic factory
// may not have a unique static definition, so retain any ambiguity explicitly.
import {join} from 'node:path'
import {readdirSync,readFileSync} from 'node:fs'
import ts from 'typescript'
import {hash} from './csv.mjs'
import {namedHandlers} from './handlers.mjs'

const stable=items=>[...new Set(items)].sort()
const location=(source,node)=>source.fileName+':'+(source.getLineAndCharacterOfPosition(node.getStart(source)).line+1)
const strings=node=>{
  if(!node)return []
  if(ts.isStringLiteralLike(node))return [node.text]
  if(ts.isConditionalExpression(node))return [...strings(node.whenTrue),...strings(node.whenFalse)]
  return []
}
const identifiers=node=>new Set(node.getText().match(/[A-Za-z_$][\w$]*/g)??[])

export function locateEndpoints(root){
  const mounts=[],definitions=[]
  const base='apps/cms/src/'
  for(const name of readdirSync(join(root,base),{recursive:true}).sort()){
    if(!/\.tsx?$/.test(name)||/^(migrations|tests)\//.test(name)||/\.(test|spec|d)\.ts$/.test(name))continue
    const file=base+name
    const body=readFileSync(join(root,file),'utf8')
    if(!/\bendpoints\b|\bhandler\b/.test(body))continue
    const source=ts.createSourceFile(file,body,ts.ScriptTarget.Latest,true)
    const imported=new Set(source.statements.filter(ts.isImportDeclaration).flatMap(node=>{
      const names=node.importClause?.namedBindings
      return names&&ts.isNamedImports(names)?names.elements.map(e=>e.name.text):[]
    }))
    const items=[]
    const symbols=new Map()
    function walk(node){
      if((ts.isFunctionDeclaration(node)||ts.isVariableDeclaration(node))&&node.name&&ts.isIdentifier(node.name))
        symbols.set(node.name.text,node)
      if((ts.isPropertyAssignment(node)&&node.name.getText()==='endpoints')||
         (ts.isBinaryExpression(node)&&node.operatorToken.kind===ts.SyntaxKind.EqualsToken&&
          node.left.getText().endsWith('.endpoints'))){
        const container=node.parent
        const prop=ts.isObjectLiteralExpression(container)?
          container.properties.find(item=>item.name?.getText()==='slug'):null
        const slugs=prop&&ts.isPropertyAssignment(prop)?strings(prop.initializer):[]
        if(ts.isConditionalExpression(container.parent))slugs.push(...strings(container.parent.condition.right))
        mounts.push({at:location(source,node),file,imported,slugs,names:identifiers(node),start:node.pos,end:node.end})
      }
      if(ts.isObjectLiteralExpression(node)){
        const props=Object.fromEntries(node.properties.filter(p=>p.name)
          .map(p=>[p.name.getText().replace(/["']/g,''),p.initializer??p]))
        if(props.path&&props.method&&props.handler)items.push({node,...props})
      }
      ts.forEachChild(node,walk)
    }
    walk(source)
    for(const {node,path,method,handler} of items){
      const target=ts.isIdentifier(handler)?symbols.get(handler.text)??handler:handler
      const aliases=new Set()
      for(let parent=node;parent;parent=parent.parent){
        if((ts.isVariableDeclaration(parent)||ts.isFunctionDeclaration(parent))&&parent.name)aliases.add(parent.name.getText())
      }
      const links=[...aliases]
      for(const [id,declaration] of symbols){
        if(!ts.isVariableDeclaration(declaration)||!declaration.initializer||!ts.isArrayLiteralExpression(declaration.initializer))continue
        const refs=identifiers(declaration.initializer)
        if(links.some(key=>refs.has(key)))aliases.add(id)
      }
      for(const p of strings(path))for(const m of strings(method))definitions.push({
        key:m.toUpperCase()+' '+p,file,offset:node.pos,aliases,
        definition:location(source,node),handler:location(source,target),
        source:hash(node.getText()+'\n'+target.getText()),
      })
    }
  }
  return (method,path,slug)=>{
    const options=definitions.filter(t=>t.key===method+' '+path).flatMap(t=>{
      const matches=mounts.filter(m=>(m.file===t.file&&m.start<=t.offset&&t.offset<m.end)||
        [...t.aliases].some(key=>m.names.has(key)&&(m.file===t.file||m.imported.has(key))))
      if(matches.length && matches.every(m=>m.slugs.length&&!m.slugs.includes(slug)))return []
      const specific=matches.filter(m=>m.file===t.file||m.file.toLowerCase().includes(slug.toLowerCase()))
      const list=specific.length?specific:matches
      return [{definition:t.definition,handler:t.handler,source:t.source,mounts:stable(list.map(m=>m.at))}]
    })
    return options
  }
}

export function collectOrigins(root,config,locate=locateEndpoints(root)){
  const rows={}
  const store=(method,path,info)=>(rows[method+' '+path]??=[]).push(info)
  function add(resource,type,prefix){
    const slug=resource.slug??'root'
    for(const endpoint of resource.endpoints||[]){
      const method=endpoint.method.toUpperCase()
      const path=prefix+(endpoint.path==='/'?'':endpoint.path)
      const matches=locate(method,endpoint.path,slug)
      const entry={type,slug,prefix,handler:hash(Function.prototype.toString.call(endpoint.handler)),matches}
      store(method,path,entry)
    }
  }
  add(config,'Payload','/api')
  config.collections.forEach(c=>add(c,'Collection','/api/'+c.slug))
  config.globals.forEach(g=>add(g,'Global','/api/globals/'+g.slug))
  for(const [key,{file,nextLine}] of namedHandlers(root)){
    const [method,path]=key.split(' ')
    const loc=file+':'+nextLine
    const digest=hash(readFileSync(join(root,file)))
    store(method,path,{type:'Next.js',slug:'route',prefix:path,handler:digest,
      matches:[{definition:loc,handler:loc,source:digest,mounts:[loc]}]})
  }
  return Object.fromEntries(Object.entries(rows).sort(([a],[b])=>a<b?-1:a>b?1:0))
}

export function operationDigests(rows) {
  return Object.fromEntries(Object.entries(rows).map(([key,items])=>[key,hash(JSON.stringify(
    items.map(({matches,...info})=>({...info,sources:matches.map(t=>t.source)}))
  ))]))
}
export function originLabel(items) {
  return items.map(({type,slug,prefix,matches})=>{
    const positions=matches.map(v=>'mount='+(v.mounts.join(',')||'review')+' definition='+v.definition+' handler='+v.handler)
    return type+' '+slug+' '+prefix+' '+(positions.join(' or ')||'generated or unresolved, inspect manually')
  }).join(' + ')
}
// Retain paths and line numbers for every statically located handler, including
// those already covered by REST.md. Do not publish functions or the raw scan.
export function compareOperations(origins, before, registration) {
  const digests=operationDigests(origins)
  const customSources=Object.fromEntries(Object.entries(origins)
    .filter(([,entries])=>entries.some(item=>item.matches.length))
    .map(([key,entries])=>[key,originLabel(entries)]))
  return {digests,customSources,edits:operationChanges(before,digests,origins,registration.customSources)}
}
function operationChanges(before,now,origins,previous={}){
  const edits=[]
  for(const key of stable([...Object.keys(before),...Object.keys(now)])){
    if(before[key]===now[key])continue
    const state=!before[key]?'added':!now[key]?'removed':'changed'
    const [method,path]=key.split(' ')
    const [scope,object]=path.slice(5).split('/')
    const fallback=scope==='globals'?'Global '+object:'check previous mount '+scope
    const source=origins[key]?originLabel(origins[key]):previous[key]??fallback
    edits.push({key,method,path,state,review:'pending',source})
  }
  return edits
}
export function requireReviewedOperations(edits){
  if(edits.length)throw Error('Pending API decisions:\n'+edits.map(x=>[x.state,x.key,x.source,x.review].join(' / ')).join('\n'))
}
