import assert from 'node:assert/strict'
import {readFileSync, readdirSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
import {checkPins} from './downloads.mjs'
import {join} from 'node:path'
import {table, compareCSV, hash} from './csv.mjs'
import {http, graphql} from '../src/contracts.ts'

const get = name => JSON.parse(readFileSync('data/' + name + '.json', 'utf8'))
const {core, extra} = get('registration')
const revision = core.slice(0, 8)
const file = name => name + '-' + revision + '.csv'
const compare = (a,b) => a < b ? -1 : a > b ? 1 : 0
export function renderTables({operations=http,roots=graphql,tools=get('mcp'),extras=extra}={}){
  const ordered = [...operations].sort((a,b) => compare(a.path,b.path) || compare(a.method,b.method))
  const argumentRows = roots.flatMap(g => (g.args === '無' ? [''] : g.args.split(', ')).map(arg => {
    assert.ok(!arg || /^\w+: [\w!\[\]]+$/.test(arg), g.field)
    const [name, type] = arg.split(': ')
    return [g.operation,g.field,g.purpose,name,type,g.type,g.line,g.state,g.condition,g.sourceFile,g.article]
  }))
  const toolRows = tools.flatMap(t => (t.parameters.length ? t.parameters : [{}]).map(p =>
    [t.name,t.permission,t.purpose,p.name,p.presence,p.type,p.fallback,p.rule,p.description,t.note,
      t.prerequisite,t.boundary,t.readback,t.evidence,t.line,t.boundaryResult,t.review]))
  const proposalKeys = 'priority name kind category purpose input output http source acceptance'
  const proposed = get('proposals')
  const expected = {
    http: table('method path indexSection group scope purpose conditions source restLine nextLine state effectiveCheck sourceFile article inactiveVersionTemplate',
      ordered.map(h => [h.method,h.path,extras.includes(h.method+' '+h.path)?'註冊補表':'原始索引',
        h.group,h.scope,h.purpose,h.note,h.source,h.restLine,h.nextLine,h.state,h.condition,h.sourceFile,h.article,h.disabled])),
    graphql: table('operation field purpose argument argumentType returnType schemaLine state effectiveCheck sourceFile article', argumentRows),
    mcp: table('tool permission purpose parameter presence inputType defaultSummary constraintSummary description toolNotes prerequisite boundary readback evidence sourceLine boundaryResult review', toolRows),
    'mcp-proposals': table('status ' + proposalKeys, proposed.map(p => ['提案，未實作', ...proposalKeys.split(' ').map(k=>p[k])])),
  }
  return {tables:expected,counts:{
    http:ordered.length,graphql:roots.length,argumentRows:argumentRows.length,
    arguments:argumentRows.filter(row=>row[3]).length,tools:tools.length,toolRows:toolRows.length,
    inputs:toolRows.filter(row=>row[3]).length,proposals:proposed.length,
  }}
}

export function verifyTables(directory = 'static/reference') {
  const {tables:expected,counts}=renderTables()
  const names = [...Object.keys(expected), 'fields'].map(file).sort()
  for (const [key,text] of Object.entries(expected)) compareCSV(join(directory,file(key)),text)
  assert.deepEqual(readdirSync(directory).filter(n=>n.endsWith('.csv')).sort(), names, 'Review CSV revisions')
  // The full field table is rebuilt separately from the clean Core configuration.
  // Compare fields with the immutable asset commit, never the file under test.
  const fields = execFileSync('git',['show',checkPins(core)+':static/reference/'+file('fields')],
    {encoding:'utf8',maxBuffer:16*1024*1024})
  const lines = fields.trimEnd().split('\n')
  const blockPaths=lines.filter(line=>line.endsWith(',True')).length
  assert.deepEqual({core,...counts,paths:lines.length-1,blockPaths},get('approvedCounts'),'Review key differences before approving new counts')
  // compareCSV validates the unique composite key for each of the five tables.
  compareCSV(join(directory,file('fields')),fields)
  return Object.fromEntries(names.map(n=>[n,hash(readFileSync(join(directory,n)))]))
}
