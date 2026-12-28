import {execFile} from 'node:child_process';
import {readFile, writeFile} from 'node:fs/promises';
import {promisify} from 'node:util';
import {load} from 'cheerio';

// Opt in to remote HTTP checks separately from the offline build. Only URLs
// explicitly listed on the two curated reference pages are requested.
const urls = new Set();
for (const name of ['official-documentation', 'research-papers']) {
  const source = await readFile('docs/references/' + name + '.mdx', 'utf8');
  for (const [, href] of source.matchAll(/\]\((https:\/\/[^)]+)\)/g)) urls.add(href);
}
if (!urls.size) throw Error('參考清單為空');
const get = promisify(execFile);
async function check(href) {
  const {stdout} = await get('curl', [
    '-q', '--silent', '--show-error', '--location', '--proto', '=https', '--proto-redir', '=https',
    '--max-time', '30', '--retry', '1', '--max-redirs', '8', '--compressed',
    '--write-out', '\n%{response_code} %{url_effective}', '--', href,
  ], {maxBuffer: 20 * 1024 * 1024, timeout: 68_000});
  const i = stdout.lastIndexOf('\n');
  const [status, destination] = stdout.slice(i+1).split(' ');
  const body = stdout.slice(0,i);
  if (!/^2\d\d$/.test(status) || !body.trim()) throw Error('HTTP ' + status + ' 或空白回應');
  const anchor = new URL(href).hash;
  if (anchor) {
    const $ = load(body);
    const id = decodeURIComponent(anchor.slice(1));
    if (!$('[id],[name]').toArray().some(el => el.attribs.id === id || el.attribs.name === id)) {
      throw Error('未找到段落 ' + anchor);
    }
  }
  return {href, status, destination};
}
const queue = [...urls].sort();
const results = [];
const errors = [];
async function worker() {
  while (queue.length) {
    const url = queue.shift();
    try { results.push(await check(url)); }
    catch (error) { errors.push([url, error.message.slice(-200)]); }
  }
}

await Promise.all(Array.from({length: 5}, worker));
console.log('外部資料核對', results.length, '/', urls.size);
if (errors.length) {
  for (const [url, reason] of errors) console.error(url, reason);
  process.exitCode = 1;
} else {
  const date = new Intl.DateTimeFormat('sv-SE', {timeZone: 'Asia/Hong_Kong'}).format(new Date());
  const codes = new Map();
  for (const {status} of results) codes.set(status, (codes.get(status) ?? 0) + 1);
  const redirects = results.filter(item => item.href !== item.destination).sort((a,b) => a.href.localeCompare(b.href));
  console.log(date, [...codes.entries()], '最終網址改變', redirects.length);
  if (process.argv.includes('--record')) {
    const lines = [
      '# 外部參考資料可達性', '',
      date + '（香港時間）對[官方文件與版本](../docs/references/official-documentation.mdx)及[研究論文](../docs/references/research-papers.mdx)的 ' +
        urls.size + ' 個唯一網址發出 HTTPS GET，跟隨重新導向並檢查非空白回應。' +
        [...codes].map(([code, count]) => 'HTTP ' + code + ' 共 ' + count + ' 個').join('、') + '。帶有段落識別碼的連結亦核對原始 HTML。', '',
      '以下 ' + redirects.length + ' 個網址的最終位置與原始連結不同。線上內容可能更新，回應成功只證明當次可讀。功能、版本及實測範圍另見課文。', '',
      '| 原始連結 | 本次最終位置 |', '| --- | --- |',
      ...redirects.map(({href, destination}) => '| <' + href + '> | <' + destination + '> |'),
      '', '在根目錄執行 `npm run check:references` 重查。附加 `-- --record` 會在全部通過後更新本表，課文日期仍需按內容審查結果另行維護。', '',
    ];
    await writeFile('curriculum/references-check.md', lines.join('\n'));
  }
}
