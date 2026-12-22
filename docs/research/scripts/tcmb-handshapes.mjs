// 把單元 50 裡「待查」的基本手形，有國家文化記憶庫「台灣手語手形名稱」文字說明的補上動作。
// 用法（專案根目錄）：node docs/research/scripts/tcmb-handshapes.mjs
import fs from 'node:fs';
import { P, build } from './tcmb-gen/kit.mjs';
const data = JSON.parse(fs.readFileSync('docs/research/tcmb-signs.json', 'utf8'));
const by = (name) => data.items.find((x) => x.kind === 'handshape' && x.title === `台灣手語手形名稱：${name}`);
const S = (thumb, index, middle, ring, pinky, spread) => ({ thumb, index, middle, ring, pinky, ...(spread !== undefined ? { spread } : {}) });
const POS = [-0.12, -0.02, 0.32];
const OUT = { fd: [0, 1, 0.2], pn: [0, 0, 1] };
const mk = (shape) => build({ path: [{ d: P(POS, OUT.fd, OUT.pn, shape) }], hold: 0.9 });
const SRC = '台南手語；國家文化記憶庫，CC BY 3.0 TW；李仰豪 原話，吳家瑜 演示，啟妍有限公司 建檔';
// 單元 50 的 id → [手形名稱, 手形, 手形口語說明, 手形分類標籤, 補充]
const TODO = {
  'hs-shou': ['手', S(0.2, 0, 0, 0, 0, 0.1), '五指伸直，微微併攏', '五指伸直併攏', ''],
  'hs-zhi': ['隻', S(0.7, [0.7, 0.9, 0.5], 1, 1, 1), '拇指和食指相交成十字，其餘三指收握', '拇指食指交叉', '「相交成十字」用拇指壓在食指上近似。'],
  'hs-tong-b': ['童', S(1, 0, 0, 0, 1, 0), '拇指和小指收握，其餘三指伸直併攏', '三指併攏', ''],
  'hs-bi': ['筆', S(1, 0, 0, 1, 1, 0), '食指和中指伸直相交，其餘三指收握', '食指中指交叉', '「相交」用兩指併攏近似（角色手指沒有交叉）。'],
};
const file = 'src/content/signs/unit-50.json';
const signs = JSON.parse(fs.readFileSync(file, 'utf8'));
for (const s of signs) {
  const t = TODO[s.id];
  if (!t) continue;
  const rec = by(t[0]);
  if (!rec) throw new Error('抓到的資料沒有手形 ' + t[0]);
  s.motion = mk(t[1]);
  s.elements = { handshape: t[2], location: '身前', movement: '不動（只示範手形）', orientation: '掌心朝外（說明沒寫掌心方向，示範預設）', face: '自然' };
  s.handshapeTag = t[3];
  s.source = [rec.url];
  s.sourceLabel = `台南手語・國家文化記憶庫「手形名稱：${t[0]}」`;
  s.notes = `${SRC}。手勢說明：「${rec.motion}」${t[4]}動作只呈現手形，在身前停住；動作是 AI 照文字說明做的，沒看圖片或影片。`;
}
// 兩邊現在都有手形說明的易混淆配對，把「差別待查」換成真的說明
const byId = Object.fromEntries(signs.map((s) => [s.id, s]));
for (const s of signs) {
  for (const c of s.confusables) {
    const o = byId[c.signId];
    if (c.diff.includes('待查') && s.motion && o?.motion) c.diff = `「${s.symbol}」是${s.elements.handshape}；「${o.symbol}」是${o.elements.handshape}。`;
  }
}
fs.writeFileSync(file, JSON.stringify(signs, null, 2) + '\n');
console.log('補上', Object.keys(TODO).length, '個手形；仍待查：', signs.filter((s) => !s.motion).map((s) => s.symbol).join('、'));
