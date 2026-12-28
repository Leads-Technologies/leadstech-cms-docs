import React from 'react';
import {Braces, Database, BrainCircuit, PanelsTopLeft} from 'lucide-react';

// All geometry uses the same 2:1 isometric projection as the logo.
function Plate({y, surface, side, edge, depth = 17}: {
  y: number; surface: string; side: string; edge: string; depth?: number;
}) {
  return <g transform={`translate(300 ${y})`} stroke={edge} strokeWidth="1.15">
    <path d={`M-139 0 v${depth} q0 5 10 10 l112 56 q17 8 34 0 l112-56 q10-5 10-10 V0Z`} fill={side}/>
    <path d="M-129 -10 -17 -66 Q0 -74 17 -66 L129 -10 Q149 0 129 10 L17 66 Q0 74 -17 66 L-129 10 Q-149 0 -129 -10Z" fill={surface}/>
    <path d="M-124 7 -14 62 Q0 69 14 62 L124 7" fill="none" stroke="#fff" strokeOpacity=".84" strokeWidth="2.2"/>
  </g>;
}

function Terminal({x, y, label, Icon}: {x: number; y: number; label: string; Icon: typeof Braces}) {
  return <g transform={`translate(${x} ${y})`}>
    <g filter="url(#softDrop)">
      <rect x="-32" y="-29" width="64" height="60" rx="15" fill="#c4e4de" stroke="#9bcfc6"/>
      <rect x="-32" y="-33" width="64" height="60" rx="15" fill="url(#whiteFace)" stroke="#90c6bf"/>
      <Icon x="-15.5" y="-19" width="31" height="31" color="#087e70" strokeWidth={1.8}/>
    </g>
    <text y="55" textAnchor="middle" fill="currentColor" fontFamily="JetBrains Mono, monospace" fontSize="15" fontWeight="600" letterSpacing=".7">{label}</text>
  </g>;
}

export default function AgentDiagram() {
  return <svg className="agent-figure" viewBox="0 0 600 410" role="img" aria-label="Agent Runtime 連接 LLM、檢索、狀態與工具">
    <defs>
      <linearGradient id="whiteFace" x2=".8" y2="1"><stop stopColor="#fff"/><stop offset="1" stopColor="#effbf9"/></linearGradient>
      <linearGradient id="whiteEdge"><stop stopColor="#d4ede9"/><stop offset=".47" stopColor="#c6e5e1"/><stop offset=".53" stopColor="#a3d0cb"/><stop offset="1" stopColor="#e6faf5"/></linearGradient>
      <linearGradient id="greenFace" x2="1" y2=".9"><stop stopColor="#c9fff2"/><stop offset="1" stopColor="#44dfbc"/></linearGradient>
      <linearGradient id="greenEdge"><stop stopColor="#55debe"/><stop offset=".49" stopColor="#0cc09d"/><stop offset=".52" stopColor="#059d85"/><stop offset="1" stopColor="#2ed5ad"/></linearGradient>
      <linearGradient id="chip" x2="1" y2="1"><stop stopColor="#19bf9c"/><stop offset=".48" stopColor="#048b79"/><stop offset="1" stopColor="#006c64"/></linearGradient>
      <linearGradient id="chipEdge"><stop stopColor="#088777"/><stop offset=".48" stopColor="#046a61"/><stop offset=".52" stopColor="#034d4b"/><stop offset="1" stopColor="#086e63"/></linearGradient>
      <filter id="softDrop" x="-45%" y="-45%" width="190%" height="210%"><feDropShadow dx="0" dy="7" stdDeviation="7" floodColor="#11675c" floodOpacity=".12"/></filter>
      <filter id="shadow" x="-50%" y="-50%" width="200%" height="210%"><feGaussianBlur stdDeviation="12"/></filter>
    </defs>
    <g fill="none" stroke="#62bbae" strokeWidth="1.5">
      <path d="M100 100 H145 L198 126 H256 M500 100 H455 L402 126 H345 M69 257 H123 L209 214 M531 257 H477 L391 214" strokeDasharray="5 5"/>
      <path opacity=".42" d="M58 200 288 85 Q300 79 312 85 L542 200 M123 299 282 378 Q300 387 318 378 L477 299 M300 24V390" strokeDasharray="3 6"/>
      <path opacity=".57" d="M208 239 145 270 185 290V315L219 332 M392 239 455 270 415 290V315L381 332 M288 128 202 85V65L178 53 M312 128 398 85V65L422 53"/>
      {[[145,100],[455,100],[123,257],[477,257],[219,332],[381,332],[178,53],[422,53]].map(([x,y])=>
        <circle key={x} cx={x} cy={y} r="3.7" fill="#f6fffd"/>)}
    </g>
    <path d="M152 269 300 195 448 269 300 348Z" filter="url(#shadow)" fill="#008975" opacity=".22"/>
    <Plate y={250} surface="url(#whiteFace)" side="url(#whiteEdge)" edge="#80bcb3"/>
    <g fill="#078c7a">{[0,1,2].map(n=><ellipse key={n} cx={187+n*10} cy={276+n*5} rx="2.6" ry="2.2"/>)}</g>
    <g fill="none" stroke="#029e88" strokeDasharray="3 3" strokeWidth="1.25">
      {[182,418,245,355].map(x=><path key={x} d={`M${x} ${x===182||x===418?159:190}v95`}/>)}
    </g>
    <Plate y={201} surface="url(#greenFace)" side="url(#greenEdge)" edge="#09af90" depth={13}/>
    <g transform="translate(300 154)">
      <path d="M-118 16 -8 71q8 4 16 0l110-55 L0 7Z" fill="#0b715e" opacity=".25" filter="url(#shadow)"/>
    </g>
    <Plate y={150} surface="url(#whiteFace)" side="url(#whiteEdge)" edge="#78bdb1" depth={15}/>
    <g transform="matrix(1 .5 -1 .5 300 150)" stroke="#6db9af" strokeWidth="1.1" fill="none">
      {[0,90,180,270].map(angle=><g key={angle} transform={`rotate(${angle})`}>
        <path d="M28 -24H39L47 -32H57 M32 -12H54 M32 0H45L55 10 H59 M32 15 H44L54 25 M32 26H40L52 38"/>
        {[[57,-32],[54,-12],[59,10],[54,25],[52,38]].map(([x,y])=><circle key={y} cx={x} cy={y} r="2" fill="#f4fffd"/>)}
        {[-24,-16,-8,0,8,16,24].map(n=><path key={n} stroke="#208878" strokeWidth="3.5" d={`M27 ${n}h12`}/>)}
      </g>)}
    </g>
    <g transform="translate(150 36) scale(.5 .72)">
      <Plate y={134} surface="url(#chip)" side="url(#chipEdge)" edge="#007566" depth={25}/>
    </g>
    <path fill="white" d="M297 106C302 124 311 130 335 133 311 136 302 142 297 160 292 142 283 136 259 133 283 130 292 124 297 106Z"/>
    <path fill="#b5ffea" d="M326 102q2 11 15 12-13 1-15 12-2-11-15-12 13-1 15-12ZM268 142q1 6 9 7-8 1-9 7-1-6-9-7 8-1 9-7Z"/>
    <Terminal x={80} y={100} label="LLM" Icon={BrainCircuit}/>
    <Terminal x={520} y={100} label="RAG" Icon={Database}/>
    <Terminal x={68} y={257} label="STATE" Icon={PanelsTopLeft}/>
    <Terminal x={532} y={257} label="TOOLS" Icon={Braces}/>
    <g stroke="#3bbda2" strokeWidth="1.7" opacity=".7">
      {[[256,49],[375,365],[486,186],[119,353],[131,172],[562,55]].map(([x,y])=><path key={x} d={`M${x-4} ${y}h8m-4-4v8`}/>)}
    </g>
  </svg>;
}
