# S0 地基

**先跑這個，跑完才開其他 session。**

## 目標
建好讓 S1–S6 能同時開工的骨架：專案、共用介面（contracts）、stub、驗證腳本。

## 擁有
根目錄設定檔（package.json、tsconfig、vite、eslint、playwright、vitest）、`src/contracts/`、`src/app/`（入口與路由）、`scripts/`、`tests/setup/`。
也先建空的 `src/player/index.ts`、`src/pages/`、`src/quiz/index.ts`、`src/store/index.ts`、`src/content/index.ts`，只放 stub，之後歸各 session。

## 要做
1. 第一個 commit：把現在的 docs、reference、CLAUDE.md、GOAL.md、sessions 提交。
2. Vite + React + TypeScript；裝 three、zustand、zod、idb、vitest、@playwright/test、eslint。
3. `src/contracts/`（之後凍結）：
   - `content.ts`：Sign、Pose（從 `reference/prototype/index.html` 的姿勢資料格式整理出來）、Sentence、Lesson、Unit、Route 的 zod schema 和型別。必含 `source`、`reviewed`、五要素說明、易混淆詞。
   - `player.ts`：`SignPlayer` 介面（載入、播放詞或句子、暫停、速度、視角、慣用手、表情、錯誤變體、事件）。
   - `quiz.ts`：7 種題型的 Question 型別、`generateQuiz()`、`grade()` 介面。
   - `progress.ts`：熟練度、錯題本、解鎖、目標的型別和 store 介面。
   - 每個介面都附 stub 實作，讓 app 在別人還沒做完時也能跑。
4. `src/app/`：路由（目標選擇、首頁、上課、小考、複習、錯題本、設定、單元考），每頁先放「施工中」。
5. `scripts/validate-content.ts`：GOAL C3 的檢查。
6. `npm run verify` = typecheck + lint + vitest + validate-content + playwright（先只有一個冒煙測試）。
7. 在 `sessions/` 寫好 `S1`–`S6` 的 `.status.md` 空範本。

## 完成條件
- `npm run dev` 能開，路由都在。
- `npm run verify` 全綠。
- contracts 有寫清楚的注解，S1–S5 光看 contracts 就知道要實作什麼。
