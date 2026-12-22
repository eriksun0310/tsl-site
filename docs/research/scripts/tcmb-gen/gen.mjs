// 台南手語詞彙產生器：讀 plan.json（單元分配）、units/u<單元>.mjs（每個詞的動作函式），
// 搭配 docs/research/tcmb-signs.json 的文字說明，寫進 src/content 的 units/vocab-tainan.json、lessons、signs。
// 用法：node docs/research/scripts/tcmb-gen/gen.mjs [單元號 ...]   （在專案根目錄執行）
import { readFileSync, writeFileSync, readdirSync, existsSync, mkdirSync } from 'node:fs';
import { pathToFileURL, fileURLToPath } from 'node:url';
import path from 'node:path';

const here = path.dirname(fileURLToPath(import.meta.url));
const repo = process.cwd();
const only = process.argv.slice(2).map(Number);
const data = JSON.parse(readFileSync(path.join(repo, 'docs/research/tcmb-signs.json'), 'utf8'));
const byId = Object.fromEntries(data.items.map((x) => [x.id, x]));
const plan = JSON.parse(readFileSync(path.join(here, 'plan.json'), 'utf8'));
const SRC_NOTE = '台南手語；國家文化記憶庫，CC BY 3.0 TW；李仰豪 原話，吳家瑜 演示，啟妍有限公司 建檔';

/** 詞名：標題「臺灣手語詞彙--A；B」取第一個，去掉括號補充 */
export function glossOf(title) {
  const t = title.replace('臺灣手語詞彙--', '').split(/[；;]/)[0].trim();
  return t.replace(/[（(].*[）)]/, '').replace(/^\.{3}/, '').replace(/^…/, '').trim() || t;
}
const LOC = [['太陽穴', '太陽穴'], ['額頭', '額頭'], ['臉頰', '臉頰'], ['雙頰', '臉頰'], ['頰', '臉頰'], ['眼', '眼睛'], ['鼻', '鼻子'], ['嘴', '嘴巴'], ['口', '嘴巴'], ['下巴', '下巴'], ['下顎', '下巴'], ['耳', '耳朵'], ['頭', '頭'], ['頸', '脖子'], ['胸', '胸口'], ['腰', '腰'], ['腹', '腹部'], ['手肘', '手肘'], ['手腕', '手腕'], ['腕', '手腕'], ['手背', '手背'], ['掌心', '另一手的掌心'], ['手臂', '手臂'], ['身前', '身前']];
function elementsOf(w, spec) {
  const text = w.motion;
  const locs = [];
  for (const [k, v] of LOC) if (text.includes(k) && !locs.includes(v)) locs.push(v);
  const hs = text.match(/[^，。；]*?(?:直伸|收握|相接成圓|箕張|張指|虛握|握拳|彎曲|併攏)[^，。；]*/);
  const om = text.match(/(?:掌心|拳心|指尖)朝[上下內外前後對側旁]+/g);
  const face = text.match(/[，。；]?([^，。；]*(?:表情|皺眉|嘟嘴|鼓頰|吸頰|瞇眼|眼神|聳肩)[^，。；]*)/);
  return {
    locs,
    elements: {
      handshape: hs ? hs[0].replace(/^[一另雙兩]*手?/, '').trim() || '見動作說明' : '見動作說明',
      location: locs.length ? locs.join('、') : '身前',
      movement: text.replace(/[。.]+$/, ''),
      orientation: spec.orient ?? (om ? [...new Set(om)].join('；') : '辭典未註明（依動作推定）'),
      face: spec.faceText ?? (face ? face[1] : '自然（說明未註明）'),
    },
  };
}

const files = readdirSync(path.join(here, 'units')).filter((f) => f.endsWith('.mjs')).sort();
const unitMeta = [];
const existingIds = new Set();
const signsDir = path.join(repo, 'src/content/signs');
for (const f of readdirSync(signsDir)) {
  const n = +(f.match(/^unit-(\d+)/)?.[1] ?? -1);
  if (plan.units.some((u) => u.id === n)) continue;
  for (const s of JSON.parse(readFileSync(path.join(signsDir, f), 'utf8'))) existingIds.add(s.id);
}
const existingGlosses = new Set();
for (const f of readdirSync(signsDir)) {
  const n = +(f.match(/^unit-(\d+)/)?.[1] ?? -1);
  if (plan.units.some((u) => u.id === n)) continue;
  for (const s of JSON.parse(readFileSync(path.join(signsDir, f), 'utf8'))) existingGlosses.add(s.gloss);
}

function chunk(n) {
  const k = Math.max(1, Math.ceil(n / 6));
  const out = [];
  let left = n;
  for (let i = 0; i < k; i++) { const s = Math.ceil(left / (k - i)); out.push(s); left -= s; }
  return out;
}
const wr = (p, o) => { mkdirSync(path.dirname(p), { recursive: true }); writeFileSync(p, JSON.stringify(o, null, 2) + '\n'); };

for (const U of plan.units) {
  if (only.length && !only.includes(U.id)) continue;
  const spec = files.includes(`u${U.id}.mjs`) ? await import(pathToFileURL(path.join(here, 'units', `u${U.id}.mjs`)).href) : null;
  if (!spec) { console.log(`單元 ${U.id}：還沒有動作檔，略過`); continue; }
  const words = spec.words;
  const done = U.words.filter((id) => words[id]?.mv);
  const missing = U.words.filter((id) => !words[id]?.mv);
  if (missing.length) console.log(`單元 ${U.id}：${missing.length} 個詞還沒做動作（${missing.join(',')}），先不放進課`);
  const ids = done.filter((id) => !words[id].skip);
  const sizes = chunk(ids.length);
  const lessonIds = [];
  const signs = [];
  const lessonsOut = [];
  let pos = 0;
  sizes.forEach((sz, i) => {
    const lid = `${U.id}-${i + 1}`;
    const part = ids.slice(pos, pos + sz);
    pos += sz;
    lessonIds.push(lid);
    for (const id of part) {
      const w = byId[id];
      if (!w) throw new Error(`tcmb-signs.json 沒有 ${id}`);
      const w2 = words[id];
      const sid = `tn-${id}`;
      if (existingIds.has(sid)) throw new Error(`${sid} 跟別的單元撞了`);
      let gloss = w2.zh ?? glossOf(w.title);
      if (existingGlosses.has(gloss)) throw new Error(`詞名「${gloss}」（${id}）網站已有，請在動作檔用 zh 改名（例：${gloss}（台南））`);
      const el = elementsOf(w, w2);
      const hands = w2.hands ?? (/雙手|兩手|雙掌/.test(w.motion) ? 'two' : 'one');
      const m = w2.mv();
      const poses = [...m.dominant.keys, ...(m.nonDominant.mode === 'track' ? m.nonDominant.track.keys : [])].map((k) => k.pose).filter((p) => p !== 'rest');
      const wide = poses.some((p) => p.position[1] + 0.12 * Math.max(0, p.fingerDir[1]) > 0.33 || Math.abs(p.position[0]) > 0.26);
      const variants = w.title.replace('臺灣手語詞彙--', '').split(/[；;]/).map((x) => x.trim());
      signs.push({
        id: sid, gloss, lesson: lid, elements: el.elements, hands, ...(w2.spatial ? { spatial: true } : {}),
        confusables: [], ...(wide ? { framing: 'wide' } : {}),
        motion: m,
        source: [w.url],
        sourceLabel: `台南手語・國家文化記憶庫「${variants[0]}」`,
        reviewed: false,
        notes: `${SRC_NOTE}。辭典說明：「${w.motion}」${variants.length > 1 ? `（同一個比法也指：${variants.slice(1).join('、')}。）` : ''}動作是 AI 照文字說明做的，沒看影片，請對照影片審稿。${w2.note ?? ''}`,
        _loc: el.locs, _id: id,
      });
    }
    lessonsOut.push({ id: lid, unit: U.id, order: i + 1, kind: 'lesson', title: part.map((id) => signs.find((s) => s._id === id).gloss).slice(0, 4).join('、'), goal: `能比${part.map((id) => signs.find((s) => s._id === id).gloss).slice(0, 5).join('、')}`, newSigns: part.map((id) => `tn-${id}`), sentences: [] });
  });
  // 易混淆：同單元內位置、手數最像的詞（說明文字取自兩邊的動作說明）
  for (const s of signs) {
    const others = signs.filter((o) => o.id !== s.id);
    const score = (o) => (o._loc[0] && o._loc[0] === s._loc[0] ? 2 : 0) + (o.hands === s.hands ? 1 : 0) + (o.lesson === s.lesson ? 0.5 : 0);
    const forced = words[s._id].conf ?? [];
    const picks = [...forced.map((id) => others.find((o) => o._id === id)).filter(Boolean), ...others.filter((o) => !forced.includes(o._id)).sort((a, b) => score(b) - score(a))].slice(0, 2);
    s.confusables = picks.map((o) => ({
      signId: o.id,
      diff: `${o._loc[0] && o._loc[0] === s._loc[0] ? `位置都在${o._loc[0]}，` : ''}差在動作：「${s.gloss}」${s.elements.movement}；「${o.gloss}」${o.elements.movement}。`,
    }));
  }
  for (const s of signs) { delete s._loc; delete s._id; }
  const n = lessonIds.length + 1;
  lessonsOut.push({ id: `${U.id}-${n}`, unit: U.id, order: n, kind: 'unit-exam', title: `單元 ${U.id} 考試`, goal: `抽考 ${U.id}-1 到 ${U.id}-${n - 1}`, newSigns: [], sentences: [] });
  lessonIds.push(`${U.id}-${n}`);
  wr(path.join(repo, `src/content/signs/unit-${U.id}.json`), signs);
  for (const l of lessonsOut) wr(path.join(repo, `src/content/lessons/${l.id}.json`), l);
  unitMeta.push({ id: U.id, title: U.title, theme: U.theme, stage: 'stage-4', track: 'vocab', viewpointFocus: spec.viewpoint ?? '台南手語：看雙手的位置和手形變化', lessons: lessonIds });
  console.log(`單元 ${U.id}「${U.title}」：${sizes.length} 課、${signs.length} 詞`);
}
for (const u of unitMeta) wr(path.join(repo, `src/content/units/vocab-tainan-${u.id}.json`), [u]);
