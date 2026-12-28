import React, {useId, useState} from 'react';
import styles from './DecisionMatrix.module.css';

const criteria = ['答案品質', '延遲', '恢復能力', '成本', '維運'];
const initial = [30, 15, 25, 15, 15];
const choices = [
  {label: 'A　既有後端', scores: [4, 5, 3, 5, 4], eligible: true},
  {label: 'B　獨立工作系統', scores: [5, 4, 5, 3, 3], eligible: true},
  {label: 'C　共用快取', scores: [5, 5, 5, 5, 4], eligible: false},
];

export default function DecisionMatrix() {
  const title = useId();
  const [weights, setWeights] = useState(initial);
  const total = weights.reduce((s, w) => s + w, 0);
  const results = choices.map(c => ({
    ...c, points: c.scores.reduce((s, v, i) => s + v * weights[i], 0),
  }));
  const best = Math.max(...results.filter(c => c.eligible).map(c => c.points));
  const leaders = results.filter(c => c.eligible && c.points === best);
  return <section aria-labelledby={title} className={styles.exercise}>
    <h3 id={title}>調整權重，觀察選擇如何改變</h3>
    <p>數值按總和正規化。先把恢復能力降至 15，再把成本調至 25。</p>
    <div className={styles.sliders}>
      {criteria.map((c, i) => <label key={c}>
        {c}
        <input type="range" min={0} max={50} step={5} aria-label={c + '權重'} value={weights[i]}
          onChange={event => {
            const weight = event.currentTarget.valueAsNumber;
            setWeights(previous => previous.map((w, j) => i === j ? weight : w));
          }}/>
        <span>{weights[i]}</span>
      </label>)}
    </div>
    <div className={styles.result} role="status" aria-atomic="true">
      {results.map(c => <div className={styles.score} key={c.label}>
        <span>{c.label}</span>
        <div aria-hidden="true"><i className={c.eligible ? styles.bar : styles.excluded}
          style={{width: (total ? 20 * c.points / total : 0) + '%'}}/></div>
        <strong>{total ? (c.points / total).toFixed(2) : '—'}</strong>
      </div>)}
      <p>{!total ? '請至少保留一項非零權重。' : leaders.length === 1
        ? '合格方案中得分較高的是 ' + leaders[0].label + '。'
        : '合格方案同分。請比較轉換和回退成本。'}</p>
      <small>C 未通過租戶隔離，不能入選。分數只用來演示否決條件。</small>
    </div>
    <button type="button" onClick={() => setWeights(initial)}>還原權重</button>
  </section>;
}
