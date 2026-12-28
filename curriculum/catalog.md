# 課程架構與完整文章目錄

依 [course.json](../course.json) 和 [側欄](../sidebars.ts) 排列。點選篇名可讀取對應 MDX。網頁上的導覽、測驗、下載和完整實戰程式則由 Docusaurus 提供。

全程共 12 部分、154 篇。12 篇沿用 ID，142 篇使用新 ID。按內容來源區分，59 篇承接舊文的主要課題，71 篇由舊文拆分或延伸，另有 24 篇補足缺口。詳見[逐篇遷移](migration.md)及[圖表對照](diagrams.md)。

| 階段 | 部分與入口 | 篇數 | 先修 | 完成後可展示 |
| --- | --- | ---: | --- | --- |
| Understand | [00 全局導覽](../docs/overview/what-is-ai-agent.mdx) | 7 | 具備 HTTP、JSON、資料庫和權限基礎 | 畫出系統全貌，分清回答、查證和執行。 |
| Understand | [01 LLM 應用基礎](../docs/fundamentals/what-is-llm.mdx) | 8 | 00 的系統全貌 | 寫出能處理拒答、截斷和無效 JSON 的模型請求。 |
| Understand | [02 Tool Calling 與 Agent 基礎](../docs/tool-calling/what-is-tool-calling.mdx) | 9 | 01 的訊息與 Structured Outputs | 用 TypeScript 完成有停止條件的工具迴圈。 |
| Understand | [03 RAG 與知識檢索](../docs/rag/what-is-rag.mdx) | 16 | 01 的 Context 與輸出驗證 | 設計可追溯來源、證據不足時會拒答的知識服務。 |
| Understand | [04 工具整合與 MCP](../docs/tools/overview.mdx) | 24 | 02 的工具合約，無須先修 RAG | 完成工具發現、呼叫、錯誤處理與協議測試。 |
| Understand | [05 工作流程與編排](../docs/orchestration/overview.mdx) | 16 | 02 的 Agent Loop 和工具結果 | 畫出可暫停、批准和安全恢復的多步任務。 |
| Design | [06 可靠性、安全與評估](../docs/security/authentication.mdx) | 29 | 05 的狀態機及所選專題路線 | 建立越權、重複寫入、品質退步與成本的驗收標準。 |
| Design | [07 系統架構與設計模式](../docs/architecture/overview.mdx) | 15 | 03 至 06 的資料流與故障模式 | 繪製 Reference Architecture，說明拆服務和擴容的依據。 |
| Build | [08 實戰案例](../docs/case-studies/hybrid-cms-agent-architecture.mdx) | 6 | 01 至 07、TypeScript 與 Node.js | 追蹤虛構 CMS 的問答與建頁路徑，驗證批准、回執及故障對帳。 |
| Decide | [09 技術選型與工程決策](../docs/technology/selection-overview.mdx) | 12 | 08 的案例結果和測試基線 | 撰寫有成本、風險和重評條件的決策矩陣。 |
| Decide | [10 常見問題與疑難排解](../docs/faq/general-concepts.mdx) | 7 | 按問題查閱，建議先跑完 08 | 用最小重現案例找出失效邊界並核實修正。 |
| Decide | [11 詞彙與參考資料](../docs/references/glossary.mdx) | 5 | 全程可查，工程檢查需 06 至 09 | 比對規格、版本和實測結果，完成上線審查。 |

## 專題路線

- **Knowledge Retrieval Track**　由 01 進入 03，核對 06 的權限與評估、07 的檢索層，再完成 Case 0、1。
- **Tool Integration Track**　由 01、02 進入 04，接上 05 至 07 的批准、復原及工具邊界，再完成 Case 2、3。
- **匯合**　RAG 與 MCP 可獨立採用。先看[混合型 CMS AI Agent 架構導讀](../docs/case-studies/hybrid-cms-agent-architecture.mdx)，Case 4 再將兩條路線整合到同一入口。參閱[學習路線圖](../docs/overview/learning-roadmap.mdx)。

## 補足原有缺口的文章

- [01.08 模型參數與基線](../docs/fundamentals/model-parameters.mdx)
- [02.04 工具選擇](../docs/tool-calling/tool-selection.mdx)
- [03.16 Advanced · 進階 RAG](../docs/rag/advanced-rag.mdx)
- [04.02 Local Functions](../docs/tools/local-functions.mdx)
- [04.03 External APIs](../docs/tools/external-apis.mdx)
- [04.04 API Contracts 與版本](../docs/tools/api-contracts.mdx)
- [04.05 Input Validation](../docs/tools/input-validation.mdx)
- [04.06 Tool Errors](../docs/tools/tool-errors.mdx)
- [04.12 JSON-RPC 訊息](../docs/mcp/json-rpc-and-protocol.mdx)
- [04.14 Resources 與 URI](../docs/mcp/resources.mdx)
- [04.15 Prompts 與範本](../docs/mcp/prompts.mdx)
- [04.22 MCP 錯誤處理](../docs/mcp/mcp-error-handling.mdx)
- [05.09 Agent Memory](../docs/orchestration/agent-memory.mdx)
- [05.10 Conditional Execution](../docs/orchestration/conditional-execution.mdx)
- [05.11 多步 Tool 串接](../docs/orchestration/multi-step-tools.mdx)
- [05.14 Parallel Execution](../docs/orchestration/parallel-execution.mdx)
- [05.15 Long-running Tasks](../docs/orchestration/long-running-tasks.mdx)
- [06.06 Data Leakage 與秘密管理](../docs/security/data-leakage.mdx)
- [06.13 Rate Limiting](../docs/reliability/rate-limiting.mdx)
- [06.14 Concurrency](../docs/reliability/concurrency.mdx)
- [06.18 LLM Evaluation](../docs/evaluation/llm-evaluation.mdx)
- [06.22 Test Dataset Design](../docs/evaluation/test-dataset-design.mdx)
- [09.09 Memory 與儲存選擇](../docs/technology/memory-storage-comparison.mdx)
- [09.10 部署方式比較](../docs/technology/deployment-comparison.mdx)

## 主線與文章來源

每篇只有一個主線位置。保留原址與承接舊文兩類都可在遷移表的「主篇」找到。拆分或延伸的文章列於「其他去向」。新增課題沒有直接對應的舊文。原址保留的文章也已更新內容。

### 00　全局導覽 · Overview

追蹤一次使用者請求，辨認模型、工具、狀態與程式的責任。

| 次序 | 側欄分組 | 文章 | 來源 |
| --- | --- | --- | --- |
| 00.01 | — | [甚麼是 AI Agent？從一個請求看懂整個系統](../docs/overview/what-is-ai-agent.mdx) | 承接舊文 |
| 00.02 | — | [從文字生成到自主決策，需求改變了甚麼？](../docs/overview/evolution-of-ai-applications.mdx) | 承接舊文 |
| 00.03 | — | [Knowledge 與 Action 怎樣界定成功？](../docs/overview/types-of-ai-agent-applications.mdx) | 承接舊文 |
| 00.04 | — | [AI Agent 如何從觀察走到下一步？](../docs/overview/how-an-ai-agent-works.mdx) | 拆分或延伸 |
| 00.05 | — | [LLM、Prompt、Context、Tools、State 與 Control Logic](../docs/overview/core-components.mdx) | 拆分或延伸 |
| 00.06 | — | [把 AI Agent Engineering 放回軟件架構](../docs/overview/ai-agent-engineering-landscape.mdx) | 拆分或延伸 |
| 00.07 | — | [Learning Roadmap 從基礎到工程決策](../docs/overview/learning-roadmap.mdx) | 承接舊文 |

### 01　LLM 應用基礎 · LLM Application Fundamentals

從一輪生成開始，控制訊息角色、Context、輸出格式與參數。

| 次序 | 側欄分組 | 文章 | 來源 |
| --- | --- | --- | --- |
| 01.01 | — | [LLM 怎樣從輸入生成一段回覆？](../docs/fundamentals/what-is-llm.mdx) | 承接舊文 |
| 01.02 | — | [如何建立第一個 LLM API 請求？](../docs/fundamentals/llm-api.mdx) | 拆分或延伸 |
| 01.03 | — | [System、Developer、User 與 Assistant 如何分工？](../docs/fundamentals/messages-and-roles.mdx) | 拆分或延伸 |
| 01.04 | — | [怎樣把 Prompt 寫成可重播的任務說明？](../docs/fundamentals/prompt-engineering.mdx) | 拆分或延伸 |
| 01.05 | — | [如何為一次請求分配 Context Window？](../docs/fundamentals/context-window-and-tokens.mdx) | 拆分或延伸 |
| 01.06 | — | [Context、Session 和任務狀態如何分工？](../docs/fundamentals/context-management.mdx) | 保留原址 |
| 01.07 | — | [怎樣驗證 Structured Outputs 的形狀和含義？](../docs/fundamentals/structured-outputs.mdx) | 承接舊文 |
| 01.08 | — | [Temperature、top-p 與輸出預算如何影響結果？](../docs/fundamentals/model-parameters.mdx) | 新增課題 |

### 02　Tool Calling 與 Agent 基礎 · Tool Calling & Agent Fundamentals

從函式合約追到執行結果，分清模型提案與程式決定。

| 次序 | 側欄分組 | 文章 | 來源 |
| --- | --- | --- | --- |
| 02.01 | 工具呼叫 | [Tool Calling 如何把模型接到可查證的世界？](../docs/tool-calling/what-is-tool-calling.mdx) | 拆分或延伸 |
| 02.02 | 工具呼叫 | [用 TypeScript 走完一次 Function Calling](../docs/tool-calling/function-calling.mdx) | 承接舊文 |
| 02.03 | 工具呼叫 | [一個好用的 Tool Definition 應該寫甚麼？](../docs/tool-calling/tool-definition.mdx) | 拆分或延伸 |
| 02.04 | 工具呼叫 | [模型選哪個工具，應用怎樣限制候選？](../docs/tool-calling/tool-selection.mdx) | 新增課題 |
| 02.05 | 工具呼叫 | [Tool Execution Lifecycle 的每個檢查點](../docs/tool-calling/tool-execution-lifecycle.mdx) | 拆分或延伸 |
| 02.06 | 工具呼叫 | [怎樣把 Tool Result 轉成可信回覆？](../docs/tool-calling/tool-result-handling.mdx) | 拆分或延伸 |
| 02.07 | 決策與控制 | [Agent Loop 何時繼續，何時停止？](../docs/agents/agent-loop.mdx) | 承接舊文 |
| 02.08 | 決策與控制 | [同一個對話框需要多少自主性？](../docs/agents/chatbot-vs-workflow-vs-agent.mdx) | 拆分或延伸 |
| 02.09 | 決策與控制 | [如何判斷一個需求值得加入 Agent？](../docs/agents/when-to-use-agents.mdx) | 拆分或延伸 |

### 03　RAG 與知識檢索 · RAG & Knowledge Retrieval

拆開離線索引與線上問答，逐步檢查每段證據如何影響回答。

| 次序 | 側欄分組 | 文章 | 來源 |
| --- | --- | --- | --- |
| 03.01 | 問題與架構 | [RAG 如何讓回答有可查證的依據？](../docs/rag/what-is-rag.mdx) | 保留原址 |
| 03.02 | 問題與架構 | [拆解 RAG 的兩條資料處理路徑](../docs/rag/rag-architecture.mdx) | 拆分或延伸 |
| 03.03 | 離線處理與索引 | [文件匯入怎樣處理版本、權限與刪除？](../docs/rag/document-ingestion.mdx) | 承接舊文 |
| 03.04 | 離線處理與索引 | [Document Parsing 如何保留原意與位置？](../docs/rag/document-parsing.mdx) | 拆分或延伸 |
| 03.05 | 離線處理與索引 | [一個搜尋片段應該保留多少上下文？](../docs/rag/chunking.mdx) | 承接舊文 |
| 03.06 | 離線處理與索引 | [Embedding 如何把文字變成可以比較的向量？](../docs/rag/embedding.mdx) | 拆分或延伸 |
| 03.07 | 離線處理與索引 | [Vector Database 保存甚麼，如何更新？](../docs/rag/vector-database.mdx) | 保留原址 |
| 03.08 | 線上檢索與回答 | [語意搜尋如何處理同義表達與精確代碼？](../docs/rag/semantic-search.mdx) | 拆分或延伸 |
| 03.09 | 線上檢索與回答 | [如何合併關鍵字與向量搜尋的排名？](../docs/rag/hybrid-search.mdx) | 拆分或延伸 |
| 03.10 | 線上檢索與回答 | [如何建立受權限限制的 Retrieval 管道？](../docs/rag/retrieval.mdx) | 承接舊文 |
| 03.11 | 線上檢索與回答 | [何時需要第二次排序？](../docs/rag/reranking.mdx) | 拆分或延伸 |
| 03.12 | 線上檢索與回答 | [如何在有限預算內組裝可用證據？](../docs/rag/context-assembly.mdx) | 拆分或延伸 |
| 03.13 | 線上檢索與回答 | [讓模型只回答證據能支持的部分](../docs/rag/grounded-generation.mdx) | 拆分或延伸 |
| 03.14 | 線上檢索與回答 | [來源引用如何連回正確原文？](../docs/rag/source-citation.mdx) | 拆分或延伸 |
| 03.15 | 評估與進階方法 | [正確片段在哪一步消失了？](../docs/rag/rag-evaluation.mdx) | 拆分或延伸 |
| 03.16 | 評估與進階方法 | [Advanced RAG 如何處理跨段、跨文件和多跳問題？](../docs/rag/advanced-rag.mdx) | 新增課題 |

### 04　工具整合與 MCP · Tool Integration & MCP

比較函式、REST 和 MCP，實作 Client 與 Server 的通訊邊界。

| 次序 | 側欄分組 | 文章 | 來源 |
| --- | --- | --- | --- |
| 04.01 | A · 工具整合基礎 | [從 Local Function、REST 到 MCP，工具怎樣接入應用？](../docs/tools/overview.mdx) | 拆分或延伸 |
| 04.02 | A · 工具整合基礎 | [把本機函式包裝成可測試的 Tool](../docs/tools/local-functions.mdx) | 新增課題 |
| 04.03 | A · 工具整合基礎 | [將既有 REST API 接成受限工具](../docs/tools/external-apis.mdx) | 新增課題 |
| 04.04 | A · 工具整合基礎 | [API Contract 改版時，工具怎樣維持相容？](../docs/tools/api-contracts.mdx) | 新增課題 |
| 04.05 | A · 工具整合基礎 | [分層驗證模型參數、業務條件與執行範圍](../docs/tools/input-validation.mdx) | 新增課題 |
| 04.06 | A · 工具整合基礎 | [設計能決定下一步的工具錯誤合約](../docs/tools/tool-errors.mdx) | 新增課題 |
| 04.07 | B · MCP 基礎 | [Model Context Protocol 約定了甚麼？](../docs/mcp/what-is-mcp.mdx) | 保留原址 |
| 04.08 | B · MCP 基礎 | [多一層 MCP 值得嗎？](../docs/mcp/why-mcp.mdx) | 拆分或延伸 |
| 04.09 | B · MCP 基礎 | [從 Host 畫出 MCP Client、Server 及後端邊界](../docs/mcp/mcp-architecture.mdx) | 保留原址 |
| 04.10 | B · MCP 基礎 | [誰應決定哪些 MCP Tools 可以執行？](../docs/mcp/host-client-server.mdx) | 拆分或延伸 |
| 04.11 | B · MCP 基礎 | [從協議修訂讀懂 MCP 的生命週期](../docs/mcp/mcp-lifecycle.mdx) | 承接舊文 |
| 04.12 | B · MCP 基礎 | [逐欄閱讀一對 MCP JSON-RPC 訊息](../docs/mcp/json-rpc-and-protocol.mdx) | 新增課題 |
| 04.13 | B · MCP 基礎 | [從 tools/list 到 tools/call 的兩階段流程](../docs/mcp/tools.mdx) | 承接舊文 |
| 04.14 | B · MCP 基礎 | [用 MCP Resources 安全地提供上下文](../docs/mcp/resources.mdx) | 新增課題 |
| 04.15 | B · MCP 基礎 | [MCP Prompts 如何讓使用者重用任務範本？](../docs/mcp/prompts.mdx) | 新增課題 |
| 04.16 | B · MCP 基礎 | [本機 MCP 如何透過 stdio 交換訊息？](../docs/mcp/stdio.mdx) | 承接舊文 |
| 04.17 | B · MCP 基礎 | [從本機管道轉到 Streamable HTTP](../docs/mcp/streamable-http.mdx) | 拆分或延伸 |
| 04.18 | C · MCP 工程實作 | [用 TypeScript 建立一個可列舉的唯讀 MCP Server](../docs/mcp/build-mcp-server.mdx) | 承接舊文 |
| 04.19 | C · MCP 工程實作 | [從 Client 啟動、發現到驗收第一個 MCP Tool](../docs/mcp/build-mcp-client.mdx) | 承接舊文 |
| 04.20 | C · MCP 工程實作 | [為 MCP 設計能跨版本驗證的輸入和輸出](../docs/mcp/tool-schema-design.mdx) | 拆分或延伸 |
| 04.21 | C · MCP 工程實作 | [HTTP MCP 的 Token 應由哪個服務接受？](../docs/mcp/mcp-authentication.mdx) | 拆分或延伸 |
| 04.22 | C · MCP 工程實作 | [區分傳輸失敗、協議錯誤與工具執行錯誤](../docs/mcp/mcp-error-handling.mdx) | 新增課題 |
| 04.23 | C · MCP 工程實作 | [讓同一組測試覆蓋 stdio、HTTP 與協議修訂](../docs/mcp/testing-mcp.mdx) | 拆分或延伸 |
| 04.24 | C · MCP 工程實作 | [如何部署、更新和停用一個 MCP Server？](../docs/mcp/deployment.mdx) | 拆分或延伸 |

### 05　工作流程與編排 · Agent Workflow & Orchestration

界定自主決策和固定步驟，設計規劃、等待、恢復與並行。

| 次序 | 側欄分組 | 文章 | 來源 |
| --- | --- | --- | --- |
| 05.01 | 控制與規劃 | [Agent Orchestration 如何協調一項跨回合的工作？](../docs/orchestration/overview.mdx) | 承接舊文 |
| 05.02 | 控制與規劃 | [如何為多輪 Agent Loop 設定累計預算？](../docs/orchestration/agent-loop-in-depth.mdx) | 拆分或延伸 |
| 05.03 | 控制與規劃 | [Deterministic Workflow 和 Autonomous Agent 如何合作？](../docs/orchestration/workflow-vs-agent.mdx) | 拆分或延伸 |
| 05.04 | 控制與規劃 | [如何避免把詢問和否定句誤判為執行要求？](../docs/orchestration/intent-classification.mdx) | 承接舊文 |
| 05.05 | 控制與規劃 | [把自然語言轉成可以核對的 Task Plan](../docs/orchestration/task-planning.mdx) | 承接舊文 |
| 05.06 | 控制與規劃 | [用相依圖拆出可恢復的最小工作](../docs/orchestration/task-decomposition.mdx) | 拆分或延伸 |
| 05.07 | 狀態與執行 | [用狀態機保存可暫停、可重啟的工作](../docs/orchestration/state-management.mdx) | 承接舊文 |
| 05.08 | 狀態與執行 | [多輪對話如何安全地補回缺值？](../docs/orchestration/conversation-and-session.mdx) | 拆分或延伸 |
| 05.09 | 狀態與執行 | [甚麼值得寫進 Agent Memory？](../docs/orchestration/agent-memory.mdx) | 新增課題 |
| 05.10 | 狀態與執行 | [如何為工作流程寫出可驗證的分支條件？](../docs/orchestration/conditional-execution.mdx) | 新增課題 |
| 05.11 | 狀態與執行 | [如何把上一個工具結果交給下一個工具？](../docs/orchestration/multi-step-tools.mdx) | 新增課題 |
| 05.12 | 狀態與執行 | [設計可以修改、取消和過期的人工批准流程](../docs/orchestration/human-in-the-loop.mdx) | 承接舊文 |
| 05.13 | 復原與進階編排 | [重啟後如何決定重試、修正還是先對帳？](../docs/orchestration/retry-and-recovery.mdx) | 承接舊文 |
| 05.14 | 復原與進階編排 | [何時可並行，如何限制同時在途的工作？](../docs/orchestration/parallel-execution.mdx) | 新增課題 |
| 05.15 | 復原與進階編排 | [怎樣讓一項工作安全地等候數小時？](../docs/orchestration/long-running-tasks.mdx) | 新增課題 |
| 05.16 | 復原與進階編排 | [Advanced · 何時值得讓多個 Agent 協作？](../docs/orchestration/multi-agent-systems.mdx) | 拆分或延伸 |

### 06　可靠性、安全與評估 · Reliability, Security & Evaluation

用授權、故障演練、測試資料集和監控驗證整條執行路徑。

| 次序 | 側欄分組 | 文章 | 來源 |
| --- | --- | --- | --- |
| 06.01 | A · Security 安全 | [Agent 代人工作時，系統要核實哪些身份？](../docs/security/authentication.mdx) | 保留原址 |
| 06.02 | A · Security 安全 | [把主體、動作與資源寫成授權矩陣](../docs/security/authorization.mdx) | 保留原址 |
| 06.03 | A · Security 安全 | [將最小權限落實到模型、工具和執行身份](../docs/security/least-privilege.mdx) | 拆分或延伸 |
| 06.04 | A · Security 安全 | [如何讓直接 Prompt Injection 無法改變操作權限？](../docs/security/prompt-injection.mdx) | 保留原址 |
| 06.05 | A · Security 安全 | [文件和工具結果如何影響下一個決定？](../docs/security/indirect-prompt-injection.mdx) | 拆分或延伸 |
| 06.06 | A · Security 安全 | [怎樣追查一個欄位去了哪些系統？](../docs/security/data-leakage.mdx) | 新增課題 |
| 06.07 | A · Security 安全 | [怎樣讓執行器只接受已審核的工具操作？](../docs/security/tool-security.mdx) | 承接舊文 |
| 06.08 | A · Security 安全 | [讓租戶隔離延伸到向量、快取和背景工作](../docs/security/tenant-isolation.mdx) | 保留原址 |
| 06.09 | A · Security 安全 | [防止批准過期、換版和並行重播](../docs/security/human-approval.mdx) | 保留原址 |
| 06.10 | B · Reliability 可靠性 | [一次 Agent 請求有多少時間可以等待？](../docs/reliability/timeout-handling.mdx) | 拆分或延伸 |
| 06.11 | B · Reliability 可靠性 | [重試何時有用，何時會放大故障？](../docs/reliability/retry-strategy.mdx) | 拆分或延伸 |
| 06.12 | B · Reliability 可靠性 | [同一份操作送達兩次，如何只提交一次？](../docs/reliability/idempotency.mdx) | 拆分或延伸 |
| 06.13 | B · Reliability 可靠性 | [如何避免大批量任務耗盡共用配額？](../docs/reliability/rate-limiting.mdx) | 新增課題 |
| 06.14 | B · Reliability 可靠性 | [兩個 Worker 同時更新，誰的結果有效？](../docs/reliability/concurrency.mdx) | 新增課題 |
| 06.15 | B · Reliability 可靠性 | [如何準確回報批次中的部分失敗？](../docs/reliability/partial-failure.mdx) | 拆分或延伸 |
| 06.16 | B · Reliability 可靠性 | [狀態已提交，工作訊息卻未送出怎麼辦？](../docs/reliability/state-persistence.mdx) | 拆分或延伸 |
| 06.17 | B · Reliability 可靠性 | [從一份過期快照恢復，怎樣證明沒有重複執行？](../docs/reliability/recovery.mdx) | 拆分或延伸 |
| 06.18 | C · Evaluation & Testing 評估與測試 | [生成文字每次都不同，如何量度品質？](../docs/evaluation/llm-evaluation.mdx) | 新增課題 |
| 06.19 | C · Evaluation & Testing 評估與測試 | [手算 Hit@3、Recall@3、MRR@3 與證據支持率](../docs/evaluation/rag-evaluation.mdx) | 承接舊文 |
| 06.20 | C · Evaluation & Testing 評估與測試 | [怎樣驗證 Agent 真正完成了使用者的任務？](../docs/evaluation/agent-evaluation.mdx) | 承接舊文 |
| 06.21 | C · Evaluation & Testing 評估與測試 | [工具選對了，參數和執行也正確嗎？](../docs/evaluation/tool-calling-evaluation.mdx) | 拆分或延伸 |
| 06.22 | C · Evaluation & Testing 評估與測試 | [如何建立不會因反覆調整而失真的測試集？](../docs/evaluation/test-dataset-design.mdx) | 新增課題 |
| 06.23 | C · Evaluation & Testing 評估與測試 | [改動 Prompt 後，如何判斷能否發版？](../docs/evaluation/regression-testing.mdx) | 拆分或延伸 |
| 06.24 | C · Evaluation & Testing 評估與測試 | [如何在不依賴真實模型的情況下測試 Agent？](../docs/evaluation/testing-strategy.mdx) | 承接舊文 |
| 06.25 | D · Observability 可觀察性 | [Tool Call Log 應記錄甚麼，應刪去甚麼？](../docs/observability/logging.mdx) | 拆分或延伸 |
| 06.26 | D · Observability 可觀察性 | [如何從一個任務追到慢在哪一次工具呼叫？](../docs/observability/tracing.mdx) | 承接舊文 |
| 06.27 | D · Observability 可觀察性 | [哪些指標能及早發現 Agent 失效？](../docs/observability/metrics.mdx) | 拆分或延伸 |
| 06.28 | D · Observability 可觀察性 | [怎樣計算每個成功任務的實際成本？](../docs/observability/token-and-cost-monitoring.mdx) | 拆分或延伸 |
| 06.29 | D · Observability 可觀察性 | [首字很快，為甚麼使用者仍然等很久？](../docs/observability/latency-monitoring.mdx) | 拆分或延伸 |

### 07　系統架構與設計模式 · System Architecture & Design Patterns

將推理、檢索、工具及持久化責任對應至服務和部署邊界。

| 次序 | 側欄分組 | 文章 | 來源 |
| --- | --- | --- | --- |
| 07.01 | 元件與依賴 | [從使用情境推導系統架構](../docs/architecture/overview.mdx) | 保留原址 |
| 07.02 | 元件與依賴 | [通用 AI Agent Reference Architecture](../docs/architecture/reference-architecture.mdx) | 拆分或延伸 |
| 07.03 | 元件與依賴 | [介面和應用 API 如何區分對話、批准與真實進度？](../docs/architecture/application-layer.mdx) | 承接舊文 |
| 07.04 | 元件與依賴 | [Runtime 如何把決策與副作用分開？](../docs/architecture/agent-runtime.mdx) | 承接舊文 |
| 07.05 | 元件與依賴 | [如何設計能更換 Provider 的模型介面？](../docs/architecture/model-layer.mdx) | 拆分或延伸 |
| 07.06 | 元件與依賴 | [檢索層應交付片段、答案還是證據？](../docs/architecture/retrieval-layer.mdx) | 拆分或延伸 |
| 07.07 | 元件與依賴 | [讓本機、REST、MCP 共用同一份業務結果](../docs/architecture/tool-integration-layer.mdx) | 承接舊文 |
| 07.08 | 元件與依賴 | [一項任務有幾個資料來源，衝突時相信誰？](../docs/architecture/state-and-persistence.mdx) | 承接舊文 |
| 07.09 | 通訊與部署 | [REST、SSE、Queue 和 MCP 如何傳遞不同訊息？](../docs/architecture/communication-patterns.mdx) | 承接舊文 |
| 07.10 | 通訊與部署 | [甚麼時候回覆答案，甚麼時候只回覆工作編號？](../docs/architecture/synchronous-vs-asynchronous.mdx) | 拆分或延伸 |
| 07.11 | 通訊與部署 | [如何判斷一個邏輯模組是否值得拆成服務？](../docs/architecture/modular-monolith-vs-microservices.mdx) | 拆分或延伸 |
| 07.12 | 通訊與部署 | [原始碼邊界是否需要跟部署邊界一致？](../docs/architecture/monorepo-vs-multiple-repositories.mdx) | 承接舊文 |
| 07.13 | 通訊與部署 | [從本機程序到可分開回退的部署架構](../docs/architecture/deployment-architecture.mdx) | 承接舊文 |
| 07.14 | 通訊與部署 | [怎樣估算 Worker 容量並限制故障範圍？](../docs/architecture/scaling-and-fault-isolation.mdx) | 拆分或延伸 |
| 07.15 | 通訊與部署 | [怎樣記錄一個日後可以推翻的架構決定？](../docs/architecture/design-tradeoffs.mdx) | 拆分或延伸 |

### 08　實戰案例 · Case Studies & Hands-on

先讀混合型 CMS AI Agent 架構，再從基本 LLM 應用做到統一助手。

| 次序 | 側欄分組 | 文章 | 來源 |
| --- | --- | --- | --- |
| 08.01 | — | [混合型 CMS AI Agent 架構導讀](../docs/case-studies/hybrid-cms-agent-architecture.mdx) | 拆分或延伸 |
| 08.02 | — | [Case 0　從三則對話建立 Basic LLM Application](../docs/case-studies/basic-llm-application.mdx) | 承接舊文 |
| 08.03 | — | [Case 1　建立會引用來源及拒答的 CMS Documentation Q&A Agent](../docs/case-studies/cms-documentation-qa-agent.mdx) | 承接舊文 |
| 08.04 | — | [Case 2　用 Function Calling 建立 CMS Page Creation Agent](../docs/case-studies/cms-page-creation-agent.mdx) | 承接舊文 |
| 08.05 | — | [Case 3　CMS MCP Server 與 Bulk Page Creation Agent](../docs/case-studies/cms-mcp-bulk-page-creation.mdx) | 承接舊文 |
| 08.06 | — | [Case 4　整合查詢、單頁和批量操作的 Unified CMS AI Assistant](../docs/case-studies/unified-cms-ai-assistant.mdx) | 承接舊文 |

### 09　技術選型與工程決策 · Technology Selection

用同一組需求比較語言、Provider、Framework、儲存與部署。

| 次序 | 側欄分組 | 文章 | 來源 |
| --- | --- | --- | --- |
| 09.01 | — | [從工作負載和失敗代價開始技術選型](../docs/technology/selection-overview.mdx) | 承接舊文 |
| 09.02 | — | [用一份跨語言合約比較 TypeScript、Python 和 Java](../docs/technology/programming-language-comparison.mdx) | 承接舊文 |
| 09.03 | — | [如何比較 OpenAI、Anthropic 和 Google 的模型介面](../docs/technology/llm-provider-comparison.mdx) | 拆分或延伸 |
| 09.04 | — | [從直接 API 到 Agents SDK、LangGraph 和 LangChain](../docs/technology/agent-framework-comparison.mdx) | 承接舊文 |
| 09.05 | — | [誰管理索引、權限及證據？比較 RAG 方案](../docs/technology/rag-solution-comparison.mdx) | 承接舊文 |
| 09.06 | — | [從精確掃描、pgvector 到專用 Vector Database](../docs/technology/vector-database-comparison.mdx) | 拆分或延伸 |
| 09.07 | — | [如何決定工具的呼叫與整合方式？](../docs/technology/tool-integration-comparison.mdx) | 拆分或延伸 |
| 09.08 | — | [自訂狀態機、Agent Graph 與 Durable Workflow Engine](../docs/technology/workflow-engine-comparison.mdx) | 拆分或延伸 |
| 09.09 | — | [哪些記憶可以遺失？選擇 Session、任務和長期資料的儲存](../docs/technology/memory-storage-comparison.mdx) | 新增課題 |
| 09.10 | — | [API、Worker、Serverless 與容器部署怎樣取捨？](../docs/technology/deployment-comparison.mdx) | 新增課題 |
| 09.11 | — | [如何計算每個合格結果的成本？](../docs/technology/cost-performance-tradeoffs.mdx) | 拆分或延伸 |
| 09.12 | — | [用 Decision Matrix 寫一份可以重評的架構決策](../docs/technology/decision-matrix.mdx) | 承接舊文 |

### 10　常見問題與疑難排解 · FAQ & Troubleshooting

由異常症狀回查正式章節，隔離模型、資料與下游故障。

| 次序 | 側欄分組 | 文章 | 來源 |
| --- | --- | --- | --- |
| 10.01 | — | [FAQ　從 LLM 回應到 Agent 的常見誤判](../docs/faq/general-concepts.mdx) | 承接舊文 |
| 10.02 | — | [FAQ　RAG 找不到、找錯版本或引用不符](../docs/faq/rag.mdx) | 拆分或延伸 |
| 10.03 | — | [FAQ　從沒有 Tool Call 到 MCP 連線與回執失敗](../docs/faq/tool-calling-and-mcp.mdx) | 拆分或延伸 |
| 10.04 | — | [FAQ　重複呼叫、過期批准及中斷的 Agent 工作流](../docs/faq/agent-workflow.mdx) | 拆分或延伸 |
| 10.05 | — | [FAQ　越權、資料外洩與未受信任的工具內容](../docs/faq/security.mdx) | 拆分或延伸 |
| 10.06 | — | [FAQ　Token 暴增、429 限流及串流延遲](../docs/faq/performance-and-cost.mdx) | 拆分或延伸 |
| 10.07 | — | [FAQ　上線後的 503、錯誤回執及版本回退](../docs/faq/production-issues.mdx) | 拆分或延伸 |

### 11　詞彙與參考資料 · Glossary & References

查閱術語、協議、官方支援和論文，建立可重複的上線檢查。

| 次序 | 側欄分組 | 文章 | 來源 |
| --- | --- | --- | --- |
| 11.01 | — | [Glossary　AI Agent Engineering 中英術語速查](../docs/references/glossary.mdx) | 承接舊文 |
| 11.02 | — | [官方文件、協議規格與版本驗證範圍](../docs/references/official-documentation.mdx) | 保留原址 |
| 11.03 | — | [研究論文導讀　從模型、檢索到工具評估](../docs/references/research-papers.mdx) | 拆分或延伸 |
| 11.04 | — | [Learning Resources　從閱讀到可重播的練習](../docs/references/learning-resources.mdx) | 拆分或延伸 |
| 11.05 | — | [Engineering Checklists　從設計審查到上線與回退](../docs/references/engineering-checklists.mdx) | 承接舊文 |
