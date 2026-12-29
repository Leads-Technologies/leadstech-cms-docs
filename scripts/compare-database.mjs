import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'

const sha = value => createHash('sha256').update(value).digest('hex')
// The catalog digest covers the sorted names, column nullability, index definitions
// and foreign-key tuples observed on PostgreSQL 17. Re-check any change manually.
const revisions = {
  '432bf1c4ffc83b963d44f6fba2243432b6354c045af445a759eae0f48231b521':
    ['2f7c632a', '802ddc768b89d1e89205bf8adbf1069ed6a519d5604fb93ceba99d26996a0300'],
  'f23b63a5e36d9fe51a07bc0ea4fd7fd6f197d6d1e45e69ddf2f8efe15d4e0a8d':
    ['9018e8ae', 'd0556df2d3c9881d0c6b06b6a127a0bdcb251604999bd1602c0df2a5da0f9691'],
}
const expectedChanges = [
  'code_packages.site_id', 'content_packages.site_id', 'integration_keys.site_id',
  'inventory_reservations.product_id', 'inventory_reservations.site_id',
  'package_restore_points.site_id', 'package_versions.site_id',
]
assert.equal(process.argv.length, 3, 'Pass the final migration snapshot. Pipe catalog.sql output to stdin.')
const snapshot = readFileSync(process.argv[2])
const revision = revisions[sha(snapshot)]
assert.ok(revision, 'Unreviewed snapshot. Check revision, migrations and file encoding.')
const db = JSON.parse(readFileSync(0, 'utf8'))
const tables = Object.values(JSON.parse(snapshot).tables)
const columns = new Map()
const keys = new Map()
for (const table of tables) {
  assert.ok(db.tables.includes(table.name), 'Missing table: ' + table.name)
  for (const column of Object.values(table.columns)) columns.set(table.name + '.' + column.name, !column.notNull)
  for (const fk of Object.values(table.foreignKeys)) {
    assert.equal(fk.columnsFrom.length, 1, 'Review composite key')
    const source = table.name + '.' + fk.columnsFrom[0]
    assert.ok(!keys.has(source), 'Review shared source: ' + source)
    keys.set(source, {target: fk.tableTo + '.' + fk.columnsTo[0], action: fk.onDelete})
  }
}
const changed = []
const nonNullable = []
for (const fk of db.foreignKeys) {
  const source = fk.src + '.' + fk.col
  assert.equal(fk.width, 1, 'Review composite key: ' + source)
  const rule = keys.get(source)
  assert.ok(rule, 'Extra or duplicate key: ' + source)
  assert.equal(fk.dst + '.' + fk.target, rule.target, 'Target drift: ' + source)
  assert.equal(fk.nullable, columns.get(source), 'Nullability drift: ' + source)
  if (fk.action !== rule.action) {
    assert.ok(rule.action === 'set null' && fk.action === 'cascade', 'Review delete rule: ' + source)
    changed.push(source)
  }
  if (!fk.nullable && fk.action === 'set null') nonNullable.push(source)
  if (!fk.nullable && fk.action === 'set null' || fk.action !== rule.action) {
    console.log(source, '->', rule.target, 'snapshot:', rule.action, 'database:', fk.action, 'nullable:', fk.nullable)
  }
  keys.delete(source)
}
assert.equal(keys.size, 0, 'Missing FK: ' + [...keys.keys()].join(', '))
assert.deepEqual(changed.sort(), expectedChanges, 'Unexpected change to delete rules')
assert.equal(nonNullable.length, 23)
const extras = []
for (const [table, column, nullable] of db.columns) {
  const key = table + '.' + column
  if (!columns.has(key)) extras.push(key)
  else assert.equal(nullable, columns.get(key), 'Column nullability drift: ' + key)
  columns.delete(key)
}
assert.equal(columns.size, 0, 'Missing columns: ' + [...columns.keys()].join(', '))
console.log('Unrepresented columns:', extras.sort().join(', '))
const actual = sha(JSON.stringify(Object.fromEntries(
  ['tables', 'columns', 'indexes', 'foreignKeys'].map(key => [key, db[key].map(row => JSON.stringify(row)).sort()]),
)))
assert.equal(actual, revision[1], 'Catalog drift. Review table, column, index and FK lists on fresh and upgraded databases.')
console.log(revision[0], db.tables.length, 'tables,', db.columns.length, 'columns,', db.indexes.length,
  'indexes,', db.foreignKeys.length, 'foreign keys,', changed.length, 'known rule differences,', nonNullable.length, 'non-null SET NULL sources.')
