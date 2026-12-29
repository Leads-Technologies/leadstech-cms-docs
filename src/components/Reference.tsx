import React,{useMemo,useRef} from 'react';
import useIsBrowser from '@docusaurus/useIsBrowser';
import {useHistory,useLocation} from '@docusaurus/router';
import {ChevronDown,ChevronLeft,ChevronRight,Search,X} from 'lucide-react';
import {filterRows} from '../reference';
import styles from './Reference.module.css';

export type Row = {
  name:string; tag:string; description:string; group:string; search?:string;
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
    history.replace({pathname, search:next.toString()});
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
  const dataset=datasets.find(d=>d.id===params.get('kind'))||datasets[0];
  const query=params.get('q')||'';
  const tag=params.get('tag')||'';
  const group=params.get('group')||'';
  const rows=useMemo(()=>filterRows(dataset.rows,query,tag,group),[dataset,query,tag,group]);
  const pages=Math.ceil(rows.length/size);
  const page=Math.max(1,Math.min(pages,Math.floor(Number(params.get('page'))||1)));
  const tags=[...new Set(dataset.rows.map(r=>r.tag))].sort();
  const groups=[...new Set(dataset.rows.map(r=>r.group))];
  const turn=(p:number)=>{
    set({page:String(p)});
    section.current?.scrollIntoView({block:'start'});
    section.current?.focus({preventScroll:true});
  };
  return <div className={styles.box} ref={section} tabIndex={-1} data-reference={dataset.id}>
    {datasets.length>1 && <div className={styles.tabs} role="group" aria-label="選擇介面">
      {datasets.map(d=><button key={d.id} aria-pressed={d===dataset} onClick={()=>set({kind:d.id},true)}>{d.label} <small>{d.rows.length}</small></button>)}
    </div>}
    <div className={styles.filter}>
      <label className={styles.input}><Search size={18}/>
        <input type="search" aria-label="篩選索引" placeholder="搜尋名稱、路徑、用途或參數" value={query} onChange={e=>set({q:e.target.value})}/>
      </label>
      {tags.length>1 && <select aria-label="篩選類別" value={tag} onChange={e=>set({tag:e.target.value})}>
        <option value="">所有類別</option>{tags.map(t=><option key={t}>{t}</option>)}
      </select>}
      {groups.length>1 && <select aria-label="篩選範圍" value={group} onChange={e=>set({group:e.target.value})}>
        <option value="">所有範圍</option>{groups.map(g=><option key={g}>{g}</option>)}
      </select>}
    </div>
    <p className={styles.hint}>{dataset.hint}</p>
    <div className={styles.status}><span role="status">{rows.length} / {dataset.rows.length} 項</span>
      {(query||tag||group)&&<button onClick={()=>set({kind:dataset.id},true)}><X size={15}/>清除篩選</button>}
    </div>
    <div key={dataset.id+page+query+tag+group}>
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
