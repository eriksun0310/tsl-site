# S5 內容

## 擁有
`src/content/`

## 第 1 波（文字資料）
1. 照 `docs/curriculum.md` 和 `docs/product-plan.md`，寫單元 0–11 每一課的 JSON：目標、4–6 個新詞、手型重點、2–3 句、單元考。
2. 每個詞：中文、五要素說明（手形、位置、動作、朝向、表情）、易混淆詞和「怎麼分」一句話、`source`、`reviewed: false`。
3. 每句：中文、手語詞序、`source`、`reviewed: false`。句子只能用之前學過的詞。
4. 查不到出處的詞，`source` 寫 `"待查"`，列進 `src/content/TODO-sources.md`。**不要自己編比法。**
5. 各路線的畢業考題組（模擬題自己出，不搬檢定題庫）。

## 第 2 波（姿勢資料）
- 用 S4 的編輯器或直接寫 JSON，做每個詞的姿勢；每做完一個詞用 Playwright 截兩視角定格圖檢查。
- 可以拆成兩個 session：S5a 單元 0–5、S5b 單元 6–11（各寫各的 `signs/*.json`，不會撞檔）。

完成：GOAL B1–B4、C3。
