# 外部參考資料可達性

2026-12-29（香港時間）對[官方文件與版本](../docs/references/official-documentation.mdx)及[研究論文](../docs/references/research-papers.mdx)的 140 個唯一網址發出 HTTPS GET，跟隨重新導向並檢查非空白回應。HTTP 200 共 140 個。帶有段落識別碼的連結亦核對原始 HTML。

以下 10 個網址的最終位置與原始連結不同。線上內容可能更新，回應成功只證明當次可讀。功能、版本及實測範圍另見課文。

| 原始連結 | 本次最終位置 |
| --- | --- |
| <https://ai.google.dev/gemini-api/docs/function-calling> | <https://aistudio.google.com/docs/function-calling> |
| <https://ai.google.dev/gemini-api/docs/libraries> | <https://aistudio.google.com/docs/libraries> |
| <https://ai.google.dev/gemini-api/docs/structured-output> | <https://aistudio.google.com/docs/structured-output> |
| <https://aws.amazon.com/builders-library/timeouts-retries-and-backoff-with-jitter/> | <https://builder.aws.com/content/3EumjoZascWd1oZiEgL8ORlv3qE/timeouts-retries-and-backoff-with-jitter> |
| <https://docs.python.org/3/library/stdtypes.html> | <https://docs.python.org/3/builtins/stdtypes.html> |
| <https://modelcontextprotocol.io/docs/learn/architecture> | <https://modelcontextprotocol.io/docs/2026-07-28/learn/architecture> |
| <https://modelcontextprotocol.io/specification/latest/basic/authorization> | <https://modelcontextprotocol.io/specification/2026-07-28/basic/authorization> |
| <https://modelcontextprotocol.io/specification/latest/basic/security_best_practices> | <https://modelcontextprotocol.io/docs/2026-07-28/tutorials/security/security_best_practices> |
| <https://modelcontextprotocol.io/specification/latest/basic/transports> | <https://modelcontextprotocol.io/specification/2026-07-28/basic/transports> |
| <https://modelcontextprotocol.io/specification/latest/server/tools> | <https://modelcontextprotocol.io/specification/2026-07-28/server/tools> |

在根目錄執行 `npm run check:references` 重查。附加 `-- --record` 會在全部通過後更新本表，課文日期仍需按內容審查結果另行維護。
