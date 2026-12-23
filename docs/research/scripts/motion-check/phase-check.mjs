// 階段位置檢查：辭典每個詞標了「第幾階段手在身體哪裡（位置代碼）」，檢查我們的 3D 在對應時間手有沒有在那個位置。
// 資料：docs/research/scripts/hand-lib/dict-phases.json（階段順序＋位置代碼，只當檢查標準，不轉成動作資料）。
// 用法：BASE=http://localhost:5173 node phase-check.mjs <輸出 json> [id,id,...]
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const repo = resolve(dirname(fileURLToPath(import.meta.url)), '../../../..');
const require = createRequire(repo + '/package.json');
const { chromium } = require('@playwright/test');
const out = process.argv[2] ?? '/tmp/phase.json';
const only = process.argv[3]?.split(',');
const BASE = process.env.BASE ?? 'http://localhost:5173';
const phases = JSON.parse(readFileSync(repo + '/docs/research/scripts/hand-lib/dict-phases.json', 'utf8'));

// 位置代碼 → 姿勢座標裡的中心（x 負＝角色右邊；臉部左右對稱，取較近的那邊）與容許距離
const FACE = (y, z, x = 0) => ({ c: [x, y, z], tol: 0.13, sym: x !== 0 });
const REG = {
  '101_forehead': FACE(0.28, 0.16), '102_temple': FACE(0.22, 0.1, 0.09), '103_eyes': FACE(0.23, 0.16), '104_nose': FACE(0.19, 0.17),
  '105_ears': FACE(0.2, 0.05, 0.1), '106_cheeks': FACE(0.15, 0.13, 0.07), '107_mouth': FACE(0.12, 0.16), '108_chin': FACE(0.08, 0.15),
  '201_lower_face': FACE(0.1, 0.15), '202_in_front_of_face': { c: [0, 0.18, 0.28], tol: 0.18 }, '203_head': { c: [0, 0.25, 0.1], tol: 0.2 },
  '301_neck': { c: [0, 0.03, 0.1], tol: 0.13 }, '302_shoulders': { c: [0.17, 0.0, 0.08], tol: 0.15, sym: true },
  '303_chest': { c: [0, -0.1, 0.16], tol: 0.17 }, '304_abdomen': { c: [0, -0.25, 0.16], tol: 0.17 }, '305_waist': { c: [0, -0.37, 0.14], tol: 0.17 },
  '306_legs': { c: [0, -0.55, 0.12], tol: 0.2 }, '403_side': { c: [0.22, -0.25, 0.05], tol: 0.2, sym: true },
};
const BOX = { '401_in_front_of_body': { x: [-0.4, 0.4], y: [-0.55, 0.15], z: [0.12, 0.75] } }; // 身前：一個方框
const ARM = new Set(['501_lower_arm', '502_upper_arm', '503_arm', '504_elbow']); // 對方手臂的某一段：用另一隻手臂的肩、肘、腕算
const HAND = new Set(['601_fingers', '602_palm', '603_blades_of_hand', '604_back_of_hand', '605_hand', '606_wrist']);
const d3 = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

const dir = repo + '/src/content/signs';
const signs = [];
for (const f of readdirSync(dir).filter((f) => /^unit-\d+\.json$/.test(f))) for (const s of JSON.parse(readFileSync(`${dir}/${f}`, 'utf8'))) if (s.motion && phases[s.id] && (!only || only.includes(s.id))) signs.push(s);
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await (await browser.newContext({ viewport: { width: 1280, height: 1000 }, deviceScaleFactor: 1 })).newPage();
await page.goto(`${BASE}/src/player/harness/index.html?word=wo&t=1&cam=top`);
await page.waitForFunction(() => document.body.dataset.ready, null, { timeout: 90000 });
const results = {};
for (const s of signs) {
  const ph = phases[s.id];
  const tm = s.motion.timing;
  const n = ph.length;
  const ts = ph.map((_, i) => tm.coreStart + ((i + 0.5) / n) * (tm.coreEnd - tm.coreStart));
  const samples = await page.evaluate(async ([sign, ts]) => {
    const p = window.__player;
    p.load({ kind: 'sign', sign }, { autoplay: false });
    await new Promise((r) => setTimeout(r, 20));
    const res = [];
    for (const t of ts) {
      p.seek(t);
      window.__clock.tick(0);
      await new Promise((r) => setTimeout(r, 25));
      const m = window.__measure();
      res.push({ R: m.right.palm, L: m.left.palm, RA: [m.right.S, m.right.E, m.right.W], LA: [m.left.S, m.left.E, m.left.W] });
    }
    return res;
  }, [s, ts]);
  const bad = [];
  ph.forEach((p, i) => {
    const sm = samples[i];
    const hands = [sm.R, sm.L];
    let ok = false, best = 9, fix = null;
    if (BOX[p.loc]) {
      const b = BOX[p.loc];
      ok = hands.some((h) => h[0] >= b.x[0] && h[0] <= b.x[1] && h[1] >= b.y[0] && h[1] <= b.y[1] && h[2] >= b.z[0] && h[2] <= b.z[1]);
      if (!ok) best = Math.min(...hands.map((h) => Math.max(b.y[0] - h[1], h[1] - b.y[1], b.z[0] - h[2], 0)));
    } else if (REG[p.loc]) {
      const r = REG[p.loc];
      const cs = r.sym ? [r.c, [-r.c[0], r.c[1], r.c[2]]] : [r.c];
      const cand = hands.flatMap((h, hi) => cs.map((c) => ({ hi, c, d: d3(h, c) }))).sort((a, b) => a.d - b.d)[0];
      best = cand.d;
      ok = best <= r.tol;
      if (!ok) fix = { hand: cand.hi === 0 ? 'right' : 'left', delta: cand.c.map((v, k) => +(v - hands[cand.hi][k]).toFixed(3)) };
    } else if (ARM.has(p.loc)) {
      // 一隻手做動作、另一隻手臂當目標：兩種分工都試，取最近的
      const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];
      const tgt = (A) => {
        const [S, E, W] = A;
        if (p.loc === '501_lower_arm') return [mid(E, W), mid(E, mid(E, W)), mid(W, mid(E, W))];
        if (p.loc === '502_upper_arm') return [mid(S, E), mid(S, mid(S, E)), mid(E, mid(S, E))];
        if (p.loc === '504_elbow') return [E];
        return [S, mid(S, E), E, mid(E, W), W];
      };
      best = Math.min(...[[sm.R, sm.LA], [sm.L, sm.RA]].flatMap(([h, A]) => tgt(A).map((c) => d3(h, c))));
      ok = best <= 0.16;
    } else if (HAND.has(p.loc)) {
      best = d3(sm.R, sm.L);
      ok = best <= 0.25;
    } else ok = true;
    if (!ok) bad.push({ 階段: i + 1, 位置: p.loc, 差: +best.toFixed(2), fix });
  });
  results[s.id] = { gloss: s.gloss, 階段數: n, 不符: bad };
}
writeFileSync(out, JSON.stringify(results, null, 1));
await browser.close();
const arr = Object.entries(results);
const withBad = arr.filter(([, v]) => v.不符.length);
console.log(`檢查 ${arr.length} 個詞；至少一個階段位置不符 ${withBad.length} 個；階段全不符 ${arr.filter(([, v]) => v.不符.length === v.階段數).length} 個`);
