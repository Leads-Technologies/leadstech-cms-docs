import React from 'react';
import Layout from '@theme/Layout';
import Link from '@docusaurus/Link';
import {ArrowRight,ArrowUpRight,Blocks,BookOpen,Boxes,Braces,Database,GitBranch,Map,Network,PenLine,ServerCog,ShoppingBag,Waypoints} from 'lucide-react';
import RequestMap from '../components/RequestMap';
import groups from '../../navigation.json';
import figures from '@generated/cms-search/default/figures.json';
import styles from './index.module.css';

import {homeTopics} from '../home';
import registration from '../../data/registration.json';

const icons:Record<string,typeof Network>={Network,Database,PenLine,Braces,Waypoints,Blocks,ShoppingBag,ServerCog};
const topics=homeTopics(groups);
const version=registration.core.slice(0,8);
export default function Home() {
  return <Layout title="架構與開發手冊" description="從 LeadsTech CMS 的多站架構、編輯與審批，到 API、MCP、商務與維運。">
    <main className={styles.home}>
      <div className={styles.top}><div className={styles.hero}>
        <div>
          <Link className={styles.version} to="/docs/operations/reference"><GitBranch size={15}/> CMS CORE <span>{version}</span></Link>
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
        <aside className={styles.snapshot}>
          <b>Core {version} 操作提示</b>
          <span>內容模型歷史可能跨站可見。暫停移除含私有變體的站點、正式語意搜尋及 AI 寫入。唯讀試點只限隔離示範資料。</span>
          <Link to="/docs/operations/known-issues">已知問題與修復清單<ArrowRight size={15}/></Link>
        </aside>
        <div className={styles.heading}><h2>按主題查閱</h2><span>{groups.length} 個主題　/　{groups.flatMap(g=>g.docs).length} 篇文件</span></div>
        <div className={styles.grid}>
          {topics.map(({name,start,links,icon,summary})=>{
            const Icon=icons[icon];
            return <section key={name} className={styles.tile}>
              <Link to={'/docs/'+start}><div><Icon size={23}/><ArrowUpRight size={17}/></div>
                <h3>{name}</h3><p>{summary}</p></Link>
              <div>{links.map(({label,doc})=><Link key={doc} to={'/docs/'+doc}>{label}<ArrowRight size={13}/></Link>)}</div>
            </section>
          })}
        </div>
        <section className={styles.deep}>
          <div><Boxes size={24}/><h2>查閱介面合約</h2></div>
          <div>
            {[
              ['api/explorer?kind=http','HTTP','1,122 組註冊及具名路徑'],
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
