# S2 畫面

## 擁有
`src/pages/`、`src/components/`、`src/design/`

## 第 1 波
1. 從 `reference/ui/CalmHome / CalmLesson / CalmQuiz` 整理 `src/design/tokens.ts`（底色 #F4F5F2、主色 #2E6B5B、Noto Sans TC、內文 17px、左右手色）。
2. 元件：Button、ProgressBar、HandLabel、WordTabs、SpeedPicker、HandednessToggle、UnreviewedBadge、單線條 SVG 圖示組。
3. 首頁、上課頁（照 dev-plan「上課頁結構」8 區塊）、小考頁。播放器、出題、進度都只透過 `src/contracts/` 接，別人沒好就用 stub。
4. 每頁一個主要按鈕；不用 emoji；手機上兩視角上下排。

完成：GOAL A2、A3、A16。

## 第 2 波
- 目標選擇（A1）、7 種題型的作答畫面（A7）、錯題本、每日複習、單元考、設定、對話模擬和速度階梯畫面（A11）、畢業考畫面（A12）、匯出／匯入進度（A13 的畫面）。
