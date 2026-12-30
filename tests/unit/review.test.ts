import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {transcribe} from '../../plugins/transcript.ts';
import {indexArticle} from '../../plugins/localSearch.ts';
import {prepareSearch,search} from '../../src/search.ts';
import {graphql,http} from '../../src/contracts.ts';
import tools from '../../data/mcp.json';

const read=(name:string)=>readFileSync('docs/'+name+'.mdx','utf8');
function steps(id:string) {
  return transcribe(read(id).split('```mermaid\n')[1].split('\n```')[0]).steps.join('\n');
}
test('Transcripts include the start and end of each group and both note participants',()=>{
  assert.match(steps('architecture/overview'),/子圖開始〕CMS 實例.*Payload.*子圖結束〕CMS 實例.*PostgreSQL/s);
  assert.match(steps('commerce/orders'),/子圖開始〕履約狀態.*unfulfilled.*shipped.*cancelled.*子圖結束〕履約狀態/s);
  assert.match(steps('content/forms'),/備註（快照建置 至 瀏覽器 Form）.*建置中止/);
  assert.throws(()=>transcribe('flowchart TD\nsubgraph Caps\nX --> Y'));
  assert.throws(()=>transcribe('flowchart TD\nX --> Y\nend'));
  assert.throws(()=>transcribe('sequenceDiagram\nNote unsupported: note'));
});

test('Troubleshooting aliases route to the right section, not just an article title',()=>{
  const index=prepareSearch(['operations/database','operations/known-issues'].map(id=>indexArticle(id,'維運',read(id))));
  for(const [query,section] of [['資料庫遷移','結構變更的順序'],['版本衝突','文件鎖不能防止舊版本覆寫'],
    ['如何判斷舊草稿是否被更新？','文件鎖不能防止舊版本覆寫'],['跨站歷史','內容模型的歷史讀權']]){
    assert.ok(decodeURIComponent(search(index,query)[0].path).includes(section),query);
  }
});
test('The API index shows version limits, failure side effects and the publication checks',()=>{
  for(const key of ['/api/content-definitions/versions','/api/content-definitions/versions/:id']){
    const row=http.find(r=>r.method==='GET'&&r.path===key);
    assert.match(row?.condition||'',/RC01.*跨站/);
  }
  for(const field of ['versionContentDefinition','versionsContentDefinitions']){
    assert.match(graphql.find(r=>r.field===field)?.condition||'',/RC01.*GraphQL.*待/);
  }
  for(const field of ['Page','Pages'])assert.match(graphql.find(r=>r.field===field)?.condition||'',/_status.*核准/);
  for(const path of ['initiate','confirm-order']){
    assert.match(http.find(r=>r.method==='POST'&&r.path==='/api/payments/stripe/'+path)?.condition||'',/415.*400.*新增顧客/);
  }
  assert.match(http.find(r=>r.method==='POST'&&r.path==='/api/media')?.condition||'',/tagTree.*留下檔案/);
  assert.equal(tools.filter(t=>t.review.includes('KC02')).length,9);
  assert.match(tools.find(t=>t.name==='listSitePackages')?.review||'',/viewer.*工具錯誤/);
  assert.equal(tools.filter(t=>t.review.trim()&&t.evidence&&t.boundaryResult).length,23);
});
