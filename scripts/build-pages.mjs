import {spawnSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {strict as assert} from 'node:assert';

// Keep the normal development build at / and apply the repository path to Pages only.
const homepage = new URL(JSON.parse(readFileSync('package.json', 'utf8')).homepage);
assert.equal(homepage.protocol, 'https:');
assert.ok(homepage.pathname.endsWith('/') && !homepage.search && !homepage.hash);
const env = {...process.env, SITE_URL: homepage.origin, BASE_URL: homepage.pathname};
console.log('GitHub Pages', homepage.href);
const tasks = ['build', 'verify'];
if (process.argv.includes('--test')) tasks.push('check:rendered', 'test:e2e');
for (const task of tasks) {
  const result = spawnSync(process.execPath, [process.env.npm_execpath, 'run', task], {env, stdio: 'inherit'});
  if (result.error) throw result.error;
  if (result.status !== 0) process.exit(result.status ?? 1);
}
