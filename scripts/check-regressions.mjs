// Each mutation runs in a fresh Node process against a disposable copy. Never
// modify the checkout, publish a fixture or echo a caught diagnostic.
import {cpSync,mkdtempSync,readFileSync,writeFileSync,rmSync,symlinkSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join,resolve} from 'node:path'
import {spawnSync} from 'node:child_process'
import assert from 'node:assert/strict'
import {checkFiles} from './public-files.mjs'

const tmp=mkdtempSync(join(tmpdir(),'docs-controls-'))
const read=path=>readFileSync(join(tmp,path),'utf8')
const run=()=>spawnSync(process.execPath,['--import','tsx','scripts/check-contracts.mjs'],{
  cwd:tmp,encoding:'utf8',timeout:45000,maxBuffer:2_000_000,
})
const json=change=>source=>{
  const value=JSON.parse(source)
  change(value)
  return JSON.stringify(value)
}
const sentinel=['gh','p_', 'A'.repeat(32)].join('')
let cases=0
function reject(label,path,change,diagnostic){
  const original=read(path)
  try {
    const changed=change(original)
    assert.ok(changed!==original,'Mutation did not apply: '+label)
    writeFileSync(join(tmp,path),changed)
    const result=run()
    const output=result.stderr+result.stdout
    assert.ok(!result.error && result.status===1 && diagnostic.test(output) && !output.includes(sentinel),
      'Unexpected verdict: '+label+' ('+path+')')
    console.log('Blocked',label)
    cases++
  } finally {
    writeFileSync(join(tmp,path),original)
  }
}
const ok=()=>assert.ok(run().status===0,'Unchanged contract must pass')
try {
  for (const dir of ['scripts','src','plugins','data','static','docs','i18n','tests','vendor','.github','package.json',
    'tsconfig.json','navigation.json','docusaurus.config.ts','README.md']) cpSync(dir,join(tmp,dir),{recursive:true})
  symlinkSync(resolve('node_modules'),join(tmp,'node_modules'),'junction')
  ok()
  reject('revision','data/registration.json',json(x=>x.core='0'.repeat(40)),/Core Git commit|Core SHA/)
  reject('expired evidence','data/review.json',json(x=>x.reviewedAt='2001-01-01T00:00:00Z'),/evidence expired/)
  reject('homepage binding','src/pages/index.tsx',s=>s.replace('{version}</span>','deadbeef</span>'),/Homepage version/)
  reject('current revision in article','docs/api/explorer.mdx',s=>s.replace(/[a-f0-9]{8}/,'deadbeef'),/current Core marker/)
  reject('moving CSV branch','docs/api/graphql.mdx',s=>s.replace(/blob\/[a-f0-9]{40}\//,'blob/main/'),/immutable CSV/)
  reject('archived table revision','data/review.json',json(x=>x.downloadsCommit='0'.repeat(40)),/CSV download commit/)
  reject('site layout decision','docs/content/sites.mdx',s=>s.replace('只有需保留的站點版面','版面必定阻擋移除'),/operation guidance.*content\/sites/)
  reject('draft replacement','docs/content/entries.mdx',s=>s.replace('草稿的 subtitle 消失','草稿全部保留'),/operation guidance.*content\/entries/)
  reject('model input','docs/ai/assistant.mdx',s=>s.replace('再取前 100 個','再取前 200 個'),/operation guidance.*ai\/assistant/)

  reject('global endpoint','data/registration.json',json(x=>x.extra=x.extra.filter(k=>!k.endsWith('/test-email'))),/test-email/)
  reject('collection endpoint','data/registration.json',json(x=>x.extra.push('GET /api/pages/demo-missing')),/demo-missing/)
  reject('supplement','docs/api/registrations.mdx',s=>s.replace(/^.*test-email.*$/m,''),/test-email/)
  reject('equal-size HTTP substitution','data/http.json',json(x=>x[0].path+='/missing'),/http.json.*missing/)
  reject('OPTIONS policy','data/http.json',json(x=>x.find(h=>h.method==='OPTIONS').note='Requires a key'),/http.json.*OPTIONS/)
  reject('unavailable endpoint','data/http.json',json(x=>x.find(h=>h.path.endsWith('/verify/:id')).purpose='Enabled'),/verify\/:id/)
  reject('GraphQL purpose','data/graphql.json',json(x=>x[0].purpose='Publish'),/graphql.json.*purpose/)
  reject('same count GraphQL rename','data/graphql.json',json(x=>x[0].field='OtherPage'),/graphql.json.*OtherPage/)
  reject('tool permission','data/mcp.json',json(x=>{
    const find=x.find(t=>t.name==='findPages'),create=x.find(t=>t.name==='createPages')
    ;[find.permission,create.permission]=[create.permission,find.permission]
  }),/findPages permission|createPages permission/)
  for (const field of ['rule','description']) reject('MCP '+field,'data/mcp.json',json(x=>{
    x.find(t=>t.name==='findPages').parameters.find(p=>p.name==='id')[field]='Changed'
  }),new RegExp('findPages\\.id[\\s\\S]*'+field))
  reject('missing parameter','data/mcp.json',json(x=>{
    const tool=x.find(t=>t.name==='findPages')
    tool.parameters.shift()
    tool.count--
  }),/findPages.id removed/)
  reject('tool evidence','data/mcp.json',json(x=>x.find(t=>t.name==='findPages').evidence='Unconfirmed'),/mcp.json.*evidence/)
  reject('ER cardinality','docs/content/model.mdx',s=>s.replace('SITE ||--o| SITE_LAYOUT','SITE ||--o{ SITE_LAYOUT'),/diagrams.*content\/model/)
  reject('Core source','docs/operations/reference.mdx',s=>s.replace('- '+String.fromCharCode(96)+'package.json','- '+String.fromCharCode(96)+'missing.json'),/sources.*core|source lists.*operations\/reference/)
  reject('atlas source','docs/architecture/atlas.mdx',s=>s.replace('plugins/diagrams.ts','plugins/missing.ts'),/plugins\/missing.ts/)
  const review=JSON.parse(read('data/review.json'))
  for (const file of Object.keys(review.tables)) {
    reject('CSV '+file,'static/reference/'+file,s=>s.replace('\n','\nchanged-'),new RegExp(file+'|fields, paths and checksums'))
  }
  for (const file of Object.keys(review.state.licences)) {
    reject('font '+file,'static/licenses/'+file,s=>s+'changed',new RegExp(file))
  }
  for (const file of ['docs/content/model.mdx','src/pages/index.tsx','data/home.json',
    'static/reference/'+Object.keys(review.tables)[0],'.github/workflows/pages.yml']) {
    reject('publication '+file,file,s=>s+'\n'+sentinel,/match withheld/)
  }
  for (const path of ['search.json','index.html','asset.js','data.svg']) {
    const file=join(tmp,path)
    writeFileSync(file, 'Safe example')
    checkFiles([file])
    writeFileSync(file, sentinel)
    assert.throws(()=>checkFiles([file]), error=>error.message.includes('match withheld') && !error.message.includes(sentinel))
    rmSync(file)
    console.log('Blocked publication output',path)
    cases++
  }
  ok()
  console.log(cases,'negative controls passed with clean positive checks before and after')
} finally {
  rmSync(tmp,{recursive:true,force:true})
}
