import {test} from 'node:test';
import assert from 'node:assert/strict';
import {homeTopics} from '../../src/home.ts';
import {toolGroup} from '../../src/tools.ts';
import groups from '../../navigation.json';
import retired from '../../data/retiredSections.json';
import tools from '../../data/mcp.json';

test('All sixteen home shortcuts survive new documents, reordering within groups and topic changes',()=>{
  const expected=new Map([
    ['程式庫','architecture/workspace'],
    ['網域路由','architecture/routing'],
    ['內容模型','content/entries'],
    ['欄位字典','content/dictionary'],
    ['範本政策','editing/templates'],
    ['審批流程','editing/approval'],
    ['API 索引','api/explorer'],
    ['Delivery v1','api/delivery'],
    ['工具參數','ai/tools'],
    ['本機驗證','ai/validation'],
    ['內容套件','extensions/packages'],
    ['Code Host','extensions/code'],
    ['結帳付款','commerce/checkout'],
    ['訂單操作','commerce/orders'],
    ['測試門檻','operations/testing'],
    ['故障排查','operations/diagnostics'],
  ]);
  const assertTopics=(input:typeof groups)=>{
    const actual=homeTopics(input).flatMap(t=>t.links);
    assert.equal(actual.length,16);
    assert.deepEqual(new Map(actual.map(link=>[link.label,link.doc])),expected);
  };
  assertTopics(groups);
  assertTopics(groups.map(g=>({...g,docs:[...g.docs].reverse()})));
  assertTopics(groups.map(g=>({...g,docs:['example/new',...g.docs]})).reverse());
  for (const doc of [...expected.values(),...homeTopics(groups).map(t=>t.start)]) {
    assert.throws(()=>homeTopics(groups.map(g=>({...g,docs:g.docs.filter(id=>id!==doc)}))),/Missing home/);
  }
});
test('The 153 retired articles have a topic reference and the rewritten overview remains live',()=>{
  const ids=new Set(groups.flatMap(g=>g.docs));
  assert.ok(ids.has('architecture/overview'));
  assert.equal(new Set(retired.map(t=>t.section)).size,17);
  assert.equal(retired.reduce((total,t)=>total+t.retired,0),153);
  for(const topic of retired) {
    assert.ok(ids.has(topic.doc),topic.section);
    assert.match(topic.section,/^[a-z-]+$/);
    assert.ok(topic.name.trim() && topic.retired>0);
  }
});
test('MCP groups use switches and stay correct for reversed and interleaved discovery',()=>{
  const custom=['listSitePackages','findPackagePages','exportPagePackage','previewPagePackage','installPagePackageDraft','searchContent'];
  for(const list of [tools,[...tools].reverse(),[...tools].sort((a,b)=>a.name.localeCompare(b.name))]){
    const names=(group:string)=>list.filter(t=>toolGroup(t.permission)===group).map(t=>t.name).sort();
    assert.deepEqual(names('自訂工具'),[...custom].sort());
    assert.deepEqual(names('全域工具'),['findFooter','findHeader']);
    assert.equal(names('集合工具').length,15);
  }
});
