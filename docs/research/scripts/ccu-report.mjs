// 由 .ccu-progress.json 產出 ccu-coverage.json / .md
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const R = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const P = JSON.parse(fs.readFileSync(path.join(R, '.ccu-progress.json'), 'utf8'));
const moe = JSON.parse(fs.readFileSync(path.join(R, 'moe-words.json'), 'utf8'));
const base = (n) => n.replace(/_[A-Za-z0-9]+$/, '');
// 詞 -> 分類（同詞多分類時取全部，以「、」連接）
const cats = new Map();
for (const x of moe.filter((x) => x.常用)) { if (!cats.has(x.詞)) cats.set(x.詞, new Set()); cats.get(x.詞).add(x.分類); }

const rows = [];
for (const [w, cs] of cats) {
  const recs = (P.search[w] ?? []).filter((x) => base(x.name) === w);
  const ids = [...new Set(recs.map((r) => r.id))];
  const ds = ids.map((i) => P.detail[i]).filter(Boolean);
  const withDesc = ds.filter((d) => d.description && d.description.trim());
  const pick = withDesc[0] ?? ds[0] ?? null;
  const sentSet = new Set();
  for (const i of ids) for (const s of P.sent[i] ?? []) sentSet.add(s.gloss);
  const hs = pick ? [1, 2, 3, 4, 5].flatMap((k) => [pick[`lo${k}_handshape_number_1`], pick[`lo${k}_handshape_number_2`]]).filter(Boolean) : [];
  const loc = pick ? [1, 2, 3, 4, 5].map((k) => pick[`location${k}`]).filter(Boolean) : [];
  rows.push({
    詞: w, 教育部分類: [...cs].join('、'),
    中正詞條id: pick ? pick.id : (ids[0] ?? null),
    有文字說明: withDesc.length > 0,
    文字說明: withDesc[0]?.description?.trim() ?? '',
    手形: [...new Set(hs)], 位置: [...new Set(loc)], 例句數: sentSet.size,
    所有詞條id: ids,
  });
}
fs.writeFileSync(path.join(R, 'ccu-coverage.json'), JSON.stringify(rows, null, 1));

// 可做動作的詞集合 = 有文字說明的詞條 id
const doable = new Set();
for (const r of rows) if (r.有文字說明) for (const i of r.所有詞條id) if (P.detail[i]?.description?.trim()) doable.add(i);
// 名稱 -> id 別名表
const alias = new Map();
for (const recs of Object.values(P.search)) for (const r of recs ?? []) alias.set(r.name, r.id);
for (const [id, d] of Object.entries(P.detail)) if (d) alias.set(d.name, Number(id));
function resolve(t, src) {
  t = t.trim();
  if (alias.has(t)) return alias.get(t);
  const b = base(t);
  if (alias.has(b)) return alias.get(b);
  const ids = new Set([...alias].filter(([k]) => base(k) === b).map(([, v]) => v));
  if (ids.size === 1) return [...ids][0];
  if (src != null && ids.has(src)) return src;
  return null;
}
const seen = new Map();
for (const [id, arr] of Object.entries(P.sent)) for (const s of arr ?? []) if (!seen.has(s.gloss)) seen.set(s.gloss, { src: Number(id), zh: s.translation });
let ok = 0, resolved = 0; const okList = [];
for (const [g, v] of seen) {
  const toks = g.split('/').map((x) => x.trim()).filter(Boolean);
  const ids = toks.map((t) => resolve(t, v.src));
  if (ids.every((x) => x != null)) resolved++;
  if (ids.length && ids.every((x) => x != null && doable.has(x))) { ok++; okList.push({ gloss: g, zh: v.zh }); }
}
fs.writeFileSync(path.join(R, 'ccu-doable-sentences.json'), JSON.stringify(okList, null, 1));

const tot = rows.length, hit = rows.filter((r) => r.中正詞條id != null && r.所有詞條id.length).length, dsc = rows.filter((r) => r.有文字說明).length;
const pct = (a, b) => (b ? (100 * a / b).toFixed(1) + '%' : '-');
const byCat = new Map();
for (const r of rows) for (const c of r.教育部分類.split('、')) {
  const o = byCat.get(c) ?? { t: 0, h: 0, d: 0 }; o.t++; if (r.所有詞條id.length) o.h++; if (r.有文字說明) o.d++; byCat.set(c, o);
}
let md = `# 中正辭典覆蓋率（教育部「常用」詞）\n\n> 只讀文字 API 比對；詞形以「詞」去重。同詞形有多個詞條（A/B 打法）時，取第一個有文字說明的。\n\n## 總覽\n\n- 比對詞數：${tot}\n- 有對應詞條：${hit}（${pct(hit, tot)}）\n- 有文字說明：${dsc}（${pct(dsc, tot)}）\n- 中正辭典抓到的不重複例句：${seen.size}\n- 句中每個詞都對得到詞條：${resolved}\n- **句中所有詞都落在「可做動作的詞集合」（有文字說明的常用詞條）內：${ok} 句**（明細 \`ccu-doable-sentences.json\`）\n\n## 依教育部分類\n\n| 分類 | 詞數 | 有詞條 | 覆蓋率 | 有文字說明 | 說明率 |\n|---|---|---|---|---|---|\n`;
for (const [c, o] of [...byCat].sort((a, b) => b[1].t - a[1].t)) md += `| ${c} | ${o.t} | ${o.h} | ${pct(o.h, o.t)} | ${o.d} | ${pct(o.d, o.t)} |\n`;
md += `\n## 備註\n\n- 例句範圍：本次所有有詞條的常用詞各自的「例句」API 回傳，以手語詞序（gloss）去重。\n- 句中詞對應：以詞條名稱（含 _A/_B 後綴）比對；對不到或沒有文字說明就算不在集合內。\n- 分類為「同詞形出現在多個分類」時各分類各算一次。\n`;
fs.writeFileSync(path.join(R, 'ccu-coverage.md'), md);
console.log(md.split('\n').slice(0, 14).join('\n'));
