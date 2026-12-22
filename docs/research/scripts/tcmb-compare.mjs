// 比對台南手語（tcmb）和網站已有的詞，產生 docs/research/tcmb-coverage.md
// 用法（專案根目錄）：node docs/research/scripts/tcmb-compare.mjs
import fs from 'node:fs';
import path from 'node:path';
const data = JSON.parse(fs.readFileSync('docs/research/tcmb-signs.json', 'utf8'));
const plan = JSON.parse(fs.readFileSync('docs/research/scripts/tcmb-gen/plan.json', 'utf8'));
const site = {};
const siteById = {};
for (const f of fs.readdirSync('src/content/signs')) {
  const n = +(f.match(/^unit-(\d+)/)?.[1] ?? -1);
  for (const s of JSON.parse(fs.readFileSync('src/content/signs/' + f, 'utf8'))) {
    siteById[s.id] = s;
    if (!s.id.startsWith('tn-')) (site[s.gloss] ??= []).push(s);
  }
}
const variantsOf = (t) => t.replace('臺灣手語詞彙--', '').split(/[；;]/).map((x) => x.trim());
const strip = (v) => v.replace(/[（(].*[）)]/, '').replace(/^\.{3}/, '').trim();
const norm = (t) => t.replace(/[，。；、：（）()「」\s]/g, '').replace(/及|和|與/g, '').replace(/伸直|直伸/g, '直').replace(/收起|收握|握緊|握住/g, '握').replace(/放於|置於|放在/g, '置');
const bg = (t) => { const s = new Set(); for (let i = 0; i < t.length - 1; i++) s.add(t.slice(i, i + 2)); return s; };
const jac = (a, b) => { const A = bg(a), B = bg(b); let n = 0; for (const x of A) if (B.has(x)) n++; return n / (A.size + B.size - n || 1); };
/** 網站既有詞的辭典文字：先找 notes 裡「」引的說明，沒有就用 elements.movement */
const siteText = (s) => { const m = (s.notes ?? '').match(/辭典說明[^「]*「([^」]+)」/); return m ? m[1] : s.elements?.movement ?? ''; };

const words = data.items.filter((x) => x.kind === 'word' || (!x.kind && /^臺灣手語詞彙/.test(x.title)));
const hands = data.items.filter((x) => x.kind === 'handshape');
const rows = { have: [], neu: [] };
for (const w of words) {
  const vs = variantsOf(w.title);
  const hit = vs.map((v) => site[v] ?? site[strip(v)]).find(Boolean);
  if (hit) rows.have.push({ w, s: hit[0], sim: jac(norm(w.motion), norm(siteText(hit[0]))) });
  else rows.neu.push(w);
}
const inPlan = new Map();
for (const u of plan.units) for (const id of u.words) inPlan.set(id, u.id);
const madeSigns = Object.values(siteById).filter((s) => s.id.startsWith('tn-'));
const madeIds = new Set(madeSigns.map((s) => s.id.slice(3)));
const doneN = madeSigns.filter((s) => s.motion).length;

let md = `# 國家文化記憶庫「台灣手語」資料比對與覆蓋

> 產生：\`node docs/research/scripts/tcmb-compare.mjs\`；資料：\`docs/research/tcmb-signs.json\`（抓取日 ${data.fetchedAt}，只抓文字，沒下載影片或圖片）。
> 授權：文字內容 CC BY 3.0 TW（<${data.licenseUrl}>）。台南手語，李仰豪 原話、吳家瑜 演示，啟妍有限公司 建檔。

## 抓取結果

| 項目 | 數量 |
|---|---:|
| 抓到的條目（臺灣手語詞彙＋手形名稱） | ${data.total} |
| 其中授權是 CC BY（文字） | ${data.ccBy} |
| 非 CC BY 而跳過 | ${data.skipped.length} |
| 詞彙（臺灣手語詞彙） | ${words.length} |
| 手形名稱（台灣手語手形名稱） | ${hands.length} |

- 手形名稱的「圖片」授權是 CC BY-NC，**我們不用圖片**；文字說明（contentLic）是 CC BY，所以只用文字。
- 搜尋結果裡另有「李仰豪老先生談…」訪談影片約 90 筆、聾人電影節、輔具等條目，不是詞彙，沒有收。另有 2 筆「僅限公開瀏覽」的紀錄片條目不是 CC BY，已跳過（\`.tcmb-progress.json\` 的 skipped 記錄於第一輪抓取，不在最終檔）。

## 分類

| 類別 | 詞數 |
|---|---:|
| 網站已有的詞（詞名相同） | ${rows.have.length} |
| 網站還沒有的新詞 | ${rows.neu.length} |
| 手形名稱 | ${hands.length} |

### 新詞的處理

- 做成新單元（單元 ${plan.units.map((u) => u.id).sort((a, b) => a - b)[0]}–${plan.units.map((u) => u.id).sort((a, b) => b - a)[0]}，台南手語）：**${inPlan.size} 個詞入單元計畫，其中 ${doneN} 個已做出動作**。
`;
const skippedDir = rows.neu.filter((w) => !inPlan.has(w.id));
md += `- **不做**（${skippedDir.length} 個）：\n  - 方向動詞的人稱變化形（人稱和方向已經寫死在詞裡，不是獨立的詞）：打電話給某人、告訴我、給你、她來、教我、尊敬她、幫忙他、問我、錢給他…\n  - 同一個詞的重複條目（保留第一條，其餘算變體）：嘉義、台南、長女、講電話、看、觀摩、快樂、第一、第二…\n\n  清單（id｜詞）：${skippedDir.map((w) => `${w.id}｜${variantsOf(w.title)[0]}`).join('；')}\n`;
const notMade = [...inPlan.keys()].filter((id) => !madeIds.has(id));
md += `- 計畫了但沒做出動作的（${notMade.length} 個）：${notMade.length ? notMade.map((id) => { const w = words.find((x) => x.id === id); return `${id}｜${variantsOf(w.title)[0]}`; }).join('；') : '無'}\n`;
md += `- 說明只寫「A＋B」而零件不在網站上的詞：本批資料的說明都是直接描述手的動作，沒有這種寫法，所以沒有因此跳過的詞（「一個禮拜＝天＋七」這種有標「複合詞」的，說明也同時寫了完整動作，照動作做）。\n`;

md += `\n## 手形名稱（${hands.length} 個）\n\n單元 50 的 12 個「待查」手形：手、句、隻、副、童、筆、臂、資、夕、高、土、秀。\n- **補上 4 個**：手、隻、童、筆（照手形名稱說明做動作，source 改成詳細頁網址）。\n- **仍待查 8 個**：句、副、臂、資、夕、高、土、秀 — 這批資料沒有這 8 個手形名稱。\n\n其餘手形名稱（網站單元 50 已有動作的，來源是中正辭典）：本批資料可以當第二出處對照，沒有改動。手形名稱全部列表：\n\n`;
md += hands.map((h) => `${h.title.replace('台灣手語手形名稱：', '')}（${h.id}）`).join('、') + '\n';

const flagged = rows.have.filter((r) => r.sim < 0.15).sort((a, b) => a.sim - b.sim);
md += `\n## 網站已有的詞（${rows.have.length} 個）與台南變體\n\n兩邊的文字說明寫法不同（網站既有詞有的是中正辭典原文、有的是摘要），自動比對只能抓「字面差很多」的。**以下 ${flagged.length} 個字面相似度 < 0.15，可能是台南手語打法和網站的詞不同（台南變體）**，沒有逐一對影片確認，也不改原詞；其餘 ${rows.have.length - flagged.length} 個字面接近，視為同一個比法。\n\n| 詞 | 台南手語（tcmb）| 網站目前的說明 | 網址 |\n|---|---|---|---|\n`;
for (const r of flagged) md += `| ${strip(variantsOf(r.w.title)[0])} | ${r.w.motion.replace(/\|/g, '／')} | ${siteText(r.s).replace(/\|/g, '／').slice(0, 120)} | [${r.w.id}](${r.w.url}) |\n`;
md += `\n<details><summary>其餘「大致相同」的 ${rows.have.length - flagged.length} 個（詞｜tcmb id）</summary>\n\n${rows.have.filter((r) => r.sim >= 0.15).map((r) => `${strip(variantsOf(r.w.title)[0])}｜${r.w.id}`).join('；')}\n\n</details>\n`;
fs.writeFileSync('docs/research/tcmb-coverage.md', md);
console.log('寫入 docs/research/tcmb-coverage.md；有', rows.have.length, '新', rows.neu.length, '變體候選', flagged.length, '不做', skippedDir.length, '已做動作', doneN);
