import {execFileSync} from 'node:child_process'
import {readFileSync,realpathSync,mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'
import {describeModels} from './schema.mjs'

assert.ok(process.argv.length===3 || (process.argv.length===4 && process.argv[3]==='--report'),
  'Pass one isolated Core checkout with its dependencies installed, optionally followed by --report.')
assert.ok(!process.env.GITHUB_ACTIONS,'Compare private checkouts outside public CI')
process.umask(0o077)
const core=realpathSync(process.argv[2])
const bin=resolve(core,'node_modules/.bin')
const dir=mkdtempSync(resolve(tmpdir(),'review-delta-'))
try {
  execFileSync(resolve(bin,'node'),['--import','tsx',resolve('scripts/inspect-core.mjs'),'--stage',dir], {
    cwd:resolve(core,'apps/cms'),
    env:{HOME:process.env.HOME,PATH:bin+':/usr/bin:/bin:/usr/sbin:/sbin'},stdio:'inherit',
  })
  const read=path=>JSON.parse(readFileSync(path,'utf8'))
  const compare=(label,base,candidate)=>{
    const rows=new Map(base)
    let moved=0
    for(const [name,v] of candidate){
      if(!rows.has(name)) console.log('New '+label,name)
      else {
        const {line,...now}=v
        const {line:was,...previous}=rows.get(name)
        if(line!==was)moved++
        if(JSON.stringify(now)!==JSON.stringify(previous)) console.log('Changed '+label,name)
      }
      rows.delete(name)
    }
    for(const name of rows.keys())console.log('Removed '+label,name)
    console.log(label,'line movements (existing keys only):',moved)
  }
  const models=items=>items.map(({fields,...m})=>[m.slug,m])
  const fields=items=>items.flatMap(m=>m.fields.map(f=>[m.slug+'.'+f.field,f]))
  const current=describeModels(core)
  const baseline=read('data/models.json')
  compare('model',models(baseline),models(current))
  compare('top-level field',fields(baseline),fields(current))
  const decisions=read(resolve(dir,'operations.json'))
  const candidate=read(resolve(dir,'registration.json'))
  const reviewed=read('data/registration.json')
  const {core:before,...base}=reviewed,{core:after,...next}=candidate
  const drift=decisions.length>0 || JSON.stringify(base)!==JSON.stringify(next)||
    JSON.stringify(baseline)!==JSON.stringify(current)||
    JSON.stringify(read(resolve(dir,'fieldRules.json')))!==JSON.stringify(read('data/fieldRules.json'))||
    !readFileSync(resolve(dir,'fields.csv')).equals(readFileSync('static/reference/fields-'+before.slice(0,8)+'.csv'))
  console.log('Pending handler decisions:',decisions.length)
  console.log('Recheck access, nested types, tool discovery and behavior separately.')
  if(!process.argv.includes('--report'))assert.ok(!drift&&before===after,'Unreviewed Core change. Check the source positions above before adoption.')
}finally{
  rmSync(dir,{recursive:true,force:true})
}
