# 驗收報告（初版，合併 1 之後）

> S6 整合產出。日期：2026-12-21。分支：`main`（已合 S3 → S1 → S5 → S2，見下方「合併紀錄」）。
> 狀態：**已過**＝有測試或檢查證明；**部分**＝做了一部分或只證明到某一層；**未做**＝還沒有。
> 合併 2 會再跑一次全部，把這份改成最終版。

## 總結

| 狀態 | 數量 | 項目 |
|---|---|---|
| 已過 | 15 | A2、A3、A4、A5、A7、A9、A10、A16、B3、B4、C1、C2、C3、C5、C7 |
| 部分 | 11 | A1、A6、A8、A12、A13、A15、B1、B2、C4、C6、A11 |
| 未做 | 1 | A14 |

`npm run verify` 全綠：typecheck、eslint 0 錯誤、Vitest 146 個（11 個檔案）、validate-content 通過（非 strict）、Playwright 7 個通過／5 個略過（3 個是 C5 在 mobile project 不比、2 個是 C4 第 2 段的 `test.fixme`）。

**合併 1 完成條件**（從首頁上完第 1 課、考完小考、重新整理進度還在）：**已過**。證據：`tests/e2e/c4-first-lesson.spec.ts`「C4 第 1 段」，desktop 與 mobile 都通過；上課頁真的載入 3D 角色（`data-status=ready`、兩個視角都有 canvas），截圖在 `test-results/e2e-c4-first-lesson-*/lesson-1-1.png`（跑測試時產生）。

最大的缺口是 **B2 的姿勢資料**：220 個詞只有我／你／他有 `motion`。出題器不出沒有姿勢的詞（S6 合併 1 的規則），所以 1-2 起的小考出不了題，C4 只走得到 1-1 小考與每日複習。這是第 2 波 S5 的工作（見 `sessions/WAVE2.md`）。

---

## A. 功能

| 格 | 狀態 | 證據／說明 |
|---|---|---|
| A1 首次進站選目標、設定可改 | 部分 | 選目標：`tests/smoke/smoke.spec.ts`、`tests/e2e/c4-first-lesson.spec.ts`（選「興趣入門」後存進 IndexedDB）。設定頁有改目標（S2 `SettingsPage`），但沒有測試證明改完路線跟著變。 |
| A2 首頁：今日複習、目前的課、單元地圖 | 已過 | `src/pages/pages.test.tsx`「首頁（A2）」；C4 檢查單元地圖 `data-status`（0-1、1-1 completed，1-2 available）與「今天的複習 → 做完了」。 |
| A3 上課頁 8 區塊 | 已過 | `pages.test.tsx`「照 dev-plan 由上到下 8 個區塊」；C4 實際走完 1-1 上課頁。 |
| A4 3D 播放器跟原型一樣；我的視角三種鏡頭；三種速度 | 已過 | C5 `tests/visual/c5-player-shots.spec.ts`：我／你／他 × 兩視角 vs 原型基準圖差 0.78%–0.87%（門檻 2%），vs S1 新版基準 0.00%。鏡頭、速度控制在上課頁（`pages.test.tsx` 8 區塊）。S1 另外量過眼睛／俯視／左手慣用 < 0.7%（`sessions/S1.status.md`）。 |
| A5 句子連播不回垂手 | 已過（播放器層） | `src/player/player.test.ts`「句子連播（A5）」。目前沒有多詞句子的姿勢資料，畫面上還看不到；第 2 波姿勢補上後由 C4 第 2 段（看句子題）實際播到。 |
| A6 表情：疑問、否定、強調 | 部分 | 播放器有 6 種表情通道與頭部動作（`src/player/expressions.ts`、`player.test.ts`）。內容只有 11 句寫了 `nonManual`；沒有畫面截圖證明三種表情。 |
| A7 7 種題型都能作答 | 已過（元件層） | `pages.test.tsx`「7 種題型都能作答（A7）」。實際考試裡目前只出得到看手語、看中文選手語、方向、自己比（受姿勢資料限制）。 |
| A8 出題規則 | 部分 | 邏輯：`src/quiz/generate.test.ts`（課後 10 題 6／4、單元考 20 題、句子只用全學過的、易混淆詞、選項只用學過的詞、沒有姿勢不出題）。實際內容：1-2 起出不滿（姿勢資料），畫面會顯示 `quiz.shortfall`。 |
| A9 找錯的錯誤版本由程式產生 | 已過 | `src/player/errors.ts` ＋ `player.test.ts`（左右對調、手指、位置，seed 可重現）；播放器收到 `PlaybackItem.variant` 自己產生錯誤版本（`src/player/timeline.ts` `compileItem`）。 |
| A10 熟練度、錯題本、80% 解鎖、每日複習 | 已過 | `src/store/rules.test.ts`、`queries.test.ts`、`store.test.ts`（1／3／7 天、連對 3 次）；C4 實際走小考過關解鎖 1-2、隔天每日複習做完。 |
| A11 流利聊天：速度階梯、對話模擬 | 部分 | 邏輯：`src/routes-logic/routes.test.ts`（速度階梯、對話狀態機）；內容：`src/content/dialogues/dialogues.json` 8 段。畫面 `/dialogue`、`/speed-ladder` 還是「還在做」頁。 |
| A12 檢定與教手語：模擬題、畢業考 | 部分 | 內容：`src/content/exams/` 5 份畢業考＋3 份模擬題；出題：`generate.test.ts`（generated／written／practical／dialogue 區塊）；畫面 `ExamPage` 共用 QuizRunner。沒有 e2e；generated 區塊受姿勢資料限制。 |
| A13 IndexedDB、重新整理還在、匯出入 | 部分 | 重新整理：C4（reload 後單元地圖、每日複習狀態都在）。匯出入：`store.test.ts`「匯出再匯入」「匯入錯的檔」；設定頁有按鈕，但沒有 e2e 驗證下載／上傳檔案。 |
| A14 姿勢編輯器 `tools/pose-editor` | 未做 | 資料夾是空的（S4 第 2 波）。 |
| A15 手機 390×844 | 部分 | C6：C4 在 mobile project 通過；截圖 `lesson-1-1.png`（mobile）兩視角上下排。模型載入進度、播放不卡由 S1 量過（`S1.status.md`：載入 1.7 秒、48 fps 軟體繪圖），還沒有自動化測試。 |
| A16 未審提示、頁尾辭典連結與 Rocketbox MIT | 已過 | `pages.test.tsx`「未審的詞有『未審』提示…」「頁尾有辭典連結和 Rocketbox MIT 授權（A16）」。 |

## B. 內容

| 格 | 狀態 | 證據／說明 |
|---|---|---|
| B1 單元 0–11 課 JSON、4–6 詞、2–3 句、單元考 | 部分 | 53 課都有、單元最後一課是單元考、`npm run validate-content` 通過。11 課句子不到 2 句（辭典找不到全學過的例句，S5 不自己編詞序）；1-1、1-2 等課新詞 3–4 個（警告）。 |
| B2 每個詞：姿勢、五要素、易混淆詞、source、reviewed | 部分 | 220 詞都有五要素、易混淆詞、source（辭典網址）、`reviewed: false`；**姿勢只有 3 個**（wo、ni、ta）。`validate-content --strict` 會因此失敗。 |
| B3 句子：詞序、source、reviewed、詞都先學過 | 已過 | 76 句，`validate-content`「每句的詞都先學過」通過。 |
| B4 每條路線的畢業考題組 | 已過（內容） | `src/content/exams/grad-{hobby,chat,grade-c,grade-b,teach}.json`。能不能實際考完要等姿勢資料（A12）。 |

## C. 品質關卡

| 格 | 狀態 | 證據／說明 |
|---|---|---|
| C1 tsc、eslint 0 錯誤 | 已過 | `npm run verify` 的 typecheck、lint。 |
| C2 Vitest 單元測試 | 已過 | 146 個：quiz（39）、store、routes-logic、player（23）、pages（12）、contracts／app。 |
| C3 內容檢查腳本 | 已過（非 strict） | `scripts/validate-content.ts` 通過，有警告（句子不足、217 詞沒有姿勢）。合併 2 改成 `--strict`。 |
| C4 Playwright 端到端 | 部分 | `tests/e2e/c4-first-lesson.spec.ts`：第 1 段（選目標 → 0-1 → 1-1 → 小考過 → 解鎖 1-2 → 重新整理 → 每日複習）通過；第 2 段（1-2～1-4 → 單元 1 考試）`test.fixme`，原因：1-2 起沒有姿勢資料。 |
| C5 Playwright 截圖比對 | 已過 | `tests/visual/c5-player-shots.spec.ts`，基準圖 `tests/visual/baseline/`，差異 0.78%–0.87% < 2%。差異圖、實際圖在 `test-results/visual-*/`。 |
| C6 手機尺寸跑 C4 | 部分 | 同 C4：mobile project 第 1 段通過，第 2 段 fixme。 |
| C7 build 成功、首頁 < 300 KB gzip | 已過 | `npm run build`：`index-*.js` 186.9 KB gzip（含內容 JSON）、`index.html` 0.4 KB；three.js 在 `engine-*.js` 164.3 KB gzip，上課頁第一次放播放器才載。第 2 波加姿勢後要再量（S5 提過要延遲載入）。 |

---

## 合併紀錄（合併 1）

| 順序 | 分支 | merge commit | verify |
|---|---|---|---|
| 1 | `claude/s3-quiz-2c7a9d`（0f8000e） | 7ec7317 | 綠（之後把 Playwright 改成獨立 port：e271915、e4b819c） |
| 2 | `claude/s1-player-66f098`（e1144f3） | 61c4512 | 綠（第一次紅是 5199 port 被別的專案占用，不是程式問題） |
| 3 | `claude/s5-content-ecdd84`（8b8f930） | 1f6dd2f | 綠 |
| 4 | `claude/s2-ui-151244`（7da5737） | ef9adaa | 紅 → a2e1455 修好（S2 小考測試原本靠 stub 的畫面文字找答案） |

沒有檔案衝突（各 session 只寫自己的資料夾）。

## 合併後的接線（S6 改的）

- `src/contracts/progress.ts`：錯題本到期註解改成「台灣時間 N 天後的午夜」（S3 要求）。
- `src/contracts/quiz.ts`：`daily-review` 加 `size?`；`src/quiz/generate.ts` 用它；`ReviewPage` 傳路線的 `dailyReviewSize`（S3 要求）。
- `src/quiz/builders.ts`：錯誤選項只用學過的詞；沒有姿勢的詞與含這種詞的句子不出題；看中文選手語的動畫選項要有姿勢（S2、S5 要求）。測試資料 `src/quiz/testing.ts` 借「我」的動作當假姿勢。
- `src/pages/QuizPages.tsx`：`quiz.shortfall` 有值時題目上方顯示原因（S3 要求）。
- `src/pages/pages.test.tsx`：小考測試改成照真的出題器作答。
- `src/main.tsx`：開發伺服器 `?e2e=1` 記下考卷給 Playwright（正式 build 不含）。
- `playwright.config.ts`：獨立 port 47173（可用 `E2E_PORT` 改）、不重用既有伺服器（S1 回報）。
- 已經做好、不用改的：`recordAnswer`／`recordQuizAttempt`（S2 已接）、等 hydrate（S0 的 `GoalGuard`）、排順序回饋是中文（S3 `grade.ts` 已用詞卡中文）、播放器 `className` 放最外層與單題播完發 `ended`（S1 已做）、錯誤版本由播放器依 `PlaybackItem.variant` 用 `createErrorVariant` 產生（S1 `compileItem`）。
