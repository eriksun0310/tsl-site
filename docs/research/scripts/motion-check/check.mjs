// 動作規範檢查：用播放器真的骨架量每個詞幾個時間點，列出違反 docs/motion-rules.md 的地方。
// 用法：BASE=http://localhost:5173 node docs/research/scripts/motion-check/check.mjs [輸出 json] [id,id,...]
// 前提：開發伺服器已在跑。結果：json（每個詞每條規範的次數）＋ 標準輸出摘要。
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const repo = resolve(dirname(fileURLToPath(import.meta.url)), '../../../..');
const require = createRequire(repo + '/package.json');
const { chromium } = require('@playwright/test');
const out = process.argv[2] ?? '/tmp/motion-check.json';
const only = process.argv[3]?.split(',');
const BASE = process.env.BASE ?? 'http://localhost:5173';

// ---- 規範門檻（和 docs/motion-rules.md 一致）----
const R = {
  penetrate: 0.03, // 穿進身體／頭超過 3 公分（姿勢座標，1 = 手臂長／0.468）
  wristClamp: 0.9, // 手掌和前臂夾角超過這麼多（弧度，約 52 度）＝手腕折很大（播放器上限：上下 55 度、左右 25 度）
  raisedY: 0.22, // 手腕高過這個高度＝舉過頭
};

const dir = repo + '/src/content/signs';
const signs = [];
for (const f of readdirSync(dir).filter((f) => /^unit-\d+\.json$/.test(f))) {
  for (const s of JSON.parse(readFileSync(`${dir}/${f}`, 'utf8'))) if (s.motion && (!only || only.includes(s.id))) signs.push({ s, unit: f.match(/\d+/)[0] });
}
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await (await browser.newContext({ viewport: { width: 1280, height: 1000 }, deviceScaleFactor: 1 })).newPage();
await page.goto(`${BASE}/src/player/harness/index.html?word=wo&t=1&cam=top`);
await page.waitForFunction(() => document.body.dataset.ready, null, { timeout: 90000 });

const results = {};
const t0 = Date.now();
for (const { s, unit } of signs) {
  const tm = s.motion.timing;
  const span = tm.coreEnd - tm.coreStart;
  const ts = [tm.coreStart, tm.coreStart + span * 0.25, tm.coreStart + span * 0.5, tm.coreStart + span * 0.75, tm.coreEnd, tm.coreEnd + 0.15, tm.coreEnd + 0.3];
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
      res.push({ t, right: m.right, left: m.left });
    }
    return res;
  }, [s, ts]);
  const issues = { 穿身體: [], 手腕折到上限: 0, 舉過頭: 0 };
  let clampN = 0, raisedN = 0, n = 0;
  for (const smp of samples) {
    for (const hand of ['right', 'left']) {
      const a = smp[hand];
      const worst = a.depth; // 身體模型在 src/player/body-model.ts（和播放器推開手用同一個）
      if (worst > R.penetrate) issues.穿身體.push({ t: +smp.t.toFixed(2), hand, 深: +worst.toFixed(3), 部位: a.part });
      if (a.bend >= R.wristClamp && smp.t >= tm.coreStart - 1e-6 && smp.t <= tm.coreEnd + 1e-6) clampN += 1;
      if (a.W[1] > R.raisedY) raisedN += 1;
      n += 1;
    }
  }
  issues.手腕折到上限 = clampN;
  issues.舉過頭 = raisedN;
  results[s.id] = { gloss: s.gloss, unit, 穿身體次數: issues.穿身體.length, 最深: issues.穿身體.reduce((m, x) => Math.max(m, x.深), 0), 手腕折到上限: clampN, 舉過頭: raisedN, 取樣: n, 穿身體: issues.穿身體.slice(0, 4) };
  if (Object.keys(results).length % 100 === 0) console.log(Object.keys(results).length, '/', signs.length, Math.round((Date.now() - t0) / 1000), 's');
}
writeFileSync(out, JSON.stringify(results, null, 1));
await browser.close();
const pen = Object.entries(results).filter(([, r]) => r.穿身體次數 > 0).sort((a, b) => b[1].最深 - a[1].最深);
console.log(`檢查 ${signs.length} 個詞；穿身體 ${pen.length} 個；手腕折到上限（核心段有）${Object.values(results).filter((r) => r.手腕折到上限 > 0).length} 個；舉過頭 ${Object.values(results).filter((r) => r.舉過頭 > 0).length} 個`);
console.log('穿身體最深前 25：', pen.slice(0, 25).map(([id, r]) => `${r.gloss}(${id}) ${r.最深}`).join('、'));
