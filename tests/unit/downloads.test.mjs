import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {checkPins, updatedReferences, checkDownloadLinks} from '../../scripts/downloads.mjs'

const read = file => readFileSync(file, 'utf8')
const {core,downloadsCommit} = JSON.parse(read('data/review.json'))

test('Pinned files and current labels switch together, while dated observations keep their revisions', () => {
  assert.equal(checkPins(core), downloadsCommit)
  const docs = JSON.parse(read('navigation.json')).flatMap(group => group.docs.map(id => 'docs/' + id + '.mdx'))
  const before = new Map(['README.md', ...docs].map(file => [file, read(file)]))
  // This is an in-memory label and link test, not a claim about the later contract.
  const next = '9018e8ae5293425eefa7f62ca5ed6ac099c2307e'
  const futureDownload = 'f'.repeat(40)
  const after = updatedReferences(before, next, futureDownload)
  for (const name of ['ai/validation','content/sites','extensions/blocks','operations/database','operations/known-issues']){
    const file = 'docs/' + name + '.mdx'
    assert.equal(after.get(file), before.get(file), file)
  }
  const links = docs.flatMap(file => [...after.get(file).matchAll(/\]\(([^)]+\.csv)\)/g)].map(m => m[1]))
  checkDownloadLinks(links, futureDownload, next)
  assert.ok(after.get('docs/operations/reference.mdx').includes(next))
  assert.equal([...after.values()].join('\n').split(next.slice(0,8)).length -
    [...before.values()].join('\n').split(next.slice(0,8)).length, 10+17)
  assert.deepEqual(updatedReferences(after, core, downloadsCommit), before)
})
