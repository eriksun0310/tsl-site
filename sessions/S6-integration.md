# S6 整合

## 擁有
`tests/e2e/`、`tests/visual/`，以及合併時的衝突

## 要做（合併 1 和合併 2 各跑一次）
1. 讀每個 `sessions/S*.status.md`，確認各自說完成的項目。
2. 依序合併分支：S0 → S3 → S1 → S5 → S2 → S4。每合一個跑 `npm run verify`，紅了先修。
3. 只修接線；要動到某 session 的邏輯，寫回那個 session 的 status 的「S6 回報」。
4. 寫 Playwright：GOAL C4、C5、C6。
5. 處理各 session 的「需要別人改」：contracts 要改就由你統一改，並通知相關 session。
6. 產出 `sessions/ACCEPTANCE.md`：驗收清單逐格寫結果和證據。

## 合併 1 的完成條件
你能從首頁進去，上完第 1 課、考完小考，重新整理進度還在。

## 合併 2 的完成條件
GOAL 驗收清單全部打勾，`npm run verify` 全綠。
