import {readFileSync, writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';

const read = path => readFileSync(path, 'utf8');
const course = JSON.parse(read('course.json'));
const changes = JSON.parse(read('curriculum/migration.json'));
const originals = new Map([...read('curriculum/audit.md').matchAll(/^\| `([^`]+)` \| ([^|]+) \| \d+ \|/gm)]
  .map(([, id, title]) => [id, title]));
assert.deepEqual([...originals.keys()], changes.map(m => m.fromId), '盤點及遷移清單不一致');
const pad = n => String(n).padStart(2, '0');
const docs = new Map();
for (const [n, part] of course.entries()) {
  for (const [i, id] of part.docs.entries()) {
    const mdx = read('docs/' + id + '.mdx');
    const title = mdx.match(/^title: "(.+)"$/m)[1];
    const label = mdx.match(/^sidebar_label: "(.+)"$/m)[1];
    docs.set(id, {number:pad(n) + '.' + pad(i+1), part:pad(n), title, label});
  }
}
const link = (id, title = docs.get(id).title) => '[' + title + '](../docs/' + id + '.mdx)';
const short = id => link(id, docs.get(id).number + ' ' + docs.get(id).label);
const sources = id => changes.filter(m => m.to === id || m.related.includes(id));
const missing = [...docs.keys()].filter(id => !sources(id).length);
const split = [...docs.keys()].filter(id => sources(id).length && !changes.some(m => m.to === id));
const kept = changes.filter(m => m.fromId === m.to).length;
function emit(name, lines) {
  const path = 'curriculum/' + name + '.md';
  const content = lines.join('\n').trimEnd() + '\n';
  if (process.argv.includes('--check')) {
    assert(read(path) === content, path + ' 與目前課程不符，請執行 npm run curriculum');
  } else {
    writeFileSync(path, content);
  }
}

const catalog = [
  '# 課程架構與完整文章目錄', '',
  '依 [course.json](../course.json) 和 [側欄](../sidebars.ts) 排列。點選篇名可讀取對應 MDX。網頁上的導覽、測驗、下載和完整實戰程式則由 Docusaurus 提供。', '',
  '全程共 ' + course.length + ' 部分、' + docs.size + ' 篇。' + kept + ' 篇沿用 ID，' +
    (docs.size-kept) + ' 篇使用新 ID。按內容來源區分，' + (docs.size-split.length-missing.length) +
    ' 篇承接舊文的主要課題，' + split.length + ' 篇由舊文拆分或延伸，另有 ' +
    missing.length + ' 篇補足缺口。詳見[逐篇遷移](migration.md)及[圖表對照](diagrams.md)。', '',
  '| 階段 | 部分與入口 | 篇數 | 先修 | 完成後可展示 |',
  '| --- | --- | ---: | --- | --- |',
  ...course.map(({stage, name, prereq, outcome, docs}, n) =>
    '| ' + stage + ' | ' + link(docs[0], pad(n) + ' ' + name) + ' | ' + docs.length + ' | ' + prereq + ' | ' + outcome + ' |'),
  '', '## 專題路線', '',
  '- **Knowledge Retrieval Track**　由 01 進入 03，核對 06 的權限與評估、07 的檢索層，再完成 Case 0、1。',
  '- **Tool Integration Track**　由 01、02 進入 04，接上 05 至 07 的批准、復原及工具邊界，再完成 Case 2、3。',
  '- **匯合**　RAG 與 MCP 可獨立採用。先看' + link(course[8].docs[0], '混合型 CMS AI Agent 架構導讀') + '，Case 4 再將兩條路線整合到同一入口。參閱[學習路線圖](../docs/overview/learning-roadmap.mdx)。',
  '', '## 補足原有缺口的文章', '',
  ...missing.map(id => '- ' + short(id)), '',
  '## 主線與文章來源', '',
  '每篇只有一個主線位置。保留原址與承接舊文兩類都可在遷移表的「主篇」找到。拆分或延伸的文章列於「其他去向」。新增課題沒有直接對應的舊文。原址保留的文章也已更新內容。', '',
];
for (const [n, part] of course.entries()) {
  catalog.push('### ' + pad(n) + '　' + part.name + ' · ' + part.en, '', part.goal, '',
    '| 次序 | 側欄分組 | 文章 | 來源 |', '| --- | --- | --- | --- |');
  for (const [i, id] of part.docs.entries()) {
    const group = part.groups.findLast(g => g.start <= i)?.name || '—';
    const origin = originals.has(id) ? '保留原址' : missing.includes(id) ? '新增課題' :
      split.includes(id) ? '拆分或延伸' : '承接舊文';
    catalog.push('| ' + docs.get(id).number + ' | ' + group + ' | ' + link(id) + ' | ' + origin + ' |');
  }
  catalog.push('');
}
emit('catalog', catalog);

const sections = [
  ['Introduction', 'introduction/', '合併開場、重寫學習順序與兩條獨立專題。'],
  ['AI Agent Fundamentals', 'fundamentals/', '將全局定義前移，拆開模型請求、合約與工具迴圈。'],
  ['System Architecture', 'architecture/', '07 教通用邏輯角色、介面與部署。08 架構導讀串起 CMS 前後端、意圖分流、RAG 和 MCP。'],
  ['Technology Stack', 'technology/', '技術比較放在實戰之後，SDK 操作移入練習。'],
  ['RAG Development', 'rag/', '拆開索引、線上檢索、生成與評估，保留互動問答。'],
  ['MCP Development', 'mcp/', '先學整合選擇，再分角色、協議、傳輸和可執行實驗。'],
  ['Agent Workflow', 'workflow/', '分開規劃、狀態、人工批准和批量執行，移入後段案例。'],
  ['Security & Testing', 'security/|testing/', '分成安全、可靠性、測試及可觀察性。'],
  ['Implementation Roadmap', 'roadmap/', '用新路線取代舊六階段，分配至五個案例及工程驗收。'],
  ['Glossary & References', 'glossary/|faq/|references/', '擴充術語、來源、論文、疑難排解及決策工具。'],
].map(([name, prefixes, note]) => {
  const rows = changes.filter(row => prefixes.split('|').some(prefix => row.fromId.startsWith(prefix)));
  const parts = [...new Set(rows.map(row => docs.get(row.to).part))].sort().join('、');
  return {name, rows, note, parts};
});
assert.deepEqual(sections.flatMap(s => s.rows), changes);
const migration = [
  '# 舊文章與新課程的逐篇對照', '',
  '本表從[重構前盤點](audit.md)和 [migration.json](migration.json) 產生，按原側欄順序列出全部 ' +
    changes.length + ' 篇文章。舊文標題和路徑僅用於追溯，閱讀及搜尋共用[一套新課程](catalog.md)。', '',
  '## 原有分類的去向', '',
  '| 原分類 | 原篇數 | 主要去向 | 處理原則 |', '| --- | ---: | --- | --- |',
  ...sections.map(s => '| ' + s.name + ' | ' + s.rows.length + ' | ' + s.parts + ' | ' + s.note + ' |'),
  '', '## 如何讀取對照', '',
  '- 主篇是舊書籤及已讀紀錄的落點。' + kept + ' 篇保留原址，' + (changes.length-kept) +
    ' 篇透過 Docusaurus 轉址。舊的段落標題若已重寫，請用新文章目錄定位。',
  '- 其他去向列出拆分、合併或遷出實戰後可接續閱讀的文章。每個名稱均連結到目前的檔案。',
  '- 處理方式可重疊。' + ['保留','移動','拆分','合併','重寫','擴充'].map(a =>
    a + ' ' + changes.filter(m => m.action.includes(a)).length + ' 篇').join('、') + '。移動標籤指編排動作，轉址數以 ID 是否改變計。', '',
];
for (const {name, rows} of sections) {
  migration.push('## ' + name, '', '| 舊 ID 及標題 | 處理 | 主篇 | 其他去向 | 取捨 |', '| --- | --- | --- | --- | --- |');
  for (const {fromId, to, action, related, note} of rows) {
    migration.push('| `' + fromId + '`<br/>' + originals.get(fromId) + ' | ' + action + ' | ' + short(to) +
      ' | ' + (related.map(short).join('、') || '—') + ' | ' + note + ' |');
  }
  migration.push('');
}
emit('migration', migration);
console.log('課程目錄及遷移表已對照 ' + changes.length + ' 篇原文和 ' + docs.size + ' 篇現行文章。');
