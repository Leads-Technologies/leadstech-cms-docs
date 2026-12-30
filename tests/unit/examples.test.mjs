import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {test} from 'node:test'
import {runInNewContext} from 'node:vm'

// Exercise the printed functions, not a second implementation of the examples.
function example(path, name) {
  const source = readFileSync('docs/'+path+'.mdx','utf8')
  const blocks = [...source.matchAll(/```js\n([\s\S]*?)\n```/g)].map(m=>m[1])
    .filter(s=>s.includes('function '+name+'('))
  assert.equal(blocks.length, 1, name)
  return runInNewContext(blocks[0]+'\n'+name, Object.create(null), {timeout:1000})
}

test('Delivery pages: page can be an object or pagination metadata',()=>{
  const parse = example('api/delivery','pageStatuses')
  const live = {id:7,status:'published'}, draft = {id:8,status:'draft'}
  const valid = [
    [{page:live},[live]], [{page:draft},[draft]], [{page:1,docs:[live]},[live]],
    [{page:2,docs:[draft]},[draft]], [{page:1,docs:[]},[]],
    [{page:2,totalDocs:4,docs:[live,draft],preview:true},[live,draft]],
    [{docs:[{...live,title:'Demo'}]},[live]],
  ]
  for (const [payload, expected] of valid) assert.deepEqual(structuredClone(parse(payload)),expected)
  for (const payload of [null,{},[],{page:null},{page:[]},{page:1},{docs:false,page:live},
      {docs:[live,null]},{docs:[live,{}]},{page:{id:0,status:'draft'}},{page:{id:8}},
      {page:{id:7,_status:'published'}},{page:{id:7,status:'pending'}},{error:'oops',docs:[]}]) {
    assert.throws(()=>parse(payload))
  }
})

test('Public read example rejects drafts, partial errors and stale or mismatched approvals',()=>{
  const approve=example('api/rest','publicPage')
  const expected={id:7,site:10,root:20,language:'zh-Hant',path:'/demo',title:'Demo',updatedAt:'2026-01-01T01:02:03.000Z'}
  const row={...expected,_status:'published'}
  const list=doc=>({totalDocs:1,docs:[doc]})
  const graph=doc=>({...doc,site:{id:doc.site},root:{id:doc.root},language:doc.language?.replace('-','_')})
  const map={rest:v=>v,restList:list,graphql:v=>({data:{Page:graph(v)}}),graphqlList:v=>({data:{Pages:list(graph(v))}}),mcpList:list}
  for(const [source,shape] of Object.entries(map)) {
    const run=(doc,approved=expected)=>approve(source,200,shape(doc),approved)
    assert.deepEqual(structuredClone(run(row)),{title:'Demo',path:'/demo'})
    for(const key of Object.keys(row)) {
      assert.throws(()=>run({...row,[key]:undefined}),source+' missing '+key)
    }
    for(const change of [{_status:'draft'},{site:11},{root:999},{id:5},{language:'en'},{title:'stale'},
      {path:'/'},{updatedAt:'2026-01-01T01:03:00.000Z'}]) assert.throws(()=>run({...row,...change}))
    for(const info of [null,{},false,{...expected,updatedAt:null}])assert.throws(()=>run(row,info))
    for(const body of [null,{},[],{...shape(row),errors:[{message:'incomplete'}]}, {error:'forbidden'}]) {
      assert.throws(()=>approve(source,200,body,expected))
    }
    assert.throws(()=>approve(source,403,shape(row),expected))
  }
  for(const docs of [[],[row,row]]) assert.throws(()=>approve('mcpList',200,{docs,totalDocs:docs.length},expected))
  for(const source of ['restList','mcpList']) assert.throws(()=>approve(source,200,{docs:[row],totalDocs:3},expected))
  assert.throws(()=>approve('unknown',200,row,expected))
  assert.throws(()=>approve('mcpList',200,{content:[{type:'text',text:'error'}]},expected))
})

test('The printed SDK decoder and approval guard work together for findPages only',()=>{
  const decode=example('ai/mcp','onePageList')
  const authorize=example('api/rest','publicPage')
  const approval={id:11,site:7,root:31,title:'Demo',path:'/sample',language:'en',updatedAt:'2026-01-01T01:02:03.000Z'}
  const row={...approval,_status:'published'}
  const fence=String.fromCharCode(96).repeat(3)
  const text=doc=>'Collection: "pages"\nTotal: 1 documents\nPage: 1 of 1\n\n'+fence+'json\n'+JSON.stringify(doc)+'\n'+fence
  const reply=message=>({content:[{type:'text',text:message}]})
  const guard=body=>authorize('mcpList',200,decode('findPages',body),approval)
  const success=reply(text(row))
  assert.deepEqual(structuredClone(guard(success)),{title:'Demo',path:'/sample'})
  const empty=reply('Collection: "pages"\nTotal: 0 documents\nPage: 1 of 1\n')
  assert.deepEqual(structuredClone(decode('findPages',empty)),{totalDocs:0,docs:[]})
  assert.throws(()=>guard(empty))
  assert.throws(()=>decode('findMedia',success))
  for(const body of [null,{},{...success,isError:true},{...success,structuredContent:{}},
    {error:'failed',...success},reply('Error: invalid JSON'),reply(text(row)+'\nextra'),reply(text(row).replace('pages','posts')),
    reply(text(row).replace('1 of 1','1 of 2')),reply(text(row).replace('1 documents','2 documents')),
    reply(text({...row,privateNotes:'Demo'})),reply(text({...row,path:undefined})),reply(text({...row,_status:'draft'})),
    reply(text({...row,root:91})),reply(text(row).replace('{"id":','{id:')),
    {content:[...success.content,...success.content]}, {content:[{type:'image',text:text(row)}]}]) {
    assert.throws(()=>guard(body))
  }
  for(const path of ['//invalid.example','/demo\\example','/a\nb']){
    const other={...row,path}
    assert.throws(()=>authorize('rest',200,other,other))
  }
})
