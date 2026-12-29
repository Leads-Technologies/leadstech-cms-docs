import React from 'react';
import Link from '@docusaurus/Link';
import Reference,{Facts,type Dataset} from './Reference';
import http from '../../data/http.json';
import fields from '../../data/graphql.json';
import resources from '../../data/resources.json';

function nextRoute(route:string){
  return 'apps/cms/src/app/(payload)'+route.replace(/:(\w+)/g,'[$1]')+'/route.ts';
}
function tools(value:string,proposed=false){
  return value!=='—' && value.split('、').map(name=><Link key={name} to={'/docs/ai/'+(proposed?'proposals':'tools')+'?q='+encodeURIComponent(name)}>{name} </Link>);
}
const datasets:Dataset[]=[
  {id:'http',label:'HTTP',hint:'每列是一個方法與路徑組合。展開查閱來源、適用條件和相關工具。通用路徑仍受版本設定與存取規則限制。',
    rows:http.map(h=>({
      name:h.path,tag:h.method,description:h.purpose,group:h.group,search:[h.scope,h.source,h.note,h.mcp,h.proposed].join(' '),
      render:()=><Facts values={{
        '範圍':h.group+' · '+h.scope,
        '注意':h.note,'已提供 MCP':tools(h.mcp),'建議工具':tools(h.proposed,true),
        '合約':h.restLine && <code>docs/api/REST.md:{h.restLine}</code>,
        '路由':h.nextLine && <code>{nextRoute(h.path)}:{h.nextLine}</code>,
      }}/>,
    }))},
  {id:'graphql',label:'GraphQL',hint:'根欄位保留原本的大小寫。展開查看引數與回傳型別。驚嘆號表示不可為空值。',
    rows:fields.map(g=>({
      name:g.field,tag:g.operation,description:g.purpose+' · '+g.type,group:g.purpose,search:g.args,
      render:()=><Facts values={{
        '入口':<code>POST /api/graphql</code>,'引數':<code>{g.args}</code>,'回傳型別':<code>{g.type}</code>,
        '合約':<code>docs/api/schema.graphql:{g.line}</code>,
      }}/>,
    }))},
  {id:'resources',label:'資源及權限',hint:'「*」表示有限制條件，「?」表示產生器未能判定。權限屬靜態快照，實際請求須另核對網站、資料夾、欄位及流程。',
    rows:resources.map(r=>({
      name:r.slug,tag:r.kind,description:r.name+' · '+r.group+' · '+r.flag,group:r.group,search:r.mcp,
      render:()=><Facts values={{
        '匿名':r.anonymous,'Viewer':r.viewer,'Editor':r.editor,'Reviewer':r.reviewer,'Admin':r.admin,
        '欄位':<Link to={'/docs/content/dictionary?resource='+r.slug}>型別與關係</Link>,
        'MCP':r.mcp,'合約':<code>docs/api/REST.md:{r.line}</code>,
        '操作':<Link to={'/docs/api/explorer?kind=http&q=/api/'+(r.kind==='Global'?'globals/':'')+r.slug}>查看 HTTP 路徑</Link>,
      }}/>,
    }))},
];
export default function ApiExplorer(){return <Reference datasets={datasets}/>}
