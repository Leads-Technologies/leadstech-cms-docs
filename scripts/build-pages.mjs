import {spawnSync} from 'node:child_process';
import {readFileSync, writeFileSync} from 'node:fs';
import {strict as assert} from 'node:assert';

// Keep the normal development build at / and apply the repository path to Pages only.
const homepage = new URL(JSON.parse(readFileSync('package.json', 'utf8')).homepage);
assert.equal(homepage.protocol, 'https:');
assert.ok(homepage.pathname.endsWith('/') && !homepage.search && !homepage.hash);
const env = {...process.env, SITE_URL: homepage.origin, BASE_URL: homepage.pathname};
console.log('GitHub Pages', homepage.href);
for (const task of ['build', 'verify']) {
  const result = spawnSync(process.execPath, [process.env.npm_execpath, 'run', task], {env, stdio: 'inherit'});
  if (result.error) throw result.error;
  if (result.status !== 0) process.exit(result.status ?? 1);
}
// The gh-pages branch contains a complete static build, including the two practice ZIPs.
writeFileSync('build/.nojekyll', '');
