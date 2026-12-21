# 第 3 波分工：從「12 單元 220 詞」到「學完台灣手語的全部範圍」

> S0b 在 2026-12-21 寫的（main `358cbdb` 之後）。依據：`docs/research/GAP.md`、`curriculum-and-exams.md` 的「學習範圍總表」、`moe-dictionary.md`、`sessions/COVERAGE.md`。
> 介面已經擴充好（`src/contracts/README.md` 最後一節「第 3 波擴充」），**這一波不用再改 contracts**；真的要改，寫在自己的 status「需要別人改」，由 S6 決定。

## 共同規矩

1. 開工先讀 `CLAUDE.md`、`GOAL.md`、這份檔案、`src/contracts/README.md`（第 3 波擴充那節）。從最新的 `main` 開自己的 worktree 分支。
2. **只寫「擁有」欄的檔案**。內容 session 共用 `src/content/` 這個資料夾，但檔案分開：
   - 單元寫在 `src/content/units/<自己的檔>.json`（不要改 `units.json`，除了 S9）。
   - 詞、句子檔名一定是 `unit-<單元編號>[-任意].json`，內容要屬於那個單元（validate-content 會擋）。
   - 課是 `lessons/<單元>-<課>.json`，只用自己區段的單元編號。
   - `routes.json` 只有 S6 改（見最後一節）。
3. **單元編號區段**（`src/contracts/content.ts` 的 `UNIT_ID_RANGES`、`VOCAB_UNIT_RANGES`）：核心 0–11、課綱第 4、5 階段 12–29、基礎手勢 50–59、知識 60–99、詞彙 100–799（每個教育部主題 50 號）。
4. **比法只能照中正辭典的文字說明做**（`https://twtsl.ccu.edu.tw/`）。教育部辭典只拿來規劃（主題、詞表），連結可以放進 `source` 陣列當對照，但不能從影片轉動作、不能搬例句和短文。AI 照文字做的動作一律 `reviewed: false`。
5. `source` 寫法：`["<中正連結>", "<教育部連結>"]`（中正放第一個）；`moeCategory` 寫教育部主題（`curriculum.ts` 的 `MOE_CATEGORIES` 字面）。
6. 課、單元、知識文章能對到課綱條目的，填 `curriculum`（例 `["A-V-2"]`），覆蓋率才算得到。
7. 每完成一小段就 commit（`[S?] …`），更新 `sessions/S*.status.md`。完成前 `npm run verify` 全綠，再跑一次 `npm run coverage` 看數字有沒有動。
8. 姿勢產生程式可以參考共用筆記 `S5-generator/`、`S5a-poses/`（第 2 波 S5 留下的作法）；**不要整批覆寫別人的詞檔**。
9. 動 3D 動作的 session：照 CLAUDE.md 用 Playwright 截「對方視角」「我的視角」定格圖，自己看過再說完成（抽樣即可，寫在 status）。

## 批次（App 一次最多 5 個 session）

```
批次 1（5 個）  S7 基礎手勢  S8 知識課  S9 第 4、5 階段  S2 畫面  S3 出題器
                  ▼
合併 3a          S6（合併批次 1、改 routes.json、驗收）
                  ▼
批次 2（5 個）  V1 人物＋數字日期   V2 飲食＋動植物＋氣候＋地名＋交通   V3 日常用品   V4 教育＋法律＋資訊   V5 醫療運動＋情緒＋其他
                  ▼
合併 3b          S6（合併 V1–V5、把詞彙單元排進路線、最後驗收、COVERAGE.md、給使用者的白話摘要）
```

批次 1 互不依賴：畫面和出題器先用 fixtures／自己寫的測試資料接新題型、知識課，內容 session 同時產資料。
詞彙 session 依 `docs/research/ccu-coverage.json`（已產出、已 commit，見下面「開工條件」）。原本的批次 3（情緒、法律＋資訊、其他）因為能做的詞比預估少很多，**併進批次 2**，不再有批次 3、合併 3c。

---

## 批次 1

### S7 基礎手勢內容

**擁有**：`src/content/units/basics.json`、`src/content/lessons/5[0-9]-*.json`、`src/content/signs/unit-5[0-9]*.json`、`sessions/S7.status.md`

1. 四個單元（`track: "basics"`）：50 六十基本手勢、51 注音 37、52 英文字母 26、53 數字（0–10、百、千、萬）。每單元最後一課是單元考。
2. 每個基礎手勢一個 `Sign`：`kind` 照種類、`symbol` 等於 `src/contracts/curriculum.ts` 名單的名稱（覆蓋率和指拼靠它）。`gloss` 是顯示名稱。一課最多 10 個。
3. 比法：中正辭典有對應條目和文字說明的照它做；沒有文字說明的寫 `motion: null`、`source: "待查"`，列進 status。不能從教育部圖片或影片推。
4. 注音、字母課加 `fingerspell` 練習詞（例 `{ "text": "ㄇㄠ", "zh": "貓" }`、`{ "text": "TSL" }`），validate-content 會檢查拼得出來。
5. `confusables` 寫形近的手形（例 ㄇ／ㄈ、M／N），手形相近才是易混淆。
6. 課綱：數字單元標 `A-I-1`、`A-I-2`；其他依內容。

### S8 知識課內容

**擁有**：`src/content/knowledge/`、`src/content/units/knowledge.json`、`src/content/lessons/6[0-9]-*.json`～`9[0-9]-*.json`、`src/content/exams/mock-*-knowledge*.json`、`sessions/S8.status.md`

1. 範圍（`curriculum-and-exams.md` 6.7 文化 14 項、6.8 檢定技能 1–7、2.2 學科三大項、6.3 語法 22 項的說明）。建議單元：60 聾文化與禮節、61 聾人社群與資源、62 台灣手語的歷史、63 聽障成因與輔助科技、64 翻譯員倫理與工作方法、65 法令與權益、66–69 語法說明（依課綱階段分）。單元 `track: "knowledge"`、`stage` 照課綱。
2. 一篇 `knowledge/<id>.json`（`KnowledgeArticle`）＝一課（`kind: "knowledge"`、`knowledgeId`）。短段落、少字；每段 `source` 要寫得出來（法規條文網址、國教院課綱條目、勞動部技能檢定規範、出版品），**不能只寫「自編」，不能抄檢定題庫原文**。
3. 每篇至少 3 題選擇題（`questions`），每題的 `source` 指向它考的那段。
4. 語法文章可以用 `exampleSentences`／`exampleSigns` 引用已存在的句子、詞（只引用，不新增詞句）。
5. 檢定路線的模擬學科：可以新增 `exams/mock-grade-c-knowledge.json`、`mock-grade-b-knowledge.json`（`written` 區塊從文章題目挑），`source` 寫文章 id。
6. 法令、時事會變，每篇在 `notes` 寫查證日期。

### S9 課綱第 4、5 階段（主線單元 12–29）

**擁有**：`src/content/units.json`（只加 `curriculum` 欄位到單元 0–11，不改其他欄位）、`src/content/units/stage45.json`、`src/content/lessons/1[2-9]-*.json`、`2[0-9]-*.json`、`src/content/signs/unit-1[2-9]*.json`、`unit-2[0-9]*.json`、`src/content/sentences/` 同範圍、`sessions/S9.status.md`

1. 先幫既有單元 0–11 補 `curriculum`（對照 `docs/curriculum.md` 和課綱 A、Ba、Bb、Bc 的第一到三階段），覆蓋率才有數字。
2. 第 4 階段（`stage-4`）：A-IV-1～5（建議與意見、時間順序、語句銜接、指示詞、起始／進行／完成）、Ba-IV、Bb-IV 的主題。
3. 第 5 階段（`stage-5`）：A-V-1～4（狀態改變、比較、因果、條件假設）、Ba-V、Bb-V 的主題。比較句用身體左右兩側當語法空間：`spatial: true`，說明標「角色的左／右」。
4. 詞只用中正辭典有文字說明的；句子詞序要有出處（中正例句、課綱手冊例子），**查不到出處的句子不要編**，寧可少句、寫進 status。
5. 每單元最後一課是單元考；每課 4–6 個新詞、2–3 句。
6. 需要新表情（例：條件句的揚眉）時，用現有 `FACE_EXPRESSIONS` 組；不夠用寫在 status 給 S1。

### S2 畫面

**擁有**：`src/pages/`、`src/components/`、`src/design/`、`sessions/S2.status.md`

1. **基礎手勢頁**：單元地圖裡 `track: "basics"` 的單元換成「手形表」版面（格狀，點一格播放；注音、字母可以直接點字母聽／看）。路由用現有的上課頁就好，`kind ≠ word` 的詞換版面；要新網址的話寫 status 請 S6 加。
2. **知識課頁**：`lesson.kind === 'knowledge'` 時上課頁改成文章版面（`content.getKnowledge(lesson.knowledgeId)`，閘門已先載好）：小標、短段落、每段出處（用 `SourceLink`，已支援多出處）、示範句可播；最後一個主要按鈕「做題」。
3. **新題型畫面**：`handshape-name`、`fingerspell`、`name-handshape` 現在沿用舊版面（`src/components/questions.tsx`），請做專用版面：指拼要顯示「拼了幾個字」的進度；手形題選項用大字。
4. **單元地圖**：依 `Unit.track` 分區（主線、基礎手勢、知識、詞彙擴充），詞彙單元很多時要能收合；`STAGE_LABELS` 顯示第 4、5 階段。
5. **出處**：`Sign.source` 可能是陣列，`SourceLink` 已處理；其他地方直接用 `sign.source` 當字串的要改用 `sourcesOf()`／`primarySource()`。
6. 新頁面如果用到詞句，請在 status 寫「需要 S6 在 router 包 ContentGate」，附需求（見 `src/app/content-gate.tsx` 的寫法）。

### S3 出題器

**擁有**：`src/quiz/`、`src/store/`、`src/routes-logic/`、`sessions/S3.status.md`

1. **基礎手勢題**（`QUESTION_TYPES` 的後三種，`src/contracts/quiz.ts` 有型別）：
   - `handshape-name`：播一個 `kind ≠ word` 的詞，選名稱；錯誤選項優先用 `confusables`，再用同 kind 的詞。
   - `name-handshape`：題目寫名稱，3 段同 kind 的動畫挑一段。
   - `fingerspell`：從課的 `fingerspell` 練習詞抽，用 `spellText()` 換成 `{ kind: 'spelling', signIds, text }`；錯誤選項用同一課其他練習詞或換一個字母的版本。`itemId: null`。
   - 一般詞（word）不要出這三種；基礎手勢詞也可以出 `recognize`、`produce`。
2. **知識課小考**：`{ kind: 'lesson', lessonId }` 而課是 `knowledge` → 從文章 `questions` 出 `written` 題（題數照 `QUIZ_RULES.lessonTotal`，題目不夠就全出、寫 `shortfall`），`itemId = knowledgeItem(文章, 題)`，答錯進錯題本；每日複習、錯題本要能重出知識題（`itemFromId` 現在對 knowledge 回 null，請接上）。
3. **出題器遇到沒載入的詞**（`getSign` 回 undefined）要略過、不能丟錯（閘門只載路線內的單元，詞量大時舊課可能不在）。加測試：用 `createContentRepository(catalog, loaders)` 只載一部分單元出題。
4. 路線計畫（`routes-logic`）：單元很多時，`routePlan` 的課表照路線 `units` 順序；知識單元的課沒有新詞也要能解鎖下一課（考過文章題）。
5. 全部用 fixtures／自己的測試資料，不必等 S7、S8 的內容。

---

## 合併 3a（S6）

**擁有**：`tests/e2e/`、`tests/visual/`、`src/content/routes.json`、`src/app/router.tsx`（只加 ContentGate 接線）、合併衝突、`sessions/S6.status.md`

1. 合併順序：S3 → S2 → S7 → S8 → S9；每合一個跑 `npm run verify`。
2. **routes.json**（路線要上哪些單元）建議：
   - hobby：核心 0–6 ＋ 基礎 50–53。
   - chat：核心 0–11 ＋ 第 4 階段 ＋ 基礎 ＋ 詞彙（批次 2、3 後加）。
   - grade-c：核心 ＋ 第 4、5 階段 ＋ 基礎 ＋ 知識 60–65 ＋ 詞彙。
   - grade-b、teach：全部。
   路線的 `units` 決定單元地圖和「之前學過」的載入範圍，順序就是地圖順序。
3. e2e 加：上基礎手勢一課並答一題指拼、上知識課並考過。
4. 檢查 C7：首頁目錄（lessons）會隨課數變大；`npm run size` 超過 250 KB 時寫進 status（對策：詞彙單元的課改成依單元載入，由 S0 處理）。
5. 跑 `npm run coverage`，結果貼進驗收報告。

## 批次 2：詞彙擴充（V1–V5）

**只做中正辭典有文字說明的詞**，依據 `docs/research/ccu-coverage.json`（欄位：`詞`、`教育部分類`、`中正詞條id`、`有文字說明`、`文字說明`、`手形`、`位置`、`例句數`、`所有詞條id`）。總覽 `ccu-coverage.md`。

### 數字（研究員 2026-12-21 產出，S6 依此重排）

- 教育部常用詞 5,788 個，中正辭典有文字說明的只有 **1,268 個（21.9%）**＝詞彙擴充能做動作的上限。
- 扣掉網站已經有的（gloss 字面相同，197 個），**還能做的新詞約 1,071 個**。原本 8 個 V session 平均每個只剩 30–250 詞，所以**改成 5 個、一個批次做完**，每個約 180–240 詞（約 40–50 課）。
- 中正例句裡「每個詞都在可做範圍內」的只有 **12 句**（`ccu-doable-sentences.json`）。詞彙課大多會沒有句子，這是資料的上限，不是漏做。

### 開工條件（S6 確認，2026-12-21）

- [x] `ccu-coverage.json` 已產出（5,788 詞比對完成）、已 commit 到 `main`（22b4849），worktree 讀得到。
- [x] 合併 3a 完成，`main` verify 連 2 次全綠；V 系列從 `main` 最新的 commit 開分支。
- [x] `validate-content --strict`：出處待查的詞可以 `motion: null`（只列警告）；**有出處（中正連結）卻沒有動作＝錯誤**。所以做不出動作的詞不要放進課（見做法第 3 點）。

### 分工

`教育部分類` 是多個主題用「、」連起來的字串（例 `人物、教育、法律`）；「數字、日期」「醫療、運動」「動、植物、水果」「常用地名、國名」本身是一個主題。**歸屬規則：`split('、')` 後，照下表 V1→V5、每列由左到右的順序，第一個對得上的關鍵字決定歸誰、放哪個區段**（S6 的估算就是這樣算的）。

| Session | 關鍵字順序（＝`moeCategory`） | 單元編號區段 | 能做的新詞（S6 估） |
|---|---|---|---:|
| V1 | 人物、數字日期 | 100–149、150–199 | 181（人物 137、數字日期 44） |
| V2 | 飲食、動植物水果、氣候、常用地名國名、交通 | 200–249、250–299、300–349、350–399、550–599 | 226（飲食 83、動植物 51、氣候 38、交通 32、地名 22） |
| V3 | 日常用品 | 400–449 | 238 |
| V4 | 教育、法律、資訊 | 450–499、650–699、700–749 | 185（教育 147、法律 34、資訊 4） |
| V5 | 醫療運動、情緒、其他 | 500–549、600–649、750–799 | 241（醫療運動 85、情緒 87、其他 69） |

單元編號區段照 `src/contracts/content.ts` 的 `VOCAB_UNIT_RANGES`（每個主題 50 號，不變）；一個 session 擁有表上所有區段。詞的 `moeCategory` 寫它歸屬的那個主題（不是整串分類）。

**每個 V session 擁有**：自己區段的 `src/content/units/vocab-<主題代號>.json`（一個主題一檔）、`lessons/<區段>-*.json`、`signs/unit-<區段>*.json`、`sentences/unit-<區段>*.json`、`sessions/V*.status.md`。

### 做法

1. 從 `ccu-coverage.json` 篩：照上面歸屬規則是自己的、`有文字說明: true`、**網站還沒有**（`npm run coverage` 的對照方式：gloss 字面相同）。
2. 依意思分小主題排成單元（`track: "vocab"`、`moeCategory`、`stage` 照課綱難度），每課 4–6 詞、每單元最後一課是單元考。
3. 每個詞：`source: ["<中正連結>", "<教育部連結>"]`、`moeCategory`、`moeLevel: "common"`、五要素、易混淆詞（同單元或更早的詞）、`motion` 照中正文字說明做、`reviewed: false`。**做不出動作的詞不要放進課**（有出處沒動作在嚴格模式是錯誤），列在 status。
4. **句子**（詞序和出處都不能自己編）：
   - **出處只能是中正辭典的例句**：`source` 寫例句所在那個詞條的中正連結（`https://twtsl.ccu.edu.tw/TSL/word/<id>`），`gloss` 照例句的詞序，`zh` 照例句的中文。
   - **條件：句子裡每個詞都已經學過**＝在本課或編號更小的課當新詞教過。validate-content 會擋（「用了還沒學的詞」）。
   - 能用的詞：核心 0–29、基礎 50，以及**自己區段裡更早的課**。別的 V session 的詞平行開發時還不在 `main`，不要用；這種「要用到別人的詞才湊得出來」的例句，列在 status 的「候選句子」（例句、詞條連結、缺哪些詞），S6 在合併 3b 統一補。
   - 先看 `ccu-doable-sentences.json`（12 句）有沒有落在自己主題；其餘用 `例句數 > 0` 的詞去中正查。
   - 找不到就不放；課沒有句子只會是警告，不要為了湊句數改詞序或換詞。
5. 量很大：每做完一個單元就 commit、跑 `npm run validate-content`；一次做不完就在 status 寫做到哪，下一輪接著做。
6. 不要改別人的詞檔、`routes.json`；發現核心詞有錯，寫 status。

## 合併 3b（S6，最後一次合併）

1. 合併 V1–V5（順序照編號），每合一個跑 verify。
2. 補各 V session status 裡的「候選句子」（跨 session 的詞都合進來之後，詞都學過才能加）。
3. 把詞彙單元加進路線（chat、grade-c、grade-b、teach）；`real-routes.test.ts` 要過（每課出得了題）。量 C7（目錄隨課數變大，超過 250 KB 寫 status）。
4. 最後：`npm run verify`、`npm run coverage`、更新 `sessions/ACCEPTANCE.md`，給使用者白話摘要：覆蓋率多少、哪些做不到（中正沒有文字說明的詞、部首手勢、同步口譯）、待審清單有多長。
