// 碰臉檢查：辭典標在臉上的階段，手（掌心、指尖）離頭部表面多遠。正＝懸空、負＝穿進頭。
// 用法：BASE=http://localhost:5173 node contact-check.mjs <輸出 json> [id,id]
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const repo = resolve(dirname(fileURLToPath(import.meta.url)), '../../../..');
const require = createRequire(repo + '/package.json');
const { chromium } = require('@playwright/test');
const out = process.argv[2]; const only = process.argv[3]?.split(',');
const phases = JSON.parse(readFileSync(repo + '/docs/research/scripts/hand-lib/dict-phases.json', 'utf8'));
const FACE = new Set(['101_forehead','102_temple','103_eyes','104_nose','105_ears','106_cheeks','107_mouth','108_chin','201_lower_face']);
const dir = repo + '/src/content/signs'; const signs = [];
for (const f of readdirSync(dir).filter((f) => /^unit-\d+\.json$/.test(f))) for (const s of JSON.parse(readFileSync(`${dir}/${f}`, 'utf8'))) if (s.motion && phases[s.id]?.some((p) => FACE.has(p.loc)) && (!only || only.includes(s.id))) signs.push(s);
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await (await b.newContext({ viewport: { width: 1280, height: 1000 } })).newPage();
await page.goto('http://localhost:5173/src/player/harness/index.html?word=wo&t=1&cam=top');
await page.waitForFunction(() => document.body.dataset.ready, null, { timeout: 90000 });
const res = {};
for (const s of signs) {
  const ph = phases[s.id]; const tm = s.motion.timing; const n = ph.length;
  const stages = ph.map((p, i) => ({ i, loc: p.loc })).filter((x) => FACE.has(x.loc));
  const ts = stages.map((x) => tm.coreStart + ((x.i + 0.5) / n) * (tm.coreEnd - tm.coreStart));
  const g = await page.evaluate(async ([sign, ts]) => {
    const p = window.__player; p.load({ kind: 'sign', sign }, { autoplay: false }); await new Promise((r) => setTimeout(r, 20));
    const c = [0, 0.2, 0.038], r = [0.09, 0.14, 0.1], o = [];
    const grad = (q) => { const v = [(q[0]-c[0])/(r[0]*r[0]), (q[1]-c[1])/(r[1]*r[1]), (q[2]-c[2])/(r[2]*r[2])]; const n = Math.hypot(...v) || 1; return v.map((x) => x / n); };
    const gap = (q) => { const h = [(q[0]-c[0])/r[0], (q[1]-c[1])/r[1], (q[2]-c[2])/r[2]]; return (Math.hypot(...h) - 1) * 0.1; };
    for (const t of ts) { p.seek(t); window.__clock.tick(0); await new Promise((r) => setTimeout(r, 25)); const m = window.__measure();
      o.push(['right','left'].map((k) => { const pts = [m[k].palm, m[k].tipIdx, m[k].tipMid].map((q) => ({ g: gap(q), n: grad(q) })).sort((a, b) => a.g - b.g)[0]; return { h: k, g: pts.g, n: pts.n }; })); }
    return o;
  }, [s, ts]);
  res[s.id] = { gloss: s.gloss, 階段: stages.map((x, k) => { const h = g[k].sort((a, b) => a.g - b.g)[0]; return { 階段: x.i + 1, 位置: x.loc, 最近: +h.g.toFixed(3), hand: h.h, delta: h.n.map((v) => +(-v * h.g).toFixed(3)) }; }) };
}
writeFileSync(out, JSON.stringify(res, null, 1)); await b.close();
const all = Object.values(res).flatMap((v) => v.階段.map((x) => x.最近));
const bin = (a, b2) => all.filter((x) => x >= a && x < b2).length;
console.log(`臉部階段 ${all.length}；穿進頭(<-0.01) ${bin(-9,-0.01)}；貼著(-0.01~0.03) ${bin(-0.01,0.03)}；差一點(0.03~0.08) ${bin(0.03,0.08)}；懸空(>=0.08) ${bin(0.08,9)}`);
