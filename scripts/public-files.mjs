import {execFileSync} from 'node:child_process'
import {existsSync,lstatSync, readdirSync, readFileSync} from 'node:fs'
import {join} from 'node:path'
import assert from 'node:assert/strict'

// Pattern checks are a guard against accidental publication. Never print matches,
// including assertion payloads, in public CI. No permanent allow-list.
const patterns = [
  /\/(?:Users|home)\/[a-z0-9_.-]+\/(?:projects|Backups|work|\.codex|\.ssh|Desktop|Documents|Downloads)\/|\/private\/(?:tmp|var)\/|[a-z]:[\\/]Users[\\/][\w.-]+[\\/]/i,
  /-----BEGIN [A-Z0-9 ]*PRIVATE KEY-----/i,
  /(?:postgres(?:ql)?|mysql|redis|mongodb(?:\+srv)?|https?):\/\/[^\s/:<>@]+:[^\s@/<>]+@/i,
  /(?:sk|pk)_(?:live|test)_[a-zA-Z0-9]{12,}|\b(?:gh[pousr]_|github_pat_)[A-Za-z0-9_]{25,}/,
  /\b(?:sk-proj-|sk-ant-|xox[baprs]-)[a-zA-Z0-9_-]{18,}|\bAKIA[A-Z0-9]{16}\b/,
  /\b(?:Bearer|JWT)\s+[a-zA-Z0-9_-]{20,}\.[a-zA-Z0-9_-]{10,}\.[a-zA-Z0-9_-]{15,}/i,
  /(?:^|[\s{;,("'[])(?:PAYLOAD_SECRET|SEED_ADMIN_PASSWORD|LEADSTECH_MCP_KEY|PUBLISH_CLOUDFLARE_TOKEN|CENTRAL_ADMIN_TOKEN|CODE_HOST_TOKEN|OPENAI_API_KEY|API_KEY|ACCESS_TOKEN|CLIENT_SECRET|GITHUB_TOKEN|PASSWORD)["']?\s*[:=]\s*['"]?[a-zA-Z0-9+/_-]{16,}/i,
]
export function checkFiles(roots) {
  let count=0
  for (const root of roots) {
    const files=lstatSync(root).isDirectory()?readdirSync(root,{recursive:true}).map(f=>join(root,f)):[root]
    for (const path of files) {
      const info=lstatSync(path)
      assert.ok(!info.isSymbolicLink(),'Review symlink before publication')
      if(!info.isFile())continue
      if (/(?:^|\/)(?:\.env(?:\.(?!example$)|$)|\.npmrc|\.netrc|credentials\.)|\.(?:pem|key|p12|pfx|dump|sql\.gz|sqlite|xlsx|bak|tgz|zip)$/i.test(path))
        throw new Error('Unexpected private or archive file in publication inputs')
      const source=readFileSync(path,'utf8')
      if(patterns.some(re=>re.test(source)))
        throw new Error('Review a possible sensitive value in '+path+' (match withheld)')
      count++
    }
  }
  console.log('Scanned',count,'files for publication risks (pattern checks only).')
}

export function checkSource() {
  // Include new release inputs at any depth. Local, ignored credentials are
  // outside this manifest. A tracked secret must fail even if now ignored.
  if(existsSync('.git')){
    const files=(...args)=>execFileSync('git',['ls-files','-z',...args],
      {encoding:'utf8',maxBuffer:8*1024*1024}).split('\0').filter(Boolean)
    const tracked=files('--cached')
    const extras=files('--others','--exclude-standard').filter(name=>
      !/(^|\/)\.(?:env(?:\.(?!example$).*|$)|npmrc$|netrc$)/.test(name))
    const manifest=[...new Set([...tracked,...extras])].sort()
    assert.ok(tracked.length,'Empty Git source list')
    // Deleted tracked paths are not published by a clean checkout.
    checkFiles(manifest.filter(p=>existsSync(p)||lstatSync(p,{throwIfNoEntry:false})?.isSymbolicLink()))
  }else{
    // Standalone copies used for negative controls have no .git directory.
    const local=new Set(['node_modules','build','.docusaurus','.cache','.DS_Store',
      'test-results','playwright-report','outputs','.npmrc','.netrc'])
    checkFiles(readdirSync('.').filter(p=>!local.has(p)&&(!p.startsWith('.env')||p==='.env.example')))
  }
}
