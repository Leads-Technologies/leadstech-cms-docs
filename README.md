# LeadsTech CMS 技術文件

[文件首頁](https://leads-technologies.github.io/leadstech-cms-docs/) · [系統架構](https://leads-technologies.github.io/leadstech-cms-docs/docs/architecture/overview) · [架構圖集](https://leads-technologies.github.io/leadstech-cms-docs/docs/architecture/atlas) · [資料字典](https://leads-technologies.github.io/leadstech-cms-docs/docs/content/dictionary) · [API](https://leads-technologies.github.io/leadstech-cms-docs/docs/api/explorer) · [MCP](https://leads-technologies.github.io/leadstech-cms-docs/docs/ai/mcp)

這是以繁體中文編寫的 CMS 工程參考站。文件、圖表、型別及介面索引都是靜態內容。訪客毋須連接 CMS 或提供密鑰。查閱版本、範圍與計算方式時，先讀[版本與依據](docs/operations/reference.mdx)。

## 版本及已知限制

本版以 Core `2f7c632a` 為準。請先閱讀[已知問題與重驗條件](docs/operations/known-issues.mdx)。有私有共用變體的站點先暫停移除。已撤下內容的索引可能仍可見，舊稿寫入亦可能取代較新人工修改。MCP 試點僅限隔離合成資料及獨立的 `findPages`。與 `9018e8ae` 的差異列在[版本與依據](docs/operations/reference.mdx)。文件庫的部署版本和 CMS 實例的版本分開核對。

| 離線清單 | 範圍 |
|---|---|
| [HTTP](https://github.com/Leads-Technologies/leadstech-cms-docs/blob/73a9488b943266de3164ad6cba2387e7b227a198/static/reference/http-2f7c632a.csv) | 互動索引合計 1,122 組，包含 992 組原始索引與 [130 組補表](docs/api/registrations.mdx)。另列未啟用、內部及受限條件 |
| [欄位](https://github.com/Leads-Technologies/leadstech-cms-docs/blob/73a9488b943266de3164ad6cba2387e7b227a198/static/reference/fields-2f7c632a.csv) | 5,587 條配置路徑。互動字典另列 935 個 TypeScript 頂層欄位 |
| [GraphQL](https://github.com/Leads-Technologies/leadstech-cms-docs/blob/73a9488b943266de3164ad6cba2387e7b227a198/static/reference/graphql-2f7c632a.csv) | 547 個根欄位、2,254 個引數 |
| [現有 MCP](https://github.com/Leads-Technologies/leadstech-cms-docs/blob/73a9488b943266de3164ad6cba2387e7b227a198/static/reference/mcp-2f7c632a.csv) 及 [提案](https://github.com/Leads-Technologies/leadstech-cms-docs/blob/73a9488b943266de3164ad6cba2387e7b227a198/static/reference/mcp-proposals-2f7c632a.csv) | 23 個工具、365 個輸入。另有 17 項待評估建議 |

CSV 只收錄合約元資料。請勿以註冊項數量推定獲授權的操作。全站搜尋支援工具名稱加參數、GraphQL 根欄位加引數和圖中標籤，如 `updatePages overrideLock`、`Pages page`。特定欄位的詳細設定和批次核對以相應索引與下載檔為準。

## 本機開發

使用 `.nvmrc` 所列 Node.js 22.24.0 和 npm。以下命令只適用於本文件庫，CMS 核心使用另一套工作區和版本。

```bash
npm ci --no-audit --no-fund
npm start
```

瀏覽 `http://127.0.0.1:3280/`。修改 MDX 或介面後，以下命令可在公司 Pages 的子路徑重現 CI 檢查。Playwright 為已建置網站啟動獨立的 loopback 伺服器。

```bash
npm run check:contracts
npm run check:archive
npm run check:negative
npm run typecheck
npm test
npx --no-install playwright install --only-shell chromium webkit
DOCS_WEBKIT=1 npm run build:pages -- --test
```

`check:archive` 要求完整 Git 歷史，用來核對連結指向的五個檔案及 SHA-256。從無 Git 目錄的原始碼封包建置時，只可做本機內容及表格比對。`check:negative` 會在暫存目錄改壞個別欄位，確認檢查會拒絕該項變更。

如只需建置及檢查 HTML，可執行 `npm run build:pages`。一般根路徑建置則使用 `npm run build && npm run verify`。要重驗可重現性，在兩個乾淨副本用相同 Node、鎖檔及網址建置，寫入部署專用 `revision.txt` 前執行 `npm run check:repro -- ../docs-a ../docs-b`。會逐檔比對全站、圖集與搜尋 JSON，列出有差異的路徑。本機預覽 Pages 產物時，用相同環境值啟動。

```bash
SITE_URL=https://leads-technologies.github.io BASE_URL=/leadstech-cms-docs/ npm run serve -- --no-open
```

## 如何維護內容

| 路徑 | 用途 |
|---|---|
| `docs/`、`navigation.json` | 文章、側欄順序、首頁主題和搜尋資料。新增文件要同步登記。 |
| `plugins/diagrams.ts`、`src/theme/Mermaid/` | 在建置時產生 SVG。瀏覽器提供全圖、放大及下載。渲染器版本與授權見 `vendor/README.md`。 |
| `plugins/localSearch.ts`、`src/search.ts` | 產生標題、章節、圖集和技術索引。搜尋在瀏覽器本機執行。 |
| `src/components/` | 可互動請求流程、圖集、資料字典、路由、API 及 MCP 索引。 |
| `data/` | `registration.json` 記錄 Core 版本及註冊差集。`review.json` 記錄覆核時間、來源及合約摘要、圖表和下載檔雜湊。現有工具與建議工具分開儲存。 |
| `static/reference/` | 按 Core 版本命名的 UTF-8 CSV。重新盤點後逐一核對方法、路徑、參數、空參數列及限制。 |
| `static/licenses/` | 隨站分發 [Inter](static/licenses/inter-OFL.txt) 與 [JetBrains Mono](static/licenses/jetbrains-mono-OFL.txt) 字型的授權文件。 |
| `scripts/inspect-core.mjs`、`scripts/snapshot.mjs` | 前者只在私有副本執行。後者供公開驗證。操作鍵、個別欄位及高風險說明的差異都要覆核。 |
| `scripts/verify-build.mjs` | 核對網站路徑、標準網址、錨點、圖表、靜態資產、搜尋索引及異常檔案。 |
| `tests/unit/`、`tests/browser/` | 資料關係、圖表、搜尋、互動、直接網址與逐頁視窗檢查。 |

每張 Mermaid 圖使用獨立的二級標題，並在圖中加入 `accTitle` 和 `accDescr`。圖集連結由該標題生成。文章末的「原始碼索引」列出相對於核心根目錄的檔案路徑。架構圖集另標示文件庫本身的檔案。只用標示清楚的示範資料。請勿提交環境檔案、實例設定值、客戶資料、截圖中的個人資訊或測試伺服器的原始回應。

## 更新核心快照

使用本機有權限的隔離副本。公開 CI 不取得 Core、測試金鑰或任何私有設定。委託人員複核時提供版本、差異和測試範圍即可。原始 SDK 回應保留在兩個 Git 目錄之外，以下路徑為示例。

```bash
core=../leadstech-cms-core
candidate=../core-comparison
discovery=../private-evidence/tools-list.json
npm run check:core -- "$core" "$discovery"
npm run check:delta -- "$candidate"
```

1. `check:core` 比對指定版本的 Git SHA、來源行、環境名稱、REST、GraphQL 及 MCP 權限。先在受控副本安裝完下述依賴，再執行 `check:delta` 或 `--record`。省略最後一項只做來源核對。提供 SDK `tools/list` 回應時，頂層應含 `tools` 陣列。`check:delta` 列出候選版的註冊、欄位及來源位置差異，不會切換基線。
2. 檢查兩個 Core 副本各自的提交及鎖檔。用各自的 `./pnpmw install --frozen-lockfile` 安裝依賴。副本要乾淨，不含 `.env`。只在可信副本執行以下核對。工具會匯入 Core 設定、重建 GraphQL schema、註冊和欄位清單，沒有啟動資料庫或 CMS 服務。
3. 只更新文章時可跳過重新匯出。需要換版本時，先在另一份 Docs 工作區按差異更新資料來源、規則、依據、範例及測試。`node scripts/schema.mjs "$core"` 和 `node scripts/routes.mjs "$core"` 會改寫 `data/models.json` 及 `data/routes.json`。`scripts/inspect-core.mjs` 的 `--write` 會更新配置快照和遞迴欄位表，須從乾淨 Core 副本的 `apps/cms` 以該副本鎖定的 Node 和 tsx 執行。逐項審查差集，另核實資料遷移、輸入型別、角色與業務結果。
4. 若下載表有變動，覆核五表後先將表格存為獨立的本機 Git 提交。`npm run pin:references -- "$(git rev-parse HEAD)"` 只同步當前版本標籤及下載連結，歷史測試維持原版。核對無誤再更新覆核紀錄，所有提交一起發行。
5. 在受控環境獨立完成 SDK 探索與示範驗證。以以下命令更新 `data/review.json`，人工核對 Git 差異，按[技術文件驗收](docs/operations/testing.mdx)覆核操作語意、示意圖及敏感資料。禁止只更新日期。重新執行上方完整檢查。

```bash
npm run check:contracts -- --record "$core" "$discovery"
```

覆核紀錄有效期為 90 日。時效和雜湊可阻止遺漏或誤改，無法保證人工判讀正確。若來源與證據同時更新，需另外比對固定版本。公開資料檢查使用模式比對，不會檢出所有敏感資料，圖片、範例及客戶識別仍需人手覆核。

## 發佈與回復

`.github/workflows/pages.yml` 在 PR 執行檢查。公司文件庫的 main 通過後，GitHub Actions 只部署本次建立的 `build/`，核對線上 `revision.txt`、首頁 SHA-256、主要文件及五份 CSV 與兩份字型授權檔的 SHA-256。公開 revision 記錄的是文件庫 commit。

若需回復，請針對問題提交建立反向提交，重跑檢查後按同一路徑發行。文件部署不會更新 CMS 核心、客戶模組或網站內容。
