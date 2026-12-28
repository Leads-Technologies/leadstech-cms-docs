import React,{useRef,useState} from 'react';
import Link from '@docusaurus/Link';
import useBaseUrl from '@docusaurus/useBaseUrl';
import {ArrowRight,BookOpen,Check,Paperclip,Send,ShieldCheck,SquareTerminal,X} from 'lucide-react';
import {routeMessage,lessonInputs,workflowFor,type Route} from '../lab/router';
import type {Row} from '../lab/workflow';
import s from './DraftLab.module.css';
import u from './UnifiedInput.module.css';

const groups={knowledge:'知識查詢',action:'執行要求',stop:'安全停止'};
const outcomes={
  answered:'引用手冊回答',insufficient:'沒有足夠依據',ready:'準備預覽',needs_input:'補充欄位',
  needs_file:'需要逐筆資料',not_enabled:'功能未開放',denied:'沒有建頁權限',stopped:'暫停處理',
};
const reasons={
  knowledge:'目標流程為 RAG 查詢。這裏用合成手冊示範，只讀取可見證據。',
  update:'停在能力檢查。更新需要獨立工具和差異預覽，本版未開放更新，不會轉成建頁。',
  create:'先檢查欄位及權限，再要求人工批准。本機工作坊在批准後才啟動 MCP Client。',
  clarify:'意圖不清、資料有衝突或同時有多個目標時，先請使用者澄清。',
  unsupported:'要求超出首版的操作範圍。不能擅自改成另一項操作。',
};
export default function UnifiedInput({onDraft}:{onDraft:(rows:Row[],source:string)=>void}) {
  const [message,setMessage]=useState<string>(lessonInputs[0].message);
  const [file,setFile]=useState<File>();
  const [read,setRead]=useState(true);
  const [create,setCreate]=useState(true);
  const [route,setRoute]=useState<Route>();
  const [pending,setPending]=useState(false);
  const upload=useRef<HTMLInputElement>(null);
  const answer=useRef<HTMLDivElement>(null);
  const book=useBaseUrl('/samples/editor-guide.md');
  const textFile=useBaseUrl('/samples/pages.txt');
  const excelFile=useBaseUrl('/outputs/cms-agent-lab/products.xlsx');
  const [error,setError]=useState('');
  function clear() {setRoute(undefined);setError('');}
  function attach(next?:File) {setFile(next);clear();if(upload.current) upload.current.value='';}
  async function submit(e:React.FormEvent) {
    e.preventDefault();
    if (pending) return;
    clear();setPending(true);
    try {
      const result=await routeMessage(message,file,{canRead:()=>read,canCreate:()=>create});
      setRoute(result);
      requestAnimationFrame(()=>answer.current?.scrollIntoView({block:'nearest'}));
    } catch {setError('暫時無法處理，沒有執行操作。請檢查指令與檔案。');}
    finally {setPending(false);}
  }
  return <>
    <form onSubmit={submit}>
      <div className={u.presets} aria-label="教學範例">
        {lessonInputs.map(item=><button type="button" key={item.label} disabled={pending}
          aria-pressed={message===item.message}
          onClick={()=>{clear();setMessage(item.message);}}>{item.label}</button>)}
      </div>
      <label htmlFor="cms-entry">問題或指令</label>
      <textarea id="cms-entry" rows={2} value={message} maxLength={110000} disabled={pending}
        onChange={e=>{setMessage(e.target.value);clear();}}/>
      <div className={u.controls}>
        <input hidden type="file" ref={upload} accept=".txt,.md,.xlsx" aria-label="加入指令檔案"
          onChange={e=>{if(e.target.files?.[0]) attach(e.target.files[0]);}}/>
        <button type="button" className="action secondary" disabled={pending}
          onClick={()=>upload.current?.click()}><Paperclip size={16}/>附加檔案</button>
        {file && <button type="button" className={u.remove} aria-label={'移除 '+file.name} onClick={()=>attach()} disabled={pending}>
          <span>{file.name}</span><X size={16}/></button>}
        <button className="action primary" disabled={pending||(!message.trim()&&!file)}>
          <Send size={16}/>{pending?'分流中…':'送出訊息'}</button>
      </div>
      <p className={s.hint}>先選「用附件」，再附上 <a href={textFile} download>兩行文字範例</a> 或 <a href={excelFile} download>十筆 Excel 範本</a>。
        也接受逐行指令的 .md 純文字檔。</p>
      <div className={u.access}>
        <span><ShieldCheck size={16}/>模擬權限</span>
        <label><input type="checkbox" checked={read} disabled={pending} onChange={e=>{setRead(e.target.checked);clear();}}/>閱讀手冊</label>
        <label><input type="checkbox" checked={create} disabled={pending} onChange={e=>{setCreate(e.target.checked);clear();}}/>建立草稿</label>
      </div>
    </form>
    {error && <p className={s.error} role="alert">{error}</p>}
    <div aria-live="polite" ref={answer}>
      {route && <section className={u.reply} aria-label="分流結果">
        <div className={u.path}>Intent Classification <ArrowRight size={14}/>
          <span>{groups[workflowFor(route.intent)]}</span><ArrowRight size={14}/><code>{route.intent}</code><ArrowRight size={14}/>{outcomes[route.status]}</div>
        <p>{route.message}</p>
        {route.status==='answered' && <a className={u.source} href={book} download><BookOpen size={15}/>來源　{route.source}</a>}
        <div className={u.explain}>
          <span>{route.status==='needs_file'?'等待附件。先確認資料來源和筆數，尚未啟動 MCP。':
            route.status==='needs_input'?'等待補齊欄位。確認資料完整後仍需預覽和批准，尚未啟動 MCP。':
            route.status==='denied'?'未通過建頁權限檢查，沒有建立任務。':reasons[route.intent]}</span><strong><Check size={14}/>工具呼叫 0 次</strong>
        </div>
        {route.intent==='knowledge' && file && <p className={s.hint}>查詢只使用問題和授權手冊，這次沒有解析附件。</p>}
        {route.status==='needs_file' && <button type="button" className="action secondary"
          onClick={()=>{setMessage(route.suggestedMessage);clear();document.getElementById('cms-entry')?.focus();}}>
          填入 {route.expectedRows} 筆附件指令 <ArrowRight size={16}/></button>}
        {'rows' in route && <>
          {route.issues.length>0 && <ul className={s.error}>{route.issues.map(issue=><li key={issue}>{issue}</li>)}</ul>}
          <button type="button" className="action primary" onClick={()=>onDraft(route.rows,file?.name??'文字指令')}>
            檢查 {route.rows.length} 筆資料 <ArrowRight size={16}/></button>
        </>}
      </section>}
    </div>
    <div className={u.more}><BookOpen size={18}/><Link to="/docs/case-studies/hybrid-cms-agent-architecture">從架構圖追蹤前端、分流器與 CMS 後端</Link></div>
    <div className={u.more}><SquareTerminal size={18}/><Link to="/docs/case-studies/unified-cms-ai-assistant">在 Node.js 跑同一入口，觀察真實 MCP 呼叫</Link></div>
  </>;
}
