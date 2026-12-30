import listed from '../data/http.json';
import fields from '../data/graphql.json';
import registration from '../data/registration.json';
import resources from '../data/resources.json';
import policy from '../data/access.json';

type Row = Omit<(typeof listed)[number],'nextLine'|'restLine'> & {restLine:number|null; nextLine:number|null};
type Context = {state:string; condition:string; sourceFile?:string; article?:string};
const closed = new Set(resources.filter(r=>r.kind==='Collection' &&
  [r.admin,r.anonymous,r.editor,r.viewer,r.reviewer].every(v=>v==='無')).map(r=>r.slug));
const restrictions = new Map<string,{operations:string[];source:string;mutations:string[]}>(Object.entries(policy.closed));
const versions = new Map(Object.entries(policy.versions));
const custom:Record<string,[string,string,string]>={
  'GET /api/payload-folders/:id/permissions':['讀取資料夾有效權限','須有後台身分和資料夾讀權。含直接及繼承權限，不可公開快取。','dam/folderAcl.ts:302'],
  'PATCH /api/payload-folders/:id/permissions':['修改資料夾或直接權限','改名稱須有編輯權。改 permissions 另需管理權，提交的是整份直接設定。','dam/folderAcl.ts:364'],
  'POST /api/globals/workflow-settings/test-email':['寄送工作流程測試信','只限平台管理員。實際寄信，先核准收件人及環境。','workflow/settings.ts:22'],
};

function preference(method:string,path:string):Context|undefined {
  const leaf=path.slice('/api/payload-preferences/'.length);
  const article='api/registrations';
  if (method==='POST' && leaf==='access/:id?') {
    return {state:'省略 ID 會寫入',article,condition:'省略 ID 時先匹配 POST /:key，對目前登入者新增或更新偏好。帶 ID 才到權限處理器。切勿以省略 ID 的 POST 探測權限。'};
  }
  if ((method==='GET' && ['count','versions',':id',':key'].includes(leaf))
     || (method==='DELETE' && [':id',':key'].includes(leaf)) || (method==='POST' && leaf===':key')) {
    const effect=method==='GET'?'讀取':method==='POST'?'新增或更新':'刪除';
    return {state:'依偏好鍵'+effect,article,condition:'同方法先匹配 '+method+' /:key，按目前登入者及鍵名'+effect+'偏好。不能據路徑名稱推定一般文件操作。'};
  }
}
function additional(key:string):Row {
  const [method,path]=key.split(' ');
  const entry=custom[key];
  const group=entry?'CMS 自訂操作':path.startsWith('/api/globals/')?'全域通用樣板':'框架內部';
  const pref=path.startsWith('/api/payload-preferences/')?preference(method,path):undefined;
  const purpose=entry?.[0]??pref?.state??(path.includes('/versions')?'通用版本樣板':path.includes('/access')?'檢查資源權限':'框架內部操作');
  return {method,path,scope:group,group,purpose,note:entry?.[1]??pref?.condition??'僅確認註冊路徑。請另核對帳戶權限與啟用設定。',
    source:'Payload 註冊',restLine:null,nextLine:null,mcp:'—',proposed:'—'};
}
function versionContext(info:typeof policy.versions.pages, restore:boolean, single:boolean):Context {
  const condition=restore?
    '還原會寫入。按原文件 ID 及每個要寫入的狀態檢查 update，不能由讀取歷史推斷可還原。'+
      (info.single==='EntryLayout'?'另受 packageInstall 限制。':''):
    (single?'指定歷史版本 ID 另查 readVersions。':'清單按 readVersions 篩選。')+info.read;
  if(info.single==='ContentDefinition') return {
    state:restore?'還原需另行審批':'跨站風險，暫停交付',
    condition:restore?'RC01 需另查版本歸屬和操作者，停止自動還原。'+condition:condition,
    article:'operations/permissions',sourceFile:info.source,
  };
  return {state:restore?'還原須更新權':'版本已啟用',condition,article:'operations/permissions',
    sourceFile:restore?undefined:info.source};
}

const hardDeleteSite:Context={
  state:'直接刪除前覆核',
  condition:'限平台管理員。逐站執行 beforeDelete 和 prepareSiteHardDelete。K01 有私有共用變體時暫停。直接刪除不能代替移除預覽或封存。此處按原始碼判讀，未另實測傳輸結果。',
  article:'content/sites',sourceFile:'sites/index.ts:64,385–386、sites/remove.ts:834–867',
};
const pageReads:Record<string,Context>={
  '/api/pages/count':{state:'文件計數',condition:'按 read、查詢條件與可見範圍計算 totalDocs。回應不含頁面清單，不能由筆數判斷頁面可公開。',article:'api/rest'},
  '/api/pages/site-tree':{state:'後台網站樹',condition:'須登入。回傳可見的 sites、languages 和 tree，節點不能直接當公開文件。',article:'content/sites',sourceFile:'siteTree/tree.ts:596–605'},
  '/api/pages/live-copy/overview':{state:'語言副本概覽',condition:'須登入。按獲准站點及讀權讀取草稿視圖。pages、ownPages 是比較資料，可含未發佈頁面。',article:'content/locales',sourceFile:'liveCopy/index.ts:552–577,661–668'},
  '/api/pages/:id/pending-shared-blocks':{state:'待發佈共用區塊',condition:'須登入並能讀取指定頁。依草稿查 blocks 及 hidden，不能由清單推定所有區塊可發佈。',article:'editing/approval',sourceFile:'sharedBlocks/pending.ts:74–85'},
  '/api/pages/:id/editor-comments':{state:'後台留言',condition:'需 users 登入、後台資格及目標讀權。檢查 target 和留言範圍。可讀留言不表示有權發言。',article:'editing/editor',sourceFile:'editor/data/comments.ts:63–104'},
  '/api/pages/:id/timeline':{state:'頁面時間軸',condition:'須有後台資格和頁面讀權。按 filter、page、limit 查時間軸，包含編輯及歷史資料。',article:'editing/versions',sourceFile:'pageVersions/index.ts:80–97,110–130'},
  '/api/pages/:id/compare':{state:'比較指定版本',condition:'須有後台資格和頁面讀權。left、right 指定兩個可讀版本，缺任一值回 400。另查各版本的頁面歸屬。',article:'editing/versions',sourceFile:'pageVersions/index.ts:510–554'},
};

function context(h:Row, disabled:boolean):Context {
  const {method,path,note}=h;
  const op=method+' '+path;
  const [, ,globalOrKey,...tail]=path.split('/');
  const key=globalOrKey==='globals'?tail.shift()!:globalOrKey;
  const article='operations/permissions';
  if (op==='POST /api/payments/stripe/initiate'||op==='POST /api/payments/stripe/confirm-order')
    return {state:'先查找或建立顧客',condition:'先核對商店來源與身分，再找或建立顧客，才查 JSON 和欄位。415 或 400 仍可能新增顧客，先回讀再處理。',article:'commerce/checkout',sourceFile:'commerce/storefrontPayments.ts:50–64'};
  if (op==='POST /api/media') return {state:'上載後查檔案',condition:'使用 tagTree，舊關係失敗可留下檔案。回讀資料列、原檔、衍生檔及引用。',article:'content/media'};
  if (op==='POST /api/form-submissions') return {state:'核對 Host 與回應',condition:note+'空回應或快速斷線後一秒可能再顯示載入中。',article:'content/forms'};
  if (custom[op]) return {state:'受限自訂操作',condition:custom[op][1],sourceFile:custom[op][2],article:'api/custom'};
  if (key==='payload-preferences'){
    const matched=preference(method,path);
    if (matched) return matched;
  }
  if (disabled) return {state:'版本未啟用',condition:(key==='media'?'素材檔案歷史另用 /api/media/:id/versions。':'')+'此資源沒有啟用通用版本。請勿嘗試讀取或還原。',article:'api/explorer'};
  const version=versions.get(key);
  if (version && tail[0]==='versions') return versionContext(version,method==='POST',tail.length>1);
  if (path==='/api/media/:id/versions') return {state:'DAM 素材版本',condition:'另查資料夾權限，屬素材檔案歷史。',article:'content/media'};
  if (tail[0]==='access') return {state:'權限查詢',condition:'按請求身分檢查，回應仍須核對個別操作及資料條件。',article};
  if (closed.has(key)) return {state:'封閉直接 CRUD',condition:'不開放一般直接讀寫。'+(key==='approval-requests'?'審批請使用 /api/editorial-approvals。':'改查此功能的專用流程。'),article};
  const rule=restrictions.get(key);
  const duplicate=method==='POST' && tail.join('/')===':id/duplicate';
  if (rule && h.purpose.startsWith('固定拒絕')) return {state:'固定拒絕',condition:note,sourceFile:rule.source,article};
  if (duplicate && rule?.operations.includes('create')) return {state:'複製受限',condition:'複製會執行 create，此資源拒絕一般建立。',sourceFile:rule.source,article};
  if (key==='entry-layouts' && method!=='GET') return {state:'內部安裝條件',condition:'寫入取決於受信任的 packageInstall 上下文，拒絕一般直接寫入。',article};
  if (key.startsWith('payload-')) return {state:'框架內部',condition:'後台或系統維護用途。依伺服器設定及授權判定。',article:'api/registrations'};
  if (op==='GET /api/delivery/v1/entries') return {state:'限站點交付',condition:'網站交付金鑰。q 字串去除首尾空白後非空才搜尋已發佈條目。空白或非字串仍可在有效預覽下讀取草稿。無匹配時可能省略 preview。',article:'api/delivery',sourceFile:'delivery/index.ts:387–440'};
  if (op==='GET /api/delivery/v1/pages') return {state:'限站點交付',condition:'網站交付金鑰。按 path 或 root／分頁讀取，不處理 q。公開交付須確認 preview 為 false 並核對 page.status 或 docs[].status 及來源。',article:'api/delivery',sourceFile:'delivery/index.ts:300–378'};
  if (op==='GET /api/delivery/v1/site') return {state:'限站點交付',condition:'網站交付金鑰。核對 body.site.id，讀頂層 body.layouts 與 body.roots。回應沒有 preview 欄。',article:'api/delivery',sourceFile:'delivery/index.ts:272–289'};
  if (path.startsWith('/api/delivery/v1/')) return {state:method==='OPTIONS'?'跨域預檢':'限站點交付',condition:note,article:'api/delivery'};
  if (op==='POST /api/users/verify/:id'||path.endsWith('/plugin-seo/generate-image')) return {state:'設定未啟用',condition:note};
  if(op==='DELETE /api/sites'||op==='DELETE /api/sites/:id')return hardDeleteSite;
  if(op==='GET /api/sites/:id/removal'||op==='POST /api/sites/:id/remove')
    return {state:'移除前覆核',condition:'有私有共用變體時暫停移除。RC02 僅指 9018e8ae 的專用 REST 執行在清理資料夾時曾回 403。'+note,article:'content/sites'};
  if (path.startsWith('/api/storefront/')) return {state:'商店條件',condition:note,article:'commerce/storefront'};
  if (path.startsWith('/api/media-tags')) return {state:'舊標籤',condition:'屬於舊 media.tags，現行素材庫按 tagTree 篩選。',article:'content/forms'};
  if (op==='POST /api/content-entries/:id/editor-save') return {state:'完整值取代',condition:note,article:'content/entries'};
  if (['/api/ai-models/describe-image','/api/ai-models/fill-alt'].includes(path)) return {state:'模型輸入含標籤',condition:note,article:'ai/assistant'};
  if (path.startsWith('/api/ai-models/search')) return {state:'核實索引時效',condition:'KC01 已撤下內容可能仍被命中，停用正式語意交付，逐一回讀公開來源與片段。'+note,article:'ai/search'};
  if (method==='GET'&&pageReads[path])return pageReads[path];
  if (op==='GET /api/pages'||op==='GET /api/pages/:id')return {state:'另查發佈狀態',condition:'draft=false 仍可能讀到草稿。逐筆核對 _status、站點、語言根及核准版本。',article:'api/rest'};
  if (key==='pages'||key==='media') return {state:'按操作授權',condition:'另查所屬網站、資料夾及文件狀態。',article:'api/rest'};
  return {state:'已登記',condition:note!=='—'?note:'需要符合入口、角色及資料條件。沒有逐一執行此操作。'};
}

export function describeHttp(registered:typeof registration.flags,rows:Row[],extras:string[]){
  const flags=new Map(registered.map(c=>[c.slug,c]));
  return [...rows,...extras.map(additional)].map(h=>{
    const version=h.path.match(/^\/api\/(?:globals\/)?([^/]+)\/versions(?:\/:id)?$/);
    const disabled=Boolean(version && !flags.get(version[1])?.versions);
    return {...h,disabled,...context(h,disabled)};
  });
}
export const http=describeHttp(registration.flags,listed,registration.extra);
function graphqlContext(g:typeof fields[number]):Context{
  const article='operations/permissions';
  for(const [slug,rule] of restrictions){
    if (rule.mutations.includes(g.field)) return {state:'固定拒絕',article,sourceFile:rule.source,condition:slug+' 拒絕此一般寫入，包括平台管理員。內部服務另計。'};
    if (g.field.startsWith('duplicate') && rule.mutations.includes(g.field.replace(/^duplicate/,'create')))
      return {state:'複製受限',article,sourceFile:rule.source,condition:'複製會執行 create，此資源拒絕一般建立。'};
  }
  for(const info of versions.values()){
    if(g.field==='version'+info.single) return versionContext(info,false,true);
    if(g.field==='versions'+info.list) return versionContext(info,false,false);
    if(g.field==='restoreVersion'+info.single) return versionContext(info,true,true);
  }
  if(g.operation==='Mutation'&&g.field==='deleteSite')return hardDeleteSite;
  if(g.field==='Page'||g.field==='Pages')return {state:'另查發佈狀態',condition:'draft: false 仍可能讀到草稿。拒絕有 errors 的回應並核對 _status、站點、語言根及核准版本。',article:'api/graphql'};
  if(g.field==='verifyEmailUser')return {state:'電郵驗證未啟用',condition:'users.auth.verify 已停用。'};
  if(g.field.startsWith('docAccess'))return {state:'權限查詢',condition:'回應須分操作及資料範圍解讀。',article};
  if(/Payload[A-Z]/.test(g.field))return {state:'框架內部',condition:'後台或系統用途，沒有 REST 資源章節仍可能有 HTTP 註冊。',article:'api/graphql'};
  if(/(?:CodePackage|PackageVersion)s?$/.test(g.field))return {state:'封閉直接 CRUD',condition:'不允許一般直接操作，請使用核准的套件流程。',article:'extensions/code'};
  if(g.operation==='Mutation' && g.field.endsWith('EntryLayout'))return {state:'內部安裝條件',article,condition:'寫入須受信任的 packageInstall 上下文。'};
  return {state:'按操作授權',article,condition:'根欄位已宣告。請另核對文件、欄位、站點與操作資格。'};
}
export const graphql=fields.map(g=>({...g,...graphqlContext(g)}));
