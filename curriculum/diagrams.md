# Mermaid 圖表與新舊對照

全課程共 34 張圖，含 23 張流程或架構圖、10 張時序圖、1 張狀態圖。按教學用途計算，10 張全新，24 張承接、拆分或合併舊題。舊圖欄的序號對應下方盤點。

在站內以「圖 1」至「圖 17」或下表的完整圖名搜尋。未編號的圖也可輸入圖名定位。所有圖均有上下文、`accTitle` 和 `accDescr`。原始 Mermaid 隨 MDX 保存，建置時產生本機 SVG。窄螢幕可用「顯示全圖」查看所有分支，用「分段閱讀」左右捲動，或用「放大圖表」查看細節。

| 搜尋圖號 | 圖名與文章 | 類型 | 舊圖 | 變更及用途 |
| --- | --- | --- | --- | --- |
| 圖 1 | [AI Agent 整體架構](../docs/overview/what-is-ai-agent.mdx) | 流程 | 5 | 把入口、模型、唯讀證據、可執行工具和觀測放在同一張高層圖。 |
| — | [從觀察結果選擇下一步](../docs/overview/how-an-ai-agent-works.mdx) | 流程 | 新增 | 讓新讀者先看到觀察、追問和停止的分支。 |
| — | [十二部分的學習路線與兩個獨立專題](../docs/overview/learning-roadmap.mdx) | 流程 | 2 | 用 00 至 11 及兩條獨立專題取代原先的實作次序。 |
| — | [LLM Request 與 Response 的處理流程](../docs/fundamentals/llm-api.mdx) | 時序 | 新增 | 標出 Application、模型適配器與 Provider 回傳結果的次序。 |
| 圖 2 | [工具請求與回執時序](../docs/tool-calling/function-calling.mdx) | 時序 | 3 | 以唯讀操作區隔模型提案、應用執行和回送結果。 |
| — | [工具執行前後的檢查點](../docs/tool-calling/tool-execution-lifecycle.mdx) | 流程 | 7 | 抽出工具執行前後的驗證及錯誤處理。 |
| — | [Agent Loop 的停止條件](../docs/agents/agent-loop.mdx) | 流程 | 4 | 分清正常完成、等待人類、耗盡資源及再次推理。 |
| 圖 3 | [離線索引與版本切換](../docs/rag/rag-architecture.mdx) | 流程 | 11 | 展開離線處理、驗收和索引切換。 |
| 圖 4 | [知識查詢流程與文件引用](../docs/rag/rag-architecture.mdx) | 流程 | 10 | 把線上生成及引用自離線資料處理分開。 |
| — | [來源登記與索引發布](../docs/rag/document-ingestion.mdx) | 流程 | 新增 | 獨立描述來源版本、登記及發布，避免過早切換。 |
| — | [檢索前與生成前的核權](../docs/rag/retrieval.mdx) | 流程 | 12 | 改為一般資源的候選篩選及生成前重驗。 |
| — | [多跳檢索的證據鏈](../docs/rag/advanced-rag.mdx) | 流程 | 新增 | 進階課用相依證據說明何時需要第二次檢索。 |
| 圖 5 | [一個 Host 分別連接字典及報告服務](../docs/mcp/mcp-architecture.mdx) | 流程 | 13 | 同一 Host 連接兩個不同傳輸的服務。 |
| 圖 6 | [MCP 工具發現、提案、執行及驗收](../docs/mcp/tools.mdx) | 時序 | 15 | 將通用協議時序獨立，批量批准另見 Case 3。 |
| — | [本機與網絡兩種 MCP 傳輸路徑](../docs/mcp/streamable-http.mdx) | 流程 | 14 | 對照子程序與網絡服務各自的信任邊界。 |
| — | [匯出及封裝的任務相依圖](../docs/orchestration/task-decomposition.mdx) | 流程 | 18 | 用通用匯出任務示範哪些工作可並行，哪些必須等待。 |
| 圖 7 | [從草擬到完成或待對帳的狀態轉移](../docs/orchestration/state-management.mdx) | 狀態 | 19 | 以狀態圖表達批准、部分成功、未知和核對。 |
| 圖 8 | [批准前可以修改、取消或等候，批准時再核實](../docs/orchestration/human-in-the-loop.mdx) | 流程 | 16、22 | 共用一個批准流程，保留修改、重新檢查及取消。 |
| 圖 9 | [先確認是否有副作用，再決定重試或核對](../docs/orchestration/retry-and-recovery.mdx) | 流程 | 新增 | 由有無副作用及可查證性決定能否重試。 |
| — | [批准狀態與待送事件一起提交](../docs/reliability/state-persistence.mdx) | 流程 | 新增 | 把狀態和 Outbox 一起提交，再由派送程序接手。 |
| — | [報告助手的整體系統架構](../docs/architecture/overview.mdx) | 流程 | 5 | 用匯出報告分開提案、查證和執行，和 Part 08 的實戰圖逐層對照。 |
| 圖 10 | [通用 AI Agent 參考架構](../docs/architecture/reference-architecture.mdx) | 流程 | 5、6 | 補上資料庫、佇列、背景工作和監控，區分邏輯與實際部署。 |
| — | [從使用者決定到背景工作的結果查詢](../docs/architecture/communication-patterns.mdx) | 時序 | 8 | 用通用任務展示同步受理、非同步工作與結果查詢。 |
| 圖 11 | [原始碼、發布與執行拓撲](../docs/architecture/deployment-architecture.mdx) | 流程 | 9 | 分開原始碼組織、發布產物、部署單位與執行拓撲。 |
| — | [CMS AI Agent 整體系統架構](../docs/case-studies/hybrid-cms-agent-architecture.mdx) | 流程 | 5 | 沿用九個元件、三個並列分支與請求回程，區分手冊索引及 CMS Database。 |
| — | [從前端批准到 CMS 草稿回執的跨層時序](../docs/case-studies/hybrid-cms-agent-architecture.mdx) | 時序 | 新增 | 分開服務、Client、Server 與後端，追蹤逐項授權與回執。 |
| — | [本機工作坊的兩個連接埠和一個 MCP 子程序](../docs/case-studies/hybrid-cms-agent-architecture.mdx) | 流程 | 8、9 | 對照兩個 HTTP 入口、主程序與 stdio 子程序的實際通訊方向。 |
| 圖 12 | [Case 0 的 LLM 請求與報告驗證](../docs/case-studies/basic-llm-application.mdx) | 時序 | 新增 | Case 0 由三則訊息追到拒答、截斷和資料驗證。 |
| 圖 13 | [Case 1 索引手冊、檢索及附帶來源回答](../docs/case-studies/cms-documentation-qa-agent.mdx) | 時序 | 新增 | Case 1 追蹤索引、查詢、引用及證據不足的分支。 |
| 圖 14 | [Case 2 兩次模型交互與一次 CMS 寫入](../docs/case-studies/cms-page-creation-agent.mdx) | 時序 | 8、15 | Case 2 直接呼叫教學 API，區別真實回執及模型確認。 |
| 圖 15 | [Case 3 從 Excel、批准到 MCP 批量回執](../docs/case-studies/cms-mcp-bulk-page-creation.mdx) | 時序 | 20、21 | Case 3 結合十筆 Excel、批准、工具清單、逐行執行與核對。 |
| 圖 16 | [Unified CMS AI Assistant 的讀取與操作邊界](../docs/case-studies/unified-cms-ai-assistant.mdx) | 流程 | 1、6、17 | Case 4 展開服務的分類與分流，分開新訊息、補答及批准，標明獨立的 Client、Server 和 CMS Backend。 |
| 圖 17 | [Case 4 從知識查詢、補齊單頁到獨立批准批次](../docs/case-studies/unified-cms-ai-assistant.mdx) | 時序 | 新增 | Case 4 從前端追到後端，展示兩份批准、兩次任務查詢及結果回程。 |
| — | [既有 CMS 表單和 AI 助手如何共用後端](../docs/case-studies/unified-cms-ai-assistant.mdx) | 流程 | 5、9 | 正式整合的設計練習。分開原生表單、助手、Outbox 與 Worker，兩條寫入路徑共用業務後端。 |

## 原有圖表盤點

下面的序號僅用於遷移追蹤。原文主要落點與其他分拆內容另見[文章遷移表](migration.md)。

| 序號 | 原文 ID | 原圖主題 |
| ---: | --- | --- |
| 1 | `introduction/overview` | 文件查詢與建頁的分流 |
| 2 | `introduction/learning-roadmap` | 由 JSON 任務到上線驗收 |
| 3 | `fundamentals/function-calling` | 工具請求與回執時序 |
| 4 | `fundamentals/agent-loop` | Agent Loop 的停止條件 |
| 5 | `architecture/overview` | CMS AI Agent 整體系統架構 |
| 6 | `architecture/ai-agent-service` | Agent Service 請求路由 |
| 7 | `architecture/cms-mcp-server` | 工具邊界與授權 |
| 8 | `architecture/component-communication` | 建立 About Us 的完整時序 |
| 9 | `architecture/deployment` | 程式碼來源與執行單位 |
| 10 | `rag/what-is-rag` | 知識查詢流程與文件引用 |
| 11 | `rag/document-processing` | 手冊匯入流程 |
| 12 | `rag/rag-security` | 檢索前與生成前的核權 |
| 13 | `mcp/mcp-architecture` | MCP Host、Client 與 Server |
| 14 | `mcp/mcp-transport` | 兩種 MCP 傳輸方式 |
| 15 | `mcp/cms-mcp-implementation` | create_page 從批准到回執 |
| 16 | `workflow/overview` | 任務執行流程與人工批准 |
| 17 | `workflow/unified-entry` | 統一入口與意圖分流 |
| 18 | `workflow/task-planning` | 十個草稿的任務分解 |
| 19 | `workflow/state-management` | 建頁工作狀態轉移 |
| 20 | `workflow/integration-workshop` | 瀏覽器工作坊的 HTTP、MCP 及回執 |
| 21 | `workflow/bulk-page-creation` | 從文字或 Excel 到十筆執行結果 |
| 22 | `roadmap/phase-4-first-agent-action` | 第一次批准與執行 |
