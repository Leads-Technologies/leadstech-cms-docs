import assert from 'node:assert/strict'
import {hash} from './csv.mjs'

export function inspectDiscovery(response,core,tree,at){
  const {capture,tools}=response
  assert.equal(capture?.core,core,'MCP discovery belongs to a different Core revision')
  assert.equal(capture.tree,tree,'MCP discovery belongs to a different source tree')
  assert.ok(Array.isArray(tools)&&tools.length>0&&!response.nextCursor,'Require the complete tools/list result')
  assert.equal(capture.discoveryOnly,true,'Use a discovery-only capture')
  assert.deepEqual(capture.methods,['initialize','notifications/initialized','tools/list'],'Unexpected MCP calls during capture')
  const time=Date.parse(capture.discoveredAt)
  assert.ok(Number.isFinite(time)&&time<=at+300000 && time>=at-7*86400000,'Expired or future MCP discovery')
  assert.equal(new Set(tools.map(t=>t.name)).size,tools.length,'Duplicate tool names')
  assert.ok(tools.every(t=>!t.outputSchema),'Review new MCP output schemas before staging')
  const schema=tools.map(({name,inputSchema})=>({name,inputSchema})).sort((a,b)=>a.name<b.name?-1:a.name>b.name?1:0)
  return {discovery:hash(JSON.stringify(schema)),discoveredAt:new Date(time).toISOString()}
}
