// 角度落差檢查：資料「要求」的指尖方向 vs 播放器骨架「實際做到」的指尖方向（手腕有上限，做不到會被悄悄改掉）。
// 差很多＝資料要求人體做不到的角度，要改資料。用法：BASE=http://localhost:5173 node gap.mjs <輸出 json> [id,id,...]
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const repo = resolve(dirname(fileURLToPath(import.meta.url)), '../../../..');
const require = createRequire(repo + '/package.json');
const { chromium } = require('@playwright/test');
const out = process.argv[2] ?? '/tmp/gap.json';
const only = process.argv[3]?.split(',');
const BASE = process.env.BASE ?? 'http://localhost:5173';
const dir = repo + '/src/content/signs';
const signs = [];
for (const f of readdirSync(dir).filter((f) => /^unit-\d+\.json$/.test(f))) for (const s of JSON.parse(readFileSync(`${dir}/${f}`, 'utf8'))) if (s.motion && (!only || only.includes(s.id))) signs.push({ s, unit: f.match(/\d+/)[0] });
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await (await browser.newContext({ viewport: { width: 1280, height: 1000 }, deviceScaleFactor: 1 })).newPage();
await page.goto(`${BASE}/src/player/harness/index.html?word=wo&t=1&cam=top`);
await page.waitForFunction(() => document.body.dataset.ready, null, { timeout: 90000 });
const results = {};
for (const { s, unit } of signs) {
  const tm = s.motion.timing;
  const pick = (keys, hand) => {
    const ks = keys.filter((k) => k.pose !== 'rest' && !k.via && k.t >= tm.coreStart - 0.01 && k.t <= tm.coreEnd + 0.01);
    const sel = ks.length <= 3 ? ks : [ks[0], ks[Math.floor(ks.length / 2)], ks[ks.length - 1]];
    return sel.map((k) => ({ t: k.t, hand, want: k.pose.fingerDir }));
  };
  const reqs = [...pick(s.motion.dominant.keys, 'right'), ...(s.motion.nonDominant?.mode === 'track' ? pick(s.motion.nonDominant.track.keys, 'left') : [])];
  if (!reqs.length) continue;
  const r = await page.evaluate(async ([sign, reqs]) => {
    const p = window.__player;
    p.load({ kind: 'sign', sign }, { autoplay: false });
    await new Promise((r) => setTimeout(r, 20));
    const res = [];
    for (const q of reqs) {
      p.seek(q.t + 0.001);
      window.__clock.tick(0);
      await new Promise((r) => setTimeout(r, 25));
      const m = window.__measure()[q.hand];
      const d = [m.palm[0] - m.W[0], m.palm[1] - m.W[1], m.palm[2] - m.W[2]]; // 手的軸線：手腕到中指根（握拳時指尖會彎，不能用指尖）
      const l = Math.hypot(...d) || 1;
      const w = q.want, wl = Math.hypot(...w) || 1;
      const cos = (d[0] * w[0] + d[1] * w[1] + d[2] * w[2]) / (l * wl);
      res.push({ t: q.t, hand: q.hand, err: Math.round((Math.acos(Math.max(-1, Math.min(1, cos))) * 180) / Math.PI) });
    }
    return res;
  }, [s, reqs]);
  results[s.id] = { gloss: s.gloss, unit, max: Math.max(...r.map((x) => x.err)), 樣本: r };
}
writeFileSync(out, JSON.stringify(results, null, 1));
await browser.close();
const arr = Object.entries(results);
const gt = (n) => arr.filter(([, v]) => v.max > n).length;
console.log(`量 ${arr.length} 個詞；指尖方向差 >30 度 ${gt(30)} 個、>45 度 ${gt(45)} 個、>60 度 ${gt(60)} 個`);
console.log('最大前 20：', arr.sort((a, b) => b[1].max - a[1].max).slice(0, 20).map(([id, v]) => `${v.gloss}(${id}) ${v.max}°`).join('、'));
