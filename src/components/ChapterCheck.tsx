import React, {useId,useState} from 'react';
import Link from '@docusaurus/Link';
import {useDoc} from '@docusaurus/plugin-content-docs/client';
import {CheckCircle2,ArrowRight,RefreshCcw} from 'lucide-react';
import {checks} from '../learning/checks';
import s from './ChapterCheck.module.css';

export default function ChapterCheck() {
  const {metadata:{id}}=useDoc();
  const questions=checks[id];
  const prefix=useId();
  const [answers,setAnswers]=useState<number[]>([]);
  const [index,setIndex]=useState(0);
  if(!questions?.length) throw new Error('找不到本章練習 '+id);
  const {question,options,correct,why,review}=questions[index];
  const chosen=answers[index];
  const checked=chosen!==undefined;
  const last=index===questions.length-1;
  const score=answers.filter((n,i)=>n===questions[i].correct).length;
  function next() {
    if (last) setAnswers([]);
    setIndex(last?0:index+1);
  }
  return <section aria-label="情境練習" className={s.panel}>
    <div className={s.counter}>第 {index+1} 題 ／ 共 {questions.length} 題</div>
    <fieldset key={index}>
      <legend>{question}</legend>
      {options.map((option,i)=>
        <label key={i} className={checked ? (correct===i?s.correct:chosen===i?s.incorrect:s.other) : undefined}>
          <input type="radio" name={prefix} value={i} checked={chosen===i} disabled={checked}
            onChange={()=>setAnswers(a=>[...a,i])}/>
          <span>{option}</span>
          {checked && correct===i && <CheckCircle2 size={17} aria-hidden/>}
        </label>)}
    </fieldset>
    <div aria-live="polite" aria-atomic="true">
      {checked && <div className={s.feedback}>
        <strong>{chosen===correct?'答對了。':'建議選擇「'+options[correct]+'」。'}</strong>
        {why}
        {last && <span>本章答對 {score} / {questions.length} 題。</span>}
      </div>}
    </div>
    {checked && <div className={s.actions}>
      <Link to={'/docs/'+review}>重溫相關內容</Link>
      <button className="action secondary" type="button" onClick={next}>
        {last?<>重新練習 <RefreshCcw size={16}/></>:<>下一題 <ArrowRight size={16}/></>}
      </button>
    </div>}
  </section>;
}
