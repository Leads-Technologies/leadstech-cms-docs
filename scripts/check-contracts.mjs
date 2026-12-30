// Private recording is an explicit maintainer operation. Public CI only verifies.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync,existsSync,realpathSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
import {resolve,relative,isAbsolute} from 'node:path'
import {inspectDiscovery} from './discovery.mjs'
import {checkSource} from './public-files.mjs'
import {checkEnvironment} from './sources.mjs'
import {hash} from './csv.mjs'
import {verifyReceipt} from './receipt.mjs'
import {checkArchive} from './downloads.mjs'
checkSource()
const {verifyVendor}=await import('./verify-vendor.cjs')
verifyVendor()
const {snapshot,verifySnapshot}=await import('./snapshot.mjs')
const {verifyTables}=await import('./references.mjs')
const current=snapshot()
const baseline='data/review.json'
const args=process.argv.slice(2)
const read = file => JSON.parse(readFileSync(file,'utf8'))
const recording=args[0]==='--record'
if (recording || args[0]==='--replay') {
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
  const complete=(binary,argv,options,last)=>{
    const output=execFileSync(binary,argv,{...options,encoding:'utf8',stdio:['ignore','pipe','inherit']})
    process.stdout.write(output)
    assert.ok(output.trimEnd().endsWith(last),'Incomplete private verification: '+last)
  }
  complete(process.execPath,['scripts/check-core.mjs',core,tools],{},'top-level parameters checked against tools/list')
  complete(resolve(bin,'node'),['--import','tsx',resolve('scripts/inspect-core.mjs')],config,'SDL field differences.')
  assert.ok(!git('status','--porcelain','--untracked-files=all'),'Core changed during verification')
  const tree=git('rev-parse','HEAD^{tree}')
  const reviewedAt=recording?new Date().toISOString():read(baseline).reviewedAt
  const evidence={
    format:1,core:current.core,downloadsCommit:current.downloadsCommit,reviewedAt,tree,
    lock:hash(readFileSync(resolve(core,'pnpm-lock.yaml'))),
    ...inspectDiscovery(read(tools),current.core,tree,Date.parse(reviewedAt)),
    environment:hash(JSON.stringify(checkEnvironment(core))),
    state:current.state,tables:verifyTables(),
  }
  verifySnapshot(current,evidence)
  checkArchive(evidence.downloadsCommit,evidence.tables)
  if(!recording){
    const recorded=read(baseline)
    for(const key of Object.keys(evidence))assert.ok(JSON.stringify(evidence[key])===JSON.stringify(recorded[key]),
      'Independent private comparison differs for '+key)
    console.log('Private comparison verified the recorded inputs without refreshing the date.')
  }else writeFileSync(baseline,JSON.stringify(evidence,null,2)+'\n')
} else {
  assert.equal(args.length,0,'Expected no arguments or --record/--replay <Core> <tools/list file>')
}
const reviewed=read(baseline)
verifySnapshot(current,reviewed)
for (const field of ['lock','discovery','environment']) assert.match(reviewed[field],/^[a-f0-9]{64}$/,field)
assert.match(reviewed.tree,/^[a-f0-9]{40}$/)
assert.deepEqual(verifyTables(),reviewed.tables,'Review static/reference fields, paths and checksums')
if(!recording)verifyReceipt()
console.log('Matched Core',current.core,current.keys.length,'HTTP entries,',current.sources.core.length,
  'Core and',current.sources.docs.length,'Docs paths,',Object.keys(current.state.diagrams).length,'diagrams and five CSV files.')
