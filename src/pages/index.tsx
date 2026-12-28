import React from 'react';
import Layout from '@theme/Layout';
import Heading from '@theme/Heading';
import Link from '@docusaurus/Link';
import useDocusaurusContext from '@docusaurus/useDocusaurusContext';
import {
  ArrowRight, ArrowUpRight, BookOpen, Bot, BrainCircuit, CheckCircle2, ChevronRight,
  Compass, Database, LibraryBig, MessagesSquare, Network, PanelsTopLeft, Play,
  Scale, ShieldCheck, SquareTerminal, Workflow,
} from 'lucide-react';
import AgentDiagram from '../components/AgentDiagram';
import Download from '../components/Download';
import {lessonIds, useReadingProgress} from '../learning/progress';
import course from '../../course.json';
import styles from './index.module.css';

const icons = [Compass, BrainCircuit, Bot, Database, Network, Workflow, ShieldCheck, PanelsTopLeft,
  SquareTerminal, Scale, MessagesSquare, LibraryBig];
const stages = [
  {title: '入門原理', tone: 'mint'},
  {title: '進階設計', tone: 'blue'},
  {title: '動手實作', tone: 'purple'},
  {title: '工程決策', tone: 'orange'},
];
const sequence = [...new Set(course.map(part => part.stage))];
const [architectureGuide, ...caseIds] = course[8].docs;
const studies = [
  ['基本 LLM 應用', '把對話整理成結構化報告，處理拒答和 API 錯誤。'],
  ['CMS 文件問答', '檢索編輯指南，為答案附上可查證的來源。'],
  ['建立單一頁面', '驗證工具參數、建立草稿並核對回執。'],
  ['MCP 與批量建頁', '預覽 Excel 的十筆資料，經批准後寫入並處理部分失敗。'],
  ['統一 CMS AI Assistant', '在同一段對話中分流文件查詢、單頁與批量操作。'],
];
const number = (index: number) => String(index).padStart(2, '0');
const roadmap = '/docs/overview/learning-roadmap';

export default function Home() {
  const {siteConfig} = useDocusaurusContext();
  const {done} = useReadingProgress();
  const next = lessonIds.find(id => !done.includes(id));
  return <Layout title={siteConfig.title} description={siteConfig.tagline}>
    <main className={styles.home}>
      <section className={styles.hero}>
        <div className={styles.inner}>
          <div className={styles.intro}>
            <div className={styles.eyebrow}><BookOpen size={17}/> 軟件工程師學習指南</div>
            <h1 lang="en">AI Agent Engineering<br/><span>Learning Center</span></h1>
            <p>{siteConfig.tagline.split('。').filter(Boolean).map(line => <span key={line}>{line}。</span>)}</p>
            <div className={styles.actions}>
              <Link className="action primary" to={'/docs/' + lessonIds[0]}>開始學習 <ArrowRight size={18}/></Link>
              <Link className="action secondary" to="#hands-on"><SquareTerminal size={18}/>實戰案例</Link>
            </div>
          </div>
          <div className={styles.graphic}><AgentDiagram/></div>
        </div>
      </section>

      <div className={styles.content}>
        {done.length > 0 && <aside className={styles.progress} aria-label="閱讀進度">
          <CheckCircle2 size={19}/>
          此瀏覽器已讀 {done.length} / {lessonIds.length} 篇
          {next && <Link className={styles.more} to={'/docs/' + next}>繼續閱讀 <ArrowRight size={16}/></Link>}
        </aside>}
        <section aria-labelledby="route">
          <div className={styles.sectionHead}>
            <h2 id="route">學習路線</h2>
            <Link className={styles.more} to={roadmap}>完整學習路線 <ArrowRight size={16}/></Link>
          </div>
          <nav className={styles.stages} aria-label="由入門到進階">
            {sequence.map((name, i) => {
              const start = course.findIndex(part => part.stage === name);
              const end = start + course.filter(part => part.stage === name).length - 1;
              return <Link to={'#part-' + number(start)} key={name}>
                <strong lang="en">{name}</strong>
                <span>{stages[i].title}　{number(start)}{start !== end && '–' + number(end)}</span>
                <ChevronRight size={18}/>
              </Link>;
            })}
          </nav>
          <div className={styles.phases}>
            {course.map(({name, docs, goal, outcome, prereq, stage, en}, i) => {
              const Icon = icons[i];
              const tone = stages[sequence.indexOf(stage)].tone;
              return <Link key={name} className={styles.phase} id={'part-' + number(i)} to={'/docs/' + docs[0]}>
                <div className={styles.top}>
                  <span className={styles[tone]}><Icon size={24} strokeWidth={1.8}/></span>
                  <span className={styles.number}>PART {number(i)}</span>
                  <span className={styles.count}>{docs.length} 篇</span>
                  <ArrowUpRight size={19} className={styles.arrow}/>
                </div>
                <h3>{name}</h3>
                <span className={styles.en} lang="en">{en}</span>
                <p>{goal}</p>
                <dl>
                  <dt>先修</dt><dd>{prereq}</dd>
                  <dt>成果</dt><dd>{outcome}</dd>
                </dl>
              </Link>;
            })}
          </div>
        </section>

        <section className={styles.tracks} aria-labelledby="tracks">
          <div className={styles.sectionHead}>
            <h2 id="tracks">專題路線</h2>
            <span>兩條路線可獨立修讀</span>
          </div>
          <div className={styles.directory}>
            <Link to={roadmap + '#knowledge-retrieval-track'}>
              <Database size={23}/><div><strong lang="en">Knowledge Retrieval Track</strong>
                <p>從 01 的 Context 進入 03，學會追溯來源、評估檢索及拒答。</p></div><ArrowRight size={18}/>
            </Link>
            <Link to={roadmap + '#tool-integration-track'}>
              <Network size={23}/><div><strong lang="en">Tool Integration Track</strong>
                <p>從 02 的 Tool Calling 進入 04，學會整合 REST 和 MCP，設計批准與復原流程。</p></div><ArrowRight size={18}/>
            </Link>
          </div>
        </section>

        <section className={styles.project} aria-labelledby="hands-on">
          <div>
            <div className={styles.kicker}>PART 08　／　TypeScript</div>
            <Heading as="h2" id="hands-on">五個實戰案例</Heading>
            <Link className={styles.more} to={'/docs/' + architectureGuide}>混合型 CMS AI Agent 架構導讀 <ArrowRight size={16}/></Link>
            <p>跟着一則訊息，從 CMS 前端追到意圖分流、文件檢索或批准後的後端寫入。下載<Download path="/samples/cms-ai-agent.zip">練習專案</Download>，安裝後可離線執行，毋須 API 金鑰。</p>
            <div className={styles.actions}>
              <Link to="/assistant" className="action primary"><Play size={16}/>試用助手</Link>
              <Link to="/lab" className="action secondary">批量模擬器</Link>
            </div>
          </div>
          <ol start={0} className={styles.cases}>
            {studies.map(([title, detail], i) => <li key={title}>
              <Link to={'/docs/' + caseIds[i]}>
                <span className={styles.number}>CASE {i}</span>
                <div><strong>{title}</strong><p>{detail}</p></div>
                <ArrowUpRight size={17}/>
              </Link>
            </li>)}
          </ol>
        </section>
      </div>
    </main>
  </Layout>;
}
