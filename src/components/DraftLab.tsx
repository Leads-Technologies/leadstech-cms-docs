import React, {useEffect, useRef, useState} from 'react';
import Layout from '@theme/Layout';
import Link from '@docusaurus/Link';
import useBaseUrl from '@docusaurus/useBaseUrl';
import {ArrowLeft, ArrowRight, Check, Download, FileSpreadsheet, RotateCcw, Upload, CheckCircle2} from 'lucide-react';
import {checkReceipt, example, normalizeRow, pageOf, parseInstruction, report, responseFor, simulate, titleKey, validateRows} from '../lab/workflow';
import type {Page, Result, Row, Scenario} from '../lab/workflow';
import {readWorkbook} from '../lab/workbook';
import UnifiedInput from './UnifiedInput';
import s from './DraftLab.module.css';

type Stage = 'input'|'edit'|'preview'|'running'|'result'|'cancelled';
const sampleName = 'products.xlsx';
const target = 'training';
const stepOrder = {input:0,edit:1,preview:2,running:3,result:3,cancelled:3};

export default function DraftLab({unified=false}:{unified?:boolean}) {
  const [stage,setStage]=useState<Stage>('input');
  const [text,setText]=useState(example);
  const [rows,setRows]=useState<Row[]>([]);
  const [source,setSource]=useState('文字指令');
  const [version,setVersion]=useState(0);
  const [scenario,setScenario]=useState<Scenario>('normal');
  const [results,setResults]=useState<Result[]>([]);
  const [notice,setNotice]=useState('');
  const [error,setError]=useState('');
  const [loading,setLoading]=useState(false);
  const [previousSuccesses,setPreviousSuccesses]=useState<Result[]>([]);
  const [ack,setAck]=useState(false);
  const [unavailable,setUnavailable]=useState<string[]>([]);
  const sample=useBaseUrl('/outputs/cms-agent-lab/'+sampleName);
  const fileInput=useRef<HTMLInputElement>(null);
  const heading=useRef<HTMLHeadingElement>(null);
  const current=stepOrder[stage];
  const summary=report(results);
  const errors=validateRows(rows,unavailable);

  useEffect(()=>{
    if(stage!=='input') heading.current?.focus({preventScroll:true});
    if(stage!=='input') heading.current?.scrollIntoView({block:'nearest'});
  },[stage]);
  useEffect(()=>{
    if(stage!=='running') return;
    // One tick represents one call. React unmounts cancel timers. The local
    // response model below is never used to authorize real operations.
    if(results.length===rows.length) {setStage('result');return;}
    const timer=window.setTimeout(()=>{
      const i=results.length;
      setResults([...results,simulate(rows[i],i,rows.length,version,scenario)]);
    },220);
    return ()=>window.clearTimeout(timer);
  },[stage,results,rows,version,scenario]);

  function reset() {
    setStage('input');setStatus('');setAck(false);setPreviousSuccesses([]);setUnavailable([]);
    setScenario('normal');setResults([]);setRows([]);setVersion(0);setText(example);
  }
  function setStatus(value:string) {setNotice(value);setError('');}
  function edit(data:Row[], origin:string) {
    setRows(data);setSource(origin);setStage('edit');setAck(false);setStatus('');
  }
  function readText() {
    try {edit(parseInstruction(text),'文字指令');}
    catch(e) {setError((e as Error).message);}
  }
  async function load(file?:File) {
    setLoading(true);setError('');
    try {
      if(!file) {
        const response=await fetch(sample);
        if(!response.ok) throw new Error('未能載入範本，請下載後選取檔案。');
        file=new File([await response.arrayBuffer()],sampleName);
      }
      const data=await readWorkbook(file);
      edit(data,file.name);
    } catch(e) {
      setError(e instanceof Error && /[\u4e00-\u9fff]/.test(e.message)?e.message:'檔案無法讀取，請使用未加密的 .xlsx 教學範本。');
    } finally {
      if (fileInput.current) fileInput.current.value='';
      setLoading(false);
    }
  }
  function update(i:number, field:keyof Page, value:string) {
    setRows(rows.map((r,n)=>i===n?{...r,[field]:value}:r));
  }
  function preview() {
    if (errors.length) return;
    setRows(rows.map(normalizeRow));setVersion(v=>v+1);setAck(false);setStage('preview');setStatus('');
  }
  function approve() {
    if (!ack || stage!=='preview' || errors.length) return;
    setResults([]);setStage('running');setAck(false);
  }
  function fixConflict() {
    const failedLines=results.filter(r=>r.status==='failed').map(r=>r.line);
    setPreviousSuccesses(prev=>[...prev,...results.filter(r=>r.status==='succeeded')]);
    setUnavailable(prev=>[...prev,...rows.map(titleKey)]);
    edit(rows.filter(r=>failedLines.includes(r.line)),source);
    setResults([]);setScenario('normal');
    setStatus('只載入明確失敗的資料。請調整重複標題，重新產生預覽並批准。');
  }
  function reconcile() {
    setResults(results.map((r,i)=>r.status==='unknown'?checkReceipt(rows[i],responseFor(rows[i],version)):r));
    setStatus('模擬核對原操作紀錄後找到草稿。沒有重新呼叫 create_page。');
  }
  const title={input:'輸入建頁資料',edit:'檢查欄位',preview:'確認任務預覽',running:'正在模擬建立草稿',result:'執行結果',cancelled:'已取消本次預覽'}[stage];
  const name=unified?'統一入口練習':'批量建頁模擬器';
  return <Layout title={name} description={unified?'從同一個輸入框查詢 CMS 手冊或準備新草稿，逐步驗證意圖、權限、人工批准及結果。':'在瀏覽器練習 Excel 匯入、驗證、預覽、批准與逐筆結果核對。'}>
    <main className={s.page}>
      <Link to={unified?'/docs/case-studies/unified-cms-ai-assistant':'/docs/case-studies/cms-mcp-bulk-page-creation'} className={s.back}><ArrowLeft size={16}/> {unified?'返回統一入口教學':'返回實戰教學'}</Link>
      <h1>{name}</h1>
      {unified?<p>在同一個輸入框查手冊或準備新草稿。先選例句，再送出訊息。這裡用固定規則和虛構手冊示範分流，檔案留在瀏覽器內，不會呼叫模型、MCP 或外部 CMS。</p>:
        <p>只在瀏覽器內模擬。文字按範例格式解析，檔案不會上傳，也不會呼叫模型、MCP 或真實 CMS。重新整理會清除進度。也可先到<Link to="/assistant">統一入口練習</Link>判斷使用者意圖。</p>}
      {(!unified||stage!=='input') && <ol className={s.steps}>
        {[unified?'意圖分流':'輸入資料','檢查欄位','確認預覽','執行結果'].map((label,i)=><li key={label} aria-current={current===i?'step':undefined} className={i<=current?s.active:''}>
          <span>{i<current?<Check size={16}/>:i+1}</span>{label}
        </li>)}
      </ol>}
      <section className={s.panel}>
        <h2 ref={heading} tabIndex={-1}>{unified&&stage==='input'?'你想在 CMS 完成甚麼？':title}</h2>
        {stage!=='input' && stage!=='cancelled' && <p className={s.meta}>來源　{source}　／　站點　{target}　／　{rows.length} 筆
          {stage!=='edit' && '　／　預覽 v'+version}</p>}
        {previousSuccesses.length>0 && <details><summary>先前已成功 {previousSuccesses.length} 筆，本次不會重做</summary>
          {previousSuccesses.map(r=>r.status==='succeeded' && <p key={r.line}>第 {r.line} 行　{r.pageId}</p>)}
        </details>}
        {notice && <p role="status" className={s.notice}>{notice}</p>}
        {stage==='input' && unified && <UnifiedInput onDraft={edit}/>}
        {stage==='input' && !unified && <>
          <label htmlFor="instruction">文字指令</label>
          <textarea id="instruction" value={text} maxLength={110000} rows={3} onChange={e=>setText(e.target.value)}/>
          <p className={s.hint}>每行一個建頁要求，最多 10 行。缺少語言或內文可在下一步補齊。</p>
          <div className={s.actions}><button type="button" className="action primary" disabled={loading || !text.trim()} onClick={readText}>解析指令 <ArrowRight size={17}/></button>
            <button type="button" className={s.plain} onClick={()=>{setText(example);setError('');}}>還原範例</button></div>
          <div className={s.excel}>
            <div className={s.fileHeading}><FileSpreadsheet size={22}/><strong>或從 Excel 匯入</strong></div>
            <p>僅支援單一工作表，首行依序填入 title、language、content。請使用純文字測試資料，最多 10 筆、512 KiB。</p>
            <input type="file" aria-label="選擇 Excel 檔案" ref={fileInput} hidden accept=".xlsx" onChange={e=>{const f=e.target.files?.[0];if(f)void load(f);}}/>
            <div className={s.actions}>
              <button type="button" className="action secondary" disabled={loading} onClick={()=>void load()}>{loading?'讀取中…':'載入 10 筆範例'}</button>
              <button type="button" className="action secondary" disabled={loading} onClick={()=>fileInput.current?.click()}><Upload size={16}/>選取 Excel</button>
              <a href={sample} download={sampleName}><Download size={16}/>下載範本</a>
            </div>
          </div>
          {error && <p className={s.error} role="alert">{error}</p>}
        </>}
        {stage==='edit' && <>
          <p>每筆會建立一份草稿。請陸續檢查標題、語言和完整內文。</p>
          {rows.map((r,i)=><fieldset className={s.editRow} key={r.line}>
            <legend>第 {r.line} 行</legend>
            <label>標題<input value={r.title} onChange={e=>update(i,'title',e.target.value)}/></label>
            <label>語言<select value={r.language} onChange={e=>update(i,'language',e.target.value)}>
              <option value="">選擇語言</option>
              {!['','zh-HK','en'].includes(r.language)&&<option value={r.language}>{r.language}（不支援）</option>}
              <option value="zh-HK">zh-HK</option><option value="en">en</option></select></label>
            <label>內文<textarea rows={2} value={r.content} onChange={e=>update(i,'content',e.target.value)}/></label>
          </fieldset>)}
          {errors.length>0 && <ul role="alert" className={s.error}>{errors.map(e=><li key={e}>{e}</li>)}</ul>}
          <div className={s.actions}>
            <button type="button" className="action primary" disabled={!!errors.length} onClick={preview}>產生預覽 <ArrowRight size={17}/></button>
            <button type="button" className="action secondary" onClick={()=>unavailable.length?reset():setStage('input')}>{unavailable.length?'重新練習':'返回輸入'}</button>
          </div>
        </>}
        {['preview','running','result'].includes(stage) && <>
          {stage==='preview' &&
            <label>練習情境
              <select value={scenario} onChange={e=>{setScenario(e.target.value as Scenario);setAck(false);}}>
                <option value="normal">全部成功</option>
                <option value="conflict">第 {Math.min(rows.length,4)} 筆名稱衝突</option>
                <option value="timeout">第 {Math.min(rows.length,8)} 筆回應逾時</option>
              </select>
            </label>}
          {stage==='running' && <div role="status"><progress max={rows.length} value={results.length}/>　已處理 {results.length} / {rows.length} 筆</div>}
          {stage==='result' && <div className={s.stats} role="status"><strong>成功 {summary.succeeded} 筆</strong>
            <span>失敗 {summary.failed} 筆</span><span>待核對 {summary.unknown} 筆</span></div>}
          <div className={s.review}>
            {rows.map(({line,title,language,content},i)=>{
              const result=results[i];
              return <div key={line} className={s.reviewRow}>
                <span>第 {line} 行</span>
                <div><strong>{title}　<small>{language}</small></strong><p>{content}</p></div>
                {!result?<span>{stage==='preview'?'待批准':'等待執行'}</span>:
                  result.status==='succeeded'?<span className={s.ok}><CheckCircle2 size={16}/>{result.pageId}</span>:
                    <span className={s.caution}>{result.status==='failed'?'名稱衝突':'結果待核對'}</span>}
              </div>;
            })}
          </div>
          <details><summary>查看教學用 JSON {stage==='preview'?'輸入':'結果'}</summary>
            <pre>{JSON.stringify(stage==='preview'?{version,site:target,items:rows.map(r=>({line:r.line,tool:'create_page',arguments:pageOf(r)}))}:stage==='running'?{status:'running',results}:summary,null,2)}</pre></details>
          {stage==='preview' && <>
            <label className={s.ack}><input type="checkbox" checked={ack} onChange={e=>setAck(e.target.checked)}/>我已核對 training 站點、語言與內文，只建立草稿。</label>
            <div className={s.actions}>
              <button type="button" className="action primary" disabled={!ack} onClick={approve}>批准建立 {rows.length} 份草稿</button>
              <button type="button" className="action secondary" onClick={()=>edit(rows,source)}>返回修改</button>
              <button type="button" className={s.plain} onClick={()=>setStage('cancelled')}>取消任務</button>
            </div>
          </>}
          {stage==='result' && <div className={s.actions}>
            {!!summary.failed && <button type="button" className="action primary" onClick={fixConflict}>修正失敗項目</button>}
            {!!summary.unknown && <button type="button" className="action primary" onClick={reconcile}>模擬核對原操作</button>}
            <button type="button" className="action secondary" onClick={reset}><RotateCcw size={16}/>重新練習</button>
            <Link to="/docs/reliability/partial-failure">了解錯誤處理 <ArrowRight size={15}/></Link>
          </div>}
        </>}
        {stage==='cancelled' && <><p>本次沒有執行任何工具，也沒有建立新草稿。</p>
          <button type="button" className="action primary" onClick={reset}>重新練習</button></>}
      </section>
    </main>
  </Layout>;
}
