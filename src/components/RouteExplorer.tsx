import React from 'react';
import Link from '@docusaurus/Link';
import routes from '../../data/routes.json';
import Reference,{Facts,type Dataset} from './Reference';

const inventory:Dataset = {
  id:'routes',label:'應用路由',
  hint:'按路徑、用途、元件或來源檔案篩選。版面和 404 檔案套用於對應分支。檢視由 Payload 管理路由載入。',
  rows:routes.map(r=>{
    const api = r.pattern.startsWith('/api/') && !r.pattern.includes('...') && r.label==='處理器';
    const endpoint = r.pattern.replace(/\[(\w+)\]/g,':$1');
    return {
      name:r.pattern,tag:r.label,group:r.area,description:r.area+' · '+r.purpose,
      search:[r.methods,r.component,r.file,api?endpoint:''].join(' '),
      render:()=><Facts values={{
        'HTTP 方法':r.methods,
        '檔案':<code>apps/cms/src/{r.file}{r.line?':'+r.line:''}</code>,
        '檢視元件':r.component && <code>{r.component}</code>,
        '更多資料':api ? <Link to={'/docs/api/explorer?kind=http&q='+encodeURIComponent(endpoint)}>查看 HTTP 合約</Link>
          :r.area==='管理畫面' ? <Link to="/docs/editing/admin">後台工作區</Link>
          :r.area==='編輯介面' ? <Link to="/docs/editing/editor">編輯器流程</Link>
          :r.pattern==='/api/[...slug]' ? <Link to="/docs/api/explorer">查看 API 索引</Link>
          :<Link to="/docs/architecture/routing">網域與路徑判斷</Link>,
      }}/>,
    };
  }),
};
export default function RouteExplorer(){return <Reference datasets={[inventory]}/>;}
