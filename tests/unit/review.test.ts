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

test('Direct site deletion and page helper responses retain distinct contracts',()=>{
  for(const row of [
    ...['/api/sites','/api/sites/:id'].map(path=>http.find(r=>r.method==='DELETE'&&r.path===path)),
    graphql.find(r=>r.field==='deleteSite'),
  ]){
    assert.match(row?.condition??'',/平台管理員.*beforeDelete.*K01.*暫停.*不能代替/)
    assert.doesNotMatch(row?.condition??'',/RC02|9018e8ae|403/)
  }
  assert.match(http.find(r=>r.path==='/api/sites/:id/remove')?.condition??'',/RC02.*9018e8ae.*403/)
  const reads=http.filter(r=>r.method==='GET'&&r.path.startsWith('/api/pages/'))
  for(const [suffix,term] of [['count','totalDocs'],['site-tree','languages'],['live-copy/overview','ownPages'],
    [':id/pending-shared-blocks','hidden'],[':id/editor-comments','target'],[':id/timeline','filter'],[':id/compare','left']]){
    const text=reads.find(r=>r.path==='/api/pages/'+suffix)?.condition??''
    assert.ok(text.includes(term),suffix)
    assert.doesNotMatch(text,/逐筆核對 _status/)
  }
  for(const path of ['/api/pages','/api/pages/:id']){
    assert.match(http.find(r=>r.method==='GET'&&r.path===path)?.condition??'',/draft=false.*_status/)
  }
  assert.equal(tools.filter(t=>/試點.*主機關閉.*Core 仍提供/.test(t.review)).length,9)
  assert.match(read('ai/validation'),/Core 仍註冊.*9 個寫入工具.*試點須關閉這 9 項.*欠逐次版本前後對照/)
  assert.match(read('ai/mcp'),/試點須停用全部寫入/)
  assert.match(read('ai/gateway'),/AI 開關.*allowedRoles.*停用任務.*供應商不可用時會拒絕.*paidRoles.*個人月度次數/)
  assert.match(steps('ai/gateway'),/一般角色.*模型和供應商可用.*付費資格/s)
})

test('Delivery search is scoped to entries and the site shape is distinct from page lists',()=>{
  const note=(part:string)=>http.find(r=>r.method==='GET'&&r.path==='/api/delivery/v1/'+part)?.condition??''
  assert.match(note('entries'),/q 字串.*非空.*已發佈.*有效預覽.*無匹配.*省略 preview/)
  assert.match(note('pages'),/不處理 q.*page\.status.*docs\[\]\.status/)
  assert.match(note('site'),/body\.site\.id.*頂層 body\.layouts.*body\.roots.*沒有 preview/)
  assert.match(read('api/delivery'),/全空白.*非空.*未命中.*preview/)
})

test('The repair list preserves issue ownership, priorities, scope and findability',()=>{
  const id='operations/known-issues'
  const md=read(id)
  const article=indexArticle(id,'維運',md)
  const index=prepareSearch([article])
  for(const query of ['Core 修復清單','修復清單','Core 問題清單','Core 待修項目']){
    const found=search(index,query)[0]
    assert.equal(decodeURIComponent(found.path),article.path+'#core-修復清單')
  }
  const table=md.split('\n## Core 修復清單\n')[1].split('\n## ')[0]
  const references=md.split('## 原始碼索引')[1].split('\n')
  for(const [,file] of table.matchAll(/\x60([\w./-]+\.(?:tsx?|md|graphql)|\.env\.example)\x60/g)){
    const path=/^(apps\/|docs\/|\.env\.)/.test(file)?file:(file.endsWith('.int.spec.ts')?'apps/cms/tests/int/':'apps/cms/src/')+file
    assert.ok(references.includes('- \x60'+path+'\x60'),path+' should have an indexed Core source')
  }
  const sets=table.split(/^### /m).slice(1)
  const groups=sets.slice(0,4).map(block=>[...block.matchAll(/^\| ([A-Z]+-?[A-Z]*\d+) \|/gm)].map(m=>m[1]).sort())
  assert.deepEqual(groups,[
    ['K01','KC01','KC02','RC01','RC02'],['A15','API-N01','K03','KC03','KC04','MN04','RC03'],
    ['AT05','K02','K04','MCQ01'],['M21']
  ])
  assert.deepEqual(sets.slice(0,4).map(s=>s.slice(0,2)),['P1','P2','P2','P3'])
  assert.equal(sets[4].match(/^- \*\*/gm)?.length,4)
  assert.match(sets[4],/created: 1.*淨增為零/)
  assert.match(sets[4],/websiteZipRequest.*overwritten.*欄位不變/)
  assert.match(sets[4],/外層交易.*未實測外部清理/)
  assert.match(sets[4],/Code Host.*先處理目錄及舊容器.*後驗 token/)
  assert.match(sets[5],/不計入上表/)
})

test('An exact diagram label keeps the section, including reused labels and legacy line breaks',()=>{
  const article={
    id:'guide',path:'/docs/guide',category:'Demo',label:'Demo',title:'Demo',
    sections:[
      {heading:'安裝',text:'先查格式、期限與並行安裝',anchor:'first'},
      {heading:'案例',text:'備註',anchor:'second',diagram:{title:'整站 ZIP',summary:'目前規格'},diagramTerms:['先查格式、期限與並行安 裝','是','A · B']},
      {heading:'交付',text:'附註',anchor:'third',diagram:{title:'回復',summary:'回讀步驟'},diagramTerms:['是']},
    ],
  }
  const index=prepareSearch([article])
  for(const query of ['先查格式、期限與並行安  裝','a · b','整站 zip']){
    const results=search(index,query)
    assert.equal(results[0].path,'/docs/guide#second')
    assert.equal(results[0].title,'整站 ZIP')
    assert.doesNotMatch(results[0].snippet,/安 裝/)
  }
  const shared=search(index,'是')
  assert.deepEqual(shared.map(r=>r.path),['/docs/guide#second','/docs/guide#third'])
  assert.equal(new Set(shared.map(r=>r.id)).size,2)
})
