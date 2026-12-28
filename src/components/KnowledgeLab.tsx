import React, {useState} from 'react';
import {BookOpen, Search} from 'lucide-react';
import useBaseUrl from '@docusaurus/useBaseUrl';
import styles from './KnowledgeLab.module.css';

import {retrieveLesson} from '../lab/knowledge';

const questions = ['如何建立新頁面？','怎樣新增英文版？','可上傳哪些圖片？','如何設定用戶權限？','圖片容量上限是多少？','How to manage media assets?'];

export default function KnowledgeLab() {
  const [query,setQuery] = useState(questions[0]);
  const [canRead,setCanRead] = useState(true);
  const [submitted, setSubmitted] = useState(questions[0]);
  const guide = useBaseUrl('/samples/editor-guide.md');
  const {allowed,hits,insufficient}=retrieveLesson(submitted,canRead);
  return <section className={styles.lab} aria-label="檢索練習">
    <header><BookOpen size={19}/> 本機檢索練習</header>
    <p>用八維教學向量搜尋四段虛構手冊。改用另一種語言或詢問容量上限，對照餘弦相似度和實際引用。瀏覽器只用本機規則核對可回答的問法。</p>
    <div className={styles.presets}>
      {questions.map(q=><button key={q} type="button" onClick={()=>{setQuery(q);setSubmitted(q);}}>{q}</button>)}
    </div>
    <form onSubmit={e=>{e.preventDefault();setSubmitted(query.trim());}}>
      <input aria-label="教學手冊問題" value={query} required maxLength={160} onChange={e=>setQuery(e.target.value)}/>
      <button className="action primary" disabled={!query.trim()}><Search size={16}/>檢索</button>
    </form>
    <label><input type="checkbox" checked={canRead} onChange={e=>setCanRead(e.target.checked)}/> 模擬擁有《編輯指南 v3》閱讀權</label>
    <div className={styles.result} aria-live="polite">
      <div>可讀 {allowed.length} 節　／　命中 {hits.length} 節</div>
      <strong>{submitted}</strong>
      {insufficient ? <p>目前可用的證據不足以直接回答，請補充問題或查閱對應規範。</p> : <p>{hits[0].text}</p>}
      {hits.map((hit,i)=><div key={hit.label}>
        {insufficient||i>0?'相關片段，未用作答案':'來源'}　<a href={guide} download>編輯指南 v3 ／ {hit.label}</a>　行 {hit.line}　cosine {hit.score.toFixed(4)}
      </div>)}
    </div>
  </section>;
}
