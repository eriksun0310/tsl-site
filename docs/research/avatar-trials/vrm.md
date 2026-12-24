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

---

# 追加：VRoid 官方範例（AvatarSample_D、E、F，CC0，動漫風）

## 授權與來源

- 來源：[OpenGameArt「VRoid Studio CC0 models」](https://opengameart.org/content/vroid-studio-cc0-models)，作者 VRoid Project，頁面標示 CC0，並說明這些是 VRoid 早期版本明確釋出為 CC0 的範例（A 到 C 條款較嚴，沒收錄）。頁面連到 VRoid 官方條款文章，該文章我這邊 403 打不開，**官方原文沒有核對到**。
- 檔案內建的授權欄位也寫：任何人可用、可商用、可再散布、不需標示作者（`redistribution=allow`、`credit=unnecessary`），和頁面說法一致。
- 使用者已同意下載 D、E、F 三個（G 沒下載）。VRM 0.x，原檔約 14 到 18 MB，轉檔後差不多：

| 範例 | 角色 | 轉檔後 |
|---|---|---|
| sampled（AvatarSample_D） | 千駄ヶ谷渋，短髮制服少女 | 16.8 MB |
| samplee（AvatarSample_E） | ビビ，粉色短髮洋裝少女 | 17.9 MB |
| samplef（AvatarSample_F） | ヴィータ | 14.1 MB |

模型檔：`public/avatar-trials/vrm/sampled|samplee|samplef/model.glb`。`samplef` 只轉檔、載入沒有錯誤，**沒有看過截圖**。

## 轉檔改了什麼

`vrm-to-glb.mjs` 加了：VRoid 本來就有 `leftEye`／`rightEye` 骨頭，直接改名；表情把 `Fcl_*` 對應成 ARKit 名稱。

- 眉：`BRW_Surprised`→BrowInnerUp／BrowOuterUp 左右，`BRW_Angry`→BrowDown 左右
- 眼：`EYE_Surprised`→EyeWide，`EYE_Joy`→EyeSquint（笑眼當瞇眼），`EYE_Close_L/R`→EyeBlink
- 嘴：`MTH_A`→JawOpen，`MTH_U`→MouthPucker，`MTH_O`→MouthFunnel，`MTH_Fun`→MouthSmile，`MTH_Sorrow`→MouthFrown／Stretch，`MTH_Angry`→MouthPress

轉出的 GLB 確認有這 22 個形狀名稱，也有 Bip01_LEye／REye 與 30 根手指骨頭。**表情在畫面上有沒有動，沒有驗證成功**：`?expr=surprised` 的截圖和不加參數的完全相同，我沒查出原因（可能是測試頁定格時間或參數沒生效），別當作已驗證。

## 手指（最重要）

`?word=ni&t=1.4` 的手部特寫（對方視角）：

- 每指 3 節，而且有獨立的手指幾何，指節、指甲看得出來。D 和 E 都一樣。
- 清楚度和現有 Rocketbox 接近：Rocketbox 的手指更寫實、有皮膚質感；VRoid 的手指較細、輪廓乾淨，單看食指伸直的形狀同樣清楚。
- 之前的 rose 重看特寫，其實四指也是分開的，但很粗、像手套，邊緣是多邊形；VRoid 明顯細緻很多。

特寫圖：`vrm-img/hand-vroid-d.png`、`hand-vroid-e.png`、`hand-rose.png`、`hand-rocketbox.png`；全身：`vroid-d-ni.png`、`vroid-e-ni.png`。

## 缺點

- **顏色偏白、過曝**：頭髮、皮膚被打成近乎全白（D 的銀髮和皮膚最明顯，E 的洋裝也偏白）。原因是播放器 `avatar.ts` 把材質換成只用貼圖的一般材質，VRoid 的卡通（MToon）光影與底色被丟掉，貼圖本身又偏亮。我試過在轉檔時調暗底色，沒有效果（播放器不讀底色），已移除。要改善得動 `src/player/avatar.ts`（例如降低光照或對 VRoid 角色另外處理材質），不是我的資料夾，所以沒改。
- **檔案很大**：14 到 18 MB，約是 rose 的 7 倍，因為每個角色有 27 張以上的貼圖。上線前需要壓縮或合併貼圖。
- **風格是動漫少女**：不是真人，也沒有男性範例可選（D 到 G 都是少女角色）。
- 眼睛是貼圖加專用網格，眨眼靠形狀；戴 eyeExtra 等額外網格沒處理。

## 結論

- 最好的是 **AvatarSample_D 或 E**：手指清楚、獨立、數量對，授權 CC0。D 偏寫實一點的制服少女，但過曝最明顯；E 顏色比較不容易過曝。
- 如果使用者要的是「手指自然、動漫風」，這條路可行，但要先決定：(1) 是否讓人去處理播放器的材質與光照，解決偏白；(2) 檔案大小要壓；(3) 表情是否真的動要再驗證。
- 如果使用者要的是「像真人」，VRM 路線仍然不推薦。
