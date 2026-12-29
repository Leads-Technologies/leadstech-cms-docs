// Private recording is an explicit maintainer operation. Public CI only verifies.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync,existsSync,realpathSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
import {resolve,relative,isAbsolute} from 'node:path'
import {checkSource} from './public-files.mjs'
import {checkEnvironment} from './sources.mjs'
import {hash} from './csv.mjs'
import {checkArchive} from './downloads.mjs'
checkSource()
const {snapshot,verifySnapshot}=await import('./snapshot.mjs')
const {verifyTables}=await import('./references.mjs')
const current=snapshot()
const baseline='data/review.json'
const args=process.argv.slice(2)
const read = file => JSON.parse(readFileSync(file,'utf8'))
if (args[0]==='--record') {
  assert.equal(args.length,3,'Provide a clean private Core checkout and a tools/list file from outside Docs.')
  assert.ok(!process.env.GITHUB_ACTIONS,'CI must not regenerate evidence')
  const core=realpathSync(args[1])
  const tools=realpathSync(args[2])
  for(const path of [core,tools]){
    const name=relative(realpathSync('.'),path)
    assert.ok(isAbsolute(name)||name.startsWith('..'+'/'),'Use separate private inputs')
  }
  const git=(...argv)=>execFileSync('git',['-C',core,...argv],{encoding:'utf8'}).trim()
  assert.equal(git('rev-parse','HEAD'),current.core,'Wrong Core checkout')
  assert.ok(!git('status','--porcelain','--untracked-files=all'),'Core workspace has changes')
  const bin=resolve(core,'node_modules/.bin')
  assert.ok(existsSync(resolve(bin,'node')),'Install the Core lockfile in the isolated copy first')
  const config={cwd:resolve(core,'apps/cms'),env:{
    HOME:process.env.HOME,PATH:bin+':/usr/bin:/bin:/usr/sbin:/sbin'
  },stdio:'inherit'}
  execFileSync(process.execPath,['scripts/check-core.mjs',core,tools],{stdio:'inherit'})
  execFileSync(resolve(bin,'node'),['--import','tsx',resolve('scripts/inspect-core.mjs')],config)
  assert.ok(!git('status','--porcelain','--untracked-files=all'),'Core changed during verification')
  const evidence={
    format:1,core:current.core,downloadsCommit:current.downloadsCommit,reviewedAt:new Date().toISOString(),
    tree:git('rev-parse','HEAD^{tree}'),
    lock:hash(readFileSync(resolve(core,'pnpm-lock.yaml'))),
    discovery:hash(JSON.stringify(read(tools).tools.map(({name,inputSchema})=>({name,inputSchema})).sort((a,b)=>a.name<b.name?-1:a.name>b.name?1:0))),
    environment:hash(JSON.stringify(checkEnvironment(core))),
    state:current.state,tables:verifyTables(),
  }
  verifySnapshot(current,evidence)
  checkArchive(evidence.downloadsCommit,evidence.tables)
  writeFileSync(baseline,JSON.stringify(evidence,null,2)+'\n')
} else {
  assert.equal(args.length,0,'Expected no arguments or --record <Core> <tools/list file>')
}
const reviewed=read(baseline)
verifySnapshot(current,reviewed)
for (const field of ['lock','discovery','environment']) assert.match(reviewed[field],/^[a-f0-9]{64}$/,field)
assert.match(reviewed.tree,/^[a-f0-9]{40}$/)
assert.deepEqual(verifyTables(),reviewed.tables,'Review static/reference fields, paths and checksums')
console.log('Matched Core',current.core,current.keys.length,'HTTP entries,',current.sources.core.length,
  'Core and',current.sources.docs.length,'Docs paths,',Object.keys(current.state.diagrams).length,'diagrams and five CSV files.')
