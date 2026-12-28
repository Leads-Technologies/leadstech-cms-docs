# CMS AI Agent Learning Center

Learn how to build AI Agents for our CMS platform.

[開啟教學中心](https://leads-technologies.github.io/leadstech-cms-docs/) · [統一入口練習](https://leads-technologies.github.io/leadstech-cms-docs/assistant) · [批量建頁實戰](https://leads-technologies.github.io/leadstech-cms-docs/docs/workflow/bulk-page-creation) · [Agent Framework 選型](https://leads-technologies.github.io/leadstech-cms-docs/docs/technology/choosing-agent-framework)

以繁體中文撰寫的內部技術課程。10 章、68 篇 MDX、22 張 Mermaid 圖與 20 道章末情境題。第一個實戰是 **CMS Bulk Page Creation Agent**。先分辨文件問答與建頁要求，再由一份草稿逐步練習十筆 Excel 匯入、核對、批准、結果確認及故障恢復。

這個版本可公開閱讀和下載。所有練習使用虛構資料。請勿上傳真實客戶檔案、內部手冊、個人資料或金鑰。GitHub Pages 只提供靜態網站，Node.js、MCP 和測試 CMS 在自己的電腦執行。

## 啟動文件站

使用 Node.js 22.24.0 與 npm，專案的 `.nvmrc` 已指定測試版本。若有 nvm，可先執行 `nvm install` 及 `nvm use`。在本目錄執行以下命令。

```bash
npm install
npm run start
```

在瀏覽器開啟 [本機首頁](http://127.0.0.1:3280/)，頁首應顯示「CMS AI Agent Learning Center」。`npm run start` 和 `npm run serve` 預設只在本機使用 3280 埠。若已開啟此站，直接使用現有網址即可。要臨時換埠，可執行 `npm run start -- --port 3282`，並按終端顯示的網址開啟。開發模式支援熱更新。文件和瀏覽器練習不需要 OpenAI 金鑰、公司帳戶或 CMS 服務。首次安裝需要 npm registry 或完整套件快取。

| 想先完成的事 | 本機入口 |
| --- | --- |
| 從同一個輸入框測試手冊問答、建頁與混合意圖 | [統一入口練習](http://127.0.0.1:3280/assistant) 和 [圖 6](http://127.0.0.1:3280/docs/workflow/unified-entry) |
| 用網頁實際透過 MCP 呼叫本機測試 CMS | [圖 7 與驗收表](http://127.0.0.1:3280/docs/workflow/integration-workshop) 和下方 `npm run web` |
| 跑一次有預覽、批准及 MCP 呼叫的完整服務 | [TypeScript 工作坊](http://127.0.0.1:3280/docs/workflow/integration-workshop) 和 [練習包說明](examples/cms-ai-agent/README.md) |
| 五分鐘內試一次取消與批准 | [從零開始](http://127.0.0.1:3280/docs/introduction/overview) |
| 按團隊角色選擇閱讀次序 | [學習路線](http://127.0.0.1:3280/docs/introduction/learning-roadmap) |
| 確認各模組責任 | [架構總覽](http://127.0.0.1:3280/docs/architecture/overview) 及 [About Us 時序圖](http://127.0.0.1:3280/docs/architecture/component-communication) |
| 看搜尋結果、手冊來源與證據不足 | [RAG 練習](http://127.0.0.1:3280/docs/rag/rag-workflow) |
| 從指令或 Excel 建立草稿 | [實戰教學](http://127.0.0.1:3280/docs/workflow/bulk-page-creation) 及 [模擬器](http://127.0.0.1:3280/lab) |
| 選擇 Agent Framework | [OpenAI Agents SDK、LangChain、LangGraph 和多 Agent](http://127.0.0.1:3280/docs/technology/choosing-agent-framework) |
| 查 SDK、協議與安全指引 | [官方參考](http://127.0.0.1:3280/docs/references/official-documentation) |

## 五句驗收

在「統一入口」逐句試「如何建立多語言頁面？」、「如何上傳圖片？」、「幫我建立一個 About Us 頁面」、「幫我建立 10 個產品頁面」、「幫我更新所有產品頁面的描述」。依次應取得兩份手冊答案、提示補欄、提示補十筆檔案、更新要求已識別但未開放。首次送出全部零寫入。在 `examples/cms-ai-agent` 完成 `npm ci` 後，執行 `npm run evaluate -- --suite=assistant` 可單獨比對這五句的分流、引用、欄位及筆數。詳細方法見[意圖與整合流程](docs/workflow/unified-entry.mdx)及[Framework 選型](docs/technology/choosing-agent-framework.mdx)。

## 本機整合實作

從網站根目錄另開終端，執行下列指令。Node.js 整合包與文件網站分開安裝。

```bash
cd examples/cms-ai-agent
npm ci
npm run typecheck
npm test
npm run evaluate -- --suite=assistant
npm run evaluate
npm run chat
```

先問「如何建立一個新頁面？」，再輸入「建立一個 About Us 頁面，語言 en，內容：Meet our team.」。只有在獨立的預覽決定提示才輸入 `APPROVE v1`。用 `:text` 和 `:excel` 驗證兩份指令檔，`:quit` 離開。這個目錄的 `npm run evaluate` 會用 40 條合成訊息跑實際分流，和網站根目錄用六條固定排名驗算公式的命令不同。

若想用瀏覽器代替終端，先以 `:quit` 結束上述練習，留在 `examples/cms-ai-agent`，執行以下指令。

```bash
npm run web
```

開啟終端列出的臨時網址。先查手冊，再「建一頁」。核對後批准，應取得 `pg-1001`。按「繼續練習」，分別測試兩行文字檔及十筆 Excel。每次重新啟動都有獨立資料。此網頁透過同源前端服務把附件交給本機 Agent Service，真正使用 MCP SDK 及本機測試 API。只有一個固定的練習身份，沒有登入功能。請只在本機單人使用合成資料，不要公開服務。

## 建置與檢查

```bash
npm run build
npm run verify
npm run serve
```

建置輸出至 `build/`，可用靜態伺服器提供。`npm run serve` 用來在本機檢視建置版。切換使用同一連接埠的服務前，先以 Ctrl+C 關閉上一個服務。CI 可使用 `npm ci` 按根目錄 lockfile 安裝。

| 指令 | 涵蓋範圍 |
| --- | --- |
| `npm run typecheck` | 文件站、外掛及根目錄測試的 TypeScript 型別 |
| `npm test` | 課程完整性、程式片段語法、JSON Schema、模擬器、虛構手冊、建頁適配器、權限及回執 |
| `npm run evaluate` | 以六筆合成資料驗算 Hit@3、Recall@3、MRR@3、意圖分類和寫入數。這些數值不能用作線上模型成績 |
| `npm run examples` | 只從明列的教材、練習檔及合成手冊建立兩個下載包。啟動及建置前會自動執行 |
| `npm run verify` | **建置後**核對搜尋索引、分頁次序、錨點、靜態檔、Mermaid SVG、語法高亮、練習包及官方參考清單。外部連結需由維護者逐一查閱 |
| `npm run test:training` | 在臨時目錄重建兩個下載專案，執行 npm ci、型別檢查、SDK 和回歸測試、逐段檢查 MDX 的 TypeScript、重播工作坊。不會發送模型請求 |
| `npm run test:training -- --web` | 額外用 Chromium 和 WebKit 對下載包操作同一個真實 HTTP 入口，檢查 MCP、重載、同名衝突及逾時核對 |
| `npm run build:pages -- --test` | 在 GitHub Pages 專案路徑建置、驗證，並以 Chromium 測試同一份成品 |
| `npm run test:e2e` | 使用 Playwright 啟動本機建置版，逐篇檢查桌面與手機版面，測試互動、真實 Excel 檔及本機 HTTP 測試服務 |

### 瀏覽器測試

首次使用時只需安裝測試要用的瀏覽器。以下在網站根目錄分別執行。開發測試啟動暫時的本機開發服務。測試完成後會關閉對應服務。

```bash
npx playwright install chromium webkit
npm run test:training -- --web
npm run build
npm run test:e2e
npm run test:e2e -- --browser=webkit
npm run test:e2e -- --config playwright.dev.config.ts
```

工作坊測試使用本機臨時連接埠。文件站的測試綁定 `127.0.0.1` 的 3278 或 3279 連接埠，預期網站位於根路徑。`test-results/` 會保留測試截圖及失敗時的追蹤檔。測試的範例資料全部為虛構內容。

## 目錄

```text
.
├── .github/workflows/pages.yml       Pull Request 驗證及主分支部署
├── course.json                      十章與閱讀順序
├── docusaurus.config.ts             Docusaurus、導覽、佈景與嚴格連結檢查
├── sidebars.ts                      從 course.json 建立側欄和分頁
├── docs/                            教學 MDX
│   ├── introduction/   fundamentals/   architecture/   technology/
│   ├── rag/            mcp/            workflow/
│   ├── security/       testing/        roadmap/
│   └── glossary/       references/     faq/
├── src/
│   ├── pages/                       首頁、/assistant 統一入口與 /lab 模擬器
│   ├── components/                  首頁插圖、知識練習與情境題
│   ├── learning/                    章末題庫和重溫文章
│   ├── lab/                         引入 Node.js 練習包共用的分流、Excel 和問答規則
│   ├── theme/                       搜尋欄、圖表縮放和已讀進度
│   └── css/                         全站字體與響應式樣式
├── plugins/                         本機索引與建置期 Mermaid 渲染
├── static/
│   ├── outputs/cms-agent-lab/        products.xlsx 教學範本
│   └── samples/                      手冊、預覽 Schema、評估資料及下載包
├── examples/
│   ├── cms-ai-agent/                 統一入口、Agent Service、MCP、合約與測試 API
│   └── openai-practice/              七份 MDX 程式共用的鎖檔、測試及使用指引
├── vendor/                          Mermaid 官方發行檔與授權
├── scripts/                         打包、評估與網站驗證
└── tests/                           unit 和 browser 測試
```

## 三種練習的界線

**網站內練習**　[三欄 Excel](static/outputs/cms-agent-lab/products.xlsx) 只有一張工作表，依次為 `title`、`language`、`content`。模擬器只在瀏覽器讀取最多 10 筆純文字，拒絕公式、合併及隱藏資料。指令遵循畫面範例格式。試一次衝突，核對第 5 行需要改名，另一次逾時應核對第 9 行。重新整理會移除任務資料。知識練習採用預設問法、關鍵字和虛構手冊，沒有使用模型或真實 ACL。

**MCP 程式練習**　下載包對應 [examples/cms-ai-agent](examples/cms-ai-agent/README.md)。`npm start` 先以固定 About Us 資料單獨驗證工具。`npm run chat` 和 `npm run web` 分別用終端及前端網頁從統一入口跑問答與任務兩條路徑。實際安裝的 MCP SDK v2.6.0 在主線指定 2026-07-28 修訂，使用 stdio 與本機測試 CMS。另有 Streamable HTTP 的 Fetch 邊界測試。預設分類及檢索使用固定規則。`npm run chat:openai` 和 `npm run evaluate:openai` 是另外的連網選修，請先閱讀資料與費用限制。

**OpenAI 程式練習**　[使用指引](examples/openai-practice/README.md) 說明如何安裝及執行七個 TypeScript 練習。下載包由文章產生，在 `static/samples/openai-practice.zip`。只在已獲准的伺服器端環境執行。真實 API 及向量儲存可能收費，須核對資料政策、追蹤設定及清理練習資源。

## 維護課程

- 以 [course.json](course.json) 管理正式閱讀次序。新增文章時提供 title、sidebar_label、description、學習目標、注意事項、總結及延伸閱讀。同步調整篇數測試與 [章末題庫](src/learning/checks.ts)。
- 本站採用 Docusaurus 3.10.2 的 docs、pages 與 classic theme。`⌘ K` 或 `Ctrl K` 開啟本機搜尋，會按需讀取文章索引。已讀進度只在同一瀏覽器的 localStorage 保留文章識別碼。
- 可按圖號或圖名直達架構圖。試搜「圖 6」、「圖２」、「知識查詢流程」或「Knowledge Query Flow」。搜尋索引包含 Mermaid 的單行 `accTitle` 和 `accDescr`。每個二級標題下放一張圖，建置後由 `npm run verify` 核對標題與錨點。
- 直接使用 Mermaid 程式碼圍欄。建置外掛使用 [Mermaid 13.0.0](vendor/README.md) 產生 SVG，失敗會中止建置。只允許受信任及經審查的 MDX 進入文件庫，禁止把使用者輸入交給這個建置流程。
- 更新外部連結前逐一打開對應官方技術頁，核實內容、支援版本及套件名稱，在 [官方參考頁](docs/references/official-documentation.mdx) 更新紀錄。核對 SDK 範例後重新建置。
- 若更改練習包的源檔，執行 `npm run examples` 重新產生下載內容。共用規則位於 `examples/cms-ai-agent/packages/learning`。修改合成檔案時同步調整練習包 `fixtures` 及 `static` 版本。修改過的 MDX 需重新建置並核對生成結果。

## GitHub Pages 自動部署

維護者只需更新 `main`。在 [Actions](https://github.com/Leads-Technologies/leadstech-cms-docs/actions/workflows/pages.yml) 查看進度。網站使用 [Learning Center CI/CD](.github/workflows/pages.yml) 發佈，不用自行提交 `build/`。舊的 `gh-pages` 分支保留上一次手動發佈的快照。

| GitHub 事件 | 自動檢查 | 發佈條件 |
| --- | --- | --- |
| 向 `main` 提交或更新 Pull Request | 執行型別、單元、練習包、建置及 Chromium 測試 | 只驗證，沒有部署權限 |
| 合併或直接推送到 `main` | 重跑同一套檢查 | 公司倉庫的最新 `main` 通過後，發佈這次測試過的 `build/` |
| 在 Actions 選擇 Run workflow | 重新執行流程 | 選擇 `main` 可重建並發佈，其他分支只驗證 |

### 部署如何運作

1. **Test and build** 按 `.nvmrc` 和三份 npm lockfile 安裝相依套件，驗證兩個下載包及本機 MCP 工作坊。測試使用合成資料，不依賴公司 CMS、付費 API 或其金鑰。
2. `npm run build:pages -- --test` 依 `package.json` 的 `homepage` 在 `/leadstech-cms-docs/` 路徑建置，檢查文章、導覽、圖表與連結。Chromium 直接測試這個版本，包含手機版面、五句分流、Excel、審批及練習包下載。
3. **Deploy to GitHub Pages** 在 `github-pages` 環境執行。先核對提交仍是 `main` 最新版本，再發佈已測試的靜態成品。這個工作不會再安裝相依套件或執行專案程式碼。使用 GitHub 提供的短期憑證，只有此工作取得 `pages: write` 與 `id-token: write`。
4. 發佈後核對 [線上版本](https://leads-technologies.github.io/leadstech-cms-docs/revision.txt) 和首頁 SHA-256，再請求統一入口、建頁模擬器、深層文章、兩個練習包及 Excel 範本。可以把線上版本與 `git rev-parse origin/main` 比較，先執行 `git fetch origin main` 更新本機記錄。

### 本機重現 CI

在原始碼根目錄執行。首次測試請安裝 Chromium。Linux 環境若缺系統相依套件，可使用 `npx playwright install --with-deps chromium`。

```bash
npm ci
npm run typecheck
npm test
npm run test:training
npx playwright install chromium
npm run build:pages -- --test
```

`npm run build:pages` 可以只建置和驗證靜態檔案。這些本機指令均不發佈。若要回到根路徑測試，重新執行 `npm run build` 後再執行 `npm run test:e2e`。

### 失敗處理與回復

- **檢查失敗**　開啟失敗的步驟，按上列命令重現。修正後再提交，現有網站仍可使用。Pull Request 的結果供審查使用，是否強制阻止合併由倉庫的規則決定。
- **發佈失敗**　在 [Pages 設定](https://github.com/Leads-Technologies/leadstech-cms-docs/settings/pages) 核對 Source 是 GitHub Actions，確認 `github-pages` 環境允許 `main`。若提交已過時，使用最新的 `main`。成品只保留一天，過期時以 Run workflow 重新建置。
- **上線核對失敗**　新版可能已經公開。先比對 `revision.txt`、Actions 日誌及失敗的網址。要回復內容，在新分支以 `git revert` 撤回有問題的內容提交，通過檢查再合併回 `main`。流程會發佈新的回復提交，不會自動回滾。

## 公司內部部署與真實 CMS 整合

本機預設站點是 `http://127.0.0.1:3280`，根路徑為 `/`。正式建置時可設定 `SITE_URL` 為站點來源，以及 `BASE_URL` 為以斜線開始及結束的服務路徑。若設定子路徑，請在相同環境下執行 `npm run build` 和 `npm run verify`。靜態主機要支援將無副檔名的深層網址解析至對應的 `.html`。

文件站本身沒有登入功能。若要加入只限公司查閱的材料，請另設私有原始碼倉庫與受保護的部署環境，以公司現有 SSO 或內網閘道保護整個站點，包括 HTML、搜尋索引、JavaScript、Excel 及下載包。不要將金鑰、客戶資料或未批准的內部文件放入公開倉庫或建置。

接入實際 CMS 前需確認建頁 API、必填欄位、父頁與語言規則、草稿回執、身份委派、站點和租戶權限、冪等與操作查詢、手冊版本及閱讀權、檔案處理政策、模型和資料地區、監控與 Audit Log 保存政策。詳見 [Phase 6](docs/roadmap/phase-6-production-readiness.mdx)。
