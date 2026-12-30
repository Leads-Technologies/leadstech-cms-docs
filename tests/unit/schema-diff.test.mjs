import {test} from 'node:test'
import assert from 'node:assert/strict'
import {declarations,diffDeclarations,digestDeclarations,requireReviewedSchema} from '../../scripts/schema-diff.mjs'
const source=`
  schema { query: Query }
  directive @demo(reason: String = "x") on FIELD_DEFINITION
  scalar Date
  interface Resource { id: ID! }
  type Page implements Resource { id: ID!, updated: Date }
  type Tag { id: ID! }
  union Hit = Page | Tag
  enum Code { ONE TWO }
  input Nested { needed: Boolean = false }
  input Filter { key: Nested, code: Code }
  type Query { hits(q: Filter, count: Int = 10): [Hit!]! @demo }
`
test('SDL diff includes non-root declarations and shows precisely what changed',()=>{
  const original=declarations(source)
  for(const [before,after,key] of [
    ['Boolean = false','Boolean!','Nested.needed'],
    ['needed: Boolean','added: Int, needed: Boolean','Nested.added'],
    ['key: Nested, ','','Filter.key'],
    ['count: Int','count: Float','Query.hits'],
    ['ONE TWO','ONE THREE','Code.THREE'],
    ['Page | Tag','Page','Hit | Tag'],
    ['"x"','"y"','@demo'],
    ['scalar Date','','Date'],
    ['query: Query','query: Other','$schema.query'],
    ['implements Resource','','Page'],
  ]){
    const target=declarations(source.replace(before,after))
    const diff=diffDeclarations(original,target)
    assert.notEqual(digestDeclarations(original),digestDeclarations(target))
    assert.ok(diff.some(edit=>edit.key===key))
    assert.throws(()=>requireReviewedSchema([],diff),e=>e.message.includes(key)&&e.message.includes('→'))
    assert.throws(()=>requireReviewedSchema(diff,[]),/now absent/)
    requireReviewedSchema(diff,diff)
  }
  const reordered=source.replace('Page | Tag','Tag | Page').replace('q: Filter, count: Int = 10','count: Int = 10, q: Filter')
  assert.deepEqual(diffDeclarations(original,declarations(reordered)),[])
})
