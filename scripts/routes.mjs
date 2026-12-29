import {readFileSync,readdirSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {writeFileSync} from 'node:fs';

// Summaries are hand-reviewed. Fail on an unknown route rather than guess its semantics.
const purposes = {
  '/[...sitePath]':'依網站和自訂語言根選擇頁面或動態內容',
  '/:language':'固定語言根首頁',
  '/:language/[...slug]':'固定語言根下的多層頁面',
  '/:language/events/[slug]':'活動詳情',
  '/:language/news/[slug]':'新聞詳情',
  '/:language/posts/[slug]':'網誌文章',
  '/:language/posts':'網誌列表',
  '/:language/posts/page/[pageNumber]':'網誌列表分頁',
  '/:language/search':'前台搜尋',
  '/share/assets/[token]':'素材分享頁',
  '/share/assets/[token]/file':'受分享範圍限制的檔案',
  '/shop/[site]/[[...product]]':'以數字 ID 定位網站和可選商品的目錄頁',
  '/storefront/[[...segments]]':'商店的專用頁面處理入口',
  '/admin/[[...segments]]':'Payload 管理介面及其子頁',
  '/editor/content-definitions/[id]':'動態內容模型定義編輯器',
  '/editor/content/[...entryPath]':'根據文章路徑編輯內容條目',
  '/editor/edit/[...websitePath]':'依網站地址開啟標準編輯器',
  '/editor/page-templates/[id]':'編輯頁面範本',
  '/editor/page-version/[id]/[versionId]':'檢視指定的頁面歷史版本',
  '/editor/pages/[id]':'依頁面 ID 定位編輯入口',
  '/editor/preview-page/[id]':'按頁面 ID 進入授權預覽流程',
  '/editor/preview-page/[id]/storefront':'依 ID 預覽商店草稿',
  '/editor/preview-page/storefront/[...websitePath]':'按網站路徑預覽商店草稿',
  '/editor/shared-block-version/[id]/[versionId]':'檢視指定共用區塊版本',
  '/editor/shared-blocks/[...path]':'編輯共用區塊',
  '/editor/site-chrome/[site]/[kind]':'編輯網站頁首或頁尾',
  '/studio/edit/[...websitePath]':'按網站地址載入 Experience Studio',
  '/studio/pages/[id]':'以 ID 定位 Studio 頁面',
  '/llms.txt':'文字格式的網站索引',
  '/pages-sitemap.xml':'已發佈頁面的網站地圖',
  '/posts-sitemap.xml':'網誌的網站地圖',
  '/brand/share/[id]':'未提供分享圖片時的後備圖片',
  '/customer-code/[site]/[digest]/[...file]':'可用程式套件的版本化資產',
  '/next/preview':'驗證身分後進入草稿預覽',
  '/next/exit-preview':'退出 Next.js 草稿模式',
  '/next/seed':'破壞性示範資料初始化，只適用於可拋棄的測試庫',
  '/api/[...slug]':'Payload REST 通用方法分派',
  '/api/admin-language':'儲存後台語言偏好並返回管理介面',
  '/api/customer-block-data':'取得編輯器所需的網站區塊資料',
  '/api/customer-block-html':'取得隔離程式套件的畫布顯示結果',
  '/api/graphql-playground':'GraphQL 互動介面，實際可用性看配置',
  '/api/graphql':'GraphQL 請求',
  '/api/media/file/[filename]':'媒體檔案存取及網站限制',
  '/api/storefront/account':'讀取或初始化商店顧客',
  '/api/storefront/addresses':'顧客地址簿',
  '/api/storefront/cart':'購物車摘要、項目及優惠碼',
  '/api/storefront/catalog':'指定商店的已發佈商品',
  '/api/storefront/media/[id]':'商店專屬媒體',
  '/api/storefront/orders':'當前顧客的訂單',
  '/api/users/logout':'登出並處理代理狀態',
  '/admin/approvals':'審批收件箱',
  '/admin/scheduled-content':'即將到期的排程內容',
  '/admin/ai-usage-report':'AI 任務用量分析',
  '/admin/site-health':'網站健康報告',
  '/admin/sites':'多網站、語言根與頁面樹',
  '/admin/assets':'數碼素材庫',
  '/admin/page-templates':'頁面及文章範本庫',
  '/admin/commerce/categories':'商品分類樹',
  '/admin/shared-blocks':'共用區塊庫',
  '/admin/shared-block-properties/:site/:kind':'網站系統共用區塊的屬性',
  '/admin/content-models':'內容條目庫',
  '/admin/content-model-definitions':'內容模型定義庫',
  '/admin/forms':'表單管理',
  '/admin/site-tree':'相容舊書籤的網站管理入口',
  '/admin/live-copy':'語言副本概覽',
  '/admin/page-properties/:id':'頁面屬性',
  '/admin/site-members':'網站成員與角色',
  '/admin/commerce':'商務工作區',
  '/admin/commerce/operations':'商務操作',
  '/admin/package-manager':'套件管理',
  '/admin/tags':'標籤管理',
  '/admin/search':'後台搜尋結果',
};

export function describeRoutes(core) {
  const src = join(core,'apps/cms/src');
  const rows = [];
  const read = name=>readFileSync(join(src,name),'utf8').replace(/\r\n/g,'\n');
  for (const path of readdirSync(join(src,'app'),{recursive:true}).sort()) {
    const file = path.split('/').at(-1);
    const label = {
      'page.tsx':'頁面','layout.tsx':'版面','not-found.tsx':'404',
      'route.ts':'處理器','route.tsx':'處理器',
    }[file];
    if (!label) continue;
    const area = {'(frontend)':'網站前台','(payload)':'Payload','(studio)':'編輯介面'}[path.split('/')[0]];
    const relative = path.split('/').slice(0,-1).filter(s=>!s.startsWith('(')).join('/');
    const pattern = relative ? '/'+relative : path.split('/')[0]+'/*';
    const key = pattern.replace(/^\/(en|zh-hk)(?=\/|$)/,'/:language');
    const purpose = label==='版面' ? area+'的共用版面容器' : label==='404' ? '找不到內容時的回應' : purposes[key];
    if (!purpose || !area) throw new Error('Describe '+path);
    const methods = [];
    if (label==='處理器') {
      for (const [,method] of read('app/'+path).matchAll(/^export (?:const |(?:async )?function )(POST|PUT|PATCH|OPTIONS|GET|DELETE|HEAD)\b/gm)) methods.push(method);
      if (!methods.length) throw new Error('Check HTTP methods for '+path);
    }
    rows.push({area,label,pattern,purpose,methods:methods.join(' · '),file:'app/'+path,component:'',line:null});
  }
  const config = read('payload.config.ts').split('\n');
  for (const [i,line] of config.entries()) {
    const view = line.match(/Component: '([^']+)', path: '([^']+)'/);
    if (!view) continue;
    const pattern = '/admin'+view[2];
    if (!purposes[pattern]) throw new Error('Describe '+pattern);
    rows.push({area:'管理畫面',label:'檢視',pattern,purpose:purposes[pattern],methods:'',file:'payload.config.ts',component:view[1],line:i+1});
  }
  return rows;
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const routes = describeRoutes(resolve(process.argv[2]||'../leadstech-cms-core'));
  writeFileSync('data/routes.json','[\n'+routes.map(row=>JSON.stringify(row)).join(',\n')+'\n]\n');
  console.log('Exported',routes.length,'application file and admin view entries');
}
