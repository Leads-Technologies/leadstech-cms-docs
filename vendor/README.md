# Mermaid 13.0.0

本目錄保留 npm `mermaid@13.0.0` 內未修改的 `dist/mermaid.min.js`、`LICENSE` 及 `THIRD_PARTY_NOTICES`。只有建置時的 Remark 外掛會載入這個獨立套件，瀏覽器只接收 SVG。

- [Mermaid 官方 JavaScript API](https://mermaid.js.org/config/usage.html)
- `mermaid.min.js` 的 SHA-256 為 `bf855332d909c8a5ec994c173e012110dea009ff1fc5d562cd736a76d4971bc5`。

升級時透過 npm pack 取得受信套件，連同授權檔案更新。版本目錄、載入路徑及校驗值須同步更新，再驗證建置與圖表測試。

`plugins/diagrams.ts` 載入前會由 `scripts/verify-vendor.cjs` 比對版本目錄、JavaScript、LICENSE 及 THIRD_PARTY_NOTICES 的 SHA-256。缺檔或內容不符即停止。更版須同時核對上游發行版、兩份授權附件、說明及驗證清單，重新執行私人合約檢查，勿只更新雜湊。
