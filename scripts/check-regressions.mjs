// Each mutation runs in a fresh Node process against a disposable copy. Never
// modify the checkout, publish a fixture or echo a caught diagnostic.
import {cpSync,mkdtempSync,readFileSync,writeFileSync,rmSync,symlinkSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join,resolve} from 'node:path'
import {execFileSync,spawnSync} from 'node:child_process'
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
    if(changed===null)rmSync(join(tmp,path))
    else writeFileSync(join(tmp,path),changed)
    const result=run()
    const output=result.stderr+result.stdout
    assert.ok(!result.error && result.status===1 && diagnostic.test(output) && !output.includes(sentinel) && !output.includes('NotForLog'),
      'Unexpected verdict: '+label+' ('+path+')')
    console.log('Blocked',label)
    cases++
  } finally {
    writeFileSync(join(tmp,path),original)
  }
}
const ok=()=>assert.ok(run().status===0,'Unchanged contract must pass')
try {
  // Read the immutable field and evidence blobs from the same history. No
  // working files or Git configuration are shared with the parent checkout.
  execFileSync('git',['clone','--quiet','--shared','--no-checkout',resolve('.'),tmp])
  execFileSync('git',['-C',tmp,'read-tree','HEAD'])
  for (const dir of ['.gitignore','scripts','src','plugins','data','static','docs','i18n','tests','vendor','.github','package.json',
    'tsconfig.json','navigation.json','docusaurus.config.ts','README.md']) cpSync(dir,join(tmp,dir),{recursive:true})
  // Git treats a symlink differently from the ignored dependency directory.
  writeFileSync(join(tmp,'.git/info/exclude'),'/node_modules\n')
  symlinkSync(resolve('node_modules'),join(tmp,'node_modules'),'junction')
  ok()
  reject('revision','data/registration.json',json(x=>x.core='0'.repeat(40)),/Core Git commit|Core SHA/)
  reject('expired evidence','data/review.json',json(x=>x.reviewedAt='2001-01-01T00:00:00Z'),/evidence expired/)
  reject('date-only edit','data/review.json',json(x=>x.reviewedAt=new Date(Date.parse(x.reviewedAt)-60000).toISOString()),/reviewed receipt: reviewedAt/)
  for(const field of ['tree','lock','discovery','environment']){
    reject('same-size input edit '+field,'data/review.json',
      json(x=>x[field]=(x[field][0]==='0'?'1':'0')+x[field].slice(1)),new RegExp('reviewed receipt: '+field))
  }
  reject('no private capture date','data/review.json',json(x=>delete x.discoveredAt),/reviewed receipt: discoveredAt/)
  reject('replaced review checksum','data/review-anchor.json',json(x=>x.sha256='0'.repeat(64)),/reviewed receipt/)
  reject('homepage notice','src/pages/index.tsx',s=>s.replace('Core {version} 操作提示','Core deadbeef 操作提示'),/Homepage notice revision/)
  reject('figure legend','docs/architecture/overview.mdx',s=>s.replace('虛線表示按需要才走的分支','虛線表示必要分支'),/reviewed guidance.*architecture\/overview/)
  reject('interactive flow text','src/components/RequestMap.tsx',s=>s.replace('唯讀帳戶仍可能看到草稿','唯讀帳戶必定只能看到公開版'),/interactive guidance.*RequestMap/)
  for(const file of ['LICENSE','THIRD_PARTY_NOTICES','mermaid.min.js']){
    const path='vendor/mermaid-13.0.0/'+file
    const diagnostic=new RegExp('reviewed Mermaid .*'+file)
    reject('missing vendor '+file,path,()=>null,diagnostic)
    reject('changed vendor '+file,path,s=>s+'changed',diagnostic)
  }
  reject('homepage binding','src/pages/index.tsx',s=>s.replace('{version}</span>','deadbeef</span>'),/Homepage version/)
  reject('current revision in article','docs/api/explorer.mdx',s=>s.replace(/[a-f0-9]{8}/,'deadbeef'),/current Core marker/)
  reject('moving CSV branch','docs/api/graphql.mdx',s=>s.replace(/blob\/[a-f0-9]{40}\//,'blob/main/'),/immutable CSV/)
  reject('archived table revision','data/review.json',json(x=>x.downloadsCommit='0'.repeat(40)),/CSV download commit/)
  reject('site layout decision','docs/content/sites.mdx',s=>s.replace('只有需保留的站點版面','版面必定阻擋移除'),/operation guidance.*content\/sites/)
  reject('draft replacement','docs/content/entries.mdx',s=>s.replace('草稿的 subtitle 消失','草稿全部保留'),/operation guidance.*content\/entries/)
  reject('model input','docs/ai/assistant.mdx',s=>s.replace('再取前 100 個','再取前 200 個'),/operation guidance.*ai\/assistant/)

  reject('global endpoint','data/registration.json',json(x=>x.extra=x.extra.filter(k=>!k.endsWith('/test-email'))),/test-email/)
  reject('collection endpoint','data/registration.json',json(x=>x.extra.push('GET /api/pages/demo-missing')),/demo-missing/)
  reject('archived collection handler','data/registration.json',
    json(x=>delete x.customSources['DELETE /api/media/:id/comments/:commentId']),/customSources .*DELETE .*commentId removed/)
  reject('archived global handler','data/registration.json',
    json(x=>x.customSources['POST /api/globals/workflow-settings/test-email']+=' shifted'),/customSources .*POST .*test-email changed/)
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
  const columns={fields:['resource=.+ / path=','type'],http:['method=.+ / path=','purpose'],
    graphql:['operation=.+ / field=.+ / argument=','argumentType'],mcp:['tool=.+ / parameter=','presence'],
    'mcp-proposals':['name=','category']}
  for (const [kind,[identity,column]] of Object.entries(columns)){
    const name=kind+'-'+review.core.slice(0,8)+'.csv'
    reject('CSV location '+kind,'static/reference/'+name,source=>{
      const lines=source.split('\n')
      const row=lines[1].split(',')
      row[lines[0].split(',').indexOf(column)]='NotForLog'
      lines[1]=row.join(',')
      return lines.join('\n')
    },new RegExp(name+'.*'+identity+'.*changed columns: '+column))
  }
  for (const file of Object.keys(review.state.licences)) {
    reject('font '+file,'static/licenses/'+file,s=>s+'changed',new RegExp(file))
  }
  for (const file of ['docs/content/model.mdx','src/pages/index.tsx','data/home.json',
    'static/reference/'+Object.keys(review.tables)[0],'.github/workflows/pages.yml']) {
    reject('publication '+file,file,s=>s+'\n'+sentinel,/match withheld/)
  }
  for (const path of ['UNREVIEWED.md','.env.example']){
    writeFileSync(join(tmp,path),'Safe synthetic example')
    execFileSync('git',['-C',tmp,'add','--',path])
    reject('tracked input '+path,path,s=>s+' '+sentinel,/match withheld/)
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
