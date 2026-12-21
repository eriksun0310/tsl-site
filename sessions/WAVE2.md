# 第 2 波分工

> S6 在合併 1 之後寫的。依據：`sessions/ACCEPTANCE.md`（哪些格還沒過）、各 session 的 `S*.status.md`。
> 開工前先 `git pull` 到最新的 `main`（合併 1 的結果），從 main 開自己的 worktree 分支。
> 每個 session 只寫「擁有」欄的檔案；要動別人的檔案或 `src/contracts/`，寫在自己的 status「需要別人改」。
> 完成前 `npm run verify` 全綠（Playwright 用 47173 port、不重用伺服器，可以同時跑）。

## 最重要的一件事

**姿勢資料（B2）卡住最多格**：A5、A6、A7、A8、A12、B2、C4 第 2 段、C6 都等它。出題器現在不出沒有姿勢的詞，所以 S5 先做**單元 1**（1-1 的「這」、1-2～1-4 全部的詞），C4 第 2 段（`tests/e2e/c4-first-lesson.spec.ts` 的 `test.fixme`）就能打開。

建議順序：S4 編輯器和 S5 單元 1 同時開工（S5 先照原型的 `P(p, f, n, c)` 直接寫 JSON，不必等編輯器）；S4 編輯器能用之後，S5 改用編輯器做其他單元。

---

## S1 3D 播放器

**擁有**：`src/player/`、`public/avatar/`

1. **A6 表情畫面證據**：疑問（是非／wh）、否定、強調三種，用 `src/player/tools/shots.ts` 的作法加定格截圖（眉、眼、嘴、頭部），放 `tests/visual/baseline/expression-*.png`（這個資料夾歸 S6，S1 照第 1 波的方式先放、在 status 請 S6 收）。
2. **給 S4 用的預覽 API**：姿勢編輯器要「雙視角預覽」。在 `src/player/index.ts` 對外提供能直接播一個 `SignMotion`（`PlaybackItem` 的 `kind: 'motion'`）的元件或函式，寫清楚用法；不要讓 S4 import 內部檔案。
3. **A15 手機**：模型載入進度（%）在畫面上看得到；手機尺寸播放不卡。加一個能自動跑的檢查（例：`check-view.ts` 量 fps，或 Vitest 驗證載入進度事件），結果寫進 status。
4. **C7**：S5 加了 220 個詞的姿勢後，確認 three.js 仍只在上課頁載入；角色 GLB 2 MB 不算在首頁。
5. （選擇性）tokens 加 `font.size.tag: '14px'` 要請 S2 加，S1 再用。

## S2 畫面

**擁有**：`src/pages/`、`src/components/`、`src/design/`

1. **A11 流利聊天**：速度階梯頁 `/speed-ladder`、對話模擬頁 `/dialogue`、`/dialogue/:id`（現在是「還在做」）。邏輯用 `AppServices.routes`（S3 已做好速度階梯、對話狀態機），內容用 `content.bundle.dialogues`。
2. **A12 檢定與教手語**：畢業考／模擬題頁顯示學科題、術科題（含 rubric、時間限制）、對話區塊；首頁在路線完成後顯示畢業考入口（`plan.graduationExamId`），還沒開放時寫原因。
3. **A1 設定改目標**：加頁面測試證明設定頁改目標後首頁的路線、每日份量跟著變。
4. **A13 匯出／匯入**：設定頁的匯出（下載 JSON）、匯入（選檔）給 Playwright 測得到的 `data-testid` 或可存取名稱，寫進 status 讓 S6 寫 e2e。
5. **A15**：顯示播放器的模型載入進度（S1 提供事件後）。
6. **詞的 `notes`**（S5 提過）：辭典原文很長，收在「出處」或「審稿備註」裡，不要直接攤開。
7. 不要改 `src/main.tsx` 的 `?e2e=1` 那段（S6 的 e2e 靠它拿答案）。

## S3 考試與進度

**擁有**：`src/quiz/`、`src/store/`、`src/routes-logic/`

1. **看一下 S6 合併 1 改的出題規則**（`src/quiz/builders.ts`、`testing.ts`、`generate.test.ts`，commit b4c3928）：錯誤選項只用學過的詞；沒有姿勢的詞不出題。有更好的寫法可以改，但規則要保留。
2. **畢業考／模擬題用真內容跑**：`src/content/exams/*.json` 的 generated 區塊有 `spot-error`、`produce`；加測試用真的 `src/content`（不是 fixtures）組每一份考試，確認題數、`shortfall` 合理。
3. **單元考 20 題**用真內容：姿勢補上後，單元 1 考試要出得滿 20 題，題型混合（加測試）。
4. **A11 對話模擬、速度階梯**的狀態機給 S2 用時缺什麼，照 S2 的回報補。
5. 每日複習的 `size`（contracts 已加）有測試覆蓋：路線 `dailyReviewSize` 10–20 題傳進來就出那麼多（內容夠時）。

## S4 動作編輯器

**擁有**：`tools/pose-editor/`

1. **A14**：`tools/pose-editor`：拉桿調右手（和輔助手）的位置、手指方向、手掌朝向、手形（每根手指彎曲），關鍵影格（t、經過點），雙視角預覽，匯出符合 `src/contracts/content.ts` `SignSchema` 的 `motion` JSON（可以直接貼進 `src/content/signs/*.json`）。
2. 預覽用 S1 對外提供的播放器 API（見 S1 第 2 點）；只 import `@/player` 和 `@/contracts`。
3. 讀入既有的詞（例：wo／ni／ta）再修改、再匯出；匯出時跑 zod 驗證。
4. 開法寫在 `tools/pose-editor/README.md`（例：`npx vite` 開 `/tools/pose-editor/index.html`）；加 Vitest 測試（匯出格式、讀入再匯出不變）。
5. 不能把辭典影片或教育部網站內容放進編輯器或轉成動作資料。

## S5 內容（拆成兩個 session）

S5 的產生程式在共用筆記 `S5-generator/`；**`gen.mjs` 會覆寫 `signs/`，加了姿勢之後不要再整批重產**。姿勢只能照辭典的文字說明（五要素）對照來做，不能從影片轉；做完仍是 `reviewed: false`。

### S5a：單元 1–6 的姿勢＋內容收尾

**擁有**：`src/content/signs/unit-01.json`～`unit-06.json`、`src/content/sentences/`、`src/content/lessons/`、`src/content/index.ts`、`src/content/TODO-sources.md`

1. **先做單元 1**（1-1 的「這」、1-2～1-4 全部），做完通知 S6 打開 C4 第 2 段。
2. 再做單元 2–6 每個詞的 `motion`（含輔助手軌、手肘、頭部、`coreStart`／`coreEnd` 給句子連播）。
3. 句子的 `nonManual`：問句、否定句、強調都標好（A6），讓播放器有東西播。
4. **C7**：姿勢加進來後如果首頁超過 300 KB gzip，在 `src/content/index.ts` 把姿勢改成延遲載入（介面不變）。
5. 11 課句子不足 2 句：找得到可靠出處再補；找不到就維持警告並寫在 `TODO-sources.md`。

### S5b：單元 7–11 的姿勢

**擁有**：`src/content/signs/unit-07.json`～`unit-11.json`

1. 單元 7–11 每個詞的 `motion`，規則同 S5a。
2. 有 `referent`／`spatial` 的詞（指人、方向）照 contracts 標好，方向題和左右找錯才出得到。
3. 不碰 `src/content/index.ts`、句子和課；要改請寫給 S5a。

## S6 整合（合併 2）

**擁有**：`tests/e2e/`、`tests/visual/`、合併衝突

1. 合併順序：S3 → S1 → S5a → S5b → S2 → S4，每合一個跑 `npm run verify`。
2. `package.json` 的 `validate-content` 改成 `--strict`（S0 要求）；`content-rules.ts` 的「每課 2–3 句」維持警告（S5 要求）。
3. 打開 C4 第 2 段（拿掉 `test.fixme`），C6 跟著過。
4. 補 e2e：A1 設定改目標、A11 速度階梯與對話、A12 一份畢業考、A13 匯出再匯入。
5. 收 S1 的表情截圖基準，C5 加表情比對。
6. 量 C7，`sessions/ACCEPTANCE.md` 改成最終版。
