# LeadsTech CMS 技術文件

[文件首頁](https://leads-technologies.github.io/leadstech-cms-docs/) · [系統架構](https://leads-technologies.github.io/leadstech-cms-docs/docs/architecture/overview) · [架構圖集](https://leads-technologies.github.io/leadstech-cms-docs/docs/architecture/atlas) · [資料字典](https://leads-technologies.github.io/leadstech-cms-docs/docs/content/dictionary) · [API](https://leads-technologies.github.io/leadstech-cms-docs/docs/api/explorer) · [MCP](https://leads-technologies.github.io/leadstech-cms-docs/docs/ai/mcp)

這是以繁體中文編寫的 CMS 工程參考站。文件、圖表、型別及介面索引都是靜態內容。訪客毋須連接 CMS 或提供密鑰。查閱版本、範圍與計算方式時，先讀[版本與依據](docs/operations/reference.mdx)。

## 版本及已知限制

本版以 Core `2f7c632a` 為準。請先閱讀[已知問題與重驗條件](docs/operations/known-issues.mdx)。內容模型的歷史有跨站可見性風險。暫停向一般讀者和 AI 提供該歷史。有私有共用變體的站點先暫停移除。已撤下內容的索引可能仍可見，舊稿寫入亦可能取代較新人工修改。MCP 試點僅限隔離合成資料及獨立的 `findPages`。與 `9018e8ae`、`5ca8d07d` 的差異列在[版本與依據](docs/operations/reference.mdx)。文件庫的部署版本和 CMS 實例的版本分開核對。

| 離線清單 | 範圍 |
|---|---|
| [HTTP](https://github.com/Leads-Technologies/leadstech-cms-docs/blob/ed58f63c059b803de50663471f1e9a221b9d9ee7/static/reference/http-2f7c632a.csv) | 互動索引合計 1,122 組，包含 992 組原始索引與 [130 組補表](docs/api/registrations.mdx)。另列未啟用、內部及受限條件 |
| [欄位](https://github.com/Leads-Technologies/leadstech-cms-docs/blob/ed58f63c059b803de50663471f1e9a221b9d9ee7/static/reference/fields-2f7c632a.csv) | 5,587 條配置路徑。互動字典另列 935 個 TypeScript 頂層欄位 |
| [GraphQL](https://github.com/Leads-Technologies/leadstech-cms-docs/blob/ed58f63c059b803de50663471f1e9a221b9d9ee7/static/reference/graphql-2f7c632a.csv) | 547 個根欄位、2,254 個引數 |
| [現有 MCP](https://github.com/Leads-Technologies/leadstech-cms-docs/blob/ed58f63c059b803de50663471f1e9a221b9d9ee7/static/reference/mcp-2f7c632a.csv) 及 [提案](https://github.com/Leads-Technologies/leadstech-cms-docs/blob/ed58f63c059b803de50663471f1e9a221b9d9ee7/static/reference/mcp-proposals-2f7c632a.csv) | 23 個工具、365 個輸入。另有 17 項待評估建議 |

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

驗收和發行需要完整 Git 歷史，以核對五個下載檔、欄位表基準及覆核紀錄。無 Git 歷史的原始碼封包可執行 `npm run build` 預覽，不能作為驗收依據。`check:negative` 會在暫存目錄改壞個別欄位，確認檢查會拒絕該項變更。

如只需建置及檢查 HTML，可執行 `npm run build:pages`。一般根路徑建置則使用 `npm run build && npm run verify`。要重驗可重現性，在兩個乾淨副本用相同 Node、鎖檔及網址建置，寫入部署專用 `revision.txt` 前執行 `npm run check:repro -- ../docs-a ../docs-b`。會逐檔比對全站、圖集與搜尋 JSON，列出有差異的路徑。本機預覽 Pages 產物時，用相同環境值啟動。

```bash
SITE_URL=https://leads-technologies.github.io BASE_URL=/leadstech-cms-docs/ npm run serve -- --no-open
```

## 如何維護內容

| 路徑 | 用途 |
|---|---|
| `docs/`、`navigation.json` | 文章、側欄順序、首頁主題和搜尋資料。新增文件要同步登記。 |
| `plugins/diagrams.ts`、`src/theme/Mermaid/` | 在建置時產生 SVG。瀏覽器提供全圖、放大及下載。渲染器版本與授權見 `vendor/README.md`。 |
| `plugins/localSearch.ts`、`src/search.ts` | 產生標題、章節、圖集和技術索引。搜尋在瀏覽器本機執行。完整圖名、標籤及舊稱按章節定位，保留同篇多圖。 |
| `src/components/` | 可互動請求流程、圖集、資料字典、路由、API 及 MCP 索引。 |
| `data/` | `registration.json` 記錄 Core 版本及註冊差集。`review.json` 記錄覆核時間、來源及合約摘要、圖表和下載檔雜湊。現有工具與建議工具分開儲存。 |
| `static/reference/` | 按 Core 版本命名的 UTF-8 CSV。重新盤點後逐一核對方法、路徑、參數、空參數列及限制。 |
| `static/licenses/` | 隨站分發 [Inter](static/licenses/inter-OFL.txt) 與 [JetBrains Mono](static/licenses/jetbrains-mono-OFL.txt) 字型的授權文件。 |
| `scripts/inspect-core.mjs`、`scripts/snapshot.mjs` | 前者只在私有副本執行。後者供公開驗證。操作鍵、個別欄位及高風險說明的差異都要覆核。 |
| `scripts/verify-build.mjs` | 核對網站路徑、標準網址、錨點、圖表、靜態資產、搜尋索引及異常檔案。 |
| `tests/unit/`、`tests/browser/` | 資料關係、圖表、搜尋、互動、直接網址與逐頁視窗檢查。 |

每張 Mermaid 圖使用獨立的二級標題，並在圖中加入 `accTitle` 和 `accDescr`。圖集連結由該標題生成。文章末的「原始碼索引」列出相對於核心根目錄的檔案路徑。架構圖集另標示文件庫本身的檔案。只用標示清楚的示範資料。請勿提交環境檔案、實例設定值、客戶資料、截圖中的個人資訊或測試伺服器的原始回應。

## 更新核心快照

### 準備受控輸入

只在有權限的私人環境使用已核准的 Core 副本。每版獨立安裝 `./pnpmw install --frozen-lockfile`，確認 Git 工作目錄乾淨，沒有 `.env`。這些命令會載入 Core 設定。勿用未受信任 PR 的程式讀取私人環境。公開 CI 不讀取 Core 或 SDK 原始回應。

從隔離實例以 SDK 擷取未分頁的 `tools/list`。原有 `tools` 陣列旁須有同一次作業建立的 `capture`。必須以實測值記錄 `core`（完整 SHA）、`tree`（`git rev-parse 'HEAD^{tree}'`）、`discoveredAt`（UTC ISO 時間）、`discoveryOnly: true` 及依序為 `initialize`、`notifications/initialized`、`tools/list` 的 `methods` 陣列。本程序只核對工具及輸入，不執行工具。金鑰、原始回應及測試資料留在兩個 Git 目錄之外。只驗靜態來源時可在 `check:core` 省略探索檔。

```bash
core=../core-copy
discovery=../private-evidence/list.json
npm run check:core -- "$core" "$discovery"
npm run check:delta -- "$core"
npm run stage:references -- "$core" "$discovery" ../private-evidence/rehearsal
```

### 換版演練與採納

1. 比較候選版可用 `npm run check:delta -- ../candidate --report`。不帶 `--report` 時，未採納的版本或未決差異會令檢查失敗。按規格分開核對版本標記、來源位移、欄位增減、旗標和行為。
2. 用各版自己的 SDK 紀錄重跑 `stage:references`，每次指定新的私人輸出目錄。比對兩次輸出的 `reference/`、REST、SDL、欄位及來源。`operations.json` 的新增、移除及同鍵變動均要逐項判讀，移除時按舊版 `registration.customSources` 取回已確認的掛載點、定義和處理器，包括原本已列於 REST 的操作。沒有靜態定位或有多個匹配時，須回到舊版私人 `origins.json` 和原始碼判讀。摘要不分析函式所呼叫的所有相依服務。動態註冊可能只識別到資源或多個候選，應追溯實際掛載。核對 `review.json` 的未處理事項、型別差異及17 條下載連結。`--report` 及暫存輸出不具放行效力。
3. 工具描述、輸入規則、REST 與 GraphQL 語意、文章、圖及測試由維護者判定。新 SDK 結構需先更新人工對照，不沿用舊說明。依 `field-changes.json`、`source-lines.json` 及 `counts-for-review.json` 審核並更新 `data/approvedCounts.json`。更新模型和路由可在獨立 Docs 工作區執行 `node scripts/schema.mjs "$core"` 和 `node scripts/routes.mjs "$core"`。核對後才以受審的 `registration.json`、`fieldRules.json`、`operationDigests.json` 更新相應快照。完整來源與舊版案例不可當作新版實測。
4. 將通過審查的五表一次切換到 `static/reference/`，移去不再引用的當前版檔案。只把表格存為單獨本機提交。執行 `npm run pin:references -- "$(git rev-parse HEAD)"` 固定下載提交、同步 10 處當前標記及 17 條下載連結。首頁徽章、操作提示及頁尾從 `registration.core` 取得版本。歷史實測保留日期和原 SHA。
5. 用下列命令在可信環境重建及比對來源、鎖檔、三層 API、環境名稱和表格。`--record` 要求七日內的 SDK 探索。沒有資料庫連線的設定組裝無法取代合成資料的行為測試。按[技術文件驗收](docs/operations/testing.mdx)核對結果與公開範圍。

```bash
npm run check:contracts -- --record "$core" "$discovery"
git diff --check
git status --short
```

### 保存核對紀錄

將受審的文件、程式與 `data/review.json` 提交後，在同一條 Git 歷史內執行下列命令。`pin:review` 只在本機建立 `data/review-anchor.json`，需另行提交，與所有相關提交一併發行。勿將已被引用的提交壓成另一個版本。

```bash
npm run pin:review -- "$(git rev-parse HEAD)"
npm run check:contracts -- --replay "$core" "$discovery"
npm run check:contracts
npm run check:archive
npm run check:negative
```

核對紀錄在建立後 24 小時內提交，容許時鐘快五分鐘，九十日後需重驗。`--replay` 只重算原始紀錄，不更新日期。CI 驗證固定提交、完整位元組、各摘要、時間和祖先關係。PR 預設以基底提交的紀錄為準。可從受控管道提供獨立固定的 `EXPECTED_REVIEW_COMMIT`，Actions 對應倉庫變數 `DOCS_EXPECTED_REVIEW_COMMIT`，以實際發行流程為準。切換該值前應由負責人確認來源與核准範圍。

Git 比對可發現單獨篡改日期、摘要或下載表。若有權同時更換檢查、紀錄及其錨點，仍需外部可信紀錄及獨立審核。這裡沒有自動產生管理者的簽名。掃描器只檢查已知敏感資料模式，圖片、例子及客戶識別仍需人工覆核。

## 發佈與回復

`.github/workflows/pages.yml` 在 PR 執行檢查。公司文件庫的 main 通過後，GitHub Actions 只部署本次建立的 `build/`，核對線上 `revision.txt`、首頁 SHA-256、主要文件及五份 CSV 與兩份字型授權檔的 SHA-256。公開 revision 記錄的是文件庫 commit。

若需回復，請針對問題提交建立反向提交，重跑檢查後按同一路徑發行。文件部署不會更新 CMS 核心、客戶模組或網站內容。
