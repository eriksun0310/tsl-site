# 驗收報告：合併 2（等 S4）

> S6 整合產出。日期：2026-12-21。分支：`main`（合併 1 之後再合 S3 → S1 → S5a → S5b → S2，見下方「合併紀錄」）。
> 狀態：**已過**＝有測試或檢查證明；**部分**＝做了一部分或只證明到某一層；**未做**＝還沒有。
> S4 姿勢編輯器還在做，合進來之後 A14 再驗一次，這份改成最終版。

## 總結

| 狀態 | 數量 | 項目 |
|---|---|---|
| 已過 | 25 | A1–A13、A15、A16、B2、B3、B4、C1–C7 |
| 部分 | 1 | B1 |
| 未做 | 1 | A14（S4 還沒合併） |

`npm run verify` 連跑 3 次全綠（第 2–4 次；第 1 次是 S6 自己放的臨時檔造成，見文末「verify」）：typecheck、eslint 0 錯誤、Vitest 264 個通過／19 個略過（15 個檔案）、`validate-content --strict` 通過（11 個警告，都是「每課 2–3 句」）、`vite build`、首頁大小檢查、Playwright 19 個通過／5 個略過（略過的 5 個都是只在 desktop 跑的測試在 mobile project 的那一份：C5 定格 3 個、C5 表情、降速回歸）。

**所有內容都還沒人審**：220 個詞、76 句、8 段對話全部 `reviewed: false`，畫面上顯示「未審」。姿勢是 S5a／S5b 照辭典的**文字**說明做的（沒看影片、沒轉影片），每個詞都要人對照辭典影片審過。已知不精確的詞列在 `sessions/S5.status.md`（S5b「已知不精確」）和 `src/content/TODO-sources.md` 第五節。

---

## A. 功能

| 格 | 狀態 | 證據／說明 |
|---|---|---|
| A1 首次進站選目標、設定可改 | 已過 | e2e `tests/e2e/wave2-features.spec.ts`「A1 設定改目標」（desktop＋mobile）：興趣入門 → 設定「換目標」→ 流利聊天，首頁目標、每日份量（10 分 10 題 → 15 分 15 題）、選單（多了速度階梯、對話練習）跟著變，重新整理還在。另有 `src/pages/wave2.test.tsx`。 |
| A2 首頁：今日複習、目前的課、單元地圖 | 已過 | `src/pages/pages.test.tsx`「首頁（A2）」；C4 檢查單元地圖 `data-status` 與「今天的複習 → 做完了」。 |
| A3 上課頁 8 區塊 | 已過 | `pages.test.tsx`「照 dev-plan 由上到下 8 個區塊」；C4 實際走完 1-1～1-4 上課頁。 |
| A4 3D 播放器跟原型一樣；我的視角三種鏡頭；三種速度 | 已過 | C5 `tests/visual/c5-player-shots.spec.ts`：我／你／他 × 兩視角 vs 原型基準圖差 < 2%（合併 1 量到 0.78%–0.87%），vs S1 新版基準 0.00%。鏡頭、速度在上課頁（`pages.test.tsx`）。 |
| A5 句子連播不回垂手 | 已過 | `src/player/player.test.ts`「句子連播（A5）」；220 個詞都有姿勢、`coreStart／coreEnd` 都有，句子題在 C4 第 2 段單元 1 考試、A11 速度階梯與對話實際播到。 |
| A6 表情：疑問、否定、強調 | 已過 | C5 表情 `tests/visual/c5-expressions.spec.ts`：是非問、wh 問、否定、強調、開心、難過、驚訝 7 種的臉部特寫 vs 基準圖 0.00%，且每種都跟中性不同（4.25%／4.37%／2.54%／1.18%／0.46%／0.56%／1.53%）。基準圖 `tests/visual/baseline/expression-*.png`（S6 看過：眉、眼、嘴、頭部都有變化）。內容：句子 `nonManual`（問句、否定、強調、開心、難過）、詞的 `motion.face`（S5b 的 wh／是非問／否定／強調／開心／難過／驚訝）。 |
| A7 7 種題型都能作答 | 已過 | 元件層：`pages.test.tsx`「7 種題型都能作答（A7）」。真內容：用 `src/content` 出全部課的小考、單元考與 8 份考試（各 2–3 個 seed），7 種題型都出得到（看手語 387、看中文選手語 354、方向 14、找錯 367、看句子 223、排順序 192、自己比 441 題）。e2e 照答案作答的考試（C4、A12）裡實際點過選擇題、排順序、自己比、術科、學科。 |
| A8 出題規則 | 已過 | 邏輯：`src/quiz/generate.test.ts`（課後 10 題 6／4、單元考 20 題、句子只用全學過的、易混淆詞、選項只用學過的詞）。真內容：`src/quiz/real-content.test.ts` 姿勢補齊後的分支全部啟用——單元 1–11 考試都出滿 20 題、≥ 4 種題型、≥ 10 個不同項目；5 份畢業考、3 份模擬題出滿、沒有 shortfall。e2e：C4 單元 1 考試 20 題。 |
| A9 找錯的錯誤版本由程式產生 | 已過 | `src/player/errors.ts` ＋ `player.test.ts`（左右對調、手指、位置，seed 可重現）；播放器依 `PlaybackItem.variant` 產生（`src/player/timeline.ts`）。 |
| A10 熟練度、錯題本、80% 解鎖、每日複習 | 已過 | `src/store/rules.test.ts`、`queries.test.ts`、`store.test.ts`；`src/quiz/daily-review-size.test.ts`（每日 10–20 題）；C4 小考過關解鎖 1-2、隔天每日複習做完。 |
| A11 流利聊天：速度階梯、對話模擬 | 已過 | e2e `wave2-features.spec.ts`「A11」（desktop＋mobile）：流利聊天路線匯入單元 0–2 過關的進度 → 速度階梯第一句「慢」答對 → 記下並往上到「正常速度」→ 離開練習 → 對話 `d-2-meet` 可開、`d-11-plan` 鎖住 → 整段比完「這段對話過了」並存進 IndexedDB。邏輯：`src/routes-logic/flow.test.ts`、`routes.test.ts`。 |
| A12 檢定與教手語：模擬題、畢業考 | 已過 | e2e `wave2-features.spec.ts`「A12」（desktop＋mobile）：丙級路線，畢業考鎖住時首頁寫「還差 N 課」；首頁模擬題考完過關；課都完成後首頁主要按鈕「去考畢業考」→ 說明頁（學科／術科區塊）→ 考完過關存檔。真內容出題：`real-content.test.ts`。 |
| A13 IndexedDB、重新整理還在、匯出入 | 已過 | e2e `wave2-features.spec.ts`「A13」（desktop＋mobile）：設定頁匯出下載 `tsl-progress.json` → 改目標 → 匯入壞檔有警告、進度不變 → 匯入剛才的檔回到原進度 → 重新整理還在。C4 也驗證重新整理後單元地圖、每日複習狀態都在。 |
| A14 姿勢編輯器 `tools/pose-editor` | 未做 | S4 還在做（從 S1 第 2 波開的分支），合併後再驗。S1 已提供預覽 API `MotionPreview`（`src/player/MotionPreview.tsx`，從 `@/player` 匯出）。 |
| A15 手機 390×844 | 已過 | C6：C4、A1、A11、A12、A13 全部在 mobile project（390×844、touch）通過；`lesson-1-1.png`（mobile）兩視角上下排。載入進度：播放器在每個視角上顯示「角色載入中… N%」（`player.test.ts`「載入有進度」）。播放不卡：S1 的 `src/player/tools/check-mobile.ts`（Pixel 7、CPU 降 4 倍、慢網路）53.9 fps（門檻 12）——要開 dev server、約 1–2 分鐘，沒放進 verify。 |
| A16 未審提示、頁尾辭典連結與 Rocketbox MIT | 已過 | `pages.test.tsx`「未審的詞有『未審』提示…」「頁尾有辭典連結和 Rocketbox MIT 授權（A16）」。 |

## B. 內容

| 格 | 狀態 | 證據／說明 |
|---|---|---|
| B1 單元 0–11 課 JSON、4–6 詞、2–3 句、單元考 | 部分 | 53 課都有、單元最後一課是單元考、`validate-content --strict` 通過。**11 課句子不到 2 句**（3-1、3-2 沒有；1-3、3-3、4-1、4-2、5-1、5-3、6-1、6-2、7-2 各 1 句）：辭典找不到詞都學過的例句，依規則不自己編詞序，等審稿的人提供可靠出處（`src/content/TODO-sources.md` 第三節）。這一條照 S5 的建議維持警告。 |
| B2 每個詞：姿勢、五要素、易混淆詞、source、reviewed | 已過（未審） | 220 個詞都有 `motion`（S5a 單元 1–6 共 126 個、S5b 單元 7–11 共 88 個、我／你／他沿用原型）、五要素、易混淆詞、`source`（辭典網址）、`reviewed: false`。`validate-content --strict` 通過（姿勢資料是 strict 的必要條件）。 |
| B3 句子：詞序、source、reviewed、詞都先學過 | 已過（未審） | 76 句，`validate-content`「每句的詞都先學過」通過。 |
| B4 每條路線的畢業考題組 | 已過 | `src/content/exams/grad-{hobby,chat,grade-c,grade-b,teach}.json`（另有 3 份模擬題）；`real-content.test.ts` 用真內容出題全部出滿；A12 e2e 考完丙級畢業考。 |

## C. 品質關卡

| 格 | 狀態 | 證據／說明 |
|---|---|---|
| C1 tsc、eslint 0 錯誤 | 已過 | `npm run verify` 的 typecheck、lint。 |
| C2 Vitest 單元測試 | 已過 | 15 個檔案 264 個通過、19 個略過（略過的是「姿勢還沒補齊」時才跑的分支）。出題、熟練度、錯題本、解鎖、路線邏輯、播放器、頁面都有。 |
| C3 內容檢查腳本 | 已過 | `npm run validate-content` 已改成 `--strict`（`package.json`）；通過，11 個警告都是「每課 2–3 句」（見 B1）。 |
| C4 Playwright 端到端 | 已過 | `tests/e2e/c4-first-lesson.spec.ts`：第 1 段（選目標 → 0-1 → 1-1 → 小考過 → 解鎖 1-2 → 重新整理 → 每日複習）、第 2 段（1-1～1-4 小考 → 單元 1 考試 20 題 → 1-5 完成）都通過，`test.fixme` 已拿掉。 |
| C5 Playwright 截圖比對 | 已過 | `tests/visual/c5-player-shots.spec.ts`（我／你／他 × 兩視角 vs 原型與 S1 新版基準，門檻 2%）、`tests/visual/c5-expressions.spec.ts`（7 種表情＋中性 vs 基準 0.00%，見 A6）。比對工具 `tests/visual/compare.ts`；差異圖、實際圖在 `test-results/visual-*/`。 |
| C6 手機尺寸跑 C4 | 已過 | 同 C4，mobile project（390×844）兩段都通過；A1、A11、A12、A13 的 e2e 也在 mobile 跑。 |
| C7 build 成功、首頁 < 300 KB gzip | 已過 | `npm run verify` 現在會 `npm run build` 再跑 `npm run size`（`scripts/check-size.ts`）：首頁 `index.html` 0.4 KB ＋ `index-*.js` 215.8 KB ＝ **216.2 KB gzip**（vite 自己用 1000 位元組算是 222.2 kB），而且首頁的檔案裡沒有 three.js。three.js 在 `engine-*.js`（164.3 kB gzip），上課頁第一次放播放器才載；角色 GLB 2 MB 在 `dist/avatar/`。220 個姿勢都在首頁 bundle 裡，還有約 80 KB 空間，所以**沒有改成延遲載入**。外部字型（Google Fonts）不算在內。 |

---

## 合併紀錄（合併 2）

| 順序 | 分支 | merge commit | verify |
|---|---|---|---|
| 1 | `claude/s3-quiz-w2-35e083`（3690e58） | 5fa25c5 | 紅（C4 不穩）→ 修好後綠，見下「C4 不穩」 |
| 2 | `claude/s1-player-w2-27b5c1`（df3c4fd） | 9a7bbf1 | 綠 |
| 3 | `claude/s5a-poses-5b51ad`（99efdeb） | 6d01f95 | 紅：`real-content.test.ts`「單元 7 姿勢還沒補齊時一題都出不了」——單元 7 的句子是用單元 1–6 已有姿勢的詞組的，出得了題；S5b 合進來後這個分支自動略過 |
| 4 | `claude/s5b-poses-b833e6`（7131abf） | b7bd651 | 綠（`sessions/S5.status.md` 衝突：S5a、S5b 各加一段，兩段都留） |
| 5 | `claude/s2-ui-w2-aa93e7`（766b207） | e013936 | 綠 |

## 合併後的修正與接線（S6 改的）

- **C4 不穩（根本原因）**：React Router 的 `BrowserRouter` 預設用 `startTransition` 換頁；上課頁的播放器每一格都發 `time` 事件、用一般優先 `setTime` 更新進度條，transition 一直被打斷重算。機器慢時按「去小考」後網址已經變了、畫面卻停在上課頁「步驟 2/3」——CPU 降速 6 倍時 90 秒都沒出來。改 `src/app/App.tsx` 用 `<BrowserRouter useTransitions={false}>` 後，降速 6 倍 0.6 秒、10 倍 1 秒就換好。回歸測試 `tests/e2e/navigation-under-load.spec.ts`（降速 6 倍、10 秒內要出現小考）。另外 C4 第 1 段在正常負載就要 26–29 秒，貼著 Playwright 預設每個測試 30 秒，改成整段 3 分鐘（每一步的等待仍是預設 5 秒）。沒有用 retry。
- **e2e port**：`playwright.config.ts` 在 47173 起的 200 個 port 裡找空的（127.0.0.1 和 ::1 都要能 listen——macOS 上別人只占其中一個時，listen 萬用位址仍會成功），起點依 pid 錯開，找到後寫回 `E2E_PORT` 讓 worker 用同一個。`E2E_PORT` 仍可手動指定。
- **載入進度重複**：播放器畫面上的「角色載入中… N%」和 S2 頁面上的進度條留播放器那份（每個播放器都有，包含考試題目和之後的姿勢編輯器），拿掉 `src/components/player.tsx` 的進度條，保留載入失敗提示；`wave2.test.tsx` 跟著改。頁面上也就不會多一個 progressbar。
- **速度階梯「離開練習」沒反應**（A11 e2e 抓到）：連結是同一個網址，元件沒重掛，一直停在練習畫面。`src/pages/FluentPages.tsx` 改成「練習中＝按開始時的那筆瀏覽紀錄」，按離開就回清單。
- **表情**：S5b 用到的開心／難過／驚訝，播放器已有預設通道，角色 GLB 也有對應的表情形狀（MouthSmile、MouthFrown、JawOpen、EyeWide…），詞的 `motion.face` 會被時間軸取樣。截圖確認有效果，`src/player` 不用補。
- `validate-content` 改 `--strict`；`verify` 加 `build` 和 `size`。

## verify

合併 2 的程式改完後（`67b98c0`，之後只改 `sessions/*.md`）在 `main` 連跑 `npm run verify`：

| 次 | 結果 | 內容 |
|---|---|---|
| 1 | 不算 | S6 跑的同時在 `src/quiz/` 放了一支臨時統計題型的測試，被這次的 Vitest 收進去而紅；刪掉後重跑，不是程式問題 |
| 2 | 綠 | Vitest 264／19 略過、validate-content --strict 11 警告、首頁 216.2 KB、Playwright 19 過／5 略過（2.2 分） |
| 3 | 綠 | 同上（1.9 分） |
| 4 | 綠 | 同上（1.9 分），在報告 commit 之後的 HEAD 上跑

