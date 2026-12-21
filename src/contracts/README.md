# contracts：各 session 之間的介面（已凍結）

S1–S5 同時開工的唯一依據。要改介面寫在自己的 `sessions/S*.status.md`「需要別人改」，由 S6 統一改。
從 `@/contracts` 匯入（`src/contracts/index.ts` 全部匯出）。

| 檔案 | 內容 | 誰實作 | 誰用 |
|---|---|---|---|
| `runtime.ts` | `Clock`（`systemClock`、`createFakeClock`）、`Rng`（`createSeededRng`、`shuffle`）、`dateKey`（台灣時間切日）、`FrameClock`（`createRafFrameClock`、`createManualFrameClock`） | S0 | 全部 |
| `content.ts` | Sign、Pose（HandPose／HandKeyframe／SignMotion）、Sentence、Lesson、Unit、Route、ExamSet、Dialogue、KnowledgeArticle 的 zod schema；`CONTENT_LAYOUT`、`assembleContentBundle`、`ContentRepository`（動態載入）、`createContentRepository`、`spellText`、出處輔助 `sourcesOf` 等 | S5 寫資料 | S1、S2、S3、S4 |
| `curriculum.ts` | 課綱學習內容 74 條、教育部 14 主題、六十基本手勢／注音／字母／數字名單（純資料） | S0b | 內容 session、覆蓋率腳本 |
| `pose-helpers.ts` | `REST_POSE`、`HANDSHAPES`、`buildSimpleSignMotion`（原型 build()）、`lerpHandPose`、`mirrorHandPose`、`checkMotionTiming` | S0 | S1、S4、S5 |
| `fixtures.ts` | 範例內容 `FIXTURE_BUNDLE`：我／你／他（原型姿勢）＋ 1-2～1-4 待查詞 | S0 | 測試、stub |
| `player.ts` | `SignPlayer`（命令式）、`SignPlayerView`（React）、`PlaybackItem`、速度、視角、慣用手、表情、事件、`CreateErrorVariant`、`PlayerModule` | S1（`src/player/index.ts` 匯出 `playerModule`） | S2、S3、S4 |
| `quiz.ts` | 7 種題型 `Question`、`Answer`、`generateQuiz`、`grade`、`summarize`、`QUIZ_RULES`、`QUESTION_TYPE_FROM` | S3（`src/quiz/index.ts` 匯出 `quizModule`） | S2 |
| `progress.ts` | 熟練度、錯題本、課紀錄、設定、`ProgressSnapshot`（存檔＝匯出格式）、`ProgressStore`（Zustand）、`ProgressQueries`、`ProgressModule` | S3（`src/store/index.ts` 匯出 `progressModule`） | S2 |
| `routes.ts` | `RoutePlan`、`SPEED_LADDER`、對話模擬狀態機 `DialogueMachine`、`RouteLogicModule` | S3（`src/routes-logic/index.ts` 匯出 `routeLogic`） | S2 |
| `paths.ts` | 全站網址 `paths.*()`、`routePatterns` | S0 | S2 |
| `pages.ts` | `PageRegistry`：要有哪些頁面 | S2（`src/pages/index.tsx` 匯出 `pages`） | S0 的路由 |
| `services.ts` | `AppServices`：頁面拿到的所有服務 | S0（`src/app/services.tsx`） | S2 |

## 接法

- 每個模組的 `index.ts(x)` 現在是 S0 放的 stub，維持**同樣的匯出名稱**換成真的就好，`src/app/` 不用改。
- 頁面：`const { content, quiz, player, progressQueries, clock } = useServices()`、`useProgress((s) => s.snapshot.goal)`（`@/app/services`）。
- 測試：`createStubServices({ clock: createFakeClock() })`（`@/app/stubs`）＋ `ServicesProvider`。
- 時間、亂數一律從 `Clock`／`Rng` 拿。網站可用網址參數 `?now=2026-12-24T09:00:00+08:00&seed=42` 固定時間和出題（Playwright 用）。

## 姿勢座標（重點）

原點＝兩肩中點；x 負＝角色右邊、y 上、z 前（面對對方）。一律用右手慣用者寫：慣用手＝右手座標，輔助手＝左手座標；
左手慣用時播放器整個鏡像。手指 0–1 整根彎（×`FINGER_CURL_FULL` 弧度）或 `[指根, 中節, 末節]` 弧度。`via: true` 是經過點。
`timing.coreStart`～`coreEnd` 是詞的本體，句子連播從上個詞的 coreEnd 直接接下個詞的 coreStart，不回垂手。

## 內容檔位置（`src/content/`）

`units.json`、`routes.json`、`lessons/<id>.json`（一課一檔）、`signs/*.json`（Sign[]，依單元分檔）、
`sentences/*.json`（Sentence[]）、`exams/<id>.json`、`dialogues/*.json`（Dialogue[]）。
`npm run validate-content` 檢查；`npx tsx scripts/validate-content.ts --strict` 是最終驗收模式。

## 第 3 波擴充（S0b，2026-12-21）

分工見 `sessions/WAVE3.md`。舊的 220 詞、53 課不用改就能用（新欄位都有預設值）。

| 項目 | 怎麼寫 |
|---|---|
| 基礎手勢 | `Sign.kind`：`word`（預設）／`handshape`／`zhuyin`／`letter`／`number`；非 word 要寫 `symbol`（= `curriculum.ts` 名單裡的名稱）。一課最多 10 個，可加 `Lesson.fingerspell` 指拼練習詞 |
| 基礎手勢題型 | `handshape-name`（看手形選名稱）、`name-handshape`（看名稱選手形）、`fingerspell`（指拼）；`AnimationRef` 多了 `{ kind: 'spelling', signIds, text }` |
| 知識課 | `knowledge/<id>.json` 一篇 `KnowledgeArticle`（段落＋至少 3 題選擇題，每段要有 `source`）；課寫 `kind: 'knowledge'`＋`knowledgeId`；錯題本項目 `knowledge:<文章>/<題>` |
| 學習階段 | `Unit.stage` 多了 `stage-4`、`stage-5`；`Unit.track`：`core`／`basics`／`vocab`／`knowledge` |
| 課綱條目 | `Unit.curriculum`、`Lesson.curriculum`、`KnowledgeArticle.curriculum`：例 `["A-V-2"]` |
| 出處 | `Sign.source` 可以是陣列（中正連結放第一個、教育部連結並列）；`Sign.moeCategory`、`moeLevel` |
| 編號 | 單元 0–999，區段見 `UNIT_ID_RANGES`、`VOCAB_UNIT_RANGES`；課 id 例 `120-3` |
| 分檔 | 單元可以寫在 `units/*.json`（各 session 各一檔）；詞句檔名一定要 `unit-<N>[-任意].json`，內容要屬於單元 N |

### 動態載入

- 首頁只打包「目錄」（units、lessons、routes、exams、dialogues）；詞、句子依單元切 chunk，知識文章用到才載。
- `getSign`／`getSentence`／`getKnowledge` 仍是同步，但只查已載入的。要用之前先 `await loadThrough(lessonId)`、`ensureSigns(ids)`、`ensureSentences(ids, { withSigns })`、`loadKnowledge(id)`。
- 網站裡 `src/app/content-gate.tsx` 在換頁時依網址載好（各頁需求：`lessonNeed`、`progressNeed`、`examNeed`…），**頁面和出題器不用 await**。新頁面要用詞句的話，在 `src/app/router.tsx` 包一層 `ContentGate` 並寫它的需求函式。
- 測試、腳本：`createContentRepository(bundle)` 不給 loaders = 全部已載入；用真內容（`@/content`）的測試先 `await content.loadAll()`。
- `npm run coverage` 產生 `sessions/COVERAGE.md`。
