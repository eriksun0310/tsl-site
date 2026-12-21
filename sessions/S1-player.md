# S1 3D 播放器

## 擁有
`src/player/`、`public/avatar/`

## 第 1 波
1. 把 `reference/prototype/avatar_fbx.js`（base64 FBX）和 m027 貼圖轉成 `public/avatar/male_adult_20.glb`（可用 npm 的 fbx2gltf，或 three 的 GLTFExporter 在 Node 跑）。
2. 把原型拆進 `stage.ts`（場景、燈光、兩台相機）、`ik.ts`（手臂 IK、手腕限制、手指）、`timeline.ts`（關鍵影格、經過點）、`SignPlayer.tsx`。實作 `src/contracts/player.ts`。
3. 我、你、他的姿勢資料抽成 `src/content/signs/` 用的格式（把 JSON 交給 S5 放，或寫在 status 讓 S6 搬）。
4. 畫面、燈光、鏡頭、參考人形照 `docs/dev-plan.md` 原型基準；要刪的功能不要搬。
5. 截圖基準：原型跟新版，我／你／他 × 兩視角，放 `tests/visual/baseline/`（寫在 status 請 S6 收）。

完成：GOAL A4、C5 的播放器部分；手機 390 寬能播。

## 第 2 波
- 句子連續播放（A5）、表情（A6：疑問、否定、強調）、錯誤變體產生器（A9）、速度階梯（A11 的播放部分）、手機效能（A15）。
