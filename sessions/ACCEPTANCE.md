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

---

# 第 3 波 3a（合併批次 1：S3、S2、S7、S8、S9）

2026-12-21，S6 直接在 `main` 合併，`--no-ff`，每合一個跑 `npm run verify`。

## 合併紀錄

| 順序 | 分支 | merge commit | verify |
|---|---|---|---|
| 1 | `claude/s3-quiz-w3-60de54`（603ff8d） | d9553e3 | e2e 紅 3 個：都是 `page.goto`／整段逾時（機器 load 15–17，好幾個 session 同時跑）。`playwright.config.ts` 改成 4 個 worker、每個測試預設 90 秒（c365b11）後綠 |
| 2 | `claude/s2-ui-w3-6ea838`（97b10bb） | a3a9437 | 綠 |
| 3 | `claude/s7-basics-0de326`（45cca30） | fb92e3b | 紅：`validate-content --strict`「75 個詞沒有姿勢資料」；a14 寫死 220 詞。修好（b9647d8、06856ca）後綠 |
| 4 | `claude/s8-knowledge-405496`（c1893e2） | 0f5debe | 紅：`real-content.test.ts` 模擬題份數寫死 3、單元考檢查沒排除知識單元。修好（81e8bd5）後綠 |
| 5 | `claude/s9-stage45-4305e3`（a731e67） | 1636401 | 綠（`a14-pose-editor.spec.ts` 衝突：S9 改成 `>= 220`，留 S6 從內容算的版本） |

## S6 改的接線

- **validate-content 嚴格模式和 `motion: null`**（`scripts/content-rules.ts`）：沒有動作的詞分兩種。
  - 出處是「待查」：查不到比法，本來就做不出動作 → 不算錯誤，列在警告裡、依課分組列出每個 id（現在 75 個：50-x 13 個、注音 37、字母 26 全部）。
  - **有出處卻沒有動作 → 嚴格模式算錯誤**。理由：有出處＝比法查得到，該做就要做；沒動作的詞不出題，放進課裡只會讓課變空。V 系列查得到條目但做不出動作的詞，**不要放進課**，列在 status（S9 也是這樣做）。
  - 測試 `src/contracts/content.test.ts` 兩個。
- **a14 e2e**：詞數從 `src/content/signs` 算（只算有動作的詞，編輯器下拉選單只列這些），不寫死。
- **real-content.test.ts**：畢業考＝每條路線一份（對到 `graduationExamId`），模擬題至少一份且都屬於某條路線，份數不寫死；單元考檢查排除 `track: knowledge`。
- **content-gate.tsx 的 `lessonNeed`**：知識課也載入文章每段 `exampleSentences`、`exampleSigns` 所在單元，以及示範句裡每個詞的單元（閘門一輪一輪補）。測試 `src/app/content-gate.test.ts`：路線選 hobby 時（不含單元 7、8），語法文章的示範句也在需求裡、載得到。
- **e2e 穩定度**：`playwright.config.ts` 預設 4 個 worker（`E2E_WORKERS` 可改）、每個測試 90 秒。
- **e2e helper**：大字選項把「ㄇㄠ（貓）」拆兩行，比對前去掉空白；`name-handshape` 的選項是動畫，不比文字。

## 路線排法（`src/content/routes.json`）

單元順序＝解鎖順序。原則：

1. **單元 0、1 一定在最前面**（C4：0-1 → 1-1 → 解鎖 1-2 不變；第一次上課就比得出「我、你、他」）。
2. **六十基本手勢 50 排在單元 1 之後**：先有一次「比得出來」的成就感，再學手形；手形是後面所有詞的組成。
3. **知識單元排在它引用的內容之後**：語法文章的示範句要先學過（`src/routes-logic/real-routes.test.ts` 會檢查）；文化、歷史這類文章依課綱階段排在對應階段的主線後面。
4. **路線裡每一課都要出得了題**（同一個測試會檢查）：一課 0 題就考不過，後面的課和畢業考永遠打不開。

| 路線 | 單元（照順序） | 單元數 |
|---|---|---:|
| hobby 興趣入門 | 0, 1, **50**, 2–6 | 8 |
| chat 流利聊天 | 0, 1, **50**, 2–11, 12–19（第 4 階段） | 21 |
| grade-c 丙級 | 0, 1, **50**, 2, **60**, 3–6, **62**, 7–11, **61, 63**, 12–19, **64**, 20–28, **65**, 29 | 37 |
| grade-b 乙級、teach 教手語 | 0, 1, **50**, 2, **60**, 3–6, **62**, 7–9, **66**, 10, 11, **61, 63, 67**, 12–16, **68**, 17–19, **64**, 20–23, **69**, 24–28, **65**, 29 | 41 |

- 60 聾文化與禮節（第 1 階段）：排在單元 2「問候和社交用語」之後，學完打招呼就學怎麼引起聾人注意、禮節。
- 62 台灣手語的歷史（第 2 階段）：第 1 階段（0–6）學完。
- 66 語法一：示範句用到單元 1–9，排在 9 後面。67 語法二：用到 3–11，排在 11 後面。68 語法三（A-IV-1～5）：排在講這些語法的 12–16 後面。69 語法四（A-V-1～4）：排在 20–23 後面。
- 61 社群資源、63 聽障與科技（第 3 階段）：排在 11 後面。64 翻譯員倫理（第 4 階段）：19 後面。65 法令與權益：28「法律常識」後面。
- **先不排進路線的單元**（內容在、路線沒有；補好之後照上面原則插進去）：
  - **51 注音、52 英文字母**：63 個手勢全部 `motion: null`（中正沒有文字說明、出處待查）。單元考出 0 題、考不過，排進去會卡住後面的課和畢業考。建議補動作後排在 50 後面。
  - **53 數字**：和單元 3「數字和數量」重複教 0–10、百、千、萬（詞 id 不同），而且**動作不一樣**：同一個辭典條目（例：一 `word/1521`、十 `word/2187`）兩邊各做一套；「五」單元 3 引用 `word/808`（手形「男」），53 引用 `word/809`（五指張開）。學的人會看到兩種「五」。要先審哪個對，再決定合併到單元 3 或保留 53。

## 新 e2e（`tests/e2e/wave3-features.spec.ts`，desktop＋mobile）

| 測試 | 結果 |
|---|---|
| 基礎手勢：興趣入門匯入 0、1 單元過關 → 首頁打開「基礎手勢」區 50-1 可上 → 上課頁是手形表（一格一個手勢，點一格 `aria-pressed`）→ 上完 → 小考有手形題、考過 → 50-2 解鎖 | 過 |
| 指拼：路線裡第一個「每個字母都有動作」的指拼課，換 seed 直到考卷有指拼題、答完 | **略過**（條件啟用）：注音、字母全部沒有動作，不在路線；補上後自動跑 |
| 知識課：丙級匯入 60 之前的課 → 60-1 可上 → 文章頁（小節、出處）→ 主要按鈕「做題」→ 3 題學科全對、過關 → 60-2 解鎖 | 過 |
| 知識課示範句：乙級語法文章的示範句（在別的單元）有播放鈕 | 過 |

指拼的畫面（進度「拼了 N / M 個字」、大字選項）由 S2 的 `src/pages/wave3.test.tsx` 用範例內容測過；出題規則由 S3 的測試涵蓋。**真內容的指拼要等注音／字母有動作**。

## C7 首頁大小

`npm run size`：首頁 `index.html` 0.4 KB ＋ `index-*.js` 192.1 KB ＝ **192.5 KB gzip**（門檻 300 KB；WAVE3 的警戒線 250 KB）。合併 2 是 216.4 KB，第 3 波改成詞句依單元載入後首頁變小，目錄（lessons）隨課數變大。批次 2（V1–V5，已併入原批次 3）會加約 1,071 個詞、約 200 課，合併 3b 要再量。

## 覆蓋率（`npm run coverage`，`sessions/COVERAGE.md`）

| 範圍 | 全部 | 網站有 | 覆蓋率 |
|---|---:|---:|---:|
| 教育部常用詞（不同詞形） | 5788 | 198 | 3.4% |
| 基礎手勢（六十基本手勢＋注音＋字母＋數字） | 137 | 137 | 100.0%（**有動作的只有 62 個**） |
| 課綱學習內容條目 | 74 | 70 | 94.6% |
| 知識課文章 | — | 35 | — |

網站共 44 單元、161 課、518 詞（一般詞 381）、95 句、35 篇知識文章。

中正辭典（`docs/research/ccu-coverage.md`）：5788 個常用詞裡 1268 個（21.9%）有文字說明，扣掉網站已有的，**還能做的新詞約 1071 個**；辭典例句裡「每個詞都做得出來」的只有 **12 句**。

## verify

最後的程式 commit `93bb759`（之後只改 `sessions/*.md`、收研究資料）在 `main` 連跑兩次 `npm run verify`，結果見下表。

| 次 | 結果 | 內容 |
|---|---|---|
| 1 | 綠（2.6 分） | typecheck、eslint 0 錯誤；Vitest 25 個檔案 456 過／43 略過；validate-content --strict 通過（41 個警告：句數不足的課、出處待查 75 個詞）；build；首頁 192.5 KB gzip；Playwright 26 過／8 略過（1.9 分） |
| 2 | 綠（2.7 分） | 同上（Playwright 2.0 分） |

Playwright 略過的 8 個：只在 desktop 跑的 6 個在 mobile 的那一份（C5 定格 3、C5 表情、降速回歸、A14），加上指拼 e2e 在兩個 project 各 1（等注音、字母有動作）。Vitest 略過的 43 個是 `real-content.test.ts` 依姿勢條件 `skipIf` 的分支。
