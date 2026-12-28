# OpenAI 伺服器端練習

這是 Part 08 的選修實驗。七份 TypeScript 程式沿用虛構手冊及問題，沒有 CMS 憑證或建頁工具。執行連網命令需要有權使用的 OpenAI 專案及模型。API、檔案上傳及代管儲存可能產生費用，請先確認資料政策及用量限制。五個主線案例都可用 `cms-ai-agent` 離線完成。

## 準備

從網站下載 `openai-practice.zip`，解壓後在 `openai-practice` 目錄執行以下命令。若從原始碼開始，直接進入 `examples/openai-practice`。選修連網時才複製 `.env.example` 為 `.env` 並填入所需設定，請勿覆蓋已有設定。

```bash
npm ci
npm run typecheck
npm test
npm ls openai @openai/agents zod
```

採用 Node.js 22.24.0、`openai@7.82.1`、`@openai/agents@0.25.0` 及 `zod@4.6.7`。練習包已附 lockfile。型別檢查和 `npm test` 不需金鑰。後者會使用實際 SDK 及合成回應攔截請求，檢查七份程式，不會上傳檔案。這項測試無法判斷線上模型品質。由伺服器端設定供應 `OPENAI_API_KEY` 及 `OPENAI_MODEL`，並先檢查 SDK 的追蹤和資料保留設定。請勿把憑證寫入程式、聊天記錄、瀏覽器或文件。模型需要支援對應的 Responses API、Structured Outputs 及所選工具。`store: false` 與停用 SDK 追蹤都不會刪除上傳的檔案或 Vector Store。

## 對照實驗 A　模型請求、結構化提案與工具

每行命令分開執行及核對。範例只會產生文字、提案或一個本機標題長度結果。

| 命令 | 觀察 |
| --- | --- |
| `npm run prompt` | 缺漏的語言和內文有否被指出 |
| `npm run extract` | 候選物件及驗證後的 needs_input 步驟 |
| `npm run function` | 呼叫量度函式，About Us 包括空格共 8 個碼點 |
| `npm run agent` | Agents SDK 交回的結構化結果，與 extract 作比較 |

若要改題目，先讀取對應的 TypeScript 檔，僅換入合成資料。模型回覆會有差異。若出現未提供的欄位、拒答或不支援的工具，停止並查核部署設定與 Prompt。

## 對照實驗 B　託管索引、檢索和引用

1. 確認 `editor-guide.md` 只有教學內容。執行一次 `npm run index-guide`。這會上傳檔案和建立 Vector Store。記下兩個 ID，若中途失敗先核對現有資源，避免重複上傳。
2. 在受信的終端環境設定 `TRAINING_STORE_ID` 和 `TRAINING_FILE_ID`，兩者只可指向上一步新建的合成資源。這個獨立 Store 不可混入其他手冊。
3. 執行 `npm run retrieve`。核對 tenant、site、audience、revision、language 五個篩選，確認命中檔案及文字確實支持新增語言版本的前置要求。
4. 執行 `npm run answer`。對照同一問題的文字、來源及檔案 ID。把提問改成容量上限，確認系統不會捏造數字。這裏只核實檔案身份，逐句依據仍要人手查核。
5. 練習結束後，依公司核准流程核對並清理此次建立、沒有其他用途的 Store 和原始 File。索引刪除可能有延遲，撤權應在應用層即時生效。

## 官方資料

文件連結最後核實於 2026-12-29（香港時間）。

- [OpenAI API](https://developers.openai.com/api/docs/quickstart)
- [Agents SDK for TypeScript](https://openai.github.io/openai-agents-js/guides/quickstart/)
- [File Search](https://developers.openai.com/api/docs/guides/tools-file-search)
- [Retrieval](https://developers.openai.com/api/docs/guides/retrieval)
