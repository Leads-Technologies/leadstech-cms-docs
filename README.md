# AI Agent Engineering Learning Center

給熟悉 HTTP、JSON、資料庫及基本授權的軟件工程師。全課以繁體中文講解，保留英文技術術語。讀者從一次模型請求開始，學習查證答案、執行工具、保存狀態、測試故障，再根據實測結果做技術選型。

[第一篇](docs/overview/what-is-ai-agent.mdx) · [完整學習路線](docs/overview/learning-roadmap.mdx) · [154 篇文章目錄](curriculum/catalog.md) · [混合型 CMS 架構導讀](docs/case-studies/hybrid-cms-agent-architecture.mdx) · [實戰程式](examples/cms-ai-agent/README.md) · [工程驗收清單](docs/references/engineering-checklists.mdx)

## 怎樣開始

使用 `.nvmrc` 所列的 Node.js 22.24.0 及 npm。若已安裝 nvm，可先執行 `nvm install` 與 `nvm use`。第一次安裝需要 npm registry 或完整快取。

```bash
npm install
npm run start
```

開啟[本機首頁](http://127.0.0.1:3280/)。若已用 `npm run serve` 預覽建置版，可直接閱讀，或以 `npm run start -- --port 3282` 開另一個開發服務。文件站和五個實戰的預設路徑都不需要模型金鑰。

## 主線與專題

[首頁](src/pages/index.tsx)與[側欄](sidebars.ts)共用 [course.json](course.json)。每部分先交代目標和先修，文章提供可驗收的練習及下一篇，章末有兩題情境自測。全程共 12 部分、154 篇 MDX、34 張 Mermaid 圖、24 道章末題。

| 階段 | 依序閱讀 | 交付成果 |
| --- | --- | --- |
| Understand | [00 Overview](docs/overview/what-is-ai-agent.mdx) → [01 LLM 應用](docs/fundamentals/what-is-llm.mdx) → [02 工具與 Agent](docs/tool-calling/what-is-tool-calling.mdx) → [03 RAG](docs/rag/what-is-rag.mdx) → [04 工具整合與 MCP](docs/tools/overview.mdx) → [05 工作流程](docs/orchestration/overview.mdx) | 有邊界的模型請求、引用、工具回合及狀態圖 |
| Design | [06 可靠性、安全與評估](docs/security/authentication.mdx) → [07 系統架構與設計模式](docs/architecture/overview.mdx) | [參考架構](docs/architecture/reference-architecture.mdx)、權限模型、故障測試和可觀測的驗收標準 |
| Build | [08 架構導讀與五個實戰案例](docs/case-studies/hybrid-cms-agent-architecture.mdx) | 一套可執行的 TypeScript 專案，包含文件問答、工具、MCP 與統一助手 |
| Decide | [09 技術選型](docs/technology/selection-overview.mdx) → [10 FAQ](docs/faq/general-concepts.mdx) → [11 詞彙與參考](docs/references/glossary.mdx) | [決策矩陣](docs/technology/decision-matrix.mdx)、42 題排障、十類術語及上線檢查 |

只做文件問答，可從 01 走 **Knowledge Retrieval Track** 進入 03。只做業務整合，可從 02 走 **Tool Integration Track** 進入 04。RAG 與 MCP 彼此獨立，兩條專題都應按風險補上授權、評估和相關架構。完整程式集中在 Part 08。

按 `⌘ K` 或 `Ctrl K` 開啟本機搜尋。可用「圖 4」、「MCP Client」、「FAQ 429」或「Glossary MRR」直接定位。已讀狀態與實戰自評分開保存在該瀏覽器，不會上傳。舊版已讀紀錄按原文主篇遷移，合併時去重，拆分時只算一次。工程上線檢查只保留當次勾選，另有[可下載的工程驗收表](static/samples/engineering-review.md)。

## Part 08 實戰

Case 0 沒有 CMS 業務依賴。Case 1 至 4 共用一份虛構的編輯指南與教學系統。所有 API、資料、權限、限制和回執均為示例。請只用合成資料，勿輸入客戶內容、個人資料或真實憑證。

先開啟[本機架構導讀](http://127.0.0.1:3280/docs/case-studies/hybrid-cms-agent-architecture)，從前端、意圖分類和分流器追到 RAG 或 MCP，再對照授權、回執和實際程序。導讀內的七組重播取自練習包。進入練習目錄並安裝後，執行 `npm run trace` 即可在本機重新量度。

在另一個終端由網站根目錄進入練習專案。下載 ZIP 的讀者直接進入解壓後的 `cms-ai-agent`。

```bash
cd examples/cms-ai-agent
npm ci
npm run typecheck
npm test
npm run case:0
```

| 對應文章 | 在練習專案執行 | 如何驗收 |
| --- | --- | --- |
| [0 · Basic LLM Application](docs/case-studies/basic-llm-application.mdx) | `npm run case:0` | 三則對話產生建置報告。以 `-- --busy` 測試 429 |
| [1 · CMS Documentation Q&A Agent](docs/case-studies/cms-documentation-qa-agent.mdx) | `npm run case:1 -- --evaluate` | 四段手冊、向量排名、逐字引文及七條中英文測試，包含拒答 |
| [2 · CMS Page Creation Agent](docs/case-studies/cms-page-creation-agent.mdx) | `npm run case:2` | 為英文 About Us 補上 `Meet our team.`，批准後才呼叫本機 HTTP 服務建立一份草稿 |
| [3 · CMS MCP Server 與批量建頁](docs/case-studies/cms-mcp-bulk-page-creation.mdx) | `npm run case:3 -- --lost-receipt` | 用[十行 Excel](static/outputs/cms-agent-lab/products.xlsx) 檢查預覽。批准後核對第 9 行，輸入 `CHECK` 找回回執，總提交數維持 10 |
| [4 · Unified CMS AI Assistant](docs/case-studies/unified-cms-ai-assistant.mdx) | `npm run case:4` 或 `npm run web` | 先查詢手冊，再補齊單頁及預覽批量任務，分別批准。CLI 輸入 `:metrics` 核對兩份任務及 11 筆提交 |

**批准是獨立的決定。** 在終端核對目前的預覽後，才於專用提示輸入 `APPROVE v1`。可輸入 `CANCEL`，在對話模式以 `:quit` 離開。`npm run evaluate -- --suite=assistant` 只重播五句核心驗收，`npm run evaluate` 重播 40 條分流標註。兩者都不寫入資料，真正的工具及回執另以整合測試驗收。

### 三種執行環境

- [統一入口](http://127.0.0.1:3280/assistant)和[批量模擬器](http://127.0.0.1:3280/lab)在瀏覽器處理預設問法、文字及 Excel。附件留在頁面內，重新整理清除模擬狀態。網頁上的讀權只是教學開關。
- [主練習包](examples/cms-ai-agent/README.md)使用官方 SDK、合成模型回應、八維教學向量及記憶體索引。Case 2 實際發出本機 HTTP 請求，Case 3、4 另啟動 stdio MCP Server。`npm run web` 提供同一流程的單人本機前端。預設狀態隨程序結束消失，`--checkpoint` 只供跨程序唯讀對帳。
- [選修練習包](examples/openai-practice/README.md)保留七份伺服器端 SDK 程式。真實 LLM、Embeddings、託管搜尋及檔案上傳可能傳出資料及產生費用。僅在獲准後依各包的 `.env.example` 設定本機環境。測試使用合成回應，沒有量度線上模型品質。

## 建置與驗證

以下在**網站根目錄**執行。先以 `npx playwright install chromium webkit` 安裝本機測試用瀏覽器。CI 使用 `npm ci` 鎖定依賴。

```bash
npm run typecheck
npm test
npm run evaluate
npm run test:training -- --web
npm run build
npm run verify
npm run test:e2e
npm run serve
```

- `typecheck` 與 `test` 檢查網站 TypeScript、側欄、內文順序、遷移、情境題、資料合約及示例。根目錄 `evaluate` 用[六題合成資料](static/samples/evaluation.json)驗算 Hit@3、Recall@3、MRR@3、拒答、分類及寫入次數。
- `test:training` 重新打包，在臨時目錄解壓、安裝、檢查型別、執行測試，核對 MDX TypeScript、MCP 實驗及五個案例。`--web` 另用 Chromium 和 WebKit 操作本機網頁並驗證遺失回執。
- `build` 產生 `build/`。`verify` 對照目錄、搜尋段落、上下篇、圖表、錨點、程式碼、下載包及舊網址。`serve` 使用 3280 埠，和 `start` 擇一。
- `test:e2e` 在 3278 埠啟動建置版，逐篇測試桌面和手機。另可用 `npm run test:e2e -- --browser=webkit`，或用 `npm run test:e2e -- --config playwright.dev.config.ts` 在 3279 埠驗證開發模式。
- `npm run check:references` 使用 curl 連網重查外部資料，與離線驗證分開。附加 `-- --record` 可更新[外部連結紀錄](curriculum/references-check.md)。更新教材前須閱讀官方內容，核實版本與支援範圍，另更新課文日期。

## 維護與遷移

[原有盤點](curriculum/audit.md) · [逐篇遷移](curriculum/migration.md) · [文章與新增項目](curriculum/catalog.md) · [圖表對照](curriculum/diagrams.md) · [驗收紀錄](curriculum/validation.md)

1. 文章位於 `docs/`。先修改 [course.json](course.json) 的章節順序與分組起點，更新 MDX 的標題、側欄短名、描述、先修與下一步，並檢查[章末題庫](src/learning/checks.ts)。執行 `npm run curriculum` 重新產生目錄及遷移表。
2. [migration.json](curriculum/migration.json) 記錄舊文主篇及其他去向。原有 68 篇中，12 個 ID 沿用，56 個轉址。正式版由 Docusaurus 產生靜態轉址，開發版由同一清單註冊路由。文章內應直接指向新 MDX。
3. [搜尋外掛](plugins/localSearch.ts) 按需載入索引。[Mermaid 外掛](plugins/diagrams.ts) 在建置時使用[本機發行檔](vendor/README.md)產生 SVG。每幅圖置於獨立二級標題之下，提供 `accTitle`、`accDescr` 和解讀文字。只編譯已審查的 MDX。
4. [程式碼外掛](plugins/examples.ts) 從 Part 08 的 `example` 圍欄[讀取並追蹤](plugins/example-source.cjs)對應的 TypeScript 原始檔。[打包程式](scripts/pack-example.mjs)只使用[公開檔案清單](examples/public-files.json)。修改手冊、Excel 或文字檔時要同步各包與 `static/`。`npm run examples` 重建兩份 ZIP，`start` 和 `build` 都會先執行。開發服務運行期間若只改動練習包，重新執行 `npm run examples` 同步下載檔。
5. [官方文件](docs/references/official-documentation.mdx)和[研究論文](docs/references/research-papers.mdx)是課程外部連結的總表。Provider、SDK 和協議修訂應分別記錄，避免用套件版本推斷模型或帳戶支援。

## 部署

`npm run build:pages -- --test` 讀取 `package.json` 的 `homepage`，以 GitHub Pages 子路徑建置、驗證，並用 Chromium 測試同一份成品。**這條本機命令不發佈網站。** 回到根路徑時重跑 `npm run build` 和 `npm run verify`。其他靜態主機可設定 `SITE_URL` 和 `BASE_URL`，後者須以斜線起訖。主機需支援無副檔名文章及轉址目錄的 `index.html`。

[GitHub Actions 流程](.github/workflows/pages.yml)對送往 `main` 的 Pull Request 執行檢查。指定倉庫的 `main` 推送或手動工作流才可在 `github-pages` 環境部署。部署前確認提交仍是分支最新版本，部署後核對 `revision.txt`、首頁校驗值、深層網址及練習下載。若失敗，先查工作流日誌、Pages 來源及環境分支規則。已發佈的錯誤版本需經新提交及相同檢查回復。

文件站沒有登入功能，搜尋索引和下載物同屬靜態公開內容。接入其他企業系統前，按[工程驗收清單](docs/references/engineering-checklists.mdx)重新設計真實授權、資料生命週期、冪等與復原、成本和可觀察性。練習服務僅供本機使用。
