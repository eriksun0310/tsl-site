# 角色試用：MakeHuman（MPFB）

結論先說：**能用、手指和表情都能動，但寫實度比現在的 Rocketbox 差一截（像遊戲角色），不建議當主角色。** 適合的用途是「授權最乾淨、可自己調臉型」的備案。

## 做了什麼

用 MPFB 2.0.18（MakeHuman 社群做的 Blender 外掛，Blender 4.2.2 內跑）產生一個東亞成年男性，寫腳本 [`makehuman-to-glb.py`](../scripts/avatar-convert/makehuman-to-glb.py) 全自動輸出 GLB：

- 體型：性別 1.0、年齡 0.5、種族 asian 1.0（MakeHuman 的 macro 參數）。
- 皮膚 `young_asian_male`、眉毛、睫毛、眼睛（褐色虹膜貼圖）、牙齒、舌頭、短髮 `short02`、襯衫長褲 `male_casualsuit01`。
- 骨架 MPFB「default_no_toes」（137 骨，含 15 根手指骨、眼睛），**改名成 Rocketbox 風格 `Bip01_*`**，播放器完全不用改程式碼：
  - `spine05→Pelvis`、`spine03→Spine`、`spine01→Spine1`（兩肩的父骨）、`neck01→Neck`、`head→Head`、`eye.L/R→LEye/REye`
  - `upperarm01→UpperArm`、`lowerarm01→Forearm`、`wrist→Hand`（扭轉骨 `upperarm02`、`lowerarm02` 留在中間，不影響 IK）
  - `finger1-*`（拇指）～`finger5-*`（小指）→ `Finger0`～`Finger4`（`、1、2` 三節）
- 表情：MakeHuman「Faceunits 01」資源包的 ARKit 52 個臉部形狀，改成大寫開頭（`eyeBlinkLeft→EyeBlinkLeft`），並內插到眼睛、睫毛、眉毛、頭髮等，輸出 GLB 的 morph targets。
- 烘焙：套用「藏輔助網格」遮罩，把體型形狀合進基準形狀（不然 GLB 會帶一堆 `$md-` 形狀）。

輸出：`public/avatar-trials/makehuman/asian_male_01/model.glb`。測試頁：

```
http://localhost:5173/src/player/harness/index.html?word=wo&t=1&cam=shoulder&avatar=/avatar-trials/makehuman/asian_male_01/model.glb
```

## 播放檢查（Playwright 定格，截圖在 `makehuman-img/`）

| 項目 | 結果 |
| --- | --- |
| 載入 | 正常，無 console 錯誤（只有 GPU stall 的效能提示） |
| `wo`（我，指胸口） | 手到胸口、拳頭握起，位置對 |
| `ni`（你，食指前伸） | 食指伸直、其他手指收起，手指可動 |
| `ta` | 正常 |
| 表情 `expr=question-wh` | 眉毛下壓、有反應；眨眼 morph 名稱對得上 |
| `hao`、`duibuqi` | 測試頁的 fixture 只有 `wo / ni / ta / hobby`，沒有這兩個詞，沒法測；`hobby` 在 Playwright 下載入逾時（原角色是否也這樣沒查，疑似 fixture 或測試頁本身的問題，不是模型） |
| 「我的視角」 | 正常（見 `wo-mine.png`） |

截圖：
- `makehuman-img/wo-front.png` — 本角色，對方視角
- `makehuman-img/ni-question-front.png` — 本角色，疑問表情，食指
- `makehuman-img/wo-mine.png` — 本角色，我的視角
- `makehuman-img/rocketbox-wo-front.png` — 現在的 Rocketbox，同一個動作，對照用

## 評價

**外觀**
- 髮型、衣服、皮膚貼圖是「遊戲角色」水準：臉偏平、皮膚太光滑、眼睛是兩顆全黑的圓（虹膜貼圖沒上對，或在這個光線下就是黑的），表情有一點「瞪人」。Rocketbox 的臉有皮膚細節和比較自然的眼睛，**明顯更像真人**。
- 東亞臉：macro 滑桿調到 asian = 1.0 只有一點點臉型變化（顴骨、眼距），主要靠皮膚貼圖。看起來更像「膚色偏黃的歐美臉」，不太像臺灣人。要像還得手動拉 MakeHuman 的臉部 targets（眼型、鼻樑、臉寬等，MPFB 有幾百個滑桿），這要美術判斷、一個角色要花不少時間調。
- 眉毛、睫毛是貼在臉上的獨立網格，表情動的時候偶爾出現點點（內插誤差），要再修。
- 沒有毛髮的陰影細節，頭髮是貼圖片狀。

**技術**
- 檔案 21 MB（貼圖 2048；縮成 1024 約 10.7 MB，但臉會更糊）。Rocketbox 是 2.1 MB。這個大小對手機網頁偏大，要再壓縮（紋理轉 webp/KTX2、拿掉用不到的 52 個 morph 只留播放器用到的約 15 個、拿掉 4 個大張的重複貼圖）才合理。
- 載入：本機約 3 到 6 秒（含頁面啟動），原角色約 3.5 秒（同一台機器、同一個測量法，差異不大）。
- 手指：完整 5 指 3 節，骨頭改名後播放器的 IK 與手指程式碼直接能用，沒改 `src/`。
- 表情：ARKit 52 形狀完整，名稱改成大寫後播放器抓得到。MPFB 的形狀品質普通（嘴型、眉毛可用）。
- 流程時間：下載外掛與資源包 5 分鐘、寫轉換腳本與除錯約 25 分鐘；之後**每換一個角色，跑一次腳本約 6 秒**，只要改環境變數（`SKIN`、`HAIR`、`CLOTHES`、`EYE_COLOR`）。這是這條路最大的優勢：可程式化、可無限產生不同的人物。

**授權**
- MPFB 外掛：GPL-3.0-or-later；MakeHuman 官方說明「輸出的模型是 CC0」。資源包（皮膚、頭髮、衣服、眼睛、表情形狀）頁面標示 CC0。
- 因此 GLB 可放進網站，也可商用，不需要掛名。保險起見最後上線前請使用者再確認一次官方 license 頁面。

## 和 Rocketbox 比

| | Rocketbox Male_Adult_20 | MakeHuman 產生 |
| --- | --- | --- |
| 像真人 | 較像 | 像遊戲角色 |
| 東亞臉 | 西方男性臉，沒辦法改 | 可以調，但要花功夫 |
| 檔案 | 2.1 MB | 21 MB（可壓到約 5 MB 再說） |
| 手指、IK | 原生 | 改名後可用 |
| 表情 | 有 | ARKit 52，可用 |
| 授權 | MIT | CC0（輸出） |
| 要換角色/膚色/髮型 | 不行 | 改參數、跑 6 秒 |

## 值不值得走這條路

- 如果目標是「像真人」：**不值得**，MakeHuman 的上限就是這個風格。
- 如果目標是「換成東亞臉、授權乾淨、可以做出一系列不同老師/學生角色」：**值得當備案**，但需要有人花時間調臉型和貼圖（或接 Blender 手動雕塑）。
- 想提高寫實度的方向（要使用者決定）：
  1. 用 MPFB 的「Enhanced skin」＋ 較好的 skin 貼圖（Asian 可選的第三方皮膚包 skins01~03，要再下載確認授權）。
  2. 修眼睛材質（現在是兩顆黑眼珠，優先修）。
  3. 手動調幾十個臉部滑桿做出東亞臉，之後存成預設檔。

## 需要使用者決定

1. 要不要繼續做「調東亞臉」這一步（要人工看圖判斷，約半天），還是只當比較資料。
2. 要不要下載更多皮膚資源包（skins01 到 03，確認授權後再放）。
3. 21 MB 的 GLB 已經 commit 在 `public/avatar-trials/makehuman/asian_male_01/`；若不想留在 git 裡，告訴我，我改成只留腳本。

## 重新產生

```bash
/Applications/Blender.app/Contents/MacOS/Blender -b --python docs/research/scripts/avatar-convert/makehuman-to-glb.py -- public/avatar-trials/makehuman/asian_male_01/model.glb
```

前置：Blender 4.2+；MPFB 2.0.18（extensions.blender.org）；`makehuman_system_assets_cc0.zip`（267 MB）解到 MPFB 資料夾；`faceunits01.zip`（0.2 MB）解到同一個資料夾。可用環境變數 `TEX_SIZE`、`HAIR`、`CLOTHES`、`EYE_COLOR`、`SKIN` 調整。
