import React from 'react';
import Layout from '@theme/Layout';
import Link from '@docusaurus/Link';
import useDocusaurusContext from '@docusaurus/useDocusaurusContext';
import {ArrowRight, ArrowUpRight, BookOpen, Bot, Database, Network, Workflow, Files, SquareTerminal, ShieldCheck, Play} from 'lucide-react';
import AgentDiagram from '../components/AgentDiagram';
import course from '../../course.json';
import styles from './index.module.css';

const phases = [
  {title: 'AI Agent 基礎', icon: Bot, tone: 'mint', detail: '學習 Prompt、Structured Outputs 和 Tool Calling，將自然語言轉成 JSON 任務。'},
  {title: 'RAG 知識檢索', icon: Database, tone: 'blue', detail: '整理 CMS 文件，建立能檢索內容、引用來源的問答助手。'},
  {title: 'MCP 工具開發', icon: Network, tone: 'purple', detail: '用 TypeScript 建立 MCP Server，把既有 CMS API 包裝成 create_page 工具。'},
  {title: 'Agent 工作流程', icon: Workflow, tone: 'orange', detail: '用同一個入口分流查詢與建頁，串連驗證、預覽與人工批准。'},
  {title: '批量建立頁面', icon: Files, tone: 'blue', detail: '匯入 Excel 的 10 筆產品資料，預覽每一頁並處理部分失敗。'},
  {title: '上線準備', icon: ShieldCheck, tone: 'mint', detail: '驗證租戶隔離、工具權限和重試行為，加入監控及稽核紀錄。'},
];

export default function Home() {
  const {siteConfig} = useDocusaurusContext();
  return <Layout title={siteConfig.title} description={siteConfig.tagline} noFooter={false}>
    <main className={styles.home}>
      <section className={styles.hero}>
        <div className={styles.inner}>
          <div className={styles.intro}>
            <div className={styles.eyebrow}><BookOpen size={17} strokeWidth={2}/> 開發者學習指南</div>
            <h1>CMS AI Agent<br/><span>Learning Center</span></h1>
            <p lang="en">{siteConfig.tagline}</p>
            <div className={styles.actions}>
              <Link className="action primary" to="/docs/introduction/overview">開始學習 <ArrowRight size={18}/></Link>
              <Link className="action secondary" to="/docs/workflow/bulk-page-creation"><SquareTerminal size={18}/>實戰專案</Link>
            </div>
          </div>
          <div className={styles.graphic}><AgentDiagram/></div>
        </div>
      </section>

      <section className={styles.content} aria-labelledby="route">
        <div className={styles.sectionHead}>
          <h2 id="route">學習路線</h2>
          <Link className={styles.more} to="/docs/introduction/learning-roadmap">完整學習路線 <ArrowRight size={16}/></Link>
        </div>
        <div className={styles.phases}>
          {phases.map(({icon: Icon, title, detail, tone}, i) => (
            <Link key={title} className={styles.phase} to={'/docs/' + course[8].docs[i+1]}>
              <div className={styles.top}>
                <span className={styles[tone]}><Icon size={24} strokeWidth={1.8}/></span>
                <span className={styles.number}>PHASE 0{i + 1}</span>
                <ArrowUpRight size={19} className={styles.arrow}/>
              </div>
              <h3>{title}</h3><p>{detail}</p>
            </Link>
          ))}
        </div>
        <div className={styles.project}>
          <div>
            <div className={styles.kicker}>實戰練習</div>
            <h2>CMS Bulk Page Creation Agent</h2>
            <p>先在<Link to="/assistant">統一入口</Link>試問手冊，再從 Excel 建立 10 份產品草稿，逐筆核對結果。</p>
          </div>
          <Link to="/lab" className="action primary"><Play size={16}/>開啟模擬器</Link>
        </div>
        <div className={styles.sectionHead}><h2>章節索引</h2><span>{course.length} 章 ／ {course.flatMap(s => s.docs).length} 篇文章</span></div>
        <div className={styles.directory}>
          {course.map(({name, en, docs}, index) => <Link key={name} to={'/docs/' + docs[0]}>
            <span className={styles.number}>{String(index+1).padStart(2,'0')}</span>
            <strong>{name}</strong><span lang="en">{en}</span><ArrowRight size={16}/>
          </Link>)}
        </div>
      </section>
    </main>
  </Layout>;
}
