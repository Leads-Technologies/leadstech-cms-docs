import React from 'react';
import Link from '@docusaurus/Link';
import {useLocation} from '@docusaurus/router';
import type {Props} from '@theme/NotFound/Content';
import Heading from '@theme/Heading';
import topics from '../../../../data/retiredSections.json';

export default function NotFoundContent({className}: Props) {
  const {pathname}=useLocation();
  // Keep the generated 404 useful without JS. Resolve inbound paths after hydration.
  const [section,setSection]=React.useState('');
  React.useEffect(()=>{
    setSection(pathname.match(/\/docs\/([a-z-]+)\//)?.[1]??'');
  },[pathname]);
  const topic=topics.find(t=>t.section===section);
  return <main className={['container margin-vert--xl',className].filter(Boolean).join(' ')}>
    <div className="row">
      <div className="col col--8 col--offset-2 markdown">
        <Heading as="h1">找不到這個頁面</Heading>
        <p>這個網址可能已停用或不完整。舊版教學已下架，以下連結可供查找現行 CMS 的技術資料。</p>
        {topic && <p>相關主題　<Link to={'/docs/'+topic.doc}>{topic.name}</Link></p>}
        <ul>
          <li><Link to="/docs/architecture/overview">平台架構與請求流程</Link></li>
          <li><Link to="/docs/api/explorer">HTTP、GraphQL 與資源權限</Link></li>
          <li><Link to="/docs/ai/mcp">AI 與 MCP 接入</Link></li>
          <li><Link to="/docs/operations/diagnostics">開發排障與恢復驗收</Link></li>
        </ul>
        <Link to="/">回到技術文件首頁</Link>
      </div>
    </div>
  </main>;
}
