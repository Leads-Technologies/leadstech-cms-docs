import React, {useState} from 'react';
import {ArrowRight, ChevronLeft, ChevronRight, Route} from 'lucide-react';
import traces from '../../examples/cms-ai-agent/fixtures/architecture.json';
import s from './CmsTrace.module.css';

type Frame = (typeof traces)[number]['frames'][number];
const scenarioNames: Record<string, string> = {
  read:'文件問答', single:'建立一頁', bulk:'建立十頁', mixed:'混合要求',
  cancel:'取消任務', lost:'回執遺失', conflict:'同名衝突',
};
const messages = 'POST /agent/messages';
const task = '/agent/tasks/{taskId}';
const actions: Record<string, [string, string]> = {
  ask:['送出訊息', messages], reply:['補充內文', messages], file:['附加 Excel', messages],
  approve:['批准', 'POST '+task+'/decision'], cancel:['取消', 'POST '+task+'/decision'],
  read:['讀取結果', 'GET '+task], reconcile:['核對原操作', 'POST '+task+'/reconcile'],
};
const metrics = [
  ['discoveries','清單驗證通過'], ['tools','MCP 工具呼叫'],
  ['requests','CMS 建頁請求'], ['commits','草稿提交'],
] as const;

// Paths explain the code behind each observed snapshot. A polling GET only
// reads the task. The worker started by the previous decision does the write.
function explain(f: Frame, repeat: boolean): [string[], string] {
  const router = ['Intent Classification', 'Router'];
  if (f.step==='reconcile') return [
    ['Workflow','CMS 操作簿','更新任務'],
    '服務按原操作鍵找到遺失的回執。比對上一步，成功筆數增加，四個累計值都不變。',
  ];
  if (f.step==='read') return [
    ['MCP Client','MCP Server','CMS Backend','任務結果'],
    f.status==='needs_reconciliation'
      ? '第 9 行已提交，但後端沒有回傳成功回執。十筆寫入只收到九份成功證明，餘下一筆先核對。'
      : f.status==='failed'
        ? '第二份預覽有新的操作鍵。CMS Backend 按租戶、站點、語言和標題拒絕同名建頁，兩次請求只提交一頁。'
        : '工作程序驗證一次工具清單，再逐行呼叫 create_page。CMS 的回執經 MCP 回到服務，前端只讀取整理後的任務結果。',
  ];
  switch (f.status) {
    case 'answered': return [[...router,'RAG','文件索引'],
      '服務檢查閱讀權限，從手冊比對原文和來源。沒有建立任務，建頁工具也沒有啟動。'];
    case 'stopped': return [['意圖檢查','請使用者澄清'],
      '同一句同時要求解說和寫入。先請編輯者拆開兩個目標，避免把提問當成批准。'];
    case 'needs_input': return [[...router,'Conversation'],
      '已知標題和語言，還欠內文。服務發出一次性的 questionId，讓下一則訊息只補這一份草稿。'];
    case 'needs_file': return [[...router,'等待附件'],
      '十頁是數量。服務要求使用者連同附件重新送出完整指令，避免把數字當標題或擅自補出十篇內容。'];
    case 'awaiting_approval': return [[
      ...(f.step==='reply'?['Conversation']:router),
      ...(f.step==='file'?['Excel 解析']:[]),'驗證','Task Store',
    ], f.step==='reply'?'以 replyTo 補上「Content: Meet our team.」，沿用同一身份重新驗證，回傳完整預覽。':
      repeat?'再次送出相同指令會建立另一個待批任務。之前的批准只適用於第一個任務。':
        '服務核對資料和語言權限，固定'+('count' in f?' '+f.count+' 筆':'這批')+'草稿的預覽及版本。此時尚未啟動 MCP Server。'];
    case 'cancelled': return [['Workflow','取消任務'],
      '服務核對任務、版本和身份後記錄取消。沒有派送工作，也沒有 CMS 請求。'];
    case 'running': return [['批准檢查','啟動背景工作'],
      'HTTP 202 表示已受理。背景工作和回應可以同時進行，這一格不取樣計數。下一步讀取原任務。'];
    default: throw Error('未定義的工作坊狀態 '+f.status);
  }
}

export default function CmsTrace() {
  const [selected,setSelected]=useState(0);
  const [position,setPosition]=useState(0);
  const {id,message,frames}=traces[selected];
  const frame=frames[position];
  const [nodes,detail]=explain(frame,id==='conflict' && position>0);
  const [label,endpoint]=actions[frame.step];
  const worker=frame.step==='read';
  const path=worker?nodes:['AI Agent Service',...nodes];
  const last=frames.length-1;
  return <section className={s.trace} aria-label="混合型助手請求重播">
    <div className={s.header}><Route size={19} aria-hidden/>工作坊實測重播<span>離線紀錄</span></div>
    <div className={s.scenarios} role="group" aria-label="選擇實測情境">
      {traces.map((trace,i)=><button key={trace.id} type="button" aria-pressed={i===selected}
        onClick={()=>{setSelected(i);setPosition(0);}}>{scenarioNames[trace.id]}</button>)}
    </div>
    <div aria-live="polite" aria-atomic="true">
      <div className={s.input}>{message}</div>
      <div className={s.controls}>
        <button type="button" aria-label="上一步" disabled={!position} onClick={()=>setPosition(position-1)}>
          <ChevronLeft size={17} aria-hidden/></button>
        <strong>{position+1} / {frames.length}　{label}</strong>
        <button type="button" aria-label="下一步" disabled={position===last} onClick={()=>setPosition(position+1)}>
          <ChevronRight size={17} aria-hidden/></button>
      </div>
      <div className={s.http}><code>{endpoint}</code><strong>HTTP {frame.http}</strong></div>
      <div className={s.status}>{frame.intent} / {frame.status}</div>
      <div className={s.path} aria-label={worker?'背景工作經過的元件':'請求經過的元件'}>
        <b>{worker?'上一步啟動的工作':'從前端經 Bridge'}</b>
        {path.map((part,i)=><span key={part}>
          {(!worker||i>0)&&<ArrowRight size={14} aria-hidden/>}{part}
        </span>)}
      </div>
      <p>{detail}</p>
      {'source' in frame&&<p className={s.extra}>來源　{frame.source}</p>}
      {'result' in frame&&frame.result&&<p className={s.extra}>這項任務　成功 {frame.result.succeeded} 筆　失敗 {frame.result.failed} 筆　待核對 {frame.result.unknown} 筆</p>}
      <dl aria-label="本情境累計次數">
        {metrics.map(([key,name])=><div key={key}>
          <dt>{name}</dt><dd>{frame.counters?.[key]??'—'}</dd>
        </div>)}
      </dl>
    </div>
    <div className={s.foot}>
      <span>計數按情境累計，切換情境從零開始。</span>
      {last>0&&<button type="button" onClick={()=>setPosition(position===last?0:last)}>
        {position===last?'回到開頭':'看最終結果'}</button>}
    </div>
    <details className={s.contract}>
      <summary>查看本步請求與回應摘要</summary>
      <div>{endpoint}</div>
      <pre>{!frame.body?'GET 只讀取原任務，沒有請求內容。':
        'file' in frame.body?'multipart/form-data\nmessage = '+frame.body.message+'\nfile = '+frame.body.file:
        JSON.stringify(frame.body,null,2)}</pre>
      <div>HTTP {frame.http}</div>
      <pre>{JSON.stringify({intent:frame.intent,status:frame.status,
        ...('source' in frame?{source:frame.source}:{}),...('result' in frame?frame.result:{})},null,2)}</pre>
      <small>只列出教學所需欄位。識別碼已省略，附件只顯示檔名。</small>
    </details>
  </section>;
}
