# Part 08　從一次 LLM 請求到統一 CMS 助手

五個案例共用一個 TypeScript 專案。Case 0 沒有 CMS 依賴。Case 1 至 4 的手冊、API 路徑、欄位、身份、權限和限制均為教學設計，租戶 `demo` 和站點 `training` 完全虛構。預設不會送出外部 API 請求。可選終端或附帶的 CMS Frontend。

## 安裝與啟動

解壓後進入 `cms-ai-agent`。從文件專案開始時進入 `examples/cms-ai-agent`。使用 Node.js 22.24.0 及 npm。第一次安裝需要 npm registry 或完整快取。

```bash
npm ci
npm run typecheck
npm test
npm run case:0
```

沒有 `.env` 的提示可略過。預設模式用官方 SDK 和合成 HTTP 回應測試介面，不能用來評估真實模型。下列每一行各自啟動一個練習。

| 進度與命令 | 操作及驗收 |
| --- | --- |
| 0　`npm run case:0` | 從三則訊息抽取 `index-guide`、`failed` 及 12 秒。加 `-- --busy` 模擬 HTTP 429，預期 `RATE_LIMIT` 並傳回非零狀態 |
| 1　`npm run case:1 -- "How to configure a multilingual page?"` | 四段八維向量，引用第 9 行「新增語言版本」。`npm run case:1 -- --evaluate` 預期 Hit@1 與正確引用各 5/5、合理拒答 2/2。單題另試 `--denied` |
| 2　`npm run case:2` | 為預設的英文 About Us 補上 `Meet our team.`，核對後輸入 `APPROVE v1`。兩輪 Function Calling 經直接 HTTP 建立 `pg-1001` |
| 3　`npm run case:3` | 讀入十筆 Excel，核對全文後輸入 `APPROVE v1`。也可以加 `-- --text` 換成兩筆文字檔 |
| 4　`npm run case:4` | 同一個問題入口測試查詢、補充、單頁、批次。輸入 `:metrics` 查看事件和批准至完成的毫秒數，`:quit` 離開 |

`apps/cases` 提供前三例及 SDK 設定。Case 3 和 4 共用 `apps/ai-agent-service/chat.ts`，`npm run chat` 是 Case 4 的別名。兩者啟動本機 HTTP 服務，編輯身份由演練程序供應。MCP Client、stdio Server 和本機 HTTP 呼叫均實際執行。草稿只保留至服務關閉。

## 架構導讀　兩條路徑和七組實測

`npm run web` 啟動瀏覽器入口和本機 HTTP 服務。CMS Frontend 先經同源 Bridge，由 AI Agent Service 驗身份。新訊息進入 Intent Classification，補答由 Conversation 驗證，任務決定另交給 Workflow。這三種請求共用同一個服務入口。

```text
CMS Frontend → Web Bridge → AI Agent Service
  新訊息 → Intent Classification → Router
    查詢 → RAG → 可讀手冊 → 原文與來源
    建立 → 單頁欄位或附件驗證 → Task Store → 預覽
    不明或未開放 → 澄清或停止
  補答 → Conversation → 重新驗證草稿 → 預覽
  批准 → 驗權及版本 → MCP Client → stdio → MCP Server
    → 取得單筆授權 → HTTP → CMS Backend → 草稿與操作回執
    → 工具結果 → Client 驗證 → 任務快照 → 前端輪詢
```

Bridge 和 Agent 入口分別使用不同的本機連接埠。Agent 與 CMS Backend 共用第二個連接埠，位於同一個 Node.js 主程序。每份獲批任務有一個 MCP Server 子程序。Case 2 先直接使用 HTTP，Case 3、4 才引入 MCP。CLI 直接連到 Agent 入口。

```bash
npm run trace -- read single bulk
npm run trace -- mixed cancel lost conflict
```

`apps/cases/trace.ts` 以 HTTP 對本機 Bridge 送出固定練習資料和測試決定。每個情境有獨立服務。未指定參數時依序跑七個情境。`discoveries` 是驗證通過的工具清單次數，`tools` 為工具呼叫，`requests` 只計建頁請求，`commits` 為後端提交筆數。HTTP 202 時工作已受理，該列不記錄變動中的數字。

| 情境 | 結果 | 最終四項累計 |
| --- | --- | --- |
| `read`、`mixed`、`cancel` | 引用手冊、混合目標先澄清、預覽後取消 | 0、0、0、0 |
| `single` | 補答後批准一頁 | 1、1、1、1 |
| `bulk`、`lost` | 十頁全部成功，後者需要核對已提交的第 9 行 | 1、10、10、10 |
| `conflict` | 兩份任務各批准一次，第二份同名草稿衝突 | 2、2、2、1 |

`npm test` 會逐步比對網站取用的 `fixtures/architecture.json`。若修改流程，可執行 `npm run --silent trace -- --json > current-trace.json`，核對差異後再更新教學紀錄。只保留合成訊息、結果摘要和計數。

## Case 3　故障演練與跨程序核對

逐次開新程序，用同一份 Excel 及 `APPROVE v1` 驗證。

- `npm run case:3 -- --conflict` 令第 5 行衝突，十次呼叫只提交九筆。
- `npm run case:3 -- --lost-receipt` 令第 9 行已提交但回執遺失。輸入 `CHECK` 後核對到十筆，沒有再提交。
- `npm run case:3 -- --lost-receipt --checkpoint` 在批准後建立單批的 `.lab-data/識別碼.sqlite`。複製終端列出的 `npm run case:3 -- --recover 識別碼`，在提示核對時按 Enter 結束，再於同一目錄執行該命令。新程序只讀取行號、操作鍵與本機模擬 CMS 的結果，缺紀錄仍為 `unknown`。Node.js 22 可能顯示 SQLite 實驗功能警告。

僅使用自己建立的教學檔。完成後可移除該次 SQLite 檔。此選項不保存內文、登入資料、對話或可執行任務。正式系統需在實際資料庫原子地寫入業務資料和去重紀錄，另備可靠任務佇列及恢復權限檢查。

## 從瀏覽器走完整條路

若想看到真正經 MCP 建頁的網頁，可在安裝後執行以下指令。若已進入 `npm run chat`，先以 `:quit` 離開。

```bash
npm run web
```

開啟終端列出的 `127.0.0.1` 臨時網址。按 Ctrl+C 停止。每次啟動有獨立的測試 CMS 和累計數字。只有一個練習身份，僅供單人本機使用。請勿公開服務或送出正式資料。此網頁只使用離線規則，選修的連網模式另由終端啟動。

1. 按「查手冊」再送出，應有可開啟的教學來源。按「混合要求」再送出，應先澄清。工具數都是零。
2. 按「建一頁」再送出。在預覽取消，提交數維持零。按「繼續練習」再建一次，核對全文並批准，取得 `pg-1001`。重新整理後仍是同一份草稿。
3. 分別按「兩行文字檔」和「十筆 Excel」，各自送出及批准。清單、工具、建頁請求和提交應為 3、13、13、13。再批准相同文字檔，計數變成 4、15、15、13。
4. 關閉後用 `npm run web -- --lost-receipt` 重新啟動。只送十筆 Excel 並批准，預期 9 成功、1 待核對。重新整理，按「核對原操作」，應找回第 9 行的 `pg-1008`。四個數字保持 1、10、10、10。

`apps/cms-frontend/main.ts` 組裝 JSON 或 FormData 並以 REST 輪詢。`bridge.ts` 從本機提供網頁和範例檔，只轉送四種已定義的 Agent 請求。身份在這一層附加，不送到瀏覽器。網頁會將附件傳到本機程序。任何可存取該服務的人都代表相同的練習身份，不能套用到公司環境。網址片段只記錄臨時任務 ID，重新整理後以 GET 查該任務，絕不自動批准。若重啟後找不到任務，請使用終端顯示的新網址。

## 從五句原文檢查意圖，再決定是否可執行

網頁第一排是五句標準案例。也可在 `npm run chat` 中逐句輸入。這五句首次送出後都不應有提交。執行 `npm run evaluate -- --suite=assistant` 可單獨比對以下五句。預期 `complete` 為 5/5、`sourceAndText` 為 2/2、`actionData` 為 2/2。後者包括保留缺漏的語言及內文，以及核對所需的 10 筆資料。該指令只驗證分流，另用整合測試驗證沒有寫入。

| 訊息 | 目標流程 | 首次回應 |
| --- | --- | --- |
| 如何建立多語言頁面？ | RAG | `knowledge / answered`，新增語言版本 |
| 如何上傳圖片？ | RAG | `knowledge / answered`，Media Library |
| 幫我建立一個 About Us 頁面 | 先補答，批准後才進入 MCP | `create / needs_input`，欠缺語言和內文 |
| 幫我建立 10 個產品頁面 | 先收集附件及驗證，批准後才進入 MCP | `create / needs_file`，保留筆數 10 |
| 幫我更新所有產品頁面的描述 | 停在能力檢查 | `update / not_enabled`，首版禁止修改既有頁面 |

十筆情境可在網頁按「填入 10 筆附件指令」並選 `fixtures/products.xlsx`。終端則用 `:attach fixtures/products.xlsx`，在詢問用途時輸入「請根據附件建立 10 個產品頁面」。若只有兩行，應先要求核對。每次都要完整提交目標與附件，沒有跨訊息的隱含批准。

## 在終端逐步驗收

1. 輸入「如何建立一個新頁面？」。應見 `knowledge` 和來源，工具數維持 0。
2. 輸入「圖片容量上限是多少？」。應見 `insufficient`，沒有虛構容量。
3. 輸入「如何建頁，再幫我建一頁？」。應見 `clarify`，要求拆開，沒有任務。
4. 輸入「請建立 About Us 頁面」。應見 `needs_input`。下一則輸入「語言 en，內容：Meet our team.」，在預覽取消。英文 `Create an English About Us page.` 已知語言，只須補充 `Content: Meet our team.`。網頁可按「補充這份草稿」。伺服器將一次性 `replyTo` 綁定原身份、租戶及站點，有效五分鐘。
5. 輸入「建立一個 About Us 頁面，語言 en，內容：Meet our team.」。核對預覽後輸入 `CANCEL`，不寫入。
6. 重送完整要求，在獨立的決定提示輸入 `APPROVE v1`。第一份草稿 ID 為 `pg-1001`。
7. 輸入 `:text`，批准兩筆文字檔資料。再輸入 `:excel`，批准十筆產品。這時應累計 13 筆提交。
8. 再次輸入 `:text` 並批准，會以新任務遇上兩筆名稱衝突，提交數保持 13。
9. 輸入 `:quit`，用 `npm run chat -- --lost-receipt` 重新啟動，輸入 `:excel` 並批准。第八筆回應遺失，輸入 `CHECK` 後十筆均可核對，工具計數沒有增加。

可用 `:attach fixtures/pages.txt` 選取合成教學資料。提示用途時輸入「請根據附件建立兩份草稿」。亦可改用 `fixtures/products.xlsx`，用途輸入「請根據附件建立頁面草稿」。文字指令檔僅接受 UTF-8 .txt 或 .md，每行一個完整指令，最多 64 KiB。Excel 僅接受 .xlsx、單一可見表、三欄純文字、最多 512 KiB。每批 1 至 10 筆，語言 zh-HK 或 en，請勿使用真實上傳或客戶內容。

## 一份資料如何由問句走到回執

- `apps/ai-agent-service/chat.ts` 用 `POST /agent/messages` 傳送 JSON 或同一入口的 multipart。`http.ts` 只綁定本機臨時埠，限制傳輸體積。`ingress.ts` 驗證示例身份，拒絕由請求自行帶入的權限或工具。
- `packages/learning/router.ts` 區分知識、建頁、更新、澄清及不支援操作。更新要求會停在能力檢查。`knowledge.ts`、`workflow.ts` 和 `workbook.ts` 也用在文件站的互動練習。檢索不足不會轉為建頁。附件不會自動觸發工作。
- `packages/contracts` 描述教學用頁面、任務、決定和回執。每次有完整資料建立全新的 v1 任務，在五分鐘內以 `POST /agent/tasks/{taskId}/decision` 提交 version 和 decision。修改時取消並重送，重播舊批准會被拒絕。
- `execute.ts` 僅在批准後啟動 `apps/cms-mcp-server/approved.ts`。每個項目有獨立的暫時授權及操作鍵，MCP Tool 只接受 title、language 和 content。`create-page.ts` 只呼叫受信的 `POST /cms/pages`。
- `apps/cms-backend/training.ts` 提供授權替身和記憶體內的 CMS 操作簿。相同內容與相同操作鍵重播原回執，不同任務的同語言同名草稿會衝突。`GET /agent/tasks/{taskId}` 查狀態，`POST /agent/tasks/{taskId}/reconcile` 只核對未明結果。
- 使用 MCP SDK v2.6.0，Client 明確指定 `versionNegotiation:{mode:{pin:'2026-07-28'}}`。`tests/transport.test.ts` 另外比較 SDK 預設的舊協議握手。Streamable HTTP 測試在程序內交換 Fetch 訊息，沒有部署公開 HTTP 服務。

## 個別測試

| 指令或檔案 | 要觀察甚麼 |
| --- | --- |
| `npm start` | 基礎單頁專案。提示時輸入 `CREATE` 才確認固定的 v2 草稿，其他輸入取消。它使用 `client.ts`、`server.ts` 和 `demo-cms.ts` |
| `tests/router.test.ts` | 固定對照集、錯誤分類、附件及工作簿驗證 |
| `tests/web.test.ts` | 同源範圍、路徑限制、伺服端憑證和批准後重新讀取 |
| `tests/ingress.test.ts` | 權限、取消、兩個分頁批准、跨站、十筆建立、撤權、對帳及稽核 |
| `tests/stdio.test.ts` 及 `tests/transport.test.ts` | 真實 SDK、協議版本、清單與工具呼叫 |
| `tests/openai.test.ts` | 執行 `node --import tsx --test tests/openai.test.ts`。從同一個 HTTP 入口核對問答、自由語序建頁及批准後的 MCP 回執。真實 SDK 使用攔截的合成 OpenAI 回應。沒有外部請求 |
| `npm run evaluate` | 40 條合成回歸題，離線預期 10 個可核對來源、5 個正確保留未知，以及 8 筆建頁欄位或筆數。這不代表模型品質 |

## 選修連網模式

此步驟會將外層訊息、查詢或獲准片段送至 OpenAI，可能產生 API 和儲存費用。先取得授權，僅用合成資料。若尚未有本機設定，將 `.env.example` 複製為 `.env`，勿將憑證加入版本控制。

Case 0、1 和 2 設定 `OPENAI_API_KEY` 和 `OPENAI_MODEL`，選用 `npm run case:0 -- --live`、`npm run case:1 -- --live` 或 `npm run case:2 -- --live`。Case 1 還需 `OPENAI_EMBEDDING_MODEL`，以同一編碼器重建索引及查詢。這三個練習毋須託管 Store。Case 2 仍只會建立本機草稿。

Case 4 若選擇託管檢索，從同一份教學站下載 `openai-practice.zip`，依該包指引使用一次 `npm run index-guide`。保留該份指南的 Store 與 File ID，切勿套用真實 CMS 索引。

在伺服器環境設定 `OPENAI_API_KEY`、`OPENAI_MODEL`、`TRAINING_STORE_ID`、`TRAINING_FILE_ID`，模型需支援 Responses API 和 Structured Outputs。在本目錄執行 `npm run chat:openai`。`openai.ts` 將外層訊息交給單一 Agent，沒有寫入工具。知識路徑按五個範圍欄位檢索，核對檔案、站點及手冊段落，模型選段後只回傳原文。建頁仍須明確批准，CMS 仍是本機替身。語意是否正確要另外評估。

連網對照可執行 `npm run evaluate:openai -- --limit=4`。這會先試前四題。只測上述五句可用 `npm run evaluate:openai -- --suite=assistant`。取得許可並確認費用後才擴至 `--limit=40`。模型欄位只統計有嘗試分類的題目，程式欄位涵蓋整個集合。題意、狀態、來源不符或 API 錯誤時程序會傳回非零退出碼。結束時核對測試資源用途，依組織政策清理專用 Store 及 File。

## 接入正式系統之前

不要公開本機服務、示例旗標或演練憑證。需要替換為真實登入及委派、正式資料權限和批准策略、隔離上傳、可信手冊和來源連結、持久化任務與去重交易、重啟恢復、限流和受保護的稽核紀錄。先由 CMS 團隊確認受限身份、站點、ACL、必填欄位、業務衝突、回執與查詢保證，在沙箱只試一筆。這些練習路徑和限制都不代表公司規格。

以下資料連結最後核實於 2026-12-29（香港時間）。參考 [MCP v2 版本選擇](https://ts.sdk.modelcontextprotocol.io/v2/protocol-versions)、[MCP Server](https://ts.sdk.modelcontextprotocol.io/v2/get-started/first-server.html)、[MCP Client](https://ts.sdk.modelcontextprotocol.io/v2/get-started/first-client.html)、[Agents SDK](https://openai.github.io/openai-agents-js/) 和 [OpenAI Retrieval](https://developers.openai.com/api/docs/guides/retrieval)。
