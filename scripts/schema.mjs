import ts from 'typescript';
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';

// Read declarations as syntax. Never load the CMS, configuration or data.
export function describeModels(core) {
  const path = join(core,'apps/cms/src/payload-types.ts');
  const src = ts.createSourceFile(path,readFileSync(path,'utf8'),ts.ScriptTarget.Latest,true,ts.ScriptKind.TS);
  assert.equal(src.parseDiagnostics.length,0);
  const declarations = new Map(src.statements.filter(ts.isInterfaceDeclaration).map(i=>[i.name.text,i]));
  const resources = JSON.parse(readFileSync('data/resources.json','utf8'));
  const info = new Map(resources.map(row=>[row.slug,row]));
  const internal = {
    'payload-mcp-api-keys':'MCP 工具授權',
    'payload-kv':'內部鍵值',
    'payload-jobs':'工作佇列',
    'payload-folders':'資料夾',
    'payload-locked-documents':'文件鎖',
    'payload-preferences':'個人偏好',
    'payload-migrations':'結構遷移紀錄',
  };
  const declared = declarations.get('Config');
  const roots = ['collections','globals'].flatMap(group=>
    declared.members.find(member=>member.name.text===group).type.members.map(m=>({
      slug:m.name.text, type:m.type.typeName.text, kind:group==='globals'?'Global':'Collection',
    })));
  const targets = new Map(roots.map(entry=>[entry.type,entry.slug]));
  const line = n=>src.getLineAndCharacterOfPosition(n.getStart(src)).line+1;
  function describe(n) {
    if (ts.isParenthesizedTypeNode(n)) return '(' + describe(n.type) + ')';
    if (ts.isUnionTypeNode(n)) return [...new Set(n.types.map(describe))].join(' | ');
    if (ts.isArrayTypeNode(n)) return describe(n.elementType)+'[]';
    if (ts.isTypeLiteralNode(n)) return 'object';
    if (ts.isLiteralTypeNode(n)) {
      const atom = n.getText(src);
      // Never copy a prose literal or a value resembling a URL or credential.
      return /^'(?:[a-zA-Z0-9_ .:/-]{0,50})'$/.test(atom) && !atom.includes('://')
        ? atom : ts.isStringLiteral(n.literal) ? 'string' : atom;
    }
    if (ts.isTypeReferenceNode(n)) return n.typeName.getText(src);
    if (n.kind >= ts.SyntaxKind.FirstKeyword && n.kind <= ts.SyntaxKind.LastKeyword) return n.getText(src);
    throw new Error('Unhandled syntax '+ts.SyntaxKind[n.kind]+' on line '+line(n));
  }
  return roots.map(({slug,type,kind})=>{
    const decl = declarations.get(type);
    const known = info.get(slug);
    assert.ok(known || internal[slug], 'Classify '+slug+' before publishing');
    const fields = decl.members.filter(ts.isPropertySignature).map(m=>{
      const references = new Set();
      const keys = new Set();
      function visit(n) {
        if (ts.isTypeReferenceNode(n)) {
          const ref=targets.get(n.typeName.getText(src));
          if (ref) references.add(ref);
        }
        ts.forEachChild(n,visit);
      }
      function children(n) {
        if (ts.isParenthesizedTypeNode(n)) children(n.type);
        else if (ts.isArrayTypeNode(n)) children(n.elementType);
        else if (ts.isUnionTypeNode(n)) n.types.forEach(children);
        else if (ts.isTypeLiteralNode(n)) n.members.filter(ts.isPropertySignature).forEach(prop=>keys.add(prop.name.text));
      }
      visit(m.type);
      children(m.type);
      return {field:m.name.text,optional:!!m.questionToken,type:describe(m.type),line:line(m),links:[...references],keys:[...keys]};
    });
    return {slug,type,name:known?.name || internal[slug],group:known?.group || '框架內部',kind,
      internal:!known,line:line(decl),fields};
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const schema = describeModels(resolve(process.argv[2]||'../leadstech-cms-core'));
  writeFileSync('data/models.json','[\n'+schema.map(entry=>JSON.stringify(entry)).join(',\n')+'\n]\n');
  console.log('Exported',schema.length,'model declarations and',schema.flatMap(r=>r.fields).length,'fields');
}
