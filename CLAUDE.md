# 台灣手語學習網站（tsl-site）

先讀 `GOAL.md`（總目標、分工、驗收），再讀你這個 session 的任務檔 `sessions/S*.md`。
規格在 `docs/`：`product-plan.md`（產品、考試規則）、`curriculum.md`（課程地圖）、`dev-plan.md`（技術選型、原型基準）。
原型在 `reference/prototype/`（3D 播放器，畫面基準），風格在 `reference/ui/Calm*.dc.html`（耐看簡約）。`reference/` 只讀，不要改。

## 規則

- 介面文字和程式注解用繁體中文。
- 右手橘 #E98A3F、左手藍 #7FA8E6，而且一定同時寫「右手」「左手」，不能只靠顏色。
- 每個畫面只有一個主要按鈕；顏色、字級、間距只用 `src/design/tokens.ts`，不寫死在元件裡。
- 畫面不用 emoji，圖示用統一的單線條 SVG。少文字、多圖示。
- 手語比法和句子詞序不能自己編：每個詞、每個句子都要有 `source`（辭典連結或出處）；沒查證過一律 `reviewed: false`，介面會顯示「未審」。
- 辭典影片、教育部網站內容只能拿來對照，不能放進網站、不能轉成動作資料。
- 改 3D 動作後，用 Playwright 截「對方視角」和「我的視角」的定格圖，自己看過再說完成。
- 原型裡已隱藏的功能（鏡像、逐格、背景切換、顯示秒數、標籤開關）不要搬。
- 只改自己 session 擁有的資料夾（見 `GOAL.md` 的「檔案歸屬」）。要改別人的或 `src/contracts/`，寫在自己的 `sessions/S*.status.md` 的「需要別人改」，不要自己動手。
- 完成前一定跑 `npm run verify`，全綠才算完成。
- 可以 commit，不要 push。commit 訊息用繁體中文，開頭寫 session 代號，例如 `[S1] 拆出 IK 模組`。
