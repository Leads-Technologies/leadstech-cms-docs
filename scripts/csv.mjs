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
export function compareCSV(path, expected, write = false) {
  if (write) writeFileSync(path, expected)
  const actual = readFileSync(path, 'utf8')
  if (actual !== expected) {
    const required = expected.split('\n')
    const found = actual.split('\n')
    const line = required.findIndex((text, i) => text !== found[i])
    throw Error(path + ' differs at line ' + ((line === -1 ? required.length : line) + 1) +
      ' (key columns: ' + required[0].slice(1).split(',').slice(0, 2).join(', ') + ').')
  }
}
