import React,{useEffect,useMemo,useRef} from 'react';
import useIsBrowser from '@docusaurus/useIsBrowser';
import {useHistory,useLocation} from '@docusaurus/router';
import {ChevronDown,ChevronLeft,ChevronRight,Search,X} from 'lucide-react';
import {filterRows} from '../reference';
import styles from './Reference.module.css';

export type Row = {
  name:string; tag:string; description:string; group:string; search?:string; state?:string; disabled?:boolean;
  render:()=>React.ReactNode;
};
export type Dataset = {id:string; label:string; hint:string; rows:Row[]};
const size=15;
export function useFilters() {
  const history=useHistory();
  const {pathname,search}=useLocation();
  // A static HTML page cannot see its query. Apply deep links after hydration.
  const params=new URLSearchParams(useIsBrowser()?search:'');
  const set=(values:Record<string,string>,reset=false)=>{
    const next=reset?new URLSearchParams():new URLSearchParams(search);
    next.delete('page');
    for(const [key,value] of Object.entries(values)) value?next.set(key,value):next.delete(key);
    const target={pathname,search:next.toString()};
    if (!reset && Object.keys(values).length===1 && 'q' in values) history.replace(target);
    else history.push(target);
  };
  return {params,set};
}

export function Facts({values}:{values:Record<string,React.ReactNode>}) {
  return <dl className={styles.facts}>{Object.entries(values).map(([key,value])=>value && value!=='—'?
    <React.Fragment key={key}><dt>{key}</dt><dd>{value}</dd></React.Fragment>:null)}</dl>
}
export default function Reference({datasets}:{datasets:Dataset[]}) {
  const {params,set}=useFilters();
  const section=useRef<HTMLDivElement>(null);
  const history=useHistory();
  const {pathname}=useLocation();
  // Record focus while this history entry is active. Chromium may already
  // have committed the next navigation by the time pagehide fires.
  useEffect(()=>{
    const navigation=performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming|undefined;
    if(navigation?.type!=='reload'||window.history.state?.docsReference!==location.href)return;
    const id=requestAnimationFrame(()=>{
      if(document.activeElement===document.body)section.current?.focus({preventScroll:true});
    });
    return ()=>cancelAnimationFrame(id);
  },[]);
  useEffect(()=>{
    const mark=()=>{
      const state=window.history.state;
      const focused=section.current?.contains(document.activeElement);
      if(!focused&&!state?.docsReference)return;
      const value=focused?location.href:undefined;
      if(state?.docsReference===value)return;
      try{window.history.replaceState({...state,docsReference:value},'')}catch{/* Optional enhancement. */}
    };
    if(section.current?.contains(document.activeElement))mark();
    document.addEventListener('focusin',mark);
    return ()=>document.removeEventListener('focusin',mark);
  },[pathname,params.toString()]);
  useEffect(()=>history.listen((next,action)=>{
    if(next.pathname===pathname && (action==='POP' || (action==='PUSH' && new URLSearchParams(next.search).has('page')))){
      requestAnimationFrame(()=>section.current?.focus({preventScroll:true}));
    }
  }),[history,pathname]);
  const dataset=datasets.find(d=>d.id===params.get('kind'))||datasets[0];
  const query=params.get('q')||'';
  const rawTag=params.get('tag')||'';
  const rawGroup=params.get('group')||'';
  const tag=dataset.rows.some(r=>r.tag===rawTag)?rawTag:'';
  const group=dataset.rows.some(r=>r.group===rawGroup)?rawGroup:'';
  const rawState=params.get('state')||'';
  const states=[...new Set(dataset.rows.map(r=>r.state).filter((s):s is string=>!!s))];
  const canHide=dataset.rows.some(r=>r.disabled);
  const state=states.includes(rawState)||(canHide && rawState==='exclude-inactive')?rawState:'';
  const rows=useMemo(()=>filterRows(dataset.rows,query,tag,group).filter(r=>
    state==='exclude-inactive' ? !r.disabled : !state || state===r.state
  ),[dataset,query,tag,group,state]);
  const pages=Math.ceil(rows.length/size);
  const page=Math.max(1,Math.min(pages,Math.floor(Number(params.get('page'))||1)));
  const discarded=state!==rawState || tag!==rawTag || group!==rawGroup ||
    (params.has('kind')&&params.get('kind')!==dataset.id) ||
    (params.has('page')&&params.get('page')!==String(page));
  const tags=[...new Set(dataset.rows.map(r=>r.tag))].sort();
  const groups=[...new Set(dataset.rows.map(r=>r.group))];
  const turn=(p:number)=>{
    set({page:String(p)});
    section.current?.scrollIntoView({block:'start'});
  };
  return <div className={styles.box} ref={section} tabIndex={-1} data-reference={dataset.id}>
    <noscript>這是預設索引首頁。指定網址條件、翻頁與搜尋須啟用 JavaScript。</noscript>
    {discarded && <p role="alert">網址有無效的篩選條件或頁碼，已調整顯示結果。 <button type="button" onClick={()=>set({kind:dataset.id,q:query,tag,group,state,page:String(page)},true)}>更新網址</button></p>}
    {datasets.length>1 && <div className={styles.tabs} role="group" aria-label="選擇介面">
      {datasets.map(d=><button key={d.id} aria-pressed={d===dataset} onClick={()=>set({kind:d.id},true)}>{d.label} <small>{d.rows.length}</small></button>)}
    </div>}
    <div className={styles.filter}>
      <label className={styles.input}><Search size={18}/>
        <input type="search" aria-label="篩選索引" placeholder="搜尋名稱、路徑、用途或參數" value={query} onChange={e=>set({q:e.target.value})}/>
      </label>
      {states.length>0 && <select aria-label="篩選操作狀態" value={state} onChange={e=>set({state:e.target.value})}>
        <option value="">所有操作狀態</option>
        {canHide && <option value="exclude-inactive">排除未啟用版本樣板</option>}
        {states.sort().map(s=><option key={s}>{s}</option>)}
      </select>}
      {tags.length>1 && <select aria-label="篩選類別" value={tag} onChange={e=>set({tag:e.target.value})}>
        <option value="">所有類別</option>{tags.map(t=><option key={t}>{t}</option>)}
      </select>}
      {groups.length>1 && <select aria-label="篩選範圍" value={group} onChange={e=>set({group:e.target.value})}>
        <option value="">所有範圍</option>{groups.map(g=><option key={g}>{g}</option>)}
      </select>}
    </div>
    <p className={styles.hint}>{dataset.hint}</p>
    <div className={styles.print}>{[dataset.label,query,tag,group,state,'第 '+page+' 頁'].filter(Boolean).join(' · ')}</div>
    <div className={styles.status}><span role="status">{rows.length} / {dataset.rows.length} 項</span>
      {(query||tag||group||state)&&<button onClick={()=>set({kind:dataset.id},true)}><X size={15}/>清除篩選</button>}
    </div>
    <div key={JSON.stringify([dataset.id,page,query,tag,group,state])}>
      {!rows.length && <p>沒有符合條件的項目。可移除部分關鍵字或清除篩選。</p>}
      {rows.slice((page-1)*size,page*size).map((r,i)=>
        <details key={r.tag+r.name} className={styles.row} open={i===0 && !!query.trim()}>
          <summary>
            <span className={styles.tag} data-type={r.tag}>{r.tag}</span>
            <span><b>{r.name}</b><small>{r.description}</small></span>
            <ChevronDown size={18}/>
          </summary>
          <div className={styles.body}>{r.render()}</div>
        </details>)}
    </div>
    {pages>1 && <div className={styles.pager}>
      <button disabled={page<=1} onClick={()=>turn(page-1)}><ChevronLeft size={16}/>上一頁</button>
      <select aria-label="選擇頁數" value={page} onChange={e=>turn(Number(e.target.value))}>
        {Array.from({length:pages},(_,i)=><option key={i+1} value={i+1}>{i+1} / {pages}</option>)}
      </select>
      <button disabled={page>=pages} onClick={()=>turn(page+1)}>下一頁<ChevronRight size={16}/></button>
    </div>}
  </div>;
}
