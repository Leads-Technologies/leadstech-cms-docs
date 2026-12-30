// Change a single property in disposable copies of the actual Pages output.
// Never overwrite a tested file or echo a failed document to the CI log.
import assert from 'node:assert/strict'
import {execFileSync,spawnSync} from 'node:child_process'
import {cpSync,mkdtempSync,readFileSync,rmSync,readdirSync,symlinkSync,writeFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join,resolve} from 'node:path'
const temp=mkdtempSync(join(tmpdir(),'docs-rendered-'))
const read=file=>readFileSync(join(temp,file),'utf8')
const put=(file,text)=>writeFileSync(join(temp,file),text)
const run=()=>spawnSync(process.execPath,['--import','tsx',resolve('scripts/verify-build.mjs')],{
  cwd:temp,encoding:'utf8',timeout:120000,maxBuffer:2_000_000,
})
function reject(label,edits,expected){
  const before=edits.map(([file])=>[file,read(file)])
  try{
    for(const [file,change] of edits) {
      const value=read(file)
      const updated=change(value)
      assert.ok(value!==updated,'Missing test target for '+label)
      put(file,updated)
    }
    const probe=run()
    assert.ok(!probe.error&&probe.status===1&&probe.stderr.includes(expected),'Unexpected result for '+label)
    console.log('Rejected altered '+label)
  }finally{
    for(const [file,original] of before)put(file,original)
  }
}
try{
  execFileSync('git',['clone','--quiet','--shared','--no-checkout',resolve('.'),temp])
  for(const item of ['node_modules','docs','data','src','plugins','static','README.md','navigation.json','docusaurus.config.ts'])
    symlinkSync(resolve(item),join(temp,item))
  for(const item of ['build','.docusaurus/cms-search/default'])cpSync(item,join(temp,item),{recursive:true})
  const pages='.docusaurus/cms-search/default/previews.json'
  const gallery=JSON.parse(read(pages))
  const chart=JSON.parse(read('.docusaurus/cms-search/default/figures.json'))[0]
  const article='build'+chart.path.split('#')[0]+'.html'
  const svg=gallery[chart.path]
  const modified=svg.replace(/viewBox="0 0 /,'viewBox="1 0 ')
  assert.ok(modified!==svg,'Choose a rendered chart with a viewBox')
  const swapped=JSON.stringify({...gallery,[chart.path]:modified})
  const asset=readdirSync(join(temp,'build'),{recursive:true})
    .find(f=>f.endsWith('.json')&&read('build/'+f)===JSON.stringify(gallery))
  assert.ok(asset,'Missing build gallery')
  reject('article SVG geometry',[[article,s=>s.replace(svg,modified)]],'Article SVG differs')
  const broken=svg.replace('</svg>','<text><tspan y="1">建置中止，保留舊清</tspan><tspan y="2">單</tspan></text></svg>')
  reject('diagram line break',[[article,s=>s.replace(svg,broken)]],'Stranded character in diagram label')
  reject('gallery resource alone',[['build/'+asset,()=>swapped]],'altered gallery JSON')
  reject('matching gallery JSON and asset',[[pages,()=>swapped],['build/'+asset,()=>swapped]],'Gallery SVG differs')
  reject('homepage revision notice',[['build/index.html',s=>s.replace(/Core (?:<!-- -->)?[a-f0-9]{8}(?:<!-- -->)? 操作提示/,'Core deadbeef 操作提示')]],'Wrong homepage notice revision')
  assert.ok(run().status===0,'Unchanged rendered copy must pass after all five controls')
  console.log('Five artifact controls and restored positive copy passed')
}finally{
  rmSync(temp,{recursive:true,force:true})
}
