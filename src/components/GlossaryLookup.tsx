import React, {useEffect, useId, useRef, useState} from 'react';
import {Search} from 'lucide-react';
import styles from './GlossaryLookup.module.css';

type Term = {term: string; definition: string; url: string};
const normalize = (text: string) => text.normalize('NFKC').toLowerCase().replace(/[\s/·-]+/g, '');

// Use the document's accessible, server-rendered tables as the only source.
// The links already include the deployment base path.
export default function GlossaryLookup() {
  const root = useRef<HTMLDivElement>(null);
  const input = useId();
  const [entries, setEntries] = useState<Term[]>([]);
  const [query, setQuery] = useState('');
  useEffect(() => {
    const rows = root.current?.closest('article')?.querySelectorAll<HTMLTableRowElement>('table tbody tr');
    if (!rows) return;
    setEntries(Array.from(rows).flatMap(row => {
      const link = row.cells[0]?.querySelector('a');
      const definition = row.cells[1]?.textContent?.trim();
      const term = link?.textContent?.trim();
      return term && definition && link ? [{term, definition, url: link.href}] : [];
    }));
  }, []);
  const key = normalize(query);
  const byName = entries.filter(e => normalize(e.term).includes(key));
  const matches = key ? [...byName, ...entries.filter(e =>
    !byName.includes(e) && normalize(e.definition).includes(key))] : [];
  return <div ref={root} className={styles.lookup} role="search" aria-label="詞彙速查">
    <label htmlFor={input}>查找術語</label>
    <div className={styles.control}>
      <Search size={18} aria-hidden="true"/>
      <input type="search" id={input} value={query} onChange={e => setQuery(e.target.value)}
        placeholder="輸入英文、縮寫或中文，例如 MRR、冪等"/>
    </div>
    <small role="status">{!key ? '選取詞彙可回到正式教學。' :
      matches.length ? '符合 ' + matches.length + ' 項，詞名優先。' : '沒有相符的詞彙，可換用簡稱或縮短關鍵字。'}</small>
    {!!matches.length && <ul>{matches.map(({term,definition,url}) =>
      <li key={term}><a href={url}>{term}</a><span>{definition}</span></li>)}</ul>}
  </div>;
}
