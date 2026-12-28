type Question = {
  question:string;
  options: [string,string,string];
  correct:0|1|2;
  why:string;
  review:string;
};

export const checks:Record<string,Question[]> = {
  "introduction/learning-roadmap": [
    {
      "question": "編輯問「如何建立 About Us 頁面？」。這一輪需要哪一種成果？",
      "options": [
        "建立一份空白草稿",
        "附有適用手冊來源的操作步驟",
        "直接要求批准寫入"
      ],
      "correct": 1,
      "why": "「如何」是在查詢方法。先核對讀者和手冊版本，從文件取證即可。",
      "review": "introduction/use-cases"
    },
    {
      "question": "第一個里程碑要證明甚麼？",
      "options": [
        "用一句話產出可驗證的候選 JSON，缺值時追問",
        "完成所有 CMS 工具的自動探索",
        "同時建立十頁並發佈"
      ],
      "correct": 0,
      "why": "先把語言理解與執行隔離，開發人員才能分辨錯誤來自模型、資料驗證還是工具。",
      "review": "roadmap/phase-1-basic-agent"
    }
  ],
  "fundamentals/agent-loop": [
    {
      "question": "模型依照 Structured Outputs 交回合法 JSON，但內文是 null。接下來如何處理？",
      "options": [
        "把 null 換成空白再呼叫工具",
        "用標題生成一段公司介紹並直接提交",
        "列出缺漏欄位，暫停並向編輯追問"
      ],
      "correct": 2,
      "why": "輸出合乎候選 Schema，只能證明資料形狀正確。業務 Schema 還要求內文符合建頁條件。",
      "review": "fundamentals/structured-output"
    },
    {
      "question": "收到一個含有 create_page 及三個參數的 Tool Call。此刻知道甚麼？",
      "options": [
        "模型提出了一次操作建議",
        "CMS 已確認建立草稿",
        "目前使用者擁有該站點權限"
      ],
      "correct": 0,
      "why": "程式仍要檢查授權、預覽和批准，再呼叫工具並查核回執。",
      "review": "fundamentals/function-calling"
    }
  ],
  "architecture/deployment": [
    {
      "question": "編輯已批准一份預覽。哪個模組最終決定是否能寫入資料庫？",
      "options": [
        "CMS Frontend",
        "CMS Backend",
        "LLM API"
      ],
      "correct": 1,
      "why": "CMS Backend 按目前的業務規則驗權、驗證欄位和提交交易，其他層的檢查不會取代它。",
      "review": "architecture/cms-backend"
    },
    {
      "question": "Agent Service 需要擴容，MCP Server 的流量穩定。兩者在同一個 Monorepo，可以如何做？",
      "options": [
        "只能一起增加所有程序的副本",
        "先重寫 CMS Backend 才能擴容",
        "分別建置，按各自負載部署兩個 App"
      ],
      "correct": 2,
      "why": "Repository 決定程式如何被管理。獨立服務的進程、發佈和擴容可以分開規劃。",
      "review": "architecture/project-structure"
    }
  ],
  "technology/rag-tools": [
    {
      "question": "現有 CMS 已使用 Java 管理權限和資料。第一版整合可從哪裏開始？",
      "options": [
        "保留 Java Backend，以 TypeScript 實作 Agent Service 和 MCP Server",
        "先遷移整個 CMS 到 Node.js",
        "由 Agent Service 直接存取現有資料表"
      ],
      "correct": 0,
      "why": "兩個新增 App 可共享 TypeScript 合約，現有 CMS 繼續執行業務規則和交易。",
      "review": "technology/typescript-vs-python-vs-java"
    },
    {
      "question": "團隊只有一份可供同一群組使用的測試手冊，希望先驗證有來源的回答。哪個選擇最符合這次實驗？",
      "options": [
        "先建多個協作 Agent",
        "在獲准環境用 File Search 做小規模 POC",
        "先自行訓練一個語言模型"
      ],
      "correct": 1,
      "why": "先驗證檢索、引用和拒答。需要複雜 ACL 或特定基礎設施時再評估自行管理索引。",
      "review": "technology/rag-tools"
    }
  ],
  "rag/rag-security": [
    {
      "question": "指南只列出 PNG 和 JPEG。編輯問上傳容量限制，搜尋排名第一也來自這份指南。應怎樣回覆？",
      "options": [
        "依排名推算最常見的限制",
        "引用指南並聲稱沒有上限",
        "說明未找到容量規定，請提供適用的限制說明"
      ],
      "correct": 2,
      "why": "相同主題可能命中錯誤的事實。引用必須能直接支持實際答案。",
      "review": "rag/rag-workflow"
    },
    {
      "question": "兩個租戶使用相似的手冊。何時決定可讀範圍？",
      "options": [
        "先按已驗證身份限制檢索，輸出引用時再核權",
        "把所有片段交給模型，要求自行隱藏",
        "等讀者按下連結才首次驗權"
      ],
      "correct": 0,
      "why": "若無權片段已被送入模型的 Context，最後隱藏來源連結無法收回已披露的資料。",
      "review": "rag/rag-security"
    }
  ],
  "mcp/cms-mcp-implementation": [
    {
      "question": "Server 正在使用 stdio。新增診斷訊息後 Client 不能解析回應，應先查甚麼？",
      "options": [
        "將日誌改送 stderr，讓 stdout 保留給 MCP 訊息",
        "把全部日誌加入工具參數",
        "改成每次都使用管理員 Token"
      ],
      "correct": 0,
      "why": "stdio 依賴標準輸入和輸出交換協議訊息。一般文字會破壞訊息邊界，診斷輸出也應先移除敏感資料。",
      "review": "mcp/mcp-transport"
    },
    {
      "question": "Client 經 tools/list 取得 create_page。甚麼資料應留在服務端？",
      "options": [
        "草稿標題與內文",
        "身份、批准紀錄及 CMS 憑證",
        "要建立的語言版本"
      ],
      "correct": 1,
      "why": "工具只收 title、language、content。權限和批准由可信系統核實，模型不能為自己賦權。",
      "review": "mcp/mcp-tools"
    }
  ],
  "workflow/bulk-page-creation": [
    {
      "question": "十筆資料中有九筆已核實成功，另一筆收到明確的名稱衝突。怎樣修復？",
      "options": [
        "把十筆全部重送",
        "將衝突視為成功",
        "只修正失敗那一筆，重新預覽並取得批准"
      ],
      "correct": 2,
      "why": "保留九筆回執，修正後的項目屬新內容，必須綁定新版本。",
      "review": "workflow/error-handling"
    },
    {
      "question": "畫面顯示批准的是 v2，服務端最新預覽已是 v3。應如何處理這次批准？",
      "options": [
        "拒絕舊版批准，要求核對 v3",
        "採用最新 v3 繼續提交",
        "由模型選出較合適的版本"
      ],
      "correct": 0,
      "why": "批准必須對應使用者實際看過的快照，服務端需原子比對版本並取得執行權。",
      "review": "workflow/human-approval"
    }
  ],
  "testing/tracing-and-monitoring": [
    {
      "question": "初次建頁逾時，工具端無法判斷 CMS 有否提交。最安全的下一步是甚麼？",
      "options": [
        "產生新操作鍵重試",
        "標示未知，沿用原操作識別核對後端紀錄",
        "把逾時當作確定失敗"
      ],
      "correct": 1,
      "why": "回應可能在提交後遺失。先對帳，只有合約明確允許時才使用相同操作鍵重試。",
      "review": "testing/agent-testing"
    },
    {
      "question": "一題需要兩個不同片段。前三名只有一個正確片段，排在第二位。這一題的 Hit@3 和 Recall@3 各是多少？",
      "options": [
        "0.5 和 1",
        "1 和 1",
        "1 和 0.5"
      ],
      "correct": 2,
      "why": "Hit 只問有沒有找到。Recall 計算已找到的必要片段佔全部必要片段的比例。",
      "review": "testing/rag-evaluation"
    }
  ],
  "roadmap/phase-6-production-readiness": [
    {
      "question": "Phase 3 為何要先用固定的 About Us 輸入測試 MCP？",
      "options": [
        "讓 Client、工具和 CMS API 的錯誤可以獨立重現",
        "證明模型已可理解各種建頁指令",
        "固定輸入就能略過權限檢查"
      ],
      "correct": 0,
      "why": "只移除模型變動這個因素。工具發現、資料驗證、授權、連線和回執仍須逐項驗收。",
      "review": "roadmap/phase-3-mcp-server"
    },
    {
      "question": "單頁路徑通過後，批量版本應先增加甚麼？",
      "options": [
        "直接讓模型執行十次寫入",
        "加入逐行驗證、整批預覽、批准和逐筆結果",
        "先加入圖片和發佈工具"
      ],
      "correct": 1,
      "why": "批量版重用同一個 create_page。主要新增工作是文件處理、狀態及部分失敗的恢復。",
      "review": "roadmap/phase-5-bulk-page-creation"
    }
  ],
  "faq/common-questions": [
    {
      "question": "同事把「檢索 CMS 手冊」和「透過協議呼叫建頁工具」稱為同一種技術。如何區分？",
      "options": [
        "兩者都屬於訓練模型",
        "RAG 管理工具發現，MCP 產生 Embedding",
        "RAG 用檢索證據支撐生成，MCP 連接應用和工具等能力"
      ],
      "correct": 2,
      "why": "可以透過 MCP 暴露一個檢索工具，但也可以直接向搜尋服務檢索。兩個概念各有職責。",
      "review": "glossary/technical-comparison"
    },
    {
      "question": "舊文章和目前專案使用不同的 MCP import 路徑。第一步應做甚麼？",
      "options": [
        "在同一個 App 混用兩代寫法",
        "先查 lockfile、SDK 主版本與對應官方文件",
        "只比較工具名稱"
      ],
      "correct": 1,
      "why": "SDK 匯入和 API 會隨版本而異，還要區分協議日期和公司的工具合約版本。",
      "review": "technology/mcp-sdk"
    }
  ]
};
