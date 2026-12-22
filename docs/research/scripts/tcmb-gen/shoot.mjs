// 用法：node shoot.mjs <repo> <輸出資料夾> <單元號> <id,id,...> [t…]  → 每個詞一張「對方視角｜我的視角」並排圖，多個詞拼成一張總表
import { createRequire } from 'node:module';
import { readFileSync, mkdirSync } from 'node:fs';
const [repo, out, unit, ids, tArg] = process.argv.slice(2);
const require = createRequire(repo + '/package.json');
const { chromium } = require('@playwright/test');
mkdirSync(out, { recursive: true });
const signs = JSON.parse(readFileSync(process.env.SIGNS ?? `${repo}/src/content/signs/unit-${unit.padStart(3, '0')}.json`, 'utf8'));
const BASE = process.env.BASE ?? 'http://localhost:5215';
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await (await browser.newContext({ viewport: { width: 1280, height: 1000 }, deviceScaleFactor: 1 })).newPage();
const errs = [];
page.on('pageerror', (e) => errs.push(e.message));
await page.goto(`${BASE}/src/player/harness/index.html?word=wo&t=1`);
await page.waitForFunction(() => document.body.dataset.ready, null, { timeout: 90000 });
for (const id of ids.split(',')) {
  const sign = signs.find((s) => s.id === id);
  if (!sign?.motion) { console.log('略過（沒姿勢）', id); continue; }
  const m = sign.motion;
  const ts = process.env.MID ? [(m.timing.coreStart + m.timing.coreEnd) / 2] : tArg ? tArg.split(',').map(Number) : [m.timing.coreStart + 0.05, (m.timing.coreStart + m.timing.coreEnd) / 2, m.timing.coreEnd - 0.05];
  for (const t of ts) {
    await page.evaluate(async ([s, t]) => {
      const p = window.__player;
      p.load({ kind: 'sign', sign: s }, { autoplay: false });
      await new Promise((r) => setTimeout(r, 30));
      p.seek(t);
      window.__clock.tick(0);
    }, [sign, t]);
    await page.waitForTimeout(120);
    await page.locator('[data-testid="shot-front"]').screenshot({ path: `${out}/${id}-t${t.toFixed(2)}-front.png` });
    await page.locator('[data-testid="shot-mine"]').screenshot({ path: `${out}/${id}-t${t.toFixed(2)}-mine.png` });
  }
  console.log('ok', id);
}
await browser.close();
if (errs.length) console.log('頁面錯誤', errs.slice(0, 5));
