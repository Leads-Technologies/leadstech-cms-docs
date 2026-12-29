# LeadsTech CMS 技術文件

[文件首頁](https://leads-technologies.github.io/leadstech-cms-docs/) · [系統架構](https://leads-technologies.github.io/leadstech-cms-docs/docs/architecture/overview) · [架構圖集](https://leads-technologies.github.io/leadstech-cms-docs/docs/architecture/atlas) · [資料字典](https://leads-technologies.github.io/leadstech-cms-docs/docs/content/dictionary) · [API](https://leads-technologies.github.io/leadstech-cms-docs/docs/api/explorer) · [MCP](https://leads-technologies.github.io/leadstech-cms-docs/docs/ai/mcp)

這是以繁體中文編寫的 CMS 工程參考站。文件、圖表、型別及介面索引都是靜態內容。訪客毋須連接 CMS 或提供密鑰。查閱版本、範圍與計算方式時，先讀[版本與依據](docs/operations/reference.mdx)。

## 版本及已知限制

本版以 Core `2f7c632a` 為準。請先閱讀[已知問題與重驗條件](docs/operations/known-issues.mdx)，特別是移除或封存網站、獨立網域的表單、Central 授權配置和 MCP 回應。與 `9018e8ae` 的差異列在[版本與依據](docs/operations/reference.mdx)。文件庫的部署版本和 CMS 實例的版本分開核對。

| 離線清單 | 範圍 |
|---|---|
| [HTTP](static/reference/http-2f7c632a.csv) | 992 組互動索引及 [130 組補表](docs/api/registrations.mdx)，合計 1,122 組，含未啟用及內部樣板 |
| [欄位](static/reference/fields-2f7c632a.csv) | 5,587 條配置路徑。互動字典另列 935 個 TypeScript 頂層欄位 |
| [GraphQL](static/reference/graphql-2f7c632a.csv) | 547 個根欄位、2,254 個引數 |
| [現有 MCP](static/reference/mcp-2f7c632a.csv) 及 [提案](static/reference/mcp-proposals-2f7c632a.csv) | 23 個工具、365 個輸入。另有 17 項待評估建議 |

CSV 只收錄合約元資料。請勿以註冊項數量推定獲授權的操作。全站搜尋未涵蓋所有參數及圖中節點，請在相應索引分頁或下載檔內查找。

## 本機開發

使用 `.nvmrc` 所列 Node.js 22.24.0 和 npm。以下命令只適用於本文件庫，CMS 核心使用另一套工作區和版本。

```bash
npm ci --no-audit --no-fund
npm start
```

瀏覽 `http://127.0.0.1:3280/`。修改 MDX 或介面後，以下命令可在公司 Pages 的子路徑重現 CI 檢查。Playwright 為已建置網站啟動獨立的 loopback 伺服器。

```bash
npm run typecheck
npm test
npx --no-install playwright install --only-shell chromium
npm run build:pages -- --test
```

如只需建置及檢查 HTML，可執行 `npm run build:pages`。一般根路徑建置則使用 `npm run build && npm run verify`。本機預覽 Pages 產物時，用相同環境值啟動。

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
| `data/` | 經整理的合約快照。現有工具與建議工具分開儲存。 |
| `static/reference/` | 按 Core 版本命名的 UTF-8 CSV。重新盤點後逐一核對方法、路徑、參數、空參數列及限制。 |
| `static/licenses/` | 隨站分發 [Inter](static/licenses/inter-OFL.txt) 與 [JetBrains Mono](static/licenses/jetbrains-mono-OFL.txt) 字型的授權文件。 |
| `scripts/verify-build.mjs` | 核對網站路徑、標準網址、錨點、圖表、靜態資產、搜尋索引及異常檔案。 |
| `tests/unit/`、`tests/browser/` | 資料關係、圖表、搜尋、互動、直接網址與逐頁視窗檢查。 |

每張 Mermaid 圖使用獨立的二級標題，並在圖中加入 `accTitle` 和 `accDescr`。圖集連結由該標題生成。文章末的「原始碼索引」列出相對於核心根目錄的檔案路徑。架構圖集另標示文件庫本身的檔案。只用標示清楚的示範資料。請勿提交環境檔案、實例設定值、客戶資料、截圖中的個人資訊或測試伺服器的原始回應。

## 更新核心快照

持有核心程式庫的維護者可在本機比對兩個工作區。Pages CI 僅讀取本庫已提交的資料。核對命令不執行 CMS，也不連線資料庫。

```bash
npm run check:core -- ../leadstech-cms-core
```

可在最後另加本機 SDK `tools/list` 回應 JSON 的檔案路徑，以核對名稱、頂層參數、型別、必要欄位及 schema 預設值。檔案須在文件庫外，頂層含 `tools` 陣列。

1. 確定要描述的核心 commit 並檢查版本差異。依次核對應用註冊、生成的 REST 參考、GraphQL schema、Payload 型別和工具宣告。
2. 只有更新快照時才執行下面兩個匯出命令。它們會分別改寫 `data/models.json` 及 `data/routes.json`，供人工覆核。其他合約摘要、功能說明、權限、測試結果和提案由維護者按證據更新。
3. 同步更新文件內的版本、統計、首頁和測試斷言。若變更了金鑰或工具能力，在隔離實例重驗後才更新實測結論。
4. 執行來源比對、單元和瀏覽器檢查。按[技術文件的人工驗收](docs/operations/testing.mdx)覆核五類反例。另核對環境設定範本、遷移結果、預設註冊、GraphQL 完整輸入型別及五份 CSV。這些人工項目未由 Pages CI 全部涵蓋。
5. 核對公開內容、搜尋索引及產物。保留測試範圍及未解問題。私有憑證、測試原始資料和實例設定值留在受控環境。

```bash
node scripts/schema.mjs ../leadstech-cms-core
node scripts/routes.mjs ../leadstech-cms-core
```

## 發佈與回復

`.github/workflows/pages.yml` 在 PR 執行檢查。公司文件庫的 main 通過後，GitHub Actions 只部署本次建立的 `build/`，核對線上 `revision.txt`、首頁 SHA-256 和主要文件。公開 revision 記錄的是文件庫 commit。

若需回復，請針對問題提交建立反向提交，重跑檢查後按同一路徑發行。文件部署不會更新 CMS 核心、客戶模組或網站內容。
