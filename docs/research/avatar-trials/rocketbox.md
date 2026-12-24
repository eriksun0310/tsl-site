# 角色試用：Microsoft Rocketbox 的其他成人角色

結論先講：**Female_Adult_02 最適合**（長袖、手和手腕看得清楚、頭髮臉都沒問題）；Male_Adult_10 次之；Female_Adult_03 的無袖和手臂刺青會干擾手語判讀，不建議。三個都和現有 Male_Adult_20 共用同一套骨架，現有動作不用改就能播。但 Rocketbox 本來就是 2010 年代的中低面數模型，「更像真人」的幅度有限：換角色改善的是多樣性，不是寫實度。

## 來源與授權

- 倉庫：https://github.com/microsoft/Microsoft-Rocketbox （原 `microsoft/Rocketbox` 已改名，舊網址 404），MIT 授權，可商用、可改、可放進網站，需保留版權聲明。
- 取用檔案：`Assets/Avatars/Adults/<角色>/Export/<角色>_facial.fbx`（含 ARKit 臉部 morph）、`Textures/` 的 body/head 的 color 與 normal、`opacity_color`（頭髮、睫毛的透明貼圖）。
- 上線時要在網站（例如「關於」頁）附上 Rocketbox 的 MIT 授權全文與微軟版權聲明；測試階段放在 `public/avatar-trials/`，不是正式角色。

## 三個角色比較

| 角色 | 外觀 | GLB 大小 | 備註 |
|---|---|---|---|
| Male_Adult_20（現用） | 白人男性、棕色連帽衫、七分袖 | 2.1 MB（2162 KB） | 基準 |
| Female_Adult_02 | 中年白人女性、深髮綁馬尾、白色長袖毛衣＋領口 | 3.55 MB（約 3630 KB） | 袖子蓋到手腕，手形最清楚；衣服白色，反光比較亮 |
| Female_Adult_03 | 年輕東亞臉女性、黑長髮、紫色無袖上衣 | 4.26 MB（約 4360 KB） | 手臂有刺青貼圖、手腕有手環，會干擾手語判讀 |
| Male_Adult_10 | 年輕東亞臉男性、短黑髮、紅色運動外套（長袖） | 3.24 MB（約 3320 KB） | 袖子到手腕；紅色外套和右手橘色標示顏色接近，但不影響辨識 |

外觀評價（看 `rocketbox-front-ni.png`，左上現用、右上 F02、左下 F03、右下 M10）：

- 皮膚、臉：Rocketbox 的臉部貼圖是照片合成，比較「像人」；但眼睛偏呆、嘴唇靜止時很僵，離真人還有距離，和 Male_Adult_20 同等級。
- 頭髮：是平面透明貼片，從側面或後面看（我的視角）邊緣很硬；正面看沒問題。
- 衣服：貼圖解析度夠，皺褶是畫在貼圖上的，不是真的幾何。
- 手：手指細節和現有角色一樣，因為同一套手部網格。F02、M10 的長袖讓「手從袖口出來」的輪廓很乾淨。
- 東亞臉孔（F03、M10）比較貼近台灣使用者的預期。

## 技術檢查結果

三個角色都用測試頁 `?avatar=` 載入，每個詞都跑 `wo`（握拳碰胸）、`ni`（食指指向）、`mingzi`、`shenme`，各截對方視角和我的視角。

- 載入：全部 `ready`，沒有 console 錯誤。本機載入時間 0.3 到 0.46 秒，跟現有角色差不多（本機讀檔，不代表真實網路；檔案比現用大 1.2 到 2.2 MB，行動網路上會慢一點，貼圖可再壓小）。
- 骨架：81 根骨頭，名稱是 `Bip01_*`，播放器的 `createBoneFinder` 全部找得到，手指各節都有，`wo` 的握拳、`ni` 的食指伸出動作正常，左右手標示位置一致。
- 臉部表情：保留 26 個 morph（眉、眨眼、眯眼、張嘴、嘟嘴、嘴角等，與現用相同的 ARKit 子集）；`?expr=negation` 截圖（`rocketbox-expr-negation.png`，F02）皺眉、嘴角下壓正常。
- 我的視角：`rocketbox-mine-wo.png`（左上現用、右上 F02、左下 F03、右下 M10）手與頭的相對位置沒壞。
- 限制：測試頁的素材只有 fixture 裡的幾個詞（wo、ni、ta、mingzi、shenme 等），沒有 `hao`、`duibuqi`；`mingzi`、`shenme` 在 fixture 裡沒動作（畫面顯示「動作製作中」），所以只確認 `wo`、`ni` 的動作。正式詞庫的動作用的是同一套骨頭與 IK，預期可共用，但沒逐詞驗證。
- 剛開始 F03、M10 頭髮貼錯（把透明貼片當成身體貼圖），補上 `opacity_color` 後修好。

## 轉檔步驟

1. 下載上面列的 FBX 與貼圖到暫存資料夾（不放進 repo）。
2. 貼圖：macOS 的 `sips` 把 TGA 轉 1024 寬 JPEG（品質 80；normal 也用 JPEG，與現有角色一致）；`opacity_color` 轉 PNG（要保留 alpha）。
3. 轉檔腳本：`docs/research/avatar-trials/convert-rocketbox.ts`（改自 `src/player/tools/convert-avatar.ts`，差別是命令列參數、材質依名稱分 body/head/opacity、頭髮用 `alphaTest`）：

```bash
npx tsx docs/research/avatar-trials/convert-rocketbox.ts <facial.fbx> <貼圖資料夾> <貼圖前綴，如 f002> public/avatar-trials/rocketbox/<角色小寫>/model.glb
```

   做法：Playwright 的 Chromium 裡用 three 的 `FBXLoader` 讀 FBX、換 MeshStandardMaterial、只留 26 個表情 morph、`GLTFExporter` 匯出，再把 morph 轉成 sparse accessor 縮檔。沒有裝 Blender 或 FBX2glTF。
4. 輸出：`public/avatar-trials/rocketbox/{female_adult_02,female_adult_03,male_adult_10}/model.glb`。

## 建議與待決定

- 要在 Rocketbox 內選，建議 **Female_Adult_02**（或 Male_Adult_10 當男性替代）。
- 若要「更像真人」，Rocketbox 這一系列做不到：它就是這個畫質。要別的來源（其他 session 在試）。
- 檔案大小：加了頭髮透明貼圖後比現用大 1.2 到 2.2 MB。如要上線，可把 opacity PNG 降到 512、貼圖改 WebP 或 KTX2，預估每個能回到 2.5 MB 內。
- 上線前要決定要不要附 MIT 授權聲明的位置。
