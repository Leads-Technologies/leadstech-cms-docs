import {createHash} from 'node:crypto'
import {readdirSync,readFileSync,statSync,realpathSync} from 'node:fs'
import {join} from 'node:path'
import assert from 'node:assert/strict'

// Compare two separate production builds of the same Docs source and Pages base path.
assert.equal(process.argv.length,4,'Pass two Docs project roots with completed build directories.')
const [a,b] = process.argv.slice(2).map(path=>realpathSync(path))
assert.notEqual(realpathSync(join(a,'build')),realpathSync(join(b,'build')),'Use independent builds')
const digest = bytes => createHash('sha256').update(bytes).digest('hex')
function manifest(root) {
  const entries = readdirSync(join(root,'build'),{recursive:true})
    .filter(name=>statSync(join(root,'build',name)).isFile()).sort().map(name=>'build/'+name)
  entries.push(...['previews','figures','articles'].map(name=>'.docusaurus/cms-search/default/'+name+'.json'))
  return Object.fromEntries(entries.map(file=>[file,digest(readFileSync(join(root,file)))]))
}
const first = manifest(a)
const second = manifest(b)
const names = Object.keys(first)
const changed = [...new Set([...names,...Object.keys(second)])].filter(path=>first[path]!==second[path])
assert.deepEqual(changed,[],'Output drift between independent builds')
const html = names.filter(p=>p.endsWith('.html')).length
const js = names.filter(p=>p.endsWith('.js')).length
assert.ok(html>1 && js>1)
console.log('Byte-identical builds:',names.length-3,'files, including',html,'HTML,',js,'JS, plus three search/diagram JSON files.')
console.log('SHA-256 of the complete sorted manifest:',digest(JSON.stringify(first)))
console.log('SHA-256 of previews:',first['.docusaurus/cms-search/default/previews.json'])
