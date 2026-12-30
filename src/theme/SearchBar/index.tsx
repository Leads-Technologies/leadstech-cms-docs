import React, {useEffect, useMemo, useRef, useState} from 'react';
import {FileText, Search, X, ArrowRight} from 'lucide-react';
import {useHistory} from '@docusaurus/router';
import useBaseUrl from '@docusaurus/useBaseUrl';
import Link from '@docusaurus/Link';
import type {Entry} from '../../../plugins/localSearch';
import styles from './styles.module.css';

import {prepareSearch, search} from '../../search';

const popular = ['草稿', 'MCP', 'findPages', 'Delivery', 'Live Copy', '權限'];

export default function SearchBar() {
  const dialog = useRef<HTMLDialogElement>(null);
  const field = useRef<HTMLInputElement>(null);
  const [articles,setArticles] = useState<Entry[]>([]);
  const [failed,setFailed] = useState(false);
  const [query,setQuery] = useState('');
  const [cursor,setCurrent] = useState(0);
  const [isMac,setIsMac] = useState(true);
  const history = useHistory();
  const base = useBaseUrl('/');
  const index = useMemo(() => prepareSearch(articles), [articles]);
  const matches = useMemo(() => search(index, query), [index,query]);
  const current = Math.min(cursor, Math.max(0,matches.length-1));
  function open() {
    if (!dialog.current?.open) dialog.current?.showModal();
    field.current?.focus();
    field.current?.select();
    setFailed(false);
    import('@generated/cms-search/default/articles.json')
      .then(data => setArticles(data.default)).catch(() => setFailed(true));
  }
  function change(value: string) { setQuery(value); setCurrent(0); }
  useEffect(() => {
    setIsMac(/Mac|iPhone|iPad/.test(navigator.platform));
    const keydown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); open(); }
    };
    document.addEventListener('keydown', keydown);
    return () => document.removeEventListener('keydown',keydown);
  }, []);
  useEffect(() => {
    dialog.current?.querySelector('#doc-result-' + current)?.scrollIntoView({block:'nearest'});
  }, [current, matches]);
  return <>
    <button className={styles.trigger} type="button" onClick={open} aria-label={'搜尋文件 '+(isMac?'⌘ K':'Ctrl K')} aria-keyshortcuts="Control+k Meta+k" aria-haspopup="dialog">
      <Search size={18}/><span>搜尋文件</span><kbd>{isMac?'⌘ K':'Ctrl K'}</kbd>
    </button>
    <dialog className={styles.dialog} ref={dialog} aria-label="搜尋技術文件" onClick={e => {
      if (e.target === dialog.current) dialog.current.close();
    }}>
      <div className={styles.panel}>
        <div className={styles.field}>
          <Search size={22}/>
          <input ref={field} type="search" aria-label="搜尋關鍵字" placeholder="搜尋架構、API、工具或原始碼路徑" value={query}
            onChange={e => change(e.target.value)}
            onKeyDown={e => {
              if (e.nativeEvent.isComposing) return;
              if (e.key==='Escape') {
                e.preventDefault();
                dialog.current?.close();
                return;
              }
              if (!matches.length) return;
              if (e.key==='Enter') {
                e.preventDefault();
                dialog.current?.close();
                history.push(base + matches[current].path.slice(1));
              } else if (e.key==='ArrowDown' || e.key==='ArrowUp') {
                e.preventDefault();
                setCurrent((current + (e.key==='ArrowUp'?-1:1) + matches.length) % matches.length);
              }
            }}/>
          <button aria-label="關閉搜尋" onClick={() => dialog.current?.close()}><X size={22}/></button>
        </div>
        <div className={styles.results}>
          {failed ? <p role="alert">無法載入索引，請關閉後重新開啟。</p> :
            !query.trim() ? <><p>常用關鍵字</p><div className={styles.choices}>{popular.map(s=>
              <button key={s} onClick={() => {change(s);field.current?.focus();}}>{s}</button>)}</div></> :
            !articles.length ? <p>正在載入索引…</p> : !matches.length ?
              <><p role="status">找不到相關文件或介面。可縮短關鍵字，或改用英文技術名詞。</p>
                <div className={styles.choices}>{['資料庫遷移','草稿版本衝突','跨站歷史','權限'].map(s=>
                  <button key={s} onClick={()=>{change(s);field.current?.focus();}}>{s}</button>)}</div></> :
              <><span className={styles.announcement} role="status">共顯示 {matches.length} 項，已選取 {matches[current].title}</span>
                {matches.map((item,i) => <Link key={item.id} to={item.path} id={'doc-result-'+i}
                  className={i === current ? styles.selected : ''} onClick={() => dialog.current?.close()}>
                  <FileText size={18}/><div><small>{item.category} ／ {item.label}</small>
                    <strong>{item.title}</strong><span>{item.snippet}</span></div><ArrowRight size={16}/>
                </Link>)}</>}
        </div>
        <div className={styles.hint}>↑ ↓ 選擇　 Enter 開啟　 Esc 關閉</div>
      </div>
    </dialog>
  </>;
}
