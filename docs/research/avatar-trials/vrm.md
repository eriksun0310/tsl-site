# 角色試用：VRM 格式（免費、CC0）

結論先講：**能載入、能播放動作，但風格是低多邊形卡通，不是真人，不推薦取代現有的 Rocketbox 角色。**

## 試了哪些

來源是 [ToxSam/open-source-avatars](https://github.com/ToxSam/open-source-avatars)（登錄表）裡的 100Avatars R1（作者 Polygonal Mind）。
登錄表標示 CC0 1.0，兩個檔案的 VRM 內建授權欄位也都寫 `licenseName: CC0`、`allowedUserName: Everyone`、`commercialUssageName: Allow`，可公開網站使用與再散布。

| 角色 | 原檔 | 轉檔後 | 風格 |
|---|---|---|---|
| rose（057 Rose） | 2.40 MB | 2.39 MB | 卡通海盜女性，帽子、條紋上衣 |
| polydancer（021 Polydancer） | 1.24 MB | 1.23 MB | 抽象卡通人物，錐形頭 |

原本還想找 VRM Consortium 官方範例與 VRoid 的 CC0 範例（AvatarSample_D 到 G，動漫風）。OpenGameArt 回 403、官方範例的授權在檔案內才看得到，沒法在下載前確認，所以沒下載。這兩個都是動漫／卡通風，預期也比 Rocketbox 不像真人。

模型檔：`public/avatar-trials/vrm/rose/model.glb`、`public/avatar-trials/vrm/polydancer/model.glb`。

## 測試結果

測試頁：`/src/player/harness/index.html?word=wo&t=1&cam=shoulder&avatar=/avatar-trials/vrm/rose/model.glb`

- 載入：沒有 console 錯誤。在 headless swiftshader 下頁面約 2 到 4 秒進入可截圖狀態（含等待 4 秒，不是精確載入時間）。
- 手臂 IK、臉朝向、縮放、位置圈：正常。`wo`、`ni`、`ta` 動作都能播放，手會到正確位置。
- 手指：骨頭有（每指 3 節，符合需求），但模型的手是低多邊形「手套」形，手指沒有獨立的幾何，看起來像一塊，彎曲效果不明顯。手形（例如只伸食指）在這種模型上看不出來，**不適合教手語**。
- 臉部表情：VRM 只有口型與眨眼（沒有眉毛、眼睛寬窄、嘴角）。轉檔時只對應了嘴張開、嘟嘴、微笑、閉嘴、眨眼；`BrowInnerUp`、`BrowDown`、`EyeWide`、`MouthFrown` 等沒有，所以疑問句挑眉、否定皺眉這類非手語語法的臉部訊號**做不出來**。這兩個角色的眼睛是畫在貼圖上。
- 測試頁的詞庫只有 `wo`、`ni`、`ta`，沒有 `hao`、`duibuqi`，所以用 `ni`、`ta` 驗證動作。

截圖（對方視角 `shot-front`）：

- `vrm-img/rose-wo.png`、`vrm-img/rose-ni.png`、`vrm-img/polydancer-ta.png`

## 和現有 Rocketbox 角色比較

| | Rocketbox Male_Adult_20 | VRM（rose／polydancer） |
|---|---|---|
| 像真人程度 | 寫實，但使用者覺得不夠像 | 卡通，更不像 |
| 手指 | 有獨立手指 | 手套形，看不出手形 |
| 臉部表情 | 完整 ARKit 形狀 | 只有口型與眨眼 |
| 檔案大小 | 較大 | 1 到 2.4 MB，輕 |

## 轉檔步驟

腳本：`docs/research/scripts/avatar-convert/vrm-to-glb.mjs`（用 gltf-transform，套件裝在暫存資料夾，沒動專案 package.json）。

1. 這批 VRM 是 0.x，骨架是 Mixamo 命名。腳本讀 VRM 的 humanoid 對照，改名成 `Bip01_*`（含每指 3 節）。
2. VRM 沒有眼睛骨頭，補 `Bip01_LEye`／`Bip01_REye` 空節點（位置由頭骨與腳尖方向估算）。播放器靠它判斷臉朝向。
3. 表情形狀：`vrc_v_aa`→JawOpen、`ou`→MouthPucker、`oh`→MouthFunnel、`pp`→MouthPress 左右、`ee`→MouthSmile 左右、`vrc_blink`→EyeBlink 左右；其他口型丟掉。
4. VRM／MToon 擴充被丟掉，改成一般 PBR（播放器本來就會換材質）。

## 給使用者的結論

- 最好的是 rose，但仍是卡通風。VRM 路線的免費角色以動漫／卡通為主，**這條路不太可能解決「不像真人」**。
- 如果要試 VRoid 的 CC0 範例，仍是動漫風，且臉部形狀名稱是 Fcl_*，要另寫對應；想試請告訴我。
