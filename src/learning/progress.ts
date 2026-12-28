import {useEffect, useState} from 'react';
import course from '../../course.json';
import migration from '../../curriculum/migration.json';

export const lessonIds = course.flatMap(part => part.docs);
const primary = new Map(migration.map(({fromId, to}) => [fromId, to]));
const key = 'ai-agent-engineering.completed.v2';
const legacyKey = 'cms-ai-agent.completed.v1';

// A split lesson counts towards its primary replacement only. A merge counts once.
// Read the old store until the first edit, leaving the original key untouched.
export function readProgress(store: Pick<Storage, 'getItem'>): string[] {
  const current = store.getItem(key);
  const saved: unknown = JSON.parse(current ?? store.getItem(legacyKey) ?? '[]');
  if (!Array.isArray(saved)) return [];
  const done = new Set(saved.map(id => current === null ? primary.get(id) : id));
  return lessonIds.filter(id => done.has(id));
}

export function useReadingProgress() {
  const [done, setDone] = useState<string[]>([]);
  const [saved, setSaved] = useState(true);
  useEffect(() => {
    function load(event?: StorageEvent) {
      if (event?.key && event.key !== key && event.key !== legacyKey) return;
      try {
        setDone(readProgress(localStorage));
        setSaved(true);
      } catch { setSaved(false); }
    }
    load();
    window.addEventListener('storage', load);
    return () => window.removeEventListener('storage', load);
  }, []);
  function toggle(id: string) {
    const updated = done.includes(id) ? done.filter(item => item !== id) : [...done, id];
    setDone(updated);
    try {
      localStorage.setItem(key, JSON.stringify(updated));
      setSaved(true);
    } catch { setSaved(false); }
  }
  return {done, saved, toggle};
}
