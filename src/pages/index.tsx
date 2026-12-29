import React from 'react';
import Layout from '@theme/Layout';
import Link from '@docusaurus/Link';
import {ArrowRight,ArrowUpRight,Blocks,BookOpen,Boxes,Braces,Database,GitBranch,Map,Network,PenLine,ServerCog,ShoppingBag,Waypoints} from 'lucide-react';
import RequestMap from '../components/RequestMap';
import groups from '../../navigation.json';
import figures from '@generated/cms-search/default/figures.json';
import styles from './index.module.css';

const sections=[
  [Network,'了解元件邊界、請求流向與技術選擇。','程式庫','網域路由'],
  [Database,'由網站與語言樹找到頁面、文章和素材。','內容模型','欄位字典'],
  [PenLine,'追蹤畫布資料如何變成可審批的版本。','範本政策','審批流程'],
  [Braces,'對照 REST、GraphQL 及網站交付合約。','API 索引','Delivery v1'],
  [Waypoints,'接駁現有工具，核對權限、模型與限制。','工具參數','本機驗證'],
  [Blocks,'開發可重用區塊，了解安裝及隔離機制。','內容套件','Code Host'],
  [ShoppingBag,'從商店路由追蹤顧客、結帳與訂單。','結帳付款','訂單操作'],
  [ServerCog,'建立本機環境，驗證變更及排查故障。','測試門檻','故障排查'],
] as const;
const links=[[2,5],[3,8],[1,4],[1,4],[1,2],[1,2],[1,2],[5,7]];
export default function Home() {
  return <Layout title="架構與開發手冊" description="從 LeadsTech CMS 的多站架構、編輯與審批，到 API、MCP、商務與維運。">
    <main className={styles.home}>
      <div className={styles.top}><div className={styles.hero}>
        <div>
          <Link className={styles.version} to="/docs/operations/reference"><GitBranch size={15}/> CMS CORE <span>2f7c632a</span></Link>
          <h1>LeadsTech CMS<br/><em>技術文件</em></h1>
          <p>從一次網站請求，理解整個內容平台。沿着資料流查看每個元件的責任、實作位置與驗證方法。</p>
          <div className={styles.actions}>
            <Link to="/docs/architecture/overview"><BookOpen size={18}/>系統全景<ArrowRight size={17}/></Link>
            <Link to="/docs/architecture/atlas"><Map size={18}/>架構圖集<span>{figures.length}</span></Link>
          </div>
        </div>
        <div className={styles.map}><RequestMap/></div>
      </div></div>
      <div className={styles.container}>
        <div className={styles.heading}><h2>按主題查閱</h2><span>{groups.length} 個主題　/　{groups.flatMap(g=>g.docs).length} 篇文件</span></div>
        <div className={styles.grid}>
          {groups.map(({name,docs},i)=>{
            const [Icon,summary,a,b]=sections[i];
            return <section key={name} className={styles.tile}>
              <Link to={'/docs/'+docs[0]}><div><Icon size={23}/><ArrowUpRight size={17}/></div>
                <h3>{name}</h3><p>{summary}</p></Link>
              <div>{[a,b].map((label,k)=><Link key={label} to={'/docs/'+docs[links[i][k]]}>{label}<ArrowRight size={13}/></Link>)}</div>
            </section>
          })}
        </div>
        <section className={styles.deep}>
          <div><Boxes size={24}/><h2>查閱介面合約</h2></div>
          <div>
            {[
              ['api/explorer?kind=http','HTTP','992 個方法與路徑組合'],
              ['api/explorer?kind=graphql','GraphQL','547 個根欄位'],
              ['api/explorer?kind=resources','資源權限','59 個集合及 9 個全域設定'],
              ['ai/tools','MCP','23 個工具與 365 個參數項目'],
            ].map(([url,label,n])=><Link key={url} to={'/docs/'+url}><b>{label}<ArrowUpRight size={16}/></b><span>{n}</span></Link>)}
          </div>
        </section>
      </div>
    </main>
  </Layout>;
}
