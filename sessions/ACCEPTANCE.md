# 驗收報告：最終版（合併 2，含 S4）

> S6 整合產出。日期：2026-12-21。分支：`main`（合併 1 之後再合 S3 → S1 → S5a → S5b → S2 → S4，見下方「合併紀錄」）。
> 狀態：**已過**＝有測試或檢查證明；**部分**＝做了一部分或只證明到某一層；**未做**＝還沒有。

## 給你的白話摘要

**怎麼開**
- 網站：在專案資料夾跑 `npm run dev`，打開 http://localhost:5173 。第一次進站先選目標（5 條路線），之後從單元 0 一路上課、考試。
- 姿勢編輯器：`npm run editor`（會自動開 `/tools/pose-editor/index.html`）。下拉選單可以讀入 220 個詞的任何一個，用拉桿改手的位置、方向、手形，雙視角預覽，驗證通過才能匯出 JSON，貼回 `src/content/signs/*.json`。用法見 `tools/pose-editor/README.md`。
- 全部檢查：`npm run verify`（型別、lint、單元測試、內容檢查、build、首頁大小、Playwright），約 3–4 分鐘。

**已經完成**
- 驗收清單 27 格裡 26 格已過，只有 B1 是「部分」（見下面）。
- 5 條路線都能從頭走到畢業考；12 個單元 53 課、220 個詞全部有 3D 動作、77 個句子、8 段對話、5 份畢業考＋3 份模擬題。
- 7 種題型、錯題本、每日複習、解鎖、速度階梯、對話模擬、匯出／匯入進度、手機版都有自動測試。

**需要你（或聾人老師）處理的事**
1. **審稿（最重要）**：220 個詞、77 個句子、8 段對話全部是 `reviewed: false`，畫面上標「未審」。手語比法是照台灣手語線上辭典的**文字說明**做的，沒有看影片，所以每個詞都要對照辭典影片看過，對了就把 `reviewed` 改成 `true`；不對就用姿勢編輯器改。審稿清單在 `src/content/TODO-sources.md` 第三、五節。
2. **還不能確定的比法**（辭典文字太簡略或有矛盾，先做成示意）：
   - 「飽」（辭典缺方向，做成往上）、「討厭」「想」（只寫了位置沒寫方向）、「英國」「咖啡」（合成詞，後半只是示意）
   - 「錯」（交叉手指只能做成併攏再彈開）、「日本」「出」「報紙」（兩手手臂交疊）
   - 「後面」（拍背後，我的視角看不到手）、「放」（辭典兩手朝向互相矛盾）
   - 合成詞的銜接處：「家人」「同學」「明年」「天氣」「上課」「電腦」；兩手接觸點是估的：「年」「一週」「去年」「時間」「幾時」「書」「寫」「椅子」「結婚」
   - 辭典沒寫手心方向的詞有 163 個，方向是推測的
   - 句子的表情範圍（問句、否定、強調、開心、難過）是本站依句型預設的，辭典沒寫
3. **補句子（B1）**：還有 8 課句子不到 2 句（3-1、3-2 沒有句子；1-3、3-3、4-1、5-1、5-3、6-2 各 1 句）。辭典裡找不到「詞都已經學過」的例句，規則是不能自己編詞序，所以要有可靠出處（聾人老師、課程手冊）才能補。
4. 不需要你處理、但要知道的：網站目前只能在本機開（沒有部署）；所有 commit 都在本機 `main`，沒有 push。

## 總結

| 狀態 | 數量 | 項目 |
|---|---|---|
| 已過 | 26 | A1–A16、B2、B3、B4、C1–C7 |
| 部分 | 1 | B1（8 課句子不足 2 句，需人工補句） |
| 未做 | 0 | |

`npm run verify` 連跑 3 次全綠（見文末「verify」）。

**所有內容都還沒人審**：B2、B3「已過」的意思是資料齊全、格式和規則檢查都過，不代表比法正確（GOAL：比法和詞序要由你或聾人老師看過）。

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
| A14 姿勢編輯器 `tools/pose-editor` | 已過 | e2e `tests/e2e/a14-pose-editor.spec.ts`（desktop）：開編輯器 → 下拉選單有 220 個詞（全部）→ 讀入單元 5「明天」→ 選本體開始那一格 → 拉「左右」拉桿（−0.17 → −0.11）→ 對方視角、我的視角兩個畫布都重畫 → 「驗證通過」→ 匯出的 motion JSON 在 Node 用 `SignMotionSchema`＋`checkMotionTiming` 再驗一次也過，而且位置真的改了。S6 看過截圖（`test-results/e2e-a14-*/editor-mingtian.png`）。另有 S4 的 Vitest `tools/pose-editor/model.test.ts` 22 個（匯出格式、全部詞讀入再匯出不變、角度換算、影格操作），已加進根目錄 Vitest。拉桿涵蓋位置、手指方向、手掌翻轉、手形（每根手指）、手肘、輔助手、關鍵影格、頭部與表情。開法 `npm run editor`。 |
| A15 手機 390×844 | 已過 | C6：C4、A1、A11、A12、A13 全部在 mobile project（390×844、touch）通過；`lesson-1-1.png`（mobile）兩視角上下排。載入進度：播放器在每個視角上顯示「角色載入中… N%」（`player.test.ts`「載入有進度」）。播放不卡：S1 的 `src/player/tools/check-mobile.ts`（Pixel 7、CPU 降 4 倍、慢網路）53.9 fps（門檻 12）——要開 dev server、約 1–2 分鐘，沒放進 verify。 |
| A16 未審提示、頁尾辭典連結與 Rocketbox MIT | 已過 | `pages.test.tsx`「未審的詞有『未審』提示…」「頁尾有辭典連結和 Rocketbox MIT 授權（A16）」。 |

## B. 內容

| 格 | 狀態 | 證據／說明 |
|---|---|---|
| B1 單元 0–11 課 JSON、4–6 詞、2–3 句、單元考 | 部分，需人工補句 | 53 課都有、每課 4–6 個新詞、單元最後一課是單元考、`validate-content --strict` 通過。原本 11 課句子不到 2 句，S6 補好 3 課（只用辭典例句、詞序沒改，靠同單元的詞在課之間對調，兩課新詞數都不變）：**7-2**「說」↔「問」對調，加辭典例句「請再說一次」；**4-2**「我倆」↔「家人」對調，「我倆是好朋友，從小一起長大」從 4-4 移來；**6-1**「睡」↔「床」對調，「他睡著了」從 6-4 移來。**還有 8 課不足**（3-1、3-2 沒有；1-3、3-3、4-1、5-1、5-3、6-2 各 1 句），補不起來的原因：S5 抓過的 318 句辭典例句裡，詞全是本站詞的 78 句已用掉 69 句，剩 9 句最早要到 7-3 以後才學得完；同單元只差 1 個詞、可以借的句子只有上面兩組，借完後 4-4、6-4 只剩 2 句不能再借；合併相鄰短課會變成 10–12 個新詞，超過 4–6 個；把別課的舊句挪過來只是湊數（句子裡沒有那課的新詞），沒做。細節在 `src/content/TODO-sources.md` 第三節第 8 點。「每課 2–3 句」照 S5 的建議在 `--strict` 仍是警告。 |
| B2 每個詞：姿勢、五要素、易混淆詞、source、reviewed | 已過（未審） | 220 個詞都有 `motion`（S5a 單元 1–6 共 126 個、S5b 單元 7–11 共 88 個、我／你／他沿用原型）、五要素、易混淆詞、`source`（辭典網址）、`reviewed: false`。`validate-content --strict` 通過（姿勢資料是 strict 的必要條件）。 |
| B3 句子：詞序、source、reviewed、詞都先學過 | 已過（未審） | 77 句，`validate-content`「每句的詞都先學過」通過。 |
| B4 每條路線的畢業考題組 | 已過 | `src/content/exams/grad-{hobby,chat,grade-c,grade-b,teach}.json`（另有 3 份模擬題）；`real-content.test.ts` 用真內容出題全部出滿；A12 e2e 考完丙級畢業考。 |

## C. 品質關卡

| 格 | 狀態 | 證據／說明 |
|---|---|---|
| C1 tsc、eslint 0 錯誤 | 已過 | `npm run verify` 的 typecheck、lint。 |
| C2 Vitest 單元測試 | 已過 | 16 個檔案 286 個通過、19 個略過（略過的是「姿勢還沒補齊」時才跑的分支）。出題、熟練度、錯題本、解鎖、路線邏輯、播放器、頁面、姿勢編輯器都有。 |
| C3 內容檢查腳本 | 已過 | `npm run validate-content` 已改成 `--strict`（`package.json`）；通過，8 個警告都是「每課 2–3 句」（見 B1）。 |
| C4 Playwright 端到端 | 已過 | `tests/e2e/c4-first-lesson.spec.ts`：第 1 段（選目標 → 0-1 → 1-1 → 小考過 → 解鎖 1-2 → 重新整理 → 每日複習）、第 2 段（1-1～1-4 小考 → 單元 1 考試 20 題 → 1-5 完成）都通過，`test.fixme` 已拿掉。 |
| C5 Playwright 截圖比對 | 已過 | `tests/visual/c5-player-shots.spec.ts`（我／你／他 × 兩視角 vs 原型與 S1 新版基準，門檻 2%）、`tests/visual/c5-expressions.spec.ts`（7 種表情＋中性 vs 基準 0.00%，見 A6）。比對工具 `tests/visual/compare.ts`；差異圖、實際圖在 `test-results/visual-*/`。 |
| C6 手機尺寸跑 C4 | 已過 | 同 C4，mobile project（390×844）兩段都通過；A1、A11、A12、A13 的 e2e 也在 mobile 跑。 |
| C7 build 成功、首頁 < 300 KB gzip | 已過 | `npm run verify` 現在會 `npm run build` 再跑 `npm run size`（`scripts/check-size.ts`）：首頁 `index.html` 0.4 KB ＋ `index-*.js` ＝ **216.4 KB gzip**（vite 自己用 1000 位元組算是 222.2 kB），而且首頁的檔案裡沒有 three.js。three.js 在 `engine-*.js`（164.3 kB gzip），上課頁第一次放播放器才載；角色 GLB 2 MB 在 `dist/avatar/`。220 個姿勢都在首頁 bundle 裡，還有約 80 KB 空間，所以**沒有改成延遲載入**。外部字型（Google Fonts）不算在內。 |

---

## 合併紀錄（合併 2）

| 順序 | 分支 | merge commit | verify |
|---|---|---|---|
| 1 | `claude/s3-quiz-w2-35e083`（3690e58） | 5fa25c5 | 紅（C4 不穩）→ 修好後綠，見下「C4 不穩」 |
| 2 | `claude/s1-player-w2-27b5c1`（df3c4fd） | 9a7bbf1 | 綠 |
| 3 | `claude/s5a-poses-5b51ad`（99efdeb） | 6d01f95 | 紅：`real-content.test.ts`「單元 7 姿勢還沒補齊時一題都出不了」——單元 7 的句子是用單元 1–6 已有姿勢的詞組的，出得了題；S5b 合進來後這個分支自動略過 |
| 4 | `claude/s5b-poses-b833e6`（7131abf） | b7bd651 | 綠（`sessions/S5.status.md` 衝突：S5a、S5b 各加一段，兩段都留） |
| 5 | `claude/s2-ui-w2-aa93e7`（766b207） | e013936 | 綠 |
| 6 | `claude/s4-pose-editor-cf77c9`（4357495） | 050f661 | 綠（沒有衝突；照 S4 的要求在根目錄 `vitest.config.ts` 加 `tools/**/*.test.ts`、`package.json` 加 `editor`） |

## 合併後的修正與接線（S6 改的）

- **C4 不穩（根本原因）**：React Router 的 `BrowserRouter` 預設用 `startTransition` 換頁；上課頁的播放器每一格都發 `time` 事件、用一般優先 `setTime` 更新進度條，transition 一直被打斷重算。機器慢時按「去小考」後網址已經變了、畫面卻停在上課頁「步驟 2/3」——CPU 降速 6 倍時 90 秒都沒出來。改 `src/app/App.tsx` 用 `<BrowserRouter useTransitions={false}>` 後，降速 6 倍 0.6 秒、10 倍 1 秒就換好。回歸測試 `tests/e2e/navigation-under-load.spec.ts`（降速 6 倍、10 秒內要出現小考）。另外 C4 第 1 段在正常負載就要 26–29 秒，貼著 Playwright 預設每個測試 30 秒，改成整段 3 分鐘（每一步的等待仍是預設 5 秒）。沒有用 retry。
- **e2e port**：`playwright.config.ts` 在 47173 起的 200 個 port 裡找空的（127.0.0.1 和 ::1 都要能 listen——macOS 上別人只占其中一個時，listen 萬用位址仍會成功），起點依 pid 錯開，找到後寫回 `E2E_PORT` 讓 worker 用同一個。`E2E_PORT` 仍可手動指定。
- **載入進度重複**：播放器畫面上的「角色載入中… N%」和 S2 頁面上的進度條留播放器那份（每個播放器都有，包含考試題目和之後的姿勢編輯器），拿掉 `src/components/player.tsx` 的進度條，保留載入失敗提示；`wave2.test.tsx` 跟著改。頁面上也就不會多一個 progressbar。
- **速度階梯「離開練習」沒反應**（A11 e2e 抓到）：連結是同一個網址，元件沒重掛，一直停在練習畫面。`src/pages/FluentPages.tsx` 改成「練習中＝按開始時的那筆瀏覽紀錄」，按離開就回清單。
- **表情**：S5b 用到的開心／難過／驚訝，播放器已有預設通道，角色 GLB 也有對應的表情形狀（MouthSmile、MouthFrown、JawOpen、EyeWide…），詞的 `motion.face` 會被時間軸取樣。截圖確認有效果，`src/player` 不用補。
- `validate-content` 改 `--strict`；`verify` 加 `build` 和 `size`。
- **S4**：編輯器 import `@/design/tokens` 是允許的（只取顏色、字級、間距）；`tools/pose-editor/shots/*.png` 是 S4 自己看的截圖（約 900 KB），留在 repo 當 A14 的畫面紀錄。編輯器是另一個 HTML 入口，不進首頁 bundle（C7 檢查照樣過）。
- **B1**：見 B 區。改了 `src/content/lessons/{4-2,4-4,6-1,6-4,7-2,7-3}.json`、`signs/unit-0{4,6,7}.json` 六個詞的 `lesson`、`sentences/unit-0{4,6,7}.json`（新增 `s-7-2-2`，`s-4-4-3`、`s-6-4-1` 換課但 id 不改，畢業考有引用 `s-4-4-3`）、`TODO-sources.md`。標題跟著改：7-3「問、剛剛、事情」、4-4「同學、他倆、結婚」、6-4「洗澡、床、開始」。

## verify

最後的程式 commit `fdcdd53`（之後只改 `sessions/*.md`）在 `main` 連跑 `npm run verify`：

| 次 | 結果 | 內容 |
|---|---|---|
| 1 | 綠 | typecheck、eslint 0 錯誤；Vitest 16 個檔案 286 過／19 略過；validate-content --strict 8 個警告；build；首頁 216.4 KB gzip；Playwright 20 過／6 略過（1.9 分） |
| 2 | 綠 | 同上（1.6 分） |
| 3 | 綠 | 同上（1.6 分） |

Playwright 略過的 6 個都是只在 desktop 跑的測試在 mobile project 的那一份：C5 定格 3 個、C5 表情、降速回歸、A14 編輯器。

（合併 2 前半、還沒合 S4 時也連跑過 3 次全綠，第 1 次被 S6 放的臨時測試檔干擾不算。）
