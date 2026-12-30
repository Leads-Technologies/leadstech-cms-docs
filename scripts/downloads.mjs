import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {readFileSync, writeFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import {verifyReceipt} from './receipt.mjs'
import {hash} from './csv.mjs'

const read = file => readFileSync(file, 'utf8')
const prefix = 'https://github.com/Leads-Technologies/leadstech-cms-docs/blob/'
const tables = ['fields', 'graphql', 'http', 'mcp', 'mcp-proposals']
const filenames = core => tables.map(name => name + '-' + core.slice(0,8) + '.csv')
const pin = value => assert.match(value, /^[0-9a-f]{40}$/, 'Expected a full Git commit for the reference files')
const labels = {
  'README.md': ['本版以 Core '],
  'docs/architecture/overview.mdx': ['本站以 Core ', '手冊以 Core '],
  'docs/architecture/configuration.mdx': ['適用於 Core '],
  'docs/api/explorer.mdx': ['這裏是 Core '],
  'docs/api/registrations.mdx': ['**版本 '],
  'docs/api/custom.mdx': ['這三項是 '],
  'docs/operations/reference.mdx': ['| Core Git commit | ', '以下 CSV 按 Core ', '手冊的固定基線為 '],
}

// Only change explicit current-version labels. Dates, worked examples, and historical comparisons stay intact.
export function updatedReferences(files, core, commit) {
  pin(core)
  pin(commit)
  const updated = new Map(files)
  for (const [name, markers] of Object.entries(labels)) {
    let text = files.get(name)
    for (const marker of markers) {
      const parts = text.split(marker)
      assert.equal(parts.length, 2, 'Check current version label in ' + name + ' / ' + marker)
      const revision = marker.includes('Git commit') ? core : core.slice(0,8)
      assert.match(parts[1], /^\x60(?:[0-9a-f]{8}|[0-9a-f]{40})\x60/, 'Invalid Core marker in ' + name)
      text = parts[0] + marker + parts[1].replace(/^\x60[0-9a-f]+\x60/, '\x60' + revision + '\x60')
    }
    updated.set(name, text)
  }
  for (const [name, text] of updated) {
    const next = text.replace(/(?:https:\/\/github\.com\/Leads-Technologies\/leadstech-cms-docs\/blob\/(?:main|[0-9a-f]{40})\/)?static\/reference\/(fields|graphql|http|mcp|mcp-proposals)-[0-9a-f]{8}\.csv/g,
      (_, kind) => prefix + commit + '/static/reference/' + kind + '-' + core.slice(0,8) + '.csv')
    updated.set(name, next)
  }
  return updated
}

export function checkDownloadLinks(links, commit, core, count = 12) {
  pin(commit)
  const urls = links.filter(url => url.includes('/static/reference/') && url.endsWith('.csv'))
  const expected = filenames(core).map(name => prefix + commit + '/static/reference/' + name)
  assert.equal(urls.length, count, 'Check the number of CSV download links')
  assert.deepEqual(new Set(urls), new Set(expected), 'Check the immutable CSV download paths and commit')
}

export const articles = () => new Map(['README.md', ...JSON.parse(read('navigation.json')).flatMap(
  g => g.docs.map(id => 'docs/' + id + '.mdx'))].map(name => [name, read(name)]))

export function checkPins(core) {
  const files = articles()
  const commit = files.get('docs/operations/reference.mdx').match(/\/blob\/([0-9a-f]{40})\/static\/reference\//)?.[1]
  pin(commit)
  const updated = updatedReferences(files, core, commit)
  const urls = []
  for (const [file, text] of files) {
    assert.ok(updated.get(file) === text, 'Check the current Core marker and immutable CSV links in ' + file)
    const matches = [...text.matchAll(/\]\(([^)\s]+\.csv)\)/g)].map(m => m[1])
    if (file === 'README.md') checkDownloadLinks(matches, commit, core, 5)
    else urls.push(...matches)
  }
  checkDownloadLinks(urls, commit, core)
  return commit
}

export function checkArchive(commit, hashes) {
  pin(commit)
  execFileSync('git', ['merge-base', '--is-ancestor', commit, 'HEAD'])
  for (const [name, expected] of Object.entries(hashes)) {
    assert.match(name,/^(fields|graphql|http|mcp|mcp-proposals)-[a-f0-9]{8}\.csv$/)
    const bytes = execFileSync('git', ['show', commit + ':static/reference/' + name], {maxBuffer:16*1024*1024})
    assert.equal(hash(bytes), expected, name + ' does not match the archived revision')
  }
  console.log('Verified the five CSV downloads in Docs commit', commit)
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const {core} = JSON.parse(read('data/registration.json'))
  const [command, commit] = process.argv.slice(2)
  if (command === '--pin') {
    const files = articles()
    const hashes = Object.fromEntries(filenames(core).map(name => [name,hash(readFileSync('static/reference/' + name))]))
    checkArchive(commit, hashes)
    for (const [name, next] of updatedReferences(files, core, commit)) {
      if (next !== files.get(name)) writeFileSync(name, next)
    }
    assert.equal(checkPins(core), commit)
  } else {
    assert.equal(command, undefined, 'Expected --pin <Docs commit> or no arguments')
    const review = JSON.parse(read('data/review.json'))
    assert.equal(checkPins(core), review.downloadsCommit)
    assert.deepEqual(Object.keys(review.tables).sort(), filenames(core))
    checkArchive(review.downloadsCommit, review.tables)
    verifyReceipt()
  }
}
