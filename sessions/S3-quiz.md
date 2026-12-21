# S3 考試與進度

## 擁有
`src/quiz/`、`src/store/`、`src/routes-logic/`

## 第 1 波
1. 實作 `src/contracts/quiz.ts`：7 種題型的出題器，規則照 `docs/product-plan.md`「出題規則」。
2. 實作 `src/contracts/progress.ts`：Zustand + IndexedDB；熟練度 5 級、錯題本 1／3／7 天、連對 3 次離開、80% 解鎖、每日複習抽「快忘記」的。
3. 全部用 Vitest 寫測試，時間要能注入（不要直接用 Date.now）。

完成：GOAL A8、A10、A13 的邏輯、C2。

## 第 2 波
- 路線邏輯：目標決定每日份量、單元、加重題型、畢業考（A1、A12 的邏輯）；單元考 20 題；對話模擬的流程狀態機（A11）。
