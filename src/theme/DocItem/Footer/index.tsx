import React, {useEffect, useState} from 'react';
import {useDoc} from '@docusaurus/plugin-content-docs/client';
import {CheckCircle2, Circle} from 'lucide-react';
import course from '../../../../course.json';

const lessonIds = course.flatMap(c => c.docs);
const key = 'cms-ai-agent.completed.v1';

export default function LessonFooter() {
  const {metadata:{id}} = useDoc();
  const [done, setDone] = useState<string[]>([]);
  const [saved,setSaved] = useState(true);
  useEffect(() => {
    const load = () => {
      try {
        const list: unknown = JSON.parse(localStorage.getItem(key) || '[]');
        if (Array.isArray(list)) setDone(lessonIds.filter(item=>list.includes(item)));
      } catch { setSaved(false); }
    };
    load();
    window.addEventListener('storage',load);
    return ()=>window.removeEventListener('storage',load);
  }, [id]);
  const complete = done.includes(id);
  function mark() {
    const updated = complete ? done.filter(x=>x!==id) : [...done,id];
    setDone(updated);
    try {localStorage.setItem(key,JSON.stringify(updated));} catch { setSaved(false); }
  }
  return <footer className="reading-progress">
    <button type="button" aria-pressed={complete} onClick={mark}>
      {complete ? <CheckCircle2 size={18}/> : <Circle size={18}/>}
      {complete ? '已完成本篇' : '標記為已讀'}
    </button>
    <span aria-live="polite">{saved?'此瀏覽器已讀':'無法儲存進度'}　{done.length} / {lessonIds.length}</span>
  </footer>;
}
