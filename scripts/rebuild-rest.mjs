// Run only in an isolated, reviewed Core checkout. The pinned generator uses
// process.cwd() for its single output. Send it to a temporary directory.
import {execFileSync} from 'node:child_process'
import {pathToFileURL} from 'node:url'
import {hash} from './csv.mjs'
import {mkdtempSync,readFileSync,mkdirSync,rmSync} from 'node:fs'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import assert from 'node:assert/strict'

export async function rebuildRest(){
  const cwd=process.cwd()
  const entry=join(cwd,'scripts/generate-api-docs.ts')
  const generator=hash(readFileSync(entry))
  assert.equal(generator,'c7fd55120cc2b07486d4630304d274adc5a15ba3a7e81394cb99dc591dfe9505',
    'Review output paths and access simulations in the new Core generator first')
  const dir=mkdtempSync(join(tmpdir(),'cms-rest-'))
  try {
    mkdirSync(join(dir,'apps/cms'),{recursive:true})
    mkdirSync(join(dir,'docs/api'),{recursive:true})
    // The Core program exits explicitly. Keep it in a child so it cannot
    // short-circuit the remaining evidence checks in our parent.
    execFileSync(process.execPath,['--import','tsx','--input-type=module','-e',
      'process.chdir(process.argv[1]); await import(process.argv[2])',
      join(dir,'apps/cms'),pathToFileURL(entry).href],{cwd,
      env:{...process.env,TSX_TSCONFIG_PATH:join(cwd,'tsconfig.json')}})
    const rendered=readFileSync(join(dir,'docs/api/REST.md'),'utf8')
    const committed=readFileSync(join(cwd,'../../docs/api/REST.md'),'utf8')
    const left=committed.split('\n'),right=rendered.split('\n')
    const lines=[]
    for(let n=0;n<Math.max(left.length,right.length);n++){
      if(left[n]!==right[n])lines.push(n+1)
    }
    return {rendered,report:{generator,committed:hash(committed),reconstructed:hash(rendered),lines}}
  }finally{
    rmSync(dir,{force:true,recursive:true})
  }
}
