import React,{useState} from 'react';
import Link from '@docusaurus/Link';
import {ArrowRight,Blocks,Bot,Database,FileText,Globe,KeyRound,Layers,LockKeyhole,Monitor,Network,PenTool,Route,Server,ShieldCheck} from 'lucide-react';
import css from './RequestMap.module.css';

type Node = [typeof Globe,string,string,string];
type Flow = {name:string; nodes:Node[]; title:string; path:string};
const flows:Flow[]=[
  {name:'網站請求',title:'追蹤網站路由',path:'architecture/routing',nodes:[
    [Globe,'訪客','GET /…','瀏覽器發出網站請求，網域及路徑共同決定讀取哪個網站。'],
    [Route,'路由','proxy.ts','代理層辨認網站、商店或後台，先處理轉址和跨站路徑。'],
    [Layers,'語言根','site-roots','網站根目錄將公開網址映射到內容前綴，找出讀取語言及相對路徑。'],
    [Database,'已發佈內容','Payload','一般網站只取已發佈版本，並按需要載入共用區塊及網站版面。'],
    [Monitor,'網頁輸出','React','伺服器渲染區塊。網站沿用編輯器的顯示元件，公開頁不載入 Puck。'],
  ]},
  {name:'儲存草稿',title:'查看儲存流程',path:'editing/editor',nodes:[
    [PenTool,'編輯者','/editor','編輯者打開頁面，畫布顯示目前草稿、範本結構及可編輯內容。'],
    [Blocks,'視覺畫布','Puck','瀏覽器保留畫布元件的類型、識別和屬性，提交 editor data。'],
    [Server,'儲存端點','editor-save','伺服器在 editor-save 讀回原頁，再用 fromEditorData 還原 hero 和 layout。'],
    [ShieldCheck,'寫入檢查','Access · Hooks','權限、文件鎖和版面規則共同決定能否寫入。遇到衝突應先比較新版本。'],
    [Database,'新草稿','PostgreSQL','成功儲存後，公開網站仍讀取已發佈版本。審批與發佈是另外的操作。'],
  ]},
  {name:'MCP 調用',title:'接駁 MCP',path:'ai/mcp',nodes:[
    [Bot,'AI 主機','Host','主機接收使用者要求，決定哪些工具可向模型公開及何時要求人手確認。'],
    [Network,'用戶端','MCP Client','主機內的 Client 初始化連線，列出獲准工具，再以 tools/call 發出請求。'],
    [KeyRound,'MCP 入口','POST /api/mcp','用戶端連接後台網域，以專用金鑰驗證身分。不同金鑰可看到不同工具。'],
    [ShieldCheck,'工具授權','Payload','工具開關、金鑰使用者和文件權限都會影響結果。唯讀帳戶仍可能看到草稿。'],
    [FileText,'工具結果','JSON-RPC','核對文字和逐筆錯誤。試點只開 findPages，可信服務核對公開版本後才可交給模型。'],
  ]},
  {name:'內容交付',title:'閱讀交付合約',path:'api/delivery',nodes:[
    [Server,'外部前端','Server','獨立前端從受信任的伺服器取資料，交付金鑰留在伺服器。'],
    [Route,'交付 API','/api/delivery/v1','按需要讀取網站、頁面、動態條目或支援的集合。'],
    [LockKeyhole,'網站授權','Delivery key','交付金鑰限定網站。讀取預覽還須經獨立的預覽驗證。'],
    [Database,'內容查詢','Payload','處理語言、網站範圍與版本。關鍵字 q 搜尋只針對已發佈條目。'],
    [Layers,'內容回應','JSON','外部前端使用交付資料自行顯示內容，並分開處理預覽和公開快取。'],
  ]},
];

export default function RequestMap(){
  const [active,setActive]=useState(0);
  const [step,setStep]=useState(0);
  const flow=flows[active];
  return <section className={css.panel} aria-label="互動請求流程圖">
    <div className={css.tabs} role="group" aria-label="選擇流程">
      {flows.map((f,i)=><button key={f.name} aria-pressed={active===i} onClick={()=>{setActive(i);setStep(0)}}>{f.name}</button>)}
    </div>
    <div className={css.canvas}>
      <svg aria-hidden="true" viewBox="0 0 600 248" preserveAspectRatio="none">
        <defs><marker id="lt-arr" orient="auto" refX="6" refY="4" markerWidth="7" markerHeight="8"><path d="M0 0 7 4 0 8" fill="none" stroke="#70a7b5" strokeWidth="1.5"/></marker></defs>
        {['M160 65H222','M378 65H440','M520 100V170Q520 184 506 184H415','M258 184H183'].map((d,i)=>
          <path key={d} d={d} markerEnd="url(#lt-arr)" vectorEffect="non-scaling-stroke" fill="none" stroke={step===i+1?'#69e7c3':'#6994a5'} strokeWidth="1.7"/>)}
      </svg>
      {flow.nodes.map(([Icon,name,code],i)=>
        <button key={i} className={css.point} aria-pressed={step===i} onClick={()=>setStep(i)} aria-label={'0'+(i+1)+' '+name+' '+code}>
          <span className={css.no}>0{i+1}</span>
          <Icon size={19}/><b>{name}</b><small>{code}</small>
        </button>)}
    </div>
    <div className={css.caption}>
      <p aria-live="polite"><span>0{step+1}</span>{flow.nodes[step][3]}</p>
      <Link to={'/docs/'+flow.path}>{flow.title}<ArrowRight size={15}/></Link>
    </div>
  </section>
}
