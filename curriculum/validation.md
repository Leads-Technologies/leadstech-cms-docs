# 課程重構驗收紀錄

2026-12-29（香港時間）在本機使用 Node.js 22.24.0、npm 10.9.9、TypeScript 5.9.3 和 Docusaurus 3.10.2 驗收。原始基準為 `574b3ff`。下表記錄推送前的本機驗收。遠端建置與發佈結果見 [GitHub Actions](https://github.com/Leads-Technologies/leadstech-cms-docs/actions/workflows/pages.yml)。

[原始盤點](audit.md) · [逐篇對照](migration.md) · [完整目錄](catalog.md) · [圖表](diagrams.md) · [外部網址](references-check.md) · [重跑方式](../README.md)

## 執行結果

| 檢查方式 | 結果 |
| --- | --- |
| `npm install`、`npm run typecheck`、`npm test` | 安裝及型別檢查通過，網站測試 30/30 |
| `npm run test:training -- --web` | 解壓、重新安裝兩包並通過型別檢查。主練習 50/50，選修 4/4，45 段 MDX TypeScript 通過 strict 型別檢查。另實際執行五個 CLI、MCP 實驗與雙瀏覽器工作坊 |
| `npm run build`、`npm run verify` | 正式建置成功，目錄、轉址、錨點、圖表、程式碼和下載包驗證通過 |
| 正式根路徑的 Playwright 測試 | 直接對本機預覽執行同一套 `tests/browser`。Chromium 和 WebKit 各 40/40，合共 80/80 |
| `npm run test:e2e -- --config playwright.dev.config.ts` | 開發模式 Chromium 40/40 |
| 乾淨副本 `npm ci` 後重跑型別、單元、案例及 `npm run build:pages -- --test` | 未沿用原目錄的安裝、快取和 ZIP。GitHub Pages 子路徑建置與靜態驗證通過，Chromium 40/40 |
| 本機正式預覽 HTTP 讀取 | 157 個現址和 56 個舊址均能載入並指向預計的正式網址。8 個下載入口均回應 200，逐份比對原始位元組 |

逐篇瀏覽器驗收涵蓋 1,280、1,024、768、390 和 320 像素寬度，檢查水平溢出、React 載入、分頁、章末題和圖表實際尺寸。另測鍵盤搜尋、舊版進度、深色顯示、圖表縮放、程式碼複製按鈕、FAQ、詞彙、決策矩陣及互動實戰。

## 課程和網站

| 檢查 | 本次結果 |
| --- | --- |
| 文章編排 | 12 部分及 154 篇 MDX，標題、主體和 ID 無完全重複。側欄、文章內下一篇和實際上下篇互相對照 |
| 遷移 | 68 個舊 ID 全部有落點，12 個保留原址，56 個提供靜態轉址及開發路由。另測合併、拆分與舊版已讀紀錄 |
| 內容邊界 | 通用章節不用 CMS 的業務術語、API 或工具名。完整案例集中於 Part 08，案例 0 無業務依賴 |
| 導覽與練習 | 兩條可選專題、24 道章末題、五組共 17 項實戰自評、16 項當次工程覆核、42 題 FAQ 和十類共 87 個詞彙 |
| 全站搜尋 | 157 個入口，含首頁、154 篇和兩個模擬器。核對 1,217 個可定位段落、圖號、中文及英文詞彙、FAQ、檔案和程式符號 |
| MDX 和連結 | 306 條上下篇連結、2,664 次頁內及跨頁錨點引用，連同側欄、導覽、分享網址、靜態資源及下載入口驗證 |
| 圖表與程式 | 34 張 Mermaid 均渲染出 SVG，有圖名、說明、可見尺寸和放大功能。130 個語法高亮區塊，25 個完整程式區塊與來源檔逐字一致 |
| 下載 | 兩份 ZIP 共 67 個白名單檔案，含鎖檔及 `.env.example`。核對內容和路徑，排除 `.env`、相依目錄和演練資料庫 |
| 外部資料 | [140 個網址](references-check.md)均有非空白 HTTP 200 回應，已列出 10 個最終位置不同的連結。版本、協議修訂和支援範圍見[官方資料表](../docs/references/official-documentation.mdx) |

`npm run verify` 會核對建置成品與搜尋索引、程式來源、下載包和導覽。另在測試副本中只改動被嵌入的 TypeScript 檔，連續建置，不清除快取，確認文章與 ZIP 都會更新。網站內部連結直接指向新文章。舊網址轉址保留查詢字串和片段，但已改寫的舊標題未必有同名錨點。

## 混合型 CMS 架構的驗收

從頂部「系統架構」或原有 `/docs/architecture/overview#圖-1整體系統架構` 書籤進入[通用架構](../docs/architecture/overview.mdx#整體系統架構)，可直接跳到 [CMS AI Agent 整體系統架構](../docs/case-studies/hybrid-cms-agent-architecture.mdx#整體系統架構)。兩圖各有九個元件。瀏覽器測試比對模型、知識庫和工具的水平位置，確認服務在三者上方，業務資料庫接在後端下方。另以完整圖名測試搜尋結果及跳轉位置。

與原站 `architecture/overview` 圖 1 比對，實戰主圖保留九個元件、十一條連線、各線的箭頭方向及元件的相對位置。說明文字配合練習包改寫，標明模型為選用、MCP 使用 stdio，並交代前端如何取得進度。

在 390 和 320 像素寬度切換「顯示全圖」和「分段閱讀」。檢查全圖模式無須橫向捲動，放大圖表時可完整看見 CMS User，關閉後保留閱讀模式。服務內部的分類、分流和批准移到 [Case 4 的圖 16](../docs/case-studies/unified-cms-ai-assistant.mdx#圖-16unified-ai-assistant-architecture) 展開。導讀另有逐行授權及本機程序圖。

本機前端以 HTTP GET 輪詢任務，後端用記憶體模擬圖中的 CMS Database。Case 4 另畫原生表單如何與助手共用後端。這幅整合設計圖中的 Queue、Outbox 和正式資料庫不在本機服務內。

在 `examples/cms-ai-agent` 執行 `npm run trace`。七個情境逐一啟動獨立的訓練服務，以 HTTP 對 Web Bridge 送出教學資料。下列數字是每個情境結束時的累計，批准決定的 HTTP 202 不當作完成。測試會核對[快照](../examples/cms-ai-agent/fixtures/architecture.json)與[實際執行](../examples/cms-ai-agent/apps/cases/trace.ts)，並檢查瀏覽器顯示的各步資料。

| 情境 | 清單驗證 | 工具呼叫 | 建頁請求 | 實際提交 | 服務回報 |
| --- | ---: | ---: | ---: | ---: | --- |
| `read` | 0 | 0 | 0 | 0 | 引用「新增語言版本」 |
| `single` | 1 | 1 | 1 | 1 | 一次性補答後批准一頁 |
| `bulk` | 1 | 10 | 10 | 10 | 明示重新附檔後批准十頁 |
| `mixed` | 0 | 0 | 0 | 0 | 一句同時提問及操作，停止並澄清 |
| `cancel` | 0 | 0 | 0 | 0 | 預覽後取消 |
| `lost` | 1 | 10 | 10 | 10 | 核對前 9 筆成功、1 筆未知。之後 10 筆成功，計數未增加 |
| `conflict` | 2 | 2 | 2 | 1 | 第二份同名任務失敗，第一份已保存 |

## 五個案例的驗收證據

| 實戰 | 可重現結果 |
| --- | --- |
| [0　Basic LLM Application](../docs/case-studies/basic-llm-application.mdx) | 三則訊息得到 `index-guide`、`failed` 和 12 秒。HTTP 429 回報 `RATE_LIMIT`，截斷、拒答、來源錯誤和非法欄位均不當作合格報告 |
| [1　CMS 文件問答](../docs/case-studies/cms-documentation-qa-agent.mdx) | 四段手冊、八維教學向量。五題正例 Hit@1、Hit@2、正確引用均為 5/5，MRR@2 為 1.000，合理拒答 2/2。另以排名錯誤、引文錯誤及撤權測試評分和拒答 |
| [2　單頁建立](../docs/case-studies/cms-page-creation-agent.mdx) | 補齊英文 About Us 內文，批准後透過本機 HTTP 建立一份草稿，模型回應與已驗證回執配對。取消、缺值或越界工具提案均無提交 |
| [3　MCP 批量建立](../docs/case-studies/cms-mcp-bulk-page-creation.mdx) | 實際 stdio Client 與 Server 執行工具發現和調用。十筆 Excel 中一筆衝突時有九筆提交。另測第 9 行回執遺失，在同程序和重新啟動後皆能核對十筆，沒有重送 |
| [4　統一助手](../docs/case-studies/unified-cms-ai-assistant.mdx) | 同一次對話先問手冊，再補齊及批准單頁，另行批准十頁批次。最後有兩個任務、11 次工具呼叫、11 筆提交。40 題離線分流符合標註 40/40，含來源與文字 10/10、動作欄位 8/8、拒答 5/5 |

[主練習包](../examples/cms-ai-agent/README.md)的 `npm run evaluate` 不會觸發寫入。提交和故障恢復另經 CLI、HTTP、MCP 和瀏覽器確認。在 Chromium 和 WebKit 的網頁工作坊中，重複送出兩筆同名草稿後，累計 15 次呼叫、13 筆提交。獨立的回執遺失測試從九筆已知、一筆待查恢復為十筆已知，提交總數維持十筆。

**根目錄的 `npm run evaluate` 另有用途。** [六題固定示例](../static/samples/evaluation.json)刻意包含漏檢和 `q5` 意圖誤判，供[評估課](../docs/evaluation/rag-evaluation.mdx)手算。Hit@3 為 0.667、Recall@3 及 MRR@3 均為 0.500、正確拒答比例 1.000、意圖分類準確率 0.833，未批准寫入零次。兩組分數不能用來比較線上模型品質。

## 驗證範圍

- 教材使用虛構 CMS、合成檔案、示例身份及本機服務。預設模型回應是經 SDK 驗證的替身。沒有啟用付費模型、外部向量服務或真實 CMS，沒有傳送企業資料。
- 本機向量索引與業務狀態預設保存在記憶體。SQLite 選修只保存一次批量演練的最少核對資料。實際部署仍需驗證多租戶授權、持久化寫入與恢復、資源隔離、成本及負載。
- 安裝時 npm 對 `webpack-dev-server → sockjs → uuid@8.3.2` 發出間接相依套件棄用提示。保留 Docusaurus 相容的鎖檔，後續隨上游更新重測。Node.js 22 執行 SQLite 選修時可能顯示實驗功能提示。
