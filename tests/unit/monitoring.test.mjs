import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync,mkdtempSync,rmSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
import {tmpdir} from 'node:os'
import {join} from 'node:path'

test('The printed monitoring example keeps known failures when some slots are missing',()=>{
  const source=readFileSync('docs/operations/diagnostics.mdx','utf8')
    .split("python3 - <<'PY'\n").find(s=>s.startsWith('import csv, datetime'))
  assert.ok(source)
  const code=source.split('\nPY\n')[0]
  const dir=mkdtempSync(join(tmpdir(),'docs-checks-'))
  try{
    for(const [name,series,expected] of [
      ['author',['ok','fail','ok','ok'],[1,4,'False','unknown']],
      ['delivery',['ok','ok','ok','ok'],[0,4,'False','unknown']],
      ['observer',Array(5).fill('ok'),[0,5,'True','0']],
      ['author',['ok','fail','bad','ok','ok'],[1,4,'False','unknown']],
      ['author',['ok','ok','ok','ok','fail'],[1,5,'True','1']],
    ]){
      const rows=series.map((state,i)=>[new Date(Date.now()-1000*(60*i+18)).toISOString().replace('Z','+00:00'),name,state].join(','))
      writeFileSync(join(dir,'demo-checks.csv'),'at,probe,result\n'+rows.join('\n')+'\n')
      const out=execFileSync('python3',['-I','-c',code],{cwd:dir,encoding:'utf8'}).split('\n').find(s=>s.startsWith(name+' '))
      const [count,slots,complete,total]=expected
      assert.ok(out.endsWith('observed_failures '+count+' valid_slots '+slots+' complete '+complete+' failures '+total))
    }
  }finally{rmSync(dir,{force:true,recursive:true})}
})
