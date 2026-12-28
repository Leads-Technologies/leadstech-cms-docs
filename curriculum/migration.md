# 舊文章與新課程的逐篇對照

本表從[重構前盤點](audit.md)和 [migration.json](migration.json) 產生，按原側欄順序列出全部 68 篇文章。舊文標題和路徑僅用於追溯，閱讀及搜尋共用[一套新課程](catalog.md)。

## 原有分類的去向

| 原分類 | 原篇數 | 主要去向 | 處理原則 |
| --- | ---: | --- | --- |
| Introduction | 4 | 00 | 合併開場、重寫學習順序與兩條獨立專題。 |
| AI Agent Fundamentals | 6 | 00、01、02 | 將全局定義前移，拆開模型請求、合約與工具迴圈。 |
| System Architecture | 8 | 07 | 07 教通用邏輯角色、介面與部署。08 架構導讀串起 CMS 前後端、意圖分流、RAG 和 MCP。 |
| Technology Stack | 6 | 04、09 | 技術比較放在實戰之後，SDK 操作移入練習。 |
| RAG Development | 7 | 03、06、08 | 拆開索引、線上檢索、生成與評估，保留互動問答。 |
| MCP Development | 7 | 04、08 | 先學整合選擇，再分角色、協議、傳輸和可執行實驗。 |
| Agent Workflow | 9 | 05、08 | 分開規劃、狀態、人工批准和批量執行，移入後段案例。 |
| Security & Testing | 10 | 06 | 分成安全、可靠性、測試及可觀察性。 |
| Implementation Roadmap | 7 | 00、08、11 | 用新路線取代舊六階段，分配至五個案例及工程驗收。 |
| Glossary & References | 4 | 09、10、11 | 擴充術語、來源、論文、疑難排解及決策工具。 |

## 如何讀取對照

- 主篇是舊書籤及已讀紀錄的落點。12 篇保留原址，56 篇透過 Docusaurus 轉址。舊的段落標題若已重寫，請用新文章目錄定位。
- 其他去向列出拆分、合併或遷出實戰後可接續閱讀的文章。每個名稱均連結到目前的檔案。
- 處理方式可重疊。保留 12 篇、移動 51 篇、拆分 31 篇、合併 16 篇、重寫 24 篇、擴充 2 篇。移動標籤指編排動作，轉址數以 ID 是否改變計。

## Introduction

| 舊 ID 及標題 | 處理 | 主篇 | 其他去向 | 取捨 |
| --- | --- | --- | --- | --- |
| `introduction/overview`<br/>從零開始建構 CMS AI Agent | 合併、重寫 | [00.01 甚麼是 AI Agent](../docs/overview/what-is-ai-agent.mdx) | [00.04 一次請求的旅程](../docs/overview/how-an-ai-agent-works.mdx) | 以查證與操作的交付證據開篇，移出五分鐘建頁實作。 |
| `introduction/project-background`<br/>為甚麼要在現有 CMS 加入 Agent？ | 拆分、重寫 | [00.02 LLM 應用如何演進](../docs/overview/evolution-of-ai-applications.mdx) | [02.09 何時值得使用 Agent](../docs/agents/when-to-use-agents.mdx) | 用需求變化解釋何時值得加入模型和工具。 |
| `introduction/use-cases`<br/>知識查詢與任務執行怎樣分流？ | 移動、重寫 | [00.03 知識、行動與混合要求](../docs/overview/types-of-ai-agent-applications.mdx) | [08.06 Case 4 · Unified CMS AI Assistant](../docs/case-studies/unified-cms-ai-assistant.mdx) | 保留知識與行動的比較，建頁語句留給統一入口驗收。 |
| `introduction/learning-roadmap`<br/>從第一句 Prompt 到十頁草稿 | 移動、重寫 | [00.07 學習路線與專題](../docs/overview/learning-roadmap.mdx) | [00.06 工程技術地圖](../docs/overview/ai-agent-engineering-landscape.mdx) | 用十二章與兩條可選路線取代六階段導覽。 |

## AI Agent Fundamentals

| 舊 ID 及標題 | 處理 | 主篇 | 其他去向 | 取捨 |
| --- | --- | --- | --- | --- |
| `fundamentals/what-is-ai-agent`<br/>甚麼是 AI Agent？ | 合併、重寫 | [00.01 甚麼是 AI Agent](../docs/overview/what-is-ai-agent.mdx) | [00.05 核心元件與資料邊界](../docs/overview/core-components.mdx)、[02.08 Chatbot、Workflow 與 Agent](../docs/agents/chatbot-vs-workflow-vs-agent.mdx) | 合併重複定義，分開元件責任和自主程度。 |
| `fundamentals/llm-and-prompt`<br/>LLM 怎樣閱讀你的 Prompt？ | 拆分、重寫 | [01.01 LLM 的生成機制](../docs/fundamentals/what-is-llm.mdx) | [01.02 LLM API 請求與回應](../docs/fundamentals/llm-api.mdx)、[01.03 Messages 與角色](../docs/fundamentals/messages-and-roles.mdx)、[01.04 Prompt Engineering](../docs/fundamentals/prompt-engineering.mdx)、[01.05 Context Window 與 Token](../docs/fundamentals/context-window-and-tokens.mdx) | 將生成、請求、訊息角色、指示與預算按依賴分開。 |
| `fundamentals/context-management`<br/>Context、Session 和任務狀態如何分工？ | 保留、重寫 | [01.06 Context Management](../docs/fundamentals/context-management.mdx) | [05.08 Conversation 與 Session](../docs/orchestration/conversation-and-session.mdx) | 保留最小輸入和歷史裁剪，多輪補答交由工作流。 |
| `fundamentals/function-calling`<br/>Tool Calling 的請求與回執 | 拆分、移動 | [02.02 Function Calling](../docs/tool-calling/function-calling.mdx) | [02.01 甚麼是 Tool Calling](../docs/tool-calling/what-is-tool-calling.mdx)、[02.03 工具定義與 Schema](../docs/tool-calling/tool-definition.mdx)、[02.05 工具執行生命週期](../docs/tool-calling/tool-execution-lifecycle.mdx)、[02.06 處理 Tool Result](../docs/tool-calling/tool-result-handling.mdx) | 保留量度字串與 call_id 配對，分開定義、執行及回傳。 |
| `fundamentals/structured-output`<br/>Structured Outputs 與兩層資料驗證 | 移動、重寫 | [01.07 Structured Outputs 與 JSON Schema](../docs/fundamentals/structured-outputs.mdx) | [08.02 Case 0 · Basic LLM Application](../docs/case-studies/basic-llm-application.mdx) | 保留可空候選及嚴格第二層驗證，基本實作移出業務背景。 |
| `fundamentals/agent-loop`<br/>Agent Loop 何時繼續，何時停止？ | 移動、拆分 | [02.07 Agent Loop](../docs/agents/agent-loop.mdx) | [05.02 深入 Agent Loop](../docs/orchestration/agent-loop-in-depth.mdx) | 保留停止圖，區分單輪模型和全任務預算。 |

## System Architecture

| 舊 ID 及標題 | 處理 | 主篇 | 其他去向 | 取捨 |
| --- | --- | --- | --- | --- |
| `architecture/overview`<br/>CMS AI Agent 整體系統架構 | 保留、拆分 | [07.01 整體系統架構](../docs/architecture/overview.mdx) | [07.02 Reference Architecture](../docs/architecture/reference-architecture.mdx)、[08.01 導讀 · 混合型 CMS AI Agent 架構](../docs/case-studies/hybrid-cms-agent-architecture.mdx)、[08.06 Case 4 · Unified CMS AI Assistant](../docs/case-studies/unified-cms-ai-assistant.mdx) | 07 以報告匯出示範整體架構，保留舊圖錨點。08 導讀沿用原圖九個元件和請求回程，按練習包改用 HTTP 輪詢，另附意圖分流和七組實測紀錄。 |
| `architecture/cms-frontend`<br/>CMS Frontend 如何呈現可核對的操作？ | 拆分、移動 | [07.03 Application Layer](../docs/architecture/application-layer.mdx) | [07.09 Communication Patterns](../docs/architecture/communication-patterns.mdx)、[08.01 導讀 · 混合型 CMS AI Agent 架構](../docs/case-studies/hybrid-cms-agent-architecture.mdx)、[08.06 Case 4 · Unified CMS AI Assistant](../docs/case-studies/unified-cms-ai-assistant.mdx) | 保留快照與 SSE 缺號處理，教學網頁的 Bridge、表單與輪詢移入案例。 |
| `architecture/ai-agent-service`<br/>AI Agent Service 如何控制模型與流程？ | 移動、重寫 | [07.04 Agent Runtime](../docs/architecture/agent-runtime.mdx) | [07.05 Model Layer](../docs/architecture/model-layer.mdx)、[08.01 導讀 · 混合型 CMS AI Agent 架構](../docs/case-studies/hybrid-cms-agent-architecture.mdx)、[08.06 Case 4 · Unified CMS AI Assistant](../docs/case-studies/unified-cms-ai-assistant.mdx) | 分離 Runtime、模型適配和入口分流。 |
| `architecture/cms-mcp-server`<br/>CMS MCP Server 如何包裝既有 API？ | 移動、合併 | [07.07 Tool Integration Layer](../docs/architecture/tool-integration-layer.mdx) | [08.01 導讀 · 混合型 CMS AI Agent 架構](../docs/case-studies/hybrid-cms-agent-architecture.mdx)、[08.05 Case 3 · MCP 與批量建頁](../docs/case-studies/cms-mcp-bulk-page-creation.mdx) | 泛化協議適配邊界，批准後建頁移到 MCP 案例。 |
| `architecture/cms-backend`<br/>CMS Backend 如何保證草稿真的建立？ | 拆分、移動 | [07.08 State 與 Persistence](../docs/architecture/state-and-persistence.mdx) | [06.12 Idempotency](../docs/reliability/idempotency.mdx)、[08.01 導讀 · 混合型 CMS AI Agent 架構](../docs/case-studies/hybrid-cms-agent-architecture.mdx)、[08.04 Case 2 · 建立單一 CMS 頁面](../docs/case-studies/cms-page-creation-agent.mdx) | 以案例說明單筆授權、HTTP 提交及操作簿，保留通用交易去重。 |
| `architecture/component-communication`<br/>追蹤 About Us 的每一次 Request 和 Response | 移動、拆分 | [07.09 Communication Patterns](../docs/architecture/communication-patterns.mdx) | [07.10 同步與非同步](../docs/architecture/synchronous-vs-asynchronous.mdx)、[08.01 導讀 · 混合型 CMS AI Agent 架構](../docs/case-studies/hybrid-cms-agent-architecture.mdx)、[08.06 Case 4 · Unified CMS AI Assistant](../docs/case-studies/unified-cms-ai-assistant.mdx) | 保留跨服務 ID 及中斷情境，重畫可運行版本時序。 |
| `architecture/project-structure`<br/>四個模組應該放在哪些 Repository？ | 拆分、移動 | [07.12 Monorepo 與多個 Repository](../docs/architecture/monorepo-vs-multiple-repositories.mdx) | [07.11 Modular Monolith 與 Microservices](../docs/architecture/modular-monolith-vs-microservices.mdx) | 拆開儲存庫協作方式和程序部署決定。 |
| `architecture/deployment`<br/>從 stdio 本機開發走向獨立部署 | 移動、拆分 | [07.13 Deployment Architecture](../docs/architecture/deployment-architecture.mdx) | [07.14 擴容與故障隔離](../docs/architecture/scaling-and-fault-isolation.mdx)、[08.01 導讀 · 混合型 CMS AI Agent 架構](../docs/case-studies/hybrid-cms-agent-architecture.mdx) | 保留部署拓撲與局部停用演練，擴容另述。 |

## Technology Stack

| 舊 ID 及標題 | 處理 | 主篇 | 其他去向 | 取捨 |
| --- | --- | --- | --- | --- |
| `technology/overview`<br/>第一版需要哪些技術？ | 移動、重寫 | [09.01 技術選型的起點](../docs/technology/selection-overview.mdx) | [09.03 LLM Provider 比較](../docs/technology/llm-provider-comparison.mdx)、[09.11 成本與效能](../docs/technology/cost-performance-tradeoffs.mdx) | 將預設供應商清單改為有失敗門檻的比較實驗。 |
| `technology/typescript-vs-python-vs-java`<br/>為甚麼先用 TypeScript？ | 移動、重寫 | [09.02 TypeScript、Python、Java](../docs/technology/programming-language-comparison.mdx) | — | 保留跨語言資料合約與 Unicode 邊界測試。 |
| `technology/choosing-agent-framework`<br/>甚麼時候選 OpenAI Agents SDK、LangChain、LangGraph 或多 Agent 架構？ | 移動、重寫 | [09.04 Agent Framework 比較](../docs/technology/agent-framework-comparison.mdx) | [09.08 Workflow Engine 比較](../docs/technology/workflow-engine-comparison.mdx)、[05.16 Advanced · Multi-Agent](../docs/orchestration/multi-agent-systems.mdx) | 保留互動選型，分開模型整合、持久工作流和多 Agent。 |
| `technology/openai-agents-sdk`<br/>用 OpenAI Agents SDK 整理建頁意圖 | 合併、移動 | [09.04 Agent Framework 比較](../docs/technology/agent-framework-comparison.mdx) | [08.06 Case 4 · Unified CMS AI Assistant](../docs/case-studies/unified-cms-ai-assistant.mdx) | 移除預設 SDK，保留獨立 SDK 範例及可替換的分類器。 |
| `technology/mcp-sdk`<br/>如何選擇 MCP SDK 和協議版本？ | 拆分、移動 | [04.11 Lifecycle 與版本](../docs/mcp/mcp-lifecycle.mdx) | [04.23 MCP 整合測試](../docs/mcp/testing-mcp.mdx)、[09.07 Function、REST 或 MCP](../docs/technology/tool-integration-comparison.mdx) | 協議修訂、套件和應用合約分開驗證。 |
| `technology/rag-tools`<br/>File Search 還是自管 Vector Database？ | 拆分、移動 | [09.05 Managed 或 Self-managed RAG](../docs/technology/rag-solution-comparison.mdx) | [09.06 Vector Database 比較](../docs/technology/vector-database-comparison.mdx) | 分開託管與自管責任、向量索引選擇。 |

## RAG Development

| 舊 ID 及標題 | 處理 | 主篇 | 其他去向 | 取捨 |
| --- | --- | --- | --- | --- |
| `rag/what-is-rag`<br/>RAG 如何為 CMS 回答提供依據？ | 保留、重寫 | [03.01 甚麼是 RAG](../docs/rag/what-is-rag.mdx) | [03.02 離線與線上架構](../docs/rag/rag-architecture.mdx) | 保留證據不足的反例，重畫離線與線上兩條路徑。 |
| `rag/document-processing`<br/>將 PDF、Word 和 Markdown 變成可用證據 | 拆分、移動 | [03.03 Document Ingestion](../docs/rag/document-ingestion.mdx) | [03.04 解析與清洗](../docs/rag/document-parsing.mdx) | 來源登記、權限、切版和各種格式解析各自驗收。 |
| `rag/chunking-and-embedding`<br/>如何切塊和建立 Embedding？ | 拆分、移動 | [03.05 Chunking](../docs/rag/chunking.mdx) | [03.06 Embedding](../docs/rag/embedding.mdx) | 保留切塊對照及 cosine 計算，拆開語境與向量。 |
| `rag/vector-database`<br/>Vector Store 保存甚麼，如何更新？ | 保留、拆分 | [03.07 Vector Database](../docs/rag/vector-database.mdx) | [08.03 Case 1 · CMS 文件問答](../docs/case-studies/cms-documentation-qa-agent.mdx) | 保留參數化 SQL 和切版，託管索引練習歸入問答。 |
| `rag/retrieval-and-search`<br/>從「英文版」找到正確的語言設定章節 | 拆分、移動 | [03.10 Retrieval 與 Filtering](../docs/rag/retrieval.mdx) | [03.08 Semantic Search](../docs/rag/semantic-search.mdx)、[03.09 Hybrid Search](../docs/rag/hybrid-search.mdx)、[03.11 Reranking](../docs/rag/reranking.mdx) | 區分語意、混合、授權取回及重排。 |
| `rag/rag-workflow`<br/>做一個會引用 CMS 手冊的問答助手 | 拆分、移動 | [08.03 Case 1 · CMS 文件問答](../docs/case-studies/cms-documentation-qa-agent.mdx) | [03.12 Context Assembly](../docs/rag/context-assembly.mdx)、[03.13 Grounded Generation](../docs/rag/grounded-generation.mdx)、[03.14 Source Citation](../docs/rag/source-citation.mdx) | 保留 KnowledgeLab 與 File Search。證據預算、生成與引用分開。 |
| `rag/rag-security`<br/>RAG 如何隔離租戶與即時撤權？ | 合併、移動 | [06.08 Tenant Isolation](../docs/security/tenant-isolation.mdx) | [03.10 Retrieval 與 Filtering](../docs/rag/retrieval.mdx)、[07.06 Retrieval Layer](../docs/architecture/retrieval-layer.mdx) | 保留檢索前及生成前授權，補撤權後的快取與摘要。 |

## MCP Development

| 舊 ID 及標題 | 處理 | 主篇 | 其他去向 | 取捨 |
| --- | --- | --- | --- | --- |
| `mcp/what-is-mcp`<br/>MCP 解決了哪個整合問題？ | 保留、重寫 | [04.07 甚麼是 MCP](../docs/mcp/what-is-mcp.mdx) | [04.08 導入 MCP 的條件](../docs/mcp/why-mcp.mdx)、[04.01 三種整合方式](../docs/tools/overview.mdx) | 協議的用途、代價與非必要性各用一個問題說明。 |
| `mcp/mcp-architecture`<br/>從 Host 看 MCP 連線與能力發現 | 保留、拆分 | [04.09 MCP 架構](../docs/mcp/mcp-architecture.mdx) | [04.10 Host、Client、Server](../docs/mcp/host-client-server.mdx)、[04.11 Lifecycle 與版本](../docs/mcp/mcp-lifecycle.mdx) | 保留 Host 圖，分開角色、能力發現及不同修訂。 |
| `mcp/mcp-client`<br/>MCP Client 如何發現和呼叫 create_page？ | 移動、重寫 | [04.19 實作 MCP Client](../docs/mcp/build-mcp-client.mdx) | [08.05 Case 3 · MCP 與批量建頁](../docs/case-studies/cms-mcp-bulk-page-creation.mdx) | 改為可獨立運行的唯讀 Client，保留批量 Client。 |
| `mcp/mcp-server`<br/>建立只服務一個工具的 MCP Server | 移動、重寫 | [04.18 實作 MCP Server](../docs/mcp/build-mcp-server.mdx) | [08.05 Case 3 · MCP 與批量建頁](../docs/case-studies/cms-mcp-bulk-page-creation.mdx) | 用唯讀工具先測 Server，寫入權限在實戰說明。 |
| `mcp/mcp-tools`<br/>為 create_page 設計最小合約 | 拆分、移動 | [04.13 Tools 發現與呼叫](../docs/mcp/tools.mdx) | [04.20 工具 Schema 設計](../docs/mcp/tool-schema-design.mdx)、[08.04 Case 2 · 建立單一 CMS 頁面](../docs/case-studies/cms-page-creation-agent.mdx) | 分開協議方法、Schema 演進和三欄業務資料。 |
| `mcp/mcp-transport`<br/>選擇 stdio 或 Streamable HTTP | 拆分、移動 | [04.16 stdio](../docs/mcp/stdio.mdx) | [04.17 Streamable HTTP](../docs/mcp/streamable-http.mdx)、[04.24 部署與相容性](../docs/mcp/deployment.mdx) | 兩種 Transport 各有獨立除錯步驟，保留比較圖。 |
| `mcp/cms-mcp-implementation`<br/>實作 create_page，從 MCP 呼叫 CMS API | 合併、移動 | [08.05 Case 3 · MCP 與批量建頁](../docs/case-studies/cms-mcp-bulk-page-creation.mdx) | [08.04 Case 2 · 建立單一 CMS 頁面](../docs/case-studies/cms-page-creation-agent.mdx) | 保留 HTTP 適配器與授權檢查，沿用至真正 MCP 子程序。 |

## Agent Workflow

| 舊 ID 及標題 | 處理 | 主篇 | 其他去向 | 取捨 |
| --- | --- | --- | --- | --- |
| `workflow/overview`<br/>讓一個 Agent 完成一個可控的工作流程 | 移動、重寫 | [05.01 工作流程全貌](../docs/orchestration/overview.mdx) | [05.03 固定流程與自主決策](../docs/orchestration/workflow-vs-agent.mdx) | 釐清模型選擇與固定工作流的控制範圍。 |
| `workflow/intent-classification`<br/>Intent Classification 如何避免誤寫？ | 移動、重寫 | [05.04 Intent Classification](../docs/orchestration/intent-classification.mdx) | [08.06 Case 4 · Unified CMS AI Assistant](../docs/case-studies/unified-cms-ai-assistant.mdx) | 保留否定與混合輸入，五句原文移入案例。 |
| `workflow/unified-entry`<br/>統一入口｜一道訊息如何分到查詢或建頁？ | 合併、移動 | [08.06 Case 4 · Unified CMS AI Assistant](../docs/case-studies/unified-cms-ai-assistant.mdx) | [08.01 導讀 · 混合型 CMS AI Agent 架構](../docs/case-studies/hybrid-cms-agent-architecture.mdx) | 統一訊息、附件及批准路由，保留五句驗收和差異預覽。 |
| `workflow/task-planning`<br/>將一份 Excel 拆成十個可追蹤項目 | 拆分、移動 | [05.05 Task Planning](../docs/orchestration/task-planning.mdx) | [05.06 Task Decomposition](../docs/orchestration/task-decomposition.mdx)、[08.05 Case 3 · MCP 與批量建頁](../docs/case-studies/cms-mcp-bulk-page-creation.mdx) | 分開目標規劃、依賴圖與 Excel 行映射。 |
| `workflow/state-management`<br/>State Management 如何讓任務安全暫停？ | 拆分、移動 | [05.07 State Management](../docs/orchestration/state-management.mdx) | [06.16 State Persistence](../docs/reliability/state-persistence.mdx)、[06.17 Recovery](../docs/reliability/recovery.mdx) | 保留條件領取與狀態轉移，另述落盤及重啟。 |
| `workflow/human-approval`<br/>Human-in-the-loop 如何讓編輯真正掌握決定？ | 移動、重寫 | [05.12 Human-in-the-loop](../docs/orchestration/human-in-the-loop.mdx) | — | 保留取消、修改、過期及版本化批准決定。 |
| `workflow/error-handling`<br/>失敗、逾時和部分成功要怎樣回報？ | 拆分、移動 | [05.13 重試與恢復](../docs/orchestration/retry-and-recovery.mdx) | [06.10 Timeout Handling](../docs/reliability/timeout-handling.mdx)、[06.11 Retry Strategy](../docs/reliability/retry-strategy.mdx)、[06.15 Partial Failure](../docs/reliability/partial-failure.mdx) | 保留拒絕與未知結果的分別，拆出逾時、重試與部分失敗。 |
| `workflow/integration-workshop`<br/>端到端工作坊｜用 TypeScript 跑通問答和十頁建稿 | 合併、移動 | [08.06 Case 4 · Unified CMS AI Assistant](../docs/case-studies/unified-cms-ai-assistant.mdx) | [08.05 Case 3 · MCP 與批量建頁](../docs/case-studies/cms-mcp-bulk-page-creation.mdx) | 整合 CLI、Web、計數器與選修 Live Mode，保留遺失回執演練。 |
| `workflow/bulk-page-creation`<br/>實戰專案｜CMS Bulk Page Creation Agent | 合併、移動 | [08.05 Case 3 · MCP 與批量建頁](../docs/case-studies/cms-mcp-bulk-page-creation.mdx) | — | 保留十行 Excel、逐行測試和恢復，加入 MCP 發現與指令檔。 |

## Security & Testing

| 舊 ID 及標題 | 處理 | 主篇 | 其他去向 | 取捨 |
| --- | --- | --- | --- | --- |
| `security/authentication`<br/>Authentication 要從哪裏取得可信身份？ | 保留、重寫 | [06.01 Authentication](../docs/security/authentication.mdx) | [04.21 MCP 身份與授權](../docs/mcp/mcp-authentication.mdx) | 保留每跳身份與憑證受眾，另述 MCP 遠端身份。 |
| `security/authorization`<br/>Authorization 如何落實最小權限？ | 保留、拆分 | [06.02 Authorization](../docs/security/authorization.mdx) | [06.03 Least Privilege](../docs/security/least-privilege.mdx) | 保留主體與資源矩陣，最小權限獨立練習。 |
| `security/tenant-isolation`<br/>Tenant Isolation 要覆蓋哪些資料？ | 保留、重寫 | [06.08 Tenant Isolation](../docs/security/tenant-isolation.mdx) | — | 將租戶範圍延伸至暫存、佇列和事件。 |
| `security/prompt-injection`<br/>如何隔離文件中的 Prompt Injection？ | 保留、拆分 | [06.04 Prompt Injection](../docs/security/prompt-injection.mdx) | [06.05 Indirect Prompt Injection](../docs/security/indirect-prompt-injection.mdx) | 直接與間接提示注入分開教，資源及檔案按來源處置。 |
| `security/tool-permissions`<br/>每次 Tool Calling 需要檢查甚麼？ | 移動、拆分 | [06.07 Tool Security](../docs/security/tool-security.mdx) | [06.03 Least Privilege](../docs/security/least-privilege.mdx) | 保留工具可見、可選和可執行三層。 |
| `security/human-approval`<br/>如何阻止過期批准與重複執行？ | 保留、重寫 | [06.09 批准與防重播](../docs/security/human-approval.mdx) | — | 保留重播、過期、身分與換版的競爭測試。 |
| `testing/agent-testing`<br/>如何分層測試一個會寫入 CMS 的 Agent？ | 移動、拆分 | [06.24 Testing Strategy](../docs/evaluation/testing-strategy.mdx) | [06.23 Regression Testing](../docs/evaluation/regression-testing.mdx)、[08.04 Case 2 · 建立單一 CMS 頁面](../docs/case-studies/cms-page-creation-agent.mdx) | 分開測試層次、回歸門檻和拒絕時零呼叫的斷言。 |
| `testing/rag-evaluation`<br/>RAG Evaluation 如何分辨漏檢與答錯？ | 拆分、移動 | [06.19 RAG 指標與引用驗收](../docs/evaluation/rag-evaluation.mdx) | [03.15 RAG 評估與除錯](../docs/rag/rag-evaluation.mdx)、[08.03 Case 1 · CMS 文件問答](../docs/case-studies/cms-documentation-qa-agent.mdx) | 分開索引診斷與系統評分，保留排名手算和答題驗收。 |
| `testing/agent-evaluation`<br/>Agent Evaluation 如何驗證模型的決策？ | 拆分、移動 | [06.20 Agent Evaluation](../docs/evaluation/agent-evaluation.mdx) | [06.21 Tool Calling Evaluation](../docs/evaluation/tool-calling-evaluation.mdx)、[08.06 Case 4 · Unified CMS AI Assistant](../docs/case-studies/unified-cms-ai-assistant.mdx) | 分開決策與工具成效，40 題回歸放回整合專案。 |
| `testing/tracing-and-monitoring`<br/>Trace、Monitoring 和 Audit Log 怎樣分工？ | 拆分、移動 | [06.26 Tracing](../docs/observability/tracing.mdx) | [06.25 Logging](../docs/observability/logging.mdx)、[06.27 Metrics](../docs/observability/metrics.mdx)、[06.28 Token 與成本](../docs/observability/token-and-cost-monitoring.mdx)、[06.29 Latency Monitoring](../docs/observability/latency-monitoring.mdx) | 分開日誌、Trace、指標、用量成本及延遲。 |

## Implementation Roadmap

| 舊 ID 及標題 | 處理 | 主篇 | 其他去向 | 取捨 |
| --- | --- | --- | --- | --- |
| `roadmap/overall-plan`<br/>實作路線圖與交付條件 | 合併、移動 | [00.07 學習路線與專題](../docs/overview/learning-roadmap.mdx) | [08.02 Case 0 · Basic LLM Application](../docs/case-studies/basic-llm-application.mdx) | 交付條件併回學習路線和五個案例的驗收清單。 |
| `roadmap/phase-1-basic-agent`<br/>Phase 1　把自然語言轉成 JSON 任務 | 合併、重寫 | [08.02 Case 0 · Basic LLM Application](../docs/case-studies/basic-llm-application.mdx) | [02.02 Function Calling](../docs/tool-calling/function-calling.mdx) | 以中性 JSON 抽取作入門，簡單函式另作小練習。 |
| `roadmap/phase-2-rag-chatbot`<br/>Phase 2　建立有來源的文件 Chatbot | 合併、移動 | [08.03 Case 1 · CMS 文件問答](../docs/case-studies/cms-documentation-qa-agent.mdx) | — | 保留手冊四節，增設本機向量檢索與拒答評估。 |
| `roadmap/phase-3-mcp-server`<br/>Phase 3　建立並測試第一個 MCP Tool | 合併、移動 | [08.05 Case 3 · MCP 與批量建頁](../docs/case-studies/cms-mcp-bulk-page-creation.mdx) | — | 將工具連線測試併入單頁之後的批量案例。 |
| `roadmap/phase-4-first-agent-action`<br/>Phase 4　讓 Agent 建立第一份 About Us 草稿 | 移動、重寫 | [08.04 Case 2 · 建立單一 CMS 頁面](../docs/case-studies/cms-page-creation-agent.mdx) | — | 第一次建頁改用 Function Calling 直接經 HTTP，先不引入 MCP。 |
| `roadmap/phase-5-bulk-page-creation`<br/>Phase 5　從 Excel 建立十個產品頁面 | 合併、移動 | [08.05 Case 3 · MCP 與批量建頁](../docs/case-studies/cms-mcp-bulk-page-creation.mdx) | — | 保留衝突、回執遺失及撤權三項測試。 |
| `roadmap/phase-6-production-readiness`<br/>Phase 6　Production Readiness 驗收 | 合併、移動 | [11.05 工程上線檢查](../docs/references/engineering-checklists.mdx) | [07.15 Design Trade-offs](../docs/architecture/design-tradeoffs.mdx) | 把上線驗收整理成通用責任、失效與回退清單。 |

## Glossary & References

| 舊 ID 及標題 | 處理 | 主篇 | 其他去向 | 取捨 |
| --- | --- | --- | --- | --- |
| `glossary/ai-agent-terms`<br/>AI Agent 與 CMS 常用詞彙 | 移動、擴充 | [11.01 Glossary · 十類術語](../docs/references/glossary.mdx) | — | 按十類詞彙整理，逐項連回正式課文。 |
| `glossary/technical-comparison`<br/>容易混淆的技術選項怎樣比較？ | 合併、移動 | [09.12 Decision Matrix](../docs/technology/decision-matrix.mdx) | [11.01 Glossary · 十類術語](../docs/references/glossary.mdx) | 將容易混淆的術語分流至詞彙，保留有成本的 ADR。 |
| `references/official-documentation`<br/>官方技術文件與版本核對 | 保留、擴充 | [11.02 官方文件與版本](../docs/references/official-documentation.mdx) | [11.03 研究論文](../docs/references/research-papers.mdx)、[11.04 練習資源與複習路線](../docs/references/learning-resources.mdx) | 重新核實協議與 SDK，增補跨供應商文件、論文和學習素材。 |
| `faq/common-questions`<br/>常見問題與故障排查 | 拆分、移動 | [10.01 FAQ · 通用概念](../docs/faq/general-concepts.mdx) | [10.02 FAQ · RAG](../docs/faq/rag.mdx)、[10.03 FAQ · Tool Calling 與 MCP](../docs/faq/tool-calling-and-mcp.mdx)、[10.04 FAQ · Workflow](../docs/faq/agent-workflow.mdx)、[10.05 FAQ · Security](../docs/faq/security.mdx)、[10.06 FAQ · 效能與成本](../docs/faq/performance-and-cost.mdx)、[10.07 FAQ · Production](../docs/faq/production-issues.mdx) | 按七類症狀重編。每題附正式章節和可觀察的驗收方法。 |
