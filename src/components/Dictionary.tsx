import React,{useState} from 'react';
import Link from '@docusaurus/Link';
import {ArrowRight, Database, Search, X} from 'lucide-react';
import models from '../../data/models.json';
import {normalize} from '../search';
import {useFilters} from './Reference';
import search from './Reference.module.css';
import styles from './Dictionary.module.css';

type Model = (typeof models)[number];
type Field = Model['fields'][number];
const groups = [...new Set(models.map(m=>m.group))];
const bySlug = new Map(models.map(m=>[m.slug,m]));
const outgoing = new Map(models.map(m=>[m.slug,new Set(m.fields.flatMap(f=>f.links as string[]))]));
const destination = (slug:string)=>'/docs/content/dictionary?resource='+encodeURIComponent(slug);
const relates = (from:Model,to:Model)=>outgoing.get(from.slug)?.has(to.slug) ?? false;

function Neighbours({models:others,label}:{models:Model[];label:string}) {
  const [more,setMore] = useState(false);
  return <div className={styles.side}>
    <h4>{label} <span>{others.length}</span></h4>
    {others.length===0 ? <p>沒有其他直接關聯</p> :
      others.slice(0,more?others.length:4).map(other=>
        <Link key={other.slug} to={destination(other.slug)} title={other.name}>
          {other.slug}
        </Link>)}
    {others.length>4 && <button type="button" aria-expanded={more} onClick={()=>setMore(!more)}>
      {more?'收起':'另有 '+(others.length-4)+' 項'}
    </button>}
  </div>;
}

function FieldType({field}:{field:Field}) {
  const type = <code>{field.type}</code>;
  return <div className={styles.fieldType}>
    {field.type.length>112
      ? <details><summary>查看完整型別摘要</summary>{type}</details>
      : type}
    {field.keys.length>0 && <div className={styles.keys}>下層鍵名　{field.keys.join(' · ')}</div>}
    {field.links.length>0 && <div className={styles.refs}>
      {field.links.map(slug=><Link to={destination(slug)} key={slug}><ArrowRight size={13}/>{slug}</Link>)}
    </div>}
  </div>;
}

export default function Dictionary() {
  const {params,set} = useFilters();
  const requested = params.get('resource') || 'pages';
  const selected = bySlug.get(requested) || models[0];
  const query = params.get('q') || '';
  const terms = normalize(query).split(' ');
  const matches = selected.fields.filter(f=>{
    const text = normalize([f.field,f.type,...f.links,...f.keys].join(' '));
    return terms.every(term=>text.includes(term));
  });
  const others = models.filter(m=>m!==selected);
  const incoming = others.filter(m=>relates(m,selected));
  const references = others.filter(m=>relates(selected,m));
  const base = '/api/'+(selected.kind==='Global' ? 'globals/' : '')+selected.slug;
  return <div className={search.box} data-dictionary={selected.slug}>
    <div className={search.filter}>
      <select aria-label="選擇資料資源" value={selected.slug} onChange={e=>set({resource:e.target.value},true)}>
        {groups.map(group=><optgroup key={group} label={group}>
          {models.filter(m=>m.group===group).map(m=><option key={m.slug} value={m.slug}>{m.name} · {m.slug}</option>)}
        </optgroup>)}
      </select>
      <label className={search.input}><Search size={18}/>
        <input type="search" aria-label="搜尋目前資源的欄位" placeholder="搜尋這個資源的欄位、型別或關聯"
          value={query} onChange={e=>set({q:e.target.value})}/>
      </label>
    </div>
    {!bySlug.has(requested) && <p role="alert">找不到指定的資源，現顯示 pages。</p>}
    <section className={styles.chart} key={selected.slug} aria-label="型別關係">
      <Neighbours label="引用此資源" models={incoming}/>
      <ArrowRight className={styles.arrow} aria-hidden="true"/>
      <div className={styles.focus}>
        <Database size={21}/><small>{selected.kind}　/　{selected.name}</small>
        <strong>{selected.slug}</strong><div>{selected.type} · {selected.fields.length} 個欄位</div>
      </div>
      <ArrowRight className={styles.arrow} aria-hidden="true"/>
      <Neighbours label="此資源引用" models={references}/>
    </section>
    <div className={styles.source}>
      <code>apps/cms/src/payload-types.ts:{selected.line}</code>
      {selected.internal?<span>框架內部資源</span>:<span>
        <Link to={'/docs/api/explorer?kind=resources&q='+selected.slug}>權限表</Link>
        <Link to={'/docs/api/explorer?kind=http&q='+base}>HTTP 介面</Link>
      </span>}
    </div>
    <div className={search.status}>
      <span role="status">{matches.length} / {selected.fields.length} 個欄位</span>
      {query && <button type="button" onClick={()=>set({q:''})}><X size={15}/>清除篩選</button>}
    </div>
    {matches.length ? <div role="table" aria-label={selected.type+' 欄位'} className={styles.rows}>
      <div role="row" className={styles.labels}>
        <div role="columnheader">欄位與行號</div>
        <div role="columnheader">文件型別與關聯</div>
      </div>
      {matches.map(f=><div role="row" key={f.field}>
        <div role="rowheader"><b>{f.field}{f.optional?'?':''}</b>
          <small>第 {f.line} 行 · {f.optional?'可省略':'型別要求'}</small></div>
        <div role="cell"><FieldType field={f}/></div>
      </div>)}
    </div>:<p>這個資源沒有相符的欄位。請清除篩選或改選另一個集合。</p>}
  </div>;
}
