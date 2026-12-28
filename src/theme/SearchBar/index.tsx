import React, {useEffect, useMemo, useRef, useState} from 'react';
import {FileText, Search, X, ArrowRight} from 'lucide-react';
import {useHistory} from '@docusaurus/router';
import useBaseUrl from '@docusaurus/useBaseUrl';
import Link from '@docusaurus/Link';
import type {Entry} from '../../../plugins/localSearch';
import styles from './styles.module.css';

const normalize = (s: string) => s.normalize('NFKC').toLowerCase();
const popular = ['create_page', 'RAG', 'MCP', 'Excel', '權限'];

function search(entries: Entry[], query: string) {
  // Treat 圖2, 圖 2 and 圖　２ as a reference, not two unrelated tokens.
  const input = normalize(query.trim()).replace(/^圖\s*(\d+)(?=\s|$)/, '圖 $1');
  const figure = input.match(/^圖 (\d+)(?:\s|$)/)?.[1];
  const terms = input.split(/\s+/).filter(Boolean);
  if (!terms.length) return [];
  const phrase = terms.join(' ');
  return entries.flatMap(({id, title, label, category, sections: allSections}) => {
    const sections = figure ? allSections.filter(s => s.diagram?.number === figure) : allSections;
    if (!sections.length) return [];
    const header = normalize(title + ' ' + label + ' ' + category);
    const normalizedLabel = normalize(label);
    const normalizedTitle = normalize(title);
    const allText = normalize(sections.map(s => s.heading + ' ' + s.text).join(' '));
    if (terms.some(t => !header.includes(t) && !allText.includes(t))) return [];
    const matchesDiagram = ({diagram, heading}: Entry['sections'][number]) => {
      if (!diagram) return false;
      if (figure) return true;
      // Keep broad searches like "Agent" at article level. Only an explicit
      // heading or caption (including its Chinese subject) jumps to the figure.
      const caption = normalize(diagram.title);
      return normalize(heading).replace(/^圖 \d+\s+/, '') === phrase ||
        caption === phrase || (phrase.length >= 4 && caption.startsWith(phrase + '與'));
    };
    const scores = sections.map(s => {
      const heading = normalize(s.heading);
      const line = normalize(s.text);
      return terms.reduce((sum,t) => sum + (heading.includes(t) ? 5 : 0)
        + (line.includes(t) ? 3 : 0), matchesDiagram(s) ? 24 : 0);
    });
    const best = Math.max(...scores);
    const section = sections[scores.indexOf(best)];
    const {text, heading, diagram} = section;
    const target = diagram && matchesDiagram(section) ? diagram : undefined;
    const index = Math.max(0, ...terms.map(t => normalize(text).indexOf(t))) || 0;
    const start = Math.max(0, index-18);
    const snippet = target ? heading + ' · ' + target.title :
      (start ? '…' : '') + text.slice(start, start + 82)
      + (text.length > start+82 ? '…' : '');
    const score = terms.reduce((n,t) => n + (normalizedTitle.includes(t) ? 12 : 0)
      + (normalizedLabel.includes(t) ? 10 : 0), best)
      + (normalizedLabel === phrase ? 100 : 0)
      + (normalizedTitle.includes(phrase) ? 18 : 0);
    const path = target ? id + '#' + encodeURIComponent(target.anchor) : id;
    return [{id, path, title, label, category, snippet, score}];
  }).sort((a,b) => b.score-a.score).slice(0,14);
}

export default function SearchBar() {
  const dialog = useRef<HTMLDialogElement>(null);
  const field = useRef<HTMLInputElement>(null);
  const [articles,setArticles] = useState<Entry[]>([]);
  const [failed,setFailed] = useState(false);
  const [query,setQuery] = useState('');
  const [current,setCurrent] = useState(0);
  const [isMac,setIsMac] = useState(true);
  const history = useHistory();
  const docsPath = useBaseUrl('/docs/');
  const matches = useMemo(() => search(articles, query), [articles,query]);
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
    <button className={styles.trigger} type="button" onClick={open} aria-label="搜尋文件" aria-haspopup="dialog">
      <Search size={18}/><span>搜尋文件</span><kbd>{isMac?'⌘ K':'Ctrl K'}</kbd>
    </button>
    <dialog className={styles.dialog} ref={dialog} aria-label="搜尋學習中心" onClick={e => {
      if (e.target === dialog.current) dialog.current.close();
    }}>
      <div className={styles.panel}>
        <div className={styles.field}>
          <Search size={22}/>
          <input ref={field} type="search" aria-label="搜尋關鍵字" placeholder="輸入關鍵字或技術名詞" value={query}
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
                history.push(docsPath + matches[current].path);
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
              <p role="status">找不到相關文章。可縮短關鍵字，或改用英文技術名詞。</p> :
              <><span className={styles.announcement} role="status">共顯示 {matches.length} 篇，已選取 {matches[current].title}</span>
                {matches.map((item,i) => <Link key={item.id} to={'/docs/' + item.path} id={'doc-result-'+i}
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
