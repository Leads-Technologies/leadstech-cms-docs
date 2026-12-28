import React from 'react';
import {useDoc} from '@docusaurus/plugin-content-docs/client';
import {CheckCircle2, Circle} from 'lucide-react';
import {lessonIds, useReadingProgress} from '../../../learning/progress';

export default function LessonFooter() {
  const {metadata: {id}} = useDoc();
  const {done, saved, toggle} = useReadingProgress();
  const complete = done.includes(id);
  return <footer className="reading-progress">
    <button type="button" aria-pressed={complete} onClick={() => toggle(id)}>
      {complete ? <CheckCircle2 size={18}/> : <Circle size={18}/>}
      {complete ? '已完成本篇' : '標記為已讀'}
    </button>
    <span aria-live="polite">{saved ? '此瀏覽器已讀' : '無法儲存進度'}　{done.length} / {lessonIds.length}</span>
  </footer>;
}
