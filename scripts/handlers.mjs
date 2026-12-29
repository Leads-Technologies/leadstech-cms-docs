import assert from 'node:assert/strict'
import {readdirSync, readFileSync} from 'node:fs'
import {join} from 'node:path'

export function namedHandlers(core) {
  const file=name=>readFileSync(join(core,name),'utf8').replace(/\r\n/g,'\n')
  const routeRows=new Map()
  const routes = 'apps/cms/src/app/(payload)/api/';
  for (const path of readdirSync(join(core,routes),{recursive:true})) {
    if (!path.endsWith('/route.ts') || path.includes('[...slug]')) continue;
    const url = '/api/' + path.slice(0,-9).replace(/\[([^\]]+)\]/g, ':$1');
    for (const [i, line] of file(routes+path).split('\n').entries()) {
      const method = line.match(/^export (?:const |(?:async )?function )(POST|PUT|PATCH|OPTIONS|GET|DELETE|HEAD)\b/);
      if (!method) continue;
      const key = method[1]+' '+url;
      assert.ok(!routeRows.get(key)?.nextLine, key);
      routeRows.set(key,{file:routes+path,nextLine:i+1});
    }
  }
  return routeRows
}
