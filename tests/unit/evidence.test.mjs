import {test} from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,mkdirSync,writeFileSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {assertCSV,table,splitRecord} from '../../scripts/csv.mjs'
import {inspectDiscovery} from '../../scripts/discovery.mjs'
import {collectOrigins,operationDigests,operationChanges,requireReviewedOperations} from '../../scripts/operation-sources.mjs'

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
        const changes=operationChanges(operationDigests(before),operationDigests(after),after,before)
        assert.equal(changes.length,1)
        const [edit]=changes
        assert.equal(edit.state,state)
        assert.equal(edit.key,'GET '+path)
        assert.equal(edit.review,'pending')
        assert.match(edit.source,/mount=apps\/cms\/src\/demo.ts:3 definition=apps\/cms\/src\/demo.ts:4 handler=apps\/cms\/src\/demo.ts:1/)
        assert.throws(()=>requireReviewedOperations(changes),e=>e.message.includes(edit.key)&&e.message.includes(edit.source))
      }
      const digest=operationDigests(a)
      requireReviewedOperations(operationChanges(digest,digest,a))
    }
  }finally{rmSync(root,{recursive:true,force:true})}
})
