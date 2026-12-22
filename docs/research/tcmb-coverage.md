# 國家文化記憶庫「台灣手語」資料比對與覆蓋

> 產生：`node docs/research/scripts/tcmb-compare.mjs`；資料：`docs/research/tcmb-signs.json`（抓取日 2026-12-22，只抓文字，沒下載影片或圖片）。
> 授權：文字內容 CC BY 3.0 TW（<https://creativecommons.org/licenses/by/3.0/tw/>）。台南手語，李仰豪 原話、吳家瑜 演示，啟妍有限公司 建檔。

## 抓取結果

| 項目 | 數量 |
|---|---:|
| 抓到的條目（臺灣手語詞彙＋手形名稱） | 509 |
| 其中授權是 CC BY（文字） | 509 |
| 非 CC BY 而跳過 | 0 |
| 詞彙（臺灣手語詞彙） | 454 |
| 手形名稱（台灣手語手形名稱） | 55 |

- 手形名稱的「圖片」授權是 CC BY-NC，**我們不用圖片**；文字說明（contentLic）是 CC BY，所以只用文字。
- 搜尋結果裡另有「李仰豪老先生談…」訪談影片約 90 筆、聾人電影節、輔具等條目，不是詞彙，沒有收。另有 2 筆「僅限公開瀏覽」的紀錄片條目不是 CC BY，已跳過（`.tcmb-progress.json` 的 skipped 記錄於第一輪抓取，不在最終檔）。

## 分類

| 類別 | 詞數 |
|---|---:|
| 網站已有的詞（詞名相同） | 179 |
| 網站還沒有的新詞 | 275 |
| 手形名稱 | 55 |

### 新詞的處理

- 做成新單元（單元 800–812，台南手語）：**229 個詞入單元計畫，其中 229 個已做出動作**。
- **不做**（48 個）：
  - 方向動詞的人稱變化形（人稱和方向已經寫死在詞裡，不是獨立的詞）：打電話給某人、告訴我、給你、她來、教我、尊敬她、幫忙他、問我、錢給他…
  - 同一個詞的重複條目（保留第一條，其餘算變體）：嘉義、台南、長女、講電話、看、觀摩、快樂、第一、第二…

  清單（id｜詞）：657671｜打電話過去；657680｜人四處走動；657685｜告訴我；657706｜遇到；657711｜給你；657713｜她來；657733｜一堆（東西）給他；657745｜他對於我；657746｜教我；657750｜尊敬她；657753｜收入；657756｜幫忙他；657757｜我對於他；657764｜人去了又回；657766｜給我飯吃；657782｜別人打量我；657784｜別人看我；657807｜問我；657815｜第二；657823｜持槍射擊；657826｜（人）被抓；657874｜幫我；657877｜長女；657900｜給我；657908｜人從地面鑽出；657912｜房屋半傾；657916｜車開過去；657923｜嘉義；657928｜甜；657930｜第一（個、項、條；657932｜搬離；657933｜台南；657963｜搬來這裡；657988｜她到處去；657995｜錢給他；658014｜問他；658029｜人出去；658050｜空盪；658053｜看；658054｜跟眾人一起；658062｜講電話；658067｜告訴他；658070｜打電話；658072｜一起長大；658163｜觀摩；658165｜一筆/袋錢給他；658177｜這三個；658191｜快樂
- 計畫了但沒做出動作的（0 個）：無
- 說明只寫「A＋B」而零件不在網站上的詞：本批資料的說明都是直接描述手的動作，沒有這種寫法，所以沒有因此跳過的詞（「一個禮拜＝天＋七」這種有標「複合詞」的，說明也同時寫了完整動作，照動作做）。

## 手形名稱（55 個）

單元 50 的 12 個「待查」手形：手、句、隻、副、童、筆、臂、資、夕、高、土、秀。
- **補上 4 個**：手、隻、童、筆（照手形名稱說明做動作，source 改成詳細頁網址）。
- **仍待查 8 個**：句、副、臂、資、夕、高、土、秀 — 這批資料沒有這 8 個手形名稱。

其餘手形名稱（網站單元 50 已有動作的，來源是中正辭典）：本批資料可以當第二出處對照，沒有改動。手形名稱全部列表：

零（658210）、萬（658211）、呂（658212）、鳥（658213）、鴨（658214）、拳（658215）、薑（658216）、男（658218）、兄（658219）、姊（658220）、女（658221）、千（658222）、蟲（658223）、很（658224）、像（658225）、難（658226）、隻（658229）、棕（658230）、筆（658231）、欠（658233）、博（658234）、民（658235）、騙（658236）、語（658238）、百（658240）、虎（658241）、守（658242）、飛機（658243）、童（658244）、錢（658245）、借（658246）、胡（658247）、同（658248）、瓜（658249）、果（658250）、手（658251）、手L（658252）、方（658253）、紳（658254）、的（658256）、菜（658259）、五十（658282）、一（658285）、六（658289）、六十（658292）、二（658295）、二十（658299）、七（658300）、三（658303）、八（658304）、八十（658306）、四（658307）、四十（658309）、五（658311）、九（658312）

## 網站已有的詞（179 個）與台南變體

兩邊的文字說明寫法不同（網站既有詞有的是中正辭典原文、有的是摘要），自動比對只能抓「字面差很多」的。**以下 104 個字面相似度 < 0.15，可能是台南手語打法和網站的詞不同（台南變體）**，沒有逐一對影片確認，也不改原詞；其餘 75 個字面接近，視為同一個比法。

| 詞 | 台南手語（tcmb）| 網站目前的說明 | 網址 |
|---|---|---|---|
| 回憶 | 一手食指直伸、餘四指收握，指尖朝上，拳心朝對側，指尖輕點太陽穴後，抖動食指同時向上移動。 | 雙手拇指伸出，置於肩上，交替往後重複。 | [657822](https://tcmb.culture.tw/zh-tw/detail?id=657822&indexCode=Culture_Media) |
| 鄰居 | 雙手五指直伸併攏，斜置，指尖相接。後同時向下移動，同時雙手張指彎曲。 | 房子+處。 | [657969](https://tcmb.culture.tw/zh-tw/detail?id=657969&indexCode=Culture_Media) |
| 太太 | 一手拇指直伸、拳心朝對側；一手小指直伸、拳心朝內，小指與拇指輕碰後移至略上方位置，再輕微搖晃數次。 | 結婚+女生。 | [657993](https://tcmb.culture.tw/zh-tw/detail?id=657993&indexCode=Culture_Media) |
| 不能 | 雙手握拳，上下相疊，上方拳頭微微左右晃動，表情皺眉。 | 一手食指和拇指捏臉頰。 | [658036](https://tcmb.culture.tw/zh-tw/detail?id=658036&indexCode=Culture_Media) |
| 醫 | 一手五指直伸、四指併攏，曲掌，四指指尖搭在另一手腕上。象中醫把脈之動作。 | 醫+男。 | [658108](https://tcmb.culture.tw/zh-tw/detail?id=658108&indexCode=Culture_Media) |
| 不知道 | 一手手心朝上，手背先輕觸胸口，指尖沿著胸口向下劃，同時手心翻轉朝內。反覆數次。同時搖頭表示否定。 | 一手五指伸直，指腹在胸前重複向上輕擦。 | [658170](https://tcmb.culture.tw/zh-tw/detail?id=658170&indexCode=Culture_Media) |
| 不要 | 一手食指與拇指指尖相連成圈，餘三指直伸，置於喉部，向前方移動，同時伸直食指與拇指。 | 雙手指背相觸，再向前打開。 | [658021](https://tcmb.culture.tw/zh-tw/detail?id=658021&indexCode=Culture_Media) |
| 不願 | 一手拇指與食指指尖相接成圈，餘三指收握，置於喉部，向前移動，同時拇指及食指伸直。 | 雙手指背相觸，再向前打開。 | [658012](https://tcmb.culture.tw/zh-tw/detail?id=658012&indexCode=Culture_Media) |
| 不管 | 雙手同時輕拍對側肩膀後，向外揮動。 | 一手手掌心朝下，由肩膀處重複往外劃出。 | [657758](https://tcmb.culture.tw/zh-tw/detail?id=657758&indexCode=Culture_Media) |
| 七 | 一手無名指及小指收握、餘三指箕張。 | 一手拇指，食指和中指伸直，掌心向內放於身前。 | [658082](https://tcmb.culture.tw/zh-tw/detail?id=658082&indexCode=Culture_Media) |
| 讀書 | 十指直伸併攏，雙手合併，象書籍之形，置於面前，做讀書貌。 | 雙手掌心向上相碰。 | [658172](https://tcmb.culture.tw/zh-tw/detail?id=658172&indexCode=Culture_Media) |
| 吃飯 | 一手五指直伸、四指併攏，曲掌，拇指與四指成垂直，置於嘴前，反覆轉腕使指尖靠近嘴巴數，象。 | 一手在嘴巴前做扒飯狀，另一手接近下巴做拿碗狀。 | [658193](https://tcmb.culture.tw/zh-tw/detail?id=658193&indexCode=Culture_Media) |
| 做朋友 | 雙手張指、掌心朝內，一手握著另外一手，上下晃動數次。 | 雙手相握輕搖。 | [658101](https://tcmb.culture.tw/zh-tw/detail?id=658101&indexCode=Culture_Media) |
| 放心 | 以一手掌心撫壓胸口，略吐口氣。 | 一手手背在胸前重複敲打另一手手背。 | [657777](https://tcmb.culture.tw/zh-tw/detail?id=657777&indexCode=Culture_Media) |
| 吃飯 | 一手五指張指彎曲，掌心朝上，置於面前；另一手五指直伸、四指併攏，曲掌，拇指與四指成垂直，置於嘴前、另一手掌上方，反覆轉腕使指尖靠近嘴巴數次。 | 一手在嘴巴前做扒飯狀，另一手接近下巴做拿碗狀。 | [657765](https://tcmb.culture.tw/zh-tw/detail?id=657765&indexCode=Culture_Media) |
| 學校 | 雙手五指直伸併攏，一手斜置不動，另一手轉腕劃圓後，與另一手指尖相接，呈「屋頂」狀。 | 一手傾斜，另一手由內向外繞一圈成房子狀。 | [657849](https://tcmb.culture.tw/zh-tw/detail?id=657849&indexCode=Culture_Media) |
| 朋友 | 雙手虎口交握，或繞圈或前後，微微晃動數次。 | 雙手相握輕搖。 | [658081](https://tcmb.culture.tw/zh-tw/detail?id=658081&indexCode=Culture_Media) |
| 飛機 | 一手拇指、中指及小指直伸、餘二指收握，掌心朝下，向斜上方移動。象飛機之外形。 | 一手食指和無名指彎曲，其餘伸直，向前移動。 | [657852](https://tcmb.culture.tw/zh-tw/detail?id=657852&indexCode=Culture_Media) |
| 情形 | 雙手五指箕張，掌心朝外，同時由左向右，畫一拋物線。 | 雙手掌心向外，在身前由一側往另一側，以半圓狀移動。 | [657691](https://tcmb.culture.tw/zh-tw/detail?id=657691&indexCode=Culture_Media) |
| 大概 | 雙手拇指及食指直伸，餘三指收握，拳心朝外，虎口相對；雙手略向兩側拉開後，掌心轉動朝上，同時張開五指。 | 兩手同時五指微彎，兩手相對，同時以下半弧的幅度擺動兩次。 | [657697](https://tcmb.culture.tw/zh-tw/detail?id=657697&indexCode=Culture_Media) |
| 不管 | 一手輕拍對側肩膀後，向外揮動，象將肩上之物拍除。 | 一手手掌心朝下，由肩膀處重複往外劃出。 | [657743](https://tcmb.culture.tw/zh-tw/detail?id=657743&indexCode=Culture_Media) |
| 清潔 | 一手五指直伸併攏、掌心朝上；另一手五指直伸併攏、掌心朝下，置於另一掌心上，並沿手掌向外劃出。 | 雙手伸直，五指併攏，上下交叉相疊，掌心相觸，在上面的手重複往外移動。 | [657884](https://tcmb.culture.tw/zh-tw/detail?id=657884&indexCode=Culture_Media) |
| 浪費 | 雙手食指與拇指圈起，其餘三指直伸，掌心朝下，平置於身前；雙手向下一甩，同時彈開食指與拇指。 | 雙手拇指與食指接觸成趨，在身體前重複往下成五指張開。 | [658188](https://tcmb.culture.tw/zh-tw/detail?id=658188&indexCode=Culture_Media) |
| 八 | 一手五指箕張；一手食指、中指及無名指直伸、餘二指收握，雙手皆掌心朝外。以指頭數目表示數量/數字。 | 一手小指收起，其餘伸直，掌心向內放於身前。 | [657974](https://tcmb.culture.tw/zh-tw/detail?id=657974&indexCode=Culture_Media) |
| 兄弟 | 雙手中指直伸、餘四指收握，指尖朝上、拳心朝內，輪流上下移動數次。 | 兩手中指在身前一上一下。 | [658117](https://tcmb.culture.tw/zh-tw/detail?id=658117&indexCode=Culture_Media) |
| 經濟 | 雙手食指與拇指圈起，其餘三指直伸，掌心朝下，平置身前，雙手交錯水平畫圓。 | 雙手拇指和食指相觸成一圓圈，一手在上，一手在下，逆時針轉動。 | [657665](https://tcmb.culture.tw/zh-tw/detail?id=657665&indexCode=Culture_Media) |
| 早上 | 雙手握拳，分別置於頭側，同時一上一下移動。象伸懶腰之動作。 | 一手握拳在頭旁往下拉。 | [658056](https://tcmb.culture.tw/zh-tw/detail?id=658056&indexCode=Culture_Media) |
| 講話 | 一手五指箕張，拇指置於口前。或其餘四指微微晃動。 | 一手食指伸直，在口前重複前後動。 | [658061](https://tcmb.culture.tw/zh-tw/detail?id=658061&indexCode=Culture_Media) |
| 游泳 | 雙手五指直伸、四指併攏，掌心朝下；同時由身體前方，畫弧移動至身體兩側。 | 一手食指和中指伸直，在身前橫向移動同時擺動手指。 | [657666](https://tcmb.culture.tw/zh-tw/detail?id=657666&indexCode=Culture_Media) |
| 多 | 雙手五指箕張、指尖相對，掌心朝上，兩手同時上下晃動並向兩側移動。 | 雙手攤開，掌心向上，在身前向兩邊做波浪形拉開。 | [657950](https://tcmb.culture.tw/zh-tw/detail?id=657950&indexCode=Culture_Media) |
| 軟 | 一手掌心朝上；另一手五指直伸、四指併攏，曲掌，拇指與四指成垂直，以四指指尖抵住掌心，微微晃動數次。 | 一手五指彎曲，重複敲胸前。 | [657824](https://tcmb.culture.tw/zh-tw/detail?id=657824&indexCode=Culture_Media) |
| 仔細 | 雙手拇指、中指及無名指指尖相接，餘二指直伸，掌心上下相對，指尖相觸，同時向上下拉出距離數次。 | 雙手拇指及小指捏起，其餘彎曲，兩手拇指小指相碰後下方的那隻手向下拉開。 | [657895](https://tcmb.culture.tw/zh-tw/detail?id=657895&indexCode=Culture_Media) |
| 重 | 雙手五指張指彎曲、掌心朝上，置於身前略高處，雙手同時向下一沉。 | 雙手掌心向上橫放身體前，再用力往下一放。 | [657725](https://tcmb.culture.tw/zh-tw/detail?id=657725&indexCode=Culture_Media) |
| 年輕 | 一手五指直伸併攏、曲掌，掌心朝內，置於額上，向同側略呈弧線移動，同時伸張五指。 | 一手五指成圈在臉前向旁打開。 | [657809](https://tcmb.culture.tw/zh-tw/detail?id=657809&indexCode=Culture_Media) |
| 九 | 一手五指箕張；一手僅拇指收握、餘四指直伸，雙手皆掌心朝外。以指頭數目表示數量/數字。 | 一手五指併攏放於身前。 | [657973](https://tcmb.culture.tw/zh-tw/detail?id=657973&indexCode=Culture_Media) |
| 尊敬 | 一手五指直伸併攏、掌心朝上；另一手姆指直伸、餘四指收握，指尖朝上，置於另手掌上，雙手同時向上移動。 | 一手拇指伸直放置身前，另一手貼於其下一起向上動。 | [657955](https://tcmb.culture.tw/zh-tw/detail?id=657955&indexCode=Culture_Media) |
| 請求 | 雙手五指直伸併攏、掌心相貼，相互上下摩擦數次。 | 雙手在身前重複摩擦。 | [657873](https://tcmb.culture.tw/zh-tw/detail?id=657873&indexCode=Culture_Media) |
| 三 | 一手拇指及小指收握，餘三指直伸，指尖朝上。 | 一手食指、中指和無名指伸直，放於身前。 | [658119](https://tcmb.culture.tw/zh-tw/detail?id=658119&indexCode=Culture_Media) |
| 分期付款 | 一手食指指伸、餘四指收握，拳心朝對側；另一手五指直伸、四指併攏，掌心略為朝內，以掌緣輕觸食指後沿指向外劃出，重複數次。 | 一手拇指食指接觸成圈，其餘三指伸直；在另一伸直食指上，重複向外轉動，同時拇指與食指打開。 | [657886](https://tcmb.culture.tw/zh-tw/detail?id=657886&indexCode=Culture_Media) |
| 營養 | 一手握拳，以拳眼來回摩擦下巴處數次。 | 一手拇指和食指伸直，食指觸下巴。 | [657797](https://tcmb.culture.tw/zh-tw/detail?id=657797&indexCode=Culture_Media) |
| 沒關係 | 雙手食指與拇指圈起、相扣，其餘六指直伸，彈開拇指與食指同時各自向兩側移動，如此反覆數次。表情輕鬆，示意他人不要在意；或表示彼此無聯繫、沒有關係。 | 雙手拇指與食指相觸，其餘三指伸直，重複相扣，向外五指張開，掌心朝外。 | [657735](https://tcmb.culture.tw/zh-tw/detail?id=657735&indexCode=Culture_Media) |
| 習慣 | 一手橫置身前，掌心朝下；另一手五指箕張，以掌心輕拍手背後，微微上移，同時收握四指，僅餘食指直伸，拳心置於手背上。 | 一手食指在另一手握拳的手背上重複向後擦。 | [657863](https://tcmb.culture.tw/zh-tw/detail?id=657863&indexCode=Culture_Media) |
| 能 | 一手五指直伸、四指併攏、曲掌，掌心朝內，先以四指指尖輕點對側胸口後，再輕點同側胸口。 | 一手四指微彎併攏，指尖重複觸左右胸前。 | [657983](https://tcmb.culture.tw/zh-tw/detail?id=657983&indexCode=Culture_Media) |
| 以前 | 一手張指、指尖朝上，掌心朝內，由前方經肩上向身後移動。表過去的時間。 | 一手手掌攤開，掌心向後，在肩膀處朝後移動。 | [658079](https://tcmb.culture.tw/zh-tw/detail?id=658079&indexCode=Culture_Media) |
| 西裝 | 雙手拇指直伸、餘四指收握，拳心相對；同時以兩拇指指尖輕觸領口處後，向外略劃弧形，翻腕使拳心貼胸。 | 雙手拇指伸直向上，掌心向內，向前翻轉成雙手掌心相向。 | [657938](https://tcmb.culture.tw/zh-tw/detail?id=657938&indexCode=Culture_Media) |
| 同情 | 雙手拇指及食指直伸，指尖相近不相觸，餘三指收握；一手置於臉頰眼下處，另一手置於身前較遠處，雙手同時向下移動，並捏合拇指與食指。 | 雙手拇指及食指在臉前重複捏起。 | [657754](https://tcmb.culture.tw/zh-tw/detail?id=657754&indexCode=Culture_Media) |
| 光榮 | 一手五指指尖相接、虛握成拳，置於頰旁，拳心向外，伸直五指。 | 一手五指捏起成圈，放於臉頰後打開。 | [657783](https://tcmb.culture.tw/zh-tw/detail?id=657783&indexCode=Culture_Media) |
| 好 | 一手拇指直伸、餘四指收握，拳心朝內，微向前一頓。 | 一手握拳碰鼻。 | [657878](https://tcmb.culture.tw/zh-tw/detail?id=657878&indexCode=Culture_Media) |
| 不要 | 雙手五指直伸、四指併攏，兩手指背相貼、指尖朝內，同時朝外揮出，指尖轉而朝前、雙手掌心相對。 | 雙手指背相觸，再向前打開。 | [657949](https://tcmb.culture.tw/zh-tw/detail?id=657949&indexCode=Culture_Media) |
| 弟弟 | 一手中指直伸、餘四指收握，指尖朝上、拳心朝內；中指指尖輕觸臉頰後，向下移動。或省略輕觸臉頰之動作。 | 一手中指伸直觸頰，再往下放。 | [658103](https://tcmb.culture.tw/zh-tw/detail?id=658103&indexCode=Culture_Media) |
| 失敗 | 一手五指直伸、四指併攏，掌心朝內，指尖輕觸鼻尖後，向下移動同時使掌心朝上。 | 一手拇指伸直，另一手五指伸直，由其上方拍下去。 | [657843](https://tcmb.culture.tw/zh-tw/detail?id=657843&indexCode=Culture_Media) |
| 這 | 一手食指直伸、餘四指收握，指尖朝下，於己身近處點指數次。指示離自己近的事物或處所。 | 一手食指伸直，在身前向下指。 | [657964](https://tcmb.culture.tw/zh-tw/detail?id=657964&indexCode=Culture_Media) |
| 是 | 一手四指直伸併攏、拇指收握，指尖朝上，指側輕觸下巴。 | 一手拇指貼於掌心，其餘伸直觸下顎。 | [657872](https://tcmb.culture.tw/zh-tw/detail?id=657872&indexCode=Culture_Media) |
| 過 | 雙手五指直伸微併；一手掌心朝上、橫置身前；另一手指尖朝外，由身體近處向外，以掌側切劃過手背。 | 一手掌心向上，另一手拇指伸直擊掌心後向上拉起。 | [657681](https://tcmb.culture.tw/zh-tw/detail?id=657681&indexCode=Culture_Media) |
| 時 | 一手成拳，握著另一手之拇指；另一首拇指及食指直伸朝上、餘三指收握，接著拳心轉朝下，使食指指尖朝下。 | 一手食指和拇指伸直，拇指碰觸另一手手掌心，食指再向下轉。 | [657920](https://tcmb.culture.tw/zh-tw/detail?id=657920&indexCode=Culture_Media) |
| 奇怪 | 一手五指箕張，掌心朝側至於面前，由同側快速移動至對側，移動同時四指收握，僅餘食指直伸。表情疑惑。 | 一手五指伸直，食指觸下巴，其他手指擺動。 | [658031](https://tcmb.culture.tw/zh-tw/detail?id=658031&indexCode=Culture_Media) |
| 不可以 | 一手食指直伸、餘四指收握，掌心朝對側；於面前由上往斜下方劃去。象禁止標誌。 | 一手食指伸直，在下半臉前向下劃過。 | [657948](https://tcmb.culture.tw/zh-tw/detail?id=657948&indexCode=Culture_Media) |
| 以後 | 一手掌心朝前，由臉側向前略作拋物線移動。 | 一手五指伸直，掌心向外，在身前向前推。 | [658057](https://tcmb.culture.tw/zh-tw/detail?id=658057&indexCode=Culture_Media) |
| 八 | 一手掌心朝內，小指收握，餘四指箕張。或有同手形，指尖朝上、掌心朝外之打法。 | 一手小指收起，其餘伸直，掌心向內放於身前。 | [658004](https://tcmb.culture.tw/zh-tw/detail?id=658004&indexCode=Culture_Media) |
| 大學 | 雙手食指直伸、指尖朝上，掌心朝內，先置於頭前方中央，同時先往兩側、後向身後移動。象學士帽方形帽頂。 | 雙手食指伸直，在額頭前畫方帽狀。 | [657956](https://tcmb.culture.tw/zh-tw/detail?id=657956&indexCode=Culture_Media) |
| 名字 | 一手拇指及食指直伸，指尖相近不相觸，餘三指收握，指尖朝對側；將雙指貼合對側胸口處。 | 一手拇指伸直碰另一手手掌心。 | [657704](https://tcmb.culture.tw/zh-tw/detail?id=657704&indexCode=Culture_Media) |
| 猜忌 | 一手食指直伸、餘四指收握，拳頭置於額上，指尖朝外、轉動數次，略瞇眼，表情猜忌不悅。 | 一手食指指尖微彎觸下巴。 | [657738](https://tcmb.culture.tw/zh-tw/detail?id=657738&indexCode=Culture_Media) |
| 離婚 | 一手拇指直伸、餘四指收握，以拇指表男性；另一手小指直伸、餘四指收握，以小指表女性；雙手指尖朝上、兩指相貼，同時向兩側拉開距離，象男女分離貌。 | 一手拇指，一手小指，兩手相碰後左右拉開。 | [657794](https://tcmb.culture.tw/zh-tw/detail?id=657794&indexCode=Culture_Media) |
| 以上 | 一手掌心朝下，向上揮動。表在某個數值／程度之上。或有掌心朝上之打法。 | 一手五指伸直，掌心朝上，往上抬數次。 | [658002](https://tcmb.culture.tw/zh-tw/detail?id=658002&indexCode=Culture_Media) |
| 錢 | 一手拇指及食指相接成圓，餘三指直伸，掌心朝內，微微晃動數次。 | 一手食指和拇指指尖接觸成圈，其餘伸直，手晃動。 | [658166](https://tcmb.culture.tw/zh-tw/detail?id=658166&indexCode=Culture_Media) |
| 晚上 | 雙手五指直伸微併、掌心朝外，各自由左右略高於頭處，同時成弧線向面前移動，雙掌在臉前交錯而過。 | 雙手掌心向外，在臉前交叉。 | [657683](https://tcmb.culture.tw/zh-tw/detail?id=657683&indexCode=Culture_Media) |
| 害怕 | 一手五指直伸微併，掌心朝上，指尖朝前；另一手食指及中指彎曲、餘三指收握，拳心朝下，雙指指尖抵住掌心，微微晃動。 | 一手五指彎曲，重複敲胸前。 | [657762](https://tcmb.culture.tw/zh-tw/detail?id=657762&indexCode=Culture_Media) |
| 比較 | 雙手食指直伸、餘四指收握，指尖朝上，一高一低，輪流上下移動，象兩者相互較高貌。 | 雙手食指伸直向上，掌心朝內，在身前上下交替擺動。 | [657801](https://tcmb.culture.tw/zh-tw/detail?id=657801&indexCode=Culture_Media) |
| 高 | 一手五指直伸併攏、曲掌，掌心朝下，向上移動至過頭的高度。 | 一手由下往上移動。 | [657980](https://tcmb.culture.tw/zh-tw/detail?id=657980&indexCode=Culture_Media) |
| 地方 | 一手張指彎曲、掌心朝下，向下輕壓。表某一特定範圍。 | 一手五指彎曲往下放。 | [657965](https://tcmb.culture.tw/zh-tw/detail?id=657965&indexCode=Culture_Media) |
| 老是 | 一手拇指及食指直伸，餘三指收握，拳心朝外，由右上到左下（如用左手打，則由左上到右下），斜劃過面前，同時黏合兩指指尖，如此反覆數次。 | 一手拇指與食指伸直，指尖在臉前重複合起。 | [657729](https://tcmb.culture.tw/zh-tw/detail?id=657729&indexCode=Culture_Media) |
| 回憶 | 雙手拇指直伸、餘四指收握，指尖朝身後，輪流經由肩上向身後移動。 | 雙手拇指伸出，置於肩上，交替往後重複。 | [657820](https://tcmb.culture.tw/zh-tw/detail?id=657820&indexCode=Culture_Media) |
| 富有 | 一手拇指及食指直伸，餘三指收握，食指指尖朝上，拳心朝對側，置於頸前；食指指尖抵住下顎處。 | 雙手拇指和食指指尖相接成圈，其餘伸直，掌心相對，拇指、食指在身前重複彈開。 | [657669](https://tcmb.culture.tw/zh-tw/detail?id=657669&indexCode=Culture_Media) |
| 香蕉 | 一手中指直伸、餘四指收握，拳心朝內；另一手食指彎曲、拇指抵住食指指腹，餘三指收握，拳心朝下，重複由中指指尖向下移動。象剝香蕉皮。 | 一手中指伸直向上，另一手拇指、食指捏起繞著它做剝皮狀。 | [657859](https://tcmb.culture.tw/zh-tw/detail?id=657859&indexCode=Culture_Media) |
| 開始 | 雙手合併，掌心朝下，同時往上翻轉，表示「打開」之意。 | 雙手拇指緊貼掌心，四指伸直併攏，拇指合起，掌心朝下相碰後，掌心翻轉朝上。 | [658077](https://tcmb.culture.tw/zh-tw/detail?id=658077&indexCode=Culture_Media) |
| 年紀 | 一手五指箕張置於下巴，自拇指逐一收握。 | 一手放置下巴處，拇指緊貼掌心，其餘伸直，由食指依序彎起。 | [658113](https://tcmb.culture.tw/zh-tw/detail?id=658113&indexCode=Culture_Media) |
| 說 | 一手食指直伸、餘四指收握，指尖朝上、拳心朝對側，重複自嘴前往前移動。表話語從口而出。 | 一手食指伸直，在口前重複前後動。 | [658118](https://tcmb.culture.tw/zh-tw/detail?id=658118&indexCode=Culture_Media) |
| 那一群 | 一手食指直伸、指尖朝下，食指指向某特定方向，於離身體較遠處畫圈。表示多數或一較大範圍。 | 一手食指指向外邊並繞圈。 | [658182](https://tcmb.culture.tw/zh-tw/detail?id=658182&indexCode=Culture_Media) |
| 輪流 | 一手拇指及小指收握、餘三指直伸，掌心朝內，指尖朝上；另一手食指依序（或任意）點選三指。表示三個中依序（或隨機）選取。 | 雙手食指伸直，掌心一手朝上一手朝下相互轉圈，由左移動到右。 | [658178](https://tcmb.culture.tw/zh-tw/detail?id=658178&indexCode=Culture_Media) |
| 不是 | 雙手姆指及食指直伸、餘三指收握，拳心相對：兩手同時轉動手腕數次，同時搖頭表否定之意。或有僅用單手之打法。 | 雙手拇指與食指伸直，手腕左右轉動。 | [658179](https://tcmb.culture.tw/zh-tw/detail?id=658179&indexCode=Culture_Media) |
| 火車 | 一手五指直伸、四指併攏，掌心朝對側，指尖朝前，象長方形之車身；另一手食指及中指直伸併攏、餘三指收握，拳心與掌心相對，接近掌心，由上往下繞圓數次，象火車活塞桿之運動。 | 一手指向前橫放，另一手食指和中指伸直併攏，在其掌心旁，重複在原處繞圈。 | [657812](https://tcmb.culture.tw/zh-tw/detail?id=657812&indexCode=Culture_Media) |
| 盲 | 一手食指及中指彎曲、餘三指收握，拳心朝內，閉眼，兩指尖移近眼睛。表不能視物之意。 | 一手食指與中指指向雙眼，雙眼閉起。 | [657851](https://tcmb.culture.tw/zh-tw/detail?id=657851&indexCode=Culture_Media) |
| 單身漢 | 一手拇指直伸，指尖朝上；另一手五指直伸微攏，指尖朝下，在拇指周圍繞圈數次。 | 一手拇指與食指成圈狀，其餘三指伸直，然後套到另一手拇指。 | [658018](https://tcmb.culture.tw/zh-tw/detail?id=658018&indexCode=Culture_Media) |
| 臉 | 一手食指直伸、餘四指收握，以手指畫臉周一圈。以食指指示臉部。 | 一手食指伸直，在臉前逆時針繞圈。 | [657741](https://tcmb.culture.tw/zh-tw/detail?id=657741&indexCode=Culture_Media) |
| 來 | 一手食指直伸、餘四指收握，拳心朝內，指尖朝上，由遠處移動至身前。或有指尖朝下、向內揮動之打法。 | 一手食指伸直朝內拉。 | [658068](https://tcmb.culture.tw/zh-tw/detail?id=658068&indexCode=Culture_Media) |
| 學 | 一手拇指直伸、餘四指收握，拳心朝對側；另一手張指、掌心朝外，置於拇指指背後方，向後移動同時收攏五指。 | 一手拇指伸直不動，另一手從其後向後拉並合起成五指彎曲。 | [657875](https://tcmb.culture.tw/zh-tw/detail?id=657875&indexCode=Culture_Media) |
| 長久 | 雙手拇指及食指相接成圓、餘三指收握，兩手四指指尖相接、拳心相對，同時向左右拉開。 | 雙手食指和拇指指尖相觸成圈，雙手在身前指圈碰觸後，分別往兩旁拉開。 | [658111](https://tcmb.culture.tw/zh-tw/detail?id=658111&indexCode=Culture_Media) |
| 洗澡 | 雙手握拳、拳心朝內，置於胸前，一上一下，反覆上下移動。 | 雙手握拳，在身體前輪流上下摩擦。 | [657679](https://tcmb.culture.tw/zh-tw/detail?id=657679&indexCode=Culture_Media) |
| 玩 | 雙手食指直伸、餘四指收握，拳心略朝前，置於肩膀上方位置，左右搖動。 | 雙手食指伸直，在頭旁擺動。 | [657865](https://tcmb.culture.tw/zh-tw/detail?id=657865&indexCode=Culture_Media) |
| 喝 | 一手手指併攏彎曲，就口，象舉杯飲用之動作。 | 一手五指彎曲，四指併攏在口前做喝水狀。 | [658042](https://tcmb.culture.tw/zh-tw/detail?id=658042&indexCode=Culture_Media) |
| 以上 | 一手掌心朝上，向上移動，表示在某個標準（數值）之上。 | 一手五指伸直，掌心朝上，往上抬數次。 | [658078](https://tcmb.culture.tw/zh-tw/detail?id=658078&indexCode=Culture_Media) |
| 七 | 一手五指箕張；一手食指及中指直伸、餘三指收握，雙手皆掌心朝外。以指頭數目表示數量/數字。 | 一手拇指，食指和中指伸直，掌心向內放於身前。 | [657981](https://tcmb.culture.tw/zh-tw/detail?id=657981&indexCode=Culture_Media) |
| 全部 | 雙手置於身前上方位置，掌心朝下合併，後雙手皆向下劃一弧形，同時雙手掌心翻上，並於下方位置合併。 | 雙手掌心朝下劃圓，以雙手掌心朝上相碰為終點。 | [658037](https://tcmb.culture.tw/zh-tw/detail?id=658037&indexCode=Culture_Media) |
| 忘記 | 一手握拳，拳心貼合頭側太陽穴處，向上移動同時張掌伸指。 | 一手五指彎曲且指尖相觸，在太陽穴旁往上移動並同時五指打開。 | [657702](https://tcmb.culture.tw/zh-tw/detail?id=657702&indexCode=Culture_Media) |
| 人 | 一手食指直伸、餘四指收握，以食指在半空中書寫「人」字。 | 雙手食指伸直做「人 | [657752](https://tcmb.culture.tw/zh-tw/detail?id=657752&indexCode=Culture_Media) |
| 吃 | 一手五指指尖收攏，掌心朝內，置於嘴前，向內、向下移動。 | 一手五指尖接觸，重複碰觸嘴巴。 | [657864](https://tcmb.culture.tw/zh-tw/detail?id=657864&indexCode=Culture_Media) |
| 新 | 一手握拳、拳心朝內，置於頭側肩膀上方，向前沿拋物線移動，同時張指。 | 五指指尖相接，在肩膀上方，向前打開。 | [657906](https://tcmb.culture.tw/zh-tw/detail?id=657906&indexCode=Culture_Media) |
| 台灣 | 一手握拳、拳心朝下，置於口前，向對側移動同時翻腕使拳心朝內。 | 一手握拳，在口前手腕轉動。 | [657929](https://tcmb.culture.tw/zh-tw/detail?id=657929&indexCode=Culture_Media) |
| 幸福 | 一手五指直伸、四指併攏，撫摸下巴後向下收攏指尖，重複數次。 | 一手抓下巴後合起成五指彎曲且指尖相觸。 | [657994](https://tcmb.culture.tw/zh-tw/detail?id=657994&indexCode=Culture_Media) |
| 會 | 雙手掌心朝下，一手以掌心輕拍另一手手背同時向前移動。 | 一手由另一手手背上向外擦出。 | [657996](https://tcmb.culture.tw/zh-tw/detail?id=657996&indexCode=Culture_Media) |
| 自己 | 一手食指直伸、餘四指收握，斜置，虎口面輕觸胸側兩下。 | 一手食指伸直重複輕敲另一側胸前。 | [658092](https://tcmb.culture.tw/zh-tw/detail?id=658092&indexCode=Culture_Media) |
| 寫 | 一手拇指及食指相接成圓，餘三指收握，拳心朝下，左右晃動同時微向後移動。 | 一手拇指和食指指尖相接成圈，其餘手指彎曲，在另一手掌心上，做寫字狀。 | [657939](https://tcmb.culture.tw/zh-tw/detail?id=657939&indexCode=Culture_Media) |
| 最初 | 一手五指箕張、掌心朝下，置於身前，向上移動同時收握四指，僅留食指維持直伸。 | 一手五指伸直掌心向下，向上拉變成食指伸直，其餘緊閉。 | [657748](https://tcmb.culture.tw/zh-tw/detail?id=657748&indexCode=Culture_Media) |
| 什麼 | 一手食指直伸，拳心朝外，食指左右晃動。表情疑惑。 | 一手食指向上伸直在身體前左右幌動。 | [658174](https://tcmb.culture.tw/zh-tw/detail?id=658174&indexCode=Culture_Media) |

<details><summary>其餘「大致相同」的 75 個（詞｜tcmb id）</summary>

路｜657670；住址｜657674；睡｜657677；台北｜657689；問答｜657710；昨天｜657712；水果｜657736；希望｜657749；痛｜657772；出風頭｜657780；和｜657796；賣｜657799；電視｜657811；下雨｜657817；大｜657828；離開｜657831；小｜657835；十｜657841；日本｜657844；告訴｜657847；快｜657853；田｜657860；記得｜657871；貴｜657880；便宜｜657881；萬｜657883；買｜657918；六｜657919；地震｜657927；走路｜657941；保存｜657947；孫子｜657951；他｜657952；博士｜657957；五｜657959；牙齒｜657967；歷史｜657968；可以｜657984；亂｜657986；裡面｜657990；有｜657998；多少｜658003；十｜658005；米｜658007；很｜658010；介紹｜658013；過活｜658015；自由｜658017；還｜658020；結婚｜658022；到｜658023；程度｜658025；檢查｜658026；外面｜658032；邀請｜658041；名字｜658045；完了｜658046；人｜658048；一般｜658049；簡單｜658060；你｜658066；想｜658075；練習｜658076；九｜658083；四｜658086；老｜658088；一｜658089；二｜658090；一樣｜658091；我｜658106；那｜658109；好｜658110；哥哥｜658116；研究｜658175；房子沒了｜658187

</details>
