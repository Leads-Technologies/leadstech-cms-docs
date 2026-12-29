import {lstatSync, readdirSync, readFileSync} from 'node:fs'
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
      if (/(?:^|\/)(?:\.env(?:\.|$)|\.npmrc|\.netrc|credentials\.)|\.(?:pem|key|p12|pfx|dump|sql\.gz|sqlite|xlsx|bak|tgz|zip)$/i.test(path))
        throw new Error('Unexpected private or archive file in publication inputs')
      if (/\.(?:png|ico|webp|jpe?g|woff2?|ttf|avif|gif)$/i.test(path))continue
      const source=readFileSync(path,'utf8')
      if(patterns.some(re=>re.test(source)))
        throw new Error('Review a possible sensitive value in '+path+' (match withheld)')
      count++
    }
  }
  console.log('Scanned',count,'text files for publication risks (pattern checks only).')
}

export function checkSource() {
  const rootFiles=readdirSync('.').filter(p=>lstatSync(p).isFile() && p!=='.git' && !p.startsWith('.env') && p!=='.DS_Store')
  checkFiles(['docs','data','src','plugins','static','scripts','i18n','tests','.github','vendor',...rootFiles])
}
