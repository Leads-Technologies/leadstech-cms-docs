import React from 'react';
import Link from '@docusaurus/Link';
import Reference,{Facts,type Dataset} from './Reference';
import {http,graphql as fields} from '../contracts';
import resources from '../../data/resources.json';

function nextRoute(route:string){
  return 'apps/cms/src/app/(payload)'+route.replace(/:(\w+)/g,'[$1]')+'/route.ts';
}
function tools(value:string,proposed=false){
  return value!=='—' && value.split('、').map(name=><Link key={name} to={'/docs/ai/'+(proposed?'proposals':'tools')+'?q='+encodeURIComponent(name)}>{name} </Link>);
}
const conditions:Record<string,string>={
  'entry-layouts':'寫入取決於 packageInstall 上下文，一般請求不能直接改動。',
  'commerce-promotions':'先確認示範站啟用，再檢查 commerce。刪除固定拒絕。',
  'media':'建立還須通過資料夾 edit。僅有 viewer 且沒有額外權限會在寫入前被拒絕。移動要求兩端 publish。',
  'content-definitions':'另查站點、發佈狀態和可管理的資料夾。',
  'model-definition-folders':'另查管理員、上級資料夾、可編輯網站及發佈權。',
  'payload-jobs-stats':'讀取要核對登入集合及管理員設定。更新限平台管理員。',
  'form-submissions':'建立可匿名。讀取要求平台 admin 或 reviewer，只有網站 reviewer 不足。',
  'pages':'版本歷史另查 readVersions。讀公開版與查看未發佈版本是兩個動作。',
};
const label=(state:string,purpose:string)=>purpose.startsWith(state)?purpose:state+' · '+purpose;
const datasets:Dataset[]=[
  {id:'http',label:'HTTP',hint:'每列是一個方法與路徑組合。展開查閱來源、適用條件和相關工具。通用路徑仍受版本設定與存取規則限制。',
    rows:http.map(h=>({
      name:h.path,tag:h.method,state:h.state,disabled:h.disabled,
      description:label(h.state,h.purpose),group:h.group,search:[h.scope,h.source,h.condition,h.note,h.mcp,h.proposed].join(' '),
      render:()=><Facts values={{
        '判讀':h.condition,'來源':h.sourceFile && <code>apps/cms/src/{h.sourceFile}</code>,
        '操作說明':h.article && <Link to={'/docs/'+h.article}>檢查前置條件與結果</Link>,
        '範圍':h.source+' · '+h.group+(h.group===h.scope?'':' · '+h.scope),
        '注意':h.note!==h.condition && h.note,'已提供 MCP':tools(h.mcp),'建議工具':tools(h.proposed,true),
        '合約':h.restLine && <code>docs/api/REST.md:{h.restLine}</code>,
        '路由':h.nextLine && <code>{nextRoute(h.path)}:{h.nextLine}</code>,
      }}/>,
    }))},
  {id:'graphql',label:'GraphQL',hint:'根欄位保留原本的大小寫。展開查看引數與回傳型別。驚嘆號表示不可為空值。',
    rows:fields.map(g=>({
      name:g.field,tag:g.operation,state:g.state,description:label(g.state,g.purpose)+' · '+g.type,
      group:g.purpose.split(' · ').at(-1)!,search:g.args+' '+g.condition,
      render:()=><Facts values={{
        '判讀':g.condition,'來源':g.sourceFile && <code>apps/cms/src/{g.sourceFile}</code>,
        '操作說明':g.article && <Link to={'/docs/'+g.article}>查看判定依據</Link>,'入口':<code>POST /api/graphql</code>,'引數':<code>{g.args}</code>,'回傳型別':<code>{g.type}</code>,
        '合約':<code>docs/api/schema.graphql:{g.line}</code>,
      }}/>,
    }))},
  {id:'resources',label:'資源及權限',hint:'「*」表示有限制條件，「?」表示產生器未能判定。權限屬靜態快照，實際請求須另核對網站、資料夾、欄位及流程。',
    rows:resources.map(r=>({
      name:r.slug,tag:r.kind,description:r.name+' · '+r.group+' · '+r.flag,group:r.group,search:r.mcp,
      render:()=><Facts values={{
        '附加條件':conditions[r.slug],'匿名':r.anonymous,'Viewer':r.viewer,'Editor':r.editor,'Reviewer':r.reviewer,'Admin':r.admin,
        '欄位':<Link to={'/docs/content/dictionary?resource='+r.slug}>型別與關係</Link>,
        'MCP':r.mcp,'合約':<code>docs/api/REST.md:{r.line}</code>,
        '規則':<Link to="/docs/operations/permissions">操作與權限反例</Link>,
        '操作':<Link to={'/docs/api/explorer?kind=http&q=/api/'+(r.kind==='Global'?'globals/':'')+r.slug}>查看 HTTP 路徑</Link>,
      }}/>,
    }))},
];
export default function ApiExplorer(){return <Reference datasets={datasets}/>}
