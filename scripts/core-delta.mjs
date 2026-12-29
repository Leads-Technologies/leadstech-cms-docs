import {execFileSync} from 'node:child_process'
import {readFileSync,realpathSync} from 'node:fs'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'
import {describeModels} from './schema.mjs'

assert.equal(process.argv.length,3,'Pass one trusted, isolated Core checkout with its dependencies installed.')
const core=realpathSync(process.argv[2])
const bin=resolve(core,'node_modules/.bin')
execFileSync(resolve(bin,'node'),['--import','tsx',resolve('scripts/inspect-core.mjs'),'--delta'], {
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
console.log('Recheck access, nested types, tool discovery and behavior separately.')
