# 影片轉 3D 動作（實驗工具）

把一段真人手語影片，用 MediaPipe 估出手、頭、臉，轉成網站用的動作 JSON，在測試頁和原影片並排比對。

**授權提醒**：只能用自己錄的、或明確授權的影片。辭典、教育部影片依專案規則只能對照，不能轉成動作資料。錄影方式見 `../../recording-guide.md`。

## 準備（一次）
- `ffmpeg`、Node、`npm i @mediapipe/tasks-vision`（裝在專案外的資料夾，記為 `MP_DIR`）
- 模型放進 `MP_DIR`：`hand_landmarker.task`、`face_landmarker.task`，以及選用的 `pose_landmarker_full.task`（身體姿態；有它才會自動校準比例，並從鼻子與肩的距離量出低頭、鞠躬）（Google MediaPipe，Apache 2.0；不放進本專案）
- 專案開發伺服器在 5173 執行（`npm run dev`）

## 步驟
1. 偵測：`MP_DIR=<資料夾> node detect.mjs <影片.mp4> 143 151 10 detect.json [x,y,w,h]`
   （起秒、迄秒、每秒格數；臉較小時最後可加臉部裁切比例，預設 `0.34,0.05,0.31,0.55`）
2. 轉動作：`python3 -I build.py detect.json out.json --from 143 --to 151 --id mytest`
   可調：`--sc`（比例）、`--cx/--cy`（肩中點像素）、`--lag`（延遲補償）、`--yaw/--pitch/--roll`（頭的增益）
3. 截圖：`node preview.mjs out.json shots 0.5 1.0 1.5 ...`
4. 並排：用 ffmpeg 抽原影片同時間的畫格，與 `shots/ours_*.png` 用 `hstack` 拼接。
5. 看 `像／不像`，不像的調參數或補錄。

## 已知限制
- 低頭只做到頭部 pitch（上限約 0.8 弧度），身體不會跟著前傾。
- 前後深度是由手的畫面大小估的，不是量測；手臂比例粗略。
- 約兩成畫格偵測不到手，短缺（< 0.4 秒）線性補，較長就回 rest。
- 嘴型只能從七種挑一種；頭與頸沒有分開。
- 有約 0.2 秒偵測延遲（`--lag`）。

## 烘焙成 GLB 動畫（試做）
`node bake-glb.mjs out.json out.glb 30`：逐格取樣播放器算好的骨架（含反向運動學、頭、臉），輸出帶動畫的 GLB。
用 `src/player/harness/glb-clip.html?src=<glb 路徑>&t=<秒>` 以純 Three.js AnimationMixer 播放，不經過我們的播放器。
實測「對不起」：烘焙後的畫面與播放器畫面一致。檔案約 47 MB（貼圖以 PNG 重新輸出），要上線需另外只輸出動畫、不含網格與貼圖。
