import {test} from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,mkdirSync,readFileSync,writeFileSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {assertCSV,table,splitRecord} from '../../scripts/csv.mjs'
import {inspectDiscovery} from '../../scripts/discovery.mjs'
import {collectOrigins,compareOperations,requireReviewedOperations} from '../../scripts/operation-sources.mjs'

test('The five key schemas include blank inputs, quoted commas and duplicate detection',()=>{
  for(const [kind,labels,values] of [
    ['fields','resource path type',['pages','layout.[demo].key','string']],
    ['http','method path state',['GET','/api/demo','active']],
    ['graphql','operation field argument type',['Query','demo','','Date']],
    ['mcp','tool description parameter constraint',['listDemo','Use "a,b"','','none']],
    ['mcp-proposals','priority name kind',['P3','demo','one']],
  ]){
    const file=kind+'-2f7c632a.csv'
    const source=table(labels,[values])
    assert.deepEqual(splitRecord(source.split('\n')[1]),values)
    assertCSV(file,source,source)
    const changed=table(labels,[[...values.slice(0,-1),'private-value']])
    assert.throws(()=>assertCSV(file,source,changed),e=>e.message.includes(labels.split(' ').at(-1))&&!e.message.includes('private-value'))
    const twice=table(labels,[values,values])
    assert.throws(()=>assertCSV(file,twice,twice),/duplicate key/)
    assert.throws(()=>assertCSV(file,source,twice),/extra row/)
  }
  assert.throws(()=>splitRecord('a,"unterminated'),/Unterminated/)
})

test('Private evidence requires a matching tree and a recent discovery-only capture',()=>{
  const captured=Date.now()
  const capture={core:'a',tree:'b',discoveredAt:new Date(captured).toISOString(),discoveryOnly:true,
    methods:['initialize','notifications/initialized','tools/list']}
  const listing={tools:[{name:'findDemo',inputSchema:{}}],capture}
  assert.match(inspectDiscovery(listing,'a','b',captured).discovery,/^[a-f0-9]{64}$/)
  assert.throws(()=>inspectDiscovery(listing,'x','b',captured),/Core revision/)
  assert.throws(()=>inspectDiscovery(listing,'a','x',captured),/source tree/)
  assert.throws(()=>inspectDiscovery(listing,'a','b',captured+8*86400000),/Expired/)
  assert.throws(()=>inspectDiscovery({...listing,nextCursor:'more'},'a','b',captured),/complete/)
  assert.throws(()=>inspectDiscovery({...listing,capture:{...capture,methods:['tools/call']}},'a','b',captured),/Unexpected MCP/)
})

test('Synthetic collection and global changes report the exact source, handler and pending action',()=>{
  const root=mkdtempSync(join(tmpdir(),'docs-demo-source-'))
  try{
    mkdirSync(join(root,'apps/cms/src/app/(payload)/api'),{recursive:true})
    for(const [kind,segment,path] of [['collections','demo','/api/demo/test'],['globals','settings','/api/globals/settings/test']]){
      const file=join(root,'apps/cms/src/demo.ts')
      writeFileSync(file,"const handle = () => true\nconst demo = {slug:'"+segment+"',\n endpoints: [\n {path:'/test',method:'get',handler:handle},\n ]}")
      const make=handler=>collectOrigins(root,{collections:[],globals:[],[kind]:[{slug:segment,
        endpoints:[{method:'get',path:'/test',handler}]}]})
      const a=make(()=>true), b=make(()=>false)
      for(const [before,after,state] of [[{},a,'added'],[a,{},'removed'],[a,b,'changed']]){
        const prior=compareOperations(before,{},{}),record=JSON.parse(JSON.stringify({customSources:prior.customSources}))
        const {edits:changes}=compareOperations(after,prior.digests,record)
        assert.equal(changes.length,1)
        const [edit]=changes
        assert.equal(edit.state,state)
        assert.equal(edit.key,'GET '+path)
        assert.equal(edit.review,'pending')
        assert.match(edit.source,/mount=apps\/cms\/src\/demo.ts:3 definition=apps\/cms\/src\/demo.ts:4 handler=apps\/cms\/src\/demo.ts:1/)
        assert.throws(()=>requireReviewedOperations(changes),e=>e.message.includes(edit.key)&&e.message.includes(edit.source))
      }
      const prior=compareOperations(a,{},{})
      requireReviewedOperations(compareOperations(a,prior.digests,prior).edits)
    }
  }finally{rmSync(root,{recursive:true,force:true})}
})

test('Removed endpoints retain reviewed mount, definition and handler after the baseline is reloaded',()=>{
  const registration=JSON.parse(readFileSync('data/registration.json','utf8'))
  const base=JSON.parse(readFileSync('data/operationDigests.json','utf8'))
  const cases=[
    ['DELETE /api/media/:id/comments/:commentId','Media.ts:264','timeline.ts:227','timeline.ts:198'],
    ['POST /api/globals/workflow-settings/test-email','settings.ts:22','settings.ts:23','settings.ts:26'],
  ]
  assert.ok(!registration.extra.includes(cases[0][0]))
  for(const [key,mount,definition,handler] of cases){
    const {edits}=compareOperations({},{[key]:base[key]},registration)
    assert.equal(edits.length,1)
    assert.equal(edits[0].review,'pending')
    assert.equal(edits[0].state,'removed')
    for(const part of [mount,definition,handler])assert.ok(edits[0].source.includes(part),part)
    assert.throws(()=>requireReviewedOperations(edits),err=>err.message.includes(key)&&err.message.includes(edits[0].source))
  }
  for(const key of Object.keys(registration.customSources))assert.ok(Object.hasOwn(base,key),key)
})
