type Question = {
  question: string;
  options: [string, string, string];
  correct: 0 | 1 | 2;
  why: string;
  review: string;
};

export const checks: Record<string, Question[]> = {
  'overview/learning-roadmap': [
    {
      question: '工程師問「如何匯出報告？」。甚麼結果最能完成這次要求？',
      options: ['立即提交匯出工作', '附有適用版本來源的操作說明', '先替他建立一份空報告'],
      correct: 1, why: '問題在查詢方法，沒有要求實際執行。應先提供有依據的步驟。',
      review: 'overview/types-of-ai-agent-applications',
    },
    {
      question: '系統只需查詢現有的 REST API。應如何安排 RAG 和 MCP？',
      options: ['按實際需求各自判斷', '先部署向量資料庫才可呼叫 API', '每個函式都要獨立 MCP Server'],
      correct: 0, why: '工具可以直接呼叫 API。檢索證據和共用工具協議解決的是不同需求。',
      review: 'overview/ai-agent-engineering-landscape',
    },
  ],
  'fundamentals/model-parameters': [
    {
      question: '輸出完全符合 Schema，但必要的工作名稱為 null，應怎樣處理？',
      options: ['填入最近一次工作名稱', '提高 Temperature 再猜一次', '保留缺值，請使用者補充'],
      correct: 2, why: '候選輸出容許未知，真正的操作仍須等到資料完整及驗證通過。',
      review: 'fundamentals/structured-outputs',
    },
    {
      question: '可用窗口 8,192，已知輸入 5,000，預留輸出及其他開銷 1,200。最多還可加入多少 Token？',
      options: ['1,992', '3,192', '6,992'],
      correct: 0, why: '必須同時扣除現有輸入和預留空間。額外片段的來源標籤也要計算。',
      review: 'fundamentals/context-window-and-tokens',
    },
  ],
  'agents/when-to-use-agents': [
    {
      question: '收到包含合法名稱和參數的 Tool Call，此刻能確定甚麼？',
      options: ['使用者已授權', '模型提出了一個操作', '下游服務已成功'],
      correct: 1, why: '呼叫提案需要通過應用政策和業務合約，後端回執才能證明執行結果。',
      review: 'tool-calling/tool-execution-lifecycle',
    },
    {
      question: '模型第三次以相同參數查詢，沒有新資料。應如何避免無限重複？',
      options: ['隨機改動參數', '清空所有狀態重新開始', '檢查進展和預算，停止或追問'],
      correct: 2, why: '應用掌握總輪數、時間和重複觀察的停止條件。',
      review: 'agents/agent-loop',
    },
  ],
  'rag/advanced-rag': [
    {
      question: '手冊只列出檔案格式。使用者詢問檔案大小上限，搜尋第一名也是這份手冊。怎樣回覆？',
      options: ['說明現有證據不足', '由檔案格式推算容量', '按相似度選一個數字'],
      correct: 0, why: '命中主題不代表該段文字能支持具體數字。',
      review: 'rag/grounded-generation',
    },
    {
      question: '一題需要甲、乙兩段證據。前 3 名只有乙出現，Recall@3 是多少？',
      options: ['1/3', '1/2', '1'],
      correct: 1, why: '已知有兩個相關片段，召回其中一個。這一題的 Hit@3 則為 1。',
      review: 'rag/rag-evaluation',
    },
  ],
  'mcp/deployment': [
    {
      question: 'MCP Client 列出一個新工具後，Host 應先做甚麼？',
      options: ['自動執行一次', '將可見工具視為已獲批准', '核對來源、名稱、合約及允許範圍'],
      correct: 2, why: '列舉是發現能力。能否提供給模型及是否可以執行仍由政策決定。',
      review: 'mcp/tools',
    },
    {
      question: 'stdio Server 將啟動日誌寫入 stdout，Client 無法解碼。先如何修正？',
      options: ['診斷資料改送 stderr，stdout 只保留協議訊息', '放寬工具 Schema', '取消呼叫識別碼'],
      correct: 0, why: '程序的標準輸出是通訊通道。混入一般文字會破壞訊息格式。',
      review: 'mcp/stdio',
    },
  ],
  'orchestration/multi-agent-systems': [
    {
      question: '使用者批准 v2 後修改了目標範圍，應讓工作怎樣繼續？',
      options: ['沿用 v2 批准', '產生新預覽並再確認', '由模型判斷改動是否值得通知'],
      correct: 1, why: '批准綁定特定操作及版本。修改範圍已超出先前決定。',
      review: 'orchestration/human-in-the-loop',
    },
    {
      question: '工作等候外部事件六小時，如何避免一直佔用請求連線？',
      options: ['由模型每秒查詢一次', '只把狀態留在記憶體', '持久化工作，等待事件或到期再喚醒'],
      correct: 2, why: '明確的等待狀態、期限和喚醒條件讓工作能在程序重啟後繼續。',
      review: 'orchestration/long-running-tasks',
    },
  ],
  'observability/latency-monitoring': [
    {
      question: '服務已送出請求，網絡逾時。對寫入結果最恰當的初步判定是甚麼？',
      options: ['結果未知，以原操作鍵核對', '一定沒有提交', '一定成功，只缺顯示文字'],
      correct: 0, why: '逾時只能證明未按時收到回覆，不能推斷下游交易是否完成。',
      review: 'reliability/timeout-handling',
    },
    {
      question: '版本更新讓平均準確率提高，但測試發現一條跨租戶引用。應怎樣處理？',
      options: ['降低該題權重', '先阻擋發布，定位及修復隔離失效', '只顯示答案而移除引用'],
      correct: 1, why: '隔離是硬性條件。移除來源連結無法保護答案中的資料。',
      review: 'security/tenant-isolation',
    },
  ],
  'architecture/design-tradeoffs': [
    {
      question: 'Reference Architecture 畫了十一個元件，需要多少個微服務？',
      options: ['十一個', '除前端外每個一個', '先按隔離、負載、團隊和發布需要判斷'],
      correct: 2, why: '圖上表示責任邊界。多個模組可在同一個程序內實作。',
      review: 'architecture/modular-monolith-vs-microservices',
    },
    {
      question: 'API 和 Worker 放在同一個 Monorepo，如何只擴展 Worker？',
      options: ['分別建置及部署，按佇列負載增加 Worker', '必須先拆成兩個儲存庫', '把兩者改成單一程序'],
      correct: 0, why: '原始碼管理與執行單位是不同的設計決定。',
      review: 'architecture/monorepo-vs-multiple-repositories',
    },
  ],
  'case-studies/unified-cms-ai-assistant': [
    {
      question: '統一入口收到 Create an English About Us page.，分類器建議 create。誰能決定下一步？',
      options: ['分類器直接呼叫 MCP Server', 'Agent Service 追問內文，產生預覽，獨立批准後才派送', '前端從手冊選一段直接寫進 CMS'],
      correct: 1, why: '分類只提供候選。服務核對欄位、身份與批准，MCP Server 轉交單筆請求，由 CMS Backend 最後核權和提交。',
      review: 'case-studies/hybrid-cms-agent-architecture',
    },
    {
      question: '十頁批次有一筆已提交但回執遺失。輸入 CHECK 後，正常演練應見到甚麼？',
      options: ['工具次數增至 11', '重新建立整份批次', '成功 10 筆，工具呼叫仍為 10 次'],
      correct: 2, why: '核對從原有操作簿找回第八筆回執，沒有重送建頁請求。',
      review: 'case-studies/cms-mcp-bulk-page-creation',
    },
  ],
  'technology/decision-matrix': [
    {
      question: '四個服務只需要一個穩定的查詢 API。評估加入 MCP 時要比較甚麼？',
      options: ['只看工具數量', '工具重用、授權、部署和除錯的總成本', '只看首次安裝時間'],
      correct: 1, why: '共用協議可減少部分接線，但身份組合、維護及故障測試仍存在。',
      review: 'technology/tool-integration-comparison',
    },
    {
      question: '合計花費 8 單位，1,000 個任務有 800 個通過驗收。每個合格結果的成本是多少？',
      options: ['0.010', '0.008', '0.080'],
      correct: 0, why: '總支出除以 800 個合格結果。失敗和重試的費用不能從分子移除。',
      review: 'technology/cost-performance-tradeoffs',
    },
  ],
  'faq/production-issues': [
    {
      question: '服務出現大量 HTTP 429，擴展 Worker 後更嚴重。優先排查甚麼？',
      options: ['向量維度', '前端顏色設定', '共享配額及多層重試是否疊加'],
      correct: 2, why: '上游額度可能是共同瓶頸。更多併發會加重超額和重試。',
      review: 'faq/performance-and-cost',
    },
    {
      question: '正確證據已在 Top 5，答案卻沒有引用它。下一步怎樣定位？',
      options: ['直接換向量資料庫', '核對重排、裁剪和實際送出的 Context', '放寬讀取權限'],
      correct: 1, why: '先找出證據從哪個步驟消失，才能針對真正失效的階段修正。',
      review: 'faq/rag',
    },
  ],
  'references/engineering-checklists': [
    {
      question: '文件的 latest 範例與鎖定 SDK 不符時，應以甚麼作升級依據？',
      options: ['指定協議修訂、套件型別、遷移指引和實測', '只看範例的發表日期', '以套件主版本猜協議日期'],
      correct: 0, why: '協議修訂和 SDK 版本獨立演進，需要按實際組合驗證。',
      review: 'references/official-documentation',
    },
    {
      question: '如何讓另一位工程師判斷一次故障後的操作是否已提交？',
      options: ['提供模型最後一句回答', '只提供平均延遲', '提供受控的任務版本、操作紀錄、回執與核對方法'],
      correct: 2, why: '可追溯的業務狀態和重播步驟才能支持獨立判斷。',
      review: 'references/learning-resources',
    },
  ],
};
