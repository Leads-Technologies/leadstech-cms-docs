import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {http,graphql} from '../../src/contracts.ts';
import registration from '../../data/registration.json';
import resources from '../../data/resources.json';
import rules from '../../data/fieldRules.json';
import tools from '../../data/mcp.json';

const article=(id:string)=>readFileSync('docs/'+id+'.mdx','utf8');
const operation=(key:string)=>{
  const found=http.find(h=>h.method+' '+h.path===key);
  assert.ok(found,key);
  return found;
};
test('Runtime registrations include the three custom operations, with callable state separate from registration',()=>{
  assert.equal(registration.registrations,1105);
  assert.equal(http.length,1122);
  assert.equal(new Set(http.map(h=>h.path)).size,685);
  for(const [key,meaning,guard] of [
    ['GET /api/payload-folders/:id/permissions','讀取資料夾有效權限','資料夾讀權'],
    ['PATCH /api/payload-folders/:id/permissions','修改資料夾或直接權限','管理權'],
    ['POST /api/globals/workflow-settings/test-email','寄送工作流程測試信','平台管理員'],
  ]){
    const op=operation(key);
    assert.equal(op.purpose,meaning);
    assert.ok(op.condition.includes(guard));
    assert.equal(op.article,'api/custom');
  }
  const known=new Set(resources.filter(r=>r.kind==='Collection').map(r=>r.slug));
  const versions=http.filter(h=>known.has(h.path.split('/')[2]) && /^\/api\/[^/]+\/versions(?:\/:id)?$/.test(h.path));
  assert.equal(versions.length,177);
  assert.equal(versions.filter(r=>r.state==='版本未啟用').length,141);
  assert.deepEqual([...new Set(http.filter(h=>h.state==='封閉直接 CRUD').map(h=>h.path.split('/')[2]))].sort(),
    ['approval-requests','code-packages','editor-comments','integration-keys','package-versions','page-version-labels']);
  assert.equal(operation('POST /api/pages/:id/review').purpose,'依工作流程更改審核狀態');
  assert.equal(operation('GET /api/ai-models/missing-alt').purpose,'統計缺少替代文字的可見圖片');
  assert.equal(operation('POST /api/media').purpose,'上傳媒體檔案');
  assert.match(operation('POST /api/media').note,/file.*_payload/);
  assert.equal(http.filter(r=>r.state==='跨域預檢'&&r.method==='OPTIONS').length,4);
});
test('GraphQL read operation and regenerated SDL drift are explicit',()=>{
  const page=graphql.find(g=>g.operation==='Query'&&g.field==='Page');
  assert.equal(page?.purpose,'讀取');
  assert.equal(page?.type,'Page');
  assert.match(page?.args||'',/^id: Int!, draft: Boolean/);
  assert.deepEqual(registration.schema.difference.map(x=>x.key),[
    'ContentDefinition_site_operator.exists','Tag_title_operator.exists','versionsContentDefinition_version__site_operator.exists',
  ]);
  assert.ok(registration.schema.difference.every(x=>x.committed===null && x.reconstructed==='exists: Boolean'));
});
test('MCP names, switches, lock defaults, parameter meanings and observed results agree',()=>{
  assert.equal(tools.flatMap(t=>t.parameters).length,365);
  const find=tools.find(t=>t.name==='findPages');
  assert.equal(find?.permission,'pages.find');
  assert.match(find?.evidence||'',/Codex.*已發佈繁中頁面/);
  assert.match(find?.parameters.find(p=>p.name==='id')?.description||'',/單一文件識別碼/);
  assert.ok(tools.filter(t=>t.name.startsWith('update')).every(t=>t.parameters.find(p=>p.name==='overrideLock')?.fallback==='true'));
  assert.match(article('ai/mcp'),/enabled_tools = \["findPages"\]/);
  assert.match(article('ai/mcp'),/Error: Invalid JSON in where clause/);
  const call=JSON.parse(article('ai/mcp').match(/^```json\n([\s\S]*?)\n```/m)![1]).params;
  assert.equal(call.name,'findPages');
  assert.equal(call.arguments.draft,false);
  assert.equal(call.arguments.select._status,true);
  assert.deepEqual(JSON.parse(call.arguments.where).and,[{site:{equals:10}},{root:{equals:20}},{language:{equals:'zh-Hant'}},{_status:{equals:'published'}}]);
});
test('ER diagram agrees with site layout uniqueness and the optional site of a shared section',()=>{
  const layout=rules['site-layouts'].find(f=>f.name==='site');
  assert.ok(layout?.required && layout.unique && layout.to==='sites');
  const site=rules['studio-sections'].find(f=>f.name==='site');
  assert.ok(site && site.to==='sites' && !site.required);
  const er=article('content/model');
  for(const edge of ['SITE ||--o{ SITE_ROOT','SITE ||--o| SITE_LAYOUT','SITE o|--o{ STUDIO_SECTION','TEMPLATE o|--o{ ENTRY']){
    assert.ok(er.includes('  '+edge+' :'),edge);
  }
});
test('High-impact diagrams retain the critical decision branches',()=>{
  const move=article('content/sites');
  assert.match(move,/reviewKey ← review\.reviewKey/);
  assert.match(move,/expectedRequiresApproval ← review\.requiresApproval/);
  const decision=article('editing/approval');
  assert.match(decision,/\|delegate\|.*pending/);
  assert.match(decision,/\|reject\|.*rejected/);
  assert.match(decision,/\|approve\|.*尚有下一級/);
  assert.match(article('ai/translation'),/逐段再呼叫/);
  assert.match(article('commerce/orders'),/\["refundFailed"\].*獲准重新申請/);
  assert.match(article('api/delivery'),/layout\.published.*沒有找到會派送/);
});

test('Fixed denials, conditional duplication and inactive templates are separate',()=>{
  for(const [dataset,n,dup] of [[http,53,7],[graphql,25,5]] as const) {
    const denied=dataset.filter(row=>row.state==='固定拒絕');
    assert.equal(denied.length,n);
    for(const row of denied){
      assert.match(row.purpose,/^固定拒絕/);
      assert.match(row.condition,/平台管理員/);
      assert.ok(row.sourceFile);
    }
    assert.equal(dataset.filter(row=>row.state==='複製受限').length,dup);
  }
  assert.equal(http.filter(h=>h.disabled).length,186);
  assert.equal(http.filter(h=>h.state==='版本未啟用').length,185);
  assert.ok(!operation('GET /api/media/:id/versions').disabled);
  const pref=(verb:string,path:string)=>operation(verb+' /api/payload-preferences/'+path);
  const access=pref('POST','access/:id?');
  assert.equal(access.state,'省略 ID 會寫入');
  assert.match(access.condition,/POST \/:key.*帶 ID 才到權限處理器/);
  for(const leaf of ['count','versions',':id',':key']) assert.equal(pref('GET',leaf).state,'依偏好鍵讀取');
  for(const leaf of [':id',':key']) assert.equal(pref('DELETE',leaf).state,'依偏好鍵刪除');
  assert.equal(pref('PATCH',':id').state,'框架內部');
  assert.equal(pref('GET','versions/:id').state,'版本未啟用');
});
test('High-impact guidance distinguishes an operation result from its remaining side effects',()=>{
  const deletion=article('content/sites');
  assert.match(deletion,/尚有頁面.*200.*blockers.pages.*409/);
  assert.match(deletion,/只有需保留的站點版面.*false.*siteLayouts.*200.*archived/);
  assert.match(deletion,/只有文章版面.*articleLayouts.*200.*archived/);
  assert.match(deletion,/提交、檔案警告、主機警告/);
  const entry=article('content/entries');
  assert.match(entry,/propertiesOnly: true.*replaceEntryValues: true/);
  assert.match(entry,/只傳 caption.*200.*subtitle 消失/);
  assert.match(entry,/正文另有待發佈差異.*409.*公開版不變/);
  assert.equal(operation('POST /api/content-entries/:id/editor-save').state,'完整值取代');
  for (const path of ['describe-image','fill-alt']) {
    assert.equal(operation('POST /api/ai-models/'+path).state,'模型輸入含標籤');
  }
  assert.match(article('ai/assistant'),/按文字去重，再取前 100 個/);
  const issues=article('operations/known-issues');
  assert.match(issues,/K01.*其他站角色可讀取/);
  assert.match(issues,/KC01.*舊片段/);
  assert.match(issues,/KC02.*4 次均覆蓋/);
  assert.match(issues,/試點僅限隔離環境.*findPages.*關閉.*searchContent/);
  assert.equal(tools.filter(t=>t.boundaryResult.includes('isError=true')).length,22);
  assert.match(tools.find(t=>t.name==='listSitePackages')?.boundaryResult||'',/仍回目錄/);
});
