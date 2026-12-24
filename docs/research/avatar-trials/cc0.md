# 角色試用：CC0 / CC-BY 現成角色（Sketchfab、Poly Haven、Quaternius、Kenney）

日期：2026-12-24。目標：找比 Rocketbox Male_Adult_20 更像真人的現成角色，授權要能放在公開網站。

## 結論

- 這條路找不到「更寫實」的角色。能合法下載、又有完整手指的 CC0 角色只有 Quaternius「Universal Base Characters」，風格是遊戲用的風格化人形，比 Rocketbox 不像真人。
- 這個角色能在測試頁正常播放動作（手指會動，`wo`、`ni`、`ta` 都檢查過），但沒有表情形狀（morph target），也沒有頭髮和衣服（標準免費版是裸上身、光頭）。
- 不推薦取代 Rocketbox。若只要「授權最乾淨」才值得考慮。

## 搜尋結果

| 來源 | 結果 |
|---|---|
| Sketchfab | 用 API 查 `license=cc0 & downloadable=true`，人形角色只有幾個奇幻風格（Stuffin3D 的 Warrior、Cleric、Paladin，約 3 萬面，無骨架）。CC-BY 的寫實角色不少，但下載一定要登入 Sketchfab 帳號，我不能替使用者登入，所以沒試。 |
| Poly Haven | 沒有可動的人形（只有掃描模型、HDRI、材質）。 |
| Kenney | 角色是低面數方塊風格，沒有手指骨架，不合格。 |
| Quaternius | Universal Base Characters 合格（見下）。其他 Quaternius 包（Ultimate Modular 系列）是低面數卡通風，沒有手指，沒下載。 |
| 付費或授權不明 | CGTrader、RenderHub、Superhive 上的寫實 ARKit 角色多為專屬授權或「No AI」授權，不可用。 |

## 候選

### 1. Quaternius Universal Base Characters（Superhero Male / Female）

- 網址：https://quaternius.com/packs/universalbasecharacters.html 、下載頁 https://quaternius.itch.io/universal-base-characters
- 授權：CC0 1.0，不需署名。原文位置：壓縮檔內 `License_Standard.txt`（寫著「CC0 1.0 Universal (CC0 1.0) Public Domain Dedication」），網站頁面也標 License: CC0。
- 下載版本：Standard 免費版 zip，122 MB（只含 2 個角色、5 種髮型）；專案只收轉好的 GLB。
- 轉出檔案：`public/avatar-trials/cc0/quaternius-male/model.glb`（約 0.86 MB）、`public/avatar-trials/cc0/quaternius-female/model.glb`（約 0.91 MB）。貼圖縮到 1024 並轉 WebP。
- 骨架：UE 風格（pelvis、spine_01–03、neck_01、Head、clavicle、upperarm、lowerarm、hand）。每手 5 指、每指 3 節＋1 個末端葉骨頭，每手 15 節，符合需求。沒有眼睛骨頭、沒有表情形狀。
- 外觀：肌肉型「超級英雄」比例，皮膚和臉是風格化手繪貼圖，光頭、裸上身（男）或內衣（女）。眉毛顯示為白色（播放器的材質轉換只保留貼圖，沒套用眉毛顏色）。
- 表情：沒有 morph target，所以 `faceMorphWeights` 的眉毛、眼睛、嘴型全部沒有效果（播放器不會壞，只是臉不動）。頭部轉動和點頭是骨頭驅動，仍可用。
- 轉檔難度：低。只需要改骨頭名稱、補兩個眼睛骨頭，腳本是 `docs/research/scripts/avatar-convert/rename-bones.mjs`。注意原始 glTF 引用了不存在的 `T_Eye_Normal_png.png`、`T_Hair_1_Normal_png.png`，要先把同名的 `.png` 複製成這個檔名才能讀（腳本不處理，見下方重現步驟）。
- 載入速度：本機 swiftshader 下，從開頁到截圖就緒約 2.6 秒，跟 Rocketbox 一樣（受固定等待時間影響，沒有顯著差異）；檔案小得多（Rocketbox 的 `public/avatar/male_adult_20.glb` 大很多）。
- 動作：`?word=wo`、`?word=ni`、`?word=ta` 都能出畫面、手指彎曲和指向方向正確。注意：測試台只收 `contracts/fixtures` 的詞（`wo`、`ni`、`ta`），`hao`、`duibuqi` 不存在於測試台，所以沒測。

#### 截圖（「對方視角」`shot-front`，`?t=1`）

- 現有 Rocketbox：`img/cc0-rocketbox-ta.png`
- Quaternius 男：`img/cc0-quaternius-male-ta.png`
- Quaternius 女：`img/cc0-quaternius-female-ni.png`

![Rocketbox](img/cc0-rocketbox-ta.png)
![Quaternius 男](img/cc0-quaternius-male-ta.png)
![Quaternius 女](img/cc0-quaternius-female-ni.png)

#### 跟現有 Rocketbox 比較

| 項目 | Rocketbox Male_Adult_20 | Quaternius 男 |
|---|---|---|
| 寫實度 | 真人貼圖、有衣服和頭髮 | 風格化、光頭裸上身 |
| 手指 | 15 節 | 15 節 |
| 表情形狀 | 有（ARKit 名稱） | 沒有 |
| 授權 | MIT | CC0 |
| 檔案大小 | 較大 | 約 0.9 MB |

### 2. Sketchfab CC-BY 寫實角色（未實測）

需要使用者登入 Sketchfab 才能下載。若使用者願意在內建瀏覽器登入，可以再找（CC-BY 要在網站標示作者、作品名、來源連結和授權）。目前沒有挑出具體模型。

### 3. 沒有第三個合格候選

Poly Haven 與 Kenney 不合格，其他 Quaternius 包沒有手指。

## 重現轉檔

```bash
# 暫存資料夾裝套件（不動專案 package.json）
mkdir -p /tmp/gltf-tools && cd /tmp/gltf-tools && npm init -y && npm i @gltf-transform/core @gltf-transform/functions sharp
# 解壓 Standard zip 後，進 "Base Characters/Godot - UE"，把缺的貼圖補成 gltf 引用的名稱：
#   cp T_Eye_Normal.png T_Eye_Normal_png.png ; cp T_Hair_1_Normal.png T_Hair_1_Normal_png.png
GLTF_TOOLS_DIR=/tmp/gltf-tools node docs/research/scripts/avatar-convert/rename-bones.mjs \
  Superhero_Male_FullBody.gltf public/avatar-trials/cc0/quaternius-male/model.glb 1024
```

測試網址：`http://localhost:5173/src/player/harness/index.html?word=wo&t=1&cam=shoulder&avatar=/avatar-trials/cc0/quaternius-male/model.glb`

## 需要使用者決定

1. 是否接受「這條路找不到更寫實的」：建議把力氣放在其他來源（例如 MakeHuman、VRM、角色產生器）。
2. 若想繼續找 Sketchfab CC-BY 寫實角色，需要使用者在內建瀏覽器登入 Sketchfab。
