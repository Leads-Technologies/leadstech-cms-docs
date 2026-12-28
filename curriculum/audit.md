# 重構前的內容盤點

2026-12-28 核對 Git 基準 `574b3ff` 的 `course.json`、全部 MDX、Docusaurus 設定、靜態資源和練習包。這份歷史清單只記錄舊識別碼。[逐篇遷移對照](migration.md)列出目前的閱讀入口。

| 檢查項 | 原有狀態 | 重構處理 |
| --- | --- | --- |
| 導覽 | 10 組、68 篇，側欄從 01 起算。系統架構、技術選型早於 RAG、MCP。首頁只有六階段實作 | 由一份課程資料驅動 00 至 11 的側欄、首頁和先後順序。概念先於實作，選型放在其後 |
| 內容 | 原有題目具工程深度，但概念、產品假設、操作指令與六階段交付條件混在一起 | 把可重現的操作集中在五個案例。一般章節改用技術文件和受控服務，不預設供應商 |
| 連結 | 284 次站內引用，全數對應存在的檔案、文章或互動頁。205 次外部引用，共 83 個網址 | 更新指向正式新 ID 的連結，保留舊網址轉址。重新查核採用的官方來源 |
| 程式 | ts × 29, json × 18, http × 2, text × 2, bash × 13, java × 1, sql × 1。七份可下載 SDK 程式原先由舊 MDX 擷取 | 保存完整可執行檔、測試及合成資料，避免改課文時破壞打包。新增離線 LLM、向量檢索及直接 Function Calling |
| 圖像 | 22 張 Mermaid，另有 `static/img/mark.svg` 及 React 首頁插圖 `AgentDiagram` | 保留綠色圖層、SVG 圖表縮放、搜尋和無障礙說明。換掉首頁業務標籤，分開概念及案例圖 |
| 練習 | 10 組共 20 題，KnowledgeLab、FrameworkGuide、/assistant、/lab、兩個 ZIP | 按新章節重寫情境題，保留互動與下載。核對 Excel 第 2 至 11 行、手冊、JSON Schema、文字指令及評估資料 |
| 交付 | 靜態 Pages、嚴格 MDX 連結、建置期 Mermaid、瀏覽器測試均依賴舊 ID | 同步調整 CI 深層路徑、下載包及桌面與手機驗收。舊文章不進入搜尋索引 |

## 全部舊文章

程式欄包括文字及資料圍欄，不含 Mermaid。站內欄包含相對 MDX、互動頁及靜態下載。

| 原 ID | 主要課題 | 程式 | 圖 | 站內 | 站外 |
| --- | --- | ---: | ---: | ---: | ---: |
| `introduction/overview` | 從零開始建構 CMS AI Agent | 0 | 1 | 9 | 1 |
| `introduction/project-background` | 為甚麼要在現有 CMS 加入 Agent？ | 0 | 0 | 4 | 0 |
| `introduction/use-cases` | 知識查詢與任務執行怎樣分流？ | 0 | 0 | 6 | 0 |
| `introduction/learning-roadmap` | 從第一句 Prompt 到十頁草稿 | 0 | 1 | 23 | 0 |
| `fundamentals/what-is-ai-agent` | 甚麼是 AI Agent？ | 0 | 0 | 2 | 1 |
| `fundamentals/llm-and-prompt` | LLM 怎樣閱讀你的 Prompt？ | 1 | 0 | 2 | 2 |
| `fundamentals/context-management` | Context、Session 和任務狀態如何分工？ | 1 | 0 | 1 | 2 |
| `fundamentals/function-calling` | Tool Calling 的請求與回執 | 1 | 1 | 1 | 4 |
| `fundamentals/structured-output` | Structured Outputs 與兩層資料驗證 | 3 | 0 | 3 | 1 |
| `fundamentals/agent-loop` | Agent Loop 何時繼續，何時停止？ | 0 | 1 | 2 | 1 |
| `architecture/overview` | CMS AI Agent 整體系統架構 | 0 | 1 | 9 | 1 |
| `architecture/cms-frontend` | CMS Frontend 如何呈現可核對的操作？ | 1 | 0 | 5 | 1 |
| `architecture/ai-agent-service` | AI Agent Service 如何控制模型與流程？ | 1 | 1 | 5 | 1 |
| `architecture/cms-mcp-server` | CMS MCP Server 如何包裝既有 API？ | 0 | 1 | 3 | 1 |
| `architecture/cms-backend` | CMS Backend 如何保證草稿真的建立？ | 2 | 0 | 2 | 2 |
| `architecture/component-communication` | 追蹤 About Us 的每一次 Request 和 Response | 1 | 1 | 4 | 1 |
| `architecture/project-structure` | 四個模組應該放在哪些 Repository？ | 3 | 0 | 4 | 0 |
| `architecture/deployment` | 從 stdio 本機開發走向獨立部署 | 0 | 1 | 1 | 2 |
| `technology/overview` | 第一版需要哪些技術？ | 0 | 0 | 5 | 2 |
| `technology/typescript-vs-python-vs-java` | 為甚麼先用 TypeScript？ | 2 | 0 | 1 | 4 |
| `technology/choosing-agent-framework` | 甚麼時候選 OpenAI Agents SDK、LangChain、LangGraph 或多 Agent 架構？ | 0 | 0 | 6 | 12 |
| `technology/openai-agents-sdk` | 用 OpenAI Agents SDK 整理建頁意圖 | 2 | 0 | 3 | 5 |
| `technology/mcp-sdk` | 如何選擇 MCP SDK 和協議版本？ | 1 | 0 | 1 | 5 |
| `technology/rag-tools` | File Search 還是自管 Vector Database？ | 0 | 0 | 1 | 3 |
| `rag/what-is-rag` | RAG 如何為 CMS 回答提供依據？ | 0 | 1 | 2 | 1 |
| `rag/document-processing` | 將 PDF、Word 和 Markdown 變成可用證據 | 1 | 1 | 2 | 2 |
| `rag/chunking-and-embedding` | 如何切塊和建立 Embedding？ | 1 | 0 | 1 | 2 |
| `rag/vector-database` | Vector Store 保存甚麼，如何更新？ | 2 | 0 | 2 | 3 |
| `rag/retrieval-and-search` | 從「英文版」找到正確的語言設定章節 | 1 | 0 | 3 | 1 |
| `rag/rag-workflow` | 做一個會引用 CMS 手冊的問答助手 | 1 | 0 | 4 | 1 |
| `rag/rag-security` | RAG 如何隔離租戶與即時撤權？ | 0 | 1 | 1 | 3 |
| `mcp/what-is-mcp` | MCP 解決了哪個整合問題？ | 1 | 0 | 1 | 3 |
| `mcp/mcp-architecture` | 從 Host 看 MCP 連線與能力發現 | 0 | 1 | 2 | 3 |
| `mcp/mcp-client` | MCP Client 如何發現和呼叫 create_page？ | 1 | 0 | 3 | 1 |
| `mcp/mcp-server` | 建立只服務一個工具的 MCP Server | 1 | 0 | 2 | 2 |
| `mcp/mcp-tools` | 為 create_page 設計最小合約 | 4 | 0 | 1 | 4 |
| `mcp/mcp-transport` | 選擇 stdio 或 Streamable HTTP | 2 | 1 | 2 | 3 |
| `mcp/cms-mcp-implementation` | 實作 create_page，從 MCP 呼叫 CMS API | 2 | 1 | 5 | 2 |
| `workflow/overview` | 讓一個 Agent 完成一個可控的工作流程 | 0 | 1 | 5 | 1 |
| `workflow/intent-classification` | Intent Classification 如何避免誤寫？ | 1 | 0 | 7 | 0 |
| `workflow/unified-entry` | 統一入口｜一道訊息如何分到查詢或建頁？ | 5 | 1 | 14 | 1 |
| `workflow/task-planning` | 將一份 Excel 拆成十個可追蹤項目 | 1 | 1 | 4 | 0 |
| `workflow/state-management` | State Management 如何讓任務安全暫停？ | 1 | 1 | 4 | 0 |
| `workflow/human-approval` | Human-in-the-loop 如何讓編輯真正掌握決定？ | 1 | 0 | 2 | 1 |
| `workflow/error-handling` | 失敗、逾時和部分成功要怎樣回報？ | 1 | 0 | 4 | 0 |
| `workflow/integration-workshop` | 端到端工作坊｜用 TypeScript 跑通問答和十頁建稿 | 4 | 1 | 11 | 4 |
| `workflow/bulk-page-creation` | 實戰專案｜CMS Bulk Page Creation Agent | 3 | 1 | 13 | 1 |
| `security/authentication` | Authentication 要從哪裏取得可信身份？ | 1 | 0 | 0 | 5 |
| `security/authorization` | Authorization 如何落實最小權限？ | 1 | 0 | 2 | 2 |
| `security/tenant-isolation` | Tenant Isolation 要覆蓋哪些資料？ | 1 | 0 | 2 | 1 |
| `security/prompt-injection` | 如何隔離文件中的 Prompt Injection？ | 0 | 0 | 1 | 3 |
| `security/tool-permissions` | 每次 Tool Calling 需要檢查甚麼？ | 1 | 0 | 1 | 3 |
| `security/human-approval` | 如何阻止過期批准與重複執行？ | 0 | 0 | 3 | 2 |
| `testing/agent-testing` | 如何分層測試一個會寫入 CMS 的 Agent？ | 2 | 0 | 2 | 1 |
| `testing/rag-evaluation` | RAG Evaluation 如何分辨漏檢與答錯？ | 0 | 0 | 5 | 1 |
| `testing/agent-evaluation` | Agent Evaluation 如何驗證模型的決策？ | 1 | 0 | 5 | 2 |
| `testing/tracing-and-monitoring` | Trace、Monitoring 和 Audit Log 怎樣分工？ | 2 | 0 | 1 | 3 |
| `roadmap/overall-plan` | 實作路線圖與交付條件 | 0 | 0 | 10 | 0 |
| `roadmap/phase-1-basic-agent` | Phase 1　把自然語言轉成 JSON 任務 | 2 | 0 | 7 | 3 |
| `roadmap/phase-2-rag-chatbot` | Phase 2　建立有來源的文件 Chatbot | 0 | 0 | 8 | 1 |
| `roadmap/phase-3-mcp-server` | Phase 3　建立並測試第一個 MCP Tool | 1 | 0 | 4 | 0 |
| `roadmap/phase-4-first-agent-action` | Phase 4　讓 Agent 建立第一份 About Us 草稿 | 0 | 1 | 6 | 0 |
| `roadmap/phase-5-bulk-page-creation` | Phase 5　從 Excel 建立十個產品頁面 | 0 | 0 | 5 | 1 |
| `roadmap/phase-6-production-readiness` | Phase 6　Production Readiness 驗收 | 0 | 0 | 2 | 2 |
| `glossary/ai-agent-terms` | AI Agent 與 CMS 常用詞彙 | 0 | 0 | 3 | 0 |
| `glossary/technical-comparison` | 容易混淆的技術選項怎樣比較？ | 1 | 0 | 4 | 1 |
| `references/official-documentation` | 官方技術文件與版本核對 | 0 | 0 | 4 | 83 |
| `faq/common-questions` | 常見問題與故障排查 | 0 | 0 | 11 | 0 |

## 圖表原名

- `introduction/overview`　文件查詢與建頁的分流
- `introduction/learning-roadmap`　由 JSON 任務到上線驗收
- `fundamentals/function-calling`　工具請求與回執時序
- `fundamentals/agent-loop`　Agent Loop 的停止條件
- `architecture/overview`　CMS AI Agent 整體系統架構
- `architecture/ai-agent-service`　Agent Service 請求路由
- `architecture/cms-mcp-server`　工具邊界與授權
- `architecture/component-communication`　建立 About Us 的完整時序
- `architecture/deployment`　程式碼來源與執行單位
- `rag/what-is-rag`　知識查詢流程與文件引用
- `rag/document-processing`　手冊匯入流程
- `rag/rag-security`　檢索前與生成前的核權
- `mcp/mcp-architecture`　MCP Host、Client 與 Server
- `mcp/mcp-transport`　兩種 MCP 傳輸方式
- `mcp/cms-mcp-implementation`　create_page 從批准到回執
- `workflow/overview`　任務執行流程與人工批准
- `workflow/unified-entry`　統一入口與意圖分流
- `workflow/task-planning`　十個草稿的任務分解
- `workflow/state-management`　建頁工作狀態轉移
- `workflow/integration-workshop`　瀏覽器工作坊的 HTTP、MCP 及回執
- `workflow/bulk-page-creation`　從文字或 Excel 到十筆執行結果
- `roadmap/phase-4-first-agent-action`　第一次批准與執行
