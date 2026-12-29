import React,{useEffect,useState} from 'react';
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
  useEffect(()=>{
    import('@generated/cms-search/default/previews.json').then(({default:all})=>load(all)).catch(()=>{});
  },[]);
  const group=params.get('group')||'';
  const q=params.get('q')||'';
  const results=figures.filter(f=>{
    const text=normalize([f.title,f.summary,f.article,f.category].join(' '));
    return (!group||group===f.category) && normalize(q).split(' ').every(t=>text.includes(t));
  });
  return <div className={styles.box}>
    <div className={styles.filter}>
      <label className={styles.input}><Search size={18}/>
        <input type="search" aria-label="搜尋圖表" placeholder="搜尋圖名、元件或流程" value={q} onChange={e=>set({q:e.target.value})}/>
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
        {images[f.path]&&<span><img loading="lazy" alt="" src={'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(images[f.path])}/></span>}
        <div><small>{f.category}　/　{f.article}</small><b>{f.title}</b><p>{f.summary}</p></div>
      </Link>)}</div>
  </div>;
}
