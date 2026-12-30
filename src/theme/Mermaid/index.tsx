import React, {useEffect, useRef, useState} from 'react';
import type {Props} from '@theme/Mermaid';
import {Download, Maximize2, Minus, Plus, X} from 'lucide-react';

function centerEntry(panel: HTMLDivElement) {
  const first = panel.querySelector('svg.mermaid-flowchart .node')?.getBoundingClientRect();
  if (first) panel.scrollLeft += first.left + first.width / 2 - panel.getBoundingClientRect().left - panel.clientWidth / 2;
}

// Only SVG compiled from the site's own MDX. Move the image to a native
// dialog while keeping its original layout box and a single set of SVG IDs.
export default function Mermaid({value}: Props) {
  const {svg,steps}=React.useMemo(()=>JSON.parse(value) as {svg:string;steps:string[]},[value]);
  const frame = useRef<HTMLDivElement>(null);
  const expandButton = useRef<HTMLButtonElement>(null);
  const origin = useRef({left:0,top:0});
  const entryPlaced = useRef(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const [box,setBox] = useState<{width:number;height:number} | null>(null);
  const [narrow,setNarrow] = useState(false);
  const [inlineFit,setInlineFit] = useState(false);
  const [zoom,setZoom] = useState(1);
  const expanded = !!box;
  const natural = Number(svg.match(/viewBox="[^ ]+ [^ ]+ ([\d.]+) /)?.[1]) || 680;
  const readingWidth = Math.ceil(natural * .91);
  const summary=svg.match(/<desc[^>]*>([^<]+)<\/desc>/)?.[1] || '';
  const description=summary.replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&amp;/g,'&');
  const clipped = narrow && !inlineFit;
  useEffect(() => {
    if (expanded) {
      const panel = dialog.current?.querySelector<HTMLDivElement>('.diagram-scroll');
      if (panel) {
        panel.scrollTo(0,0);
        centerEntry(panel);
      }
      return;
    }
    const el = frame.current;
    if (!el) return;
    // Base the toggle on available space, even while the SVG is fitted.
    const observer = new ResizeObserver(([{contentRect}])=>{
      const needsScroll = contentRect.width + 1 < readingWidth;
      setNarrow(needsScroll);
      // The far left is a valid reading position, including after closing
      // the modal. Recreating this observer is not a new initial placement.
      if (needsScroll && !inlineFit && !entryPlaced.current) {
        centerEntry(el);
        entryPlaced.current=true;
      }
    });
    observer.observe(el);
    return ()=>observer.disconnect();
  },[expanded,inlineFit,readingWidth]);

  const title=svg.match(/<title[^>]*>([^<]+)<\/title>/)?.[1] || '架構圖';
  function download() {
    const url=URL.createObjectURL(new Blob([svg],{type:'image/svg+xml;charset=utf-8'}));
    const link=document.createElement('a');
    link.href=url;
    link.download=title.replace(/[^a-zA-Z0-9一-鿿_-]/g,'-')+'.svg';
    link.click();
    window.setTimeout(()=>URL.revokeObjectURL(url),1000);
  }
  function open() {
    const body = frame.current?.firstElementChild;
    if (!body) return;
    entryPlaced.current=true;
    origin.current={left:frame.current?.scrollLeft||0,top:frame.current?.scrollTop||0};
    setBox({width:body.clientWidth,height:body.clientHeight});
    setZoom(Math.max(1,Math.min(1.5,Math.floor(window.innerWidth*.88/natural*4)/4)));
    dialog.current?.showModal();
  }
  function fit() {
    const panel=dialog.current?.querySelector('.diagram-scroll');
    if(panel) setZoom(Math.min(3,(panel.clientWidth-32)/natural));
  }
  // Resizing the sidebar should not replace the diagram's DOM.
  const picture = React.useMemo(()=><div className="diagram-body"
    style={expanded ? {width:natural * zoom} : {minWidth:inlineFit ? 0 : readingWidth}}
    dangerouslySetInnerHTML={{__html:svg}}/>,[svg,natural,expanded,zoom,inlineFit,readingWidth]);
  return <figure className="diagram">
    <div className="diagram-controls">
      <strong>{title}</strong>
      {clipped && <span>可左右捲動</span>}
      {narrow && <button type="button" onClick={()=>setInlineFit(fit=>!fit)}>
        {inlineFit ? '分段閱讀' : '顯示全圖'}
      </button>}
      <button type="button" onClick={download} aria-label="下載 SVG"><Download size={15}/>SVG</button>
      <button ref={expandButton} type="button" aria-haspopup="dialog" onClick={open}><Maximize2 size={15}/>放大圖表</button>
    </div>
    <details className="diagram-description">
      <summary>文字說明與逐項關係（{steps.length}）</summary>
      <p>{description}</p>
      <ol>{steps.map((step,i)=><li key={i}>{step}</li>)}</ol>
    </details>
    {narrow && inlineFit && <div className="diagram-description"><small>全圖用來看流程方向。按「分段閱讀」還原字級，或按「放大圖表」逐段查看。</small></div>}
    <div ref={frame} className="diagram-scroll" tabIndex={clipped?0:undefined}
      role={clipped?'region':undefined} aria-label={clipped?title+'，可橫向捲動':undefined}
      onKeyDown={e=>{
        if(!clipped || e.currentTarget!==e.target || e.metaKey || e.ctrlKey || e.altKey || e.shiftKey) return;
        const el=e.currentTarget;
        if(!['Home','End','ArrowRight','ArrowLeft'].includes(e.key)) return;
        e.preventDefault();
        el.scrollLeft=e.key==='Home'?0:e.key==='End'?el.scrollWidth:el.scrollLeft+(e.key==='ArrowRight'?72:-72);
      }}>
      {box ? <div aria-hidden="true" style={box}/> : picture}
    </div>
    <dialog ref={dialog} className="diagram-dialog" onClose={()=>{
      setBox(null);
      requestAnimationFrame(()=>{
        frame.current?.scrollTo(origin.current);
        expandButton.current?.focus({preventScroll:true});
      });
    }} aria-label="放大圖表">
      <div className="diagram-controls">
        <button type="button" disabled={zoom<=.5} onClick={()=>setZoom(x=>Math.max(.5,x-.25))} aria-label="縮小"><Minus size={17}/></button>
        <span aria-live="polite">{Math.round(zoom*100)}%</span>
        <button type="button" disabled={zoom>=3} onClick={()=>setZoom(x=>Math.min(3,x+.25))} aria-label="放大"><Plus size={17}/></button>
        <button type="button" onClick={fit}>符合寬度</button>
        <button type="button" onClick={()=>dialog.current?.close()} aria-label="關閉圖表"><X size={19}/></button>
      </div>
      <div className="diagram-scroll" role="region" aria-label={title} tabIndex={0}>{expanded && picture}</div>
    </dialog>
  </figure>;
}
