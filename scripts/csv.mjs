import assert from 'node:assert/strict'
import {readFileSync, writeFileSync} from 'node:fs'
import {createHash} from 'node:crypto'

// One record per line, no control characters or spreadsheet formulas.
function cell(value) {
  const text = typeof value === 'boolean' ? (value ? 'True' : 'False') : String(value ?? '')
  assert.ok(!/[\x00-\x1f]|\uFEFF|^\s*[=+@-]/u.test(text), 'Unsafe CSV cell. Review the source without logging its contents.')
  return /[",]/.test(text) ? '"' + text.replaceAll('"', '""') + '"' : text
}

export function table(columns, rows) {
  const keys = columns.split(' ')
  const lines = rows.map(row => {
    assert.equal(row.length, keys.length)
    return row.map(cell).join(',')
  })
  return '\uFEFF' + [keys.join(','), ...lines, ''].join('\n')
}

export const hash = value => createHash('sha256').update(value).digest('hex')
const identifiers={
  fields:['resource','path'], graphql:['operation','field','argument'],
  http:['method','path'], mcp:['tool','parameter'], 'mcp-proposals':['name'],
}

// table() emits single-line RFC-style cells. A comma in a quoted argument or
// description must never shift the business key or the diagnostic column.
export function splitRecord(line) {
  const cells=[]
  let part='',quoted=false,closed=false
  for(let i=0;i<line.length;i++){
    const c=line[i]
    if(quoted) {
      if(c!=='"') part+=c
      else if(line[i+1]==='"'){part+='"'; i++}
      else {quoted=false;closed=true}
    } else if(c===','){cells.push(part);part='';closed=false}
    else if(c==='"' && part==='' && !closed)quoted=true
    else if(c==='"'||closed)throw Error('Malformed CSV quoting')
    else part+=c
  }
  assert.ok(!quoted,'Unterminated CSV quote')
  cells.push(part)
  return cells
}

export function assertCSV(path,expected,actual) {
  const kind=path.split(/[\\/]/).pop().replace(/-[0-9a-f]{8}\.csv$/,'')
  const keys=identifiers[kind]
  assert.ok(keys,path+' has no business key definition')
  const required=expected.split('\n')
  const columns=splitRecord(required[0].replace(/^\uFEFF/,''))
  const indices=keys.map(k=>columns.indexOf(k))
  assert.ok(indices.every(i=>i!==-1),path+' expected key '+keys.join(' / '))
  const seen=new Set()
  const found=actual.split('\n')
  if(required[0]!==found[0]) throw Error(path+' header mismatch, expected '+columns.join(', '))
  for(let i=1;i<required.length-1;i++){
    const expectedCells=splitRecord(required[i])
    const id=indices.map(c=>expectedCells[c])
    const key=keys.map((k,n)=>k+'='+(id[n]||'<none>')).join(' / ')
    const label=path+' line '+(i+1)+' / '+key
    const token=JSON.stringify(id)
    if(seen.has(token)) throw Error(label+' duplicate key in reviewed source')
    seen.add(token)
    if(required[i]===found[i])continue
    let cells
    try {cells=splitRecord(found[i]??'')}catch{throw Error(label+' malformed CSV record')}
    const changed=columns.filter((_,j)=>cells[j]!==expectedCells[j])
    if(cells.length!==columns.length)changed.push('row width')
    // Only show trusted expected identifiers and column names. Never echo the candidate.
    throw Error(label+' / changed columns: '+(changed.join(', ')||'encoding or quotation'))
  }
  if(actual!==expected)throw Error(path+' / extra row or missing final newline, key: '+keys.join(' / '))
}
export function compareCSV(path, expected, write = false) {
  if (write) writeFileSync(path, expected)
  assertCSV(path,expected,readFileSync(path,'utf8'))
}
