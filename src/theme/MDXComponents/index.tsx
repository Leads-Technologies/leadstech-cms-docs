import React, {useEffect, useId, useRef, useState, type ComponentProps} from 'react';
import MDXComponents from '@theme-original/MDXComponents';

function ScrollTable(props:ComponentProps<'table'>) {
  const hint=useId();
  const table=useRef<HTMLTableElement>(null);
  const [overflow,setOverflow]=useState(false);
  useEffect(()=>{
    const el=table.current;
    if (!el) return;
    const observer=new ResizeObserver(()=>setOverflow(el.scrollWidth>el.clientWidth+1));
    observer.observe(el);
    if (el.tHead) observer.observe(el.tHead);
    return ()=>observer.disconnect();
  },[]);
  return <>
    {overflow && <small id={hint} className="wide-hint">表格可橫向捲動。以 Tab 聚焦後用左右方向鍵，Home 與 End 跳至兩端。</small>}
    <table {...props} ref={table} tabIndex={overflow?0:props.tabIndex} aria-describedby={overflow?hint:props['aria-describedby']}
      onKeyDown={e=>{
        props.onKeyDown?.(e);
        if(!overflow || e.defaultPrevented || e.currentTarget!==e.target || e.metaKey || e.ctrlKey || e.altKey || e.shiftKey) return;
        const el=e.currentTarget;
        const step=Math.max(48,Math.floor(el.clientWidth*.6));
        const targets:Record<string,number>={Home:0,End:el.scrollWidth,ArrowLeft:el.scrollLeft-step,ArrowRight:el.scrollLeft+step};
        if (Object.hasOwn(targets,e.key)) {
          e.preventDefault();
          el.scrollLeft=targets[e.key];
        }
      }}/>
  </>;
}
export default {...MDXComponents,table:ScrollTable};
