# S0b 地基（第 3 波）狀態

## 做了什麼

- `src/contracts/` 擴充（說明在 `src/contracts/README.md`「第 3 波擴充」）：
  - `curriculum.ts`（新）：課綱學習內容 74 條、教育部 14 主題、六十基本手勢／注音 37／字母 26／數字名單。
  - `content.ts`：單元 0–999、課 id 放寬；`Sign.kind`／`symbol`／`moeCategory`／`moeLevel`；`source` 可為陣列（`sourcesOf` 等輔助）；
    `Lesson.kind: 'knowledge'`＋`knowledgeId`、`curriculum`、`fingerspell`；`Unit.stage` 加 `stage-4`、`stage-5`，`track`、`curriculum`、`moeCategory`；
    `KnowledgeArticle`；`UNIT_ID_RANGES`、`VOCAB_UNIT_RANGES`；`spellText()`；`units/*.json` 分檔；
    `ContentRepository` 改成目錄先載、詞句依單元動態載入（`loadUnits`、`loadThrough`、`ensureSigns`、`ensureSentences`、`loadKnowledge`、`loadAll`、`subscribe`／`version`）。
  - `quiz.ts`：題型加 `handshape-name`、`name-handshape`、`fingerspell`；`AnimationRef` 加 `spelling`。
  - `progress.ts`：ItemId 加 `knowledge:<文章>/<題>`、`itemLabel()`。
- 呼叫端一起改：`src/content/index.ts`（動態載入）、`src/app/content-gate.tsx`（新，依網址先載好）＋`router.tsx`、`SourceLink` 多出處、`resolveAnimation` 指拼、`QuestionView` 新題型先沿用舊版面、`grade()` 新題型、錯題本／考完清單用 `itemLabel`。
- `scripts/content-rules.ts`：基礎手勢 symbol、指拼練習詞拼得出來、知識課文章存在、知識文章出處不能只寫「自編」、知識單元不需單元考。
- `scripts/coverage-report.ts`（新，`npm run coverage`）→ `sessions/COVERAGE.md`。
- `playwright.config.ts`：測試 dev server 加 `--bypass-lock`（使用者自己開著 5173 時 e2e 也能跑）。
- 首頁 gzip 216 KB → 161 KB（詞句移出首頁）。
- 分工：`sessions/WAVE3.md`。

## 需要別人改

- S3：出題器實作三種基礎手勢題、知識課小考、知識題進錯題本；遇到沒載入的詞要略過（見 WAVE3）。
- S2：基礎手勢頁、知識課頁、新題型專用版面、單元地圖依 track 分區。
- S6：routes.json 加新單元；新頁面要用詞句時在 router 包 ContentGate。

## 已知限制

- 研究文件說課綱學習內容 77 條，逐條列出的只有 74 條；差的 3 條待研究員對原文確認後加進 `curriculum.ts`。
- 研究取得的教育部詞表沒有收「我、你、爸爸、咖啡」等最基本的詞，所以網站 220 詞只有 98 個對得上；覆蓋率是相對教育部主題詞表。
- 首頁目錄（lessons）會隨課數線性變大；詞彙擴到上千課時若 C7 接近門檻，要把 vocab 軌道的課也改成依單元載入。
