# 台南手語詞彙：做動作的規矩（給做 units/u<單元>.mjs 的人）

資料：`docs/research/tcmb-signs.json`（國家文化記憶庫，CC BY 3.0 TW，台南手語，李仰豪原話、吳家瑜演示）。
看某單元的詞和文字說明：`node docs/research/scripts/tcmb-gen/show.mjs 800`（專案根目錄執行）。
範例：`units/u811.mjs`（已做好）；更多範例（別的辭典，寫法同）在
`~/Library/Application Support/Claude/side-session-notes/local_0632eca5-167a-4786-aade-6db6fd294336/V5-generator/units/`（看 u752.mjs、u600.mjs）。
工具：`kit.mjs`、`common.mjs`（先全部讀完再寫，不長）。

## 檔案格式
```js
import { P, build, SH, at, mv, sh, circle, seq, pair, mirror, RESTL, BODY, touchAt, away, follow, nAt, SHP, OK, splice } from '../common.mjs';
export const viewpoint = '一句話：這個單元看哪裡（手的位置、手形…）';
export const words = {
  657688: { mv: () => build({ path: [...], hold: 0.5 }), note: '（選填）我哪裡猜了' },   // key = tcmb id
};
```
- 每個詞一個 key（tcmb id，數字）；欄位 `mv`（動作函式，必填）、`zh`（選填：詞名，預設取標題第一個，網站已有同名時一定要改，例「看（台南）」）、`hands`（'one'|'two'，預設看說明有沒有「雙手」）、`conf`（選填：易混淆詞的 tcmb id 陣列，同單元）、`note`（選填：動作哪裡是猜的）、`spatial: true`（左右有語法意義才寫）。
- 做不出來的詞：不要寫進 words，在你的回報裡列出 id、詞、原因（例：需要網站沒有的臉部形狀、說明太模糊）。

## 做法
1. **只照「動作說明」那段文字做**，不要用你對這個詞的印象補細節；文字沒寫的（例如手形的無名指、掌心方向）用最自然的預設，並寫在 `note`。不要看影片、不要查別的辭典。
2. 「一手…另一手…」：一手＝慣用手（右手座標，`d`），另一手＝輔助手（`n`，**左手的真實座標**，x 為正）。兩手同樣動作用 `pair(a)`（輔助手鏡像）。
3. 座標：原點兩肩中點；x 負＝角色右邊、y 上、z 前（面對對方）。身前常用 `[x,-0.05~-0.1,0.25~0.32]`；臉部座標見 `BODY`（嘴、鼻、眼、太陽穴、額頭、臉頰、下巴、胸、肚子）。手碰身體某處用 `touchAt(BODY.x, …)`。
4. 手形：`SH`（point 食指、fist、open、flat、thumb 拇指伸直、L、Y、pinky、V、H、three、four、bent、C、O、hook、pinch）、`SHP`（claw、hook2、hook3、tm、tif、thumbOut、cupped、mid）、`OK`（拇指食指成圈、其餘三指伸直）。要別的手形就直接寫 `{thumb, index, middle, ring, pinky, spread}`（0 伸直、1 全彎、`[根,中,末]` 弧度）。
5. 重複動作（「數次」）寫 3 次以上；畫圈用 `circle()`；兩個位置來回用 `seq()`。
6. 表情：說明有寫才加，`face: [[相對時間, 'happy'|'sad'|'emphasis'|'negation'|'surprised'|'question-yn'|'question-wh', 強度]]`；皺眉、鼓頰、吸頰、嘟嘴這類角色沒有的臉部形狀不要硬做，在 `note` 寫「說明有{皺眉}，角色沒有這個臉部形狀，只做手」。
7. 一個詞的動作總長 1.5–3 秒；`build` 的 `hold` 0.3–0.6。

## 產生、檢查、看圖（只動自己的單元，不要碰別人的檔案和 src/content 其他地方）
```bash
node docs/research/scripts/tcmb-gen/gen.mjs 800        # 寫 signs/unit-800.json、lessons/800-*.json、units/vocab-tainan-800.json
npm run validate-content 2>&1 | grep -E "錯誤|error|通過" | head
docs/research/scripts/tcmb-gen/snap.sh 800 3            # 拍每個詞中間一格「對方視角｜我的視角」，拼成 /tmp/tcmb/shots/800.png，用 Read 看
```
- dev server 已經在 http://localhost:5173 跑著（別啟動新的、別關掉）。
- 看圖時逐詞對照文字說明：手形、手的位置、兩手分工、手心朝向。不對就改 `mv` 再跑一次。改到每個詞「大致照文字」為止；不用追求完美，反正全部標「未審」。
- 不要跑 `npm run verify`、不要 git commit（由主 session 統一做）。
