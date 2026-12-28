import React,{useId,useState} from 'react';
import styles from './FrameworkGuide.module.css';

const signals=[
  ['integrations','要比較多個模型供應商，並共用工具及中介層。'],
  ['durability','跨日審批有多個分支，現有工作流難以可靠恢復。'],
  ['separation','實測顯示不同專業的上下文互相干擾，縮減工具後仍未改善。'],
] as const;
type Signal=typeof signals[number][0];

export default function FrameworkGuide(){
  const id=useId();
  const [state,set]=useState<Record<Signal,boolean>>({integrations:false,durability:false,separation:false});
  return <section className={styles.exercise} aria-labelledby={id}>
    <fieldset>
      <legend id={id}>哪些需求已經有證據支持？</legend>
      {signals.map(([key,label])=><label key={key}>
        <input type="checkbox" checked={state[key]}
          onChange={e=>set({...state,[key]:e.target.checked})}/>
        <span>{label}</span>
      </label>)}
    </fieldset>
    <div className={styles.result} aria-live="polite" aria-atomic="true">
      <strong>建議先做的比較</strong>
      <p>{state.integrations
        ?'以同一份手冊和任務合約比較 LangChain 與原有 SDK 適配器，核實每個模型的結構化輸出和工具參數。'
        :'模型層沿用 OpenAI Agents SDK。由服務端分流，單次抽取也可直接用 Responses API。'}</p>
      <p>{state.durability
        ?'拿同一個跨日批准案例比較 LangGraph 和現有工作流。中止程序再恢復，驗證不會重送已提交項。'
        :'由現有後端管理任務和批准。先證明一筆建頁可核對，再重用於批次。'}</p>
      <p>{state.separation
        ?'用相同保留集比較單一 Agent 和一個唯讀專家。只有分工能改善結果且符合延遲、費用及權限要求時才保留。'
        :'維持單一 Agent。查詢和執行仍有各自的權限和驗收條件。'}</p>
    </div>
    <button type="button" onClick={()=>set({integrations:false,durability:false,separation:false})}>
      還原首版條件
    </button>
  </section>;
}
