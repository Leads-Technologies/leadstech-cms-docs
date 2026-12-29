import assert from 'node:assert/strict'
import {readFileSync, readdirSync} from 'node:fs'
import {join} from 'node:path'
import {table, compareCSV, hash} from './csv.mjs'
import {http, graphql} from '../src/contracts.ts'

const get = name => JSON.parse(readFileSync('data/' + name + '.json', 'utf8'))
const {core, extra} = get('registration')
const revision = core.slice(0, 8)
const file = name => name + '-' + revision + '.csv'
const compare = (a,b) => a < b ? -1 : a > b ? 1 : 0
const ordered = [...http].sort((a,b) => compare(a.path,b.path) || compare(a.method,b.method))
const argumentRows = graphql.flatMap(g => (g.args === '無' ? [''] : g.args.split(', ')).map(arg => {
  assert.ok(!arg || /^\w+: [\w!\[\]]+$/.test(arg), g.field)
  const [name, type] = arg.split(': ')
  return [g.operation,g.field,g.purpose,name,type,g.type,g.line,g.state,g.condition,g.sourceFile,g.article]
}))
const toolRows = get('mcp').flatMap(t => (t.parameters.length ? t.parameters : [{}]).map(p =>
  [t.name,t.permission,t.purpose,p.name,p.presence,p.type,p.fallback,p.rule,p.description,t.note,
    t.prerequisite,t.boundary,t.readback,t.evidence,t.line,t.boundaryResult]))
const proposalKeys = 'priority name kind category purpose input output http source acceptance'
const proposed = get('proposals')
const expected = {
  http: table('method path indexSection group scope purpose conditions source restLine nextLine state effectiveCheck sourceFile article inactiveVersionTemplate',
    ordered.map(h => [h.method,h.path,extra.includes(h.method+' '+h.path)?'註冊補表':'原始索引',
      h.group,h.scope,h.purpose,h.note,h.source,h.restLine,h.nextLine,h.state,h.condition,h.sourceFile,h.article,h.disabled])),
  graphql: table('operation field purpose argument argumentType returnType schemaLine state effectiveCheck sourceFile article', argumentRows),
  mcp: table('tool permission purpose parameter presence inputType defaultSummary constraintSummary description toolNotes prerequisite boundary readback evidence sourceLine boundaryResult', toolRows),
  'mcp-proposals': table('status ' + proposalKeys, proposed.map(p => ['提案，未實作', ...proposalKeys.split(' ').map(k=>p[k])])),
}
export function verifyTables(directory = 'static/reference', write = false) {
  assert.equal(ordered.length,1122)
  assert.equal(argumentRows.length,2270)
  assert.equal(argumentRows.filter(row=>row[3]).length,2254)
  assert.equal(toolRows.length,366)
  assert.equal(toolRows.filter(row=>row[3]).length,365)
  assert.equal(proposed.length,17)
  const names = [...Object.keys(expected), 'fields'].map(file).sort()
  if (write) assert.equal(directory,'static/reference')
  for (const [key,text] of Object.entries(expected)) compareCSV(join(directory,file(key)),text,write)
  assert.deepEqual(readdirSync(directory).filter(n=>n.endsWith('.csv')).sort(), names, 'Review CSV revisions')
  // The full field table is rebuilt separately from the clean Core configuration.
  const fields = readFileSync('static/reference/' + file('fields'), 'utf8')
  const lines = fields.trimEnd().split('\n')
  assert.equal(lines.length,5588,'fields: header and 5,587 recursive paths')
  assert.equal(new Set(lines.slice(1).map(line=>line.split(',').slice(0,2).join(','))).size,5587,'Duplicate resource/field path')
  compareCSV(join(directory,file('fields')),fields)
  return Object.fromEntries(names.map(n=>[n,hash(readFileSync(join(directory,n)))]))
}
