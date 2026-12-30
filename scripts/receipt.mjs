// This is a Git provenance check, not a digital signature or an identity claim.
// A trusted expected commit can be provided separately from the checked-out PR.
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {readFileSync,writeFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import {hash} from './csv.mjs'

const reviewFile='data/review.json'
const pinFile='data/review-anchor.json'
const git=(...args)=>execFileSync('git',args,{maxBuffer:16*1024*1024})
const commitID=value=>assert.match(value,/^[0-9a-f]{40}$/,'Review commit must be a full Git object ID')
const receipts=bytes=>{
  const record=JSON.parse(bytes)
  const fields=['core','downloadsCommit','reviewedAt','tree','lock','discovery','discoveredAt','environment','state','tables']
  return Object.fromEntries(fields.map(key=>[key,hash(JSON.stringify(record[key]??null))]))
}
export function verifyReceipt({pin,expected=process.env.EXPECTED_REVIEW_COMMIT,base=process.env.REVIEW_BASE_COMMIT}={}){
  if(pin)assert.ok(!process.env.GITHUB_ACTIONS,'CI cannot issue a review anchor')
  const bytes=readFileSync(reviewFile)
  const anchor=pin?{format:1,commit:pin,sha256:hash(bytes),fields:receipts(bytes)}:
    JSON.parse(readFileSync(pinFile,'utf8'))
  assert.equal(anchor.format,1,'Unsupported review anchor format')
  commitID(anchor.commit)
  if(expected){
    commitID(expected)
    assert.equal(anchor.commit,expected,'Mismatched out-of-band review commit')
  }else if(base){
    commitID(base)
    const trusted=JSON.parse(git('show',base+':'+pinFile))
    assert.equal(anchor.commit,trusted.commit,'New review commit needs a separately configured expected commit for this PR')
  }
  const changed=Object.entries(receipts(bytes)).filter(([key,value])=>anchor.fields[key]!==value).map(([key])=>key)
  if(changed.length||anchor.sha256!==hash(bytes))throw Error(reviewFile+' differs from reviewed receipt: '+(changed.join(', ')||'file bytes'))
  git('merge-base','--is-ancestor',anchor.commit,'HEAD')
  assert.ok(bytes.equals(git('show',anchor.commit+':'+reviewFile)),reviewFile+' must equal the archived review commit')
  const meta=JSON.parse(bytes)
  const stamp=Date.parse(meta.reviewedAt)
  const discovery=Date.parse(meta.discoveredAt)
  assert.ok(discovery<=stamp+300000 && discovery>=stamp-7*86400000,'Review date incompatible with SDK capture')
  const committed=Number(git('show','-s','--format=%ct',anchor.commit).toString().trim())*1000
  assert.ok(stamp<=committed+300000 && committed-stamp<=86400000,
    'Review time must be consistent with its commit')
  assert.ok(Date.now()-stamp<=90*86400000 && stamp<=Date.now()+300000,'Core evidence expired or future dated')
  git('merge-base','--is-ancestor',meta.downloadsCommit,anchor.commit)
  if(pin)writeFileSync(pinFile,JSON.stringify(anchor,null,2)+'\n')
  console.log('Verified receipt and Git ancestry',anchor.commit)
  return anchor
}
if(process.argv[1] && resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  assert.equal(process.argv.length,3,'Provide the immutable review commit')
  verifyReceipt({pin:process.argv[2]})
}
