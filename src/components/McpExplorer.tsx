import React from 'react';
import Link from '@docusaurus/Link';
import Reference,{Facts,type Dataset} from './Reference';
import tools from '../../data/mcp.json';
import {toolGroup} from '../tools';
import proposals from '../../data/proposals.json';

function routes(input:string){
  return input.split('、').map(r=><div key={r}><Link to={'/docs/api/explorer?kind=http&q='+encodeURIComponent(r)}>{r}</Link></div>);
}
const current:Dataset={
  id:'mcp',label:'工具',hint:'按工具展開輸入欄位、權限及本機測試結果。「選填」沿用外層 schema，實際操作可另有條件。',rows:tools.map(t=>({
    name:t.name,tag:t.category,group:toolGroup(t.permission),description:t.purpose+' · '+t.count+' 個參數',
    search:[t.permission,t.http,t.note,...t.parameters.map(p=>[p.name,p.type,p.rule,p.description].join(' '))].join(' '),
    render:()=><><Facts values={{
      '開關':<code>{t.permission}</code>,'用法':t.inputs,'限制':t.note,'對應操作':routes(t.http),
      '示範前提':t.prerequisite,'歷史示範':t.evidence,'第三輪覆驗':t.review,
      '輸入邊界':t.boundary+'。'+t.boundaryResult,
      '結果核對':t.readback,'試點限制':<Link to="/docs/ai/validation">查看驗收條件與待驗項目</Link>,'實作':<code>apps/cms/src/ai/mcp.ts:{t.line}</code>,
    }}/>
      {t.count>0 && <table tabIndex={0} aria-label={t.name+' 輸入參數'}><thead><tr><th>參數與類型</th><th>要求</th><th>用途與限制</th></tr></thead>
        <tbody>{t.parameters.map(p=><tr key={p.name}>
          <td><code>{p.name}</code><br/>{p.type}</td>
          <td>{p.presence}{p.fallback!=='—'&& <div>預設 <code>{p.fallback}</code></div>}</td>
          <td>{p.description}{p.rule!=='—' && <div>{p.rule}</div>}</td>
        </tr>)}</tbody></table>}</>,
  })),
};
const proposed:Dataset={
  id:'proposal',label:'提案',hint:'這些是設計建議。新增的名稱尚未註冊，擴充項目只描述相對現況的改動。',rows:proposals.map(t=>({
    name:t.name,tag:t.priority,group:t.category,description:t.kind+' · '+t.purpose,search:[t.http,t.input,t.output,t.source].join(' '),
    render:()=><Facts values={{
      '建議輸入':t.input,'預期輸出':t.output,'可重用操作':routes(t.http),
      '實作起點':t.source.split('、').map(s=><div key={s}><code>apps/cms/{s}</code></div>),'驗收':t.acceptance,
    }}/>,
  })),
};
export default function McpExplorer({planned=false}:{planned?:boolean}) {
  return <Reference datasets={[planned?proposed:current]}/>;
}
