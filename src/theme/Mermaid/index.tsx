import React, {useEffect, useRef, useState} from 'react';
import type {Props} from '@theme/Mermaid';
import {Download, Maximize2, Minus, Plus, X} from 'lucide-react';

function centerEntry(panel: HTMLDivElement) {
  const first = panel.querySelector('svg.mermaid-flowchart .node')?.getBoundingClientRect();
  if (first) panel.scrollLeft += first.left + first.width / 2 - panel.getBoundingClientRect().left - panel.clientWidth / 2;
}

// Only SVG compiled from the site's own MDX. Move the image to a native
// dialog while keeping its original layout box and a single set of SVG IDs.
export default function Mermaid({value:svg}: Props) {
  const frame = useRef<HTMLDivElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const [box,setBox] = useState<{width:number;height:number} | null>(null);
  const [narrow,setNarrow] = useState(false);
  const [inlineFit,setInlineFit] = useState(false);
  const [zoom,setZoom] = useState(1);
  const expanded = !!box;
  const natural = Number(svg.match(/viewBox="[^ ]+ [^ ]+ ([\d.]+) /)?.[1]) || 680;
  const readingWidth = Math.round(natural * .76);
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
      if (needsScroll && !inlineFit && !el.scrollLeft) centerEntry(el);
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
      <button type="button" onClick={open}><Maximize2 size={15}/>放大圖表</button>
    </div>
    <div ref={frame} className="diagram-scroll" tabIndex={clipped?0:undefined}>
      {box ? <div aria-hidden="true" style={box}/> : picture}
    </div>
    <dialog ref={dialog} className="diagram-dialog" onClose={()=>setBox(null)} aria-label="放大圖表">
      <div className="diagram-controls">
        <button type="button" disabled={zoom<=.5} onClick={()=>setZoom(x=>Math.max(.5,x-.25))} aria-label="縮小"><Minus size={17}/></button>
        <span aria-live="polite">{Math.round(zoom*100)}%</span>
        <button type="button" disabled={zoom>=3} onClick={()=>setZoom(x=>Math.min(3,x+.25))} aria-label="放大"><Plus size={17}/></button>
        <button type="button" onClick={fit}>符合寬度</button>
        <button type="button" onClick={()=>dialog.current?.close()} aria-label="關閉圖表"><X size={19}/></button>
      </div>
      <div className="diagram-scroll" tabIndex={0}>{expanded && picture}</div>
    </dialog>
  </figure>;
}
