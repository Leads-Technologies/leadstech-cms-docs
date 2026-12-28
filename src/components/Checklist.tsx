import React, {Children, isValidElement, useEffect, useState, type ReactNode} from 'react';
import {useDoc} from '@docusaurus/plugin-content-docs/client';
import styles from './Checklist.module.css';

type Props = {label: string; remember?: boolean; children: ReactNode};

// Each MDX paragraph is one check. Keep Markdown links and inline code intact.
export default function Checklist({label, remember = false, children}: Props) {
  const {metadata: {id}} = useDoc();
  const items = Children.toArray(children).flatMap(child =>
    isValidElement<{children: ReactNode}>(child) ? [child.props.children] : []);
  const key = 'ai-agent-engineering.checklist.v1.' + id + '.' + label;
  const [checked, setChecked] = useState<number[]>([]);
  const [saved, setSaved] = useState(true);
  useEffect(() => {
    if (!remember) return;
    try {
      const progress: unknown = JSON.parse(localStorage.getItem(key) ?? '[]');
      setChecked(Array.isArray(progress) ? items.map((_, i) => i).filter(i => progress.includes(i)) : []);
      setSaved(true);
    } catch { setSaved(false); }
  }, [remember, key, items.length]);

  function change(next: number[]) {
    setChecked(next);
    if (!remember) return;
    try {
      if (next.length) localStorage.setItem(key, JSON.stringify(next));
      else localStorage.removeItem(key);
      setSaved(true);
    } catch { setSaved(false); }
  }

  return <section aria-label={label} className={styles.panel}>
    <header>
      <span role="status">已核對 {checked.length} / {items.length} 項
        {remember && <small>{saved ? '保存在此瀏覽器' : '無法儲存進度'}</small>}
      </span>
      <button type="button" disabled={!checked.length} onClick={() => change([])}>清除勾選</button>
    </header>
    {items.map((item, i) =>
      <label key={i}>
        <input type="checkbox" checked={checked.includes(i)} onChange={event =>
          change(event.currentTarget.checked ? [...checked, i] : checked.filter(n => n !== i))}/>
        <span>{item}</span>
      </label>
    )}
  </section>;
}
