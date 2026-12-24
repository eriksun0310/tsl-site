# 線上角色產生器與角色庫調查

調查日期：2026-12-24。範圍：Mixamo、Avaturn、Character Creator（Reallusion）、Ready Player Me、Avatar SDK MetaPerson，以及順帶查到的 Quaternius、Daz 3D。
判斷標準：產生的角色檔（GLB）能不能隨公開、可能營利的網站散布給訪客（播放器會讓瀏覽器下載整個模型檔）；技術上有沒有完整手指、ARKit 表情。
注意：以下是讀條款後的整理，不是法律意見；標「未驗證」的是沒讀到原文。

## 結論

| 服務 | 結論 | 主因 |
|---|---|---|
| Ready Player Me | 不可用 | 2026-01-31 已停止服務 |
| Mixamo | 灰色，不建議直接用 | 免費、可商用，但明文禁止散布原始角色檔；網站直接送 GLB 給訪客等於散布 |
| Avaturn | 灰色，要先寫信取得書面同意 | 條款自相矛盾；模型 IP 歸 Avaturn；要通知並附連結；違反賠償下限 100 萬美元 |
| Character Creator | 要付費且不可用 | 試用版無商用；EULA 禁止讓訪客取得模型檔；沒有 GLB 輸出 |
| Avatar SDK MetaPerson | 不確定 | 沒找到允許對公眾提供檔案的條款，且須通知、可能要拆帳 |
| Daz 3D | 不可用 | EULA 禁止讓使用者取得原生格式內容 |
| Quaternius | 灰色 | 可商用，但禁止當成素材重新散布；公開網站送 GLB 沒有明確許可。風格偏遊戲，不像真人 |

沒有任何一個服務能明確回答「可以把模型檔放在公開網站讓人下載（瀏覽器載入）」。因此沒有取得角色、沒有放進 `public/avatar-trials/generators/`。

## 播放器需要什麼（讀自 `src/player/avatar.ts`、`src/player/ik.ts`）

- 骨頭名稱是 Rocketbox（3ds Max Biped）：`Bip01_Pelvis`、`Bip01_Spine`、`Bip01_Spine1`、`Bip01_Neck`、`Bip01_Head`、`Bip01_LEye`、`Bip01_REye`、`Bip01_{L,R}_UpperArm`、`_Forearm`、`_Hand`，手指 `Bip01_{L,R}_Finger0..4`（近節無後綴、中節 `1`、遠節 `2`）。找不到骨頭會直接丟錯。
- 表情用 morph target 名稱對照（`EyeBlinkLeft`、`EyeBlinkRight` 等 ARKit 名稱）；沒有也不會壞，只是沒表情。
- 材質只取 `map`、`normalMap`；網格名稱含 `head` 的材質會用皮膚參數。
- 轉換對照（Mixamo 與 Avaturn 都是 Mixamo 骨架 `mixamorig:*`，可用同一份表）：Hips→Pelvis、Spine→Spine、Spine1/2→Spine1、Neck、Head、LeftEye/RightEye→LEye/REye、LeftArm→L_UpperArm、LeftForeArm→L_Forearm、LeftHand→L_Hand、LeftHandThumb1/2/3→Finger0/01/02（Index→1、Middle→2、Ring→3、Pinky→4）。因為都沒有可用的角色，沒有寫轉換腳本，本 session 沒有在 `docs/research/scripts/avatar-convert/` 放檔案。
- Mixamo 骨架的骨軸方向和 Rocketbox 不同，改名之後 IK 的「靜止姿勢彎曲量」補償（`Joint.off`）要重新驗證，不是改名就好。

## Ready Player Me：不可用

- 2025-12 Netflix 收購，TechCrunch 報導「2026 年 1 月 31 日結束服務，包含線上角色建立工具」：https://techcrunch.com/2025/12/19/netflix-acquires-gaming-avatar-maker-ready-player-me/
- 從本機環境連 readyplayer.me 解析失敗，與停止服務相符（不是官方證明）。
- 無法再產生新角色，不用評估授權。

## Mixamo（Adobe）：灰色，不建議

- 條款位置：Adobe 說明頁 https://helpx.adobe.com/creative-cloud/faq/mixamo-faq.html（我這邊抓取被 403 擋，沒讀到原文）；社群置頂 FAQ 引述原文：https://community.adobe.com/questions-696/mixamo-faq-licensing-royalties-ownership-eula-and-tos-589400 （原貼文 2022-09-29，部分內容可能過時）。一般條款 https://www.adobe.com/legal/terms.html。
- 授權（取自社群貼文轉述，需對照 helpx 原文）：可免費、免版稅用於商業與非商業專案；不需標示來源；不能散布原始角色與動作檔（"may not distribute the files to customers or non-team members"）；不能拿來訓練機器學習模型。
- 對本專案：網站要把 GLB 送到訪客瀏覽器，貼文中沒有明確回答網頁情境，志工回覆認為「被抽出檔案可能算散布」，Adobe 員工沒有回覆。風險是灰色。
- 免費方案：需 Adobe ID（登入、註冊由使用者自己做）。輸出 FBX／DAE（沒有直接 GLB，要自己轉）。
- 骨架：`mixamorig:` 前綴，手指有（每指 3 節），臉部只有眼睛骨，沒有 ARKit blendshape（Mixamo 內建角色無表情形狀，未驗證，依常識判斷）。
- 外觀：預設角色偏遊戲風；沒有東亞臉孔選項。
- 結論：技術上要自己補表情、授權灰色、臉不像真人。不推薦。

## Avaturn：灰色，須先書面取得同意

- 條款：https://docs.google.com/document/d/e/2PACX-1vT5_TR6-MNs29LqI-LLKHvIKHVE0iluuapOpHODGRVDaqyfuCsEgaiE3ZIliI1-FN_-9rxJZ3iVo_jJ/pub （最後更新 2023-01-26，網站頁尾連到它；avaturn.me/terms 是 404）。價格頁 https://avaturn.me/pricing 只列 PRO 每月 800 美元，沒有免費消費者方案。
- 第 4 節「Usage」：商用需先寄信通知 hello@avaturn.me 並附專案連結；PRO 僅限 2021 年後成立、年營收低於 100 萬美元的新創；替第三方整合需企業授權；要附 Avaturn 連結；"the Avatar itself" 的智慧財產權歸 Avaturn。
- 第 7 節「Limited License」：只給個人使用，禁止販售、轉售、商用、散布與公開展示 user 3D models (avatars)；違反賠償下限 100 萬美元。第 4 節與第 7 節互相衝突，條款沒有調和。
- 文件說明（https://docs.avaturn.me/docs/what-is-avaturn/）：透過開發者入口 developer.avaturn.me 整合 SDK 可免費、不限數量。消費者網站版（hub.avaturn.me）的免費額度與是否需登入：未驗證。
- 技術：官網稱附標準人形骨架、ARKit blendshape 與 visemes，相容 Mixamo 動畫；GLB 輸出，另有 GLB 轉 FBX／VRM 的說明頁。文件分兩種身體：T1 靜態臉（沒有表情），T2 才有 ARKit 與 visemes。手指骨、骨頭命名、東亞臉孔品質：未驗證（官方只說從照片產生擬真角色）。
- 結論：技術上最接近需求（照片產生、ARKit 表情），但授權要先寄信給 Avaturn 並取得書面回覆，才能放 GLB。可以當「使用者願意寄信」的備案。

## Character Creator（Reallusion）：要付費，不可用

- 條款：內容授權 https://www.reallusion.com/license/content.html （2026-11-01 更新）、EULA https://www.reallusion.com/Content/EULA/EULA.htm。
- 免費：只有 CC5 30 天試用（下載頁），試用版沒有商用（比較表商用欄試用版為空），影片輸出 720p 浮水印、匯出受限。沒有永久免費版。
- 授權：2.1(A) 影像與影片可以販售與散布；2.1(B) 遊戲、App 只有在內容「完整整合、編譯或封裝」且使用者無法取出獨立素材時才可散布；禁止「make available」給第三方；6.3 禁止讓終端使用者能取出 3D 網格的部署架構。網頁 3D 播放器等於把網格送給訪客，不符。
- 技術：輸出 OBJ、FBX、USD，沒有 GLB；臉部有 Standard、Extended、HD 等 profile，ARKit 名稱未驗證。Headshot 3（照片產生臉）$149–199，且需要 AI 點數。
- 結論：不可用。

## Avatar SDK MetaPerson：不確定

- 條款：https://www.avatarsdk.com/eula/ （Itseez3D）。首頁稱第一個角色免費，可輸出 GLB／glTF／FBX，之後用點數。
- 3.1 只授權「建立 3D 物件與影像」；若要把角色授權或賣給第三方須書面通知，可能要拆帳；帳號限企業。沒找到允許對公眾提供模型檔的字句。ARKit 與手指：未驗證。
- 結論：授權不明，需書面確認，不建議優先。

## 順帶查到

- Daz 3D：標準 EULA https://www.daz3d.com/eula 第 1.0 節禁止轉讓或散布內容；互動版附錄要求內容不能以原生格式讓終端使用者取得。不可用。
- Quaternius：Asset License v1.0（2026-08-28）https://quaternius.com/license.html 可商用不需標示，3(a) 禁止當素材單獨散布，但不限制「包含素材的完成品」。公開網站送 GLB 屬灰色，且風格是遊戲低面數，不像真人。
- VRoid Studio、MakeHuman、MetaHuman：本次沒讀到原文（我自己組的網址 404／403，MetaHuman 要登入）。這兩個方向另有 session 在處理（avatar-vrm、avatar-makehuman），這份不下結論。

## 給使用者的決定

1. 沒有任何線上產生器能直接過關。授權最乾淨的方向仍是 CC0／MIT 類來源（MakeHuman 輸出、Rocketbox、CC0 模型庫），建議以其他 session 的結果為主。
2. 若仍想用 Avaturn：需要使用者寄信給 hello@avaturn.me，說明是公開教學網站、會把 GLB 隨網站散布，取得書面同意；並自行登入 Avaturn 產生角色（我不會替使用者登入或同意條款）。
3. Mixamo：若願意承擔灰色風險，需要使用者自己用 Adobe ID 登入下載；我不建議。

## 沒做的事

沒有下載、註冊或登入任何服務，沒有取得角色模型，沒有截圖、沒有跑測試頁，因為沒有授權可行的候選。
