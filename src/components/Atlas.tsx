import React,{useEffect,useRef,useState} from 'react';
import Link from '@docusaurus/Link';
import {Search,X} from 'lucide-react';
import figures from '@generated/cms-search/default/figures.json';
import {normalize} from '../search';
import {useFilters} from './Reference';
import styles from './Reference.module.css';

const groups=[...new Set(figures.map(f=>f.category))];
export default function Atlas() {
  const {params,set}=useFilters();
  const [images,load]=useState<Record<string,string>>({});
  const query=useRef<HTMLInputElement>(null);
  const retryButton=useRef<HTMLButtonElement>(null);
  const [phase,setPhase]=useState<'initial'|'retrying'|'failed'|'ready'>('initial');
  const [attempt,setAttempt]=useState(0);
  const retrying=phase==='retrying';
  function retry() {
    if (retrying) return;
    setPhase('retrying');
    setAttempt(n=>n+1);
  }
  const [broken,setBroken]=useState<string[]>([]);
  useEffect(()=>{
    const controller=new AbortController();
    // A rejected request or a partial payload must be replaceable. Retrying a
    // successful dynamic import would only return the cached, incomplete module.
    const file=new URL('@generated/cms-search/default/previews.json',import.meta.url);
    fetch(file,{signal:controller.signal,cache:attempt?'reload':'default'})
      .then(async response=>{
        if(!response.ok) throw Error('Diagram images unavailable');
        const all:unknown=await response.json();
        if(!all||typeof all!=='object'||Array.isArray(all))throw Error('Invalid diagram list');
        const usable:Record<string,string>={};
        const missing:string[]=[];
        await Promise.all(figures.map(async ({path,digest})=>{
          const svg=(all as Record<string,unknown>)[path];
          if(typeof svg!=='string'||!svg.startsWith('<svg ')||!svg.trimEnd().endsWith('</svg>')){
            missing.push(path);
            return;
          }
          // On secure origins also reject a truncated, swapped or stale image.
          if(globalThis.crypto?.subtle){
            const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(svg));
            const actual=Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,'0')).join('');
            if(actual!==digest){missing.push(path);return;}
          }
          usable[path]=svg;
        }));
        if(controller.signal.aborted)return;
        if(!missing.length && retryButton.current && document.activeElement===retryButton.current){
          query.current?.focus({preventScroll:true});
        }
        load(usable);
        setBroken(missing);
        setPhase('ready');
      })
      .catch(()=>{if(!controller.signal.aborted)setPhase('failed')});
    return ()=>controller.abort();
  },[attempt]);
  const inputGroup=params.get('group')||'';
  const group=groups.includes(inputGroup)?inputGroup:'';
  const q=params.get('q')||'';
  const results=figures.filter(f=>{
    const text=normalize([f.title,f.summary,f.labels,f.article,f.category].join(' '));
    return (!group||group===f.category) && normalize(q).split(' ').every(t=>text.includes(t));
  });
  return <div className={styles.box}>
    <noscript>篩選、縮圖及指定網址條件需要 JavaScript。下方列出所有圖表，可直接閱讀原文。</noscript>
    {inputGroup!==group && <p role="alert">網址的主題已失效，現顯示所有主題。</p>}
    {(phase==='failed' || retrying || broken.length>0) && <p>
      <span role={retrying?'status':'alert'}>
        {retrying?'正在重新載入縮圖。':'縮圖載入失敗，仍可按圖名開啟原文。'}
      </span>{' '}
      <button ref={retryButton} type="button" aria-disabled={retrying} onClick={retry}>重試縮圖</button>
    </p>}
    <div className={styles.filter}>
      <label className={styles.input}><Search size={18}/>
        <input ref={query} type="search" aria-label="搜尋圖表" placeholder="搜尋圖名、元件或流程" value={q} onChange={e=>set({q:e.target.value})}/>
      </label>
      <select aria-label="篩選主題" value={group} onChange={e=>set({group:e.target.value})}>
        <option value="">全部主題</option>{groups.map(g=><option key={g}>{g}</option>)}
      </select>
    </div>
    <div className={styles.status}><span role="status">{results.length} / {figures.length} 張圖</span>
      {(group||q)&&<button onClick={()=>set({},true)}><X size={15}/>清除篩選</button>}
    </div>
    {!results.length && <p>找不到圖表。可試用「草稿」、「MCP」或「網站」。</p>}
    <div className={styles.figures}>{results.map(f=>
      <Link key={f.path} to={f.path}>
        {broken.includes(f.path)?<small>縮圖未能顯示，可開啟原文。</small>:images[f.path]&&<span><img loading="lazy" onError={()=>setBroken(paths=>paths.includes(f.path)?paths:[...paths,f.path])} alt="" src={'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(images[f.path])}/></span>}
        <div><small>{f.category}　/　{f.article}</small><b>{f.title}</b><p>{f.summary}</p></div>
      </Link>)}</div>
  </div>;
}
